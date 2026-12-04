import { Router } from "express";
import healthRoutes      from "./health.route.js";
import authRoutes        from "./auth.route.js";
import menuRoutes        from "./menu.route.js";
import shiftRoutes       from "./shift.route.js";
import transactionRoutes from "./transaction.route.js";

const router = Router();

router.use(healthRoutes);
router.use("/auth",         authRoutes);
router.use("/menu",         menuRoutes);
router.use("/shifts",       shiftRoutes);
router.use("/transactions", transactionRoutes);

export default router;
