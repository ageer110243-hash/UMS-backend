import mongoose from "mongoose";
import Section from "../models/SectionModel.js";
import Course from "../models/CourseModel.js";
import Term from "../models/TermModel.js";
import User from "../models/UserModel.js";
import handleError from "../middleware/errorHandler.js";

const DELIVERY_MODES = ["On-campus", "Online", "Hybrid"];
const STATUSES = [
  "Draft",
  "Open",
  "Full",
  "In Progress",
  "Completed",
  "Cancelled",
  "Archived",
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIME_FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/; // 09:00, 14:30

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// ---------------------------------------------------------------- helpers
// Schedule ki checks. Theek ho to null, warna error message
const validateSchedule = (schedule) => {
  if (!Array.isArray(schedule)) return "Schedule must be an array";

  for (const slot of schedule) {
    if (!slot || !DAYS.includes(slot.day)) {
      return `Day must be one of: ${DAYS.join(", ")}`;
    }
    if (!TIME_FORMAT.test(slot.startTime) || !TIME_FORMAT.test(slot.endTime)) {
      return "Times must be in HH:MM format (for example 09:00)";
    }
    // HH:MM string hai, isliye seedha compare ho sakta hai
    if (slot.endTime <= slot.startTime) {
      return "End time must be after start time";
    }
  }

  // ek hi din me do slots aapas me overlap na karein
  for (let i = 0; i < schedule.length; i++) {
    for (let j = i + 1; j < schedule.length; j++) {
      const a = schedule[i];
      const b = schedule[j];
      if (a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime) {
        return "Schedule slots overlap on the same day";
      }
    }
  }
  return null;
};

// Professors ki checks. Theek ho to null, warna error message
const validateProfessors = async (ids) => {
  if (!Array.isArray(ids)) return "Professors must be an array";
  if (!ids.every((id) => mongoose.isValidObjectId(id))) {
    return "Invalid professor ID";
  }

  const unique = [...new Set(ids.map(String))];
  const found = await User.countDocuments({
    _id: { $in: unique },
    role: "professor",
    status: "Active",
  });
  if (found !== unique.length) {
    return "One or more professors do not exist or are not active professors";
  }
  return null;
};

const populateSection = (query) =>
  query
    .populate("courseId", "code title")
    .populate("termId", "name")
    .populate("professorIds", "name email");

// ------------------------------------------------------------------ create
const createSection = async (req, res) => {
  try {
    const {
      courseId,
      termId,
      sectionCode,
      capacity,
      deliveryMode,
      schedule,
      professorIds,
    } = req.body;

    // 1. Khali fields
    if (!courseId) return fail(res, 400, "Course is required");
    if (!termId) return fail(res, 400, "Term is required");
    if (!sectionCode || !String(sectionCode).trim()) {
      return fail(res, 400, "Section code is required");
    }
    if (capacity === undefined || capacity === null || capacity === "") {
      return fail(res, 400, "Capacity is required");
    }
    if (!deliveryMode) return fail(res, 400, "Delivery mode is required");

    // 2. Format checks (sasti checks pehle)
    if (!mongoose.isValidObjectId(courseId)) {
      return fail(res, 400, "Invalid course ID");
    }
    if (!mongoose.isValidObjectId(termId)) {
      return fail(res, 400, "Invalid term ID");
    }
    const seats = Number(capacity);
    if (!Number.isInteger(seats) || seats <= 0) {
      return fail(res, 400, "Capacity must be a positive whole number");
    }
    if (!DELIVERY_MODES.includes(deliveryMode)) {
      return fail(res, 400, "Delivery mode must be On-campus, Online or Hybrid");
    }

    const slots = schedule ?? [];
    const scheduleError = validateSchedule(slots);
    if (scheduleError) return fail(res, 400, scheduleError);

    // 3. Database checks (mehngi checks baad me)
    const course = await Course.findById(courseId);
    if (!course || course.status !== "Active") {
      return fail(res, 400, "Course not found or not active");
    }

    const term = await Term.findById(termId);
    if (!term || term.status === "Closed") {
      return fail(res, 400, "Term not found or closed");
    }

    const professors = professorIds ?? [];
    const professorError = await validateProfessors(professors);
    if (professorError) return fail(res, 400, professorError);

    const existing = await Section.findOne({
      courseId,
      termId,
      sectionCode: String(sectionCode).toUpperCase().trim(),
    });
    if (existing) {
      return fail(res, 400, "This section already exists for the course and term");
    }

    // 4. Create (status aur enrolledCount body se nahi, model ke default se)
    const section = await Section.create({
      courseId,
      termId,
      sectionCode,
      capacity: seats,
      deliveryMode,
      schedule: slots,
      professorIds: [...new Set(professors.map(String))],
    });

    return res.status(201).json({
      success: true,
      message: "Section created successfully",
      section,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- list
const getSections = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return fail(res, 400, "Invalid status filter");
      }
      filter.status = req.query.status;
    } else {
      filter.status = { $ne: "Archived" }; // default me archived nahi
    }

    for (const key of ["courseId", "termId", "professorId"]) {
      if (req.query[key]) {
        if (!mongoose.isValidObjectId(req.query[key])) {
          return fail(res, 400, `Invalid ${key}`);
        }
      }
    }
    if (req.query.courseId) filter.courseId = req.query.courseId;
    if (req.query.termId) filter.termId = req.query.termId;
    if (req.query.professorId) filter.professorIds = req.query.professorId;

    const sections = await populateSection(Section.find(filter)).sort({
      sectionCode: 1,
    });

    return res.status(200).json({ success: true, sections });
  } catch (error) {
    return handleError(res, error);
  }
};

// --------------------------------------------------------------- single one
const getSection = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid section ID");
    }

    const section = await populateSection(Section.findById(req.params.id));
    if (!section) return fail(res, 404, "Section not found");

    return res.status(200).json({ success: true, section });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
// courseId, termId, sectionCode yahan nahi badalte (ye section ki pehchan hain)
const updateSection = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid section ID");
    }

    const section = await Section.findById(req.params.id);
    if (!section) return fail(res, 404, "Section not found");
    if (section.status === "Archived") {
      return fail(res, 400, "An archived section cannot be edited");
    }

    const { capacity, deliveryMode, schedule, professorIds } = req.body;

    if (capacity !== undefined) {
      const seats = Number(capacity);
      if (!Number.isInteger(seats) || seats <= 0) {
        return fail(res, 400, "Capacity must be a positive whole number");
      }
      // jitne students pehle se enrolled hain, capacity unse kam nahi ho sakti
      if (seats < section.enrolledCount) {
        return fail(
          res,
          400,
          `Capacity cannot be less than enrolled students (${section.enrolledCount})`
        );
      }
      section.capacity = seats;
    }

    if (deliveryMode !== undefined) {
      if (!DELIVERY_MODES.includes(deliveryMode)) {
        return fail(res, 400, "Delivery mode must be On-campus, Online or Hybrid");
      }
      section.deliveryMode = deliveryMode;
    }

    if (schedule !== undefined) {
      const scheduleError = validateSchedule(schedule);
      if (scheduleError) return fail(res, 400, scheduleError);
      section.schedule = schedule;
    }

    if (professorIds !== undefined) {
      const professorError = await validateProfessors(professorIds);
      if (professorError) return fail(res, 400, professorError);
      section.professorIds = [...new Set(professorIds.map(String))];
    }

    if (
      capacity === undefined &&
      deliveryMode === undefined &&
      schedule === undefined &&
      professorIds === undefined
    ) {
      return fail(res, 400, "Nothing to update");
    }

    await section.save();
    await section.populate([
      { path: "courseId", select: "code title" },
      { path: "termId", select: "name" },
      { path: "professorIds", select: "name email" },
    ]);

    return res.status(200).json({
      success: true,
      message: "Section updated successfully",
      section,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ status
const setSectionStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid section ID");
    }
    if (!STATUSES.includes(status)) {
      return fail(res, 400, `Status must be one of: ${STATUSES.join(", ")}`);
    }

    const section = await Section.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!section) return fail(res, 404, "Section not found");

    return res.status(200).json({
      success: true,
      message: "Status updated",
      section,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ----------------------------------------------------------------- archive
// Delete nahi, archive (SRS: history nahi tootni chahiye)
const archiveSection = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid section ID");
    }

    const section = await Section.findByIdAndUpdate(
      req.params.id,
      { status: "Archived" },
      { new: true }
    );
    if (!section) return fail(res, 404, "Section not found");

    return res.status(200).json({
      success: true,
      message: "Section archived successfully",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  createSection,
  getSections,
  getSection,
  updateSection,
  setSectionStatus,
  archiveSection,
};