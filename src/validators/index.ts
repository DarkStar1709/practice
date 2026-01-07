/**
 * @fileoverview Zod validation schemas for request validation.
 *
 * Zod provides runtime type checking and validation with excellent
 * TypeScript integration. These schemas validate incoming request data
 * before it reaches business logic.
 *
 * Design Decisions:
 * - All schemas are exported with inferred TypeScript types
 * - Error messages are kept generic per spec ("Invalid request schema")
 * - Schemas match the API specification exactly
 * - Reusable schemas are composed from smaller schemas
 */

import { z } from "zod";
import { UserRole, AttendanceStatus } from "../types/index.js";

/* ============================================================================
 * AUTHENTICATION SCHEMAS
 * ============================================================================ */

/**
 * Signup request validation schema.
 *
 * Validates:
 * - name: required string
 * - email: valid email format
 * - password: minimum 6 characters
 * - role: must be 'teacher' or 'student'
 */
export const signupSchema = z.object({
  name: z.string({
    required_error: "Name is required",
  }),
  email: z
    .string({
      required_error: "Email is required",
    })
    .email("Invalid email format"),
  password: z
    .string({
      required_error: "Password is required",
    })
    .min(6, "Password must be at least 6 characters"),
  role: z.enum([UserRole.TEACHER, UserRole.STUDENT], {
    required_error: "Role is required",
    invalid_type_error: "Role must be teacher or student",
  }),
});

/**
 * Inferred TypeScript type from signup schema.
 * Ensures request handlers have compile-time type safety.
 */
export type SignupInput = z.infer<typeof signupSchema>;

/**
 * Login request validation schema.
 *
 * Validates:
 * - email: valid email format
 * - password: required string
 */
export const loginSchema = z.object({
  email: z
    .string({
      required_error: "Email is required",
    })
    .email("Invalid email format"),
  password: z.string({
    required_error: "Password is required",
  }),
});

/**
 * Inferred TypeScript type from login schema.
 */
export type LoginInput = z.infer<typeof loginSchema>;

/* ============================================================================
 * CLASS MANAGEMENT SCHEMAS
 * ============================================================================ */

/**
 * Create class request validation schema.
 *
 * Validates:
 * - className: required string
 */
export const createClassSchema = z.object({
  className: z.string({
    required_error: "Class name is required",
  }),
});

/**
 * Inferred TypeScript type from create class schema.
 */
export type CreateClassInput = z.infer<typeof createClassSchema>;

/**
 * Add student to class request validation schema.
 *
 * Validates:
 * - studentId: required string (MongoDB ObjectId format not strictly enforced)
 */
export const addStudentSchema = z.object({
  studentId: z.string({
    required_error: "Student ID is required",
  }),
});

/**
 * Inferred TypeScript type from add student schema.
 */
export type AddStudentInput = z.infer<typeof addStudentSchema>;

/* ============================================================================
 * ATTENDANCE SCHEMAS
 * ============================================================================ */

/**
 * Start attendance session request validation schema.
 *
 * Validates:
 * - classId: required string (MongoDB ObjectId format not strictly enforced)
 */
export const startAttendanceSchema = z.object({
  classId: z.string({
    required_error: "Class ID is required",
  }),
});

/**
 * Inferred TypeScript type from start attendance schema.
 */
export type StartAttendanceInput = z.infer<typeof startAttendanceSchema>;

/* ============================================================================
 * WEBSOCKET MESSAGE SCHEMAS
 * ============================================================================ */

/**
 * Attendance marked WebSocket event data schema.
 *
 * Validates:
 * - studentId: required string
 * - status: must be 'present' or 'absent'
 */
export const attendanceMarkedSchema = z.object({
  studentId: z.string({
    required_error: "Student ID is required",
  }),
  status: z.enum([AttendanceStatus.PRESENT, AttendanceStatus.ABSENT], {
    required_error: "Status is required",
    invalid_type_error: "Status must be present or absent",
  }),
});

/**
 * Inferred TypeScript type from attendance marked schema.
 */
export type AttendanceMarkedInput = z.infer<typeof attendanceMarkedSchema>;

/**
 * Generic WebSocket message schema.
 * Used for initial parsing before routing to event-specific handlers.
 */
export const webSocketMessageSchema = z.object({
  event: z.string({
    required_error: "Event is required",
  }),
  data: z.any().optional(),
});

/**
 * Inferred TypeScript type from WebSocket message schema.
 */
export type WebSocketMessageInput = z.infer<typeof webSocketMessageSchema>;

