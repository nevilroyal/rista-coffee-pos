import * as MenuModel from "../models/menu.model.js";
import { getIo } from "../sockets/index.js";

export const listItems = async (req, res, next) => {
  try {
    const { category } = req.query;
    const items = await MenuModel.getAll(category ? { category } : {});
    res.json({ items });
  } catch (err) {
    next(err);
  }
};

export const getLowStock = async (req, res, next) => {
  try {
    const items = await MenuModel.getLowStock();
    res.json({ items });
  } catch (err) {
    next(err);
  }
};

export const listItemsForAdmin = async (_req, res, next) => {
  try {
    const items = await MenuModel.getAllForAdmin();
    res.json({ items });
  } catch (err) {
    next(err);
  }
};

export const createMenuItem = async (req, res, next) => {
  try {
    const body = req.body ?? {};
    if (!body.name || !body.category || body.unit_price == null) {
      return res.status(400).json({ message: "name, category and unit_price are required." });
    }

    const item = await MenuModel.createItem({
      name: String(body.name).trim(),
      category: String(body.category).trim(),
      unitPrice: Number(body.unit_price),
      imageUrl: body.image_url ?? null,
      imageName: body.image_name ?? null,
      inventoryCount: Number(body.inventory_count ?? 0),
      lowStockThreshold: Number(body.low_stock_threshold ?? 5),
      status: body.status ?? "active",
    });

    const io = getIo();
    if (io) {
      io.to("orders-room").emit("menu_updated", { action: "created", itemId: item.id });
    }

    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
};

export const updateMenuItem = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid menu item id." });
    }

    const existing = await MenuModel.findById(id);
    if (!existing) {
      return res.status(404).json({ message: "Menu item not found." });
    }

    const fields = {};
    const allowed = [
      "name",
      "category",
      "unit_price",
      "image_url",
      "image_name",
      "inventory_count",
      "low_stock_threshold",
      "status",
    ];
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body ?? {}, key)) {
        fields[key] = req.body[key];
      }
    }

    const normalized = {
      ...fields,
      ...(fields.unit_price != null ? { unit_price: Number(fields.unit_price) } : {}),
      ...(fields.inventory_count != null ? { inventory_count: Number(fields.inventory_count) } : {}),
      ...(fields.low_stock_threshold != null ? { low_stock_threshold: Number(fields.low_stock_threshold) } : {}),
    };

    const item = await MenuModel.updateItem(id, normalized);

    const io = getIo();
    if (io) {
      io.to("orders-room").emit("menu_updated", { action: "updated", itemId: item.id });
    }

    res.json({ item });
  } catch (err) {
    next(err);
  }
};

export const removeMenuItem = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ message: "Invalid menu item id." });
    }

    const existing = await MenuModel.findById(id);
    if (!existing) {
      return res.status(404).json({ message: "Menu item not found." });
    }

    const item = await MenuModel.softDeleteItem(id);
    const io = getIo();
    if (io) {
      io.to("orders-room").emit("menu_updated", { action: "deleted", itemId: item.id });
    }

    res.json({ item });
  } catch (err) {
    next(err);
  }
};
