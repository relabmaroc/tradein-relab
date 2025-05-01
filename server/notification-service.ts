import { storage } from './storage';
import { InsertNotification, Notification } from '@shared/schema';
import { WebSocketServer } from 'ws';
import { Server } from 'http';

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
      // Extract user ID from query params
      const userId = this.extractUserIdFromRequest(req);
      if (!userId) {
        ws.close(1008, 'Missing or invalid user ID');
        return;
      }
      
      // Add connection to user's connections
      if (!this.userConnections.has(userId)) {
        this.userConnections.set(userId, new Set());
      }
      this.userConnections.get(userId)?.add(ws);
      
      // Remove connection when closed
      ws.addEventListener('close', () => {
        const connections = this.userConnections.get(userId);
        if (connections) {
          connections.delete(ws);
          if (connections.size === 0) {
            this.userConnections.delete(userId);
          }
        }
      });
      
      // Send unread notifications on connection
      this.sendUnreadNotifications(userId);
    });
  }
  
  /**
   * Create a notification and broadcast to the user if connected
   */
  async createNotification(notification: InsertNotification): Promise<Notification> {
    // Save notification to database
    const newNotification = await storage.createNotification(notification);
    
    // Send to user's active connections if they exist
    const userConnections = this.userConnections.get(notification.userId);
    if (userConnections && userConnections.size > 0) {
      const message = JSON.stringify({
        type: 'notification',
        data: newNotification
      });
      
      userConnections.forEach(connection => {
        if (this.isSocketOpen(connection)) {
          connection.send(message);
        }
      });
    }
    
    return newNotification;
  }
  
  /**
   * Send unread notifications to a user
   */
  private async sendUnreadNotifications(userId: number) {
    const unreadNotifications = await storage.getUnreadNotificationsByUserId(userId);
    if (unreadNotifications.length === 0) return;
    
    const userConnections = this.userConnections.get(userId);
    if (!userConnections || userConnections.size === 0) return;
    
    const message = JSON.stringify({
      type: 'unread_notifications',
      data: unreadNotifications
    });
    
    userConnections.forEach(connection => {
      if (this.isSocketOpen(connection)) {
        connection.send(message);
      }
    });
  }
  
  /**
   * Create notifications for trade-in status updates
   */
  async notifyTradeInStatusChange(tradeInId: number, userId: number, newStatus: string): Promise<void> {
    let message = '';
    
    switch (newStatus) {
      case 'approved':
        message = 'Your trade-in has been approved! Check your dashboard for details.';
        break;
      case 'rejected':
        message = 'Your trade-in has been rejected. Please check your dashboard for more information.';
        break;
      case 'completed':
        message = 'Your trade-in process has been completed!';
        break;
      default:
        message = `Your trade-in status has been updated to: ${newStatus}`;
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
    return storage.markNotificationAsRead(notificationId);
  }
  
  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: number): Promise<number> {
    return storage.markAllNotificationsAsRead(userId);
  }
  
  /**
   * Helper to extract user ID from request
   */
  private extractUserIdFromRequest(req: any): number | null {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const userId = url.searchParams.get('userId');
      return userId ? parseInt(userId, 10) : null;
    } catch (error) {
      return null;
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