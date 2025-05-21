import { z } from "zod";
import { pgTable, serial, text, integer, real, varchar, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";

// Définition du schéma pour les éléments d'inventaire
export const partnerInventory = pgTable("partner_inventory", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull(),
  deviceModel: varchar("device_model", { length: 100 }).notNull(),
  storage: varchar("storage", { length: 50 }).notNull(),
  condition: varchar("condition", { length: 50 }).notNull(),
  quantityInStock: integer("quantity_in_stock").notNull(),
  resalePrice: real("resale_price").notNull(),
  sellThroughRate: varchar("sell_through_rate", { length: 50 }).notNull(),
  daysInStock: integer("days_in_stock").notNull(),
  resaleChannel: varchar("resale_channel", { length: 100 }).notNull(),
  batteryHealth: varchar("battery_health", { length: 50 }).notNull(),
  defects: text("defects"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Schéma pour la table de recommandations de prix
export const priceRecommendations = pgTable("price_recommendations", {
  id: serial("id").primaryKey(),
  partnerId: integer("partner_id").notNull(),
  deviceModel: varchar("device_model", { length: 100 }).notNull(),
  storage: varchar("storage", { length: 50 }).notNull(),
  condition: varchar("condition", { length: 50 }).notNull(),
  recommendedPrice: real("recommended_price").notNull(),
  reason: text("reason"),
  approved: boolean("approved").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  inventory: jsonb("inventory").notNull(),
});

// Schémas Zod pour la validation

// Schéma d'insertion pour les éléments d'inventaire
export const insertInventoryItemSchema = createInsertSchema(partnerInventory, {
  partnerId: z.number(),
  deviceModel: z.string().min(2).max(100),
  storage: z.string().min(1).max(50),
  condition: z.string().min(1).max(50),
  quantityInStock: z.number().int().min(0),
  resalePrice: z.number().min(0),
  sellThroughRate: z.string().min(1).max(50),
  daysInStock: z.number().int().min(0),
  resaleChannel: z.string().min(1).max(100),
  batteryHealth: z.union([z.string().min(1).max(50), z.number().min(0).max(100)]).transform(val => 
    typeof val === 'number' ? val.toString() : val
  ),
  defects: z.string().optional(),
}).omit({ id: true, createdAt: true, updatedAt: true });

// Schéma de sélection pour les éléments d'inventaire
export const selectInventoryItemSchema = createSelectSchema(partnerInventory);

// Schéma pour le payload JSON de la requête /upload_inventory_json
export const uploadInventoryJsonSchema = z.object({
  partnerId: z.number(),
  items: z.array(insertInventoryItemSchema.omit({ partnerId: true }))
});

// Schéma pour les recommandations de prix
export const insertPriceRecommendationSchema = createInsertSchema(priceRecommendations, {
  partnerId: z.number(),
  deviceModel: z.string().min(2).max(100),
  storage: z.string().min(1).max(50),
  condition: z.string().min(1).max(50),
  recommendedPrice: z.number().min(0),
  reason: z.string().optional(),
  approved: z.boolean().optional(),
  inventory: z.any(),
}).omit({ id: true, createdAt: true, updatedAt: true });

// Schéma de sélection pour les recommandations de prix
export const selectPriceRecommendationSchema = createSelectSchema(priceRecommendations);

// Schéma pour valider la requête d'approbation de recommandation de prix
export const priceRecommendationApprovalSchema = z.object({
  deviceModel: z.string(),
  storage: z.string(),
  condition: z.string(),
  approved: z.boolean(),
  feedback: z.string().optional(),
});

// Types d'inférence
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;
export type InventoryItem = z.infer<typeof selectInventoryItemSchema>;
export type InsertPriceRecommendation = z.infer<typeof insertPriceRecommendationSchema>;
export type PriceRecommendation = z.infer<typeof selectPriceRecommendationSchema>;
export type UploadInventoryRequest = z.infer<typeof uploadInventoryJsonSchema>;
export type PriceRecommendationApproval = z.infer<typeof priceRecommendationApprovalSchema>;