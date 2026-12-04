import { pool, closePool } from "../src/config/database.js";

const MIN_ORDERS_PER_DAY = 16;
const MAX_ORDERS_PER_DAY = 30;
const DAY_COUNT = 365;
const DEMO_TAG_PREFIX = "DEMO_1Y_";
const GST_RATE = 0.05;

const LOCATIONS = ["Indoor", "Outdoor", "Terrace", "Garden", "Lounge"];
const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Split"];

const round2 = (v) => Number(v.toFixed(2));

function mulberry32(seed) {
  let t = seed >>> 0;
  return function rand() {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}

function toMySqlDateTime(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

async function ensureShiftIds(conn, staffIds) {
  const [existing] = await conn.query("SELECT id FROM shifts ORDER BY id ASC");
  if (existing.length > 0) return existing.map((s) => Number(s.id));

  const fallbackUserId = staffIds[0];
  const start = new Date();
  start.setMonth(start.getMonth() - 12);
  start.setHours(8, 0, 0, 0);

  const end = new Date(start);
  end.setHours(16, 0, 0, 0);

  const [insert] = await conn.execute(
    `INSERT INTO shifts (user_id, start_time, end_time, opening_cash, closing_cash, status)
     VALUES (?, ?, ?, ?, ?, 'closed')`,
    [fallbackUserId, toMySqlDateTime(start), toMySqlDateTime(end), 2000, 8500]
  );

  return [Number(insert.insertId)];
}

async function seedOneYearData() {
  const conn = await pool.getConnection();
  let insertedTransactions = 0;
  let insertedItems = 0;
  const dailyCounts = [];

  try {
    const [menuRows] = await conn.query(
      `SELECT id, unit_price
       FROM menu_items
       WHERE status = 'active'
       ORDER BY id ASC`
    );
    if (!menuRows.length) {
      throw new Error("No active menu items found. Seed menu_items first.");
    }

    const [staffRows] = await conn.query(
      `SELECT id
       FROM users
       WHERE role = 'staff' AND is_active = 1
       ORDER BY id ASC`
    );
    if (!staffRows.length) {
      throw new Error("No active staff users found. Seed users first.");
    }

    const staffIds = staffRows.map((r) => Number(r.id));
    const shiftIds = await ensureShiftIds(conn, staffIds);

    // Idempotent reset for this demo dataset.
    await conn.beginTransaction();
    await conn.query(
      `DELETE ti
       FROM transaction_items ti
       INNER JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.custom_note LIKE ?`,
      [`${DEMO_TAG_PREFIX}%`]
    );
    await conn.query(
      `DELETE FROM transactions
       WHERE custom_note LIKE ?`,
      [`${DEMO_TAG_PREFIX}%`]
    );
    await conn.commit();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    start.setDate(start.getDate() - (DAY_COUNT - 1));

    for (let dayOffset = 0; dayOffset < DAY_COUNT; dayOffset += 1) {
      const baseDay = new Date(start);
      baseDay.setDate(baseDay.getDate() + dayOffset);

      const daySeed = Number(`${baseDay.getFullYear()}${String(baseDay.getMonth() + 1).padStart(2, "0")}${String(baseDay.getDate()).padStart(2, "0")}`);
      const rand = mulberry32(daySeed);

      const orderCount = MIN_ORDERS_PER_DAY + Math.floor(rand() * (MAX_ORDERS_PER_DAY - MIN_ORDERS_PER_DAY + 1));
      dailyCounts.push(orderCount);

      await conn.beginTransaction();

      for (let i = 0; i < orderCount; i += 1) {
        const location = pick(rand, LOCATIONS);
        const paymentMethod = pick(rand, PAYMENT_METHODS);
        const userId = pick(rand, staffIds);
        const shiftId = pick(rand, shiftIds);

        const createdAt = new Date(baseDay);
        createdAt.setHours(8 + Math.floor(rand() * 14), Math.floor(rand() * 60), Math.floor(rand() * 60), 0);

        const itemCount = 1 + Math.floor(rand() * 3);
        let totalGross = 0;
        const lineItems = [];

        for (let itemIdx = 0; itemIdx < itemCount; itemIdx += 1) {
          const m = pick(rand, menuRows);
          const qty = 1 + Math.floor(rand() * 3);
          const unitPrice = Number(m.unit_price);
          totalGross += unitPrice * qty;

          lineItems.push({
            menuItemId: Number(m.id),
            quantity: qty,
            unitPrice,
            modifiers: null,
          });
        }

        const loungeSurcharge = location === "Lounge" && rand() > 0.5 ? 250 : 0;
        totalGross = round2(totalGross + loungeSurcharge);
        const totalNet = round2(totalGross * (1 + GST_RATE));
        const isQrOrder = rand() > 0.8 ? 1 : 0;
        const tableNumber = `${location[0]}${1 + Math.floor(rand() * 24)}`;
        const splitDetails = paymentMethod === "Split"
          ? JSON.stringify({ Cash: round2(totalNet * 0.55), UPI: round2(totalNet * 0.45) })
          : null;

        const [txnResult] = await conn.execute(
          `INSERT INTO transactions
             (user_id, shift_id, total_gross, total_net, lounge_surcharge,
              location, table_number, arrival_time, departure_time, custom_note,
              payment_method, split_details, is_qr_order, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, 'completed', ?)`,
          [
            userId,
            shiftId,
            totalGross,
            totalNet,
            loungeSurcharge,
            location,
            tableNumber,
            `${DEMO_TAG_PREFIX}${baseDay.toISOString().slice(0, 10)}`,
            paymentMethod,
            splitDetails,
            isQrOrder,
            toMySqlDateTime(createdAt),
          ]
        );

        const transactionId = Number(txnResult.insertId);
        insertedTransactions += 1;

        const placeholders = lineItems.map(() => "(?, ?, ?, ?, ?)").join(", ");
        const values = [];
        for (const li of lineItems) {
          values.push(transactionId, li.menuItemId, li.quantity, li.unitPrice, li.modifiers);
        }

        await conn.query(
          `INSERT INTO transaction_items (transaction_id, menu_item_id, quantity, unit_price, modifiers)
           VALUES ${placeholders}`,
          values
        );
        insertedItems += lineItems.length;
      }

      await conn.commit();
    }

    const minOrders = Math.min(...dailyCounts);
    const maxOrders = Math.max(...dailyCounts);
    console.log("One-year demo dataset seeded successfully.");
    console.log(`Days: ${DAY_COUNT}`);
    console.log(`Transactions inserted: ${insertedTransactions}`);
    console.log(`Transaction items inserted: ${insertedItems}`);
    console.log(`Orders/day range: min=${minOrders}, max=${maxOrders}`);
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    conn.release();
  }
}

seedOneYearData()
  .catch((err) => {
    console.error("Failed to seed one-year demo data:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
