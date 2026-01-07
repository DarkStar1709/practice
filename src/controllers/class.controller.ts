/**
 * @fileoverview Class management controller.
 *
 * Handles HTTP endpoints for class CRUD operations:
 * - Creating classes
 * - Adding students
 * - Getting class details
 * - Listing students
 */

import type { Response } from "express";
import { ClassService } from "../services/index.js";
import type { CreateClassInput, AddStudentInput } from "../validators/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";

/**
 * Class controller handling class-related HTTP endpoints.
 *
 * Routes:
 * - POST /class
 * - POST /class/:id/add-student
 * - GET /class/:id
 * - GET /students
 */
export class ClassController {
  /** Singleton instance */
  private static instance: ClassController | null = null;

  /** Class service for business logic */
  private readonly classService: ClassService;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    this.classService = ClassService.getInstance();
  }

  /**
   * Gets the singleton instance of ClassController.
   */
  public static getInstance(): ClassController {
    if (!ClassController.instance) {
      ClassController.instance = new ClassController();
    }
    return ClassController.instance;
  }

  /**
   * Creates a new class.
   *
   * POST /class
   *
   * Authorization: Teacher only
   *
   * Request body:
   * - className: string
   *
   * Success Response (201):
   * { success: true, data: { _id, className, teacherId, studentIds: [] } }
   */
  async createClass(req: IAuthenticatedRequest, res: Response): Promise<void> {
    const { className } = req.body as CreateClassInput;
    const { userId } = req.user;

    const result = await this.classService.createClass(className, userId);

    if (!result.success) {
      res.status(400).json({
        success: false,
        error: result.error,
      });
      return;
    }

    res.status(201).json({
      success: true,
      data: result.data,
    });
  }

  /**
   * Adds a student to a class.
   *
   * POST /class/:id/add-student
   *
   * Authorization: Teacher who owns the class
   *
   * Request body:
   * - studentId: string
   *
   * Success Response (200):
   * { success: true, data: { _id, className, teacherId, studentIds: [...] } }
   *
   * Error Responses:
   * - 403: Forbidden, not class teacher
   * - 404: Class not found
   * - 404: Student not found
   */
  async addStudent(req: IAuthenticatedRequest, res: Response): Promise<void> {
    const classId = req.params.id;
    const { studentId } = req.body as AddStudentInput;
    const { userId } = req.user;

    const result = await this.classService.addStudent(classId, studentId, userId);

    if (!result.success) {
      /**
       * Determine appropriate status code based on error message.
       */
      let statusCode = 400;
      if (result.error === "Class not found" || result.error === "Student not found") {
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
   * Gets class details with populated students.
   *
   * GET /class/:id
   *
   * Authorization: Teacher who owns class OR enrolled student
   *
   * Success Response (200):
   * {
   *   success: true,
   *   data: {
   *     _id, className, teacherId,
   *     students: [{ _id, name, email }, ...]
   *   }
   * }
   *
   * Error Responses:
   * - 403: Forbidden, not class teacher (applies to non-enrolled students too)
   * - 404: Class not found
   */
  async getClass(req: IAuthenticatedRequest, res: Response): Promise<void> {
    const classId = req.params.id;
    const { userId, role } = req.user;

    const result = await this.classService.getClass(classId, userId, role);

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
   * Lists all students in the system.
   *
   * GET /students
   *
   * Authorization: Teacher only
   *
   * Success Response (200):
   * { success: true, data: [{ _id, name, email }, ...] }
   *
   * Use Case: Teacher's UI for selecting students to add to class.
   */
  async getAllStudents(_req: IAuthenticatedRequest, res: Response): Promise<void> {
    const result = await this.classService.getAllStudents();

    if (!result.success) {
      res.status(400).json({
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
