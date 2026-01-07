/**
 * @fileoverview Authentication service handling user registration and login.
 *
 * This service encapsulates all authentication-related business logic:
 * - User registration with password hashing
 * - User login with credential validation
 * - JWT token generation
 * - User profile retrieval
 *
 * Design Decisions:
 * - Bcrypt for secure password hashing (industry standard)
 * - JWT for stateless authentication (scalable)
 * - Service returns either data or error messages (no exceptions)
 * - Singleton pattern for consistent state management
 */

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { UserRepository } from "../repositories/index.js";
import { config } from "../config/index.js";
import type {
  IUserResponse,
  ILoginResponse,
  IJwtPayload,
  UserRoleType,
} from "../types/index.js";

/**
 * Result type for service operations.
 * Either succeeds with data or fails with an error message.
 *
 * This pattern avoids throwing exceptions for expected failures
 * (like invalid credentials) which improves performance and clarity.
 */
export type ServiceResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

/**
 * Authentication service class.
 *
 * Responsibilities:
 * - Register new users with hashed passwords
 * - Authenticate users and issue JWT tokens
 * - Retrieve current user profile from token
 */
export class AuthService {
  /** Singleton instance */
  private static instance: AuthService | null = null;

  /** User repository for database operations */
  private readonly userRepository: UserRepository;

  /**
   * Private constructor for singleton pattern.
   * Initializes dependencies.
   */
  private constructor() {
    this.userRepository = UserRepository.getInstance();
  }

  /**
   * Gets the singleton instance of AuthService.
   *
   * @returns The single AuthService instance
   */
  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  /**
   * Registers a new user in the system.
   *
   * Process:
   * 1. Check for existing email
   * 2. Hash password with bcrypt
   * 3. Create user record
   * 4. Return user data (without password)
   *
   * @param name - User's display name
   * @param email - User's email (unique identifier)
   * @param password - Plain text password (will be hashed)
   * @param role - User's role ('teacher' or 'student')
   * @returns User data on success, error message on failure
   */
  async signup(
    name: string,
    email: string,
    password: string,
    role: UserRoleType
  ): Promise<ServiceResult<IUserResponse>> {
    /**
     * Check for duplicate email.
     * Per spec, return 400 with "Email already exists" message.
     */
    const existingUser = await this.userRepository.findByEmail(email);
    if (existingUser) {
      return { success: false, error: "Email already exists" };
    }

    /**
     * Hash password using bcrypt.
     * Salt rounds determine computational cost (higher = more secure but slower).
     * Industry recommendation: 10-12 rounds.
     */
    const hashedPassword = await bcrypt.hash(password, config.BCRYPT_SALT_ROUNDS);

    /**
     * Create user in database.
     */
    const user = await this.userRepository.create({
      name,
      email: email.toLowerCase(), // Normalize email to lowercase
      password: hashedPassword,
      role,
    });

    /**
     * Return safe user response (password excluded via repository method).
     */
    return {
      success: true,
      data: this.userRepository.toResponse(user),
    };
  }

  /**
   * Authenticates a user and returns a JWT token.
   *
   * Process:
   * 1. Find user by email
   * 2. Verify password with bcrypt
   * 3. Generate JWT token
   *
   * @param email - User's email
   * @param password - Plain text password to verify
   * @returns JWT token on success, error message on failure
   *
   * Security Note: We use the same error message for both "user not found"
   * and "wrong password" to prevent email enumeration attacks.
   */
  async login(
    email: string,
    password: string
  ): Promise<ServiceResult<ILoginResponse>> {
    /**
     * Find user by email.
     */
    const user = await this.userRepository.findByEmail(email);

    /**
     * If user not found, return generic error.
     * We don't reveal that the email doesn't exist.
     */
    if (!user) {
      return { success: false, error: "Invalid email or password" };
    }

    /**
     * Verify password using bcrypt compare.
     * This is timing-safe to prevent timing attacks.
     */
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return { success: false, error: "Invalid email or password" };
    }

    /**
     * Generate JWT token with user ID and role.
     * Token contains minimal payload to reduce size.
     */
    const token = this.generateToken({
      userId: user._id.toString(),
      role: user.role,
    });

    return {
      success: true,
      data: { token },
    };
  }

  /**
   * Gets the current user's profile from their user ID.
   *
   * @param userId - The user's ObjectId (from JWT payload)
   * @returns User profile on success, error message if not found
   *
   * Use Case: GET /auth/me endpoint
   */
  async getCurrentUser(userId: string): Promise<ServiceResult<IUserResponse>> {
    const user = await this.userRepository.findById(userId);

    if (!user) {
      return { success: false, error: "User not found" };
    }

    return {
      success: true,
      data: this.userRepository.toResponse(user),
    };
  }

  /**
   * Generates a JWT token with the given payload.
   *
   * @param payload - Data to encode in the token
   * @returns Signed JWT token string
   *
   * Token Structure:
   * - Header: Algorithm and type
   * - Payload: userId, role, iat, exp
   * - Signature: Signed with JWT_SECRET
   */
  private generateToken(payload: IJwtPayload): string {
    /**
     * Sign the JWT with payload and secret.
     * expiresIn accepts a string like '24h', '7d', etc.
     */
    return jwt.sign(payload, config.JWT_SECRET, {
      expiresIn: "24h",
    });
  }

  /**
   * Verifies a JWT token and returns the decoded payload.
   *
   * @param token - The JWT token to verify
   * @returns Decoded payload if valid, null if invalid
   *
   * Note: This catches all JWT errors (expired, malformed, invalid signature)
   * and returns null. The calling code should handle this appropriately.
   */
  verifyToken(token: string): IJwtPayload | null {
    try {
      const decoded = jwt.verify(token, config.JWT_SECRET);
      return decoded as IJwtPayload;
    } catch {
      return null;
    }
  }
}
