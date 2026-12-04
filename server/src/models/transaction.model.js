import { pool } from "../config/database.js";

/**
 * Creates a transaction + its items inside a single DB transaction.
 * Deducts inventory_count for each item (floored at 0).
 * Returns the newly created transaction id plus the input data.
 */
export const createWithItems = async (txnData, items) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Insert transaction header (status = 'pending')
    const [txnResult] = await conn.execute(
      `INSERT INTO transactions
         (user_id, shift_id, total_gross, total_net, lounge_surcharge,
         location, table_number, arrival_time, departure_time, custom_note,
          payment_method, split_details, is_qr_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        txnData.userId,
        txnData.shiftId        ?? null,
        txnData.totalGross,
        txnData.totalNet,
        txnData.loungeSurcharge ?? 0,
        txnData.location        ?? "Indoor",
        txnData.tableNumber     ?? null,
        txnData.arrivalTime     ?? null,
        txnData.departureTime   ?? null,
        txnData.customNote      ?? null,
        txnData.paymentMethod,
        txnData.splitDetails ? JSON.stringify(txnData.splitDetails) : null,
        txnData.isQrOrder ? 1 : 0,
      ]
    );
    const transactionId = txnResult.insertId;

    // 2. Insert each order line and deduct inventory
    for (const item of items) {
      const [invResult] = await conn.execute(
        `UPDATE menu_items
         SET inventory_count = inventory_count - ?
         WHERE id = ? AND inventory_count >= ?`,
        [item.quantity, item.menuItemId, item.quantity]
      );

      if (!invResult.affectedRows) {
        const err = new Error(`Insufficient stock for menu item ${item.menuItemId}`);
        err.status = 422;
        throw err;
      }

      await conn.execute(
        `INSERT INTO transaction_items
           (transaction_id, menu_item_id, quantity, unit_price, modifiers)
         VALUES (?, ?, ?, ?, ?)`,
        [
          transactionId,
          item.menuItemId,
          item.quantity,
          item.unitPrice,
          item.modifiers ? JSON.stringify(item.modifiers) : null,
        ]
      );

    }

    // 3. Mark completed
    await conn.execute(
      "UPDATE transactions SET status = 'completed' WHERE id = ?",
      [transactionId]
    );

    await conn.commit();
    return { id: transactionId, ...txnData, status: "completed" };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

/**
 * Fetches a single transaction with all its items.
 * Used for receipt PDF and WebSocket payload.
 */
export const getWithItems = async (transactionId) => {
  const [txnRows] = await pool.execute(
    `SELECT t.*, u.username AS staff_name
     FROM transactions t
     LEFT JOIN users u ON u.id = t.user_id
     WHERE t.id = ?`,
    [transactionId]
  );
  const txn = txnRows[0];
  if (!txn) return null;

  const [items] = await pool.execute(
    `SELECT ti.quantity, ti.unit_price, ti.line_total, ti.modifiers,
            m.id AS menu_item_id, m.name AS item_name, m.category
     FROM transaction_items ti
     JOIN menu_items m ON m.id = ti.menu_item_id
     WHERE ti.transaction_id = ?`,
    [transactionId]
  );

  return { ...txn, items };
};

/**
 * Returns the N most recent completed transactions (summary rows).
 * Used for WebSocket initialisation and admin dashboard feed.
 */
export const getRecent = async (limit = 10) => {
  const [rows] = await pool.execute(
    `SELECT t.id, t.total_net, t.status, t.payment_method, t.custom_note,
            t.location, t.table_number, t.created_at,
            u.username AS staff_name,
            COUNT(ti.id) AS item_count
     FROM transactions t
     LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
     GROUP BY t.id
     ORDER BY t.created_at DESC
     LIMIT ?`,
    [limit]
  );
  return rows;
};

export const getKpis = async () => {
  const [[row]] = await pool.execute(
    `SELECT
      COUNT(*) AS total_transactions,
      COALESCE(SUM(total_net), 0) AS total_revenue,
      COALESCE(AVG(total_net), 0) AS avg_order
     FROM transactions`
  );
  return row;
};

export const getRevenueByDay = async (days = 30) => {
  const isMaxRange = days == null;
  const safeDays = Number.isFinite(Number(days)) ? Math.max(1, Math.min(3650, Number(days))) : 30;

  const query = isMaxRange
    ? `SELECT DATE(created_at) AS day, COALESCE(SUM(total_net), 0) AS revenue
       FROM transactions
       GROUP BY DATE(created_at)
       ORDER BY day ASC`
    : `SELECT DATE(created_at) AS day, COALESCE(SUM(total_net), 0) AS revenue
       FROM transactions
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL ${safeDays} DAY)
       GROUP BY DATE(created_at)
       ORDER BY day ASC`;

  const [rows] = await pool.query(query);
  return rows;
};

export const getRevenueByZone = async () => {
  const [rows] = await pool.execute(
    `SELECT location AS name, COALESCE(SUM(total_net), 0) AS value
     FROM transactions
     GROUP BY location
     ORDER BY value DESC`
  );
  return rows;
};

export const getTopItems = async (limit = 7) => {
  const safeLimit = Number.isFinite(Number(limit)) ? Math.max(1, Math.min(50, Number(limit))) : 7;
  const [rows] = await pool.query(
    `SELECT m.name, COALESCE(SUM(ti.quantity), 0) AS qty
     FROM transaction_items ti
     JOIN menu_items m ON m.id = ti.menu_item_id
     GROUP BY m.id, m.name
     ORDER BY qty DESC
     LIMIT ${safeLimit}`
  );
  return rows;
};

export const getTopCategories = async () => {
  const [rows] = await pool.query(
    `SELECT m.category AS category,
            COALESCE(SUM(ti.quantity), 0) AS qty,
            COALESCE(SUM(ti.line_total), 0) AS revenue
     FROM menu_items m
     LEFT JOIN transaction_items ti ON ti.menu_item_id = m.id
     LEFT JOIN transactions t ON t.id = ti.transaction_id AND t.status = 'completed'
     WHERE m.status = 'active'
     GROUP BY m.category
     ORDER BY qty DESC, revenue DESC, category ASC`
  );

  return rows.map((row, idx) => ({
    rank: idx + 1,
    category: row.category,
    qty: Number(row.qty ?? 0),
    revenue: Number(row.revenue ?? 0),
  }));
};

export const getAllForAdmin = async (limit = 1000) => {
  const safeLimit = Number.isFinite(Number(limit)) ? Math.max(1, Math.min(5000, Number(limit))) : 1000;
  const [rows] = await pool.query(
    `SELECT t.id, t.user_id, t.shift_id, t.location, t.table_number,
            t.payment_method, t.split_details, t.custom_note,
            t.total_gross, t.total_net, t.lounge_surcharge,
            t.status, t.is_qr_order, t.created_at,
            u.username AS staff_name,
            s.opening_cash, s.closing_cash, s.start_time AS shift_start_time, s.end_time AS shift_end_time,
            COUNT(ti.id) AS item_count
     FROM transactions t
     LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN shifts s ON s.id = t.shift_id
     LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
     GROUP BY t.id
     ORDER BY t.created_at DESC
     LIMIT ${safeLimit}`
  );
  return rows;
};

export const getAllForCsv = async (limit = 10000) => {
  const safeLimit = Number.isFinite(Number(limit)) ? Math.max(1, Math.min(20000, Number(limit))) : 10000;
  const [rows] = await pool.query(
    `SELECT t.id, t.user_id, t.shift_id, t.location, t.table_number,
            t.payment_method, t.custom_note, t.total_gross, t.total_net,
            (t.total_net - t.total_gross) AS gst_amount,
            t.lounge_surcharge, t.status, t.is_qr_order, t.created_at,
            u.username AS staff_name,
            s.opening_cash, s.closing_cash,
            GROUP_CONCAT(
              CONCAT(
                ti.quantity, 'x ', m.name,
                ' @', ti.unit_price,
                IF(ti.modifiers IS NULL, '', CONCAT(' [', ti.modifiers, ']'))
              )
              ORDER BY ti.id SEPARATOR ' | '
            ) AS item_details
     FROM transactions t
     LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN shifts s ON s.id = t.shift_id
     LEFT JOIN transaction_items ti ON ti.transaction_id = t.id
     LEFT JOIN menu_items m ON m.id = ti.menu_item_id
     GROUP BY t.id
     ORDER BY t.created_at DESC
     LIMIT ${safeLimit}`
  );
  return rows;
};

export const getSixMonthForecast = async (historyMonths = 12, forecastMonths = 6) => {
  const safeHistoryMonths = Number.isFinite(Number(historyMonths))
    ? Math.max(3, Math.min(36, Number(historyMonths)))
    : 12;
  const safeForecastMonths = Number.isFinite(Number(forecastMonths))
    ? Math.max(1, Math.min(12, Number(forecastMonths)))
    : 6;

  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-01') AS month_start,
            COALESCE(SUM(total_net), 0) AS revenue
     FROM transactions
     WHERE status = 'completed'
       AND created_at >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL ${safeHistoryMonths} MONTH)
     GROUP BY DATE_FORMAT(created_at, '%Y-%m-01')
     ORDER BY month_start ASC`
  );

  const history = rows.map((row, idx) => ({
    idx,
    month: row.month_start,
    revenue: Number(row.revenue ?? 0),
  }));

  if (!history.length) {
    return {
      history: [],
      forecast: [],
      model: {
        method: 'linear-trend-with-fallback',
        points_used: 0,
        slope: 0,
        intercept: 0,
      },
    };
  }

  const n = history.length;
  const avgRevenue = history.reduce((sum, p) => sum + p.revenue, 0) / n;

  // Linear trend on month index: y = m*x + b
  const sumX = history.reduce((sum, p) => sum + p.idx, 0);
  const sumY = history.reduce((sum, p) => sum + p.revenue, 0);
  const sumXY = history.reduce((sum, p) => sum + (p.idx * p.revenue), 0);
  const sumX2 = history.reduce((sum, p) => sum + (p.idx * p.idx), 0);

  const denominator = (n * sumX2) - (sumX * sumX);
  const slope = denominator === 0 ? 0 : ((n * sumXY) - (sumX * sumY)) / denominator;
  const intercept = (sumY - (slope * sumX)) / n;

  const startMonth = new Date(history[n - 1].month);
  const forecast = Array.from({ length: safeForecastMonths }, (_, i) => {
    const monthDate = new Date(startMonth);
    monthDate.setMonth(monthDate.getMonth() + i + 1);

    const projected = (slope * (n + i)) + intercept;
    const fallback = avgRevenue;
    const predictedRevenue = Number(Math.max(0, Number.isFinite(projected) ? projected : fallback).toFixed(2));

    return {
      month: monthDate.toISOString().slice(0, 10),
      predicted_revenue: predictedRevenue,
    };
  });

  return {
    history: history.map(({ month, revenue }) => ({ month, revenue: Number(revenue.toFixed(2)) })),
    forecast,
    model: {
      method: 'linear-trend-with-fallback',
      points_used: n,
      slope: Number(slope.toFixed(4)),
      intercept: Number(intercept.toFixed(2)),
    },
  };
};
