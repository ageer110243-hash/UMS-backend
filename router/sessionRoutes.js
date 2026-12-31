import { Router } from "express";
import {
  createSession,
  getSessions,
  getSession,
  updateSession,
  setSessionStatus,
} from "../controllers/sessionController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.get("/", getSessions);
router.get("/:id", getSession);

router.post("/", authorize("admin", "professor"), createSession);
router.put("/:id", authorize("admin", "professor"), updateSession);
router.patch("/:id/status", authorize("admin", "professor"), setSessionStatus);

export default router;