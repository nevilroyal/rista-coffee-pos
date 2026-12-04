import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";
import * as UserModel from "../models/user.model.js";
import { getIo } from "../sockets/index.js";

/**
 * POST-passport callback — req.user is the DB row from the Google strategy.
 * Signs a JWT and redirects the React frontend to /auth/callback?token=<jwt>
 * where it can read the token and store it (localStorage / memory).
 */
export const googleCallback = (req, res) => {
  const { id, username, email, role } = req.user;

  const token = jwt.sign(
    { id, username, email, role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  const redirectUrl = new URL("/auth/callback", env.clientOrigin);
  redirectUrl.searchParams.set("token", token);
  res.redirect(redirectUrl.toString());
};

/**
 * GET /api/auth/me — returns current user info from the JWT.
 * Frontend calls this on app load to rehydrate the auth context.
 */
export const getMe = (req, res) => {
  // req.user is set by requireAuth middleware
  res.json({ user: req.user });
};

export const localLogin = async (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};

    if (!username || !password) {
      return res.status(400).json({
        message: "Username and password are required.",
      });
    }

    const user = await UserModel.findAuthByUsername(String(username).trim());
    if (!user || !user.password_hash || !user.is_active) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const valid = await bcrypt.compare(String(password), user.password_hash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const listUsers = async (_req, res, next) => {
  try {
    const users = await UserModel.listUsers();
    res.json({ users });
  } catch (err) {
    next(err);
  }
};

export const createStaff = async (req, res, next) => {
  try {
    const { username, email, password } = req.body ?? {};

    if (!username || !email || !password) {
      return res.status(400).json({ message: "username, email and password are required." });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await UserModel.createLocalUser({
      username: String(username).trim(),
      email: String(email).trim().toLowerCase(),
      passwordHash,
      role: "staff",
    });

    const io = getIo();
    if (io) {
      io.to("orders-room").emit("staff_updated", { action: "created", userId: user.id });
    }

    res.status(201).json({ user });
  } catch (err) {
    if (String(err?.message ?? "").includes("Duplicate entry")) {
      return res.status(409).json({ message: "Username or email already exists." });
    }
    next(err);
  }
};

export const deactivateStaff = async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      return res.status(400).json({ message: "Invalid staff user id." });
    }

    const existing = await UserModel.findById(userId);
    if (!existing) {
      return res.status(404).json({ message: "User not found." });
    }
    if (existing.role !== "staff") {
      return res.status(422).json({ message: "Only staff users can be deactivated from this endpoint." });
    }
    if (!existing.is_active) {
      return res.status(200).json({ message: "Staff user already inactive." });
    }

    const affected = await UserModel.deactivateStaffById(userId);
    if (!affected) {
      return res.status(500).json({ message: "Failed to deactivate staff user." });
    }

    const io = getIo();
    if (io) {
      io.to("orders-room").emit("staff_updated", { action: "deactivated", userId });
    }

    return res.json({ success: true, userId });
  } catch (err) {
    next(err);
  }
};
