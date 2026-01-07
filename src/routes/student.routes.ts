/**
 * @fileoverview Student listing routes configuration.
 *
 * Defines student-related HTTP endpoints:
 * - GET /students - List all students (teacher only)
 */

import { Router } from "express";
import { ClassController } from "../controllers/index.js";
import { authenticate, teacherOnly, asyncHandler } from "../middleware/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";
import type { Request, Response, NextFunction } from "express";

/**
 * Creates and configures the students router.
 *
 * @returns Configured Express Router for /students routes
 */
export function createStudentRouter(): Router {
  const router = Router();
  const classController = ClassController.getInstance();

  /**
   * GET /students
   *
   * Lists all students in the system. Teacher only.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT
   * 2. teacherOnly - Ensures user is a teacher
   *
   * Handler: Returns array of all student users
   *
   * Use Case: Teacher selecting students to add to class
   */
  router.get(
    "/",
    authenticate as (req: Request, res: Response, next: NextFunction) => void,
    teacherOnly as (req: Request, res: Response, next: NextFunction) => void,
    asyncHandler(async (req: Request, res: Response) => {
      await classController.getAllStudents(req as IAuthenticatedRequest, res);
    })
  );

  return router;
}

