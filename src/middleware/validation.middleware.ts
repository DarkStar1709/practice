/**
 * @fileoverview Validation middleware using Zod schemas.
 *
 * This middleware factory creates Express middleware that validates
 * request bodies against Zod schemas before passing to route handlers.
 *
 * Design Decisions:
 * - Generic error message "Invalid request schema" for all validation errors
 * - Schema-agnostic factory pattern for reusability
 * - Validated data replaces original req.body for type safety
 */

import type { Request, Response, NextFunction } from "express";
import type { ZodSchema, ZodError } from "zod";

/**
 * Creates validation middleware for a Zod schema.
 *
 * This factory function takes a Zod schema and returns Express middleware
 * that validates the request body against that schema.
 *
 * On success: Replaces req.body with parsed (and potentially transformed) data
 * On failure: Returns 400 with "Invalid request schema" error
 *
 * @param schema - The Zod schema to validate against
 * @returns Express middleware function
 *
 * Usage:
 *   router.post('/signup', validate(signupSchema), authController.signup);
 *
 * Type Safety Note:
 * After this middleware, req.body is guaranteed to match the schema type.
 * TypeScript will still type it as 'any' in the handler unless you cast it.
 */
export function validate<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      /**
       * Parse and validate request body.
       * Zod will throw ZodError if validation fails.
       */
      const parsed = schema.parse(req.body);

      /**
       * Replace req.body with parsed data.
       * This ensures any schema transformations are applied.
       */
      req.body = parsed;

      next();
    } catch (error) {
      /**
       * Handle Zod validation errors.
       * Per spec, all validation errors return the same message.
       */
      if (isZodError(error)) {
        res.status(400).json({
          success: false,
          error: "Invalid request schema",
        });
        return;
      }

      /**
       * Unexpected error - pass to error handler.
       */
      next(error);
    }
  };
}

/**
 * Type guard for ZodError.
 *
 * Zod errors have a specific structure with 'issues' array.
 * This function checks if an error is a ZodError.
 *
 * @param error - The error to check
 * @returns true if error is a ZodError
 */
function isZodError(error: unknown): error is ZodError {
  return (
    error !== null &&
    typeof error === "object" &&
    "issues" in error &&
    Array.isArray((error as ZodError).issues)
  );
}

/**
 * Validates query parameters against a Zod schema.
 *
 * Similar to validate() but for query strings instead of body.
 *
 * @param schema - The Zod schema to validate against
 * @returns Express middleware function
 */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      req.query = parsed as typeof req.query;
      next();
    } catch (error) {
      if (isZodError(error)) {
        res.status(400).json({
          success: false,
          error: "Invalid request schema",
        });
        return;
      }
      next(error);
    }
  };
}

/**
 * Validates URL parameters against a Zod schema.
 *
 * Similar to validate() but for route params instead of body.
 *
 * @param schema - The Zod schema to validate against
 * @returns Express middleware function
 */
export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.params);
      req.params = parsed as typeof req.params;
      next();
    } catch (error) {
      if (isZodError(error)) {
        res.status(400).json({
          success: false,
          error: "Invalid request schema",
        });
        return;
      }
      next(error);
    }
  };
}

