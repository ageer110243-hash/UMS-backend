import mongoose from "mongoose";
import Program from "../models/ProgramModel.js";
import Department from "../models/DepartmentModel.js";
import handleError from "../middleware/errorHandler.js";

const DEGREE_LEVELS = ["BS", "MS", "PhD"];
const STATUSES = ["Active", "Archived"];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const createProgram = async (req, res) => {
  try {
    const { code, name, departmentId, degreeLevel, durationYears } = req.body;

    // 1. Khali fields
    if (!code || !String(code).trim()) {
      return fail(res, 400, "Program code is required");
    }
    if (!name || !String(name).trim()) {
      return fail(res, 400, "Program name is required");
    }
    if (!departmentId) {
      return fail(res, 400, "Department is required");
    }
    if (!degreeLevel) {
      return fail(res, 400, "Degree level is required");
    }
    if (durationYears === undefined || durationYears === null || durationYears === "") {
      return fail(res, 400, "Duration (years) is required");
    }

    // 2. Format checks (sasti checks pehle)
    if (!mongoose.isValidObjectId(departmentId)) {
      return fail(res, 400, "Invalid department ID");
    }
    if (!DEGREE_LEVELS.includes(degreeLevel)) {
      return fail(res, 400, "Degree level must be BS, MS or PhD");
    }
    const years = Number(durationYears);
    if (Number.isNaN(years) || years <= 0) {
      return fail(res, 400, "Duration must be a positive number");
    }

    // 3. Database checks (mehngi checks baad me)
    const department = await Department.findById(departmentId);
    if (!department || department.status !== "Active") {
      return fail(res, 400, "Department not found or not active");
    }

    const existing = await Program.findOne({
      code: String(code).toUpperCase().trim(),
    });
    if (existing) {
      return fail(res, 400, "Program code already exists");
    }

    // 4. Create (status body se nahi, model ka default "Active" lagega)
    const program = await Program.create({
      code,
      name,
      departmentId,
      degreeLevel,
      durationYears: years,
    });

    return res.status(201).json({
      success: true,
      message: "Program created successfully",
      program,
    });
  } catch (error) {
    return handleError(res, error);
  }
};




const getPrograms = async (req, res) => {
  try {
    // 1. status: default Active, ghalat value par 400
    const status = req.query.status || "Active";
    if (!STATUSES.includes(status)) {
      return fail(res, 400, "Invalid status filter");
    }

    const filter = { status };

    // 2. optional filter: ?departmentId=...
    if (req.query.departmentId) {
      if (!mongoose.isValidObjectId(req.query.departmentId)) {
        return fail(res, 400, "Invalid department ID");
      }
      filter.departmentId = req.query.departmentId;
    }

    // 3. query chalao
    const programs = await Program.find(filter)
      .populate("departmentId", "name code")
      .sort({ name: 1 });

    return res.status(200).json({ success: true, programs });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
const updateProgram = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid program ID");
    }

    // code aur departmentId yahan nahi badalte
    const { name, degreeLevel, durationYears } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (!String(name).trim()) return fail(res, 400, "Program name cannot be empty");
      updates.name = name;
    }
    if (degreeLevel !== undefined) {
      if (!DEGREE_LEVELS.includes(degreeLevel)) {
        return fail(res, 400, "Degree level must be BS, MS or PhD");
      }
      updates.degreeLevel = degreeLevel;
    }
    if (durationYears !== undefined) {
      const years = Number(durationYears);
      if (Number.isNaN(years) || years <= 0) {
        return fail(res, 400, "Duration must be a positive number");
      }
      updates.durationYears = years;
    }

    if (Object.keys(updates).length === 0) {
      return fail(res, 400, "Nothing to update");
    }

    const program = await Program.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    }).populate("departmentId", "name code");
    if (!program) return fail(res, 404, "Program not found");

    return res.status(200).json({
      success: true,
      message: "Program updated successfully",
      program,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ----------------------------------------------------------------- archive
// Delete nahi, archive (SRS: history nahi tootni chahiye)
const archiveProgram = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid program ID");
    }

    const program = await Program.findByIdAndUpdate(
      req.params.id,
      { status: "Archived" },
      { new: true }
    );
    if (!program) return fail(res, 404, "Program not found");

    return res.status(200).json({
      success: true,
      message: "Program archived successfully",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------- single one
const getProgram = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid program ID");
    }

    const program = await Program.findById(req.params.id).populate(
      "departmentId",
      "name code"
    );
    if (!program) return fail(res, 404, "Program not found");

    return res.status(200).json({ success: true, program });
  } catch (error) {
    return handleError(res, error);
  }
};
export { createProgram, getPrograms, getProgram, updateProgram, archiveProgram };