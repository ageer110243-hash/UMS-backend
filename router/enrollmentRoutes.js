import { Router } from "express";
import {
  createEnrollment,
  dropEnrollment,
  getMyEnrollments,
  getSectionRoster,
} from "../controllers/enrollmentController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.post("/", authorize("student"), createEnrollment);
router.get("/my", authorize("student"), getMyEnrollments);
router.get("/section/:sectionId", authorize("admin", "professor", "hod"), getSectionRoster);
router.patch("/:id/drop", authorize("student", "admin"), dropEnrollment);

export default router;