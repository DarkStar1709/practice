/**
 * @fileoverview Mongoose model for Class documents.
 *
 * A Class represents a course or subject taught by a teacher.
 * Each class has one teacher (owner) and can have multiple enrolled students.
 *
 * Design Decisions:
 * - teacherId references the User collection for relational integrity
 * - studentIds is an array of references for many-to-many relationship
 * - Population is supported for fetching full student details when needed
 */

import mongoose, { Schema, Document, Model, Types } from "mongoose";

/**
 * Interface for Class document extending Mongoose Document.
 * Provides type safety for class-related operations.
 */
export interface IClassDocument extends Document {
  _id: Types.ObjectId;
  className: string;
  teacherId: Types.ObjectId;
  studentIds: Types.ObjectId[];
}

/**
 * Class Schema Definition.
 *
 * The schema enforces:
 * - Required className for identification
 * - Required teacherId referencing the User collection
 * - Optional studentIds array with default empty array
 */
const ClassSchema = new Schema<IClassDocument>(
  {
    /**
     * Name of the class/course.
     * Example: "Mathematics 101", "Computer Science Basics"
     */
    className: {
      type: String,
      required: [true, "Class name is required"],
      trim: true,
    },

    /**
     * Reference to the teacher who owns this class.
     * Only this teacher can:
     * - Add students to the class
     * - Start attendance sessions
     * - Mark attendance
     */
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Teacher ID is required"],
      index: true, // Index for fast teacher class lookups
    },

    /**
     * Array of student references enrolled in this class.
     * Students in this list can:
     * - View class details
     * - Check their attendance status
     * - Receive real-time attendance updates
     */
    studentIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    /**
     * Enable automatic timestamps.
     */
    timestamps: true,

    /**
     * Custom JSON serialization for API responses.
     * Using Record<string, unknown> for flexibility.
     */
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        // Convert all ObjectIds to strings for consistent API response
        ret["_id"] = String(ret["_id"]);
        ret["teacherId"] = String(ret["teacherId"]);
        const studentIds = ret["studentIds"] as Types.ObjectId[];
        ret["studentIds"] = studentIds.map((id) => String(id));
        // Remove Mongoose internals
        delete ret["__v"];
        delete ret["createdAt"];
        delete ret["updatedAt"];
        return ret;
      },
    },

    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        ret["_id"] = String(ret["_id"]);
        ret["teacherId"] = String(ret["teacherId"]);
        const studentIds = ret["studentIds"] as Types.ObjectId[];
        ret["studentIds"] = studentIds.map((id) => String(id));
        delete ret["__v"];
        return ret;
      },
    },
  }
);

/**
 * Compound index for efficient student enrollment queries.
 * Useful for checking if a student is enrolled in a specific class.
 */
ClassSchema.index({ studentIds: 1 });

/**
 * Class Model export.
 * Type-safe model with document interface.
 */
export const Class: Model<IClassDocument> = mongoose.model<IClassDocument>(
  "Class",
  ClassSchema
);
