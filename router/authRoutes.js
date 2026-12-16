import { Router } from "express";
import {
  loginUser, getMe, updateProfile, logoutUser,
  resetPasswordRequest, resetPassword, updatePassword,
  createUser, getUsers, updateUserStatus,
  updateUserDepartment
} from "../controllers/authController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.post("/login", loginUser);
router.post("/forgot-password", resetPasswordRequest);
router.put("/reset-password/:token", resetPassword);

router.get("/me", protect, getMe);
router.put("/me", protect, updateProfile);
router.put("/update-password", protect, updatePassword);
router.post("/logout", protect, logoutUser);

router.get("/users", protect, authorize("admin"), getUsers);
router.post("/users", protect, authorize("admin"), createUser);
router.patch("/users/:id/status", protect, authorize("admin"), updateUserStatus);
router.patch("/users/:id/department", protect, authorize("admin"), updateUserDepartment);

export default router;