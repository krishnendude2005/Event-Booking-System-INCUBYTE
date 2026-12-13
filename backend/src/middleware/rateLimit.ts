import type { NextFunction, Request, Response } from "express";

export interface RateLimitOptions {
  /** Window length in milliseconds. */
  windowMs: number;
  /** Maximum requests allowed per key within the window. */
  max: number;
  /** Optional custom message returned in the error envelope. */
  message?: string;
  /** Optional key extractor (defaults to the client IP). */
  keyGenerator?: (req: Request) => string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

function defaultKey(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

/**
 * Minimal in-memory fixed-window rate limiter. Intended to blunt brute-force
 * and booking-abuse traffic without adding an external dependency. For a
 * multi-instance deployment, back this with a shared store (e.g. Redis).
 */
export function createRateLimiter(options: RateLimitOptions) {
  const { windowMs, max, message, keyGenerator = defaultKey } = options;
  const buckets = new Map<string, Bucket>();

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, windowMs);
  (timer as { unref?: () => void }).unref?.();

  return function rateLimit(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const key = keyGenerator(req);
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > max) {
      const retryAfter = Math.max(
        1,
        Math.ceil((bucket.resetAt - now) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfter));
      res.status(429).json({
        error: {
          message:
            message ?? "Too many requests. Please slow down and try again.",
          code: "rate_limited",
        },
      });
      return;
    }

    next();
  };
}
