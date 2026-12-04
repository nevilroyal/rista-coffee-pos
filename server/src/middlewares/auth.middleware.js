import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

/**
 * Verifies the JWT in the `Authorization: Bearer <token>` header.
 * On success: sets req.user = { id, username, email, role } and calls next().
 * On failure: returns 401.
 */
export const requireAuth = (req, res, next) => {
  const header = req.headers["authorization"] ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "No token provided" });
  }

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    req.user = {
      id:       payload.id,
      username: payload.username,
      email:    payload.email,
      role:     payload.role,
    };
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

/**
 * Role guard — must be used AFTER requireAuth.
 * @example router.get("/admin-only", requireAuth, requireRole("admin"), handler)
 * @param {...string} roles Allowed roles.
 */
export const requireRole = (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }
    next();
  };
