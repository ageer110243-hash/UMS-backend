import mongoose from "mongoose";
import Department from "../models/DepartmentModel.js";
import User from "../models/UserModel.js";
import handleError from "../middleware/errorHandler.js";

const STATUSES = ["Active", "Archived"];

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

// ------------------------------------------------------------------ create
const createDepartment = async (req, res) => {
  try {
    const { code, name, description } = req.body;

    if (!code || !String(code).trim()) {
      return fail(res, 400, "Department code is required");
    }
    if (!name || !String(name).trim()) {
      return fail(res, 400, "Department name is required");
    }

    const existing = await Department.findOne({
      code: String(code).toUpperCase().trim(),
    });
    if (existing) {
      return fail(res, 400, "Department code already exists");
    }

    const department = await Department.create({ code, name, description });

    return res.status(201).json({
      success: true,
      message: "Department created successfully",
      department,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- list
const getDepartments = async (req, res) => {
  try {
    const status = req.query.status || "Active";
    if (!STATUSES.includes(status)) {
      return fail(res, 400, "Invalid status filter");
    }

    const departments = await Department.find({ status })
      .populate("headUserId", "name email")
      .sort({ name: 1 });

    return res.status(200).json({ success: true, departments });
  } catch (error) {
    return handleError(res, error);
  }
};

// --------------------------------------------------------------- single one
const getDepartment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid department ID");
    }

    const department = await Department.findById(req.params.id).populate(
      "headUserId",
      "name email"
    );
    if (!department) return fail(res, 404, "Department not found");

    return res.status(200).json({ success: true, department });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
const updateDepartment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid department ID");
    }

    // code badalna allowed nahi (wo identifier hai)
    const { name, description } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (!String(name).trim()) return fail(res, 400, "Department name cannot be empty");
      updates.name = name;
    }
    if (description !== undefined) updates.description = description;

    if (Object.keys(updates).length === 0) {
      return fail(res, 400, "Nothing to update");
    }

    const department = await Department.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    });
    if (!department) return fail(res, 404, "Department not found");

    return res.status(200).json({
      success: true,
      message: "Department updated successfully",
      department,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ---------------------------------------------------------------- assign HOD
const assignHod = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid department ID");
    }
    if (!userId || !mongoose.isValidObjectId(userId)) {
      return fail(res, 400, "A valid userId is required");
    }

    const user = await User.findById(userId);
    if (!user || user.role !== "hod") {
      return fail(res, 400, "Selected user does not exist or is not an HOD");
    }

    const department = await Department.findByIdAndUpdate(
      req.params.id,
      { headUserId: user._id },
      { new: true }
    ).populate("headUserId", "name email");
    if (!department) return fail(res, 404, "Department not found");

    // HOD ka apna departmentId bhi set karo
    user.departmentId = department._id;
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
      success: true,
      message: "HOD assigned successfully",
      department,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ----------------------------------------------------------------- archive
// Delete nahi, archive (SRS: history nahi tootni chahiye)
const archiveDepartment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid department ID");
    }

    const department = await Department.findByIdAndUpdate(
      req.params.id,
      { status: "Archived" },
      { new: true }
    );
    if (!department) return fail(res, 404, "Department not found");

    return res.status(200).json({
      success: true,
      message: "Department archived successfully",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  createDepartment,
  getDepartments,
  getDepartment,
  updateDepartment,
  assignHod,
  archiveDepartment,
};