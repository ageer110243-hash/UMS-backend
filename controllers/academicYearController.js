import mongoose from "mongoose";
import AcademicYear from "../models/AcademicYearModel.js";
import handleError from "../middleware/errorHandler.js";

const STATUSES = ["Planned", "Active", "Closed"];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// String ko Date banata hai, ghalat ho to null deta hai
const toDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// ------------------------------------------------------------------ create
const createAcademicYear = async (req, res) => {
  try {
    const { name, startDate, endDate } = req.body;

    if (!name || !String(name).trim()) {
      return fail(res, 400, "Academic year name is required");
    }
    if (!startDate || !endDate) {
      return fail(res, 400, "Start date and end date are required");
    }

    const start = toDate(startDate);
    const end = toDate(endDate);
    if (!start || !end) {
      return fail(res, 400, "Invalid date (use YYYY-MM-DD)");
    }
    if (end <= start) {
      return fail(res, 400, "End date must be after start date");
    }

    const existing = await AcademicYear.findOne({ name: String(name).trim() });
    if (existing) {
      return fail(res, 400, "Academic year already exists");
    }

    const year = await AcademicYear.create({ name, startDate: start, endDate: end });

    return res.status(201).json({
      success: true,
      message: "Academic year created successfully",
      academicYear: year,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- list
const getAcademicYears = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return fail(res, 400, "Invalid status filter");
      }
      filter.status = req.query.status;
    }

    const years = await AcademicYear.find(filter).sort({ startDate: -1 });
    return res.status(200).json({ success: true, academicYears: years });
  } catch (error) {
    return handleError(res, error);
  }
};

// --------------------------------------------------------------- single one
const getAcademicYear = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid academic year ID");
    }

    const year = await AcademicYear.findById(req.params.id);
    if (!year) return fail(res, 404, "Academic year not found");

    return res.status(200).json({ success: true, academicYear: year });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
const updateAcademicYear = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid academic year ID");
    }

    const year = await AcademicYear.findById(req.params.id);
    if (!year) return fail(res, 404, "Academic year not found");

    const { name, startDate, endDate } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) return fail(res, 400, "Name cannot be empty");
      const dup = await AcademicYear.findOne({
        name: String(name).trim(),
        _id: { $ne: year._id },
      });
      if (dup) return fail(res, 400, "Academic year name already exists");
      year.name = name;
    }

    // dates: jo aayi wo nayi, baaqi purani. phir dono ko compare karo
    let start = year.startDate;
    let end = year.endDate;
    if (startDate !== undefined) {
      start = toDate(startDate);
      if (!start) return fail(res, 400, "Invalid start date");
    }
    if (endDate !== undefined) {
      end = toDate(endDate);
      if (!end) return fail(res, 400, "Invalid end date");
    }
    if (end <= start) {
      return fail(res, 400, "End date must be after start date");
    }
    year.startDate = start;
    year.endDate = end;

    await year.save();

    return res.status(200).json({
      success: true,
      message: "Academic year updated successfully",
      academicYear: year,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ status
const setAcademicYearStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid academic year ID");
    }
    if (!STATUSES.includes(status)) {
      return fail(res, 400, "Status must be Planned, Active or Closed");
    }

    const year = await AcademicYear.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!year) return fail(res, 404, "Academic year not found");

    return res.status(200).json({
      success: true,
      message: "Status updated",
      academicYear: year,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  createAcademicYear,
  getAcademicYears,
  getAcademicYear,
  updateAcademicYear,
  setAcademicYearStatus,
};