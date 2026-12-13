import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../domain/errors";
import { env } from "../config/env";
import { verifyToken } from "../utils/jwt";

export interface AuthUser {
  id: string;
  email: string;
  role: "user" | "admin";
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Requires a valid `Authorization: Bearer <token>` header and attaches the
 * decoded user to `req.user`. Rejects with 401 when missing or invalid.
 */
export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw ApiError.unauthorized("Authentication token is required.");
  }

  const token = header.slice("Bearer ".length).trim();
  try {
    const payload = verifyToken(token, env.jwtSecret);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    throw ApiError.unauthorized("Invalid or expired authentication token.");
  }
}

/**
 * Requires an authenticated admin. Must run after `requireAuth`.
 */
export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    throw ApiError.unauthorized("Authentication token is required.");
  }
  if (req.user.role !== "admin") {
    throw ApiError.forbidden("Only administrators can perform this action.");
  }
  next();
}
