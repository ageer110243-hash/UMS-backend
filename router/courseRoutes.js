import { Router } from "express";
import {
  createCourse,
  getCourses,
  getCourse,
  updateCourse,
  archiveCourse,
} from "../controllers/courseController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect); // sab routes par login zaroori

router.get("/", getCourses);
router.get("/:id", getCourse);

router.post("/", authorize("admin"), createCourse);
router.put("/:id", authorize("admin"), updateCourse);
router.delete("/:id", authorize("admin"), archiveCourse);

export default router;