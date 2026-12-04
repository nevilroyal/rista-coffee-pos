import bcrypt from "bcrypt";
import { pool } from "../config/database.js";

const CORE_USERS = [
  {
    username: "Admin",
    email: "admin@ristacoffee.com",
    password: "admin123",
    role: "admin",
  },
  {
    username: "Staff",
    email: "staff@ristacoffee.com",
    password: "Staff123",
    role: "staff",
  },
];

export async function seedCoreUsersIfEmpty() {
  const [[row]] = await pool.execute("SELECT COUNT(*) AS count FROM users");
  const count = Number(row?.count ?? 0);

  if (count > 0) {
    return { seeded: false, reason: "users table already has data" };
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const u of CORE_USERS) {
      const passwordHash = await bcrypt.hash(u.password, 10);
      await conn.execute(
        `INSERT INTO users (username, email, password_hash, role, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        [u.username, u.email, passwordHash, u.role]
      );
    }

    await conn.commit();
    return { seeded: true, count: CORE_USERS.length };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
