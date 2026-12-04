import mysql from "mysql2/promise";

const conn = await mysql.createConnection({
  host: "localhost",
  port: 3306,
  user: "root",
  password: "Nevil#123",
  database: "rista_db_v2",
});

try {
  await conn.execute(`
    ALTER TABLE transactions
    MODIFY COLUMN location ENUM('Indoor','Outdoor','Terrace','Garden','Lounge') NOT NULL
  `);

  const [[col]] = await conn.execute(`
    SELECT COUNT(*) AS cnt
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'rista_db_v2'
      AND TABLE_NAME = 'transactions'
      AND COLUMN_NAME = 'custom_note'
  `);

  if (!Number(col?.cnt)) {
    await conn.execute(`
      ALTER TABLE transactions
      ADD COLUMN custom_note TEXT DEFAULT NULL AFTER departure_time
    `);
  }

  const [cols] = await conn.execute(`
    SELECT COLUMN_NAME, COLUMN_TYPE
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'rista_db_v2'
      AND TABLE_NAME = 'transactions'
      AND COLUMN_NAME IN ('location', 'custom_note')
    ORDER BY COLUMN_NAME
  `);

  console.table(cols);
  console.log("Applied transaction hotfixes.");
} finally {
  await conn.end();
}
