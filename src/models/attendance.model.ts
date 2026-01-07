/**
 * @fileoverview Mongoose model for Attendance documents.
 *
 * Attendance records are created when a teacher finalizes an attendance session.
 * Each record represents a student's attendance status for a specific class.
 *
 * Design Decisions:
 * - Records are created only when DONE event is triggered (persisted from memory)
 * - Each record links a student to a class with their status
 * - No session/date tracking as per spec (simplified model)
 * - Unique compound index prevents duplicate records per student per class
 */

import mongoose, { Schema, Document, Model, Types } from "mongoose";
import { AttendanceStatus, type AttendanceStatusType } from "../types/index.js";

/**
 * Interface for Attendance document extending Mongoose Document.
 * Provides type safety for attendance-related operations.
 */
export interface IAttendanceDocument extends Document {
  _id: Types.ObjectId;
  classId: Types.ObjectId;
  studentId: Types.ObjectId;
  status: AttendanceStatusType;
}

/**
 * Attendance Schema Definition.
 *
 * The schema enforces:
 * - Required classId referencing the Class collection
 * - Required studentId referencing the User collection
 * - Required status with enum validation
 */
const AttendanceSchema = new Schema<IAttendanceDocument>(
  {
    /**
     * Reference to the class this attendance record belongs to.
     */
    classId: {
      type: Schema.Types.ObjectId,
      ref: "Class",
      required: [true, "Class ID is required"],
      index: true,
    },

    /**
     * Reference to the student this attendance record is for.
     */
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Student ID is required"],
      index: true,
    },

    /**
     * Attendance status.
     * - 'present': Student attended the class
     * - 'absent': Student did not attend the class
     */
    status: {
      type: String,
      enum: Object.values(AttendanceStatus),
      required: [true, "Status is required"],
    },
  },
  {
    /**
     * Enable automatic timestamps for audit trail.
     */
    timestamps: true,

    /**
     * Custom JSON serialization for API responses.
     * Using Record<string, unknown> for flexibility.
     */
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret["_id"] = String(ret["_id"]);
        ret["classId"] = String(ret["classId"]);
        ret["studentId"] = String(ret["studentId"]);
        delete ret["__v"];
        delete ret["createdAt"];
        delete ret["updatedAt"];
        return ret;
      },
    },

    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        ret["_id"] = String(ret["_id"]);
        ret["classId"] = String(ret["classId"]);
        ret["studentId"] = String(ret["studentId"]);
        delete ret["__v"];
        return ret;
      },
    },
  }
);

/**
 * Compound unique index to prevent duplicate attendance records.
 * Each student can only have one attendance record per class.
 *
 * Note: In a production system with multiple sessions per class,
 * you would add a sessionId or date field to this index.
 */
AttendanceSchema.index({ classId: 1, studentId: 1 }, { unique: true });

/**
 * Attendance Model export.
 * Type-safe model with document interface.
 */
export const Attendance: Model<IAttendanceDocument> =
  mongoose.model<IAttendanceDocument>("Attendance", AttendanceSchema);
