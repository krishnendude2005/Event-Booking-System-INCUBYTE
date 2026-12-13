import type { NextFunction, Request, Response } from "express";
import { ZodError, type ZodTypeAny } from "zod";
import { ApiError } from "../domain/errors";

function toFieldErrors(error: ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_root";
    if (!result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}

function run(schema: ZodTypeAny, value: unknown): unknown {
  try {
    return schema.parse(value);
  } catch (error) {
    if (error instanceof ZodError) {
      throw ApiError.badRequest("Validation failed.", toFieldErrors(error));
    }
    throw error;
  }
}

/** Validate and replace `req.body` with the parsed result. */
export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = run(schema, req.body);
    next();
  };
}

/** Validate `req.query` and expose the parsed result on `res.locals.query`. */
export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.locals.query = run(schema, req.query);
    next();
  };
}
