import bcrypt from "bcrypt";
import mysql from "mysql2/promise";

const conn = await mysql.createConnection({
  host: "localhost",
  port: 3306,
  user: "root",
  password: "Nevil#123",
  database: "rista_db_v2",
});

try {
  const rows = [
    { username: "Admin", email: "local.admin@ristacoffee.com", password: "Admin123", role: "admin" },
    { username: "Staff", email: "local.staff1@ristacoffee.com", password: "Staff123", role: "staff" },
    { username: "Staff2", email: "local.staff2@ristacoffee.com", password: "Staff123", role: "staff" },
    { username: "Staff3", email: "local.staff3@ristacoffee.com", password: "Staff123", role: "staff" },
  ];

  for (const r of rows) {
    const hash = await bcrypt.hash(r.password, 10);
    await conn.execute(
      `INSERT INTO users (username, email, password_hash, role, is_active)
       VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         email = VALUES(email),
         password_hash = VALUES(password_hash),
         role = VALUES(role),
         is_active = 1`,
      [r.username, r.email, hash, r.role]
    );
  }

  // Deactivate older seeded users to keep a clean 1-admin/3-staff baseline
  await conn.execute(
    `UPDATE users
     SET is_active = 0
     WHERE username NOT IN ('Admin', 'Staff', 'Staff2', 'Staff3')`
  );

  const [result] = await conn.execute(
    `SELECT username, role, is_active FROM users
     WHERE username IN ('Admin', 'Staff', 'Staff2', 'Staff3')
     ORDER BY role DESC, username ASC`
  );

  console.table(result);
} finally {
  await conn.end();
}
