/**
 * @fileoverview Authentication middleware for Express routes.
 *
 * This middleware handles:
 * - JWT token extraction from Authorization header
 * - Token verification and decoding
 * - Attaching user info to request object
 * - Role-based access control
 *
 * Design Decisions:
 * - Token is expected directly in Authorization header (no Bearer prefix per spec)
 * - Role middleware is composable with auth middleware
 * - Error responses follow the exact API specification format
 */

import type { Response, NextFunction } from "express";
import { AuthService } from "../services/index.js";
import type { IAuthenticatedRequest, UserRoleType } from "../types/index.js";

/**
 * Authentication middleware.
 *
 * Verifies the JWT token from the Authorization header and attaches
 * user information to the request object for downstream handlers.
 *
 * Token Format: The token should be passed directly in the Authorization header
 * (not with "Bearer " prefix, as per the test suite expectations).
 *
 * On success: Attaches req.user with { userId, role }
 * On failure: Returns 401 Unauthorized response
 *
 * @param req - Express request with typed user property
 * @param res - Express response
 * @param next - Next middleware function
 */
export function authenticate(
  req: IAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  /**
   * Check if Authorization header exists.
   */
  if (!authHeader) {
    res.status(401).json({
      success: false,
      error: "Unauthorized, token missing or invalid",
    });
    return;
  }

  /**
   * Extract token.
   * The token is passed directly (no "Bearer " prefix per spec).
   */
  const token = authHeader;

  /**
   * Verify token using AuthService.
   */
  const authService = AuthService.getInstance();
  const decoded = authService.verifyToken(token);

  if (!decoded) {
    res.status(401).json({
      success: false,
      error: "Unauthorized, token missing or invalid",
    });
    return;
  }

  /**
   * Attach user info to request for downstream handlers.
   * This enables access to userId and role in route handlers.
   */
  req.user = {
    userId: decoded.userId,
    role: decoded.role,
  };

  next();
}

/**
 * Role-based authorization middleware factory.
 *
 * Creates middleware that checks if the authenticated user has the required role.
 * Must be used AFTER the authenticate middleware.
 *
 * @param allowedRoles - Array of roles that are allowed access
 * @returns Express middleware function
 *
 * Usage:
 *   router.post('/class', authenticate, authorize(['teacher']), createClass);
 */
export function authorize(allowedRoles: UserRoleType[]) {
  return (
    req: IAuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    /**
     * Verify user is authenticated.
     * This should not happen if authenticate middleware is used first.
     */
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: "Unauthorized, token missing or invalid",
      });
      return;
    }

    /**
     * Check if user's role is in allowed roles.
     */
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: "Forbidden, teacher access required",
      });
      return;
    }

    next();
  };
}

/**
 * Teacher-only authorization middleware.
 * Convenience wrapper for authorize(['teacher']).
 *
 * Returns 403 with "Forbidden, teacher access required" if user is not a teacher.
 */
export function teacherOnly(
  req: IAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: "Unauthorized, token missing or invalid",
    });
    return;
  }

  if (req.user.role !== "teacher") {
    res.status(403).json({
      success: false,
      error: "Forbidden, teacher access required",
    });
    return;
  }

  next();
}

/**
 * Student-only authorization middleware.
 * Convenience wrapper for authorize(['student']).
 *
 * Returns 403 with "Forbidden, student access required" if user is not a student.
 */
export function studentOnly(
  req: IAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: "Unauthorized, token missing or invalid",
    });
    return;
  }

  if (req.user.role !== "student") {
    res.status(403).json({
      success: false,
      error: "Forbidden, student access required",
    });
    return;
  }

  next();
}

