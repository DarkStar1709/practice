/**
 * @fileoverview Middleware barrel file for convenient imports.
 *
 * Exports all middleware functions from a single entry point.
 *
 * Usage:
 *   import { authenticate, validate, errorHandler } from '../middleware/index.js';
 */

export {
  authenticate,
  authorize,
  teacherOnly,
  studentOnly,
} from "./auth.middleware.js";

export { validate, validateQuery, validateParams } from "./validation.middleware.js";

export {
  AppError,
  errorHandler,
  notFoundHandler,
  asyncHandler,
} from "./error.middleware.js";

