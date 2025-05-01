import { 
  users, type User, type InsertUser,
  tradeIns, type TradeIn, type InsertTradeIn,
  notifications, type Notification, type InsertNotification,
  supportTickets, type SupportTicket, type InsertSupportTicket
} from "@shared/schema";

export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getUsers(): Promise<User[]>;
  
  // TradeIn operations
  getTradeIn(id: number): Promise<TradeIn | undefined>;
  getTradeInsByUserId(userId: number): Promise<TradeIn[]>;
  createTradeIn(tradeIn: InsertTradeIn): Promise<TradeIn>;
  updateTradeIn(id: number, data: Partial<TradeIn>): Promise<TradeIn | undefined>;
  getAllTradeIns(): Promise<TradeIn[]>;
  processRealTimeDiagnostic(tradeInId: number): Promise<TradeIn | undefined>;
  
  // Notification operations
  getNotificationsByUserId(userId: number): Promise<Notification[]>;
  getUnreadNotificationsByUserId(userId: number): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: number): Promise<Notification | undefined>;
  markAllNotificationsAsRead(userId: number): Promise<number>;
  
  // Support Ticket operations
  getSupportTicket(id: number): Promise<SupportTicket | undefined>;
  getSupportTicketsByUserId(userId: number): Promise<SupportTicket[]>;
  createSupportTicket(ticket: InsertSupportTicket): Promise<SupportTicket>;
  updateSupportTicket(id: number, data: Partial<SupportTicket>): Promise<SupportTicket | undefined>;
  getAllSupportTickets(): Promise<SupportTicket[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private tradeIns: Map<number, TradeIn>;
  private notifications: Map<number, Notification>;
  private supportTickets: Map<number, SupportTicket>;
  
  private userId: number;
  private tradeInId: number;
  private notificationId: number;
  private supportTicketId: number;

  constructor() {
    this.users = new Map();
    this.tradeIns = new Map();
    this.notifications = new Map();
    this.supportTickets = new Map();
    
    this.userId = 1;
    this.tradeInId = 1;
    this.notificationId = 1;
    this.supportTicketId = 1;
    
    // Create a default admin user
    this.createUser({
      username: "admin",
      password: "admin123",
      email: "admin@tradein.com",
      role: "admin"
    });
  }

  // User operations
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }
  
  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userId++;
    const createdAt = new Date();
    const user: User = { ...insertUser, id, createdAt };
    this.users.set(id, user);
    return user;
  }
  
  async getUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  // TradeIn operations
  async getTradeIn(id: number): Promise<TradeIn | undefined> {
    return this.tradeIns.get(id);
  }
  
  async getTradeInsByUserId(userId: number): Promise<TradeIn[]> {
    return Array.from(this.tradeIns.values()).filter(
      (tradeIn) => tradeIn.userId === userId
    );
  }
  
  async createTradeIn(insertTradeIn: InsertTradeIn): Promise<TradeIn> {
    const id = this.tradeInId++;
    const createdAt = new Date();
    const updatedAt = createdAt;
    const tradeIn: TradeIn = { ...insertTradeIn, id, createdAt, updatedAt };
    this.tradeIns.set(id, tradeIn);
    return tradeIn;
  }
  
  async updateTradeIn(id: number, data: Partial<TradeIn>): Promise<TradeIn | undefined> {
    const tradeIn = this.tradeIns.get(id);
    if (!tradeIn) return undefined;
    
    const updatedTradeIn: TradeIn = {
      ...tradeIn,
      ...data,
      updatedAt: new Date()
    };
    
    this.tradeIns.set(id, updatedTradeIn);
    return updatedTradeIn;
  }
  
  async getAllTradeIns(): Promise<TradeIn[]> {
    return Array.from(this.tradeIns.values());
  }
  
  async processRealTimeDiagnostic(tradeInId: number): Promise<TradeIn | undefined> {
    const tradeIn = this.tradeIns.get(tradeInId);
    if (!tradeIn) return undefined;
    
    // This would typically involve analyzing photos and other data
    // But for this implementation, we'll simulate it
    
    // Calculate an evaluation value based on simple logic
    let evaluationValue = Math.floor(Math.random() * 300) + 100; // Random value between 100-400
    
    // Get OCR results from tradeIn if available, or create default
    const ocrResults = tradeIn.ocrResults || {};
    const conditionScore = ocrResults.conditionScore || (Math.floor(Math.random() * 3) + 7); // 7-10 score
    
    if (typeof conditionScore === 'number') {
      // Adjust evaluation value based on condition score
      evaluationValue = Math.round(evaluationValue * (conditionScore / 10));
    }
    
    // Update OCR results with condition details if not present
    const enhancedOcrResults = {
      ...ocrResults,
      conditionScore: conditionScore,
      description: ocrResults.description || "Device appears to be in good condition based on automated analysis.",
      components: ocrResults.components || {
        screen: { status: "good", details: "No visible damage" },
        battery: { status: "good", details: "Battery health appears normal" },
        camera: { status: "good", details: "Camera functions properly" },
        body: { status: "good", details: "Minor wear typical for device age" }
      }
    };
    
    // Set status to approved since this is automatic
    const updatedTradeIn = await this.updateTradeIn(tradeInId, {
      status: "approved",
      evaluationValue,
      ocrResults: enhancedOcrResults,
      processingMode: "real_time_diagnostic",
      updatedAt: new Date()
    });
    
    return updatedTradeIn;
  }

  // Notification operations
  async getNotificationsByUserId(userId: number): Promise<Notification[]> {
    return Array.from(this.notifications.values()).filter(
      (notification) => notification.userId === userId
    );
  }
  
  async getUnreadNotificationsByUserId(userId: number): Promise<Notification[]> {
    return Array.from(this.notifications.values()).filter(
      (notification) => notification.userId === userId && !notification.read
    );
  }
  
  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const id = this.notificationId++;
    const createdAt = new Date();
    const notification: Notification = { ...insertNotification, id, createdAt, read: false };
    this.notifications.set(id, notification);
    return notification;
  }
  
  async markNotificationAsRead(id: number): Promise<Notification | undefined> {
    const notification = this.notifications.get(id);
    if (!notification) return undefined;
    
    const updatedNotification: Notification = {
      ...notification,
      read: true
    };
    
    this.notifications.set(id, updatedNotification);
    return updatedNotification;
  }
  
  async markAllNotificationsAsRead(userId: number): Promise<number> {
    let count = 0;
    for (const notification of this.notifications.values()) {
      if (notification.userId === userId && !notification.read) {
        notification.read = true;
        count++;
      }
    }
    return count;
  }

  // Support Ticket operations
  async getSupportTicket(id: number): Promise<SupportTicket | undefined> {
    return this.supportTickets.get(id);
  }
  
  async getSupportTicketsByUserId(userId: number): Promise<SupportTicket[]> {
    return Array.from(this.supportTickets.values()).filter(
      (ticket) => ticket.userId === userId
    );
  }
  
  async createSupportTicket(insertTicket: InsertSupportTicket): Promise<SupportTicket> {
    const id = this.supportTicketId++;
    const createdAt = new Date();
    const updatedAt = createdAt;
    const ticket: SupportTicket = {
      ...insertTicket,
      id,
      createdAt,
      updatedAt,
      status: "open"
    };
    this.supportTickets.set(id, ticket);
    return ticket;
  }
  
  async updateSupportTicket(id: number, data: Partial<SupportTicket>): Promise<SupportTicket | undefined> {
    const ticket = this.supportTickets.get(id);
    if (!ticket) return undefined;
    
    const updatedTicket: SupportTicket = {
      ...ticket,
      ...data,
      updatedAt: new Date()
    };
    
    this.supportTickets.set(id, updatedTicket);
    return updatedTicket;
  }
  
  async getAllSupportTickets(): Promise<SupportTicket[]> {
    return Array.from(this.supportTickets.values());
  }
}

export const storage = new MemStorage();
