/**
 * testConnection.js  —  Run once to verify MySQL connectivity.
 *
 *   cd rista-coffee-pro
 *   node server/src/config/testConnection.js
 */
import { pool, closePool } from "./database.js";

async function run() {
  let conn;
  try {
    conn = await pool.getConnection();

    const [[{ db }]] = await conn.query("SELECT DATABASE() AS db");
    const [[{ version }]] = await conn.query(
      "SELECT VERSION() AS version"
    );
    const [tables] = await conn.query("SHOW TABLES");
    const tableNames = tables.map((row) => Object.values(row)[0]);

    console.log("\n✅  MySQL connection OK");
    console.log(`   Database : ${db}`);
    console.log(`   Version  : ${version}`);
    console.log(`   Tables   : ${tableNames.join(", ") || "(none)"}\n`);
  } catch (err) {
    console.error("\n❌  MySQL connection FAILED:", err.message);
    console.error("    Check DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME in server/.env\n");
    process.exitCode = 1;
  } finally {
    conn?.release();
    await closePool();
  }
}

run();
