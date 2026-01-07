/**
 * @fileoverview Core TypeScript interfaces and type definitions for the Live Attendance System.
 *
 * This module centralizes all type definitions to ensure type safety across the application.
 * We use interfaces for object shapes that may be extended, and type aliases for unions
 * and primitive-based types.
 *
 * Design Decision: Separating types from implementation allows for:
 * - Easy refactoring without touching implementation code
 * - Clear API contracts between layers
 * - Better IDE support and documentation
 */

import type { Request } from "express";
import type { WebSocket } from "ws";

/* ============================================================================
 * DOMAIN ENUMS
 * Using const objects with as const for better type inference and runtime values
 * ============================================================================ */

/**
 * User roles in the system.
 * Teachers can manage classes and attendance, students can view their own data.
 */
export const UserRole = {
  TEACHER: "teacher",
  STUDENT: "student",
} as const;

export type UserRoleType = (typeof UserRole)[keyof typeof UserRole];

/**
 * Attendance status for students.
 * Present indicates the student attended, absent indicates they did not.
 */
export const AttendanceStatus = {
  PRESENT: "present",
  ABSENT: "absent",
} as const;

export type AttendanceStatusType =
  (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

/* ============================================================================
 * DOMAIN MODEL INTERFACES
 * These represent the core business entities in our system
 * ============================================================================ */

/**
 * User document interface representing both teachers and students.
 * The role field determines the user's permissions in the system.
 */
export interface IUser {
  _id: string;
  name: string;
  email: string;
  password: string;
  role: UserRoleType;
}

/**
 * User response interface - excludes sensitive data like passwords.
 * Used when returning user data to clients.
 */
export interface IUserResponse {
  _id: string;
  name: string;
  email: string;
  role: UserRoleType;
}

/**
 * Class document interface representing a course or subject.
 * Each class belongs to one teacher and can have multiple enrolled students.
 */
export interface IClass {
  _id: string;
  className: string;
  teacherId: string;
  studentIds: string[];
}

/**
 * Class response with populated student details.
 * Used when clients need full student information instead of just IDs.
 */
export interface IClassWithStudents {
  _id: string;
  className: string;
  teacherId: string;
  students: IUserResponse[];
}

/**
 * Attendance record interface.
 * Records a student's attendance status for a specific class session.
 */
export interface IAttendance {
  _id: string;
  classId: string;
  studentId: string;
  status: AttendanceStatusType;
}

/* ============================================================================
 * JWT AND AUTHENTICATION TYPES
 * ============================================================================ */

/**
 * JWT payload structure containing essential user identification.
 * Kept minimal to reduce token size while maintaining necessary info.
 */
export interface IJwtPayload {
  userId: string;
  role: UserRoleType;
}

/**
 * Extended Express Request interface with authenticated user data.
 * After auth middleware validates the token, user info is attached here.
 */
export interface IAuthenticatedRequest extends Request {
  user: IJwtPayload;
}

/* ============================================================================
 * ACTIVE SESSION STATE
 * In-memory state for the currently active attendance session
 * ============================================================================ */

/**
 * Active attendance session state.
 * Only ONE session can be active at a time across the entire system.
 *
 * Design Decision: Using a simple object for in-memory state instead of
 * a database collection because:
 * - Sessions are ephemeral and short-lived
 * - Real-time performance is critical
 * - Final data is persisted to MongoDB when session ends
 */
export interface IActiveSession {
  classId: string;
  startedAt: string; // ISO 8601 format string
  attendance: Record<string, AttendanceStatusType>; // studentId -> status mapping
}

/* ============================================================================
 * API RESPONSE TYPES
 * Standardized response formats for consistent API behavior
 * ============================================================================ */

/**
 * Standard success response wrapper.
 * All successful API responses follow this format.
 */
export interface ISuccessResponse<T> {
  success: true;
  data: T;
}

/**
 * Standard error response wrapper.
 * All error responses follow this format.
 */
export interface IErrorResponse {
  success: false;
  error: string;
}

/**
 * Union type representing all possible API responses.
 */
export type ApiResponse<T> = ISuccessResponse<T> | IErrorResponse;

/* ============================================================================
 * WEBSOCKET TYPES
 * Types for WebSocket communication protocol
 * ============================================================================ */

/**
 * WebSocket event names as a const object for type safety.
 */
export const WebSocketEvent = {
  ATTENDANCE_MARKED: "ATTENDANCE_MARKED",
  TODAY_SUMMARY: "TODAY_SUMMARY",
  MY_ATTENDANCE: "MY_ATTENDANCE",
  DONE: "DONE",
  ERROR: "ERROR",
} as const;

export type WebSocketEventType =
  (typeof WebSocketEvent)[keyof typeof WebSocketEvent];

/**
 * Generic WebSocket message structure.
 * All WebSocket messages (client -> server and server -> client) use this format.
 */
export interface IWebSocketMessage<T = unknown> {
  event: string;
  data?: T;
}

/**
 * Extended WebSocket with attached user information.
 * After authentication, user details are attached to the socket instance.
 */
export interface IAuthenticatedWebSocket extends WebSocket {
  user?: IJwtPayload;
  isAlive?: boolean;
}

/* ============================================================================
 * DTO (DATA TRANSFER OBJECT) TYPES
 * Used for request/response data shaping
 * ============================================================================ */

/**
 * Login response containing the JWT token.
 */
export interface ILoginResponse {
  token: string;
}

/**
 * Attendance start response.
 */
export interface IAttendanceStartResponse {
  classId: string;
  startedAt: string;
}

/**
 * My attendance response for students.
 */
export interface IMyAttendanceResponse {
  classId: string;
  status: AttendanceStatusType | null;
}

/**
 * Attendance marked WebSocket event data.
 */
export interface IAttendanceMarkedData {
  studentId: string;
  status: AttendanceStatusType;
}

/**
 * Today's attendance summary data.
 */
export interface ITodaySummaryData {
  present: number;
  absent: number;
  total: number;
}

/**
 * Done event response data.
 */
export interface IDoneEventData extends ITodaySummaryData {
  message: string;
}

/**
 * My attendance WebSocket response.
 */
export interface IMyAttendanceWsResponse {
  status: AttendanceStatusType | "not yet updated";
}

/**
 * Error event data for WebSocket.
 */
export interface IErrorData {
  message: string;
}

