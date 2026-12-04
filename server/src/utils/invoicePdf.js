import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";
import * as TxnModel from "../models/transaction.model.js";

const GST_RATE = 0.05;

function toMoney(n) {
  return `Rs. ${Number(n || 0).toFixed(2)}`;
}

function safeModifiers(modifiers) {
  if (!modifiers) return [];
  if (Array.isArray(modifiers)) return modifiers;
  if (typeof modifiers === "string") {
    try {
      const parsed = JSON.parse(modifiers);
      return Array.isArray(parsed) ? parsed : [String(modifiers)];
    } catch {
      return [String(modifiers)];
    }
  }
  return [];
}

function formatDateParts(ts) {
  const date = new Date(ts);
  const datePart = date.toLocaleDateString("en-GB");
  const timePart = date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return { datePart, timePart };
}

async function loadLogoDataUri() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const logoPath = path.resolve(__dirname, "../../../client/public/images/RISTA.jpg");
  const bytes = await fs.readFile(logoPath);
  return `data:image/jpeg;base64,${bytes.toString("base64")}`;
}

function buildInvoiceHtml({ txn, logoDataUri }) {
  const rows = txn.items.map((item, idx) => {
    const qty = Number(item.quantity || 0);
    const rate = Number(item.unit_price || 0);
    const total = qty * rate;
    const modifiers = safeModifiers(item.modifiers);

    return `
      <tr>
        <td class="sl">${idx + 1}</td>
        <td class="desc">
          <div class="item-name">${item.item_name ?? "Item"}</div>
          ${modifiers.length ? `<div class="mods">${modifiers.map((m) => `+ ${m}`).join("<br/>")}</div>` : ""}
        </td>
        <td class="num">${toMoney(rate)}</td>
        <td class="num">${qty}</td>
        <td class="num">${toMoney(total)}</td>
      </tr>
    `;
  }).join("");

  const itemsSubtotal = txn.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0
  );
  const loungeFee = Number(txn.lounge_surcharge || 0);
  const subtotal = Number((itemsSubtotal + loungeFee).toFixed(2));
  const gst = Number((subtotal * GST_RATE).toFixed(2));
  const grandTotal = Number((subtotal + gst).toFixed(2));

  const { datePart, timePart } = formatDateParts(txn.created_at);

  return `
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <style>
      @page { size: A4; margin: 22px; }
      body {
        margin: 0;
        font-family: "Segoe UI", Arial, sans-serif;
        color: #3E2723;
        background: #FDFBF7;
      }
      .invoice {
        min-height: 100%;
        border: 1px solid #E7DFD3;
        background: #FDFBF7;
        padding: 0 26px 24px;
        box-sizing: border-box;
      }
      .top-border, .bottom-border {
        height: 10px;
        background: #3E2723;
      }
      .header {
        text-align: center;
        padding: 20px 0 10px;
      }
      .logo {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid #3E2723;
      }
      .brand {
        margin-top: 10px;
        font-size: 32px;
        font-weight: 700;
        letter-spacing: 1px;
      }
      .subtitle {
        margin-top: 4px;
        font-size: 13px;
      }
      .meta {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        margin-top: 18px;
      }
      .meta-left h2 {
        margin: 0 0 10px;
        font-size: 34px;
        letter-spacing: 1px;
      }
      .meta-left .label {
        font-weight: 700;
        font-size: 12px;
        margin-bottom: 6px;
      }
      .meta-line {
        font-size: 13px;
        margin: 4px 0;
      }
      .meta-right {
        text-align: right;
        font-size: 13px;
        margin-top: 8px;
      }
      .meta-right div { margin: 6px 0; }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 20px;
        font-size: 13px;
      }
      thead th {
        text-align: left;
        padding: 8px 4px;
        border-bottom: 1px solid #BCAAA4;
        font-size: 12px;
        letter-spacing: 0.4px;
      }
      tbody td {
        padding: 10px 4px;
        vertical-align: top;
      }
      .sl { width: 42px; }
      .desc { width: 46%; }
      .num { text-align: right; white-space: nowrap; }
      .item-name { font-weight: 600; }
      .mods {
        margin-top: 4px;
        font-size: 11px;
        color: #5D4037;
        font-style: italic;
        line-height: 1.4;
      }
      .summary {
        margin-top: 18px;
        margin-left: auto;
        width: 320px;
        font-size: 13px;
      }
      .sum-row {
        display: flex;
        justify-content: space-between;
        padding: 4px 0;
      }
      .sum-row.grand {
        margin-top: 6px;
        border-top: 1px solid #BCAAA4;
        padding-top: 8px;
        font-size: 15px;
        font-weight: 700;
      }
      .footer {
        margin-top: 28px;
        text-align: center;
        font-size: 12px;
      }
    </style>
  </head>
  <body>
    <div class="invoice">
      <div class="top-border"></div>
      <div class="header">
        <img class="logo" src="${logoDataUri}" alt="RISTA" />
        <div class="brand">RISTA COFFEE</div>
        <div class="subtitle">Artisan Café & Roastery</div>
      </div>

      <section class="meta">
        <div class="meta-left">
          <h2>INVOICE</h2>
          <div class="label">PAYMENT INFO</div>
          <div class="meta-line">Payment Mode: ${txn.payment_method ?? "—"}</div>
          <div class="meta-line">Location: ${txn.location ?? "—"}</div>
        </div>
        <div class="meta-right">
          <div><strong>DATE:</strong> ${datePart}</div>
          <div><strong>TIME:</strong> ${timePart}</div>
          <div><strong>INVOICE #:</strong> ${txn.id}</div>
        </div>
      </section>

      <table>
        <thead>
          <tr>
            <th class="sl">SL.</th>
            <th>ITEM DESCRIPTION</th>
            <th class="num">PRICE</th>
            <th class="num">QTY.</th>
            <th class="num">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          ${loungeFee > 0 ? `
            <tr>
              <td class="sl">${txn.items.length + 1}</td>
              <td class="desc">
                <div class="item-name">Lounge Access</div>
              </td>
              <td class="num">${toMoney(loungeFee)}</td>
              <td class="num">1</td>
              <td class="num">${toMoney(loungeFee)}</td>
            </tr>
          ` : ""}
        </tbody>
      </table>

      <div class="summary">
        <div class="sum-row"><span>SUB TOTAL:</span><span>${toMoney(subtotal)}</span></div>
        <div class="sum-row"><span>GST (5%):</span><span>${toMoney(gst)}</span></div>
        <div class="sum-row grand"><span>GRAND TOTAL:</span><span>${toMoney(grandTotal)}</span></div>
      </div>

      <div class="footer">
        <div class="bottom-border"></div>
        <div style="margin-top:10px;">Thank you for visiting! | www.ristacoffee.com</div>
      </div>
    </div>
  </body>
</html>
  `;
}

export async function generateInvoicePdf(transactionId) {
  const txn = await TxnModel.getWithItems(Number(transactionId));
  if (!txn) {
    const err = new Error("Transaction not found");
    err.status = 404;
    throw err;
  }

  const logoDataUri = await loadLogoDataUri();
  const html = buildInvoiceHtml({ txn, logoDataUri });

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "8mm", right: "8mm", bottom: "8mm", left: "8mm" },
    });
    return Buffer.isBuffer(pdf) ? pdf : Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
