/**
 * @fileoverview Class management service.
 *
 * Handles all business logic related to class management:
 * - Creating new classes
 * - Adding students to classes
 * - Retrieving class details with access control
 * - Listing all students
 *
 * Design Decisions:
 * - Authorization logic is co-located with the operations for clarity
 * - Repository handles data access, service handles business rules
 * - Consistent error messages match the API specification
 */

import { ClassRepository, UserRepository } from "../repositories/index.js";
import type { ServiceResult } from "./auth.service.js";
import type {
  IClass,
  IClassWithStudents,
  IUserResponse,
} from "../types/index.js";

/**
 * Class service for managing classes and enrollments.
 *
 * Responsibilities:
 * - Create classes for teachers
 * - Add students to classes with validation
 * - Retrieve class details with proper access control
 * - List all students for teacher's enrollment UI
 */
export class ClassService {
  /** Singleton instance */
  private static instance: ClassService | null = null;

  /** Repositories for data access */
  private readonly classRepository: ClassRepository;
  private readonly userRepository: UserRepository;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    this.classRepository = ClassRepository.getInstance();
    this.userRepository = UserRepository.getInstance();
  }

  /**
   * Gets the singleton instance of ClassService.
   *
   * @returns The single ClassService instance
   */
  public static getInstance(): ClassService {
    if (!ClassService.instance) {
      ClassService.instance = new ClassService();
    }
    return ClassService.instance;
  }

  /**
   * Creates a new class for a teacher.
   *
   * @param className - Name of the class
   * @param teacherId - ID of the teacher creating the class
   * @returns Created class data
   *
   * Note: No duplicate name check - multiple classes can have the same name.
   */
  async createClass(
    className: string,
    teacherId: string
  ): Promise<ServiceResult<IClass>> {
    const classDoc = await this.classRepository.create({
      className,
      teacherId: teacherId as unknown as import("mongoose").Types.ObjectId,
      studentIds: [],
    });

    return {
      success: true,
      data: classDoc.toJSON() as IClass,
    };
  }

  /**
   * Adds a student to a class.
   *
   * Validation Steps:
   * 1. Check if class exists
   * 2. Check if requester is the class owner
   * 3. Check if student exists and has student role
   * 4. Add student (idempotent - won't duplicate)
   *
   * @param classId - ID of the class
   * @param studentId - ID of the student to add
   * @param teacherId - ID of the teacher making the request
   * @returns Updated class data on success, error on failure
   */
  async addStudent(
    classId: string,
    studentId: string,
    teacherId: string
  ): Promise<ServiceResult<IClass>> {
    /**
     * Check if class exists.
     */
    const classDoc = await this.classRepository.findById(classId);
    if (!classDoc) {
      return { success: false, error: "Class not found" };
    }

    /**
     * Verify teacher ownership.
     * Only the class creator can add students.
     */
    if (classDoc.teacherId.toString() !== teacherId) {
      return { success: false, error: "Forbidden, not class teacher" };
    }

    /**
     * Verify student exists and has student role.
     * This prevents adding teachers as students.
     */
    const student = await this.userRepository.findStudentById(studentId);
    if (!student) {
      return { success: false, error: "Student not found" };
    }

    /**
     * Add student to class.
     * $addToSet prevents duplicates automatically.
     */
    const updatedClass = await this.classRepository.addStudent(classId, studentId);
    if (!updatedClass) {
      return { success: false, error: "Failed to add student" };
    }

    return {
      success: true,
      data: updatedClass.toJSON() as IClass,
    };
  }

  /**
   * Gets class details with access control.
   *
   * Access Control:
   * - Teacher who owns the class: allowed
   * - Student enrolled in the class: allowed
   * - Anyone else: denied
   *
   * @param classId - ID of the class
   * @param userId - ID of the requesting user
   * @param userRole - Role of the requesting user
   * @returns Class with populated students on success
   */
  async getClass(
    classId: string,
    userId: string,
    userRole: string
  ): Promise<ServiceResult<IClassWithStudents>> {
    /**
     * Validate ObjectId format.
     */
    if (!this.classRepository.isValidObjectId(classId)) {
      return { success: false, error: "Class not found" };
    }

    /**
     * Fetch class with populated student details.
     */
    const classWithStudents = await this.classRepository.findByIdWithStudents(classId);
    if (!classWithStudents) {
      return { success: false, error: "Class not found" };
    }

    /**
     * Access control check.
     */
    const hasAccess = await this.checkClassAccess(
      classId,
      userId,
      userRole,
      classWithStudents.teacherId
    );

    if (!hasAccess) {
      return { success: false, error: "Forbidden, not class teacher" };
    }

    return {
      success: true,
      data: classWithStudents,
    };
  }

  /**
   * Gets all students in the system.
   *
   * @returns Array of all users with student role
   *
   * Use Case: Teacher's UI for adding students to class
   */
  async getAllStudents(): Promise<ServiceResult<IUserResponse[]>> {
    const students = await this.userRepository.findByRole("student");

    return {
      success: true,
      data: this.userRepository.toResponseArray(students),
    };
  }

  /**
   * Checks if a user has access to a class.
   *
   * @param classId - The class to check access for
   * @param userId - The user requesting access
   * @param userRole - The user's role
   * @param teacherId - The class owner's ID
   * @returns true if user has access, false otherwise
   *
   * Access Rules:
   * - Teachers can only access classes they own
   * - Students can only access classes they're enrolled in
   */
  private async checkClassAccess(
    classId: string,
    userId: string,
    userRole: string,
    teacherId: string
  ): Promise<boolean> {
    if (userRole === "teacher") {
      /**
       * Teacher must be the class owner.
       */
      return teacherId === userId;
    }

    if (userRole === "student") {
      /**
       * Student must be enrolled in the class.
       */
      return this.classRepository.isStudentEnrolled(classId, userId);
    }

    return false;
  }

  /**
   * Checks if a teacher owns a specific class.
   *
   * @param classId - The class ID
   * @param teacherId - The teacher's ID
   * @returns true if teacher owns the class
   *
   * Exposed for external authorization checks.
   */
  async isTeacherOwner(classId: string, teacherId: string): Promise<boolean> {
    return this.classRepository.isTeacherOwner(classId, teacherId);
  }

  /**
   * Gets all student IDs enrolled in a class.
   *
   * @param classId - The class ID
   * @returns Array of student IDs, or null if class not found
   *
   * Use Case: Getting students for DONE event to mark absent.
   */
  async getClassStudentIds(classId: string): Promise<string[] | null> {
    return this.classRepository.getStudentIds(classId);
  }

  /**
   * Checks if class exists.
   *
   * @param classId - The class ID
   * @returns true if class exists
   */
  async classExists(classId: string): Promise<boolean> {
    if (!this.classRepository.isValidObjectId(classId)) {
      return false;
    }
    const classDoc = await this.classRepository.findById(classId);
    return classDoc !== null;
  }
}

