import bcrypt from "bcrypt";
import mysql from "mysql2/promise";

const connection = await mysql.createConnection({
  host: "localhost",
  port: 3306,
  user: "root",
  password: "Nevil#123",
  database: "rista_db_v2",
});

try {
  const adminHash = await bcrypt.hash("Admin123", 10);
  const staffHash = await bcrypt.hash("Staff123", 10);

  await connection.execute(
    `INSERT INTO users (username, email, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       username = VALUES(username),
       password_hash = VALUES(password_hash),
       role = 'admin',
       is_active = 1`,
    ["Admin", "local.admin@ristacoffee.com", adminHash, "admin"]
  );

  await connection.execute(
    `INSERT INTO users (username, email, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       username = VALUES(username),
       password_hash = VALUES(password_hash),
       role = 'staff',
       is_active = 1`,
    ["Staff", "local.staff@ristacoffee.com", staffHash, "staff"]
  );

  const [rows] = await connection.execute(
    `SELECT id, username, email, role, is_active, LENGTH(password_hash) AS hash_len
     FROM users
     WHERE username IN ('Admin', 'Staff')
     ORDER BY username`
  );

  console.log(rows);
} finally {
  await connection.end();
}
