import { Router } from "express";
import {
  createSection,
  getSections,
  getSection,
  updateSection,
  setSectionStatus,
  archiveSection,
} from "../controllers/sectionController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect); // sab routes par login zaroori

router.get("/", getSections);
router.get("/:id", getSection);

router.post("/", authorize("admin"), createSection);
router.put("/:id", authorize("admin"), updateSection);
router.patch("/:id/status", authorize("admin"), setSectionStatus);
router.delete("/:id", authorize("admin"), archiveSection);

export default router;