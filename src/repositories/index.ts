/**
 * @fileoverview Repository barrel file for convenient imports.
 *
 * Exports all repository classes and their singleton getInstance() methods.
 * This enables clean dependency injection throughout the application.
 *
 * Usage:
 *   import { UserRepository, ClassRepository } from '../repositories/index.js';
 *   const userRepo = UserRepository.getInstance();
 */

export { BaseRepository } from "./base.repository.js";
export { UserRepository } from "./user.repository.js";
export { ClassRepository } from "./class.repository.js";
export { AttendanceRepository, type AttendanceRecord } from "./attendance.repository.js";

