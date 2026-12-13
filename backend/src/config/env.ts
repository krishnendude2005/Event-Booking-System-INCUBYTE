import dotenv from "dotenv";

dotenv.config();

const DEFAULT_JWT_SECRET = "dummy-change-me-in-production";

function optional(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value : fallback;
}

export const env = {
  nodeEnv: optional("NODE_ENV", "development"),
  port: Number.parseInt(optional("PORT", "4000"), 10),
  jwtSecret: optional("JWT_SECRET", DEFAULT_JWT_SECRET),
  jwtExpiresIn: optional("JWT_EXPIRES_IN", "1d"),
  clientOrigin: optional("CLIENT_ORIGIN", "http://localhost:5173"),
  admin: {
    name: optional("ADMIN_NAME", "Site Admin"),
    email: optional("ADMIN_EMAIL", "admin@example.com"),
    password: optional("ADMIN_PASSWORD", "ChangeMe123!"),
  },
};

// Fail fast in production if the JWT signing secret is still the shipped
// default or otherwise too weak. In development/test the default is tolerated
// for convenience. A weak secret lets anyone forge admin tokens.
if (
  env.nodeEnv === "production" &&
  (env.jwtSecret === DEFAULT_JWT_SECRET || env.jwtSecret.length < 32)
) {
  throw new Error(
    "Refusing to start: JWT_SECRET must be set to a strong, unique value of at " +
      "least 32 characters in production.",
  );
}

export type AppEnv = typeof env;
