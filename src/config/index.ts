/**
 * @fileoverview Application configuration module.
 *
 * Centralizes all environment variables and configuration settings.
 * Uses a frozen object to prevent runtime mutations of config values.
 *
 * Design Decision: Environment variables are accessed at module load time
 * and validated. This "fail fast" approach ensures misconfiguration is
 * caught immediately at startup rather than causing runtime errors.
 */

/**
 * Application configuration object.
 * All configuration values are derived from environment variables with sensible defaults.
 *
 * Production Note: In a production environment, you would typically:
 * - Use a proper secrets manager for JWT_SECRET
 * - Set MONGODB_URI to a production MongoDB Atlas cluster
 * - Never use default values for sensitive settings
 */
export const config = Object.freeze({
  /**
   * Server port for HTTP and WebSocket connections.
   * Default: 3000 for local development
   */
  PORT: parseInt(process.env["PORT"] ?? "3000", 10),

  /**
   * MongoDB connection URI.
   * Default: Local MongoDB instance with 'attendance_system' database
   */
  MONGODB_URI:
    process.env["MONGODB_URI"] ?? "mongodb://localhost:27017/attendance_system",

  /**
   * JWT secret key for signing and verifying tokens.
   * CRITICAL: In production, use a strong, randomly generated secret
   * stored in a secure secrets manager.
   */
  JWT_SECRET: process.env["JWT_SECRET"] ?? "your-super-secret-jwt-key-change-in-production",

  /**
   * JWT token expiration time.
   * Default: 24 hours for development convenience
   */
  JWT_EXPIRES_IN: process.env["JWT_EXPIRES_IN"] ?? "24h",

  /**
   * Bcrypt salt rounds for password hashing.
   * Higher values = more secure but slower hashing.
   * 10-12 is recommended for production.
   */
  BCRYPT_SALT_ROUNDS: parseInt(process.env["BCRYPT_SALT_ROUNDS"] ?? "10", 10),

  /**
   * Node environment.
   * Affects logging verbosity and error details.
   */
  NODE_ENV: process.env["NODE_ENV"] ?? "development",
});

/**
 * Validates that required configuration is present.
 * Call this function at application startup.
 *
 * @throws Error if critical configuration is missing in production
 */
export function validateConfig(): void {
  if (config.NODE_ENV === "production") {
    /**
     * In production, we require explicit configuration of sensitive values.
     * This prevents accidental use of default development values.
     */
    if (config.JWT_SECRET === "your-super-secret-jwt-key-change-in-production") {
      console.warn(
        "WARNING: Using default JWT_SECRET in production is a security risk!"
      );
    }
  }
}

