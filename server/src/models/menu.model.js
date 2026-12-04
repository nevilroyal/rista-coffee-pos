import { pool } from "../config/database.js";

export const getAll = async ({ category } = {}) => {
  if (category) {
    const [rows] = await pool.execute(
      "SELECT * FROM menu_items WHERE status = 'active' AND category = ? ORDER BY category, name",
      [category]
    );
    return rows;
  }
  const [rows] = await pool.execute(
    "SELECT * FROM menu_items WHERE status = 'active' ORDER BY category, name"
  );
  return rows;
};

export const getAllForAdmin = async () => {
  const [rows] = await pool.execute(
    "SELECT * FROM menu_items ORDER BY status DESC, category, name"
  );
  return rows;
};

export const findById = async (id) => {
  const [rows] = await pool.execute(
    "SELECT * FROM menu_items WHERE id = ? LIMIT 1",
    [id]
  );
  return rows[0] ?? null;
};

export const getLowStock = async () => {
  const [rows] = await pool.execute(
    `SELECT * FROM menu_items
     WHERE inventory_count <= low_stock_threshold AND status = 'active'
     ORDER BY inventory_count ASC`
  );
  return rows;
};

export const updateInventory = async (id, delta, conn = pool) => {
  await conn.execute(
    "UPDATE menu_items SET inventory_count = GREATEST(inventory_count + ?, 0) WHERE id = ?",
    [delta, id]
  );
};

export const createItem = async ({
  name,
  category,
  unitPrice,
  imageUrl = null,
  imageName = null,
  inventoryCount = 0,
  lowStockThreshold = 5,
  status = "active",
}) => {
  const [result] = await pool.execute(
    `INSERT INTO menu_items
      (name, category, unit_price, image_url, image_name, inventory_count, low_stock_threshold, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [name, category, unitPrice, imageUrl, imageName, inventoryCount, lowStockThreshold, status]
  );
  return findById(result.insertId);
};

export const updateItem = async (id, fields) => {
  const updates = [];
  const params = [];

  const map = {
    name: "name",
    category: "category",
    unit_price: "unit_price",
    image_url: "image_url",
    image_name: "image_name",
    inventory_count: "inventory_count",
    low_stock_threshold: "low_stock_threshold",
    status: "status",
  };

  for (const [key, column] of Object.entries(map)) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      updates.push(`${column} = ?`);
      params.push(fields[key]);
    }
  }

  if (updates.length === 0) {
    return findById(id);
  }

  params.push(id);
  await pool.execute(
    `UPDATE menu_items SET ${updates.join(", ")} WHERE id = ?`,
    params
  );

  return findById(id);
};

export const softDeleteItem = async (id) => {
  await pool.execute(
    "UPDATE menu_items SET status = 'inactive' WHERE id = ?",
    [id]
  );
  return findById(id);
};
