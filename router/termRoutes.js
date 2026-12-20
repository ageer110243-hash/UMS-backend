import { Router } from "express";
import {
  createTerm,
  getTerms,
  getTerm,
  updateTerm,
  setTermStatus,
} from "../controllers/termController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.get("/", getTerms);
router.get("/:id", getTerm);

router.post("/", authorize("admin"), createTerm);
router.put("/:id", authorize("admin"), updateTerm);
router.patch("/:id/status", authorize("admin"), setTermStatus);

export default router;