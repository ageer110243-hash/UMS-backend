import { Router } from "express";
import {
  createDepartment,
  getDepartments,
  getDepartment,
  updateDepartment,
  assignHod,
  archiveDepartment,
} from "../controllers/departmentController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect); // is file ke sab routes par login zaroori

router.get("/", getDepartments);
router.get("/:id", getDepartment);

router.post("/", authorize("admin"), createDepartment);
router.put("/:id", authorize("admin"), updateDepartment);
router.patch("/:id/hod", authorize("admin"), assignHod);
router.delete("/:id", authorize("admin"), archiveDepartment);

export default router;