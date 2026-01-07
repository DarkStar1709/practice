/**
 * @fileoverview Global error handling middleware.
 *
 * Catches all unhandled errors and formats them according to the API spec.
 * This provides a safety net for unexpected errors and ensures consistent
 * error response format.
 *
 * Design Decisions:
 * - All errors are logged in development mode
 * - Production hides error details for security
 * - Consistent error response format maintained
 * - MongoDB errors are handled specially
 */

import type { Request, Response, NextFunction } from "express";
import { config } from "../config/index.js";

/**
 * Custom error class for application errors.
 *
 * Extends Error with HTTP status code for proper response handling.
 * Use this class to throw errors that should result in specific HTTP responses.
 */
export class AppError extends Error {
  /** HTTP status code for this error */
  public readonly statusCode: number;

  /** Whether this is an operational error (expected) vs programming error */
  public readonly isOperational: boolean;

  /**
   * Creates a new AppError.
   *
   * @param message - Error message to return to client
   * @param statusCode - HTTP status code (default: 500)
   * @param isOperational - Whether error is expected/operational (default: true)
   */
  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    /**
     * Capture stack trace, excluding constructor call from it.
     */
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global error handling middleware.
 *
 * This middleware should be registered LAST in the middleware chain.
 * It catches all errors that propagate up and formats the response.
 *
 * Error handling strategy:
 * 1. Log error details (in development)
 * 2. Determine appropriate status code
 * 3. Send formatted error response
 *
 * @param err - The error object
 * @param _req - Express request (unused but required for signature)
 * @param res - Express response
 * @param _next - Next middleware (unused but required for signature)
 */
export function errorHandler(
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  /**
   * Log error in development for debugging.
   */
  if (config.NODE_ENV === "development") {
    console.error("Error:", err);
  }

  /**
   * Determine status code.
   * AppError has statusCode, other errors default to 500.
   */
  const statusCode = err instanceof AppError ? err.statusCode : 500;

  /**
   * Determine error message.
   * In production, hide internal error details for security.
   */
  const message =
    err instanceof AppError || config.NODE_ENV === "development"
      ? err.message
      : "Internal server error";

  /**
   * Handle MongoDB duplicate key errors.
   * These occur when unique index constraints are violated.
   */
  if (isMongoError(err) && err.code === 11000) {
    res.status(400).json({
      success: false,
      error: "Duplicate key error",
    });
    return;
  }

  /**
   * Handle MongoDB CastError (invalid ObjectId).
   */
  if (err.name === "CastError") {
    res.status(400).json({
      success: false,
      error: "Invalid ID format",
    });
    return;
  }

  /**
   * Send error response in standard format.
   */
  res.status(statusCode).json({
    success: false,
    error: message,
  });
}

/**
 * Type guard for MongoDB errors.
 *
 * MongoDB errors have a 'code' property for error classification.
 *
 * @param error - The error to check
 * @returns true if error is a MongoDB error
 */
function isMongoError(error: unknown): error is { code: number } {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "number"
  );
}

/**
 * Not found (404) handler middleware.
 *
 * Place this AFTER all routes but BEFORE errorHandler.
 * Catches requests to non-existent endpoints.
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.path} not found`,
  });
}

/**
 * Async handler wrapper.
 *
 * Wraps async route handlers to automatically catch and forward errors.
 * Eliminates the need for try-catch in every async handler.
 *
 * @param fn - Async route handler function
 * @returns Wrapped function that catches errors
 *
 * Usage:
 *   router.get('/users', asyncHandler(async (req, res) => {
 *     const users = await User.find();
 *     res.json(users);
 *   }));
 */
export function asyncHandler<T>(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<T>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

