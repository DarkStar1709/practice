/**
 * @fileoverview Mongoose model for User documents.
 *
 * This model handles both teachers and students using a discriminator pattern
 * based on the 'role' field. Each user has authentication credentials and
 * role-based permissions.
 *
 * Design Decisions:
 * - Password is stored as bcrypt hash for security
 * - Email has a unique index to prevent duplicate accounts
 * - Virtual 'id' is not used; we rely on MongoDB's _id
 * - toJSON transform removes password from serialized output
 */

import mongoose, { Schema, Document, Model } from "mongoose";
import { UserRole, type UserRoleType } from "../types/index.js";

/**
 * Interface for User document extending Mongoose Document.
 * This provides type safety for document methods and properties.
 */
export interface IUserDocument extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password: string;
  role: UserRoleType;
}

/**
 * User Schema Definition.
 *
 * The schema enforces:
 * - Required fields: name, email, password, role
 * - Email uniqueness at database level
 * - Role enum validation
 * - Automatic timestamp tracking
 */
const UserSchema = new Schema<IUserDocument>(
  {
    /**
     * User's display name.
     * Required for identification in the UI.
     */
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },

    /**
     * User's email address.
     * Serves as the unique identifier for authentication.
     * Converted to lowercase for case-insensitive matching.
     */
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },

    /**
     * Bcrypt-hashed password.
     * Never returned in API responses due to toJSON transform.
     */
    password: {
      type: String,
      required: [true, "Password is required"],
      select: true, // We need it for authentication, but toJSON excludes it
    },

    /**
     * User role determining permissions.
     * - 'teacher': Can create classes, manage students, take attendance
     * - 'student': Can view own classes and attendance status
     */
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: [true, "Role is required"],
    },
  },
  {
    /**
     * Enable timestamps for audit trail.
     * Automatically adds createdAt and updatedAt fields.
     */
    timestamps: true,

    /**
     * Custom JSON serialization.
     * Ensures password is never exposed in API responses.
     */
    toJSON: {
      /**
       * Transform function removes sensitive data and formats output.
       * Using Record<string, unknown> to allow property manipulation.
       */
      transform(_doc, ret: Record<string, unknown>) {
        // Convert ObjectId to string for consistent API response
        ret["_id"] = String(ret["_id"]);
        // Remove password from JSON output
        delete ret["password"];
        // Remove Mongoose internals
        delete ret["__v"];
        delete ret["createdAt"];
        delete ret["updatedAt"];
        return ret;
      },
    },

    /**
     * Consistent toObject behavior with toJSON.
     */
    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        ret["_id"] = String(ret["_id"]);
        delete ret["password"];
        delete ret["__v"];
        return ret;
      },
    },
  }
);

/**
 * Pre-save middleware could be added here for password hashing,
 * but we handle it in the service layer for better separation of concerns.
 */

/**
 * Indexes for query optimization.
 * Email already has a unique index from schema definition.
 * Role index speeds up queries filtering by user type.
 */
UserSchema.index({ role: 1 });

/**
 * User Model export.
 * Type-safe model with document interface.
 */
export const User: Model<IUserDocument> = mongoose.model<IUserDocument>(
  "User",
  UserSchema
);
