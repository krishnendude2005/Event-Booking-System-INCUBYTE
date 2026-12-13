import { describe, expect, it } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { createRateLimiter } from "../../src/middleware/rateLimit";

function makeReq(ip: string): Request {
  return { ip, socket: { remoteAddress: ip } } as unknown as Request;
}

interface FakeResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
  setHeader(name: string, value: string): FakeResponse;
  status(code: number): FakeResponse;
  json(payload: unknown): FakeResponse;
}

function makeRes(): FakeResponse {
  const res: FakeResponse = {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) {
      res.headers[name] = value;
      return res;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(payload) {
      res.body = payload;
      return res;
    },
  };
  return res;
}

describe("createRateLimiter", () => {
  it("allows up to the limit then rejects with 429 and Retry-After", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    let passed = 0;
    const next = (() => {
      passed += 1;
    }) as NextFunction;
    const ip = "9.9.9.9";

    const first = makeRes();
    limiter(makeReq(ip), first as unknown as Response, next);
    const second = makeRes();
    limiter(makeReq(ip), second as unknown as Response, next);
    expect(passed).toBe(2);

    const third = makeRes();
    limiter(makeReq(ip), third as unknown as Response, next);

    expect(passed).toBe(2);
    expect(third.statusCode).toBe(429);
    expect(third.headers["Retry-After"]).toBeDefined();
    expect((third.body as { error: { code: string } }).error.code).toBe(
      "rate_limited",
    );
  });

  it("keeps independent buckets per key", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    let passed = 0;
    const next = (() => {
      passed += 1;
    }) as NextFunction;

    limiter(makeReq("1.1.1.1"), makeRes() as unknown as Response, next);
    limiter(makeReq("2.2.2.2"), makeRes() as unknown as Response, next);
    expect(passed).toBe(2);

    const blocked = makeRes();
    limiter(makeReq("1.1.1.1"), blocked as unknown as Response, next);
    expect(passed).toBe(2);
    expect(blocked.statusCode).toBe(429);
  });
});
