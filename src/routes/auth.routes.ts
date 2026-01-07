/**
 * @fileoverview Authentication routes configuration.
 *
 * Defines all authentication-related HTTP endpoints:
 * - POST /auth/signup - User registration
 * - POST /auth/login - User authentication
 * - GET /auth/me - Get current user profile
 *
 * Each route is configured with appropriate middleware chain.
 */

import { Router } from "express";
import { AuthController } from "../controllers/index.js";
import { authenticate, validate, asyncHandler } from "../middleware/index.js";
import { signupSchema, loginSchema } from "../validators/index.js";
import type { IAuthenticatedRequest } from "../types/index.js";
import type { Request, Response } from "express";

/**
 * Creates and configures the authentication router.
 *
 * @returns Configured Express Router for /auth routes
 */
export function createAuthRouter(): Router {
  const router = Router();
  const authController = AuthController.getInstance();

  /**
   * POST /auth/signup
   *
   * Public endpoint for user registration.
   *
   * Middleware chain:
   * 1. validate(signupSchema) - Validates request body
   *
   * Handler: Creates new user account
   */
  router.post(
    "/signup",
    validate(signupSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await authController.signup(req, res);
    })
  );

  /**
   * POST /auth/login
   *
   * Public endpoint for user authentication.
   *
   * Middleware chain:
   * 1. validate(loginSchema) - Validates request body
   *
   * Handler: Authenticates user and returns JWT token
   */
  router.post(
    "/login",
    validate(loginSchema),
    asyncHandler(async (req: Request, res: Response) => {
      await authController.login(req, res);
    })
  );

  /**
   * GET /auth/me
   *
   * Protected endpoint for getting current user profile.
   *
   * Middleware chain:
   * 1. authenticate - Verifies JWT and attaches user to request
   *
   * Handler: Returns current user's profile data
   */
  router.get(
    "/me",
    authenticate as (req: Request, res: Response, next: () => void) => void,
    asyncHandler(async (req: Request, res: Response) => {
      await authController.me(req as IAuthenticatedRequest, res);
    })
  );

  return router;
}

