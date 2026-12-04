import { z } from "zod";
import * as MenuModel from "../models/menu.model.js";
import * as TxnModel from "../models/transaction.model.js";
import * as ShiftModel from "../models/shift.model.js";
import { generateInvoicePdf } from "../utils/invoicePdf.js";
import { getIo } from "../sockets/index.js";

const GST_RATE = 0.05; // 5% GST / service charge

// ── Zod validation schema ────────────────────────────────────────────────────
const createTxnSchema = z.object({
  shift_id: z.number().int().positive().nullable().optional(),
  location: z
    .enum(["Indoor", "Outdoor", "Terrace", "Garden", "Lounge"])
    .default("Indoor"),
  table_number:    z.string().max(10).nullable().optional(),
  arrival_time:    z.string().datetime({ offset: true }).nullable().optional(),
  departure_time:  z.string().datetime({ offset: true }).nullable().optional(),
  custom_note:     z.string().max(500).nullable().optional(),
  payment_method:  z.enum(["Cash", "UPI", "Card", "Split"]),
  split_details:   z.record(z.number().positive()).nullable().optional(),
  lounge_surcharge: z.number().min(0).default(0),
  is_qr_order:     z.boolean().default(false),
  items: z
    .array(
      z.object({
        menu_item_id: z.number().int().positive(),
        quantity:     z.number().int().min(1),
        modifiers:    z.array(z.string()).nullable().optional(),
      })
    )
    .min(1, "Order must contain at least one item"),
});

// ── Controllers ──────────────────────────────────────────────────────────────

/**
 * POST /api/transactions
 * Validates input, resolves server-side prices, runs a DB transaction,
 * deducts inventory, and emits "new_order" over WebSocket.
 */
export const createTransaction = async (req, res, next) => {
  try {
    const parsed = createTxnSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(422)
        .json({ errors: parsed.error.flatten().fieldErrors });
    }
    const body = parsed.data;

    // Resolve unit prices from DB — never trust client-sent prices
    const itemsWithPrices = await Promise.all(
      body.items.map(async (item) => {
        const menuItem = await MenuModel.findById(item.menu_item_id);
        if (!menuItem || menuItem.status !== "active") {
          const err = new Error(
            `Menu item ${item.menu_item_id} not found or unavailable`
          );
          err.status = 422;
          throw err;
        }
        return {
          menuItemId: item.menu_item_id,
          quantity:   item.quantity,
          unitPrice:  Number(menuItem.unit_price),
          modifiers:  item.modifiers ?? null,
        };
      })
    );

    // Calculate totals server-side
    const subtotal   = itemsWithPrices.reduce(
      (sum, i) => sum + i.unitPrice * i.quantity,
      0
    );
    const totalGross = Number((subtotal + (body.lounge_surcharge ?? 0)).toFixed(2));
    const totalNet   = Number((totalGross * (1 + GST_RATE)).toFixed(2));

    const openShift = await ShiftModel.getOpenShiftByUser(req.user.id);
    const resolvedShiftId = body.shift_id ?? openShift?.id ?? null;

    if (!resolvedShiftId) {
      return res.status(422).json({
        message: "Open a shift before placing orders.",
      });
    }

    const txnData = {
      userId:          req.user.id,
      shiftId:         resolvedShiftId,
      totalGross,
      totalNet,
      loungeSurcharge: body.lounge_surcharge ?? 0,
      location:        body.location,
      tableNumber:     body.table_number     ?? null,
      arrivalTime:     body.arrival_time     ?? null,
      departureTime:   body.departure_time   ?? null,
      customNote:      body.custom_note      ?? null,
      paymentMethod:   body.payment_method,
      splitDetails:    body.split_details    ?? null,
      isQrOrder:       body.is_qr_order      ?? false,
    };

    const created     = await TxnModel.createWithItems(txnData, itemsWithPrices);
    const fullRecord  = await TxnModel.getWithItems(created.id);

    // Broadcast to all clients watching the orders feed
    const io = getIo();
    if (io) {
      io.to("orders-room").emit("new_order", fullRecord);
      io.to("orders-room").emit("menu_updated", { action: "inventory_changed" });
    }

    res.status(201).json({ transaction: fullRecord });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/transactions/recent
 * Returns the 10 most recent transactions (summary rows).
 * Called by the frontend to initialise the live-orders feed.
 */
export const getRecentTransactions = async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 10;
    const transactions = await TxnModel.getRecent(Math.min(Math.max(limit, 1), 200));
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
};

export const getAnalytics = async (req, res, next) => {
  try {
    const range = String(req.query.range ?? "1M").toUpperCase();
    const rangeToDays = {
      "1D": 1,
      "1W": 7,
      "1M": 30,
      "3M": 90,
      "6M": 180,
      "1Y": 365,
      "MAX": null,
    };
    const revenueDays = Object.prototype.hasOwnProperty.call(rangeToDays, range)
      ? rangeToDays[range]
      : 30;

    const [kpis, revenueByDay, revenueByZone, topItems, topCategories] = await Promise.all([
      TxnModel.getKpis(),
      TxnModel.getRevenueByDay(revenueDays),
      TxnModel.getRevenueByZone(),
      TxnModel.getTopItems(7),
      TxnModel.getTopCategories(),
    ]);

    res.json({
      kpis,
      revenueByDay,
      revenueByZone,
      topItems,
      topCategories,
    });
  } catch (err) {
    next(err);
  }
};

export const getSixMonthForecast = async (_req, res, next) => {
  try {
    const data = await TxnModel.getSixMonthForecast(12, 6);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

export const getAllTransactions = async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 1000;
    const transactions = await TxnModel.getAllForAdmin(limit);
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
};

const csvEscape = (value) => {
  if (value == null) return "";
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

export const exportTransactionsCsv = async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 10000;
    const rows = await TxnModel.getAllForCsv(limit);

    const headers = [
      "transaction_id",
      "created_at",
      "staff_name",
      "shift_id",
      "opening_cash",
      "closing_cash",
      "location",
      "table_number",
      "payment_method",
      "status",
      "is_qr_order",
      "total_gross",
      "gst_amount",
      "total_net",
      "lounge_surcharge",
      "custom_note",
      "item_details",
    ];

    const lines = [headers.join(",")];
    for (const row of rows) {
      lines.push([
        row.id,
        row.created_at,
        row.staff_name,
        row.shift_id,
        row.opening_cash,
        row.closing_cash,
        row.location,
        row.table_number,
        row.payment_method,
        row.status,
        row.is_qr_order,
        row.total_gross,
        row.gst_amount,
        row.total_net,
        row.lounge_surcharge,
        row.custom_note,
        row.item_details,
      ].map(csvEscape).join(","));
    }

    const csv = lines.join("\n");
    res.set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions-${Date.now()}.csv"`,
    });
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/transactions/:id
 * Returns a single transaction with all its items.
 */
export const getTransaction = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid transaction ID" });
    }
    const transaction = await TxnModel.getWithItems(id);
    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }
    res.json({ transaction });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/transactions/:id/bill
 * Generates and streams a PDF receipt for the given transaction.
 */
export const getBill = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid transaction ID" });
    }
    const raw = await generateInvoicePdf(id);
    const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
    res.set({
      "Content-Type":        "application/pdf",
      "Content-Disposition": `inline; filename="bill-${id}.pdf"`,
      "Content-Length":      buf.length,
    });
    res.send(buf);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/transactions/download-bill/:id
 * GET /api/transactions/download-bill?id=<id>
 * Enterprise invoice endpoint backed by Puppeteer.
 */
export const downloadBill = async (req, res, next) => {
  try {
    const id = Number(req.params.id ?? req.query.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ message: "Valid transaction id is required." });
    }

    const raw = await generateInvoicePdf(id);
    const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${id}.pdf"`,
      "Content-Length": buf.length,
    });
    return res.send(buf);
  } catch (err) {
    next(err);
  }
};
