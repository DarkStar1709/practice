/**
 * @fileoverview User repository for user-specific database operations.
 *
 * Extends the base repository with user-specific queries and operations.
 * Implements the Singleton pattern to ensure a single repository instance.
 *
 * Design Decisions:
 * - Singleton ensures consistent caching behavior if implemented
 * - User-specific queries are encapsulated here, not in services
 * - Password handling is NOT done here (service layer responsibility)
 */

import { User, type IUserDocument } from "../models/index.js";
import { BaseRepository } from "./base.repository.js";
import type { UserRoleType, IUserResponse } from "../types/index.js";

/**
 * User repository class handling all user-related database operations.
 *
 * Singleton Pattern Implementation:
 * - Private constructor prevents direct instantiation
 * - Static instance holds the single instance
 * - getInstance() provides controlled access
 */
export class UserRepository extends BaseRepository<IUserDocument> {
  /** Singleton instance */
  private static instance: UserRepository | null = null;

  /**
   * Private constructor for singleton pattern.
   * Initializes the repository with the User model.
   */
  private constructor() {
    super(User);
  }

  /**
   * Gets the singleton instance of UserRepository.
   *
   * @returns The single UserRepository instance
   *
   * Thread Safety Note: JavaScript is single-threaded, so this is safe.
   * In multi-threaded environments, additional synchronization would be needed.
   */
  public static getInstance(): UserRepository {
    if (!UserRepository.instance) {
      UserRepository.instance = new UserRepository();
    }
    return UserRepository.instance;
  }

  /**
   * Finds a user by their email address.
   *
   * @param email - The user's email (case-insensitive)
   * @returns The user document if found, null otherwise
   *
   * Use Case: Authentication (login), duplicate email checking (signup)
   */
  async findByEmail(email: string): Promise<IUserDocument | null> {
    return this.model.findOne({ email: email.toLowerCase() }).exec();
  }

  /**
   * Finds all users with a specific role.
   *
   * @param role - The role to filter by ('teacher' or 'student')
   * @returns Array of users with the specified role
   *
   * Use Case: Getting all students for teacher's dropdown
   */
  async findByRole(role: UserRoleType): Promise<IUserDocument[]> {
    return this.model.find({ role }).exec();
  }

  /**
   * Checks if an email is already registered in the system.
   *
   * @param email - The email to check
   * @returns true if email exists, false otherwise
   *
   * Performance: Uses countDocuments for efficiency instead of findOne.
   */
  async emailExists(email: string): Promise<boolean> {
    const count = await this.model
      .countDocuments({ email: email.toLowerCase() })
      .exec();
    return count > 0;
  }

  /**
   * Converts a user document to a safe response object.
   * Removes sensitive data like passwords.
   *
   * @param user - The user document to convert
   * @returns Safe user response object
   *
   * Note: Uses toJSON transform which handles ObjectId conversion.
   */
  toResponse(user: IUserDocument): IUserResponse {
    const json = user.toJSON() as Record<string, unknown>;
    return {
      _id: String(json._id),
      name: String(json.name),
      email: String(json.email),
      role: json.role as IUserResponse["role"],
    };
  }

  /**
   * Converts multiple user documents to safe response objects.
   *
   * @param users - Array of user documents
   * @returns Array of safe user response objects
   */
  toResponseArray(users: IUserDocument[]): IUserResponse[] {
    return users.map((user) => this.toResponse(user));
  }

  /**
   * Finds a user by ID and validates they are a student.
   *
   * @param id - The user's ObjectId
   * @returns The student document if found and is a student, null otherwise
   *
   * Use Case: Validating student exists before adding to class
   */
  async findStudentById(id: string): Promise<IUserDocument | null> {
    if (!this.isValidObjectId(id)) {
      return null;
    }
    return this.model.findOne({ _id: id, role: "student" }).exec();
  }
}
