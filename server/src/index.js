import http from "http";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/database.js";
import { registerSocketHandlers } from "./sockets/index.js";
import { seedCoreUsersIfEmpty } from "./bootstrap/seedCoreUsers.js";

const app = createApp();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.clientOrigin,
    credentials: true,
  },
});

registerSocketHandlers(io);

// ── Verify MySQL connectivity before accepting traffic ───────────────────
try {
  const conn = await pool.getConnection();
  conn.release();
  console.log("MySQL pool OK — connected to", env.dbName);

  const seedResult = await seedCoreUsersIfEmpty();
  if (seedResult.seeded) {
    console.log(`Seeded ${seedResult.count} core users (admin + staff).`);
  }
} catch (err) {
  console.error(
    "[FATAL] MySQL connection FAILED — server will start but DB routes will error.\n" +
    "  Check DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME in server/.env\n" +
    "  Error:", err.message
  );
}

server.listen(env.port, () => {
  console.log(`Server running on port ${env.port}`);
});

