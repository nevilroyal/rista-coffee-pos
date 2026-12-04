import mysql from "mysql2/promise";

const baseImages = [
  "https://images.unsplash.com/photo-1556742526-795a8eac090e?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDF8MHxzZWFyY2h8MXx8Y29mZmVlfGVufDB8fDB8fHww",
  "https://images.unsplash.com/photo-1556740767-414a9c4860c1?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDF8MHxzZWFyY2h8MTV8fGNvZmZlZXxlbnwwfHwwfHx8MA%3D%3D",
  "https://images.unsplash.com/photo-1545418314-7ce0b9b53901?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTA4fHxjb2ZmZWV8ZW58MHx8MHx8fDA%3D",
  "https://plus.unsplash.com/premium_photo-1674327105076-36c4419864cf?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mjl8fGNvZmZlZXxlbnwwfHwwfHx8MA%3D%3D",
  "https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MzJ8fGNvZmZlZXxlbnwwfHwwfHx8MA%3D%3D",
  "https://images.unsplash.com/photo-1592663527359-cf6642f54cff?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8NjJ8fGNvZmZlZXxlbnwwfHwwfHx8MA%3D%3D",
];

const conn = await mysql.createConnection({
  host: "localhost",
  port: 3306,
  user: "root",
  password: "Nevil#123",
  database: "rista_db_v2",
});

try {
  for (let id = 1; id <= 24; id += 1) {
    const base = baseImages[(id - 1) % baseImages.length];
    const url = `${base}&sig=${100 + id}`;
    await conn.execute("UPDATE menu_items SET image_url = ?, image_name = ? WHERE id = ?", [url, `item-${id}.jpg`, id]);
  }

  const [rows] = await conn.execute(
    "SELECT id, name, image_url FROM menu_items ORDER BY id LIMIT 24"
  );
  console.table(rows);
} finally {
  await conn.end();
}
