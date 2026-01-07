/**
 * @fileoverview Class management routes configuration.
 *
 * Defines class-related HTTP endpoints:
 * - POST /class - Create a new class
 * - POST /class/:id/add-student - Add student to class
 * - GET /class/:id - Get class details
 *
 * All routes require authentication. Some require teacher role.
 */

import { Router } from "express";
import { ClassController } from "../controllers/index.js";
import {
  authenticate,
  teacherOnly,
  validate,
  asyncHandler,
} from "../middleware/index.js";
import { createClassSchema, addStudentSchema } from "../validators/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";
import type { Request, Response, NextFunction } from "express";

/**
 * Creates and configures the class management router.
 *
 * @returns Configured Express Router for /class routes
 */
export function createClassRouter(): Router {
  const router = Router();
  const classController = ClassController.getInstance();

  /**
   * POST /class
   *
   * Creates a new class. Teacher only.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT
   * 2. teacherOnly - Ensures user is a teacher
   * 3. validate(createClassSchema) - Validates request body
   *
   * Handler: Creates class with current user as teacher
   */
  router.post(
    "/",
    authenticate as (req: Request, res: Response, next: NextFunction) => void,
    teacherOnly as (req: Request, res: Response, next: NextFunction) => void,
    validate(createClassSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await classController.createClass(req as IAuthenticatedRequest, res);
    })
  );

  /**
   * POST /class/:id/add-student
   *
   * Adds a student to a class. Teacher who owns class only.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT
   * 2. teacherOnly - Ensures user is a teacher
   * 3. validate(addStudentSchema) - Validates request body
   *
   * Handler: Adds student to class (ownership checked in service)
   */
  router.post(
    "/:id/add-student",
    authenticate as (req: Request, res: Response, next: NextFunction) => void,
    teacherOnly as (req: Request, res: Response, next: NextFunction) => void,
    validate(addStudentSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await classController.addStudent(req as IAuthenticatedRequest, res);
    })
  );

  /**
   * GET /class/:id
   *
   * Gets class details with populated students.
   * Accessible by owning teacher or enrolled students.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT
   *
   * Handler: Returns class details (access control in service)
   */
  router.get(
    "/:id",
    authenticate as (req: Request, res: Response, next: NextFunction) => void,
    asyncHandler(async (req: Request, res: Response) => {
      await classController.getClass(req as IAuthenticatedRequest, res);
    })
  );

  return router;
}

