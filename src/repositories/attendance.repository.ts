/**
 * @fileoverview Attendance repository for attendance-specific database operations.
 *
 * Manages persistence of attendance records after session completion.
 * Uses bulk operations for efficient batch inserts.
 *
 * Design Decisions:
 * - Upsert is used to handle re-runs of attendance (update if exists)
 * - Bulk operations for performance when saving multiple records
 * - Simple query interface for student attendance lookups
 */

import mongoose from "mongoose";
import { Attendance, type IAttendanceDocument } from "../models/index.js";
import { BaseRepository } from "./base.repository.js";
import type { AttendanceStatusType } from "../types/index.js";

/**
 * Data structure for bulk attendance upsert operations.
 * Each entry represents one student's attendance for a class.
 */
export interface AttendanceRecord {
  classId: string;
  studentId: string;
  status: AttendanceStatusType;
}

/**
 * Attendance repository handling all attendance-related database operations.
 *
 * Responsibilities:
 * - Bulk saving attendance records when session ends
 * - Querying student attendance for a class
 * - Upserting individual attendance records
 */
export class AttendanceRepository extends BaseRepository<IAttendanceDocument> {
  /** Singleton instance */
  private static instance: AttendanceRepository | null = null;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    super(Attendance);
  }

  /**
   * Gets the singleton instance of AttendanceRepository.
   *
   * @returns The single AttendanceRepository instance
   */
  public static getInstance(): AttendanceRepository {
    if (!AttendanceRepository.instance) {
      AttendanceRepository.instance = new AttendanceRepository();
    }
    return AttendanceRepository.instance;
  }

  /**
   * Bulk upserts attendance records for a class session.
   *
   * This method handles the DONE event by saving all attendance records
   * at once. Uses upsert to handle cases where attendance was already
   * recorded (updates existing record).
   *
   * @param records - Array of attendance records to save
   * @returns Number of records processed
   *
   * Performance: Uses bulkWrite for efficient batch operations.
   * Each record becomes an upsert operation.
   */
  async bulkUpsert(records: AttendanceRecord[]): Promise<number> {
    if (records.length === 0) {
      return 0;
    }

    /**
     * Build bulk operations array.
     * Each operation will either:
     * - Insert a new record if student hasn't attended before
     * - Update existing record if re-running attendance
     *
     * Note: We use mongoose.Types.ObjectId to properly type the filter.
     */
    const bulkOps = records.map((record) => ({
      updateOne: {
        filter: {
          classId: new mongoose.Types.ObjectId(record.classId),
          studentId: new mongoose.Types.ObjectId(record.studentId),
        },
        update: {
          $set: {
            status: record.status,
          },
        },
        upsert: true,
      },
    }));

    const result = await this.model.bulkWrite(bulkOps);

    /**
     * Return count of affected documents.
     * This includes both upserted (new) and modified (existing) records.
     */
    return result.upsertedCount + result.modifiedCount;
  }

  /**
   * Finds a student's attendance record for a specific class.
   *
   * @param classId - The class's ObjectId
   * @param studentId - The student's ObjectId
   * @returns The attendance record if found, null otherwise
   *
   * Use Case: Student checking their attendance via GET /class/:id/my-attendance
   */
  async findByClassAndStudent(
    classId: string,
    studentId: string
  ): Promise<IAttendanceDocument | null> {
    if (
      !this.isValidObjectId(classId) ||
      !this.isValidObjectId(studentId)
    ) {
      return null;
    }

    return this.model
      .findOne({
        classId,
        studentId,
      })
      .exec();
  }

  /**
   * Gets a student's attendance status for a class.
   *
   * @param classId - The class's ObjectId
   * @param studentId - The student's ObjectId
   * @returns The attendance status if found, null if no record exists
   *
   * Convenience method that returns just the status string.
   */
  async getStatus(
    classId: string,
    studentId: string
  ): Promise<AttendanceStatusType | null> {
    const record = await this.findByClassAndStudent(classId, studentId);
    return record?.status ?? null;
  }

  /**
   * Deletes all attendance records for a class.
   * Useful for testing or resetting class attendance.
   *
   * @param classId - The class's ObjectId
   * @returns Number of deleted records
   *
   * Warning: This is a destructive operation. Use with caution.
   */
  async deleteByClass(classId: string): Promise<number> {
    if (!this.isValidObjectId(classId)) {
      return 0;
    }

    const result = await this.model.deleteMany({ classId }).exec();
    return result.deletedCount;
  }
}
