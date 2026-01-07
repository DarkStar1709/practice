/**
 * @fileoverview Attendance controller for HTTP endpoints.
 *
 * Handles the HTTP portion of attendance management:
 * - Starting attendance sessions
 * - Getting student's own attendance
 *
 * Note: Real-time attendance marking is handled via WebSocket.
 */

import type { Response } from "express";
import { AttendanceService } from "../services/index.js";
import type { StartAttendanceInput } from "../validators/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";

/**
 * Attendance controller for attendance-related HTTP endpoints.
 *
 * Routes:
 * - POST /attendance/start
 * - GET /class/:id/my-attendance
 */
export class AttendanceController {
  /** Singleton instance */
  private static instance: AttendanceController | null = null;

  /** Attendance service for business logic */
  private readonly attendanceService: AttendanceService;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    this.attendanceService = AttendanceService.getInstance();
  }

  /**
   * Gets the singleton instance of AttendanceController.
   */
  public static getInstance(): AttendanceController {
    if (!AttendanceController.instance) {
      AttendanceController.instance = new AttendanceController();
    }
    return AttendanceController.instance;
  }

  /**
   * Starts an attendance session for a class.
   *
   * POST /attendance/start
   *
   * Authorization: Teacher who owns the class
   *
   * Request body:
   * - classId: string
   *
   * Success Response (200):
   * { success: true, data: { classId, startedAt } }
   *
   * Error Responses:
   * - 403: Forbidden, teacher access required (from middleware)
   * - 403: Forbidden, not class teacher
   * - 404: Class not found
   *
   * Side Effects:
   * - Clears any existing session
   * - Initializes new in-memory session state
   */
  async startSession(req: IAuthenticatedRequest, res: Response): Promise<void> {
    const { classId } = req.body as StartAttendanceInput;
    const { userId } = req.user;

    const result = await this.attendanceService.startSession(classId, userId);

    if (!result.success) {
      let statusCode = 400;
      if (result.error === "Class not found") {
        statusCode = 404;
      } else if (result.error.startsWith("Forbidden")) {
        statusCode = 403;
      }

      res.status(statusCode).json({
        success: false,
        error: result.error,
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: result.data,
    });
  }

  /**
   * Gets a student's persisted attendance for a class.
   *
   * GET /class/:id/my-attendance
   *
   * Authorization: Enrolled student only
   *
   * Success Response (200):
   * { success: true, data: { classId, status: 'present' | 'absent' | null } }
   *
   * Error Responses:
   * - 403: Forbidden, student access required
   * - 403: Forbidden, not enrolled in class
   * - 404: Class not found
   *
   * Note: Returns status: null if no attendance record exists yet.
   */
  async getMyAttendance(req: IAuthenticatedRequest, res: Response): Promise<void> {
    const classId = req.params.id;
    const { userId, role } = req.user;

    const result = await this.attendanceService.getMyAttendance(
      classId,
      userId,
      role
    );

    if (!result.success) {
      let statusCode = 400;
      if (result.error === "Class not found") {
        statusCode = 404;
      } else if (result.error.startsWith("Forbidden")) {
        statusCode = 403;
      }

      res.status(statusCode).json({
        success: false,
        error: result.error,
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: result.data,
    });
  }
}
