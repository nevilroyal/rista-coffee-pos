import { pool, closePool } from "../src/config/database.js";

const targetEmail = (process.argv[2] ?? "").trim().toLowerCase();

if (!targetEmail) {
  console.error("Usage: node scripts/remove-user-by-email.mjs <email>");
  process.exit(1);
}

const run = async () => {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.execute(
      `SELECT id, username, email, role, is_active
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1`,
      [targetEmail]
    );

    const user = rows[0];
    if (!user) {
      console.log(`No user found for ${targetEmail}.`);
      return;
    }

    await conn.beginTransaction();

    await conn.execute(
      `UPDATE shifts
       SET user_id = 1
       WHERE user_id = ?`,
      [user.id]
    );

    await conn.execute(
      `UPDATE transactions
       SET user_id = 1
       WHERE user_id = ?`,
      [user.id]
    );

    const [del] = await conn.execute(
      `DELETE FROM users
       WHERE id = ?`,
      [user.id]
    );

    await conn.commit();
    console.log(`Deleted ${del.affectedRows} user row(s) for ${targetEmail}.`);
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
};

run()
  .catch((err) => {
    console.error("Failed to remove user:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
