import { pgTable, text, serial, integer, boolean, timestamp, json, real, jsonb } from "drizzle-orm/pg-core";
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
  credits: integer("credits").notNull().default(0), // Nombre de crédits disponibles
  stripeCustomerId: text("stripe_customer_id"), // ID client dans Stripe
  createdAt: timestamp("created_at").defaultNow(),
});

// TradeIn model
export const tradeIns = pgTable("trade_ins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, rejected, completed, signed
  deviceType: text("device_type").notNull(), // phone, laptop, tablet, etc.
  deviceModel: text("device_model").notNull(),
  serialNumber: text("serial_number"),
  photoUrl: text("photo_url"),
  ocrResults: json("ocr_results"),
  featureChecklist: json("feature_checklist"),
  evaluationValue: real("evaluation_value"),
  documentUrl: text("document_url"),
  signature: text("signature"), // Signature électronique au format base64
  processingMode: text("processing_mode").notNull().default("admin_validation"), // admin_validation, real_time_diagnostic
  adminComment: text("admin_comment"),
  // Champs pour les diagnostics via l'app DeviceDiagnostics
  diagnosticVideoUrl: text("diagnostic_video_url"), // URL de la vidéo de test enregistrée
  diagnosticScore: integer("diagnostic_score"), // Score global de 0 à 100
  diagnosticCode: text("diagnostic_code"), // Code temporaire pour connexion avec DeviceDiagnostics
  diagnosticCodeExpiry: timestamp("diagnostic_code_expiry"), // Date d'expiration du code
  // Champs pour le suivi d'inventaire
  inventoryLocation: text("inventory_location"), // Emplacement physique de l'appareil
  inventoryStatus: text("inventory_status").default("received"), // received, in_repair, repaired, sold, recycled
  needsRepair: boolean("needs_repair").default(false), // Indique si l'appareil nécessite une réparation
  repairDetails: text("repair_details"), // Détails des réparations nécessaires
  repairCost: real("repair_cost"), // Coût estimé des réparations
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notifications model
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  tradeInId: integer("trade_in_id"),
  type: text("type").default("generic"), // generic, chat_start, chat_end, chat_urgent, ticket_create, etc.
  title: text("title"),
  message: text("message").notNull(),
  iconName: text("icon_name").default("bell"), // Nom d'icône pour l'UI (ex: bell, message-circle, alert-circle)
  priority: text("priority").default("normal"), // low, normal, medium, high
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

// Device Pricing model
export const devicePricing = pgTable("device_pricing", {
  id: serial("id").primaryKey(),
  deviceType: text("device_type").notNull(), // phone, laptop, tablet, etc.
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  basePrice: integer("base_price").notNull(),
  storageUpcharges: jsonb("storage_upcharges").notNull(),
  colorUpcharges: jsonb("color_upcharges").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Repair Costs model
export const repairCosts = pgTable("repair_costs", {
  id: serial("id").primaryKey(),
  deviceType: text("device_type").notNull(),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  screenReplacement: integer("screen_replacement").notNull(),
  batteryReplacement: integer("battery_replacement").notNull(),
  backGlassReplacement: integer("back_glass_replacement").notNull(),
  otherRepairs: jsonb("other_repairs").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Grade Discounts model
export const gradeDiscounts = pgTable("grade_discounts", {
  id: serial("id").primaryKey(),
  grade: text("grade").notNull().unique(),
  discountPercentage: integer("discount_percentage").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Credit Packages model
export const creditPackages = pgTable("credit_packages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  amount: integer("amount").notNull(), // Nombre de crédits
  price: integer("price").notNull(), // Prix en centimes (ex: 2500 = 25€)
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Credit Transactions model
export const creditTransactions = pgTable("credit_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(), 
  amount: integer("amount").notNull(), // Positif pour achat, négatif pour utilisation
  type: text("type").notNull(), // purchase, usage, refund, admin_adjustment
  description: text("description"),
  stripePaymentIntentId: text("stripe_payment_intent_id"), // Pour les achats via Stripe
  tradeInId: integer("trade_in_id"), // Pour les utilisations de crédits
  balanceAfter: integer("balance_after").notNull(), // Solde après la transaction
  createdAt: timestamp("created_at").defaultNow(),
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
  signature: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).pick({
  userId: true,
  tradeInId: true,
  type: true,
  title: true,
  message: true,
  iconName: true,
  priority: true,
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets).pick({
  userId: true,
  subject: true,
  message: true,
});

export const insertDevicePricingSchema = createInsertSchema(devicePricing).pick({
  deviceType: true,
  brand: true,
  model: true,
  basePrice: true,
  storageUpcharges: true,
  colorUpcharges: true,
});

export const insertRepairCostsSchema = createInsertSchema(repairCosts).pick({
  deviceType: true,
  brand: true,
  model: true,
  screenReplacement: true,
  batteryReplacement: true,
  backGlassReplacement: true,
  otherRepairs: true,
});

export const insertGradeDiscountSchema = createInsertSchema(gradeDiscounts).pick({
  grade: true,
  discountPercentage: true,
  description: true,
});

export const insertCreditPackageSchema = createInsertSchema(creditPackages).pick({
  name: true,
  amount: true,
  price: true,
  isActive: true,
});

export const insertCreditTransactionSchema = createInsertSchema(creditTransactions).pick({
  userId: true,
  amount: true,
  type: true,
  description: true,
  stripePaymentIntentId: true,
  tradeInId: true,
  balanceAfter: true,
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
export type DevicePricing = typeof devicePricing.$inferSelect;
export type InsertDevicePricing = z.infer<typeof insertDevicePricingSchema>;
export type RepairCost = typeof repairCosts.$inferSelect;
export type InsertRepairCost = z.infer<typeof insertRepairCostsSchema>;
export type GradeDiscount = typeof gradeDiscounts.$inferSelect;
export type InsertGradeDiscount = z.infer<typeof insertGradeDiscountSchema>;
export type CreditPackage = typeof creditPackages.$inferSelect;
export type InsertCreditPackage = z.infer<typeof insertCreditPackageSchema>;
export type CreditTransaction = typeof creditTransactions.$inferSelect;
export type InsertCreditTransaction = z.infer<typeof insertCreditTransactionSchema>;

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
