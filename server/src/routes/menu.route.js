import { Router } from "express";
import {
	createMenuItem,
	getLowStock,
	listItems,
	listItemsForAdmin,
	removeMenuItem,
	updateMenuItem,
} from "../controllers/menu.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

const router = Router();

/**
 * GET /api/menu
 * Returns all active menu items. Optional ?category=Coffee filter.
 */
router.get("/", listItems);
router.get("/admin/all", requireAuth, requireRole("admin"), listItemsForAdmin);
router.post("/", requireAuth, requireRole("admin"), createMenuItem);
router.put("/:id", requireAuth, requireRole("admin"), updateMenuItem);
router.delete("/:id", requireAuth, requireRole("admin"), removeMenuItem);

/**
 * GET /api/menu/low-stock
 * Admin-only: items at or below their low_stock_threshold.
 */
router.get("/low-stock", requireAuth, requireRole("admin"), getLowStock);

export default router;
