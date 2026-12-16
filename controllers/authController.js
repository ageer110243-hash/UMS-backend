import crypto from "crypto";
import User from "../models/UserModel.js";
import { sendToken, clearToken } from "../util/jwtToken.js";
// import { sendEmail } from "../util/sendMaill.js";
import handleError from "../middleware/errorHandler.js";
import mongoose from "mongoose";
import Department from "../models/DepartmentModel.js";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

// ------------------------------------------------------------------- login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: normalizeEmail(email) }).select("+password");

    // same message for "no user" and "wrong password"
    if (!user || !(await user.comparePassword(password))) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (user.status !== "Active") {
      return res.status(403).json({
        success: false,
        message: "Account is not active. Contact the administrator.",
      });
    }

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    sendToken(user, 200, res, "Logged in successfully");
  } catch (error) {
    return handleError(res, error);
  }
};

// ----------------------------------------------------------------- profile
const getMe = async (req, res) => {
  return res.status(200).json({ success: true, user: req.user });
};

const updateProfile = async (req, res) => {
  try {
    // role, status, institutionalId can NOT be changed here
    const allowed = ["name", "phone"];
    const updates = {};
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      runValidators: true,
      new: true,
    });

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const logoutUser = async (req, res) => {
  clearToken(res);
  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

// ---------------------------------------------------------- password reset
const resetPasswordRequest = async (req, res) => {
  try {
    const user = await User.findOne({ email: normalizeEmail(req.body.email) });

    // same answer whether the email exists or not
    const genericReply = {
      success: true,
      message: "If this email is registered, a reset link has been sent.",
    };

    if (!user) return res.status(200).json(genericReply);

    const resetToken = user.resetPassword();
    await user.save({ validateBeforeSave: false });

    const resetPasswordUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;

    try {
      await sendEmail({
        email: user.email,
        subject: "Reset Password Request",
        message: `Click this link to reset your password (valid for 30 minutes): ${resetPasswordUrl}`,
      });
    } catch (mailError) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      console.log(mailError);
      return res.status(500).json({
        success: false,
        message: "Could not send the email. Please try again later.",
      });
    }

    return res.status(200).json(genericReply);
  } catch (error) {
    return handleError(res, error);
  }
};

const resetPassword = async (req, res) => {
  try {
    const hashed = crypto.createHash("sha256").update(req.params.token).digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpire: { $gt: Date.now() },
    }).select("+resetPasswordToken +resetPasswordExpire");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Reset link is invalid or has expired",
      });
    }

    const { password, confirmPassword } = req.body;

    if (!password || password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match",
      });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please login.",
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const updatePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword, confirmNewPassword } = req.body;

    const user = await User.findById(req.user.id).select("+password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (!oldPassword || !(await user.comparePassword(oldPassword))) {
      return res.status(400).json({
        success: false,
        message: "Old password is incorrect",
      });
    }

    if (!newPassword || newPassword !== confirmNewPassword) {
      return res.status(400).json({
        success: false,
        message: "New passwords do not match",
      });
    }

    user.password = newPassword;
    await user.save();

    sendToken(user, 200, res, "Password updated successfully");
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------- admin: user management
// There is NO public register. Only the admin creates accounts.
const createUser = async (req, res) => {
  try {
    const { institutionalId, name, email, password, role, departmentId, phone } = req.body;

    if (!institutionalId || !name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "institutionalId, name, email, password and role are required",
      });
    }

    const existing = await User.findOne({
      $or: [{ email: normalizeEmail(email) }, { institutionalId }],
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: "Email or institutional ID is already registered",
      });
    }

    // plain password goes in, the model hashes it (pre-save)
    const user = await User.create({
      institutionalId, name, email, password, role, departmentId, phone,
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const getUsers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.status = req.query.status;

    const users = await User.find(filter)
      .populate("departmentId", "name code")
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, users });
  } catch (error) {
    return handleError(res, error);
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      message: "User status updated",
      user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

const updateUserDepartment = async (req, res) => {
  try {
    const { departmentId } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    if (!departmentId || !mongoose.isValidObjectId(departmentId)) {
      return res.status(400).json({ success: false, message: "A valid departmentId is required" });
    }

    const department = await Department.findById(departmentId);
    if (!department || department.status !== "Active") {
      return res.status(400).json({ success: false, message: "Department not found or not active" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { departmentId },
      { new: true }
    ).populate("departmentId", "name code");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Department assigned",
      user,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export {
  loginUser,
  getMe,
  updateProfile,
  logoutUser,
  resetPasswordRequest,
  resetPassword,
  updatePassword,
  createUser,
  getUsers,
  updateUserStatus,
  updateUserDepartment
};