import * as ShiftModel from "../models/shift.model.js";
import { getIo } from "../sockets/index.js";

export const getCurrentShift = async (req, res, next) => {
  try {
    const shift = await ShiftModel.getOpenShiftByUser(req.user.id);
    res.json({ shift });
  } catch (err) {
    next(err);
  }
};

export const startShift = async (req, res, next) => {
  try {
    const openingCash = Number(req.body?.opening_cash);
    if (!Number.isFinite(openingCash) || openingCash < 0) {
      return res.status(400).json({ message: "Valid opening_cash is required." });
    }

    const existing = await ShiftModel.getOpenShiftByUser(req.user.id);
    if (existing) {
      return res.status(409).json({ message: "An open shift already exists.", shift: existing });
    }

    const shift = await ShiftModel.startShift({ userId: req.user.id, openingCash });
    const io = getIo();
    if (io) {
      io.to("orders-room").emit("shift_updated", { action: "started", shift });
    }
    res.status(201).json({ shift });
  } catch (err) {
    next(err);
  }
};

export const closeCurrentShift = async (req, res, next) => {
  try {
    const closingCash = Number(req.body?.closing_cash);
    if (!Number.isFinite(closingCash) || closingCash < 0) {
      return res.status(400).json({ message: "Valid closing_cash is required." });
    }

    const current = await ShiftModel.getOpenShiftByUser(req.user.id);
    if (!current) {
      return res.status(404).json({ message: "No open shift found." });
    }

    const shift = await ShiftModel.closeShift({ shiftId: current.id, closingCash });
    if (!shift) {
      return res.status(409).json({ message: "Shift is already closed or unavailable." });
    }
    const io = getIo();
    if (io) {
      io.to("orders-room").emit("shift_updated", { action: "closed", shift });
    }
    res.json({ shift });
  } catch (err) {
    next(err);
  }
};

export const listActiveShifts = async (_req, res, next) => {
  try {
    const shifts = await ShiftModel.getActiveShifts();
    res.json({ shifts });
  } catch (err) {
    next(err);
  }
};

export const listShiftHistory = async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 500;
    const shifts = await ShiftModel.getShiftHistory(limit);
    res.json({ shifts });
  } catch (err) {
    next(err);
  }
};
