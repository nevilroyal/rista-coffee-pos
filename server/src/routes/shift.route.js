import { Router } from "express";
import { closeCurrentShift, getCurrentShift, listActiveShifts, listShiftHistory, startShift } from "../controllers/shift.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/current", requireAuth, getCurrentShift);
router.post("/start", requireAuth, requireRole("staff", "admin"), startShift);
router.post("/close", requireAuth, requireRole("staff", "admin"), closeCurrentShift);
router.get("/active", requireAuth, requireRole("admin"), listActiveShifts);
router.get("/history", requireAuth, requireRole("admin"), listShiftHistory);

export default router;
