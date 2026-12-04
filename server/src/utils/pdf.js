import PDFDocument from "pdfkit";
import * as TxnModel from "../models/transaction.model.js";

// ── Brand palette ────────────────────────────────────────────────────────────
const C = {
  bark:    "#3E2C24",
  espresso:"#5A3F31",
  oat:     "#E8DCCB",
  muted:   "#777777",
  dark:    "#222222",
};

/**
 * Generates a PDF receipt for the given transaction ID.
 * Fetches the transaction (with items) from the DB, then renders
 * a styled A6 receipt using PDFKit.
 *
 * @param {number} transactionId
 * @returns {Promise<Buffer>} Raw PDF bytes, ready to pipe as an HTTP response.
 *
 * @example
 * // In an Express route handler:
 * const buf = await generateBillPdf(req.params.id);
 * res.set({
 *   "Content-Type":        "application/pdf",
 *   "Content-Disposition": `inline; filename="bill-${id}.pdf"`,
 *   "Content-Length":      buf.length,
 * });
 * res.send(buf);
 */
export async function generateBillPdf(transactionId) {
  const txn = await TxnModel.getWithItems(Number(transactionId));
  if (!txn) {
    const err = new Error("Transaction not found");
    err.status = 404;
    throw err;
  }

  return new Promise((resolve, reject) => {
    const doc    = new PDFDocument({ size: "A6", margin: 30, autoFirstPage: true });
    const chunks = [];

    doc.on("data",  (c)   => chunks.push(c));
    doc.on("end",   ()    => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    const L = 30;                         // left margin
    const W = doc.page.width - L * 2;    // usable width
    const R = L + W;                      // right edge

    const hRule = () => {
      doc
        .strokeColor(C.oat).lineWidth(0.5)
        .moveTo(L, doc.y).lineTo(R, doc.y)
        .stroke()
        .moveDown(0.35);
    };

    // ── Header ───────────────────────────────────────────────────────────────
    doc
      .fillColor(C.bark).font("Helvetica-Bold").fontSize(18)
      .text("RISTA COFFEE", L, doc.y, { align: "center", width: W })
      .moveDown(0.1)
      .fillColor(C.espresso).font("Helvetica").fontSize(8)
      .text("Artisan Café & Roastery", { align: "center", width: W })
      .moveDown(0.5);

    hRule();

    // ── Bill meta ────────────────────────────────────────────────────────────
    const metaY0 = doc.y;
    doc.font("Helvetica").fontSize(7.5).fillColor(C.dark);

    const metaRows = [
      ["Bill No",  `#${String(txn.id).padStart(6, "0")}`],
      ["Date",     new Date(txn.created_at).toLocaleString("en-IN", { hour12: true })],
      ["Staff",    txn.staff_name || "—"],
      [
        "Table",
        txn.table_number
          ? `${txn.location}  ·  ${txn.table_number}`
          : txn.location ?? "—",
      ],
    ];

    for (const [label, value] of metaRows) {
      const y = doc.y;
      doc
        .font("Helvetica-Bold").text(label, L, y, { width: W * 0.38, continued: false })
        .font("Helvetica").text(value, L + W * 0.38, y, { width: W * 0.62, align: "right" });
    }

    doc.moveDown(0.4);
    hRule();

    // ── Column headers ───────────────────────────────────────────────────────
    const col = {
      item: L,
      qty:  L + W * 0.50,
      rate: L + W * 0.65,
      amt:  L + W * 0.80,
    };
    const colW = {
      item: W * 0.50,
      qty:  W * 0.15,
      rate: W * 0.15,
      amt:  W * 0.20,
    };

    const hdrY = doc.y;
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(C.espresso);
    doc.text("Item",  col.item, hdrY, { width: colW.item });
    doc.text("Qty",   col.qty,  hdrY, { width: colW.qty,  align: "center" });
    doc.text("Rate",  col.rate, hdrY, { width: colW.rate, align: "right" });
    doc.text("Total", col.amt,  hdrY, { width: colW.amt,  align: "right" });
    doc.moveDown(0.25);
    hRule();

    // ── Line items ───────────────────────────────────────────────────────────
    doc.font("Helvetica").fontSize(7.5).fillColor(C.dark);

    for (const item of txn.items) {
      const lineTotal = Number(
        item.line_total ?? item.unit_price * item.quantity
      ).toFixed(2);

      const rY = doc.y;
      doc.text(item.item_name,                        col.item, rY, { width: colW.item });
      doc.text(String(item.quantity),                  col.qty,  rY, { width: colW.qty,  align: "center" });
      doc.text(`₹${Number(item.unit_price).toFixed(2)}`, col.rate, rY, { width: colW.rate, align: "right" });
      doc.text(`₹${lineTotal}`,                        col.amt,  rY, { width: colW.amt,  align: "right" });

      // Print modifiers in a smaller muted line if present
      if (item.modifiers) {
        let mods = item.modifiers;
        if (typeof mods === "string") {
          try {
            mods = JSON.parse(mods);
          } catch {
            mods = [mods];
          }
        }

        if (Array.isArray(mods) && mods.length) {
          doc
            .font("Helvetica-Oblique").fontSize(6.5).fillColor(C.muted)
            .text(`  ${mods.join(", ")}`, col.item, doc.y, { width: colW.item })
            .font("Helvetica").fontSize(7.5).fillColor(C.dark);
        }
      }
    }

    // ── Lounge surcharge line ─────────────────────────────────────────────────
    if (Number(txn.lounge_surcharge) > 0) {
      const surY = doc.y;
      doc
        .font("Helvetica-Oblique").text("Lounge Surcharge", col.item, surY, { width: colW.item })
        .font("Helvetica")
        .text("",                                    col.qty,  surY, { width: colW.qty,  align: "center" })
        .text("",                                    col.rate, surY, { width: colW.rate, align: "right" })
        .text(`₹${Number(txn.lounge_surcharge).toFixed(2)}`, col.amt, surY, { width: colW.amt, align: "right" });
    }

    doc.moveDown(0.35);
    hRule();

    // ── Subtotal / GST rows ───────────────────────────────────────────────────
    doc.font("Helvetica").fontSize(7.5).fillColor(C.dark);
    const gstAmount = (Number(txn.total_net) - Number(txn.total_gross)).toFixed(2);

    for (const [label, value] of [
      ["Subtotal", `₹${Number(txn.total_gross).toFixed(2)}`],
      ["GST (5%)", `₹${gstAmount}`],
    ]) {
      const y = doc.y;
      doc
        .text(label,  L, y, { width: W * 0.70 })
        .text(value,  L + W * 0.70, y, { width: W * 0.30, align: "right" });
    }

    // ── Grand total band ──────────────────────────────────────────────────────
    doc.moveDown(0.25);
    const bandH  = 18;
    const bandY  = doc.y;
    doc.rect(L, bandY, W, bandH).fill(C.oat);

    doc
      .font("Helvetica-Bold").fontSize(9).fillColor(C.bark)
      .text("TOTAL",                                   L + 4,       bandY + 4, { width: W * 0.65 })
      .text(`₹${Number(txn.total_net).toFixed(2)}`,   L + W * 0.65, bandY + 4, { width: W * 0.35 - 4, align: "right" });

    doc.moveDown(1.2);

    // ── Payment method ────────────────────────────────────────────────────────
    doc.font("Helvetica").fontSize(7.5).fillColor(C.muted)
       .text(`Paid via ${txn.payment_method}`, { align: "center", width: W });

    if (txn.payment_method === "Split" && txn.split_details) {
      const details =
        typeof txn.split_details === "string"
          ? JSON.parse(txn.split_details)
          : txn.split_details;
      const parts = Object.entries(details)
        .map(([method, amount]) => `${method} ₹${Number(amount).toFixed(2)}`)
        .join("  ·  ");
      doc.text(`(${parts})`, { align: "center", width: W });
    }

    // ── QR order badge ────────────────────────────────────────────────────────
    if (txn.is_qr_order) {
      doc.moveDown(0.3)
         .font("Helvetica-Oblique").fontSize(7).fillColor(C.espresso)
         .text("Placed via QR code", { align: "center", width: W });
    }

    if (txn.custom_note) {
      doc.moveDown(0.35);
      hRule();
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor(C.espresso)
         .text("Customer Note", L, doc.y, { width: W });
      doc.font("Helvetica").fontSize(7.2).fillColor(C.dark)
         .text(String(txn.custom_note), L, doc.y + 2, { width: W });
    }

    doc.moveDown(0.6);
    hRule();
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(C.espresso)
       .text(`Served by: ${txn.staff_name || "Rista Staff"}`, { align: "left", width: W });

    const signY = doc.y + 8;
    doc
      .strokeColor(C.oat)
      .lineWidth(0.8)
      .moveTo(L + W * 0.52, signY)
      .lineTo(R, signY)
      .stroke();
    doc
      .font("Helvetica-Oblique")
      .fontSize(6.8)
      .fillColor(C.muted)
      .text("Digital Signature", L + W * 0.52, signY + 3, { width: W * 0.48, align: "right" });

    // ── Footer ────────────────────────────────────────────────────────────────
    doc.moveDown(1.2);
    hRule();
    doc
      .font("Helvetica-Oblique").fontSize(7).fillColor(C.espresso)
      .text("Thank you for visiting Rista Coffee!", { align: "center", width: W })
      .text("www.ristacoffee.com  ·  @ristacoffee",  { align: "center", width: W });

    doc.end();
  });
}
