import { pool } from "../config/database.js";

export const getOpenShiftByUser = async (userId) => {
  const [rows] = await pool.execute(
    `SELECT * FROM shifts WHERE user_id = ? AND status = 'open' ORDER BY start_time DESC LIMIT 1`,
    [userId]
  );
  return rows[0] ?? null;
};

export const startShift = async ({ userId, openingCash }) => {
  const [result] = await pool.execute(
    `INSERT INTO shifts (user_id, opening_cash, status) VALUES (?, ?, 'open')`,
    [userId, openingCash]
  );

  const [rows] = await pool.execute(`SELECT * FROM shifts WHERE id = ? LIMIT 1`, [result.insertId]);
  return rows[0] ?? null;
};

export const closeShift = async ({ shiftId, closingCash }) => {
  const [result] = await pool.execute(
    `UPDATE shifts
     SET closing_cash = ?, end_time = CURRENT_TIMESTAMP, status = 'closed'
     WHERE id = ? AND status = 'open'`,
    [closingCash, shiftId]
  );

  if (!result.affectedRows) {
    return null;
  }

  const [rows] = await pool.execute(`SELECT * FROM shifts WHERE id = ? LIMIT 1`, [shiftId]);
  return rows[0] ?? null;
};

export const getActiveShifts = async () => {
  const [rows] = await pool.execute(
    `SELECT s.*, u.username
     FROM shifts s
     JOIN users u ON u.id = s.user_id
     WHERE s.status = 'open'
     ORDER BY s.start_time DESC`
  );
  return rows;
};

export const getShiftHistory = async (limit = 500) => {
  const safeLimit = Number.isFinite(Number(limit)) ? Math.max(1, Math.min(5000, Number(limit))) : 500;
  const [rows] = await pool.query(
    `SELECT s.id, s.user_id, u.username, s.status,
            s.opening_cash, s.closing_cash,
            s.start_time, s.end_time, s.created_at
     FROM shifts s
     JOIN users u ON u.id = s.user_id
     ORDER BY s.start_time DESC
     LIMIT ${safeLimit}`
  );
  return rows;
};
