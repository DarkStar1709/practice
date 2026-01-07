/**
 * @fileoverview Attendance service managing sessions and records.
 *
 * This service handles both in-memory session state and persistent
 * attendance records. It's the central point for all attendance logic.
 *
 * Key Responsibilities:
 * - Start/stop attendance sessions
 * - Mark attendance in memory
 * - Persist attendance to database
 * - Provide attendance summaries
 *
 * Design Decisions:
 * - Single active session enforced at application level
 * - In-memory state for real-time performance
 * - Persistence only on session end (DONE event)
 * - Session state is module-scoped singleton
 */

import {
  AttendanceRepository,
  ClassRepository,
  type AttendanceRecord,
} from "../repositories/index.js";
import { ClassService } from "./class.service.js";
import type { ServiceResult } from "./auth.service.js";
import type {
  IActiveSession,
  IAttendanceStartResponse,
  IMyAttendanceResponse,
  AttendanceStatusType,
  ITodaySummaryData,
  IDoneEventData,
} from "../types/index.js";

/**
 * Attendance service for session management and record keeping.
 *
 * State Management:
 * - activeSession: Module-scoped variable holding current session
 * - Only ONE session can be active at any time
 * - Session is cleared after DONE event
 */
export class AttendanceService {
  /** Singleton instance */
  private static instance: AttendanceService | null = null;

  /**
   * Active session state.
   * Null when no session is active.
   *
   * Design Note: This is intentionally module-scoped (not static class property)
   * to ensure it persists across the application lifecycle.
   */
  private activeSession: IActiveSession | null = null;

  /** Repositories and services */
  private readonly attendanceRepository: AttendanceRepository;
  private readonly classRepository: ClassRepository;
  private readonly classService: ClassService;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    this.attendanceRepository = AttendanceRepository.getInstance();
    this.classRepository = ClassRepository.getInstance();
    this.classService = ClassService.getInstance();
  }

  /**
   * Gets the singleton instance of AttendanceService.
   *
   * @returns The single AttendanceService instance
   */
  public static getInstance(): AttendanceService {
    if (!AttendanceService.instance) {
      AttendanceService.instance = new AttendanceService();
    }
    return AttendanceService.instance;
  }

  /**
   * Starts a new attendance session.
   *
   * Process:
   * 1. Validate class exists
   * 2. Verify teacher ownership
   * 3. Initialize session state
   *
   * @param classId - ID of the class for this session
   * @param teacherId - ID of the teacher starting the session
   * @returns Session start data on success
   *
   * Note: Starting a new session overwrites any existing session.
   * This is intentional as per spec - only one session at a time.
   */
  async startSession(
    classId: string,
    teacherId: string
  ): Promise<ServiceResult<IAttendanceStartResponse>> {
    /**
     * Verify class exists.
     */
    const classExists = await this.classService.classExists(classId);
    if (!classExists) {
      return { success: false, error: "Class not found" };
    }

    /**
     * Verify teacher owns this class.
     */
    const isOwner = await this.classService.isTeacherOwner(classId, teacherId);
    if (!isOwner) {
      return { success: false, error: "Forbidden, not class teacher" };
    }

    /**
     * Initialize new session.
     * Previous session (if any) is discarded.
     */
    const startedAt = new Date().toISOString();
    this.activeSession = {
      classId,
      startedAt,
      attendance: {},
    };

    return {
      success: true,
      data: {
        classId,
        startedAt,
      },
    };
  }

  /**
   * Marks a student's attendance in the active session.
   *
   * @param studentId - ID of the student
   * @param status - Attendance status ('present' or 'absent')
   * @returns true if marked successfully, false if no active session
   *
   * Note: This only updates in-memory state.
   * Persistence happens during DONE event.
   */
  markAttendance(studentId: string, status: AttendanceStatusType): boolean {
    if (!this.activeSession) {
      return false;
    }

    this.activeSession.attendance[studentId] = status;
    return true;
  }

  /**
   * Gets a student's current attendance status from the active session.
   *
   * @param studentId - ID of the student
   * @returns Status if marked, 'not yet updated' if not marked, null if no session
   */
  getStudentAttendance(
    studentId: string
  ): AttendanceStatusType | "not yet updated" | null {
    if (!this.activeSession) {
      return null;
    }

    const status = this.activeSession.attendance[studentId];
    return status ?? "not yet updated";
  }

  /**
   * Gets the current attendance summary.
   *
   * @returns Summary with present, absent, and total counts
   *
   * Note: Only counts students who have been explicitly marked.
   * Unmarked students are not counted here.
   */
  getTodaySummary(): ITodaySummaryData | null {
    if (!this.activeSession) {
      return null;
    }

    const statuses = Object.values(this.activeSession.attendance);
    const present = statuses.filter((s) => s === "present").length;
    const absent = statuses.filter((s) => s === "absent").length;

    return {
      present,
      absent,
      total: present + absent,
    };
  }

  /**
   * Finalizes the session and persists attendance to database.
   *
   * Process:
   * 1. Get all students in the class
   * 2. Mark absent for students not explicitly marked
   * 3. Persist all records to database
   * 4. Calculate final summary
   * 5. Clear active session
   *
   * @returns Final summary with message, or null if no active session
   */
  async finalizeSession(): Promise<IDoneEventData | null> {
    if (!this.activeSession) {
      return null;
    }

    const { classId, attendance } = this.activeSession;

    /**
     * Get all enrolled students.
     */
    const studentIds = await this.classService.getClassStudentIds(classId);
    if (!studentIds) {
      return null;
    }

    /**
     * Mark absent for all students not explicitly marked.
     * This ensures every enrolled student has an attendance record.
     */
    for (const studentId of studentIds) {
      if (!(studentId in attendance)) {
        attendance[studentId] = "absent";
      }
    }

    /**
     * Prepare records for bulk insert.
     */
    const records: AttendanceRecord[] = Object.entries(attendance).map(
      ([studentId, status]) => ({
        classId,
        studentId,
        status,
      })
    );

    /**
     * Persist to database using bulk upsert.
     */
    await this.attendanceRepository.bulkUpsert(records);

    /**
     * Calculate final summary.
     */
    const statuses = Object.values(attendance);
    const present = statuses.filter((s) => s === "present").length;
    const absent = statuses.filter((s) => s === "absent").length;

    /**
     * Clear the session.
     */
    this.activeSession = null;

    return {
      message: "Attendance persisted",
      present,
      absent,
      total: present + absent,
    };
  }

  /**
   * Gets a student's persisted attendance for a class.
   *
   * @param classId - ID of the class
   * @param studentId - ID of the student
   * @param userRole - Role of the requesting user
   * @returns Attendance status or null if not found
   */
  async getMyAttendance(
    classId: string,
    studentId: string,
    userRole: string
  ): Promise<ServiceResult<IMyAttendanceResponse>> {
    /**
     * Only students can check their own attendance.
     */
    if (userRole !== "student") {
      return { success: false, error: "Forbidden, student access required" };
    }

    /**
     * Validate class exists.
     */
    if (!this.classRepository.isValidObjectId(classId)) {
      return { success: false, error: "Class not found" };
    }

    const classDoc = await this.classRepository.findById(classId);
    if (!classDoc) {
      return { success: false, error: "Class not found" };
    }

    /**
     * Verify student is enrolled.
     */
    const isEnrolled = await this.classRepository.isStudentEnrolled(
      classId,
      studentId
    );
    if (!isEnrolled) {
      return { success: false, error: "Forbidden, not enrolled in class" };
    }

    /**
     * Get persisted attendance status.
     */
    const status = await this.attendanceRepository.getStatus(classId, studentId);

    return {
      success: true,
      data: {
        classId,
        status, // null if not yet recorded
      },
    };
  }

  /**
   * Checks if there's an active session.
   *
   * @returns true if session is active
   */
  hasActiveSession(): boolean {
    return this.activeSession !== null;
  }

  /**
   * Gets the current active session's class ID.
   *
   * @returns Class ID or null if no session
   */
  getActiveClassId(): string | null {
    return this.activeSession?.classId ?? null;
  }

  /**
   * Clears the active session.
   * Used for testing or manual cleanup.
   */
  clearSession(): void {
    this.activeSession = null;
  }
}

