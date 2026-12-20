import mongoose from "mongoose";
import Term from "../models/TermModel.js";
import AcademicYear from "../models/AcademicYearModel.js";
import handleError from "../middleware/errorHandler.js";

const STATUSES = ["Planned", "Active", "Closed"];
const DATE_FIELDS = [
  "startDate",
  "endDate",
  "registrationStart",
  "registrationEnd",
  "resultPublishDate",
];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const toDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Dates ke aapas ke rishte ki checks. Theek ho to null, warna error message.
// d = term ki dates, year = us academic year ka document
const validateTermDates = (d, year) => {
  if (d.endDate <= d.startDate) {
    return "Term end date must be after start date";
  }
  if (d.startDate < year.startDate || d.endDate > year.endDate) {
    return "Term dates must fall within the academic year";
  }
  if (d.registrationEnd <= d.registrationStart) {
    return "Registration end must be after registration start";
  }
  if (d.registrationStart < year.startDate || d.registrationEnd > year.endDate) {
    return "Registration window must fall within the academic year";
  }
  if (d.resultPublishDate && d.resultPublishDate < d.endDate) {
    return "Result publish date cannot be before the term ends";
  }
  return null;
};

// ------------------------------------------------------------------ create
const createTerm = async (req, res) => {
  try {
    const { academicYearId, name } = req.body;

    // 1. Khali fields
    if (!academicYearId) return fail(res, 400, "Academic year is required");
    if (!name || !String(name).trim()) {
      return fail(res, 400, "Term name is required");
    }
    for (const f of ["startDate", "endDate", "registrationStart", "registrationEnd"]) {
      if (!req.body[f]) return fail(res, 400, `${f} is required`);
    }

    // 2. Format checks
    if (!mongoose.isValidObjectId(academicYearId)) {
      return fail(res, 400, "Invalid academic year ID");
    }
    const dates = {};
    for (const f of DATE_FIELDS) {
      if (req.body[f] === undefined || req.body[f] === "") continue;
      dates[f] = toDate(req.body[f]);
      if (!dates[f]) return fail(res, 400, `Invalid ${f} (use YYYY-MM-DD)`);
    }

    // 3. Database checks
    const year = await AcademicYear.findById(academicYearId);
    if (!year || year.status === "Closed") {
      return fail(res, 400, "Academic year not found or closed");
    }

    const dateError = validateTermDates(dates, year);
    if (dateError) return fail(res, 400, dateError);

    const existing = await Term.findOne({
      academicYearId,
      name: String(name).trim(),
    });
    if (existing) {
      return fail(res, 400, "Term already exists in this academic year");
    }

    // 4. Create
    const term = await Term.create({ academicYearId, name, ...dates });

    return res.status(201).json({
      success: true,
      message: "Term created successfully",
      term,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- list
const getTerms = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return fail(res, 400, "Invalid status filter");
      }
      filter.status = req.query.status;
    }
    if (req.query.academicYearId) {
      if (!mongoose.isValidObjectId(req.query.academicYearId)) {
        return fail(res, 400, "Invalid academic year ID");
      }
      filter.academicYearId = req.query.academicYearId;
    }

    const terms = await Term.find(filter)
      .populate("academicYearId", "name")
      .sort({ startDate: -1 });

    return res.status(200).json({ success: true, terms });
  } catch (error) {
    return handleError(res, error);
  }
};

// --------------------------------------------------------------- single one
const getTerm = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid term ID");
    }

    const term = await Term.findById(req.params.id).populate("academicYearId", "name");
    if (!term) return fail(res, 404, "Term not found");

    return res.status(200).json({ success: true, term });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
// academicYearId yahan nahi badalta
const updateTerm = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid term ID");
    }

    const term = await Term.findById(req.params.id);
    if (!term) return fail(res, 404, "Term not found");

    const year = await AcademicYear.findById(term.academicYearId);
    if (!year) return fail(res, 400, "Academic year not found");

    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return fail(res, 400, "Term name cannot be empty");
      const dup = await Term.findOne({
        academicYearId: term.academicYearId,
        name,
        _id: { $ne: term._id },
      });
      if (dup) return fail(res, 400, "Term already exists in this academic year");
      term.name = name;
    }

    // dates: jo aayi wo nayi, baaqi purani. phir sab ko dobara check karo
    const merged = {};
    for (const f of DATE_FIELDS) {
      if (req.body[f] !== undefined) {
        merged[f] = toDate(req.body[f]);
        if (!merged[f]) return fail(res, 400, `Invalid ${f} (use YYYY-MM-DD)`);
      } else {
        merged[f] = term[f];
      }
    }

    const dateError = validateTermDates(merged, year);
    if (dateError) return fail(res, 400, dateError);

    DATE_FIELDS.forEach((f) => {
      term[f] = merged[f];
    });
    await term.save();

    return res.status(200).json({
      success: true,
      message: "Term updated successfully",
      term,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ status
const setTermStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid term ID");
    }
    if (!STATUSES.includes(status)) {
      return fail(res, 400, "Status must be Planned, Active or Closed");
    }

    const term = await Term.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!term) return fail(res, 404, "Term not found");

    return res.status(200).json({
      success: true,
      message: "Status updated",
      term,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export { createTerm, getTerms, getTerm, updateTerm, setTermStatus };