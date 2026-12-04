import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { env } from "../config/env.js";
import * as UserModel from "../models/user.model.js";

const MASTER_ADMIN_EMAIL = "nevilroyal09@gmail.com";
const googleOAuthConfigured = Boolean(env.googleClientId && env.googleClientSecret);

if (googleOAuthConfigured) {
  passport.use(
    new GoogleStrategy(
      {
        clientID:     env.googleClientId,
        clientSecret: env.googleClientSecret,
        callbackURL:  env.googleCallbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = (profile.emails?.[0]?.value ?? "").trim().toLowerCase() || null;
          if (!email) {
            return done(null, false, { message: "Google account has no verified email" });
          }

          // Strict allow-list: only the designated admin account may use Google sign-in.
          if (email !== MASTER_ADMIN_EMAIL) {
            return done(null, false, { message: "Google sign-in is restricted to the admin account." });
          }

          const googleId = profile.id;

          // ── 1. Find by google_id ──────────────────────────────────────
          let user = await UserModel.findByGoogleId(googleId);
          if (user) {
            if (!user.is_active) {
              return done(null, false, { message: "Admin account is inactive." });
            }
            if (user.role !== "admin") {
              user = await UserModel.updateRole(user.id, "admin");
            }
            return done(null, user);
          }

          // ── 2. Find by email (link existing local account) ────────────
          user = await UserModel.findByEmail(email);
          if (user) {
            if (!user.is_active) {
              return done(null, false, { message: "Admin account is inactive." });
            }
            user = await UserModel.linkGoogleId(user.id, googleId);
            if (user.role !== "admin") {
              user = await UserModel.updateRole(user.id, "admin");
            }
            return done(null, user);
          }

          // Never auto-register via Google. Admin account must already exist in DB.
          return done(null, false, { message: "Admin account is not provisioned." });
        } catch (err) {
          return done(err);
        }
      }
    )
  );
} else {
  console.warn("Google OAuth disabled: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable /api/auth/google.");
}

export default passport;
