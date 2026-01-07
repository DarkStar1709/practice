/**
 * @fileoverview Route barrel file and main router configuration.
 *
 * This module:
 * - Exports individual route factories
 * - Provides a function to mount all routes on an Express app
 *
 * Route Structure:
 * - /auth/* - Authentication routes
 * - /class/* - Class management routes
 * - /students - Student listing route
 * - /attendance/* - Attendance HTTP routes
 */

import type { Express } from "express";
import { createAuthRouter } from "./auth.routes.js";
import { createClassRouter } from "./class.routes.js";
import { createStudentRouter } from "./student.routes.js";
import {
  createAttendanceRouter,
  createMyAttendanceRouter,
} from "./attendance.routes.js";

/**
 * Mounts all routes on the Express application.
 *
 * Route Mounting Order:
 * Routes are mounted in order of specificity. More specific routes
 * should be mounted before catch-all routes.
 *
 * @param app - Express application instance
 */
export function mountRoutes(app: Express): void {
  /**
   * Authentication routes.
   * - POST /auth/signup
   * - POST /auth/login
   * - GET /auth/me
   */
  app.use("/auth", createAuthRouter());

  /**
   * Class management routes.
   * - POST /class
   * - POST /class/:id/add-student
   * - GET /class/:id
   *
   * Note: my-attendance is mounted separately to avoid conflicts
   */
  app.use("/class", createClassRouter());

  /**
   * My-attendance route.
   * - GET /class/:id/my-attendance
   *
   * Mounted separately with mergeParams to access :id
   */
  app.use("/class/:id", createMyAttendanceRouter());

  /**
   * Student listing route.
   * - GET /students
   */
  app.use("/students", createStudentRouter());

  /**
   * Attendance management routes.
   * - POST /attendance/start
   */
  app.use("/attendance", createAttendanceRouter());
}

/**
 * Export individual route factories for testing or custom mounting.
 */
export { createAuthRouter } from "./auth.routes.js";
export { createClassRouter } from "./class.routes.js";
export { createStudentRouter } from "./student.routes.js";
export {
  createAttendanceRouter,
  createMyAttendanceRouter,
} from "./attendance.routes.js";

