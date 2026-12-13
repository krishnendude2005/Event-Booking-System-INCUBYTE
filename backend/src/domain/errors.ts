/**
 * Application-level error carrying an HTTP status code and a stable
 * machine-readable code. The central error handler turns this into a
 * consistent JSON response: { error: { message, code, details? } }.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    message: string,
    code = "error",
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  static badRequest(message: string, details?: unknown): ApiError {
    return new ApiError(400, message, "bad_request", details);
  }

  static unauthorized(message = "Authentication required"): ApiError {
    return new ApiError(401, message, "unauthorized");
  }

  static forbidden(message = "You are not allowed to perform this action"): ApiError {
    return new ApiError(403, message, "forbidden");
  }

  static notFound(message = "Resource not found"): ApiError {
    return new ApiError(404, message, "not_found");
  }

  static conflict(message: string, details?: unknown): ApiError {
    return new ApiError(409, message, "conflict", details);
  }
}
