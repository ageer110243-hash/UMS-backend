import { Router } from "express";
import {
  createAcademicYear,
  getAcademicYears,
  getAcademicYear,
  updateAcademicYear,
  setAcademicYearStatus,
} from "../controllers/academicYearController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.get("/", getAcademicYears);
router.get("/:id", getAcademicYear);

router.post("/", authorize("admin"), createAcademicYear);
router.put("/:id", authorize("admin"), updateAcademicYear);
router.patch("/:id/status", authorize("admin"), setAcademicYearStatus);

export default router;