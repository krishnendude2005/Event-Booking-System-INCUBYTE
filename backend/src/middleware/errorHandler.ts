import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../domain/errors";

interface PgLikeError {
  code?: string;
}

interface HttpLikeError {
  status?: number;
  type?: string;
}

/**
 * Central error handler. Converts `ApiError`s (and a few known database
 * errors) into a consistent JSON shape: { error: { message, code, details? } }.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        code: err.code,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  const httpError = err as HttpLikeError;
  if (httpError?.type === "entity.parse.failed") {
    res.status(400).json({
      error: { message: "Malformed JSON body.", code: "bad_request" },
    });
    return;
  }

  const pgError = err as PgLikeError;
  if (pgError?.code === "22P02") {
    res.status(400).json({
      error: { message: "Invalid identifier format.", code: "bad_request" },
    });
    return;
  }
  if (pgError?.code === "23505") {
    res.status(409).json({
      error: { message: "A record with the same unique value already exists.", code: "conflict" },
    });
    return;
  }

  // eslint-disable-next-line no-console
  console.error("[unhandled error]", err);
  res.status(500).json({
    error: { message: "Internal server error.", code: "internal_error" },
  });
}

/** 404 handler for unmatched routes. */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      message: `Route ${req.method} ${req.originalUrl} not found.`,
      code: "not_found",
    },
  });
}
