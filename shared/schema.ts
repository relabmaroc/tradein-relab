import { pgTable, text, serial, integer, boolean, timestamp, json, real, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Brand model - Groups multiple shops under one brand/franchise
export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Shop (tenant) model - Multi-tenant support
export const shops = pgTable("shops", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  status: text("status").notNull().default("active"), // active, suspended, closed
  credits: integer("credits").notNull().default(0), // Shop-level credits (migrated from user-level)
  currency: text("currency").notNull().default("EUR"), // Currency code (EUR, DHS, etc.)
  stripeCustomerId: text("stripe_customer_id"), // Stripe customer ID for billing
  brandId: integer("brand_id").references(() => brands.id, { onDelete: "set null" }), // Brand this shop belongs to
  buyerProfile: jsonb("buyer_profile"), // Legal entity info used as "Acquéreur" in contracts
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Subscription Plan Configurations - Define available plans with pricing and limits
export const planConfigs = pgTable("plan_configs", {
  id: serial("id").primaryKey(),
  planId: text("plan_id").notNull().unique(), // starter, professional, enterprise
  displayName: text("display_name").notNull(), // User-friendly name
  monthlyPriceCents: integer("monthly_price_cents").notNull(), // Price in cents (e.g., 4900 = 49.00€)
  
  // User & Evaluation Limits
  maxUsers: integer("max_users").notNull(), // Maximum users per shop
  maxEvaluationsPerMonth: integer("max_evaluations_per_month").notNull(), // Monthly evaluation quota
  
  // Feature Flags
  allowAiAnalysis: boolean("allow_ai_analysis").notNull().default(false), // AI-powered device analysis
  allowRepairWorkflow: boolean("allow_repair_workflow").notNull().default(false), // Advanced repair management
  allowWarehouseManagement: boolean("allow_warehouse_management").notNull().default(false), // Warehouse & inventory
  allowDataWipeProof: boolean("allow_data_wipe_proof").notNull().default(false), // Data wipe certification
  allowAdvancedReporting: boolean("allow_advanced_reporting").notNull().default(false), // Analytics & reports
  allowPrioritySupport: boolean("allow_priority_support").notNull().default(false), // Priority customer support
  allowCustomBranding: boolean("allow_custom_branding").notNull().default(false), // White-label branding
  allowApiAccess: boolean("allow_api_access").notNull().default(false), // API access
  
  // Display & Marketing
  description: text("description"), // Marketing description
  features: jsonb("features"), // Array of feature highlights for pricing page
  
  // Admin Control
  isActive: boolean("is_active").notNull().default(true), // Show on pricing page
  sortOrder: integer("sort_order").notNull().default(0), // Display order on pricing page
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Subscriptions model - Manage shop subscriptions
export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
  plan: text("plan").notNull().default("starter"), // References planConfigs.planId: starter, professional, enterprise
  status: text("status").notNull().default("active"), // active, past_due, canceled, trial, incomplete, incomplete_expired, unpaid
  startDate: timestamp("start_date").notNull().defaultNow(),
  endDate: timestamp("end_date"),
  renewalDate: timestamp("renewal_date"),
  currentPeriodEnd: timestamp("current_period_end"), // Stripe subscription current period end
  graceUntil: timestamp("grace_until"), // Grace period for expired subscriptions
  stripeSubscriptionId: text("stripe_subscription_id"), // Stripe subscription ID
  meta: jsonb("meta"), // Additional metadata (payment info, features, etc.)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User model
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  verificationToken: text("verification_token"),
  verificationTokenExpiry: timestamp("verification_token_expiry"),
  phone: text("phone"),
  role: text("role").notNull().default("commercial"), // commercial, manager, admin, global_admin, store_manager
  shopId: integer("shop_id").references(() => shops.id, { onDelete: "set null" }), // Shop/tenant association
  brandId: integer("brand_id").references(() => brands.id, { onDelete: "set null" }), // Brand association for brand managers
  managerId: integer("manager_id").references((): any => users.id, { onDelete: "set null" }), // Reporting hierarchy
  credits: integer("credits").notNull().default(0),
  creditsUsed: integer("credits_used").notNull().default(0), // Track individual user credit consumption
  isActive: boolean("is_active").notNull().default(true), // Allow blocking users
  stripeCustomerId: text("stripe_customer_id"),
  buyerProfile: jsonb("buyer_profile"), // Buyer company information for contracts
  testConfigs: jsonb("test_configs"), // Test configurations and preferences for device evaluation
  timezone: text("timezone").default("Africa/Casablanca"), // User timezone for dashboard display
  workingHoursStart: text("working_hours_start").default("00:00"), // HH:mm 24h format – null means unrestricted
  workingHoursEnd: text("working_hours_end").default("23:59"),     // HH:mm 24h format – null means unrestricted
  assignedStores: integer("assigned_stores").array().default([]), // For store_manager role: list of shop IDs
  passwordSetupToken: text("password_setup_token"), // Token for initial password setup via email
  passwordSetupTokenExpiry: timestamp("password_setup_token_expiry"), // Expiry for setup token
  posSellerCode: text("pos_seller_code"),           // Code vendeur POS
  storeCode: text("store_code"),                    // Code magasin
  rib: text("rib"),                                 // RIB bancaire
  orangeMoneyNumber: text("orange_money_number"),   // Numéro Orange Money
  createdAt: timestamp("created_at").defaultNow(),
});

// TradeIn model
export const tradeIns = pgTable("trade_ins", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, approved, rejected, completed, signed
  evaluationStatus: text("evaluation_status").notNull().default("pending"), // pending, validated, revision - For price validation workflow
  deviceType: text("device_type").notNull(),
  deviceModel: text("device_model").notNull(),
  deviceStorage: text("device_storage"), // Storage capacity (e.g., "128GB", "256GB")
  deviceCondition: text("device_condition"), // Device condition (e.g., "Excellent", "Good", "Fair")
  deviceDescription: text("device_description"), // Additional device description
  serialNumber: text("serial_number"),
  photoUrl: text("photo_url"),
  ocrResults: json("ocr_results"),
  featureChecklist: json("feature_checklist"),
  evaluationValue: real("evaluation_value"),
  evaluationNotes: text("evaluation_notes"), // Notes from evaluation process
  currency: text("currency").notNull().default("MAD"), // Currency of the evaluation (MAD, EUR, etc.)
  screenCracked: boolean("screen_cracked").notNull().default(false), // If true, ignore screen grade in price calculation
  screenGrade: text("screen_grade"), // A+, A, B, C (ignored if screenCracked=true)
  caseGrade: text("case_grade"), // A+, A, B, C
  rightSideGrade: text("right_side_grade"),
  leftSideGrade: text("left_side_grade"),
  topSideGrade: text("top_side_grade"),
  bottomSideGrade: text("bottom_side_grade"),
  documentUrl: text("document_url"),
  contractUrl: text("contract_url"), // URL to the signed contract
  signature: text("signature"),
  processingMode: text("processing_mode").notNull().default("admin_validation"),
  adminComment: text("admin_comment"),
  adminValidationComment: text("admin_validation_comment"), // Comment for validation/revision workflow
  diagnosticVideoUrl: text("diagnostic_video_url"),
  diagnosticScore: integer("diagnostic_score"),
  diagnosticCode: text("diagnostic_code"),
  diagnosticCodeExpiry: timestamp("diagnostic_code_expiry"),
  inventoryLocation: text("inventory_location"),
  inventoryStatus: text("inventory_status").default("received"),
  needsRepair: boolean("needs_repair").default(false),
  repairDetails: text("repair_details"),
  repairCost: real("repair_cost"),
  repairComponents: jsonb("repair_components"), // Components structure for repair tracking
  repairStatus: text("repair_status").default("pending"), // pending, in_progress, waiting_parts, completed
  repairProvider: text("repair_provider").default("internal"), // internal, external
  externalProviderName: text("external_provider_name"), // Name of external repair provider
  repairActions: jsonb("repair_actions"), // Array of repair workflow actions with timestamps
  partsAvailability: jsonb("parts_availability"), // Availability check for required parts
  cannibalizationOptions: jsonb("cannibalization_options"), // Available parts from recycling devices
  customerInfo: jsonb("customer_info"), // Customer information after offer acceptance
  idDocumentUrl: text("id_document_url"), // URL to stored ID document photo
  // Advanced orchestration fields
  businessFlow: text("business_flow").default("internal"), // internal, external
  businessStep: text("business_step").default("pending"), // Fine-grained workflow steps (e.g., internal.check_parts, external.awaiting_validation_quote)
  businessMeta: jsonb("business_meta"), // Advanced business blocks: { purchaseRequest, logistics, payment, qcResult, packagingInfo }
  pricingFactors: jsonb("pricing_factors"), // Price breakdown: { basePrice, adjustments: [{factor, percentage, impact, description}] }
  cosmeticMedia: jsonb("cosmetic_media"), // Photos with grades: [{ stepId, label, photoUrl, grade, analysisResult, compression }]
  rejectionReason: text("rejection_reason"), // Reason when client rejects the offer
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notifications model
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  tradeInId: integer("trade_in_id"),
  type: text("type"), // info, warning, success, error
  title: text("title"),
  message: text("message").notNull(),
  iconName: text("icon_name"),
  priority: text("priority"), // low, medium, high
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
  priority: text("priority").notNull().default("medium"), // low, medium, high, urgent
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Device Pricing model
export const devicePricing = pgTable("device_pricing", {
  id: serial("id").primaryKey(),
  deviceType: text("device_type").notNull(),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  basePrice: real("base_price").notNull(),
  storageUpcharges: jsonb("storage_upcharges").notNull().default({}),
  colorUpcharges: jsonb("color_upcharges").notNull().default({}),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Repair Costs model
export const repairCosts = pgTable("repair_costs", {
  id: serial("id").primaryKey(),
  deviceType: text("device_type").notNull(),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  repairs: jsonb("repairs").notNull(), // Object with repair type names as keys and costs as values
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Grade Discounts model
export const gradeDiscounts = pgTable("grade_discounts", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // "ecran" ou "coque"
  grade: text("grade").notNull(), // A, B, C, D
  discountPercentage: real("discount_percentage").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Index unique sur type + grade pour éviter les doublons
  typeGradeUnique: uniqueIndex("type_grade_unique").on(table.type, table.grade),
}));

// Credit Packages model
export const creditPackages = pgTable("credit_packages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  credits: integer("credits").notNull(),
  price: real("price").notNull(),
  description: text("description"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Credit Transactions model
export const creditTransactions = pgTable("credit_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // purchase, usage, refund, bonus
  amount: integer("amount").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  sourceType: text("source_type").notNull(), // trade_in, package_purchase, admin_bonus
  tradeInId: integer("trade_in_id"),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas
export const insertBrandSchema = createInsertSchema(brands).omit({
  id: true,
  createdAt: true,
});
export type InsertBrand = z.infer<typeof insertBrandSchema>;
export type Brand = typeof brands.$inferSelect;

export const insertShopSchema = createInsertSchema(shops).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPlanConfigSchema = createInsertSchema(planConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertTradeInSchema = createInsertSchema(tradeIns).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDevicePricingSchema = createInsertSchema(devicePricing).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertRepairCostSchema = createInsertSchema(repairCosts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGradeDiscountSchema = createInsertSchema(gradeDiscounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCreditPackageSchema = createInsertSchema(creditPackages).omit({
  id: true,
  createdAt: true,
});

export const insertCreditTransactionSchema = createInsertSchema(creditTransactions).omit({
  id: true,
  createdAt: true,
});

// Partner Inventory model
export const partnerInventory = pgTable("partner_inventory", {
  id: serial("id").primaryKey(),
  partnerId: text("partner_id").notNull(),
  partnerName: text("partner_name").notNull(),
  deviceType: text("device_type").notNull(),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  storage: text("storage"),
  color: text("color"),
  condition: text("condition").notNull(), // A, B, C, D
  quantity: integer("quantity").notNull().default(0),
  currentPrice: real("current_price"),
  costPrice: real("cost_price"),
  targetMargin: real("target_margin").default(0.15), // 15% par défaut
  rotationDays: integer("rotation_days").default(30),
  location: text("location"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Market Data for Price Recommendations
export const marketData = pgTable("market_data", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  deviceModel: text("device_model").notNull(),
  storage: text("storage").notNull(),
  quantityInStock: integer("quantity_in_stock").notNull(),
  resalePrice: real("resale_price").notNull(),
  sellThroughRate: text("sell_through_rate").notNull(), // ex: "12/semaine"
  daysInStock: integer("days_in_stock").notNull(),
  stockPressureRatio: real("stock_pressure_ratio"), // calculated
  agingPenalty: real("aging_penalty").default(0), // calculated
  recommendedBuybackPrice: real("recommended_buyback_price"), // calculated
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// KPI Configuration for dynamic penalties
export const kpiConfig = pgTable("kpi_config", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
  parameters: jsonb("parameters").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Configuration dynamique pour les recommandations de prix
export const priceConfigRules = pgTable("price_config_rules", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  sellThroughRateMin: real("sell_through_rate_min").notNull(),
  sellThroughRateMax: real("sell_through_rate_max"),
  daysInStockMin: integer("days_in_stock_min").notNull(),
  daysInStockMax: integer("days_in_stock_max"),
  priceAdjustmentFactor: real("price_adjustment_factor").notNull(), // Multiplicateur de prix (0.85 = -15%, 1.10 = +10%)
  priority: integer("priority").default(0), // Pour gérer l'ordre d'application des règles
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Price Recommendations model
export const priceRecommendations = pgTable("price_recommendations", {
  id: serial("id").primaryKey(),
  marketDataId: integer("market_data_id"),
  inventoryId: integer("inventory_id"),
  recommendationType: text("recommendation_type").notNull(), // coefficient, dynamic, market_kpi
  currentPrice: real("current_price"),
  recommendedPrice: real("recommended_price").notNull(),
  confidence: real("confidence").default(0.8),
  factors: jsonb("factors").notNull().default({}), // Facteurs de calcul
  reasoning: text("reasoning"),
  status: text("status").notNull().default("pending"), // pending, approved, rejected
  appliedAt: timestamp("applied_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Component Inventory for repair parts
export const componentInventory = pgTable("component_inventory", {
  id: serial("id").primaryKey(),
  componentType: text("component_type").notNull(), // battery, screen, camera, etc.
  componentName: text("component_name").notNull(), // Batterie iPhone 13, Écran iPhone 14, etc.
  compatibleModels: jsonb("compatible_models").notNull().default([]), // ["iPhone 13", "iPhone 13 Pro"]
  category: text("category").notNull().default("repair"), // repair, maintenance, accessory
  quantity: integer("quantity").notNull().default(0),
  quantityAvailable: integer("quantity_available").notNull().default(0), // Quantité réellement disponible
  unitCost: real("unit_cost").notNull(), // Coût unitaire d'achat
  sellingPrice: real("selling_price"), // Prix de vente/facturation
  supplier: text("supplier"), // Fournisseur
  supplierRef: text("supplier_ref"), // Référence fournisseur
  minStock: integer("min_stock").default(5), // Stock minimum avant alerte
  maxStock: integer("max_stock").default(50), // Stock maximum
  location: text("location"), // Emplacement physique (étagère, tiroir, etc.)
  carbonFootprint: real("carbon_footprint").default(0), // Empreinte carbone en kg CO2
  carbonFootprintUnit: text("carbon_footprint_unit").default("kg_co2"), // Unité de mesure
  isRecycled: boolean("is_recycled").default(false), // Composant recyclé/reconditionné
  qualityGrade: text("quality_grade").default("A"), // A, B, C, D - qualité du composant
  warranty: integer("warranty").default(90), // Garantie en jours
  notes: text("notes"), // Notes et commentaires
  isActive: boolean("is_active").default(true), // Composant actif ou discontinué
  lastRestockDate: timestamp("last_restock_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for new models
export const insertPartnerInventorySchema = createInsertSchema(partnerInventory).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMarketDataSchema = createInsertSchema(marketData).omit({
  id: true,
  stockPressureRatio: true,
  agingPenalty: true,
  recommendedBuybackPrice: true,
  createdAt: true,
  updatedAt: true,
});

export const insertKpiConfigSchema = createInsertSchema(kpiConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPriceRecommendationSchema = createInsertSchema(priceRecommendations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPriceConfigRuleSchema = createInsertSchema(priceConfigRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertComponentInventorySchema = createInsertSchema(componentInventory).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Prompt Configurations for Google AI
export const promptConfigs = pgTable("prompt_configs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  prompt: text("prompt").notNull(),
  isActive: boolean("is_active").default(false),
  pricingConditions: jsonb("pricing_conditions").notNull().default([]), // Array of conditions
  gradeMapping: jsonb("grade_mapping").notNull().default({}), // Grade to discount percentage mapping
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPromptConfigSchema = createInsertSchema(promptConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Customer Information Schema for Trade-ins
export const customerInfoSchema = z.object({
  firstName: z.string().min(2, "Le prénom doit contenir au moins 2 caractères").max(50),
  lastName: z.string().min(2, "Le nom de famille doit contenir au moins 2 caractères").max(50),
  address: z.object({
    line1: z.string().min(1, "L'adresse est requise").max(200),
    line2: z.string().max(200).optional(),
    postalCode: z.string().min(1, "Le code postal est requis").max(10),
    city: z.string().min(1, "La ville est requise").max(100),
    country: z.string().min(1, "Le pays est requis").max(100)
  }),
  idNumber: z.string()
    .min(3, "Le numéro de pièce d'identité doit contenir au moins 3 caractères")
    .max(20, "Le numéro de pièce d'identité ne peut pas dépasser 20 caractères")
    .transform(val => val.toUpperCase()),
  idDocPhotoUrl: z.string().url().optional(),
  ocr: z.object({
    rawText: z.string(),
    fieldsConfidence: z.record(z.string(), z.number().min(0).max(1)),
    provider: z.enum(['tesseract', 'server', 'gemini']),
    extractedAt: z.string().datetime()
  }).optional(),
  phone: z.string().max(20).optional(), // Numéro de téléphone du vendeur
  verificationStatus: z.enum(['pending', 'verified']).default('pending'),
  // Champs de paiement vendeur (RIB et Orange Money)
  rib: z.string().max(34).optional(),
  orangeMoneyNumber: z.string().max(20).optional()
});

export const customerInfoInsertSchema = customerInfoSchema.partial({
  verificationStatus: true,
  idDocPhotoUrl: true,
  ocr: true,
  phone: true,
  rib: true,
  orangeMoneyNumber: true
});

export type CustomerInfo = z.infer<typeof customerInfoSchema>;
export type CustomerInfoInsert = z.infer<typeof customerInfoInsertSchema>;

// Buyer Profile Schema for Contracts
export const buyerProfileSchema = z.object({
  companyName: z.string().min(2, "La raison sociale doit contenir au moins 2 caractères").max(200),
  address: z.object({
    line1: z.string().min(1, "L'adresse est requise").max(200),
    line2: z.string().max(200).optional(),
    postalCode: z.string().min(1, "Le code postal est requis").max(10),
    city: z.string().min(1, "La ville est requise").max(100),
    country: z.string().min(1, "Le pays est requis").max(100)
  }),
  ice: z.string()
    .min(1, "L'ICE est requis")
    .regex(/^\d{15}$/, "L'ICE doit contenir exactement 15 chiffres"),
  signerName: z.string().min(2, "Le nom du signataire doit contenir au moins 2 caractères").max(100).optional(),
  signerTitle: z.string().min(2, "Le titre du signataire doit contenir au moins 2 caractères").max(100).optional(),
  logoUrl: z.string().url("L'URL du logo doit être valide").optional(),
  currency: z.string().default("EUR"), // Currency code (EUR, DHS, etc.)
  posSellerCode: z.string().max(50).optional(), // Code vendeur POS rattaché au compte
  storeCode: z.string().max(50).optional()      // Code magasin rattaché au compte
});

export const buyerProfileInsertSchema = buyerProfileSchema.partial({
  signerName: true,
  signerTitle: true,
  logoUrl: true,
  posSellerCode: true,
  storeCode: true
});

export type BuyerProfile = z.infer<typeof buyerProfileSchema>;
export type BuyerProfileInsert = z.infer<typeof buyerProfileInsertSchema>;

// Type exports
export type Shop = typeof shops.$inferSelect;
export type InsertShop = z.infer<typeof insertShopSchema>;

export type PlanConfig = typeof planConfigs.$inferSelect;
export type InsertPlanConfig = z.infer<typeof insertPlanConfigSchema>;

export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

// Auth schemas
export const registerUserInputSchema = z.object({
  username: z.string().min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères").max(50, "Le nom d'utilisateur ne peut pas dépasser 50 caractères"),
  email: z.string().email("Format d'email invalide"),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères"),
  passwordConfirmation: z.string(),
  phone: z.string().optional(),
  role: z.string().optional().default("client"),
  currency: z.enum(["EUR", "DHS", "USD", "GBP"]).default("EUR"),
}).refine((data) => data.password === data.passwordConfirmation, {
  message: "Les mots de passe ne correspondent pas",
  path: ["passwordConfirmation"],
});

export const loginUserInputSchema = z.object({
  username: z.string(),
  password: z.string(),
});

export type RegisterUserInput = z.infer<typeof registerUserInputSchema>;
export type LoginUserInput = z.infer<typeof loginUserInputSchema>;

export type TradeIn = typeof tradeIns.$inferSelect;
export type InsertTradeIn = z.infer<typeof insertTradeInSchema>;

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

export type SupportTicket = typeof supportTickets.$inferSelect;
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;

export type DevicePricing = typeof devicePricing.$inferSelect;
export type InsertDevicePricing = z.infer<typeof insertDevicePricingSchema>;

export type RepairCost = typeof repairCosts.$inferSelect;
export type InsertRepairCost = z.infer<typeof insertRepairCostSchema>;

export type GradeDiscount = typeof gradeDiscounts.$inferSelect;
export type InsertGradeDiscount = z.infer<typeof insertGradeDiscountSchema>;

export type CreditPackage = typeof creditPackages.$inferSelect;
export type InsertCreditPackage = z.infer<typeof insertCreditPackageSchema>;

export type CreditTransaction = typeof creditTransactions.$inferSelect;
export type InsertCreditTransaction = z.infer<typeof insertCreditTransactionSchema>;

export type PartnerInventory = typeof partnerInventory.$inferSelect;
export type InsertPartnerInventory = z.infer<typeof insertPartnerInventorySchema>;

export type MarketData = typeof marketData.$inferSelect;
export type InsertMarketData = z.infer<typeof insertMarketDataSchema>;

export type KpiConfig = typeof kpiConfig.$inferSelect;
export type InsertKpiConfig = z.infer<typeof insertKpiConfigSchema>;

export type PriceRecommendation = typeof priceRecommendations.$inferSelect;
export type InsertPriceRecommendation = z.infer<typeof insertPriceRecommendationSchema>;

export type PriceConfigRule = typeof priceConfigRules.$inferSelect;
export type InsertPriceConfigRule = z.infer<typeof insertPriceConfigRuleSchema>;

export type PromptConfig = typeof promptConfigs.$inferSelect;
export type InsertPromptConfig = z.infer<typeof insertPromptConfigSchema>;

export type ComponentInventory = typeof componentInventory.$inferSelect;
export type InsertComponentInventory = z.infer<typeof insertComponentInventorySchema>;

// Pricing Parameters - Configuration de tous les paramètres de calcul de prix
export const pricingParameters = pgTable("pricing_parameters", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(), // vision_weights, grade_thresholds, pricing_coefficients, evaluation_factors, repair_impacts, defect_impacts
  subcategory: text("subcategory").notNull(), // pour spécifier le type exact (ex: screen, back, etc.)
  parameterName: text("parameter_name").notNull(), // nom du paramètre (ex: weight, threshold_a_plus, etc.)
  parameterValue: real("parameter_value").notNull(), // valeur numérique du paramètre
  parameterType: text("parameter_type").notNull().default("number"), // number, percentage, boolean, grade
  description: text("description"), // description du paramètre
  unit: text("unit"), // unité (%, €, points, etc.)
  minValue: real("min_value"), // valeur minimale autorisée
  maxValue: real("max_value"), // valeur maximale autorisée
  isActive: boolean("is_active").default(true),
  order: integer("order").default(0), // pour l'ordre d'affichage dans l'interface
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  // Index unique pour éviter les doublons de paramètres
  categoryParamUnique: uniqueIndex("category_param_unique").on(table.category, table.subcategory, table.parameterName),
}));

export const insertPricingParameterSchema = createInsertSchema(pricingParameters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type PricingParameter = typeof pricingParameters.$inferSelect;
export type InsertPricingParameter = z.infer<typeof insertPricingParameterSchema>;

// Trade-in Events - Pour suivre l'historique détaillé des trade-ins
export const tradeInEvents = pgTable("trade_in_events", {
  id: serial("id").primaryKey(),
  tradeInId: integer("trade_in_id").notNull(),
  type: text("type").notNull(), // photo_upload, ocr_analysis, ai_analysis, report_generated, contract_generated, signature_added, inventory_added, evaluation_updated, status_changed
  actor: text("actor").notNull(), // user, admin, system
  status: text("status").notNull(), // success, error, in_progress
  message: text("message").notNull(),
  payload: jsonb("payload").notNull().default({}), // Données spécifiques à l'événement
  createdAt: timestamp("created_at").defaultNow(),
});

// Trade-in Logistics - Pour le suivi logistique
export const tradeInLogistics = pgTable("trade_in_logistics", {
  id: serial("id").primaryKey(),
  tradeInId: integer("trade_in_id").notNull().unique(),
  carrier: text("carrier"), // La Poste, Chronopost, Amana, etc.
  trackingNumber: text("tracking_number"),
  status: text("status").notNull().default("label_created"), // label_created, picked_up, in_transit, facility_received, qc_completed, in_inventory, delivered, cancelled
  checkpoints: jsonb("checkpoints").notNull().default([]), // Historique des étapes avec timestamps
  labelUrl: text("label_url"), // URL du bon de transport
  lastUpdate: timestamp("last_update").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for new tables
export const insertTradeInEventSchema = createInsertSchema(tradeInEvents).omit({
  id: true,
  createdAt: true,
});

export const insertTradeInLogisticsSchema = createInsertSchema(tradeInLogistics).omit({
  id: true,
  createdAt: true,
  lastUpdate: true,
});

export type TradeInEvent = typeof tradeInEvents.$inferSelect;
export type InsertTradeInEvent = z.infer<typeof insertTradeInEventSchema>;

export type TradeInLogistics = typeof tradeInLogistics.$inferSelect;
export type InsertTradeInLogistics = z.infer<typeof insertTradeInLogisticsSchema>;

// Workflow Step Configuration - Pour activer/désactiver les étapes du workflow d'évaluation
export const workflowStepConfig = pgTable("workflow_step_config", {
  id: serial("id").primaryKey(),
  stepId: text("step_id").notNull().unique(), // security_verification, cosmetic_analysis, ai_functional_analysis, configurable_tests, evaluation_results, customer_information, contract_signature
  stepName: text("step_name").notNull(),
  stepDescription: text("step_description"),
  stepOrder: integer("step_order").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(true),
  isRequired: boolean("is_required").notNull().default(false), // Certaines étapes peuvent être obligatoires
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertWorkflowStepConfigSchema = createInsertSchema(workflowStepConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type WorkflowStepConfig = typeof workflowStepConfig.$inferSelect;
export type InsertWorkflowStepConfig = z.infer<typeof insertWorkflowStepConfigSchema>;

// System Configuration - Pour les paramètres globaux de l'application
export const systemConfig = pgTable("system_config", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(), // ex: "requireAdminValidation", "maintenanceMode", etc.
  value: text("value").notNull(), // Stocké en JSON pour flexibilité
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSystemConfigSchema = createInsertSchema(systemConfig).omit({
  id: true,
  updatedAt: true,
});

export type SystemConfig = typeof systemConfig.$inferSelect;
export type InsertSystemConfig = z.infer<typeof insertSystemConfigSchema>;

// ===== ADVANCED REPAIR ORCHESTRATION TYPES =====

// RepairComponent type
export const repairComponentSchema = z.object({
  name: z.string(),
  cost: z.number(),
  laborHours: z.number(),
  laborRate: z.number(),
  partType: z.enum(["new", "used"]),
  required: z.boolean()
});

// PartsAvailabilityItem type
export const partsAvailabilityItemSchema = z.object({
  componentName: z.string(),
  available: z.number(),
  needed: z.number().default(1),
  status: z.enum(["available", "insufficient"])
});

// CannibalizationOption type
export const cannibalizationOptionSchema = z.object({
  componentName: z.string(),
  sourceDevices: z.array(z.string())
});

// RepairAction type
export const repairActionSchema = z.object({
  action: z.string(),
  timestamp: z.string(), // ISO-8601
  details: z.string().optional()
});

// BusinessStep enum values
export const businessStepValues = [
  // Internal workflow steps
  "internal.check_parts",
  "internal.awaiting_validation_purchase",
  "internal.purchase_order_created", 
  "internal.awaiting_delivery",
  "internal.repair_in_progress",
  "internal.packaging",
  "internal.available",
  // External workflow steps
  "external.awaiting_validation_quote",
  "external.logistics_pre_deposit",
  "external.deposited_at_provider",
  "external.payment_in_progress",
  "external.pickup_scheduled",
  "external.received_qc",
  "external.available"
] as const;

export const businessStepSchema = z.enum(businessStepValues);

// BusinessMeta blocks
export const purchaseRequestSchema = z.object({
  componentName: z.string(),
  unitPrice: z.number(),
  supplier: z.string(),
  etaDays: z.number()
});

export const logisticsSchema = z.object({
  carrier: z.string(),
  tracking: z.string().optional()
});

export const paymentSchema = z.object({
  amount: z.number(),
  method: z.enum(["cash", "card", "transfer"]),
  status: z.enum(["pending", "paid"])
});

export const qcResultSchema = z.object({
  status: z.enum(["ok", "ko"]),
  notes: z.string().optional()
});

export const packagingInfoSchema = z.object({
  date: z.string(), // ISO-8601
  operator: z.string()
});

// Complete BusinessMeta schema
export const businessMetaSchema = z.object({
  purchaseRequest: purchaseRequestSchema.optional(),
  logistics: logisticsSchema.optional(),
  payment: paymentSchema.optional(),
  qcResult: qcResultSchema.optional(),
  packagingInfo: packagingInfoSchema.optional()
});

// Orchestrator Decision types
export const orchestratorDecisionSchema = z.object({
  case: z.enum(["internal", "external"]),
  businessStep: businessStepSchema,
  explanation: z.string()
});

export const orchestratorRequirementSchema = z.object({
  field: z.string(),
  why: z.string(),
  example: z.string()
});

export const orchestratorErrorSchema = z.object({
  code: z.enum(["VALIDATION", "MISSING", "CONFLICT"]),
  message: z.string(),
  hint: z.string().optional()
});

// Main Orchestrator Response contract
export const orchestratorResponseSchema = z.object({
  decision: orchestratorDecisionSchema,
  patchPayload: z.object({
    needsRepair: z.boolean(),
    repairProvider: z.enum(["internal", "external"]),
    repairStatus: z.enum(["pending", "in_progress", "waiting_parts", "completed"]),
    repairDetails: z.string().optional(),
    repairCost: z.number(),
    externalProviderName: z.string().optional(),
    repairComponents: z.array(repairComponentSchema),
    partsAvailability: z.array(partsAvailabilityItemSchema),
    cannibalizationOptions: z.array(cannibalizationOptionSchema),
    repairActions: z.array(repairActionSchema),
    businessFlow: z.enum(["internal", "external"]),
    businessStep: businessStepSchema,
    businessMeta: businessMetaSchema.optional()
  }),
  requirements: z.array(orchestratorRequirementSchema),
  nextChecklist: z.array(z.string()),
  errors: z.array(orchestratorErrorSchema),
  meta: businessMetaSchema
});

// Orchestration Intent Schema (for API validation)
export const orchestrationIntentSchema = z.object({
  userInput: z.string(),
  targetStep: businessStepSchema.optional(),
  payload: z.object({
    businessMeta: businessMetaSchema.optional(),
    externalProviderName: z.string().optional(),
    repairCost: z.number().optional(),
    repairDetails: z.string().optional()
  }).optional()
});

// Trade-in update schema for PATCH routes
export const tradeInUpdateSchema = z.object({
  repairStatus: z.enum(["pending", "in_progress", "waiting_parts", "completed"]).optional(),
  repairProvider: z.enum(["internal", "external"]).optional(),
  externalProviderName: z.string().optional(),
  repairCost: z.number().optional(),
  repairDetails: z.string().optional(),
  repairComponents: z.array(repairComponentSchema).optional(),
  partsAvailability: z.array(partsAvailabilityItemSchema).optional(),
  cannibalizationOptions: z.array(cannibalizationOptionSchema).optional(),
  repairActions: z.array(repairActionSchema).optional(),
  businessFlow: z.enum(["internal", "external"]).optional(),
  businessStep: businessStepSchema.optional(),
  businessMeta: businessMetaSchema.optional()
});

// Export types
export type RepairComponent = z.infer<typeof repairComponentSchema>;
export type PartsAvailabilityItem = z.infer<typeof partsAvailabilityItemSchema>;
export type CannibalizationOption = z.infer<typeof cannibalizationOptionSchema>;
export type RepairAction = z.infer<typeof repairActionSchema>;
export type BusinessStep = z.infer<typeof businessStepSchema>;
export type BusinessMeta = z.infer<typeof businessMetaSchema>;
export type PurchaseRequest = z.infer<typeof purchaseRequestSchema>;
export type Logistics = z.infer<typeof logisticsSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type QcResult = z.infer<typeof qcResultSchema>;
export type PackagingInfo = z.infer<typeof packagingInfoSchema>;
export type OrchestratorDecision = z.infer<typeof orchestratorDecisionSchema>;
export type OrchestratorRequirement = z.infer<typeof orchestratorRequirementSchema>;
export type OrchestratorError = z.infer<typeof orchestratorErrorSchema>;
export type OrchestratorResponse = z.infer<typeof orchestratorResponseSchema>;
export type OrchestrationIntent = z.infer<typeof orchestrationIntentSchema>;
export type TradeInUpdate = z.infer<typeof tradeInUpdateSchema>;

// ========== MODULE RÉPARATIONS V1 ==========

// Warehouses model
export const warehouses = pgTable("warehouses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  address: text("address"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Vendors model (fournisseurs/prestataires)
export const vendors = pgTable("vendors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // parts_supplier, repair_service
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  address: text("address"),
  rating: real("rating"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Part Catalog model
export const partCatalog = pgTable("part_catalog", {
  id: serial("id").primaryKey(),
  partNumber: text("part_number").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(), // screen, battery, camera, etc.
  compatibleDevices: jsonb("compatible_devices").notNull(), // Array of device models
  origin: text("origin").notNull().default("NEW"), // NEW, REFURBISHED, CANNIBALIZED
  unitPrice: real("unit_price").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Stock Items model
export const stockItems = pgTable("stock_items", {
  id: serial("id").primaryKey(),
  partCatalogId: integer("part_catalog_id").notNull(),
  warehouseId: integer("warehouse_id").notNull(),
  quantity: integer("quantity").notNull().default(0),
  reserved: integer("reserved").notNull().default(0), // Quantity reserved for repairs
  minStock: integer("min_stock").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Repair Orders model
export const repairOrders = pgTable("repair_orders", {
  id: serial("id").primaryKey(),
  tradeInId: integer("trade_in_id").notNull().unique(),
  status: text("status").notNull().default("RECEIVED"), // RECEIVED, DIAGNOSIS, NO_ISSUE_VERIFY, DATA_WIPE, CLEANING, PACKAGING, READY_FOR_SALE, NEEDS_REPAIR, INTERNAL_IN_PROGRESS, EXTERNAL_QUOTED, EXTERNAL_AWAIT_APPROVAL, EXTERNAL_IN_PROGRESS, QA_CHECK, CLOSED, CANCELLED
  repairType: text("repair_type"), // INTERNAL, EXTERNAL, NO_REPAIR
  assignedWarehouseId: integer("assigned_warehouse_id"),
  totalCost: real("total_cost").notNull().default(0),
  estimatedDays: integer("estimated_days"),
  priority: text("priority").notNull().default("MEDIUM"), // LOW, MEDIUM, HIGH, URGENT
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Repair Order Parts model (pièces utilisées)
export const repairOrderParts = pgTable("repair_order_parts", {
  id: serial("id").primaryKey(),
  repairOrderId: integer("repair_order_id").notNull(),
  partCatalogId: integer("part_catalog_id").notNull(),
  stockItemId: integer("stock_item_id"),
  quantity: integer("quantity").notNull().default(1),
  origin: text("origin").notNull(), // NEW, REFURBISHED, CANNIBALIZED
  unitCost: real("unit_cost").notNull(),
  status: text("status").notNull().default("PENDING"), // PENDING, RESERVED, INSTALLED, CANCELLED
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// External Repairs model (réparations chez prestataire externe)
export const externalRepairs = pgTable("external_repairs", {
  id: serial("id").primaryKey(),
  repairOrderId: integer("repair_order_id").notNull().unique(),
  vendorId: integer("vendor_id").notNull(),
  quoteAmount: real("quote_amount"),
  quoteDocument: text("quote_document"), // URL to quote document
  quotedAt: timestamp("quoted_at"),
  approvedBy: integer("approved_by"), // Manager user ID
  approvedAt: timestamp("approved_at"),
  approved: boolean("approved"),
  rejectionReason: text("rejection_reason"),
  sentToVendorAt: timestamp("sent_to_vendor_at"),
  returnedAt: timestamp("returned_at"),
  invoiceAmount: real("invoice_amount"),
  invoiceDocument: text("invoice_document"),
  paymentStatus: text("payment_status").default("PENDING"), // PENDING, PAID, CANCELLED
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Data Wipe Proofs model
export const dataWipeProofs = pgTable("data_wipe_proofs", {
  id: serial("id").primaryKey(),
  repairOrderId: integer("repair_order_id").notNull().unique(),
  method: text("method").notNull(), // SOFTWARE_WIPE, PHYSICAL_DESTRUCTION, DEGAUSSING
  certificateUrl: text("certificate_url"),
  performedBy: text("performed_by"),
  performedAt: timestamp("performed_at").notNull(),
  verified: boolean("verified").notNull().default(false),
  verifiedBy: integer("verified_by"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Repair Documents model (justificatifs photos, factures, etc.)
export const repairDocuments = pgTable("repair_documents", {
  id: serial("id").primaryKey(),
  repairOrderId: integer("repair_order_id").notNull(),
  type: text("type").notNull(), // PHOTO, QUOTE, INVOICE, CERTIFICATE, OTHER
  title: text("title"),
  url: text("url").notNull(),
  uploadedBy: integer("uploaded_by"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

// Repair Updates model (timeline/historique)
export const repairUpdates = pgTable("repair_updates", {
  id: serial("id").primaryKey(),
  repairOrderId: integer("repair_order_id").notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  message: text("message"),
  meta: jsonb("meta"), // Additional metadata
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Session table for express-session PostgreSQL store
export const sessions = pgTable("sessions", {
  sid: text("sid").primaryKey(),
  sess: jsonb("sess").notNull(),
  expire: timestamp("expire").notNull(),
});

// Schemas Zod pour validation

export const warehouseInsertSchema = createInsertSchema(warehouses).omit({ id: true, createdAt: true });
export const vendorInsertSchema = createInsertSchema(vendors).omit({ id: true, createdAt: true });
export const partCatalogInsertSchema = createInsertSchema(partCatalog).omit({ id: true, createdAt: true });
export const stockItemInsertSchema = createInsertSchema(stockItems).omit({ id: true, updatedAt: true });

export const repairOrderInsertSchema = createInsertSchema(repairOrders).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true 
});

export const repairOrderPartInsertSchema = createInsertSchema(repairOrderParts).omit({ 
  id: true, 
  createdAt: true 
});

export const externalRepairInsertSchema = createInsertSchema(externalRepairs).omit({ 
  id: true, 
  createdAt: true 
});

export const dataWipeProofInsertSchema = createInsertSchema(dataWipeProofs).omit({ 
  id: true, 
  createdAt: true 
});

export const repairDocumentInsertSchema = createInsertSchema(repairDocuments).omit({ 
  id: true, 
  uploadedAt: true 
});

export const repairUpdateInsertSchema = createInsertSchema(repairUpdates).omit({ 
  id: true, 
  createdAt: true 
});

// Types d'export
export type Warehouse = typeof warehouses.$inferSelect;
export type WarehouseInsert = z.infer<typeof warehouseInsertSchema>;

export type Vendor = typeof vendors.$inferSelect;
export type VendorInsert = z.infer<typeof vendorInsertSchema>;

export type PartCatalog = typeof partCatalog.$inferSelect;
export type PartCatalogInsert = z.infer<typeof partCatalogInsertSchema>;

export type StockItem = typeof stockItems.$inferSelect;
export type StockItemInsert = z.infer<typeof stockItemInsertSchema>;

export type RepairOrder = typeof repairOrders.$inferSelect;
export type RepairOrderInsert = z.infer<typeof repairOrderInsertSchema>;

export type RepairOrderPart = typeof repairOrderParts.$inferSelect;
export type RepairOrderPartInsert = z.infer<typeof repairOrderPartInsertSchema>;

export type ExternalRepair = typeof externalRepairs.$inferSelect;
export type ExternalRepairInsert = z.infer<typeof externalRepairInsertSchema>;

export type DataWipeProof = typeof dataWipeProofs.$inferSelect;
export type DataWipeProofInsert = z.infer<typeof dataWipeProofInsertSchema>;

export type RepairDocument = typeof repairDocuments.$inferSelect;
export type RepairDocumentInsert = z.infer<typeof repairDocumentInsertSchema>;

export type RepairUpdate = typeof repairUpdates.$inferSelect;
export type RepairUpdateInsert = z.infer<typeof repairUpdateInsertSchema>;