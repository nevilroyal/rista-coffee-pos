import mysql from "mysql2/promise";
import { env } from "./env.js";

/**
 * Shared mysql2 connection pool (promise API).
 *
 * Consumers import `pool` directly:
 *   import { pool } from "../config/database.js";
 *   const [rows] = await pool.execute("SELECT …", [param]);
 */
export const pool = mysql.createPool({
  host:               env.dbHost,
  port:               env.dbPort,
  user:               env.dbUser,
  password:           env.dbPassword,
  database:           env.dbName,
  waitForConnections: true,
  connectionLimit:    env.dbPoolSize,   // default 10 — tweakable via .env
  queueLimit:         0,                // unlimited queue
  timezone:           "+05:30",         // IST — keeps JS Date ↔ MySQL in sync
  charset:            "utf8mb4",
  // Return JS BigInt as string so JSON serialisation never overflows
  supportBigNumbers:  true,
  bigNumberStrings:   true,
});

/**
 * Gracefully drain the pool on process shutdown.
 * Called by the Express server teardown handler.
 */
export async function closePool() {
  await pool.end();
}
