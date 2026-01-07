/**
 * @fileoverview WebSocket server for real-time attendance management.
 *
 * This module implements the WebSocket server that handles:
 * - Client connections with JWT authentication
 * - ATTENDANCE_MARKED events (teacher -> broadcast)
 * - TODAY_SUMMARY events (teacher -> broadcast)
 * - MY_ATTENDANCE events (student -> unicast response)
 * - DONE events (teacher -> persist and broadcast)
 *
 * Design Decisions:
 * - Uses 'ws' library for raw WebSocket implementation
 * - Single global session - no room management needed
 * - All broadcasts go to all connected clients
 * - Authentication via query parameter token
 */

import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { URL } from "url";
import { AuthService, AttendanceService } from "../services/index.js";
import type {
  IAuthenticatedWebSocket,
  IWebSocketMessage,
  IAttendanceMarkedData,
  WebSocketEventType,
} from "../types/index.js";
import { WebSocketEvent } from "../types/index.js";
import { attendanceMarkedSchema } from "../validators/index.js";

/**
 * WebSocket Server Manager class.
 *
 * Manages the WebSocket server lifecycle and handles all WebSocket events.
 * Implements the Singleton pattern to ensure only one WebSocket server exists.
 *
 * Architecture:
 * - Server is attached to the HTTP server on the /ws path
 * - Each connection is authenticated via JWT in query params
 * - User info is attached to the WebSocket instance
 * - Event handlers route messages to appropriate functions
 */
export class WebSocketServerManager {
  /** Singleton instance */
  private static instance: WebSocketServerManager | null = null;

  /** WebSocket server instance */
  private wss: WebSocketServer | null = null;

  /** Set of all connected clients */
  private clients: Set<IAuthenticatedWebSocket> = new Set();

  /** Services for business logic */
  private readonly authService: AuthService;
  private readonly attendanceService: AttendanceService;

  /**
   * Private constructor for singleton pattern.
   */
  private constructor() {
    this.authService = AuthService.getInstance();
    this.attendanceService = AttendanceService.getInstance();
  }

  /**
   * Gets the singleton instance of WebSocketServerManager.
   */
  public static getInstance(): WebSocketServerManager {
    if (!WebSocketServerManager.instance) {
      WebSocketServerManager.instance = new WebSocketServerManager();
    }
    return WebSocketServerManager.instance;
  }

  /**
   * Attaches WebSocket server to an HTTP server.
   *
   * @param server - HTTP server instance
   *
   * Configuration:
   * - Path: /ws
   * - No per-message deflate (simpler for small messages)
   */
  public attach(server: Server): void {
    this.wss = new WebSocketServer({
      server,
      path: "/ws",
    });

    this.wss.on("connection", (ws, req) => {
      this.handleConnection(ws as IAuthenticatedWebSocket, req.url ?? "");
    });

    console.log("WebSocket server attached to /ws");
  }

  /**
   * Handles new WebSocket connections.
   *
   * Authentication Flow:
   * 1. Extract token from query string
   * 2. Verify JWT token
   * 3. Attach user info to socket
   * 4. Add to clients set
   * 5. Set up message and close handlers
   *
   * On auth failure, sends ERROR message and closes connection.
   *
   * @param ws - The WebSocket connection
   * @param url - The connection URL with query params
   */
  private handleConnection(ws: IAuthenticatedWebSocket, url: string): void {
    /**
     * Extract token from query string.
     * URL format: /ws?token=JWT_TOKEN
     */
    let token: string | null = null;

    try {
      const parsedUrl = new URL(url, "http://localhost");
      token = parsedUrl.searchParams.get("token");
    } catch {
      // URL parsing failed
    }

    /**
     * Validate token presence.
     */
    if (!token) {
      this.sendError(ws, "Unauthorized or invalid token");
      ws.close();
      return;
    }

    /**
     * Verify JWT token.
     */
    const decoded = this.authService.verifyToken(token);
    if (!decoded) {
      this.sendError(ws, "Unauthorized or invalid token");
      ws.close();
      return;
    }

    /**
     * Attach user info to socket.
     */
    ws.user = {
      userId: decoded.userId,
      role: decoded.role,
    };

    /**
     * Add to connected clients.
     */
    this.clients.add(ws);

    /**
     * Set up message handler.
     */
    ws.on("message", (data) => {
      this.handleMessage(ws, data.toString());
    });

    /**
     * Set up close handler.
     */
    ws.on("close", () => {
      this.clients.delete(ws);
    });

    /**
     * Set up error handler.
     */
    ws.on("error", (error) => {
      console.error("WebSocket error:", error);
      this.clients.delete(ws);
    });
  }

  /**
   * Handles incoming WebSocket messages.
   *
   * Message Processing:
   * 1. Parse JSON message
   * 2. Extract event type
   * 3. Route to appropriate handler
   *
   * @param ws - The sender's WebSocket
   * @param data - Raw message string
   */
  private handleMessage(ws: IAuthenticatedWebSocket, data: string): void {
    /**
     * Parse JSON message.
     */
    let message: IWebSocketMessage;
    try {
      message = JSON.parse(data);
    } catch {
      this.sendError(ws, "Invalid message format");
      return;
    }

    /**
     * Validate message structure.
     */
    if (!message.event || typeof message.event !== "string") {
      this.sendError(ws, "Invalid message format");
      return;
    }

    /**
     * Route to appropriate handler based on event type.
     */
    switch (message.event as WebSocketEventType) {
      case WebSocketEvent.ATTENDANCE_MARKED:
        this.handleAttendanceMarked(ws, message.data as IAttendanceMarkedData);
        break;

      case WebSocketEvent.TODAY_SUMMARY:
        this.handleTodaySummary(ws);
        break;

      case WebSocketEvent.MY_ATTENDANCE:
        this.handleMyAttendance(ws);
        break;

      case WebSocketEvent.DONE:
        this.handleDone(ws);
        break;

      default:
        this.sendError(ws, "Unknown event");
    }
  }

  /**
   * Handles ATTENDANCE_MARKED event.
   *
   * Flow:
   * 1. Verify teacher role
   * 2. Verify active session exists
   * 3. Update in-memory attendance
   * 4. Broadcast to all clients
   *
   * @param ws - Sender's WebSocket
   * @param data - Event data { studentId, status }
   */
  private handleAttendanceMarked(
    ws: IAuthenticatedWebSocket,
    data: IAttendanceMarkedData
  ): void {
    /**
     * Verify teacher role.
     */
    if (!ws.user || ws.user.role !== "teacher") {
      this.sendError(ws, "Forbidden, teacher event only");
      return;
    }

    /**
     * Verify active session.
     */
    if (!this.attendanceService.hasActiveSession()) {
      this.sendError(ws, "No active attendance session");
      return;
    }

    /**
     * Validate event data.
     */
    const validation = attendanceMarkedSchema.safeParse(data);
    if (!validation.success) {
      this.sendError(ws, "Invalid attendance data");
      return;
    }

    const { studentId, status } = validation.data;

    /**
     * Update in-memory attendance.
     */
    this.attendanceService.markAttendance(studentId, status);

    /**
     * Broadcast to all connected clients.
     */
    this.broadcast({
      event: WebSocketEvent.ATTENDANCE_MARKED,
      data: { studentId, status },
    });
  }

  /**
   * Handles TODAY_SUMMARY event.
   *
   * Flow:
   * 1. Verify teacher role
   * 2. Verify active session
   * 3. Calculate summary
   * 4. Broadcast to all clients
   *
   * @param ws - Sender's WebSocket
   */
  private handleTodaySummary(ws: IAuthenticatedWebSocket): void {
    /**
     * Verify teacher role.
     */
    if (!ws.user || ws.user.role !== "teacher") {
      this.sendError(ws, "Forbidden, teacher event only");
      return;
    }

    /**
     * Verify active session.
     */
    if (!this.attendanceService.hasActiveSession()) {
      this.sendError(ws, "No active attendance session");
      return;
    }

    /**
     * Get summary from service.
     */
    const summary = this.attendanceService.getTodaySummary();
    if (!summary) {
      this.sendError(ws, "Failed to get summary");
      return;
    }

    /**
     * Broadcast summary to all clients.
     */
    this.broadcast({
      event: WebSocketEvent.TODAY_SUMMARY,
      data: summary,
    });
  }

  /**
   * Handles MY_ATTENDANCE event.
   *
   * Flow:
   * 1. Verify student role
   * 2. Verify active session
   * 3. Get student's attendance status
   * 4. Send unicast response (only to requesting student)
   *
   * @param ws - Sender's WebSocket
   */
  private handleMyAttendance(ws: IAuthenticatedWebSocket): void {
    /**
     * Verify student role.
     */
    if (!ws.user || ws.user.role !== "student") {
      this.sendError(ws, "Forbidden, student event only");
      return;
    }

    /**
     * Verify active session.
     */
    if (!this.attendanceService.hasActiveSession()) {
      this.sendError(ws, "No active attendance session");
      return;
    }

    /**
     * Get student's attendance status.
     */
    const status = this.attendanceService.getStudentAttendance(ws.user.userId);

    /**
     * Send unicast response to requesting student only.
     */
    this.send(ws, {
      event: WebSocketEvent.MY_ATTENDANCE,
      data: { status: status ?? "not yet updated" },
    });
  }

  /**
   * Handles DONE event.
   *
   * Flow:
   * 1. Verify teacher role
   * 2. Verify active session
   * 3. Finalize session (mark absent, persist, get summary)
   * 4. Broadcast DONE with summary to all clients
   *
   * @param ws - Sender's WebSocket
   */
  private async handleDone(ws: IAuthenticatedWebSocket): Promise<void> {
    /**
     * Verify teacher role.
     */
    if (!ws.user || ws.user.role !== "teacher") {
      this.sendError(ws, "Forbidden, teacher event only");
      return;
    }

    /**
     * Verify active session.
     */
    if (!this.attendanceService.hasActiveSession()) {
      this.sendError(ws, "No active attendance session");
      return;
    }

    /**
     * Finalize session - this persists to DB and clears session.
     */
    const result = await this.attendanceService.finalizeSession();
    if (!result) {
      this.sendError(ws, "Failed to finalize session");
      return;
    }

    /**
     * Broadcast DONE with final summary.
     */
    this.broadcast({
      event: WebSocketEvent.DONE,
      data: result,
    });
  }

  /**
   * Sends a message to a specific client.
   *
   * @param ws - Target WebSocket
   * @param message - Message to send
   */
  private send(ws: WebSocket, message: IWebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * Sends an error message to a specific client.
   *
   * @param ws - Target WebSocket
   * @param message - Error message
   */
  private sendError(ws: WebSocket, message: string): void {
    this.send(ws, {
      event: WebSocketEvent.ERROR,
      data: { message },
    });
  }

  /**
   * Broadcasts a message to all connected clients.
   *
   * @param message - Message to broadcast
   */
  private broadcast(message: IWebSocketMessage): void {
    const data = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    }
  }

  /**
   * Closes the WebSocket server.
   */
  public close(): void {
    if (this.wss) {
      this.wss.close();
    }
  }

  /**
   * Gets the number of connected clients.
   */
  public getClientCount(): number {
    return this.clients.size;
  }
}

