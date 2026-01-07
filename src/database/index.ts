/**
 * @fileoverview Database module barrel file.
 *
 * Exports database connection functions.
 */

export {
  connectToDatabase,
  disconnectFromDatabase,
  isDatabaseConnected,
  getConnection,
} from "./connection.js";

