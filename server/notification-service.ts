import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import { storage } from './storage';
import { Notification, InsertNotification } from '@shared/schema';

/**
 * NotificationService
 * Handles creating notifications and sending them to connected clients via WebSockets
 */
class NotificationService {
  private wss: WebSocketServer | null = null;
  private userConnections: Map<number, Set<WebSocket>> = new Map();

  /**
   * Initialize the WebSocket server
   */
  initialize(server: Server, path: string = '/ws/notifications') {
    this.wss = new WebSocketServer({ server, path });

    this.wss.on('connection', (ws: WebSocket, req) => {
      console.log('WebSocket client connected');
      
      // Extract userId from query params
      const userId = this.extractUserIdFromRequest(req);
      
      if (userId) {
        // Add connection to the user's connection pool
        if (!this.userConnections.has(userId)) {
          this.userConnections.set(userId, new Set());
        }
        this.userConnections.get(userId)?.add(ws);
        
        // Send unread notifications to the user
        this.sendUnreadNotifications(userId);

        // Respond to application-level pings to keep the connection alive through proxies
        ws.on('message', (raw) => {
          try {
            const data = JSON.parse(raw.toString());
            if (data.type === 'ping') {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'pong' }));
              }
            }
          } catch {
            // ignore non-JSON messages
          }
        });
        
        // Handle disconnection
        ws.on('close', () => {
          console.log('WebSocket client disconnected');
          const userConnections = this.userConnections.get(userId);
          if (userConnections) {
            userConnections.delete(ws);
            if (userConnections.size === 0) {
              this.userConnections.delete(userId);
            }
          }
        });
      }
    });
    
    return this;
  }

  /**
   * Create a notification and broadcast to the user if connected
   */
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const newNotification = await storage.createNotification(notification);
    
    // Send notification to connected clients for this user
    const userConnections = this.userConnections.get(notification.userId);
    if (userConnections) {
      const message = JSON.stringify({
        type: 'notification',
        notification: newNotification
      });
      
      userConnections.forEach(ws => {
        if (this.isSocketOpen(ws)) {
          ws.send(message);
        }
      });
    }
    
    return newNotification;
  }

  /**
   * Send unread notifications to a user
   */
  private async sendUnreadNotifications(userId: number) {
    const notifications = await storage.getUnreadNotificationsByUserId(userId);
    const userConnections = this.userConnections.get(userId);
    
    if (userConnections && notifications.length > 0) {
      const message = JSON.stringify({
        type: 'unread_notifications',
        notifications
      });
      
      userConnections.forEach(ws => {
        if (this.isSocketOpen(ws)) {
          ws.send(message);
        }
      });
    }
  }

  /**
   * Create notifications for trade-in status updates
   */
  async notifyTradeInStatusChange(tradeInId: number, userId: number, newStatus: string): Promise<void> {
    let message = "";
    
    switch (newStatus) {
      case "approved":
        message = "Your trade-in has been approved. Check your dashboard for details.";
        break;
      case "rejected":
        message = "Your trade-in has been rejected. Check your dashboard for details.";
        break;
      case "pending":
        message = "Your trade-in is now pending review. We'll notify you when it's evaluated.";
        break;
      default:
        message = `Your trade-in status has been updated to ${newStatus}.`;
    }
    
    await this.createNotification({
      userId,
      tradeInId,
      message
    });
  }

  /**
   * Mark a notification as read
   */
  async markAsRead(notificationId: number, userId: number): Promise<Notification | undefined> {
    const notification = await storage.markNotificationAsRead(notificationId);
    
    // Notify clients that notification was read
    const userConnections = this.userConnections.get(userId);
    if (userConnections && notification) {
      const message = JSON.stringify({
        type: 'notification_read',
        notificationId
      });
      
      userConnections.forEach(ws => {
        if (this.isSocketOpen(ws)) {
          ws.send(message);
        }
      });
    }
    
    return notification;
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: number): Promise<number> {
    const count = await storage.markAllNotificationsAsRead(userId);
    
    // Notify clients that all notifications were read
    const userConnections = this.userConnections.get(userId);
    if (userConnections) {
      const message = JSON.stringify({
        type: 'all_notifications_read'
      });
      
      userConnections.forEach(ws => {
        if (this.isSocketOpen(ws)) {
          ws.send(message);
        }
      });
    }
    
    return count;
  }

  /**
   * Helper to extract user ID from request
   */
  private extractUserIdFromRequest(req: any): number | null {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const userId = url.searchParams.get('userId');
      return userId ? parseInt(userId) : null;
    } catch (error) {
      console.error('Error extracting userId from request:', error);
      return null;
    }
  }

  /**
   * Broadcast a custom event to a specific user (for real-time data updates)
   */
  broadcastToUser(userId: number, event: { type: string; [key: string]: any }): void {
    const userConnections = this.userConnections.get(userId);
    if (userConnections) {
      const message = JSON.stringify(event);
      userConnections.forEach(ws => {
        if (this.isSocketOpen(ws)) {
          ws.send(message);
        }
      });
    }
  }

  /**
   * Check if WebSocket connection is open
   */
  private isSocketOpen(ws: WebSocket): boolean {
    return ws.readyState === WebSocket.OPEN;
  }
}

export const notificationService = new NotificationService();