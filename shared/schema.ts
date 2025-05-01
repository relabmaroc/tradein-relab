import { pgTable, text, serial, integer, boolean, timestamp, json, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User model
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  role: text("role").notNull().default("user"), // user, mid_admin, admin
  createdAt: timestamp("created_at").defaultNow(),
});

// TradeIn model
export const tradeIns = pgTable("trade_ins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, rejected, completed
  deviceType: text("device_type").notNull(), // phone, laptop, tablet, etc.
  deviceModel: text("device_model").notNull(),
  serialNumber: text("serial_number"),
  photoUrl: text("photo_url"),
  ocrResults: json("ocr_results"),
  featureChecklist: json("feature_checklist"),
  evaluationValue: real("evaluation_value"),
  documentUrl: text("document_url"),
  processingMode: text("processing_mode").notNull().default("admin_validation"), // admin_validation, real_time_diagnostic
  adminComment: text("admin_comment"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notifications model
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  tradeInId: integer("trade_in_id"),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Support Tickets model
export const supportTickets = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"), // open, in_progress, closed
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Define Zod schemas
export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
  phone: true,
  role: true,
});

export const insertTradeInSchema = createInsertSchema(tradeIns).pick({
  userId: true,
  deviceType: true,
  deviceModel: true,
  serialNumber: true,
  photoUrl: true,
  ocrResults: true,
  featureChecklist: true,
  evaluationValue: true,
  status: true,
  processingMode: true,
  adminComment: true,
  documentUrl: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).pick({
  userId: true,
  tradeInId: true,
  message: true,
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets).pick({
  userId: true,
  subject: true,
  message: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type TradeIn = typeof tradeIns.$inferSelect;
export type InsertTradeIn = z.infer<typeof insertTradeInSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type SupportTicket = typeof supportTickets.$inferSelect;
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;

// Auth types
export type RegisterUserInput = {
  username: string;
  email: string;
  password: string;
  phone?: string;
};

export type LoginUserInput = {
  username: string;
  password: string;
};

// TradeIn step schemas
export const photoUploadSchema = z.object({
  photo: z.string(),
});

export const featureChecklistSchema = z.record(z.string(), z.boolean());

export const evaluationResponseSchema = z.object({
  accept: z.boolean(),
});
