/**
 * @fileoverview Model barrel file for convenient imports.
 *
 * This module re-exports all Mongoose models from a single entry point,
 * making imports cleaner throughout the application.
 *
 * Usage:
 *   import { User, Class, Attendance } from '../models/index.js';
 *
 * Instead of:
 *   import { User } from '../models/user.model.js';
 *   import { Class } from '../models/class.model.js';
 *   import { Attendance } from '../models/attendance.model.js';
 */

export { User, type IUserDocument } from "./user.model.js";
export { Class, type IClassDocument } from "./class.model.js";
export { Attendance, type IAttendanceDocument } from "./attendance.model.js";

