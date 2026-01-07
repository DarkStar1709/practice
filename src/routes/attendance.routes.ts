/**
 * @fileoverview Attendance HTTP routes configuration.
 *
 * Defines attendance-related HTTP endpoints:
 * - POST /attendance/start - Start attendance session
 * - GET /class/:id/my-attendance - Get student's attendance
 *
 * Note: Real-time attendance operations use WebSocket, not these routes.
 */

import { Router } from "express";
import { AttendanceController } from "../controllers/index.js";
import { authenticate, teacherOnly, validate, asyncHandler } from "../middleware/index.js";
import { startAttendanceSchema } from "../validators/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";
import type { Request, Response, NextFunction } from "express";

/**
 * Creates and configures the attendance router.
 *
 * @returns Configured Express Router for /attendance routes
 */
export function createAttendanceRouter(): Router {
  const router = Router();
  const attendanceController = AttendanceController.getInstance();

  /**
   * POST /attendance/start
   *
   * Starts an attendance session. Teacher who owns class only.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT
   * 2. teacherOnly - Ensures user is a teacher
   * 3. validate(startAttendanceSchema) - Validates request body
   *
   * Handler: Initializes in-memory session state
   *
   * Side Effects:
   * - Clears any existing active session
   * - Initializes new session with empty attendance map
   */
  router.post(
    "/start",
    authenticate as (req: Request, res: Response, next: NextFunction) => void,
    teacherOnly as (req: Request, res: Response, next: NextFunction) => void,
    validate(startAttendanceSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await attendanceController.startSession(req as IAuthenticatedRequest, res);
    })
  );

  return router;
}

/**
 * Creates router for my-attendance endpoint.
 * This needs to be mounted on /class/:id path.
 *
 * @returns Configured Express Router for my-attendance
 */
export function createMyAttendanceRouter(): Router {
  const router = Router({ mergeParams: true }); // Enable access to :id param
  const attendanceController = AttendanceController.getInstance();

  /**
   * GET /class/:id/my-attendance
   *
   * Gets a student's persisted attendance for a class.
   * Enrolled students only.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT
   *
   * Handler: Returns attendance status from database
   */
  router.get(
    "/my-attendance",
    authenticate as (req: Request, res: Response, next: NextFunction) => void,
    asyncHandler(async (req: Request, res: Response) => {
      await attendanceController.getMyAttendance(
        req as IAuthenticatedRequest,
        res
      );
    })
  );

  return router;
}

