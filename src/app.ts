/**
 * @fileoverview Express application factory and configuration.
 *
 * This module creates and configures the Express application with:
 * - JSON body parsing
 * - CORS (if needed)
 * - Route mounting
 * - Error handling middleware
 *
 * Design Decision: Separating app creation from server startup allows
 * for easier testing (app can be tested without starting the server).
 */

import express, { type Express, type Request, type Response } from "express";
import { mountRoutes } from "./routes/index.js";
import { errorHandler, notFoundHandler } from "./middleware/index.js";

/**
 * Creates and configures the Express application.
 *
 * Middleware Order:
 * 1. Body parsing (JSON)
 * 2. Request logging (development)
 * 3. Routes
 * 4. 404 handler
 * 5. Global error handler
 *
 * @returns Configured Express application
 */
export function createApp(): Express {
  const app = express();

  /**
   * Body Parsing Middleware
   *
   * Parses incoming JSON request bodies.
   * Sets req.body to the parsed JSON object.
   */
  app.use(express.json());

  /**
   * Request Logging (Development)
   *
   * Simple logging middleware for debugging.
   * Logs method, path, and response time.
   */
  if (process.env["NODE_ENV"] === "development") {
    app.use((req: Request, _res: Response, next: () => void) => {
      console.log(`${req.method} ${req.path}`);
      next();
    });
  }

  /**
   * Health Check Endpoint
   *
   * Simple endpoint to verify server is running.
   * Useful for load balancers and monitoring.
   */
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  /**
   * Mount All Routes
   *
   * Routes are organized by domain:
   * - /auth/* - Authentication
   * - /class/* - Class management
   * - /students - Student listing
   * - /attendance/* - Attendance management
   */
  mountRoutes(app);

  /**
   * 404 Not Found Handler
   *
   * Catches requests to non-existent endpoints.
   * Must be placed AFTER all routes.
   */
  app.use(notFoundHandler);

  /**
   * Global Error Handler
   *
   * Catches all unhandled errors.
   * Must be placed LAST in middleware chain.
   */
  app.use(errorHandler);

  return app;
}

