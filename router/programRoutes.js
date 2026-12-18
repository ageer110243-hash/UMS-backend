import { Router } from "express";
import {
  createProgram,
  getPrograms,
  getProgram,
  updateProgram,
  archiveProgram,
} from "../controllers/programController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect); // sab routes par login zaroori

router.get("/", getPrograms);
router.get("/:id", getProgram);

router.post("/", authorize("admin"), createProgram);
router.put("/:id", authorize("admin"), updateProgram);
router.delete("/:id", authorize("admin"), archiveProgram);

export default router;