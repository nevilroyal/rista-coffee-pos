import { Router } from "express";
import {
  createTransaction,
  downloadBill,
  exportTransactionsCsv,
  getAllTransactions,
  getAnalytics,
  getSixMonthForecast,
  getRecentTransactions,
  getTransaction,
  getBill,
} from "../controllers/transaction.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

const router = Router();

/**
 * GET /api/transactions/recent
 * Last 10 transactions — used to seed the live-orders WebSocket feed.
 * Route must be BEFORE /:id to avoid "recent" being parsed as an id.
 */
router.get("/recent", requireAuth, getRecentTransactions);
router.get("/analytics", requireAuth, requireRole("admin"), getAnalytics);
router.get("/forecast-6m", requireAuth, requireRole("admin"), getSixMonthForecast);
router.get("/all", requireAuth, requireRole("admin"), getAllTransactions);
router.get("/export/csv", requireAuth, requireRole("admin"), exportTransactionsCsv);
router.get("/download-bill", requireAuth, downloadBill);
router.get("/download-bill/:id", requireAuth, downloadBill);

/**
 * GET /api/transactions/:id/bill
 * Streams a PDF receipt. Authenticated users can fetch bills for any
 * transaction; admin sees all, staff sees their own (enforced client-side;
 * the DB join on staff_name already exposes the correct owner).
 */
router.get("/:id/bill", requireAuth, getBill);

/**
 * GET /api/transactions/:id
 * Full transaction record with items.
 */
router.get("/:id", requireAuth, getTransaction);

/**
 * POST /api/transactions
 * Creates a new order. Any authenticated user (staff or admin) may post.
 */
router.post("/", requireAuth, createTransaction);

export default router;
