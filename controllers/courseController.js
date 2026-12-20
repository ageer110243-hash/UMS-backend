import mongoose from "mongoose";
import Course from "../models/CourseModel.js";
import Department from "../models/DepartmentModel.js";
import handleError from "../middleware/errorHandler.js";

const STATUSES = ["Active", "Archived"];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// Prerequisites ki checks. Theek ho to null, warna error ka message wapas deta hai.
// selfId sirf update me dete hain (course khud apna prerequisite na ho)
const validatePrerequisites = async (ids, selfId) => {
  if (!Array.isArray(ids)) return "Prerequisites must be an array";

  if (!ids.every((id) => mongoose.isValidObjectId(id))) {
    return "Invalid prerequisite course ID";
  }

  const unique = [...new Set(ids.map(String))]; // duplicate ids hata do

  if (selfId && unique.includes(String(selfId))) {
    return "A course cannot be its own prerequisite";
  }

  const found = await Course.countDocuments({ _id: { $in: unique } });
  if (found !== unique.length) {
    return "One or more prerequisite courses do not exist";
  }

  return null;
};

// ------------------------------------------------------------------ create
const createCourse = async (req, res) => {
  try {
    const { code, title, description, creditHours, departmentId, prerequisiteCourseIds } = req.body;

    // 1. Khali fields
    if (!code || !String(code).trim()) {
      return fail(res, 400, "Course code is required");
    }
    if (!title || !String(title).trim()) {
      return fail(res, 400, "Course title is required");
    }
    if (!departmentId) {
      return fail(res, 400, "Department is required");
    }
    if (creditHours === undefined || creditHours === null || creditHours === "") {
      return fail(res, 400, "Credit hours are required");
    }

    // 2. Format checks (sasti checks pehle)
    if (!mongoose.isValidObjectId(departmentId)) {
      return fail(res, 400, "Invalid department ID");
    }
    const credits = Number(creditHours);
    if (Number.isNaN(credits) || credits <= 0) {
      return fail(res, 400, "Credit hours must be a positive number");
    }

    // 3. Database checks (mehngi checks baad me)
    const department = await Department.findById(departmentId);
    if (!department || department.status !== "Active") {
      return fail(res, 400, "Department not found or not active");
    }

    const prerequisites = prerequisiteCourseIds ?? [];
    const prereqError = await validatePrerequisites(prerequisites);
    if (prereqError) return fail(res, 400, prereqError);

    const existing = await Course.findOne({
      code: String(code).toUpperCase().trim(),
    });
    if (existing) {
      return fail(res, 400, "Course code already exists");
    }

    // 4. Create (status body se nahi, model ka default "Active" lagega)
    const course = await Course.create({
      code,
      title,
      description,
      creditHours: credits,
      departmentId,
      prerequisiteCourseIds: [...new Set(prerequisites.map(String))],
    });

    return res.status(201).json({
      success: true,
      message: "Course created successfully",
      course,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- list
const getCourses = async (req, res) => {
  try {
    const status = req.query.status || "Active";
    if (!STATUSES.includes(status)) {
      return fail(res, 400, "Invalid status filter");
    }

    const filter = { status };

    if (req.query.departmentId) {
      if (!mongoose.isValidObjectId(req.query.departmentId)) {
        return fail(res, 400, "Invalid department ID");
      }
      filter.departmentId = req.query.departmentId;
    }

    const courses = await Course.find(filter)
      .populate("departmentId", "name code")
      .populate("prerequisiteCourseIds", "code title")
      .sort({ code: 1 });

    return res.status(200).json({ success: true, courses });
  } catch (error) {
    return handleError(res, error);
  }
};

// --------------------------------------------------------------- single one
const getCourse = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid course ID");
    }

    const course = await Course.findById(req.params.id)
      .populate("departmentId", "name code")
      .populate("prerequisiteCourseIds", "code title");
    if (!course) return fail(res, 404, "Course not found");

    return res.status(200).json({ success: true, course });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
const updateCourse = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid course ID");
    }

    // code aur departmentId yahan nahi badalte
    const { title, description, creditHours, prerequisiteCourseIds } = req.body;
    const updates = {};

    if (title !== undefined) {
      if (!String(title).trim()) return fail(res, 400, "Course title cannot be empty");
      updates.title = title;
    }
    if (description !== undefined) updates.description = description;

    if (creditHours !== undefined) {
      const credits = Number(creditHours);
      if (Number.isNaN(credits) || credits <= 0) {
        return fail(res, 400, "Credit hours must be a positive number");
      }
      updates.creditHours = credits;
    }

    if (prerequisiteCourseIds !== undefined) {
      const prereqError = await validatePrerequisites(prerequisiteCourseIds, req.params.id);
      if (prereqError) return fail(res, 400, prereqError);
      updates.prerequisiteCourseIds = [...new Set(prerequisiteCourseIds.map(String))];
    }

    if (Object.keys(updates).length === 0) {
      return fail(res, 400, "Nothing to update");
    }

    const course = await Course.findByIdAndUpdate(req.params.id, updates, { new: true })
      .populate("departmentId", "name code")
      .populate("prerequisiteCourseIds", "code title");
    if (!course) return fail(res, 404, "Course not found");

    return res.status(200).json({
      success: true,
      message: "Course updated successfully",
      course,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ----------------------------------------------------------------- archive
// Delete nahi, archive (SRS: history nahi tootni chahiye)
const archiveCourse = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid course ID");
    }

    const course = await Course.findByIdAndUpdate(
      req.params.id,
      { status: "Archived" },
      { new: true }
    );
    if (!course) return fail(res, 404, "Course not found");

    return res.status(200).json({
      success: true,
      message: "Course archived successfully",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export { createCourse, getCourses, getCourse, updateCourse, archiveCourse };