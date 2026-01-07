/**
 * @fileoverview Authentication controller handling HTTP request/response.
 *
 * Controllers are thin layers that:
 * - Extract data from requests
 * - Call appropriate service methods
 * - Format and send responses
 *
 * Business logic is delegated to AuthService for testability and reusability.
 */

import type { Request, Response } from "express";
import { AuthService } from "../services/index.js";
import type { SignupInput, LoginInput } from "../validators/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";

/**
 * Authentication controller class.
 *
 * Handles all auth-related HTTP endpoints:
 * - POST /auth/signup
 * - POST /auth/login
 * - GET /auth/me
 *
 * Design Note: We use a class for consistency with other controllers
 * and to enable future dependency injection if needed.
 */
export class AuthController {
  /** Singleton instance */
  private static instance: AuthController | null = null;

  /** Auth service for business logic */
  private readonly authService: AuthService;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    this.authService = AuthService.getInstance();
  }

  /**
   * Gets the singleton instance of AuthController.
   */
  public static getInstance(): AuthController {
    if (!AuthController.instance) {
      AuthController.instance = new AuthController();
    }
    return AuthController.instance;
  }

  /**
   * Handles user registration.
   *
   * POST /auth/signup
   *
   * Request body (validated by middleware):
   * - name: string
   * - email: string (email format)
   * - password: string (min 6 chars)
   * - role: 'teacher' | 'student'
   *
   * Success Response (201):
   * { success: true, data: { _id, name, email, role } }
   *
   * Error Responses:
   * - 400: Email already exists
   * - 400: Invalid request schema (handled by validation middleware)
   */
  async signup(req: Request, res: Response): Promise<void> {
    /**
     * Body is pre-validated by middleware.
     * Safe to cast to SignupInput.
     */
    const { name, email, password, role } = req.body as SignupInput;

    const result = await this.authService.signup(name, email, password, role);

    if (!result.success) {
      res.status(400).json({
        success: false,
        error: result.error,
      });
      return;
    }

    /**
     * Return 201 Created with user data.
     */
    res.status(201).json({
      success: true,
      data: result.data,
    });
  }

  /**
   * Handles user login.
   *
   * POST /auth/login
   *
   * Request body (validated by middleware):
   * - email: string (email format)
   * - password: string
   *
   * Success Response (200):
   * { success: true, data: { token: "JWT_TOKEN" } }
   *
   * Error Responses:
   * - 400: Invalid email or password
   * - 400: Invalid request schema (handled by validation middleware)
   */
  async login(req: Request, res: Response): Promise<void> {
    /**
     * Body is pre-validated by middleware.
     */
    const { email, password } = req.body as LoginInput;

    const result = await this.authService.login(email, password);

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

  /**
   * Gets current authenticated user's profile.
   *
   * GET /auth/me
   *
   * Requires: Authentication header with valid JWT
   *
   * Success Response (200):
   * { success: true, data: { _id, name, email, role } }
   *
   * Error Responses:
   * - 401: Unauthorized, token missing or invalid
   * - 404: User not found (rare edge case)
   */
  async me(req: IAuthenticatedRequest, res: Response): Promise<void> {
    /**
     * req.user is set by authenticate middleware.
     * Contains { userId, role } from JWT payload.
     */
    const { userId } = req.user;

    const result = await this.authService.getCurrentUser(userId);

    if (!result.success) {
      res.status(404).json({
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

