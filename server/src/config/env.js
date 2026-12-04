import dotenv from "dotenv";

dotenv.config();

export const env = {
  // ── Server ──────────────────────────────────────────────
  nodeEnv:      process.env.NODE_ENV      || "development",
  port:         Number(process.env.PORT   || 5001),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",

  // ── MySQL ────────────────────────────────────────────────
  dbHost:     process.env.DB_HOST     || "localhost",
  dbPort:     Number(process.env.DB_PORT || 3306),
  dbUser:     process.env.DB_USER     || "root",
  dbPassword: process.env.DB_PASSWORD || "",
  dbName:     process.env.DB_NAME     || "rista_db_v2",
  dbPoolSize: Number(process.env.DB_POOL_SIZE || 10),

  // ── Auth ─────────────────────────────────────────────────
  jwtSecret:          process.env.JWT_SECRET           || "change_me_in_production",
  jwtExpiresIn:       process.env.JWT_EXPIRES_IN        || "8h",
  googleClientId:     process.env.GOOGLE_CLIENT_ID      || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET  || "",
  googleCallbackUrl:  process.env.GOOGLE_CALLBACK_URL   || "http://localhost:5001/api/auth/google/callback",

  // ── AI Microservice ──────────────────────────────────────
  aiServiceUrl: process.env.AI_SERVICE_URL || "http://localhost:8000",
};
