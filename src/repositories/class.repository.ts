/**
 * @fileoverview Class repository for class-specific database operations.
 *
 * Handles all database operations related to Class documents including
 * student enrollment and population of related data.
 *
 * Design Decisions:
 * - Singleton pattern for consistent instance management
 * - Population is done here to keep controllers thin
 * - Student ID array manipulation is atomic using $addToSet
 */

import { Class, type IClassDocument } from "../models/index.js";
import { BaseRepository } from "./base.repository.js";
import type { IClassWithStudents, IUserResponse } from "../types/index.js";

/**
 * Class repository handling all class-related database operations.
 *
 * Responsibilities:
 * - CRUD operations for classes
 * - Student enrollment management
 * - Populating related user data
 */
export class ClassRepository extends BaseRepository<IClassDocument> {
  /** Singleton instance */
  private static instance: ClassRepository | null = null;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    super(Class);
  }

  /**
   * Gets the singleton instance of ClassRepository.
   *
   * @returns The single ClassRepository instance
   */
  public static getInstance(): ClassRepository {
    if (!ClassRepository.instance) {
      ClassRepository.instance = new ClassRepository();
    }
    return ClassRepository.instance;
  }

  /**
   * Finds a class by ID and populates student details.
   *
   * @param id - The class's ObjectId
   * @returns Class with populated students array, or null if not found
   *
   * Note: This transforms the response to match the API spec format
   * where 'students' contains full user objects instead of just IDs.
   */
  async findByIdWithStudents(id: string): Promise<IClassWithStudents | null> {
    if (!this.isValidObjectId(id)) {
      return null;
    }

    const classDoc = await this.model
      .findById(id)
      .populate<{ studentIds: Array<{ _id: string; name: string; email: string }> }>({
        path: "studentIds",
        select: "_id name email", // Exclude password and role
      })
      .exec();

    if (!classDoc) {
      return null;
    }

    /**
     * Transform the populated document to match the API spec.
     * The API expects 'students' array with user objects, not 'studentIds'.
     */
    return {
      _id: classDoc._id.toString(),
      className: classDoc.className,
      teacherId: classDoc.teacherId.toString(),
      students: classDoc.studentIds.map((student) => ({
        _id: student._id.toString(),
        name: student.name,
        email: student.email,
        role: "student" as const, // All enrolled users are students
      })) as IUserResponse[],
    };
  }

  /**
   * Adds a student to a class.
   * Uses $addToSet to prevent duplicate entries.
   *
   * @param classId - The class's ObjectId
   * @param studentId - The student's ObjectId to add
   * @returns Updated class document, or null if class not found
   *
   * Atomicity: $addToSet is atomic - no race condition concerns.
   */
  async addStudent(
    classId: string,
    studentId: string
  ): Promise<IClassDocument | null> {
    if (!this.isValidObjectId(classId) || !this.isValidObjectId(studentId)) {
      return null;
    }

    return this.model
      .findByIdAndUpdate(
        classId,
        { $addToSet: { studentIds: studentId } }, // $addToSet prevents duplicates
        { new: true }
      )
      .exec();
  }

  /**
   * Checks if a student is enrolled in a specific class.
   *
   * @param classId - The class's ObjectId
   * @param studentId - The student's ObjectId
   * @returns true if student is enrolled, false otherwise
   */
  async isStudentEnrolled(classId: string, studentId: string): Promise<boolean> {
    if (!this.isValidObjectId(classId) || !this.isValidObjectId(studentId)) {
      return false;
    }

    const count = await this.model
      .countDocuments({
        _id: classId,
        studentIds: studentId,
      })
      .exec();

    return count > 0;
  }

  /**
   * Gets all student IDs enrolled in a class.
   *
   * @param classId - The class's ObjectId
   * @returns Array of student IDs as strings, or null if class not found
   *
   * Use Case: Getting all students for marking absent during DONE event.
   */
  async getStudentIds(classId: string): Promise<string[] | null> {
    if (!this.isValidObjectId(classId)) {
      return null;
    }

    const classDoc = await this.model.findById(classId).select("studentIds").exec();

    if (!classDoc) {
      return null;
    }

    return classDoc.studentIds.map((id) => id.toString());
  }

  /**
   * Checks if a teacher owns a specific class.
   *
   * @param classId - The class's ObjectId
   * @param teacherId - The teacher's ObjectId
   * @returns true if teacher owns the class, false otherwise
   *
   * Use Case: Authorization checks before class modifications.
   */
  async isTeacherOwner(classId: string, teacherId: string): Promise<boolean> {
    if (!this.isValidObjectId(classId) || !this.isValidObjectId(teacherId)) {
      return false;
    }

    const count = await this.model
      .countDocuments({
        _id: classId,
        teacherId: teacherId,
      })
      .exec();

    return count > 0;
  }
}

