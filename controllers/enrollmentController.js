import mongoose from "mongoose";
import Enrollment from "../models/EnrollmentModel.js";
import Section from "../models/SectionModel.js";
import Term from "../models/TermModel.js";
import Course from "../models/CourseModel.js";
import handleError from "../middleware/errorHandler.js";

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// Is registration window open for the term?
const registrationOpen = (term) => {
  const now = new Date();
  return (
    term.status !== "Closed" &&
    now >= term.registrationStart &&
    now <= term.registrationEnd
  );
};

// ------------------------------------------------------------------ enroll
// studentId comes from the logged-in user (token), NEVER from the body
const createEnrollment = async (req, res) => {
  try {
    const { sectionId } = req.body;
    const studentId = req.user._id;

    // 1. Cheap checks
    if (!sectionId) return fail(res, 400, "Section is required");
    if (!mongoose.isValidObjectId(sectionId)) {
      return fail(res, 400, "Invalid section ID");
    }

    // 2. Database checks
    const section = await Section.findById(sectionId);
    if (!section) return fail(res, 400, "Section not found");

    // already enrolled? (pehle ye, taake student ko sahi message mile)
    const existing = await Enrollment.findOne({ studentId, sectionId });
    if (existing && existing.status === "Enrolled") {
      return fail(res, 400, "You are already enrolled in this section");
    }

    if (section.status === "Full") return fail(res, 400, "Section is full");
    if (section.status !== "Open") {
      return fail(res, 400, "Section is not open for registration");
    }

    const term = await Term.findById(section.termId);
    if (!term || !registrationOpen(term)) {
      return fail(res, 400, "Registration is not open for this term");
    }

    // 3. Reserve a seat ATOMICALLY: check + increment in ONE database command.
    //    If two students click at the same moment, only one passes the condition.
    const reserved = await Section.findOneAndUpdate(
      {
        _id: sectionId,
        status: "Open",
        $expr: { $lt: ["$enrolledCount", "$capacity"] },
      },
      { $inc: { enrolledCount: 1 } },
      { new: true }
    );
    if (!reserved) return fail(res, 400, "Section is full");

    // 4. Create the enrollment. If it fails, give the seat back (rollback)
    let enrollment;
    try {
      if (existing) {
        // student had dropped before, so re-enroll on the same record
        existing.status = "Enrolled";
        existing.enrolledAt = new Date();
        existing.droppedAt = undefined;
        enrollment = await existing.save();
      } else {
        enrollment = await Enrollment.create({ studentId, sectionId });
      }
    } catch (err) {
      await Section.updateOne({ _id: sectionId }, { $inc: { enrolledCount: -1 } });
      throw err;
    }

    // 5. Last seat taken, so mark the section Full
    if (reserved.enrolledCount >= reserved.capacity) {
      await Section.updateOne({ _id: sectionId, status: "Open" }, { status: "Full" });
    }

    return res.status(201).json({
      success: true,
      message: "Enrolled successfully",
      enrollment,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- drop
const dropEnrollment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid enrollment ID");
    }

    const enrollment = await Enrollment.findById(req.params.id);
    if (!enrollment) return fail(res, 404, "Enrollment not found");

    // a student can drop only their own enrollment (admin can drop any)
    const isOwner = String(enrollment.studentId) === String(req.user._id);
    if (!isOwner && req.user.role !== "admin") {
      return fail(res, 403, "You can only drop your own enrollment");
    }
    if (enrollment.status !== "Enrolled") {
      return fail(res, 400, "This enrollment is not active");
    }

    const section = await Section.findById(enrollment.sectionId);
    if (!section) return fail(res, 404, "Section not found");

    // add/drop window applies to students; admin can override
    if (req.user.role === "student") {
      const term = await Term.findById(section.termId);
      if (!term || !registrationOpen(term)) {
        return fail(res, 400, "The add/drop period is over");
      }
    }

    // mark Dropped only if it is still Enrolled (so a double click drops once)
    const dropped = await Enrollment.findOneAndUpdate(
      { _id: enrollment._id, status: "Enrolled" },
      { status: "Dropped", droppedAt: new Date() },
      { new: true }
    );
    if (!dropped) return fail(res, 400, "This enrollment is not active");

    // give the seat back, and reopen the section if it was Full
    await Section.updateOne({ _id: section._id }, { $inc: { enrolledCount: -1 } });
    await Section.updateOne({ _id: section._id, status: "Full" }, { status: "Open" });

    return res.status(200).json({
      success: true,
      message: "Enrollment dropped successfully",
      enrollment: dropped,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------ my enrollments
const getMyEnrollments = async (req, res) => {
  try {
    const status = req.query.status || "Enrolled";
    if (!["Enrolled", "Dropped"].includes(status)) {
      return fail(res, 400, "Invalid status filter");
    }

    const enrollments = await Enrollment.find({ studentId: req.user._id, status })
      .populate({
        path: "sectionId",
        select: "sectionCode schedule deliveryMode status",
        populate: [
          { path: "courseId", select: "code title creditHours" },
          { path: "termId", select: "name" },
        ],
      })
      .sort({ enrolledAt: -1 });

    return res.status(200).json({ success: true, enrollments });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ roster
// admin: any section | professor: only assigned sections | hod: own department
const getSectionRoster = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.sectionId)) {
      return fail(res, 400, "Invalid section ID");
    }

    const section = await Section.findById(req.params.sectionId);
    if (!section) return fail(res, 404, "Section not found");

    if (req.user.role === "professor") {
      const assigned = section.professorIds.map(String).includes(String(req.user._id));
      if (!assigned) return fail(res, 403, "You are not assigned to this section");
    }

    if (req.user.role === "hod") {
      const course = await Course.findById(section.courseId);
      if (!course || String(course.departmentId) !== String(req.user.departmentId)) {
        return fail(res, 403, "This section belongs to another department");
      }
    }

    const roster = await Enrollment.find({ sectionId: section._id, status: "Enrolled" })
      .populate("studentId", "name email institutionalId")
      .sort({ enrolledAt: 1 });

    return res.status(200).json({
      success: true,
      count: roster.length,
      capacity: section.capacity,
      roster,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export { createEnrollment, dropEnrollment, getMyEnrollments, getSectionRoster };