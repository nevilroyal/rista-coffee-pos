import { Router } from "express";
import passport from "passport";
import { createStaff, deactivateStaff, googleCallback, getMe, listUsers, localLogin } from "../controllers/auth.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";
import { env } from "../config/env.js";

const router = Router();
const googleOAuthConfigured = Boolean(env.googleClientId && env.googleClientSecret);

const requireGoogleOAuthConfig = (_req, res, next) => {
  if (!googleOAuthConfigured) {
    return res.status(503).json({
      success: false,
      message: "Google OAuth is not configured on the server.",
    });
  }
  next();
};

/**
 * POST /api/auth/login
 * Local username/password sign-in for fallback access.
 */
router.post("/login", localLogin);

/**
 * GET /api/auth/google
 * Kicks off the Google OAuth 2.0 flow.
 */
router.get(
  "/google",
  requireGoogleOAuthConfig,
  passport.authenticate("google", {
    scope:   ["profile", "email"],
    session: false,
  })
);

/**
 * GET /api/auth/google/callback
 * Google redirects here. Passport verifies the code, runs the strategy's
 * verify callback, then our controller signs a JWT and redirects to the
 * React app at /auth/callback?token=<jwt>
 */
router.get(
  "/google/callback",
  requireGoogleOAuthConfig,
  passport.authenticate("google", {
    session:         false,
    failureRedirect: `${env.clientOrigin}/auth/failed`,
  }),
  googleCallback
);

/**
 * GET /api/auth/me
 * Returns the currently authenticated user (JWT required).
 */
router.get("/me", requireAuth, getMe);

router.get("/users", requireAuth, requireRole("admin"), listUsers);
router.post("/staff", requireAuth, requireRole("admin"), createStaff);
router.delete("/staff/:id", requireAuth, requireRole("admin"), deactivateStaff);

export default router;
