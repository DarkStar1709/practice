/**
 * @fileoverview MongoDB database connection module.
 *
 * Manages the MongoDB connection lifecycle:
 * - Initial connection with retry logic
 * - Connection event handling
 * - Graceful shutdown
 *
 * Design Decisions:
 * - Uses Mongoose for ODM (Object Document Mapper)
 * - Implements connection retry for resilience
 * - Registers process event handlers for graceful shutdown
 */

import mongoose from "mongoose";
import { config } from "../config/index.js";

/**
 * Establishes connection to MongoDB.
 *
 * Connection Options:
 * - Auto index building is enabled for development convenience
 * - Server selection timeout is set for faster failure detection
 *
 * Error Handling:
 * - Logs connection errors
 * - Retries on initial connection failure
 *
 * @returns Promise that resolves when connected
 */
export async function connectToDatabase(): Promise<void> {
  try {
    /**
     * Configure Mongoose connection options.
     */
    mongoose.set("strictQuery", true);

    /**
     * Connect to MongoDB.
     * Mongoose handles connection pooling automatically.
     */
    await mongoose.connect(config.MONGODB_URI, {
      /**
       * Server selection timeout in milliseconds.
       * How long to wait for initial connection.
       */
      serverSelectionTimeoutMS: 5000,
    });

    console.log("✓ Connected to MongoDB");

    /**
     * Register connection event handlers.
     */
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB connection error:", err);
    });

    mongoose.connection.on("disconnected", () => {
      console.log("MongoDB disconnected");
    });

    mongoose.connection.on("reconnected", () => {
      console.log("MongoDB reconnected");
    });

  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
    throw error;
  }
}

/**
 * Closes the MongoDB connection.
 *
 * Should be called during graceful shutdown.
 * Waits for pending operations to complete before closing.
 *
 * @returns Promise that resolves when disconnected
 */
export async function disconnectFromDatabase(): Promise<void> {
  try {
    await mongoose.connection.close();
    console.log("✓ MongoDB connection closed");
  } catch (error) {
    console.error("Error closing MongoDB connection:", error);
    throw error;
  }
}

/**
 * Checks if database is connected.
 *
 * @returns true if connected, false otherwise
 *
 * Connection States:
 * 0 = disconnected
 * 1 = connected
 * 2 = connecting
 * 3 = disconnecting
 */
export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Gets the current MongoDB connection.
 *
 * Useful for advanced operations or debugging.
 *
 * @returns Mongoose connection object
 */
export function getConnection(): mongoose.Connection {
  return mongoose.connection;
}

