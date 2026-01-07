/**
 * @fileoverview Controller barrel file for convenient imports.
 *
 * Exports all controller classes and their singleton getInstance() methods.
 *
 * Usage:
 *   import { AuthController, ClassController } from '../controllers/index.js';
 *   const authController = AuthController.getInstance();
 */

export { AuthController } from "./auth.controller.js";
export { ClassController } from "./class.controller.js";
export { AttendanceController } from "./attendance.controller.js";

