/**
 * @fileoverview Application entry point.
 *
 * This is the main entry point for the Live Attendance System.
 * It orchestrates:
 * - Database connection
 * - Express app creation
 * - HTTP server startup
 * - WebSocket server attachment
 * - Graceful shutdown handling
 *
 * Startup Sequence:
 * 1. Validate configuration
 * 2. Connect to MongoDB
 * 3. Create Express application
 * 4. Create HTTP server
 * 5. Attach WebSocket server
 * 6. Start listening on configured port
 *
 * Shutdown Sequence:
 * 1. Stop accepting new connections
 * 2. Close WebSocket server
 * 3. Close HTTP server
 * 4. Disconnect from database
 * 5. Exit process
 */

import { createServer, type Server } from "http";
import { createApp } from "./app.js";
import { config, validateConfig } from "./config/index.js";
import { connectToDatabase, disconnectFromDatabase } from "./database/index.js";
import { WebSocketServerManager } from "./websocket/index.js";

/**
 * Main application class.
 *
 * Encapsulates all server lifecycle management.
 * Provides clean interface for starting and stopping the server.
 */
class Application {
  /** HTTP server instance */
  private server: Server | null = null;

  /** WebSocket server manager */
  private wsManager: WebSocketServerManager | null = null;

  /**
   * Starts the application.
   *
   * Performs all initialization steps and starts listening for connections.
   * Throws error if any step fails.
   */
  async start(): Promise<void> {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("  Live Attendance System - Starting...");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    /**
     * Step 1: Validate configuration.
     * Ensures all required config values are present.
     */
    validateConfig();
    console.log("✓ Configuration validated");

    /**
     * Step 2: Connect to MongoDB.
     * Establishes database connection with retry logic.
     */
    await connectToDatabase();

    /**
     * Step 3: Create Express application.
     * Configures middleware and routes.
     */
    const app = createApp();
    console.log("✓ Express app created");

    /**
     * Step 4: Create HTTP server.
     * Wraps Express app in HTTP server for WebSocket support.
     */
    this.server = createServer(app);

    /**
     * Step 5: Attach WebSocket server.
     * Sets up /ws endpoint for real-time communication.
     */
    this.wsManager = WebSocketServerManager.getInstance();
    this.wsManager.attach(this.server);

    /**
     * Step 6: Start listening.
     * Server begins accepting connections.
     */
    await this.listen();

    /**
     * Step 7: Register shutdown handlers.
     * Ensures graceful shutdown on process termination.
     */
    this.registerShutdownHandlers();

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`  Server running at http://localhost:${config.PORT}`);
    console.log(`  WebSocket at ws://localhost:${config.PORT}/ws`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  }

  /**
   * Starts the HTTP server listening on the configured port.
   *
   * @returns Promise that resolves when server is listening
   */
  private listen(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.server) {
        reject(new Error("Server not initialized"));
        return;
      }

      this.server.listen(config.PORT, () => {
        resolve();
      });

      this.server.on("error", (error) => {
        reject(error);
      });
    });
  }

  /**
   * Registers process event handlers for graceful shutdown.
   *
   * Handles:
   * - SIGINT (Ctrl+C)
   * - SIGTERM (kill command)
   * - Uncaught exceptions
   * - Unhandled promise rejections
   */
  private registerShutdownHandlers(): void {
    /**
     * SIGINT - Usually from Ctrl+C in terminal.
     */
    process.on("SIGINT", () => {
      console.log("\nReceived SIGINT. Shutting down gracefully...");
      this.stop().then(() => process.exit(0));
    });

    /**
     * SIGTERM - Usually from process manager or container orchestrator.
     */
    process.on("SIGTERM", () => {
      console.log("\nReceived SIGTERM. Shutting down gracefully...");
      this.stop().then(() => process.exit(0));
    });

    /**
     * Uncaught Exception - Programming error.
     * Log and exit to prevent undefined behavior.
     */
    process.on("uncaughtException", (error) => {
      console.error("Uncaught Exception:", error);
      this.stop().then(() => process.exit(1));
    });

    /**
     * Unhandled Rejection - Promise rejection without catch.
     * Log and exit to prevent silent failures.
     */
    process.on("unhandledRejection", (reason) => {
      console.error("Unhandled Rejection:", reason);
      this.stop().then(() => process.exit(1));
    });
  }

  /**
   * Stops the application gracefully.
   *
   * Closes all connections in order:
   * 1. WebSocket server
   * 2. HTTP server
   * 3. Database connection
   */
  async stop(): Promise<void> {
    console.log("Stopping server...");

    /**
     * Close WebSocket server first.
     * This disconnects all WebSocket clients.
     */
    if (this.wsManager) {
      this.wsManager.close();
      console.log("✓ WebSocket server closed");
    }

    /**
     * Close HTTP server.
     * Stops accepting new connections.
     */
    if (this.server) {
      await new Promise<void>((resolve) => {
        this.server?.close(() => {
          console.log("✓ HTTP server closed");
          resolve();
        });
      });
    }

    /**
     * Disconnect from database.
     * Waits for pending operations to complete.
     */
    await disconnectFromDatabase();

    console.log("Server stopped successfully");
  }
}

/**
 * Bootstrap function.
 *
 * Creates and starts the application.
 * Handles startup errors by logging and exiting.
 */
async function bootstrap(): Promise<void> {
  const app = new Application();

  try {
    await app.start();
  } catch (error) {
    console.error("Failed to start application:", error);
    process.exit(1);
  }
}

/**
 * Start the application.
 */
bootstrap();

