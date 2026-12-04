import { pool } from "../config/database.js";

const SAFE_COLS = "id, username, email, role, is_active, created_at";

export const findByGoogleId = async (googleId) => {
  const [rows] = await pool.execute(
    `SELECT ${SAFE_COLS} FROM users WHERE google_id = ? LIMIT 1`,
    [googleId]
  );
  return rows[0] ?? null;
};

export const findByEmail = async (email) => {
  const [rows] = await pool.execute(
    `SELECT ${SAFE_COLS} FROM users WHERE email = ? LIMIT 1`,
    [email]
  );
  return rows[0] ?? null;
};

export const findById = async (id) => {
  const [rows] = await pool.execute(
    `SELECT ${SAFE_COLS} FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
};

export const findAuthByUsername = async (username) => {
  const [rows] = await pool.execute(
    `SELECT id, username, email, password_hash, role, is_active
     FROM users
     WHERE username = ? AND is_active = 1
     ORDER BY id DESC
     LIMIT 1`,
    [username]
  );
  return rows[0] ?? null;
};

export const createGoogleUser = async ({ username, email, googleId, role }) => {
  const [result] = await pool.execute(
    "INSERT INTO users (username, email, google_id, role) VALUES (?, ?, ?, ?)",
    [username, email, googleId, role]
  );
  return { id: result.insertId, username, email, role, is_active: 1 };
};

export const linkGoogleId = async (userId, googleId) => {
  await pool.execute(
    "UPDATE users SET google_id = ? WHERE id = ?",
    [googleId, userId]
  );
  return findById(userId);
};

export const updateRole = async (userId, role) => {
  await pool.execute(
    "UPDATE users SET role = ? WHERE id = ?",
    [role, userId]
  );
  return findById(userId);
};

export const listUsers = async () => {
  const [rows] = await pool.execute(
    `SELECT id, username, email, role, google_id, is_active, created_at
     FROM users
     WHERE is_active = 1
     ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, created_at ASC`
  );
  return rows;
};

export const createLocalUser = async ({ username, email, passwordHash, role }) => {
  const [result] = await pool.execute(
    `INSERT INTO users (username, email, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [username, email, passwordHash, role]
  );
  return findById(result.insertId);
};

export const deactivateStaffById = async (userId) => {
  const [result] = await pool.execute(
    `UPDATE users
     SET is_active = 0
     WHERE id = ? AND role = 'staff' AND is_active = 1`,
    [userId]
  );
  return result.affectedRows;
};
