/**
 * @fileoverview Service barrel file for convenient imports.
 *
 * Exports all service classes and their singleton getInstance() methods.
 * Services contain business logic and orchestrate repository operations.
 *
 * Usage:
 *   import { AuthService, ClassService } from '../services/index.js';
 *   const authService = AuthService.getInstance();
 */

export { AuthService, type ServiceResult } from "./auth.service.js";
export { ClassService } from "./class.service.js";
export { AttendanceService } from "./attendance.service.js";

