import { 
  Brand, InsertBrand,
  Shop, InsertShop,
  PlanConfig, InsertPlanConfig,
  Subscription, InsertSubscription,
  User, InsertUser, 
  TradeIn, InsertTradeIn,
  Notification, InsertNotification,
  SupportTicket as OldSupportTicket, InsertSupportTicket as OldInsertSupportTicket,
  DevicePricing, InsertDevicePricing,
  RepairCost, InsertRepairCost,
  GradeDiscount, InsertGradeDiscount,
  CreditPackage, InsertCreditPackage,
  CreditTransaction, InsertCreditTransaction,
  PartnerInventory, InsertPartnerInventory,
  PriceRecommendation, InsertPriceRecommendation,
  MarketData, InsertMarketData,
  KpiConfig, InsertKpiConfig,
  PriceConfigRule, InsertPriceConfigRule,
  PromptConfig, InsertPromptConfig,
  TradeInEvent, InsertTradeInEvent,
  TradeInLogistics, InsertTradeInLogistics,
  WorkflowStepConfig, InsertWorkflowStepConfig,
  SystemConfig, InsertSystemConfig,
  ComponentInventory, InsertComponentInventory,
} from "../shared/schema";

import {
  SupportTicket, InsertTicket,
  TicketMessage, InsertTicketMessage,
  ChatSession, InsertChatSession,
  ChatMessage, InsertChatMessage
} from "../shared/support.schema";
import { hashPassword } from "./auth";
import session from "express-session";
import { db } from "./db";
import { brands, shops, planConfigs, subscriptions, users, tradeIns, tradeInEvents, tradeInLogistics, workflowStepConfig, creditPackages, kpiConfig, devicePricing, repairCosts, gradeDiscounts, sessions, systemConfig } from "@shared/schema";
import { eq, desc, like, and, or, gte, count, sql, not, inArray } from "drizzle-orm";
import connectPgSimple from "connect-pg-simple";

// Interface pour le stockage
export interface IStorage {
  // Session store
  sessionStore: session.Store;
  
  // Brand operations
  getBrand(id: number): Promise<Brand | undefined>;
  getAllBrands(): Promise<Brand[]>;
  createBrand(brand: InsertBrand): Promise<Brand>;
  updateBrand(id: number, brandData: Partial<Brand>): Promise<Brand | undefined>;
  deleteBrand(id: number): Promise<boolean>;
  getShopsByBrandId(brandId: number): Promise<Shop[]>;

  // Shop operations
  getShop(id: number): Promise<Shop | undefined>;
  getShopByStripeCustomerId(stripeCustomerId: string): Promise<Shop | undefined>;
  getAllShops(filters?: { query?: string; page?: number; limit?: number }): Promise<{ items: Shop[]; total: number }>;
  createShop(shop: InsertShop): Promise<Shop>;
  updateShop(id: number, shopData: Partial<Shop>): Promise<Shop | undefined>;
  deleteShop(id: number): Promise<boolean>;
  
  // Plan Config operations
  getPlanConfig(planId: string): Promise<PlanConfig | undefined>;
  getAllPlanConfigs(activeOnly?: boolean): Promise<PlanConfig[]>;
  createPlanConfig(planConfig: InsertPlanConfig): Promise<PlanConfig>;
  updatePlanConfig(id: number, planConfigData: Partial<PlanConfig>): Promise<PlanConfig | undefined>;
  
  // Subscription operations
  getSubscription(id: number): Promise<Subscription | undefined>;
  getAllSubscriptions(): Promise<Subscription[]>;
  getSubscriptionByShopId(shopId: number): Promise<Subscription | undefined>;
  createSubscription(subscription: InsertSubscription): Promise<Subscription>;
  updateSubscription(id: number, subscriptionData: Partial<Subscription>): Promise<Subscription | undefined>;
  
  // Subscription Usage Stats
  getShopUserCount(shopId: number): Promise<number>;
  getShopEvaluationCount(shopId: number, startDate?: Date): Promise<number>;
  
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByPasswordSetupToken(token: string): Promise<User | undefined>;
  getUsersByShopId(shopId: number, filters?: { role?: string; q?: string }): Promise<User[]>;
  getAllUsersForAdmin(filters?: { role?: string; q?: string }): Promise<User[]>;
  getAllUsersWithShops(): Promise<Array<{ shop: Shop | null; users: User[] }>>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, userData: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  
  // TradeIn operations
  getTradeIn(id: number): Promise<TradeIn | undefined>;
  getTradeInsByUserId(userId: number): Promise<TradeIn[]>;
  getTradeInsByStatus(status: string): Promise<TradeIn[]>;
  getTradeInsByShopId(shopId: number): Promise<TradeIn[]>;
  getTradeInsByBrandId(brandId: number): Promise<TradeIn[]>;
  getTradeInsByAssignedStores(shopIds: number[]): Promise<TradeIn[]>;
  getAllTradeIns(): Promise<TradeIn[]>; // Ajouter cette fonction
  createTradeIn(tradeIn: InsertTradeIn): Promise<TradeIn>;
  updateTradeIn(id: number, tradeInData: Partial<TradeIn>): Promise<TradeIn | undefined>;
  deleteTradeIn(id: number): Promise<boolean>;
  
  // Notification operations
  getNotifications(userId: number): Promise<Notification[]>;
  getNotification(id: number): Promise<Notification | undefined>;
  getUnreadNotificationsByUserId(userId: number): Promise<Notification[]>; // Ajouter cette fonction
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: number): Promise<Notification | undefined>;
  markAllNotificationsAsRead(userId: number): Promise<number>;
  
  // Support Ticket operations
  getSupportTicket(id: number): Promise<SupportTicket | undefined>;
  getSupportTicketsByUserId(userId: number): Promise<SupportTicket[]>;
  createSupportTicket(ticket: OldInsertSupportTicket): Promise<SupportTicket>;
  updateSupportTicket(id: number, ticketData: Partial<SupportTicket>): Promise<SupportTicket | undefined>;
  
  // DevicePricing operations
  getDevicePricing(id: number): Promise<DevicePricing | undefined>;
  getDevicePricingByModel(brand: string, model: string): Promise<DevicePricing | undefined>;
  getAllDevicePricing(): Promise<DevicePricing[]>;
  getBrandsModels(): Promise<Record<string, string[]>>;
  createDevicePricing(pricing: InsertDevicePricing): Promise<DevicePricing>;
  updateDevicePricing(id: number, pricingData: Partial<DevicePricing>): Promise<DevicePricing | undefined>;
  deleteDevicePricing(id: number): Promise<boolean>;

  // RepairCosts operations
  getRepairCosts(id: number): Promise<RepairCost | undefined>;
  getRepairCostsByModel(brand: string, model: string): Promise<RepairCost | undefined>;
  getAllRepairCosts(): Promise<RepairCost[]>;
  createRepairCost(repairCost: InsertRepairCost): Promise<RepairCost>;
  updateRepairCost(id: number, repairCostData: Partial<RepairCost>): Promise<RepairCost | undefined>;

  // GradeDiscounts operations
  getGradeDiscount(id: number): Promise<GradeDiscount | undefined>;
  getGradeDiscountByGrade(grade: string): Promise<GradeDiscount | undefined>;
  getAllGradeDiscounts(): Promise<GradeDiscount[]>;
  createGradeDiscount(gradeDiscount: InsertGradeDiscount): Promise<GradeDiscount>;
  updateGradeDiscount(id: number, gradeDiscountData: Partial<GradeDiscount>): Promise<GradeDiscount | undefined>;
  deleteGradeDiscount(id: number): Promise<boolean>;
  
  // Credit operations (User-level - deprecated)
  getCreditBalance(userId: number): Promise<number>;
  addCredits(userId: number, amount: number, sourceType: string, description?: string): Promise<number>;
  useCredits(userId: number, amount: number, tradeInId?: number, description?: string): Promise<number>;
  getCreditTransactions(userId: number): Promise<CreditTransaction[]>;
  getCreditPackages(): Promise<CreditPackage[]>;
  
  // Shop-level Credit operations (New)
  getShopCreditBalance(shopId: number): Promise<number>;
  addShopCredits(shopId: number, amount: number, sourceType: string, description?: string): Promise<number>;
  deductShopCredits(shopId: number, amount: number, userId?: number, description?: string): Promise<number>;
  
  // Partner Inventory operations
  getPartnerInventory(id: number): Promise<PartnerInventory | undefined>;
  getAllPartnerInventory(): Promise<PartnerInventory[]>;
  getPartnerInventoryByPartner(partnerId: string): Promise<PartnerInventory[]>;
  createPartnerInventory(inventory: InsertPartnerInventory): Promise<PartnerInventory>;
  updatePartnerInventory(id: number, inventoryData: Partial<PartnerInventory>): Promise<PartnerInventory | undefined>;
  deletePartnerInventory(id: number): Promise<boolean>;
  
  // Price Recommendations operations
  getPriceRecommendation(id: number): Promise<PriceRecommendation | undefined>;
  getAllPriceRecommendations(): Promise<PriceRecommendation[]>;
  getPriceRecommendationsByInventory(inventoryId: number): Promise<PriceRecommendation[]>;
  getPriceRecommendationsByUser(userId: number): Promise<PriceRecommendation[]>;
  createPriceRecommendation(recommendation: InsertPriceRecommendation): Promise<PriceRecommendation>;
  updatePriceRecommendation(id: number, recommendationData: Partial<PriceRecommendation>): Promise<PriceRecommendation | undefined>;
  updatePriceRecommendationStatus(id: number, status: string): Promise<PriceRecommendation | undefined>;
  deletePriceRecommendation(id: number): Promise<boolean>;
  
  // Market Data operations
  getMarketData(id: number): Promise<MarketData | undefined>;
  getAllMarketData(): Promise<MarketData[]>;
  getMarketDataByUser(userId: number): Promise<MarketData[]>;
  createMarketData(marketData: Partial<MarketData>): Promise<MarketData>;
  updateMarketData(id: number, marketData: Partial<MarketData>): Promise<MarketData | undefined>;
  deleteMarketData(id: number): Promise<boolean>;
  
  // KPI Config operations
  getKpiConfig(id: number): Promise<KpiConfig | undefined>;
  getKpiConfigByName(name: string): Promise<KpiConfig | undefined>;
  getAllKpiConfigs(): Promise<KpiConfig[]>;
  createKpiConfig(config: InsertKpiConfig): Promise<KpiConfig>;
  updateKpiConfig(id: number, config: Partial<KpiConfig>): Promise<KpiConfig | undefined>;
  deleteKpiConfig(id: number): Promise<boolean>;
  
  // Price Config Rules operations
  getPriceConfigRule(id: number): Promise<PriceConfigRule | undefined>;
  getAllPriceConfigRules(): Promise<PriceConfigRule[]>;
  createPriceConfigRule(rule: InsertPriceConfigRule): Promise<PriceConfigRule>;
  updatePriceConfigRule(id: number, ruleData: Partial<PriceConfigRule>): Promise<PriceConfigRule | undefined>;
  deletePriceConfigRule(id: number): Promise<boolean>;
  
  // Prompt Config operations
  getPromptConfig(id: number): Promise<PromptConfig | undefined>;
  getAllPromptConfigs(): Promise<PromptConfig[]>;
  getActivePromptConfig(): Promise<PromptConfig | undefined>;
  createPromptConfig(config: InsertPromptConfig): Promise<PromptConfig>;
  updatePromptConfig(id: number, configData: Partial<PromptConfig>): Promise<PromptConfig | undefined>;
  deletePromptConfig(id: number): Promise<boolean>;

  // Workflow Step Config operations
  getAllWorkflowSteps(): Promise<WorkflowStepConfig[]>;
  getWorkflowStep(stepId: string): Promise<WorkflowStepConfig | undefined>;

  // System Config operations
  getSystemConfig(key: string): Promise<SystemConfig | undefined>;
  getAllSystemConfig(): Promise<SystemConfig[]>;
  setSystemConfig(key: string, value: string, description?: string): Promise<SystemConfig>;
  deleteSystemConfig(key: string): Promise<boolean>;

  // Component Inventory operations
  getComponentInventory(id: number): Promise<ComponentInventory | undefined>;
  getAllComponentInventory(): Promise<ComponentInventory[]>;
  createComponentInventory(component: InsertComponentInventory): Promise<ComponentInventory>;
  updateComponentInventory(id: number, componentData: Partial<ComponentInventory>): Promise<ComponentInventory | undefined>;
  deleteComponentInventory(id: number): Promise<boolean>;
  updateWorkflowStep(stepId: string, stepData: Partial<WorkflowStepConfig>): Promise<WorkflowStepConfig | undefined>;
  getEnabledWorkflowSteps(): Promise<WorkflowStepConfig[]>;
  
  // Simple Pricing Rules operations
  getSimplePricingRules(): Promise<any>;
  saveSimplePricingRules(rules: any): Promise<void>;

  // Slack integration
  saveSlackThreadTs(sessionId: string, threadTs: string): Promise<void>;
  getSlackThreadTs(sessionId: string): Promise<string | undefined>;
  
  // TradeIn Events operations
  addTradeInEvent(event: InsertTradeInEvent): Promise<TradeInEvent>;
  listTradeInEvents(tradeInId: number): Promise<TradeInEvent[]>;
  
  // TradeIn Logistics operations
  getLogistics(tradeInId: number): Promise<TradeInLogistics | undefined>;
  upsertLogistics(logistics: InsertTradeInLogistics): Promise<TradeInLogistics>;
  appendCheckpoint(tradeInId: number, checkpoint: any): Promise<TradeInLogistics | undefined>;
  
  // Repair Module V1 operations
  // Warehouses
  getWarehouse(id: number): Promise<any | undefined>;
  getAllWarehouses(): Promise<any[]>;
  createWarehouse(warehouse: any): Promise<any>;
  
  // Vendors
  getVendor(id: number): Promise<any | undefined>;
  getAllVendors(): Promise<any[]>;
  createVendor(vendor: any): Promise<any>;
  
  // Part Catalog
  getPartCatalogById(id: number): Promise<any | undefined>;
  getAllPartCatalog(): Promise<any[]>;
  createPartCatalog(part: any): Promise<any>;
  
  // Stock Items
  getStockItemByPartAndWarehouse(partCatalogId: number, warehouseId: number): Promise<any | undefined>;
  reserveStock(stockItemId: number, quantity: number): Promise<void>;
  
  // Repair Orders
  getRepairOrderById(id: number): Promise<any | undefined>;
  getAllRepairOrders(): Promise<any[]>;
  createRepairOrder(order: any): Promise<any>;
  updateRepairOrder(id: number, orderData: any): Promise<any | undefined>;
  
  // Repair Order Parts
  getRepairOrderParts(repairOrderId: number): Promise<any[]>;
  createRepairOrderPart(part: any): Promise<any>;
  
  // External Repairs
  getExternalRepairByOrderId(repairOrderId: number): Promise<any | undefined>;
  createExternalRepair(repair: any): Promise<any>;
  updateExternalRepair(id: number, repairData: any): Promise<any | undefined>;
  
  // Data Wipe Proofs
  getDataWipeProof(repairOrderId: number): Promise<any | undefined>;
  createDataWipeProof(proof: any): Promise<any>;
  
  // Repair Documents
  getRepairDocuments(repairOrderId: number): Promise<any[]>;
  createRepairDocument(document: any): Promise<any>;
  
  // Repair Updates (Timeline)
  getRepairUpdates(repairOrderId: number): Promise<any[]>;
  createRepairUpdate(update: any): Promise<any>;
  
  // Trade-in helper
  getTradeInById(id: number): Promise<TradeIn | undefined>;
}

// Implémentation en mémoire pour le développement
export class MemStorage implements IStorage {
  private brands: Brand[] = [];
  private shops: Shop[] = [];
  private subscriptions: Subscription[] = [];
  private users: User[] = [];
  private tradeIns: TradeIn[] = [];
  private notifications: Notification[] = [];
  private supportTickets: SupportTicket[] = [];
  private devicePricings: DevicePricing[] = [];
  private repairCosts: RepairCost[] = [];
  private gradeDiscounts: GradeDiscount[] = [];
  private creditPackages: CreditPackage[] = [];
  private creditTransactions: CreditTransaction[] = [];
  private partnerInventory: PartnerInventory[] = [];
  private priceRecommendations: PriceRecommendation[] = [];
  private marketData: MarketData[] = [];
  private kpiConfigs: KpiConfig[] = [];
  private priceConfigRules: PriceConfigRule[] = [];
  private promptConfigs: PromptConfig[] = [];
  private workflowStepConfigs: WorkflowStepConfig[] = [];
  private systemConfigs: SystemConfig[] = [];
  private tradeInEvents: TradeInEvent[] = [];
  private tradeInLogistics: TradeInLogistics[] = [];
  private componentInventory: ComponentInventory[] = [];
  
  // Simple Pricing Rules storage
  private simplePricingRules: any = null;
  
  // Slack thread mapping (session ID -> Slack message timestamp)
  private slackThreads: Map<string, string> = new Map();
  
  // Repair Module V1 storage
  private warehouses: any[] = [];
  private vendors: any[] = [];
  private partCatalog: any[] = [];
  private stockItems: any[] = [];
  private repairOrders: any[] = [];
  private repairOrderParts: any[] = [];
  private externalRepairs: any[] = [];
  private dataWipeProofs: any[] = [];
  private repairDocuments: any[] = [];
  private repairUpdates: any[] = [];
  
  // Session store
  public sessionStore: session.Store;
  
  private nextId = {
    shop: 1,
    subscription: 1,
    user: 1,
    tradeIn: 1,
    notification: 1,
    supportTicket: 1,
    devicePricing: 1,
    repairCost: 1,
    gradeDiscount: 1,
    creditPackage: 1,
    creditTransaction: 1,
    partnerInventory: 1,
    priceRecommendation: 1,
    marketData: 1,
    kpiConfig: 1,
    priceConfigRules: 1,
    promptConfig: 1,
    workflowStepConfig: 1,
    systemConfig: 1,
    tradeInEvent: 1,
    tradeInLogistics: 1,
    componentInventory: 1,
    warehouse: 1,
    vendor: 1,
    partCatalog: 1,
    stockItem: 1,
    repairOrder: 1,
    repairOrderPart: 1,
    externalRepair: 1,
    dataWipeProof: 1,
    repairDocument: 1,
    repairUpdate: 1,
  };
  
  constructor() {
    // Create PostgreSQL session store with connection string from DATABASE_URL
    try {
      const PostgresSessionStore = connectPgSimple(session);
      
      const sessionConnStr = (process.env.DATABASE_URL || '').replace(
        /(@|\/)helium(\/|:|$)/g,
        (match, pre, post) => `${pre}172.31.116.4${post}`
      );
      this.sessionStore = new PostgresSessionStore({
        conString: sessionConnStr,
        tableName: 'sessions',
        createTableIfMissing: true
      });
      console.log('[Storage] PostgreSQL session store initialized successfully');
    } catch (error) {
      console.error('[Storage] Failed to initialize PostgreSQL session store:', error);
      throw error;
    }
    
    // Initialiser uniquement les configurations essentielles (pas de données de démo)
    this.seedCreditPackages();
    this.seedPricingData();
    this.seedKpiConfigs();
    this.seedPromptConfigs();
    this.seedWorkflowStepConfigs();
    this.seedRepairComponents();
  }
  
  // Initialisation des boutiques de test
  private seedShops() {
    // Créer une boutique de démonstration avec des crédits
    const demoShop = {
      name: "Boutique de Démonstration",
      address: "123 Rue de Test, 75001 Paris",
      phone: "+33 1 23 45 67 89",
      email: "demo@test.com",
      status: "active" as const,
      credits: 500, // Boutique avec des crédits pour tester l'accès sans abonnement
    };
    
    this.shops.push({
      id: this.nextId.shop++,
      ...demoShop,
      stripeCustomerId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Initialisation des utilisateurs de test
  private seedUsers() {
    const demoShopId = 1; // L'ID de la boutique de démonstration créée ci-dessus
    
    const testUsers = [
      {
        username: "admin",
        email: "admin@test.com",
        password: hashPassword("admin123"), // Simplified for debugging
        role: "admin",
        phone: "+33612345678",
        credits: 0, // Crédits maintenant au niveau boutique
        shopId: demoShopId,
      },
      {
        username: "manager",
        email: "manager@test.com",
        password: hashPassword("manager123"), // Simplified for debugging
        role: "mid_admin",
        phone: "+33698765432",
        credits: 0,
        shopId: demoShopId,
      },
      {
        username: "client",
        email: "client@test.com",
        password: hashPassword("client123"), // Simplified for debugging
        role: "client",
        phone: "+33601020304",
        credits: 0,
        shopId: demoShopId,
      }
    ];
    
    testUsers.forEach(user => {
      this.createUser(user);
    });
  }
  
  // Initialisation des forfaits de crédits
  private seedCreditPackages() {
    const packages = [
      {
        name: "Pack Démarrage",
        amount: 5,
        price: 1500, // 15€
        isActive: true,
      },
      {
        name: "Pack Standard",
        amount: 20,
        price: 5000, // 50€
        isActive: true,
      },
      {
        name: "Pack Premium",
        amount: 50,
        price: 10000, // 100€
        isActive: true,
      }
    ];
    
    packages.forEach(pkg => {
      this.creditPackages.push({
        name: pkg.name,
        credits: pkg.amount,
        price: pkg.price,
        active: pkg.isActive,
        description: null,
        id: this.nextId.creditPackage++,
        createdAt: new Date(),
      });
    });
  }

  // Initialisation des données de pricing
  // NOTE: Tables vides par défaut - TOUTES les données doivent être chargées via CSV uploads admin
  // Si l'appareil n'est pas dans la DB → afficher "appareil non disponible pour la reprise"
  private seedPricingData() {
    // Aucune donnée hardcodée - Les admins doivent uploader les CSVs pour:
    // - Prix de base des appareils (devicePricing)
    // - Coûts de réparation (repairCosts)  
    // - Décotes par grade (gradeDiscounts)
    
    // CRITICAL: Initialiser les règles de pricing avec batteryDiscountRate
    this.simplePricingRules = {
      cosmetic: [
        { grade: 'A', screenDiscount: 0, caseDiscount: 0, description: 'Excellent condition' },
        { grade: 'B', screenDiscount: 5, caseDiscount: 3, description: 'Good condition' },
        { grade: 'C', screenDiscount: 10, caseDiscount: 8, description: 'Fair condition' },
        { grade: 'D', screenDiscount: 15, caseDiscount: 12, description: 'Poor condition' }
      ],
      functional: [
        { grade: 'A', discount: 0, description: 'Fully functional' },
        { grade: 'B', discount: 5, description: 'Minor issues' },
        { grade: 'C', discount: 10, description: 'Moderate issues' },
        { grade: 'D', discount: 15, description: 'Major issues' }
      ],
      thresholds: [
        { component: 'Écran', threshold: 60, description: 'Screen damage threshold' },
        { component: 'Dos', threshold: 70, description: 'Back case damage threshold' }
      ],
      repairs: [
        { component: 'screen', cost: 500, description: 'Screen repair' },
        { component: 'battery', cost: 300, description: 'Battery replacement' },
        { component: 'back_glass', cost: 400, description: 'Back glass replacement' },
        { component: 'camera', cost: 350, description: 'Camera replacement' },
        { component: 'buttons', cost: 200, description: 'Button repair' }
      ],
      roundingInterval: 10,
      batteryDiscountRate: 0.7,  // 0.7% de décote par % manquant de batterie (Apple)
      samsungBatteryWeakDeduction: 500  // Décote fixe batterie faible Samsung (DHS)
    };
    
    console.log('[Storage] Tables de pricing initialisées (vides - nécessite CSV uploads admin)');
    console.log('[Storage] Règles de pricing simples initialisées avec batteryDiscountRate:', this.simplePricingRules.batteryDiscountRate);
  }

  // Initialisation des configurations KPI par défaut
  private seedKpiConfigs() {
    const defaultKpiConfigs = [
      {
        name: 'default',
        description: 'Configuration par défaut pour les calculs KPI',
        parameters: {
          stockPressureThreshold: 2.0,
          agingThresholdDays: 30,
          maxAgingPenalty: 0.15,
          baseStockPressureMultiplier: 0.10,
          sellThroughRateAdjustments: {
            excellent: { minRate: 0.8, priceAdjustment: 1.1 },
            good: { minRate: 0.5, priceAdjustment: 1.05 },
            average: { minRate: 0.3, priceAdjustment: 1.0 },
            poor: { minRate: 0.1, priceAdjustment: 0.95 },
            critical: { minRate: 0.0, priceAdjustment: 0.85 }
          },
          daysInStockAdjustments: {
            fresh: { maxDays: 7, priceAdjustment: 1.05 },
            recent: { maxDays: 15, priceAdjustment: 1.02 },
            standard: { maxDays: 30, priceAdjustment: 1.0 },
            aging: { maxDays: 60, priceAdjustment: 0.95 },
            stale: { maxDays: 999, priceAdjustment: 0.85 }
          }
        }
      }
    ];

    defaultKpiConfigs.forEach(config => {
      this.kpiConfigs.push({
        ...config,
        id: this.nextId.kpiConfig++,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    console.log('[Storage] Configuration KPI par défaut initialisée');
    
    // Initialiser des données de marché de test
    this.initializeTestMarketData();
  }
  
  // User operations
  async getUser(id: number): Promise<User | undefined> {
    return this.users.find(user => user.id === id);
  }
  
  async getUserByUsername(username: string): Promise<User | undefined> {
    return this.users.find(user => user.username === username);
  }
  
  async getUserByEmail(email: string): Promise<User | undefined> {
    return this.users.find(user => user.email === email);
  }

  async getUserByPasswordSetupToken(token: string): Promise<User | undefined> {
    return this.users.find(user => user.passwordSetupToken === token);
  }
  
  async createUser(userData: InsertUser): Promise<User> {
    const newUser: User = {
      id: this.nextId.user++,
      createdAt: new Date(),
      ...userData,
      phone: userData.phone || null,
      role: userData.role || "user",
      credits: userData.credits || 0,
      stripeCustomerId: null,
      buyerProfile: userData.buyerProfile || null,
    };
    
    this.users.push(newUser);
    return newUser;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const userIndex = this.users.findIndex(user => user.id === id);
    if (userIndex === -1) return undefined;
    
    const updatedUser = { ...this.users[userIndex], ...userData };
    this.users[userIndex] = updatedUser;
    
    return updatedUser;
  }
  
  async deleteUser(id: number): Promise<boolean> {
    const userIndex = this.users.findIndex(user => user.id === id);
    if (userIndex === -1) return false;
    
    this.users.splice(userIndex, 1);
    return true;
  }

  async getUsersByShopId(shopId: number, filters?: { role?: string; q?: string }): Promise<User[]> {
    let users = this.users.filter(user => user.shopId === shopId);
    
    if (filters?.role) {
      users = users.filter(user => user.role === filters.role);
    }
    
    if (filters?.q) {
      const query = filters.q.toLowerCase();
      users = users.filter(user => 
        user.username.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query)
      );
    }
    
    return users;
  }

  async getAllUsersForAdmin(filters?: { role?: string; q?: string }): Promise<User[]> {
    let result = this.users.filter(u => !['admin', 'global_admin'].includes(u.role));
    if (filters?.role) result = result.filter(u => u.role === filters.role);
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      result = result.filter(u => u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    }
    return result;
  }

  async getAllUsersWithShops(): Promise<Array<{ shop: Shop | null; users: User[] }>> {
    // Grouper les utilisateurs par shopId
    const usersByShop = new Map<number | null, User[]>();
    
    this.users.forEach(user => {
      const shopId = user.shopId;
      if (!usersByShop.has(shopId)) {
        usersByShop.set(shopId, []);
      }
      usersByShop.get(shopId)!.push(user);
    });
    
    // Créer le résultat: boutiques avec leurs utilisateurs
    const result: Array<{ shop: Shop | null; users: User[] }> = [];
    
    // Ajouter les boutiques avec leurs utilisateurs
    for (const shop of this.shops) {
      const shopUsers = usersByShop.get(shop.id) || [];
      result.push({ shop, users: shopUsers });
    }
    
    // Ajouter un groupe pour les utilisateurs sans boutique (global admins)
    const usersWithoutShop = usersByShop.get(null) || [];
    if (usersWithoutShop.length > 0) {
      result.unshift({ shop: null, users: usersWithoutShop });
    }
    
    return result;
  }
  
  // Brand operations (MemStorage)
  async getBrand(id: number): Promise<Brand | undefined> {
    return this.brands.find(b => b.id === id);
  }
  async getAllBrands(): Promise<Brand[]> {
    return [...this.brands];
  }
  async createBrand(brandData: InsertBrand): Promise<Brand> {
    const brand: Brand = { id: this.brands.length + 1, createdAt: new Date(), ...brandData };
    this.brands.push(brand);
    return brand;
  }
  async updateBrand(id: number, brandData: Partial<Brand>): Promise<Brand | undefined> {
    const idx = this.brands.findIndex(b => b.id === id);
    if (idx === -1) return undefined;
    this.brands[idx] = { ...this.brands[idx], ...brandData };
    return this.brands[idx];
  }
  async deleteBrand(id: number): Promise<boolean> {
    const idx = this.brands.findIndex(b => b.id === id);
    if (idx === -1) return false;
    this.brands.splice(idx, 1);
    return true;
  }
  async getShopsByBrandId(brandId: number): Promise<Shop[]> {
    return this.shops.filter(s => s.brandId === brandId);
  }

  // Shop operations
  async getShop(id: number): Promise<Shop | undefined> {
    return this.shops.find(shop => shop.id === id);
  }
  
  async getShopByStripeCustomerId(stripeCustomerId: string): Promise<Shop | undefined> {
    return this.shops.find(shop => shop.stripeCustomerId === stripeCustomerId);
  }
  
  async getAllShops(filters?: { query?: string; page?: number; limit?: number }): Promise<{ items: Shop[]; total: number }> {
    let items = [...this.shops];
    
    if (filters?.query) {
      const query = filters.query.toLowerCase();
      items = items.filter(shop => shop.name.toLowerCase().includes(query));
    }
    
    const total = items.length;
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    const offset = (page - 1) * limit;
    
    items = items.slice(offset, offset + limit);
    
    return { items, total };
  }
  
  async createShop(shopData: InsertShop): Promise<Shop> {
    const newShop: Shop = {
      id: this.nextId.shop++,
      createdAt: new Date(),
      updatedAt: new Date(),
      status: 'active',
      ...shopData,
    };
    
    this.shops.push(newShop);
    return newShop;
  }
  
  async updateShop(id: number, shopData: Partial<Shop>): Promise<Shop | undefined> {
    const shopIndex = this.shops.findIndex(shop => shop.id === id);
    if (shopIndex === -1) return undefined;
    
    const updatedShop = { 
      ...this.shops[shopIndex], 
      ...shopData,
      updatedAt: new Date(),
    };
    this.shops[shopIndex] = updatedShop;
    
    return updatedShop;
  }

  async deleteShop(id: number): Promise<boolean> {
    const idx = this.shops.findIndex(s => s.id === id);
    if (idx === -1) return false;
    this.shops.splice(idx, 1);
    return true;
  }
  
  // Plan Config operations (stubs - not used in memory storage)
  async getPlanConfig(planId: string): Promise<PlanConfig | undefined> {
    return undefined;
  }

  async getAllPlanConfigs(activeOnly: boolean = false): Promise<PlanConfig[]> {
    return [];
  }

  async createPlanConfig(planConfig: InsertPlanConfig): Promise<PlanConfig> {
    throw new Error('PlanConfig operations not supported in memory storage');
  }

  async updatePlanConfig(id: number, planConfigData: Partial<PlanConfig>): Promise<PlanConfig | undefined> {
    return undefined;
  }
  
  // Subscription operations
  async getSubscription(id: number): Promise<Subscription | undefined> {
    return this.subscriptions.find(subscription => subscription.id === id);
  }
  
  async getAllSubscriptions(): Promise<Subscription[]> {
    return [...this.subscriptions];
  }
  
  async getSubscriptionByShopId(shopId: number): Promise<Subscription | undefined> {
    return this.subscriptions.find(subscription => subscription.shopId === shopId);
  }
  
  async createSubscription(subscriptionData: InsertSubscription): Promise<Subscription> {
    const newSubscription: Subscription = {
      id: this.nextId.subscription++,
      createdAt: new Date(),
      updatedAt: new Date(),
      startDate: new Date(),
      ...subscriptionData,
      endDate: subscriptionData.endDate || null,
      renewalDate: subscriptionData.renewalDate || null,
      graceUntil: subscriptionData.graceUntil || null,
      meta: subscriptionData.meta || null,
    };
    
    this.subscriptions.push(newSubscription);
    return newSubscription;
  }
  
  async updateSubscription(id: number, subscriptionData: Partial<Subscription>): Promise<Subscription | undefined> {
    const subscriptionIndex = this.subscriptions.findIndex(subscription => subscription.id === id);
    if (subscriptionIndex === -1) return undefined;
    
    const updatedSubscription = { 
      ...this.subscriptions[subscriptionIndex], 
      ...subscriptionData,
      updatedAt: new Date(),
    };
    this.subscriptions[subscriptionIndex] = updatedSubscription;
    
    return updatedSubscription;
  }
  
  // Subscription Usage Stats (stubs for memory storage)
  async getShopUserCount(shopId: number): Promise<number> {
    return this.users.filter(u => u.shopId === shopId).length;
  }

  async getShopEvaluationCount(shopId: number, startDate?: Date): Promise<number> {
    const shopUsers = this.users.filter(u => u.shopId === shopId);
    const shopUserIds = shopUsers.map(u => u.id);
    let evaluations = this.tradeIns.filter(t => shopUserIds.includes(t.userId));
    
    if (startDate) {
      evaluations = evaluations.filter(t => t.createdAt && t.createdAt >= startDate);
    }
    
    return evaluations.length;
  }
  
  // TradeIn operations
  async getTradeIn(id: number): Promise<TradeIn | undefined> {
    return this.tradeIns.find(tradeIn => tradeIn.id === id);
  }
  
  async getTradeInsByUserId(userId: number): Promise<TradeIn[]> {
    return this.tradeIns.filter(tradeIn => tradeIn.userId === userId);
  }
  
  async getTradeInsByStatus(status: string): Promise<TradeIn[]> {
    return this.tradeIns.filter(tradeIn => tradeIn.status === status);
  }

  async getTradeInsByShopId(shopId: number): Promise<TradeIn[]> {
    // Get all users from this shop
    const shopUsers = this.users.filter(u => u.shopId === shopId);
    const shopUserIds = shopUsers.map(u => u.id);
    // Return trade-ins created by users from this shop
    return this.tradeIns.filter(tradeIn => shopUserIds.includes(tradeIn.userId));
  }

  async getTradeInsByAssignedStores(shopIds: number[]): Promise<TradeIn[]> {
    if (shopIds.length === 0) return [];
    const shopUsers = this.users.filter(u => u.shopId !== null && shopIds.includes(u.shopId as number));
    const userIds = shopUsers.map(u => u.id);
    return this.tradeIns.filter(t => userIds.includes(t.userId));
  }

  async getTradeInsByBrandId(brandId: number): Promise<TradeIn[]> {
    const brandShops = await this.getShopsByBrandId(brandId);
    const brandShopIds = brandShops.map(s => s.id);
    const brandUsers = this.users.filter(u => u.shopId !== null && brandShopIds.includes(u.shopId as number));
    const userIds = brandUsers.map(u => u.id);
    return this.tradeIns.filter(t => userIds.includes(t.userId));
  }
  
  async getAllTradeIns(): Promise<TradeIn[]> {
    return [...this.tradeIns];
  }
  
  async createTradeIn(tradeInData: InsertTradeIn): Promise<TradeIn> {
    const newTradeIn: TradeIn = {
      id: this.nextId.tradeIn++,
      createdAt: new Date(),
      updatedAt: new Date(),
      status: tradeInData.status || 'pending',
      processingMode: tradeInData.processingMode || 'admin_validation',
      ...tradeInData,
      deviceStorage: tradeInData.deviceStorage || null,
      deviceCondition: tradeInData.deviceCondition || null,
      deviceDescription: tradeInData.deviceDescription || null,
      evaluationNotes: tradeInData.evaluationNotes || null,
      contractUrl: tradeInData.contractUrl || null,
      serialNumber: tradeInData.serialNumber || null,
      photoUrl: tradeInData.photoUrl || null,
      ocrResults: tradeInData.ocrResults || null,
      featureChecklist: tradeInData.featureChecklist || null,
      evaluationValue: tradeInData.evaluationValue || null,
      documentUrl: tradeInData.documentUrl || null,
      signature: tradeInData.signature || null,
      adminComment: tradeInData.adminComment || null,
      diagnosticVideoUrl: tradeInData.diagnosticVideoUrl || null,
      diagnosticScore: tradeInData.diagnosticScore || null,
      diagnosticCode: tradeInData.diagnosticCode || null,
      diagnosticCodeExpiry: tradeInData.diagnosticCodeExpiry || null,
      inventoryLocation: tradeInData.inventoryLocation || null,
      inventoryStatus: tradeInData.inventoryStatus || "received",
      needsRepair: tradeInData.needsRepair || false,
      repairDetails: tradeInData.repairDetails || null,
      repairCost: tradeInData.repairCost || null,
      repairComponents: tradeInData.repairComponents || null,
      customerInfo: tradeInData.customerInfo || null,
    };
    
    this.tradeIns.push(newTradeIn);
    return newTradeIn;
  }
  
  async updateTradeIn(id: number, tradeInData: Partial<TradeIn>): Promise<TradeIn | undefined> {
    const tradeInIndex = this.tradeIns.findIndex(tradeIn => tradeIn.id === id);
    if (tradeInIndex === -1) return undefined;
    
    const updatedTradeIn = { 
      ...this.tradeIns[tradeInIndex], 
      ...tradeInData,
      updatedAt: new Date(),
    };
    this.tradeIns[tradeInIndex] = updatedTradeIn;
    
    return updatedTradeIn;
  }
  
  async deleteTradeIn(id: number): Promise<boolean> {
    const tradeInIndex = this.tradeIns.findIndex(tradeIn => tradeIn.id === id);
    if (tradeInIndex === -1) return false;
    
    this.tradeIns.splice(tradeInIndex, 1);
    return true;
  }
  
  // Notification operations
  async getNotifications(userId: number): Promise<Notification[]> {
    return this.notifications.filter(notification => notification.userId === userId);
  }
  
  async getNotification(id: number): Promise<Notification | undefined> {
    return this.notifications.find(notification => notification.id === id);
  }
  
  async getUnreadNotificationsByUserId(userId: number): Promise<Notification[]> {
    return this.notifications.filter(notification => notification.userId === userId && !notification.read);
  }
  
  async createNotification(notificationData: InsertNotification): Promise<Notification> {
    const newNotification: Notification = {
      id: this.nextId.notification++,
      createdAt: new Date(),
      read: false,
      ...notificationData,
      tradeInId: notificationData.tradeInId || null,
      type: notificationData.type || null,
      title: notificationData.title || null,
      iconName: notificationData.iconName || null,
      priority: notificationData.priority || null,
    };
    
    this.notifications.push(newNotification);
    return newNotification;
  }
  
  async markNotificationAsRead(id: number): Promise<Notification | undefined> {
    const notificationIndex = this.notifications.findIndex(notification => notification.id === id);
    if (notificationIndex === -1) return undefined;
    
    const updatedNotification = { ...this.notifications[notificationIndex], read: true };
    this.notifications[notificationIndex] = updatedNotification;
    
    return updatedNotification;
  }
  
  async markAllNotificationsAsRead(userId: number): Promise<number> {
    let count = 0;
    
    for (let i = 0; i < this.notifications.length; i++) {
      if (this.notifications[i].userId === userId && !this.notifications[i].read) {
        this.notifications[i].read = true;
        count++;
      }
    }
    
    return count;
  }
  
  // Support Ticket operations
  async getSupportTicket(id: number): Promise<SupportTicket | undefined> {
    return this.supportTickets.find(ticket => ticket.id === id);
  }
  
  async getSupportTicketsByUserId(userId: number): Promise<SupportTicket[]> {
    return this.supportTickets.filter(ticket => ticket.userId === userId);
  }
  
  async createSupportTicket(ticketData: OldInsertSupportTicket): Promise<SupportTicket> {
    const newTicket: SupportTicket = {
      id: this.nextId.supportTicket++,
      userId: ticketData.userId,
      subject: ticketData.subject,
      description: ticketData.message,
      status: (ticketData.status as any) || "open",
      priority: (ticketData.priority as any) || "medium",
      closedAt: null,
      assignedTo: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this.supportTickets.push(newTicket);
    return newTicket;
  }
  
  async updateSupportTicket(id: number, ticketData: Partial<SupportTicket>): Promise<SupportTicket | undefined> {
    const ticketIndex = this.supportTickets.findIndex(ticket => ticket.id === id);
    if (ticketIndex === -1) return undefined;
    
    const updatedTicket = { 
      ...this.supportTickets[ticketIndex], 
      ...ticketData,
      updatedAt: new Date(),
    };
    this.supportTickets[ticketIndex] = updatedTicket;
    
    return updatedTicket;
  }
  
  // DevicePricing operations
  async getDevicePricing(id: number): Promise<DevicePricing | undefined> {
    return this.devicePricings.find(pricing => pricing.id === id);
  }
  
  async getDevicePricingByModel(brand: string, model: string): Promise<DevicePricing | undefined> {
    return this.devicePricings.find(pricing => pricing.brand === brand && pricing.model === model);
  }
  
  async createDevicePricing(pricingData: InsertDevicePricing): Promise<DevicePricing> {
    const newPricing: DevicePricing = {
      id: this.nextId.devicePricing++,
      deviceType: pricingData.deviceType,
      brand: pricingData.brand,
      model: pricingData.model,
      basePrice: pricingData.basePrice,
      storageUpcharges: pricingData.storageUpcharges || {},
      colorUpcharges: pricingData.colorUpcharges || {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this.devicePricings.push(newPricing);
    return newPricing;
  }
  
  async updateDevicePricing(id: number, pricingData: Partial<DevicePricing>): Promise<DevicePricing | undefined> {
    const pricingIndex = this.devicePricings.findIndex(pricing => pricing.id === id);
    if (pricingIndex === -1) return undefined;
    
    const updatedPricing = { 
      ...this.devicePricings[pricingIndex], 
      ...pricingData,
      updatedAt: new Date(),
    };
    this.devicePricings[pricingIndex] = updatedPricing;
    
    return updatedPricing;
  }

  async deleteDevicePricing(id: number): Promise<boolean> {
    const pricingIndex = this.devicePricings.findIndex(pricing => pricing.id === id);
    if (pricingIndex === -1) return false;
    
    this.devicePricings.splice(pricingIndex, 1);
    return true;
  }

  async getAllDevicePricing(): Promise<DevicePricing[]> {
    return [...this.devicePricings];
  }

  async getBrandsModels(): Promise<Record<string, string[]>> {
    const groupedByBrand: Record<string, string[]> = {};
    const seenModels = new Set<string>();
    for (const pricing of this.devicePricings) {
      const brand = pricing.brand.toLowerCase();
      const model = pricing.model.toLowerCase();
      const key = `${brand}|${model}`;
      
      if (!groupedByBrand[brand]) {
        groupedByBrand[brand] = [];
      }
      
      if (!seenModels.has(key)) {
        groupedByBrand[brand].push(model);
        seenModels.add(key);
      }
    }
    
    // Sort models within each brand
    Object.keys(groupedByBrand).forEach(brand => {
      groupedByBrand[brand].sort();
    });
    
    return groupedByBrand;
  }

  // RepairCosts operations
  async getRepairCosts(id: number): Promise<RepairCost | undefined> {
    return this.repairCosts.find(r => r.id === id);
  }

  async getRepairCostsByModel(brand: string, model: string): Promise<RepairCost | undefined> {
    return this.repairCosts.find(r => r.brand === brand && r.model === model);
  }

  async getAllRepairCosts(): Promise<RepairCost[]> {
    return [...this.repairCosts];
  }

  async createRepairCost(repairCostData: InsertRepairCost): Promise<RepairCost> {
    const newRepairCost: RepairCost = {
      id: this.nextId.repairCost++,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...repairCostData,
    };
    
    this.repairCosts.push(newRepairCost);
    return newRepairCost;
  }

  async updateRepairCost(id: number, repairCostData: Partial<RepairCost>): Promise<RepairCost | undefined> {
    const repairCostIndex = this.repairCosts.findIndex(r => r.id === id);
    if (repairCostIndex === -1) return undefined;
    
    const updatedRepairCost = { 
      ...this.repairCosts[repairCostIndex], 
      ...repairCostData,
      updatedAt: new Date(),
    };
    this.repairCosts[repairCostIndex] = updatedRepairCost;
    
    return updatedRepairCost;
  }

  // GradeDiscounts operations
  async getGradeDiscount(id: number): Promise<GradeDiscount | undefined> {
    return this.gradeDiscounts.find(g => g.id === id);
  }

  async getGradeDiscountByGrade(grade: string): Promise<GradeDiscount | undefined> {
    return this.gradeDiscounts.find(g => g.grade === grade);
  }

  async getAllGradeDiscounts(): Promise<GradeDiscount[]> {
    return [...this.gradeDiscounts];
  }

  async createGradeDiscount(gradeDiscountData: InsertGradeDiscount): Promise<GradeDiscount> {
    const newGradeDiscount: GradeDiscount = {
      id: this.nextId.gradeDiscount++,
      type: gradeDiscountData.type,
      grade: gradeDiscountData.grade,
      discountPercentage: gradeDiscountData.discountPercentage,
      description: gradeDiscountData.description || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this.gradeDiscounts.push(newGradeDiscount);
    return newGradeDiscount;
  }

  async updateGradeDiscount(id: number, gradeDiscountData: Partial<GradeDiscount>): Promise<GradeDiscount | undefined> {
    const gradeDiscountIndex = this.gradeDiscounts.findIndex(g => g.id === id);
    if (gradeDiscountIndex === -1) return undefined;
    
    const updatedGradeDiscount = { 
      ...this.gradeDiscounts[gradeDiscountIndex], 
      ...gradeDiscountData,
      updatedAt: new Date(),
    };
    this.gradeDiscounts[gradeDiscountIndex] = updatedGradeDiscount;
    
    return updatedGradeDiscount;
  }

  async deleteGradeDiscount(id: number): Promise<boolean> {
    const index = this.gradeDiscounts.findIndex(g => g.id === id);
    if (index === -1) return false;
    this.gradeDiscounts.splice(index, 1);
    return true;
  }
  
  // Credit operations
  async getCreditBalance(userId: number): Promise<number> {
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");
    return user.credits;
  }
  
  async addCredits(userId: number, amount: number, sourceType: string, description?: string): Promise<number> {
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");
    
    const newBalance = user.credits + amount;
    
    // Mettre à jour le solde utilisateur
    await this.updateUser(userId, { credits: newBalance });
    
    // Enregistrer la transaction
    const transaction: CreditTransaction = {
      id: this.nextId.creditTransaction++,
      userId,
      amount,
      type: sourceType,
      description: description || `Added ${amount} credits (${sourceType})`,
      balanceAfter: newBalance,
      sourceType: sourceType,
      tradeInId: null,
      createdAt: new Date(),
    };
    
    this.creditTransactions.push(transaction);
    
    return newBalance;
  }
  
  async useCredits(userId: number, amount: number, tradeInId?: number, description?: string): Promise<number> {
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");
    
    if (user.credits < amount) {
      throw new Error("Insufficient credits");
    }
    
    const newBalance = user.credits - amount;
    
    // Mettre à jour le solde utilisateur
    await this.updateUser(userId, { credits: newBalance });
    
    // Enregistrer la transaction
    const transaction: CreditTransaction = {
      id: this.nextId.creditTransaction++,
      userId,
      amount: -amount, // Montant négatif pour utilisation
      type: "usage",
      description: description || `Used ${amount} credits`,
      balanceAfter: newBalance,
      sourceType: "usage",
      tradeInId: tradeInId || null,
      createdAt: new Date(),
    };
    
    this.creditTransactions.push(transaction);
    
    return newBalance;
  }
  
  async getCreditTransactions(userId: number): Promise<CreditTransaction[]> {
    return this.creditTransactions
      .filter(transaction => transaction.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)); // Du plus récent au plus ancien
  }
  
  async getCreditPackages(): Promise<CreditPackage[]> {
    return this.creditPackages.filter(pkg => pkg.active);
  }
  
  // Shop-level Credit operations
  async getShopCreditBalance(shopId: number): Promise<number> {
    const shop = await this.getShop(shopId);
    if (!shop) throw new Error("Shop not found");
    return shop.credits || 0;
  }
  
  async addShopCredits(shopId: number, amount: number, sourceType: string, description?: string): Promise<number> {
    const shop = await this.getShop(shopId);
    if (!shop) throw new Error("Shop not found");
    
    const newBalance = (shop.credits || 0) + amount;
    await this.updateShop(shopId, { credits: newBalance });
    
    return newBalance;
  }
  
  async deductShopCredits(shopId: number, amount: number, userId?: number, description?: string): Promise<number> {
    const shop = await this.getShop(shopId);
    if (!shop) throw new Error("Shop not found");
    
    const currentBalance = shop.credits || 0;
    if (currentBalance < amount) {
      throw new Error("Insufficient shop credits");
    }
    
    const newBalance = currentBalance - amount;
    await this.updateShop(shopId, { credits: newBalance });
    
    // If userId is provided, increment their creditsUsed counter
    if (userId) {
      const user = this.users.find(u => u.id === userId);
      if (user) {
        user.creditsUsed = (user.creditsUsed || 0) + amount;
      }
    }
    
    return newBalance;
  }

  // Partner Inventory operations
  async getPartnerInventory(id: number): Promise<PartnerInventory | undefined> {
    return this.partnerInventory.find(inventory => inventory.id === id);
  }

  async getAllPartnerInventory(): Promise<PartnerInventory[]> {
    return [...this.partnerInventory];
  }

  async getPartnerInventoryByPartner(partnerId: string): Promise<PartnerInventory[]> {
    return this.partnerInventory.filter(inventory => inventory.partnerId === partnerId);
  }

  async createPartnerInventory(inventory: InsertPartnerInventory): Promise<PartnerInventory> {
    const newInventory: PartnerInventory = {
      id: this.nextId.partnerInventory++,
      partnerId: inventory.partnerId,
      partnerName: inventory.partnerName,
      deviceType: inventory.deviceType,
      brand: inventory.brand,
      model: inventory.model,
      storage: inventory.storage || null,
      color: inventory.color || null,
      condition: inventory.condition,
      quantity: inventory.quantity || 0,
      currentPrice: inventory.currentPrice || null,
      costPrice: inventory.costPrice || null,
      targetMargin: inventory.targetMargin || null,
      rotationDays: inventory.rotationDays || null,
      location: inventory.location || null,
      notes: inventory.notes || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.partnerInventory.push(newInventory);
    return newInventory;
  }

  async updatePartnerInventory(id: number, inventoryData: Partial<PartnerInventory>): Promise<PartnerInventory | undefined> {
    const index = this.partnerInventory.findIndex(inventory => inventory.id === id);
    if (index === -1) return undefined;

    this.partnerInventory[index] = {
      ...this.partnerInventory[index],
      ...inventoryData,
      updatedAt: new Date(),
    };
    return this.partnerInventory[index];
  }

  async deletePartnerInventory(id: number): Promise<boolean> {
    const index = this.partnerInventory.findIndex(inventory => inventory.id === id);
    if (index === -1) return false;
    this.partnerInventory.splice(index, 1);
    return true;
  }

  // Component Inventory operations
  async getComponentInventory(id: number): Promise<ComponentInventory | undefined> {
    return this.componentInventory.find(component => component.id === id);
  }

  async getAllComponentInventory(): Promise<ComponentInventory[]> {
    return [...this.componentInventory];
  }

  async createComponentInventory(component: InsertComponentInventory): Promise<ComponentInventory> {
    const newComponent: ComponentInventory = {
      id: this.nextId.componentInventory++,
      componentType: component.componentType,
      componentName: component.componentName,
      compatibleModels: component.compatibleModels || [],
      category: component.category || 'repair',
      quantity: component.quantity || 0,
      quantityAvailable: component.quantityAvailable || 0,
      unitCost: component.unitCost,
      sellingPrice: component.sellingPrice || null,
      supplier: component.supplier || null,
      supplierRef: component.supplierRef || null,
      minStock: component.minStock || 5,
      maxStock: component.maxStock || 50,
      location: component.location || null,
      carbonFootprint: component.carbonFootprint || 0,
      carbonFootprintUnit: component.carbonFootprintUnit || 'kg_co2',
      isRecycled: component.isRecycled || false,
      qualityGrade: component.qualityGrade || 'A',
      warranty: component.warranty || 90,
      notes: component.notes || null,
      isActive: component.isActive !== undefined ? component.isActive : true,
      lastRestockDate: component.lastRestockDate || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.componentInventory.push(newComponent);
    return newComponent;
  }

  async updateComponentInventory(id: number, componentData: Partial<ComponentInventory>): Promise<ComponentInventory | undefined> {
    const index = this.componentInventory.findIndex(component => component.id === id);
    if (index === -1) return undefined;

    this.componentInventory[index] = {
      ...this.componentInventory[index],
      ...componentData,
      updatedAt: new Date(),
    };
    return this.componentInventory[index];
  }

  async deleteComponentInventory(id: number): Promise<boolean> {
    const index = this.componentInventory.findIndex(component => component.id === id);
    if (index === -1) return false;
    this.componentInventory.splice(index, 1);
    return true;
  }

  // Price Recommendations operations
  async getPriceRecommendation(id: number): Promise<PriceRecommendation | undefined> {
    return this.priceRecommendations.find(recommendation => recommendation.id === id);
  }

  async getAllPriceRecommendations(): Promise<PriceRecommendation[]> {
    return [...this.priceRecommendations];
  }

  async getPriceRecommendationsByInventory(inventoryId: number): Promise<PriceRecommendation[]> {
    return this.priceRecommendations.filter(recommendation => recommendation.inventoryId === inventoryId);
  }

  async getPriceRecommendationsByUser(userId: number): Promise<PriceRecommendation[]> {
    // Récupérer d'abord les IDs des données de marché de cet utilisateur
    const userMarketDataIds = this.marketData
      .filter(data => data.userId === userId)
      .map(data => data.id);
    
    // Filtrer les recommandations basées sur ces données de marché
    return this.priceRecommendations.filter(recommendation => 
      recommendation.marketDataId && userMarketDataIds.includes(recommendation.marketDataId)
    );
  }

  async createPriceRecommendation(recommendation: InsertPriceRecommendation): Promise<PriceRecommendation> {
    const newRecommendation: PriceRecommendation = {
      id: this.nextId.priceRecommendation++,
      status: recommendation.status || 'pending',
      currentPrice: recommendation.currentPrice || null,
      marketDataId: recommendation.marketDataId || null,
      inventoryId: recommendation.inventoryId || null,
      recommendationType: recommendation.recommendationType,
      recommendedPrice: recommendation.recommendedPrice,
      confidence: recommendation.confidence || null,
      factors: recommendation.factors || null,
      reasoning: recommendation.reasoning || null,
      appliedAt: recommendation.appliedAt || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.priceRecommendations.push(newRecommendation);
    return newRecommendation;
  }

  async updatePriceRecommendation(id: number, recommendationData: Partial<PriceRecommendation>): Promise<PriceRecommendation | undefined> {
    const index = this.priceRecommendations.findIndex(recommendation => recommendation.id === id);
    if (index === -1) return undefined;

    this.priceRecommendations[index] = {
      ...this.priceRecommendations[index],
      ...recommendationData,
      updatedAt: new Date(),
    };
    return this.priceRecommendations[index];
  }

  async updatePriceRecommendationStatus(id: number, status: string): Promise<PriceRecommendation | undefined> {
    const index = this.priceRecommendations.findIndex(recommendation => recommendation.id === id);
    if (index === -1) return undefined;

    this.priceRecommendations[index] = {
      ...this.priceRecommendations[index],
      status,
      updatedAt: new Date(),
      appliedAt: status === 'approved' ? new Date() : null,
    };
    return this.priceRecommendations[index];
  }

  async deletePriceRecommendation(id: number): Promise<boolean> {
    const index = this.priceRecommendations.findIndex(recommendation => recommendation.id === id);
    if (index === -1) return false;
    this.priceRecommendations.splice(index, 1);
    return true;
  }

  // Market Data operations
  async getMarketData(id: number): Promise<MarketData | undefined> {
    return this.marketData.find(data => data.id === id);
  }

  async getAllMarketData(): Promise<MarketData[]> {
    return [...this.marketData];
  }

  async getMarketDataByUser(userId: number): Promise<MarketData[]> {
    return this.marketData.filter(data => data.userId === userId);
  }

  async createMarketData(marketData: Partial<MarketData>): Promise<MarketData> {
    const newMarketData: MarketData = {
      id: this.nextId.marketData++,
      userId: marketData.userId!,
      deviceModel: marketData.deviceModel!,
      storage: marketData.storage!,
      quantityInStock: marketData.quantityInStock!,
      resalePrice: marketData.resalePrice!,
      sellThroughRate: marketData.sellThroughRate!,
      daysInStock: marketData.daysInStock!,
      stockPressureRatio: marketData.stockPressureRatio || null,
      agingPenalty: marketData.agingPenalty || 0,
      recommendedBuybackPrice: marketData.recommendedBuybackPrice || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.marketData.push(newMarketData);
    return newMarketData;
  }

  async updateMarketData(id: number, marketData: Partial<MarketData>): Promise<MarketData | undefined> {
    const index = this.marketData.findIndex(data => data.id === id);
    if (index === -1) return undefined;

    this.marketData[index] = {
      ...this.marketData[index],
      ...marketData,
      updatedAt: new Date(),
    };
    return this.marketData[index];
  }

  async deleteMarketData(id: number): Promise<boolean> {
    const index = this.marketData.findIndex(data => data.id === id);
    if (index === -1) return false;
    this.marketData.splice(index, 1);
    return true;
  }

  // KPI Config operations
  async getKpiConfig(id: number): Promise<KpiConfig | undefined> {
    return this.kpiConfigs.find(config => config.id === id);
  }

  async getKpiConfigByName(name: string): Promise<KpiConfig | undefined> {
    return this.kpiConfigs.find(config => config.name === name);
  }

  async getAllKpiConfigs(): Promise<KpiConfig[]> {
    return [...this.kpiConfigs];
  }

  async createKpiConfig(config: InsertKpiConfig): Promise<KpiConfig> {
    const newConfig: KpiConfig = {
      id: this.nextId.kpiConfig++,
      name: config.name,
      description: config.description || null,
      parameters: {
        configName: config.name,
        stockPressureThresholds: {
          "low": { "min": 0, "max": 2, "discount": 0 },
          "medium": { "min": 2, "max": 4, "discount": 0.05 },
          "high": { "min": 4, "max": 999, "discount": 0.15 }
        },
        agingPenaltyRules: {
          "30": 0.02,
          "60": 0.05,
          "90": 0.10,
          "120": 0.20
        },
        baseProfitMargin: 0.30,
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.kpiConfigs.push(newConfig);
    return newConfig;
  }

  async updateKpiConfig(id: number, config: Partial<KpiConfig>): Promise<KpiConfig | undefined> {
    const index = this.kpiConfigs.findIndex(cfg => cfg.id === id);
    if (index === -1) return undefined;

    this.kpiConfigs[index] = {
      ...this.kpiConfigs[index],
      ...config,
      updatedAt: new Date(),
    };
    return this.kpiConfigs[index];
  }

  async deleteKpiConfig(id: number): Promise<boolean> {
    const index = this.kpiConfigs.findIndex(config => config.id === id);
    if (index === -1) return false;
    this.kpiConfigs.splice(index, 1);
    return true;
  }

  // Price Config Rules operations
  async getPriceConfigRule(id: number): Promise<PriceConfigRule | undefined> {
    return this.priceConfigRules.find(rule => rule.id === id);
  }

  async getAllPriceConfigRules(): Promise<PriceConfigRule[]> {
    return this.priceConfigRules.sort((a, b) => (a.priority || 0) - (b.priority || 0));
  }

  async createPriceConfigRule(ruleData: InsertPriceConfigRule): Promise<PriceConfigRule> {
    const newRule: PriceConfigRule = {
      id: this.nextId.priceConfigRules++,
      name: ruleData.name,
      description: ruleData.description || null,
      priority: ruleData.priority || null,
      sellThroughRateMin: ruleData.sellThroughRateMin,
      sellThroughRateMax: ruleData.sellThroughRateMax || null,
      daysInStockMin: ruleData.daysInStockMin,
      daysInStockMax: ruleData.daysInStockMax || null,
      priceAdjustmentFactor: ruleData.priceAdjustmentFactor,
      isActive: ruleData.isActive ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.priceConfigRules.push(newRule);
    return newRule;
  }

  async updatePriceConfigRule(id: number, ruleData: Partial<PriceConfigRule>): Promise<PriceConfigRule | undefined> {
    const index = this.priceConfigRules.findIndex(rule => rule.id === id);
    if (index === -1) return undefined;

    this.priceConfigRules[index] = {
      ...this.priceConfigRules[index],
      ...ruleData,
      updatedAt: new Date(),
    };
    return this.priceConfigRules[index];
  }

  async deletePriceConfigRule(id: number): Promise<boolean> {
    const index = this.priceConfigRules.findIndex(rule => rule.id === id);
    if (index === -1) return false;
    this.priceConfigRules.splice(index, 1);
    return true;
  }

  // Initialiser des données de marché de test
  initializeTestMarketData(): void {
    console.log('[Storage] Initialisation des données de marché de test');
    
    const testData = [
      {
        userId: 1,
        deviceModel: "iPhone 13",
        storage: "128GB",
        quantityInStock: 25,
        resalePrice: 450,
        sellThroughRate: "60%",
        daysInStock: 15
      },
      {
        userId: 1,
        deviceModel: "iPhone 13",
        storage: "256GB",
        quantityInStock: 18,
        resalePrice: 520,
        sellThroughRate: "75%",
        daysInStock: 8
      },
      {
        userId: 1,
        deviceModel: "iPhone 14",
        storage: "128GB",
        quantityInStock: 40,
        resalePrice: 580,
        sellThroughRate: "45%",
        daysInStock: 35
      },
      {
        userId: 1,
        deviceModel: "Samsung Galaxy S21",
        storage: "128GB",
        quantityInStock: 12,
        resalePrice: 380,
        sellThroughRate: "80%",
        daysInStock: 12
      },
      {
        userId: 1,
        deviceModel: "Samsung Galaxy S22",
        storage: "256GB",
        quantityInStock: 30,
        resalePrice: 420,
        sellThroughRate: "55%",
        daysInStock: 28
      }
    ];

    testData.forEach(data => {
      const marketData: MarketData = {
        id: this.nextId.marketData++,
        ...data,
        stockPressureRatio: null,
        agingPenalty: null,
        recommendedBuybackPrice: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.marketData.push(marketData);
    });

    console.log(`[Storage] ${testData.length} entrées de données de marché de test ajoutées`);
  }

  // Initialisation des configurations de prompts
  private seedPromptConfigs() {
    const defaultPromptConfigs = [
      {
        name: "Configuration d'évaluation standard",
        prompt: `Agissez en tant qu'évaluateur expert de l'état des smartphones. Analysez l'image fournie montrant un smartphone. Votre tâche est d'attribuer une note basée sur l'état cosmétique du dispositif.

## ÉCHELLE DE NOTATION :

* **A+ :** État parfait. Aucune micro-rayure, rayure ou défaut visible.
* **A :** Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
* **B :** Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures profondes et distinctes.
* **C :** Présence de nombreuses rayures profondes et distinctes clairement visibles. Usure claire. Pas de fissures.
* **D :** Présence d'au moins une fissure ou un éclat visible.

## CONDITIONS DE PRIX ET DÉCOTES :

Identifiez et évaluez les conditions suivantes qui affectent le prix :

1. **État de l'écran** - Rayures, fissures, éclats
2. **État du dos** - Rayures, bosses, décoloration
3. **État du cadre** - Bosses, rayures, oxydation
4. **Fonctionnalité** - Boutons, ports, haut-parleurs
5. **Accessoires** - Chargeur, écouteurs, boîte

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Explication détaillée",
  "pricing_conditions": [
    {
      "condition": "nom de la condition",
      "severity": "légère|modérée|sévère",
      "discount_percentage": number,
      "description": "description détaillée"
    }
  ],
  "final_assessment": "Évaluation finale complète"
}`,
        isActive: true,
        pricingConditions: [
          {
            id: "1",
            condition: "Écran fissuré",
            discount: 50,
            description: "Présence de fissures sur l'écran"
          },
          {
            id: "2", 
            condition: "Rayures importantes",
            discount: 20,
            description: "Nombreuses rayures visibles"
          },
          {
            id: "3",
            condition: "Défaut de fonctionnalité",
            discount: 30,
            description: "Problèmes de boutons ou ports"
          }
        ],
        gradeMapping: {
          "A+": 0,
          "A": 5,
          "B": 15,
          "C": 30,
          "D": 50
        }
      }
    ];

    defaultPromptConfigs.forEach(config => {
      const promptConfig: PromptConfig = {
        id: this.nextId.promptConfig++,
        ...config,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.promptConfigs.push(promptConfig);
    });

    console.log('[Storage] Configuration des prompts initialisée');
  }

  // Initialisation des configurations d'étapes du workflow
  private seedWorkflowStepConfigs() {
    const defaultWorkflowSteps = [
      {
        stepId: "security_verification",
        stepName: "Vérification de sécurité",
        stepDescription: "Analyse du rapport de sécurité et vérification de l'éligibilité de l'appareil",
        stepOrder: 1,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "cosmetic_analysis",
        stepName: "Analyse cosmétique",
        stepDescription: "Prise de photos et analyse de l'état cosmétique de l'appareil",
        stepOrder: 2,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "ai_functional_analysis",
        stepName: "Analyse fonctionnelle AI",
        stepDescription: "Tests fonctionnels automatisés utilisant l'intelligence artificielle",
        stepOrder: 3,
        isEnabled: true,
        isRequired: false,
      },
      {
        stepId: "configurable_tests",
        stepName: "Tests configurables",
        stepDescription: "Tests manuels ou via application selon la configuration administrateur",
        stepOrder: 4,
        isEnabled: true,
        isRequired: false,
      },
      {
        stepId: "evaluation_results",
        stepName: "Résultats d'évaluation",
        stepDescription: "Affichage du prix final et des détails de l'évaluation",
        stepOrder: 5,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "customer_information",
        stepName: "Informations client",
        stepDescription: "Collecte des informations personnelles du client",
        stepOrder: 6,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "contract_signature",
        stepName: "Contrat et signature",
        stepDescription: "Génération et signature du contrat de reprise",
        stepOrder: 7,
        isEnabled: true,
        isRequired: true,
      }
    ];

    defaultWorkflowSteps.forEach(stepData => {
      const workflowStep: WorkflowStepConfig = {
        id: this.nextId.workflowStepConfig++,
        stepId: stepData.stepId,
        stepName: stepData.stepName,
        stepDescription: stepData.stepDescription,
        stepOrder: stepData.stepOrder,
        isEnabled: stepData.isEnabled,
        isRequired: stepData.isRequired,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.workflowStepConfigs.push(workflowStep);
    });

    console.log('[Storage] Configuration des étapes du workflow initialisée');
  }

  private seedRepairComponents() {
    const repairComponents = [
      {
        componentType: 'battery',
        componentName: 'Batterie iPhone 13',
        compatibleModels: ['iPhone 13'],
        category: 'repair',
        quantity: 25,
        quantityAvailable: 20,
        unitCost: 45.50,
        sellingPrice: 89,
        supplier: 'TechParts Pro',
        supplierRef: 'BAT-IP13-OEM',
        minStock: 5,
        maxStock: 50,
        location: 'A1-B3',
        carbonFootprint: 2.3,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 180,
        notes: 'Batterie OEM haute qualité avec certificat de capacité',
        isActive: true,
        lastRestockDate: new Date('2024-01-15'),
      },
      {
        componentType: 'screen',
        componentName: 'Écran iPhone 13 Pro OLED',
        compatibleModels: ['iPhone 13 Pro'],
        category: 'repair',
        quantity: 15,
        quantityAvailable: 12,
        unitCost: 180.00,
        sellingPrice: 280,
        supplier: 'Display Solutions',
        supplierRef: 'SCR-IP13P-OLED',
        minStock: 3,
        maxStock: 30,
        location: 'A2-C1',
        carbonFootprint: 4.7,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 365,
        notes: 'Écran OLED original avec True Tone et 3D Touch',
        isActive: true,
        lastRestockDate: new Date('2024-01-20'),
      },
      {
        componentType: 'camera',
        componentName: 'Caméra principale iPhone 14 Pro',
        compatibleModels: ['iPhone 14 Pro', 'iPhone 14 Pro Max'],
        category: 'repair',
        quantity: 8,
        quantityAvailable: 5,
        unitCost: 95.00,
        sellingPrice: 150,
        supplier: 'Camera Tech Ltd',
        supplierRef: 'CAM-IP14P-MAIN',
        minStock: 2,
        maxStock: 20,
        location: 'B1-A2',
        carbonFootprint: 1.8,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A+',
        warranty: 270,
        notes: 'Caméra 48MP avec stabilisation optique',
        isActive: true,
        lastRestockDate: new Date('2024-01-10'),
      },
      {
        componentType: 'back_glass',
        componentName: 'Vitre arrière iPhone 13 Pro Max',
        compatibleModels: ['iPhone 13 Pro Max'],
        category: 'repair',
        quantity: 12,
        quantityAvailable: 8,
        unitCost: 85.00,
        sellingPrice: 150,
        supplier: 'Glass Masters',
        supplierRef: 'BG-IP13PM-GOLD',
        minStock: 3,
        maxStock: 25,
        location: 'C1-D2',
        carbonFootprint: 3.2,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: true,
        qualityGrade: 'B+',
        warranty: 120,
        notes: 'Vitre arrière reconditionnée, couleur Or',
        isActive: true,
        lastRestockDate: new Date('2024-01-25'),
      },
      {
        componentType: 'charging_port',
        componentName: 'Connecteur Lightning iPhone 13 Mini',
        compatibleModels: ['iPhone 13 Mini'],
        category: 'repair',
        quantity: 18,
        quantityAvailable: 15,
        unitCost: 25.00,
        sellingPrice: 45,
        supplier: 'Connector Pro',
        supplierRef: 'CP-IP13M-LTG',
        minStock: 5,
        maxStock: 40,
        location: 'D2-E1',
        carbonFootprint: 0.5,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 90,
        notes: 'Connecteur Lightning avec flex intégré',
        isActive: true,
        lastRestockDate: new Date('2024-01-18'),
      },
      {
        componentType: 'speaker',
        componentName: 'Haut-parleur iPhone 14 stéréo',
        compatibleModels: ['iPhone 14', 'iPhone 14 Plus'],
        category: 'repair',
        quantity: 22,
        quantityAvailable: 18,
        unitCost: 15.00,
        sellingPrice: 35,
        supplier: 'Audio Components Inc',
        supplierRef: 'SPK-IP14-STEREO',
        minStock: 8,
        maxStock: 50,
        location: 'E1-F3',
        carbonFootprint: 0.3,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 90,
        notes: 'Haut-parleur stéréo avec qualité audio optimisée',
        isActive: true,
        lastRestockDate: new Date('2024-01-22'),
      },
      // Composants additionnels pour enrichir le catalogue
      {
        componentType: 'front_camera',
        componentName: 'Caméra frontale iPhone 13 TrueDepth',
        compatibleModels: ['iPhone 13', 'iPhone 13 mini'],
        category: 'repair',
        quantity: 14,
        quantityAvailable: 11,
        unitCost: 42.00,
        sellingPrice: 75,
        supplier: 'CameraFix Supplies',
        supplierRef: 'CAM-IP13-FRONT-TD',
        minStock: 3,
        maxStock: 20,
        location: 'B1-C2',
        carbonFootprint: 1.1,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 120,
        notes: 'Caméra frontale 12MP avec Face ID',
        isActive: true,
        lastRestockDate: new Date('2024-01-26'),
      },
      {
        componentType: 'microphone',
        componentName: 'Microphone iPhone 12 Pro Max',
        compatibleModels: ['iPhone 12 Pro Max'],
        category: 'repair',
        quantity: 28,
        quantityAvailable: 24,
        unitCost: 8.00,
        sellingPrice: 18,
        supplier: 'AudioTech Pro',
        supplierRef: 'MIC-IP12PM-MAIN',
        minStock: 10,
        maxStock: 40,
        location: 'C3-B2',
        carbonFootprint: 0.1,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 90,
        notes: 'Microphone principal haute définition',
        isActive: true,
        lastRestockDate: new Date('2024-02-03'),
      },
      {
        componentType: 'battery',
        componentName: 'Batterie iPhone 14 Plus',
        compatibleModels: ['iPhone 14 Plus'],
        category: 'repair',
        quantity: 13,
        quantityAvailable: 9,
        unitCost: 58.00,
        sellingPrice: 105,
        supplier: 'PowerCell Solutions',
        supplierRef: 'BAT-IP14P-PLUS',
        minStock: 4,
        maxStock: 20,
        location: 'A1-C3',
        carbonFootprint: 3.1,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A+',
        warranty: 365,
        notes: 'Batterie haute capacité 4323mAh certifiée',
        isActive: true,
        lastRestockDate: new Date('2024-01-29'),
      },
      {
        componentType: 'screen',
        componentName: 'Écran iPhone 11 LCD Refurb',
        compatibleModels: ['iPhone 11'],
        category: 'repair',
        quantity: 18,
        quantityAvailable: 14,
        unitCost: 65.00,
        sellingPrice: 110,
        supplier: 'RefurbDisplay Co',
        supplierRef: 'SCR-IP11-LCD-RFB',
        minStock: 5,
        maxStock: 25,
        location: 'A2-B1',
        carbonFootprint: 2.8,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: true,
        qualityGrade: 'B',
        warranty: 90,
        notes: 'Écran reconditionné testé, qualité garantie',
        isActive: true,
        lastRestockDate: new Date('2024-01-31'),
      },
      {
        componentType: 'proximity_sensor',
        componentName: 'Capteur proximité iPhone 14 Pro',
        compatibleModels: ['iPhone 14 Pro', 'iPhone 14 Pro Max'],
        category: 'repair',
        quantity: 16,
        quantityAvailable: 13,
        unitCost: 14.00,
        sellingPrice: 28,
        supplier: 'SensorTech Pro',
        supplierRef: 'PROX-IP14P-IR',
        minStock: 4,
        maxStock: 25,
        location: 'D1-C2',
        carbonFootprint: 0.2,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 180,
        notes: 'Capteur infrarouge avancé avec Dynamic Island',
        isActive: true,
        lastRestockDate: new Date('2024-02-04'),
      },
      {
        componentType: 'flash',
        componentName: 'Flash LED iPhone 13 Pro Max',
        compatibleModels: ['iPhone 13 Pro Max'],
        category: 'repair',
        quantity: 24,
        quantityAvailable: 20,
        unitCost: 7.50,
        sellingPrice: 18,
        supplier: 'LEDTech Components',
        supplierRef: 'FLASH-IP13PM-TT',
        minStock: 8,
        maxStock: 35,
        location: 'E2-A1',
        carbonFootprint: 0.15,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 120,
        notes: 'Flash True Tone double avec LiDAR',
        isActive: true,
        lastRestockDate: new Date('2024-01-27'),
      },
      {
        componentType: 'home_button',
        componentName: 'Bouton Home iPhone SE 3ème gen',
        compatibleModels: ['iPhone SE 3rd gen'],
        category: 'repair',
        quantity: 11,
        quantityAvailable: 8,
        unitCost: 38.00,
        sellingPrice: 70,
        supplier: 'ButtonFix Ltd',
        supplierRef: 'HOME-IPSE3-TD',
        minStock: 3,
        maxStock: 20,
        location: 'F1-D2',
        carbonFootprint: 0.7,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 200,
        notes: 'Bouton Home avec Touch ID 2ème génération',
        isActive: true,
        lastRestockDate: new Date('2024-01-21'),
      },
      {
        componentType: 'antenna',
        componentName: 'Antenne 5G iPhone 12 Pro',
        compatibleModels: ['iPhone 12 Pro', 'iPhone 12 Pro Max'],
        category: 'repair',
        quantity: 9,
        quantityAvailable: 6,
        unitCost: 22.00,
        sellingPrice: 45,
        supplier: 'SignalTech Pro',
        supplierRef: 'ANT-IP12P-5G',
        minStock: 2,
        maxStock: 15,
        location: 'D3-E1',
        carbonFootprint: 0.4,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 150,
        notes: 'Antenne 5G mmWave avec connecteurs',
        isActive: true,
        lastRestockDate: new Date('2024-01-14'),
      },
      {
        componentType: 'vibration_motor',
        componentName: 'Moteur Taptic Engine iPhone 14',
        compatibleModels: ['iPhone 14'],
        category: 'repair',
        quantity: 19,
        quantityAvailable: 16,
        unitCost: 12.00,
        sellingPrice: 25,
        supplier: 'MicroParts Express',
        supplierRef: 'TAPTIC-IP14-ENG',
        minStock: 6,
        maxStock: 30,
        location: 'C2-D3',
        carbonFootprint: 0.3,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 90,
        notes: 'Moteur Taptic Engine 3ème génération',
        isActive: true,
        lastRestockDate: new Date('2024-02-01'),
      },
      {
        componentType: 'volume_buttons',
        componentName: 'Boutons Volume iPhone 13 Pro Max',
        compatibleModels: ['iPhone 13 Pro Max'],
        category: 'repair',
        quantity: 17,
        quantityAvailable: 14,
        unitCost: 16.00,
        sellingPrice: 32,
        supplier: 'ButtonFix Ltd',
        supplierRef: 'VOL-IP13PM-GOLD',
        minStock: 5,
        maxStock: 25,
        location: 'F2-C1',
        carbonFootprint: 0.3,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 120,
        notes: 'Boutons volume couleur Or avec nappe flex',
        isActive: true,
        lastRestockDate: new Date('2024-01-23'),
      },
      {
        componentType: 'power_button',
        componentName: 'Bouton Power iPhone 12 Mini',
        compatibleModels: ['iPhone 12 mini'],
        category: 'repair',
        quantity: 13,
        quantityAvailable: 10,
        unitCost: 18.00,
        sellingPrice: 35,
        supplier: 'MicroParts Express',
        supplierRef: 'PWR-IP12M-BTN',
        minStock: 4,
        maxStock: 20,
        location: 'E3-F1',
        carbonFootprint: 0.2,
        carbonFootprintUnit: 'kg_co2',
        isRecycled: false,
        qualityGrade: 'A',
        warranty: 90,
        notes: 'Bouton power compact avec switch tactile',
        isActive: true,
        lastRestockDate: new Date('2024-02-05'),
      }
    ];

    repairComponents.forEach(component => {
      this.componentInventory.push({
        ...component,
        id: this.nextId.componentInventory++,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    console.log(`[Storage] ${repairComponents.length} composants de réparation ajoutés à l'inventaire`);
  }

  private seedRepairTradeIns() {
    // Créer des trade-ins avec des composants de réparation
    const repairTradeIns = [
      {
        userId: 2, // admin user
        deviceModel: 'iPhone 13 Pro',
        deviceBrand: 'Apple',
        deviceStorage: '256GB',
        deviceColor: 'Sierra Blue',
        imei: '356789012345678',
        status: 'repair_in_progress',
        repairStatus: 'in_progress',
        repairCost: 293,
        condition: 'damaged',
        grade: 'C',
        estimatedValue: 420.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Écran iPhone 13 Pro OLED',
            cost: 180.00,
            laborHours: 1.5,
            laborRate: 45,
            partType: 'new',
            required: true
          },
          {
            name: 'Batterie iPhone 13',
            cost: 45.50,
            laborHours: 0.5,
            laborRate: 45,
            partType: 'new',
            required: true
          }
        ],
        finalValue: 420.00,
        customerName: 'Marie Dubois',
        customerEmail: 'marie.dubois@email.com',
        customerPhone: '+33123456789',
        isContractGenerated: true,
        contractUrl: '/uploads/contracts/contract-repair-demo-1.pdf',
        signatureDate: new Date('2024-01-20T14:30:00'),
        signatureImageUrl: '/uploads/signatures/signature-repair-1.png'
      },
      {
        userId: 3, // client user
        deviceModel: 'iPhone 14 Pro Max',
        deviceBrand: 'Apple',
        deviceStorage: '512GB',
        deviceColor: 'Deep Purple',
        imei: '356789087654321',
        status: 'repair_completed',
        repairStatus: 'completed',
        repairCost: 308,
        condition: 'heavily_damaged',
        grade: 'D',
        estimatedValue: 680.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Caméra principale iPhone 14 Pro',
            cost: 95.00,
            laborHours: 2.0,
            laborRate: 45,
            partType: 'new',
            required: true
          },
          {
            name: 'Vitre arrière iPhone 13 Pro Max',
            cost: 85.00,
            laborHours: 1.0,
            laborRate: 45,
            partType: 'recycled',
            required: true
          },
          {
            name: 'Haut-parleur iPhone 14 stéréo',
            cost: 15.00,
            laborHours: 0.3,
            laborRate: 45,
            partType: 'new',
            required: false
          }
        ],
        finalValue: 680.00,
        customerName: 'Pierre Martin',
        customerEmail: 'pierre.martin@email.com',
        customerPhone: '+33987654321',
        isContractGenerated: true,
        contractUrl: '/uploads/contracts/contract-repair-demo-2.pdf',
        signatureDate: new Date('2024-01-18T09:15:00'),
        signatureImageUrl: '/uploads/signatures/signature-repair-2.png'
      },
      // Trade-ins supplémentaires pour diversifier les statuts et scénarios
      {
        userId: 3, // client user
        deviceModel: 'iPhone 12 Pro',
        deviceBrand: 'Apple',
        deviceStorage: '128GB',
        deviceColor: 'Pacific Blue',
        imei: '358900067543210',
        status: 'pending',
        repairStatus: 'waiting_parts',
        repairCost: 97,
        condition: 'minor_damage',
        grade: 'B',
        estimatedValue: 380.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Batterie iPhone 12 Pro Max',
            cost: 52.00,
            laborHours: 1.0,
            laborRate: 45,
            partType: 'new',
            required: true
          }
        ],
        finalValue: 380.00,
        customerName: 'Sophie Bernard',
        customerEmail: 'sophie.bernard@email.com',
        customerPhone: '+33765432109',
        isContractGenerated: false,
        contractUrl: null,
        signatureDate: null,
        signatureImageUrl: null
      },
      {
        userId: 2, // admin user
        deviceModel: 'iPhone 14',
        deviceBrand: 'Apple',
        deviceStorage: '256GB',
        deviceColor: 'Midnight',
        imei: '359876543210987',
        status: 'evaluated',
        repairStatus: 'pending',
        repairCost: 42,
        condition: 'good',
        grade: 'A',
        estimatedValue: 520.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Haut-parleur stéréo iPhone 14',
            cost: 15.00,
            laborHours: 0.4,
            laborRate: 45,
            partType: 'new',
            required: false
          },
          {
            name: 'Flash LED iPhone 14',
            cost: 6.00,
            laborHours: 0.2,
            laborRate: 45,
            partType: 'new',
            required: false
          }
        ],
        finalValue: 520.00,
        customerName: 'Thomas Petit',
        customerEmail: 'thomas.petit@email.com',
        customerPhone: '+33654321098',
        isContractGenerated: true,
        contractUrl: '/uploads/contracts/contract-repair-demo-3.pdf',
        signatureDate: new Date('2024-01-25T16:45:00'),
        signatureImageUrl: '/uploads/signatures/signature-repair-3.png'
      },
      {
        userId: 3, // client user
        deviceModel: 'iPhone 13 Mini',
        deviceBrand: 'Apple',
        deviceStorage: '128GB',
        deviceColor: 'Pink',
        imei: '357654321098765',
        status: 'needs_review',
        repairStatus: 'in_progress',
        repairCost: 222,
        condition: 'heavily_damaged',
        grade: 'D',
        estimatedValue: 180.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Écran iPhone 11 LCD Refurb',
            cost: 65.00,
            laborHours: 2.0,
            laborRate: 45,
            partType: 'recycled',
            required: true
          },
          {
            name: 'Connecteur Lightning iPhone 13 Mini',
            cost: 25.00,
            laborHours: 1.0,
            laborRate: 45,
            partType: 'new',
            required: true
          },
          {
            name: 'Caméra frontale iPhone 13 TrueDepth',
            cost: 42.00,
            laborHours: 1.5,
            laborRate: 45,
            partType: 'new',
            required: true
          }
        ],
        finalValue: 180.00,
        customerName: 'Emma Rousseau',
        customerEmail: 'emma.rousseau@email.com',
        customerPhone: '+33543210987',
        isContractGenerated: false,
        contractUrl: null,
        signatureDate: null,
        signatureImageUrl: null
      },
      {
        userId: 2, // admin user  
        deviceModel: 'iPhone SE 2022',
        deviceBrand: 'Apple',
        deviceStorage: '64GB',
        deviceColor: 'Starlight',
        imei: '356123450987654',
        status: 'cancelled',
        repairStatus: 'waiting_parts',
        repairCost: 92,
        condition: 'damaged',
        grade: 'C',
        estimatedValue: 120.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Bouton Home iPhone SE 3ème gen',
            cost: 38.00,
            laborHours: 1.2,
            laborRate: 45,
            partType: 'new',
            required: true
          }
        ],
        finalValue: 120.00,
        customerName: 'Julien Moreau',
        customerEmail: 'julien.moreau@email.com',
        customerPhone: '+33432109876',
        isContractGenerated: false,
        contractUrl: null,
        signatureDate: null,
        signatureImageUrl: null
      },
      {
        userId: 3, // client user
        deviceModel: 'iPhone 12 Mini',
        deviceBrand: 'Apple',
        deviceStorage: '64GB',
        deviceColor: 'Green',
        imei: '355987654321012',
        status: 'processing',
        repairStatus: 'pending',
        repairCost: 59,
        condition: 'good',
        grade: 'B',
        estimatedValue: 290.00,
        currency: 'EUR',
        repairComponents: [
          {
            name: 'Bouton Power iPhone 12 Mini',
            cost: 18.00,
            laborHours: 0.8,
            laborRate: 45,
            partType: 'new',
            required: true
          },
          {
            name: 'Microphone iPhone 12 Pro Max',
            cost: 8.00,
            laborHours: 0.5,
            laborRate: 45,
            partType: 'new',
            required: false
          }
        ],
        finalValue: 290.00,
        customerName: 'Léa Durand',
        customerEmail: 'lea.durand@email.com',
        customerPhone: '+33321098765',
        isContractGenerated: true,
        contractUrl: '/uploads/contracts/contract-repair-demo-6.pdf',
        signatureDate: new Date('2024-02-01T11:30:00'),
        signatureImageUrl: '/uploads/signatures/signature-repair-6.png'
      }
    ];

    // Ajouter les trade-ins
    repairTradeIns.forEach((tradeIn, index) => {
      const newTradeIn = {
        ...tradeIn,
        id: this.nextId.tradeIn++,
        createdAt: new Date(Date.now() - (index * 24 * 60 * 60 * 1000)), // Échelonner dans le temps
        updatedAt: new Date(),
      };
      
      this.tradeIns.push(newTradeIn);

      // Ajouter des événements de suivi pour chaque trade-in
      this.seedTradeInEvents(newTradeIn.id, newTradeIn.status);
      
      // Ajouter des données logistiques
      this.seedTradeInLogistics(newTradeIn.id, index);
    });

    console.log(`[Storage] ${repairTradeIns.length} trade-ins de démonstration avec réparations créés`);
  }

  private seedTradeInEvents(tradeInId: number, currentStatus: string) {
    const baseEvents = [
      {
        tradeInId,
        type: 'photo_upload',
        actor: 'user',
        status: 'success',
        message: 'Photos de l\'appareil téléchargées',
        payload: { photoCount: 4 }
      },
      {
        tradeInId,
        type: 'ai_analysis',
        actor: 'system',
        status: 'success',
        message: 'Analyse IA terminée - défauts détectés',
        payload: { 
          defects: ['screen_cracked', 'back_scratched'], 
          confidence: 0.92,
          analysisTime: 3.2 
        }
      },
      {
        tradeInId,
        type: 'evaluation_updated',
        actor: 'admin',
        status: 'success',
        message: 'Évaluation mise à jour après inspection physique',
        payload: { 
          previousGrade: 'C+', 
          newGrade: 'C',
          previousValue: 450,
          newValue: 420
        }
      }
    ];

    if (currentStatus === 'repair_in_progress' || currentStatus === 'repair_completed') {
      baseEvents.push({
        tradeInId,
        type: 'status_changed',
        actor: 'admin',
        status: 'success',
        message: 'Appareil envoyé en réparation',
        payload: { 
          oldStatus: 'evaluated',
          newStatus: 'repair_in_progress',
          repairCenter: 'Centre de Réparation Paris'
        }
      });
    }

    if (currentStatus === 'repair_completed') {
      baseEvents.push({
        tradeInId,
        type: 'status_changed',
        actor: 'system',
        status: 'success',
        message: 'Réparation terminée avec succès',
        payload: { 
          oldStatus: 'repair_in_progress',
          newStatus: 'repair_completed',
          repairDuration: 3.5,
          qualityCheck: 'passed'
        }
      });
    }

    baseEvents.forEach((event, index) => {
      this.tradeInEvents.push({
        ...event,
        id: this.nextId.tradeInEvent++,
        createdAt: new Date(Date.now() - ((baseEvents.length - index) * 2 * 60 * 60 * 1000)), // Échelonner toutes les 2h
      });
    });
  }

  private seedTradeInLogistics(tradeInId: number, index: number) {
    const carriers = ['La Poste', 'Chronopost', 'DHL'];
    const statuses = ['in_transit', 'facility_received'];
    
    const logistics = {
      tradeInId,
      carrier: carriers[index % carriers.length],
      trackingNumber: `TR${1000000 + tradeInId}${index}`,
      status: statuses[index % statuses.length],
      checkpoints: [
        {
          status: 'label_created',
          location: 'Paris Centre',
          timestamp: new Date(Date.now() - (4 * 24 * 60 * 60 * 1000)).toISOString(),
          message: 'Étiquette de transport créée'
        },
        {
          status: 'picked_up',
          location: 'Paris Centre',
          timestamp: new Date(Date.now() - (3 * 24 * 60 * 60 * 1000)).toISOString(),
          message: 'Colis récupéré par le transporteur'
        },
        {
          status: 'in_transit',
          location: 'Centre de tri Lyon',
          timestamp: new Date(Date.now() - (2 * 24 * 60 * 60 * 1000)).toISOString(),
          message: 'En transit vers le centre de réparation'
        }
      ],
      labelUrl: `https://tracking.laposte.fr/track/${1000000 + tradeInId}${index}`,
      lastUpdate: new Date(),
      createdAt: new Date(Date.now() - (4 * 24 * 60 * 60 * 1000)),
    };

    this.tradeInLogistics.push({
      ...logistics,
      id: this.nextId.tradeInLogistics++,
    });
  }

  // Backfill orchestration fields for existing trade-ins
  private backfillOrchestrationFields() {
    console.log('[Storage] Backfilling orchestration fields for existing trade-ins');
    let backfilledCount = 0;

    this.tradeIns.forEach(tradeIn => {
      // Skip if already has orchestration fields
      if ((tradeIn as any).businessStep && (tradeIn as any).businessStep !== 'pending') {
        return;
      }

      // Map legacy repairStatus to businessStep
      let businessStep = 'pending';
      let businessFlow = 'internal';

      if (tradeIn.repairStatus) {
        switch (tradeIn.repairStatus) {
          case 'pending':
            businessStep = 'pending';
            break;
          case 'in_progress':
            businessStep = 'internal.repair_in_progress';
            break;
          case 'waiting_parts':
            businessStep = 'internal.awaiting_delivery';
            break;
          case 'completed':
            businessStep = 'internal.available';
            break;
          default:
            businessStep = 'internal.check_parts';
        }
      } else if (tradeIn.needsRepair) {
        businessStep = 'internal.check_parts';
      }

      // If repair cost is high or has external provider info, mark as external
      if (tradeIn.repairCost && tradeIn.repairCost > 200) {
        businessFlow = 'external';
        businessStep = businessStep.replace('internal.', 'external.');
        
        // Map internal steps to external equivalents
        if (businessStep === 'external.check_parts') {
          businessStep = 'external.awaiting_validation_quote';
        } else if (businessStep === 'external.repair_in_progress') {
          businessStep = 'external.deposited_at_provider';
        } else if (businessStep === 'external.awaiting_delivery') {
          businessStep = 'external.logistics_pre_deposit';
        } else if (businessStep === 'external.available') {
          businessStep = 'external.available';
        }
      }

      // Initialize business metadata
      const businessMeta: any = {};
      if (tradeIn.repairComponents && Array.isArray(tradeIn.repairComponents)) {
        businessMeta.purchaseRequest = {
          unitPrice: tradeIn.repairCost || 0,
          supplier: 'Fournisseur par défaut',
          etaDays: 5
        };
      }

      // Initialize orchestration fields
      (tradeIn as any).businessFlow = businessFlow;
      (tradeIn as any).businessStep = businessStep;
      (tradeIn as any).businessMeta = businessMeta;
      
      // Initialize empty arrays for orchestration fields if not present
      if (!(tradeIn as any).repairActions) {
        (tradeIn as any).repairActions = [];
      }
      if (!(tradeIn as any).partsAvailability) {
        (tradeIn as any).partsAvailability = [];
      }
      if (!(tradeIn as any).cannibalizationOptions) {
        (tradeIn as any).cannibalizationOptions = [];
      }

      // Add initial repair action if needed
      if (tradeIn.needsRepair && (tradeIn as any).repairActions.length === 0) {
        (tradeIn as any).repairActions.push({
          action: 'initial_assessment',
          timestamp: new Date().toISOString(),
          operator: 'system',
          result: `Évaluation initiale: ${businessStep}`
        });
      }

      backfilledCount++;
    });

    console.log(`[Storage] ${backfilledCount} trade-ins mis à jour avec les champs d'orchestration`);
  }

  // Seeds pour le module réparations V1
  private seedRepairModuleV1() {
    // Créer 2 entrepôts
    const warehouse1 = {
      id: this.nextId.warehouse++,
      name: "Entrepôt Principal",
      location: "Casablanca",
      address: "Zone industrielle, Casablanca",
      active: true,
      createdAt: new Date(),
    };
    this.warehouses.push(warehouse1);
    
    const warehouse2 = {
      id: this.nextId.warehouse++,
      name: "Entrepôt Secondaire",
      location: "Rabat",
      address: "Technopolis, Rabat",
      active: true,
      createdAt: new Date(),
    };
    this.warehouses.push(warehouse2);
    
    // Créer 2 vendors/fournisseurs
    const vendor1 = {
      id: this.nextId.vendor++,
      name: "TechRepair Pro",
      type: "repair_service",
      contactEmail: "contact@techrepair.ma",
      contactPhone: "+212 6 12 34 56 78",
      address: "Casablanca, Maroc",
      rating: 4.5,
      active: true,
      createdAt: new Date(),
    };
    this.vendors.push(vendor1);
    
    const vendor2 = {
      id: this.nextId.vendor++,
      name: "Apple Parts Supply",
      type: "parts_supplier",
      contactEmail: "parts@appleparts.com",
      contactPhone: "+212 5 22 33 44 55",
      address: "Rabat, Maroc",
      rating: 4.8,
      active: true,
      createdAt: new Date(),
    };
    this.vendors.push(vendor2);
    
    // Créer des pièces dans le catalogue (neuves, reconditionnées, cannibalisées)
    const parts = [
      { partNumber: "IP13-SCREEN-OEM", name: "Écran iPhone 13 OEM", category: "screen", compatibleDevices: ["iPhone 13", "iPhone 13 Pro"], origin: "NEW", unitPrice: 180 },
      { partNumber: "IP13-BAT-OEM", name: "Batterie iPhone 13 OEM", category: "battery", compatibleDevices: ["iPhone 13"], origin: "NEW", unitPrice: 45 },
      { partNumber: "IP13-BACK-REF", name: "Coque arrière iPhone 13 (Recond.)", category: "back_panel", compatibleDevices: ["iPhone 13"], origin: "REFURBISHED", unitPrice: 25 },
      { partNumber: "IP13-CAM-CANN", name: "Caméra iPhone 13 (Cannib.)", category: "camera", compatibleDevices: ["iPhone 13"], origin: "CANNIBALIZED", unitPrice: 15 },
      { partNumber: "S21-SCREEN-OEM", name: "Écran Samsung S21 OEM", category: "screen", compatibleDevices: ["Samsung Galaxy S21"], origin: "NEW", unitPrice: 150 },
    ];
    
    parts.forEach(part => {
      const catalogPart = {
        id: this.nextId.partCatalog++,
        ...part,
        createdAt: new Date(),
      };
      this.partCatalog.push(catalogPart);
      
      // Créer stock items pour chaque pièce dans chaque entrepôt
      [warehouse1, warehouse2].forEach(warehouse => {
        this.stockItems.push({
          id: this.nextId.stockItem++,
          partCatalogId: catalogPart.id,
          warehouseId: warehouse.id,
          quantity: Math.floor(Math.random() * 20) + 5,
          reserved: 0,
          minStock: 3,
          updatedAt: new Date(),
        });
      });
    });
    
    // Créer des repair orders de test pour les premiers trade-ins
    const sampleRepairOrders = [
      {
        id: this.nextId.repairOrder++,
        tradeInId: 1,
        status: "RECEIVED",
        repairType: null,
        assignedWarehouseId: warehouse1.id,
        totalCost: 0,
        estimatedDays: null,
        priority: "MEDIUM",
        notes: "Appareil reçu, en attente de diagnostic",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: this.nextId.repairOrder++,
        tradeInId: 2,
        status: "DIAGNOSIS",
        repairType: null,
        assignedWarehouseId: warehouse1.id,
        totalCost: 0,
        estimatedDays: null,
        priority: "HIGH",
        notes: "Diagnostic en cours - écran fissuré détecté",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: this.nextId.repairOrder++,
        tradeInId: 3,
        status: "INTERNAL_IN_PROGRESS",
        repairType: "INTERNAL",
        assignedWarehouseId: warehouse1.id,
        totalCost: 150,
        estimatedDays: 2,
        priority: "MEDIUM",
        notes: "Réparation écran en cours",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: this.nextId.repairOrder++,
        tradeInId: 4,
        status: "EXTERNAL_QUOTED",
        repairType: "EXTERNAL",
        assignedWarehouseId: warehouse1.id,
        totalCost: 0,
        estimatedDays: null,
        priority: "LOW",
        notes: "Devis demandé à TechRepair Pro pour réparation carte mère",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: this.nextId.repairOrder++,
        tradeInId: 5,
        status: "NEEDS_REPAIR",
        repairType: null,
        assignedWarehouseId: warehouse1.id,
        totalCost: 0,
        estimatedDays: null,
        priority: "URGENT",
        notes: "Diagnostic terminé - besoin de remplacement écran",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    
    sampleRepairOrders.forEach(order => this.repairOrders.push(order));
    
    console.log(`[Storage] Module Réparations V1: ${this.warehouses.length} entrepôts, ${this.vendors.length} fournisseurs, ${this.partCatalog.length} pièces, ${sampleRepairOrders.length} ordres de réparation créés`);
  }

  // Prompt Config operations
  async getPromptConfig(id: number): Promise<PromptConfig | undefined> {
    return this.promptConfigs.find(config => config.id === id);
  }

  async getAllPromptConfigs(): Promise<PromptConfig[]> {
    return [...this.promptConfigs];
  }

  async getActivePromptConfig(): Promise<PromptConfig | undefined> {
    return this.promptConfigs.find(config => config.isActive);
  }

  async createPromptConfig(configData: InsertPromptConfig): Promise<PromptConfig> {
    // Si ce prompt est défini comme actif, désactiver tous les autres
    if (configData.isActive) {
      this.promptConfigs.forEach(config => {
        config.isActive = false;
        config.updatedAt = new Date();
      });
    }

    const newConfig: PromptConfig = {
      id: this.nextId.promptConfig++,
      name: configData.name,
      prompt: configData.prompt,
      isActive: configData.isActive ?? null,
      pricingConditions: configData.pricingConditions || {},
      gradeMapping: configData.gradeMapping || {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this.promptConfigs.push(newConfig);
    return newConfig;
  }

  async updatePromptConfig(id: number, configData: Partial<PromptConfig>): Promise<PromptConfig | undefined> {
    const configIndex = this.promptConfigs.findIndex(config => config.id === id);
    if (configIndex === -1) return undefined;

    // Si ce prompt est défini comme actif, désactiver tous les autres
    if (configData.isActive) {
      this.promptConfigs.forEach(config => {
        if (config.id !== id) {
          config.isActive = false;
          config.updatedAt = new Date();
        }
      });
    }
    
    const updatedConfig = { 
      ...this.promptConfigs[configIndex], 
      ...configData,
      updatedAt: new Date()
    };
    this.promptConfigs[configIndex] = updatedConfig;
    
    return updatedConfig;
  }

  async deletePromptConfig(id: number): Promise<boolean> {
    const configIndex = this.promptConfigs.findIndex(config => config.id === id);
    if (configIndex === -1) return false;
    
    this.promptConfigs.splice(configIndex, 1);
    return true;
  }

  // Workflow Step Config operations
  async getAllWorkflowSteps(): Promise<WorkflowStepConfig[]> {
    return this.workflowStepConfigs.sort((a, b) => a.stepOrder - b.stepOrder);
  }

  async getWorkflowStep(stepId: string): Promise<WorkflowStepConfig | undefined> {
    return this.workflowStepConfigs.find(step => step.stepId === stepId);
  }

  async updateWorkflowStep(stepId: string, stepData: Partial<WorkflowStepConfig>): Promise<WorkflowStepConfig | undefined> {
    const stepIndex = this.workflowStepConfigs.findIndex(step => step.stepId === stepId);
    if (stepIndex === -1) return undefined;

    this.workflowStepConfigs[stepIndex] = {
      ...this.workflowStepConfigs[stepIndex],
      ...stepData,
      updatedAt: new Date(),
    };

    return this.workflowStepConfigs[stepIndex];
  }

  async getEnabledWorkflowSteps(): Promise<WorkflowStepConfig[]> {
    return this.workflowStepConfigs
      .filter(step => step.isEnabled)
      .sort((a, b) => a.stepOrder - b.stepOrder);
  }

  // System Config operations
  async getSystemConfig(key: string): Promise<SystemConfig | undefined> {
    return this.systemConfigs.find(config => config.key === key);
  }

  async getAllSystemConfig(): Promise<SystemConfig[]> {
    return this.systemConfigs;
  }

  async setSystemConfig(key: string, value: string, description?: string): Promise<SystemConfig> {
    const existingIndex = this.systemConfigs.findIndex(config => config.key === key);
    
    if (existingIndex !== -1) {
      // Update existing config
      this.systemConfigs[existingIndex] = {
        ...this.systemConfigs[existingIndex],
        value,
        description: description ?? this.systemConfigs[existingIndex].description,
        updatedAt: new Date(),
      };
      return this.systemConfigs[existingIndex];
    } else {
      // Create new config
      const newConfig: SystemConfig = {
        id: this.nextId.systemConfig++,
        key,
        value,
        description: description ?? null,
        updatedAt: new Date(),
      };
      this.systemConfigs.push(newConfig);
      return newConfig;
    }
  }

  async deleteSystemConfig(key: string): Promise<boolean> {
    const index = this.systemConfigs.findIndex(config => config.key === key);
    if (index === -1) return false;
    
    this.systemConfigs.splice(index, 1);
    return true;
  }

  // Simple Pricing Rules operations
  async getSimplePricingRules(): Promise<any> {
    // Load batteryDiscountRate from SystemConfig if it exists
    const batteryConfig = await this.getSystemConfig('batteryDiscountRate');
    const batteryDiscountRate = batteryConfig ? parseFloat(batteryConfig.value) : undefined;
    
    // Load samsungBatteryWeakDeduction from SystemConfig if it exists
    const samsungBatteryConfig = await this.getSystemConfig('samsungBatteryWeakDeduction');
    const samsungBatteryWeakDeduction = samsungBatteryConfig ? parseFloat(samsungBatteryConfig.value) : undefined;
    
    return {
      ...this.simplePricingRules,
      batteryDiscountRate: batteryDiscountRate ?? this.simplePricingRules?.batteryDiscountRate,
      samsungBatteryWeakDeduction: samsungBatteryWeakDeduction ?? this.simplePricingRules?.samsungBatteryWeakDeduction ?? 500
    };
  }

  async saveSimplePricingRules(rules: any): Promise<void> {
    this.simplePricingRules = { ...rules };
    console.log('[Storage] Règles de pricing simples sauvegardées:', rules);
  }

  // Slack thread operations
  async saveSlackThreadTs(sessionId: string, threadTs: string): Promise<void> {
    this.slackThreads.set(sessionId, threadTs);
  }

  async getSlackThreadTs(sessionId: string): Promise<string | undefined> {
    return this.slackThreads.get(sessionId);
  }

  // TradeIn Events operations
  async addTradeInEvent(event: InsertTradeInEvent): Promise<TradeInEvent> {
    const newEvent: TradeInEvent = {
      id: this.nextId.tradeInEvent++,
      ...event,
      payload: event.payload || null,
      createdAt: new Date(),
    };
    this.tradeInEvents.push(newEvent);
    return newEvent;
  }

  async listTradeInEvents(tradeInId: number): Promise<TradeInEvent[]> {
    return this.tradeInEvents
      .filter(event => event.tradeInId === tradeInId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  // TradeIn Logistics operations
  async getLogistics(tradeInId: number): Promise<TradeInLogistics | undefined> {
    return this.tradeInLogistics.find(logistics => logistics.tradeInId === tradeInId);
  }

  async upsertLogistics(logistics: InsertTradeInLogistics): Promise<TradeInLogistics> {
    const existingIndex = this.tradeInLogistics.findIndex(l => l.tradeInId === logistics.tradeInId);
    
    if (existingIndex >= 0) {
      // Update existing logistics
      const updated: TradeInLogistics = {
        ...this.tradeInLogistics[existingIndex],
        ...logistics,
        lastUpdate: new Date(),
      };
      this.tradeInLogistics[existingIndex] = updated;
      return updated;
    } else {
      // Create new logistics
      const newLogistics: TradeInLogistics = {
        id: this.nextId.tradeInLogistics++,
        ...logistics,
        status: logistics.status || 'label_created',
        carrier: logistics.carrier || null,
        trackingNumber: logistics.trackingNumber || null,
        checkpoints: logistics.checkpoints || null,
        labelUrl: logistics.labelUrl || null,
        createdAt: new Date(),
        lastUpdate: new Date(),
      };
      this.tradeInLogistics.push(newLogistics);
      return newLogistics;
    }
  }

  async appendCheckpoint(tradeInId: number, checkpoint: any): Promise<TradeInLogistics | undefined> {
    const logistics = await this.getLogistics(tradeInId);
    if (!logistics) return undefined;

    const checkpoints = Array.isArray(logistics.checkpoints) ? logistics.checkpoints : [];
    checkpoints.push({
      ...checkpoint,
      timestamp: new Date().toISOString(),
    });

    return this.upsertLogistics({
      tradeInId,
      carrier: logistics.carrier,
      trackingNumber: logistics.trackingNumber,
      status: logistics.status,
      checkpoints,
      labelUrl: logistics.labelUrl,
    });
  }

  // ========== REPAIR MODULE V1 IMPLEMENTATIONS ==========
  
  async getWarehouse(id: number): Promise<any | undefined> {
    return this.warehouses.find(w => w.id === id);
  }

  async getAllWarehouses(): Promise<any[]> {
    return this.warehouses;
  }

  async createWarehouse(warehouse: any): Promise<any> {
    const newWarehouse = { id: this.nextId.warehouse++, ...warehouse, createdAt: new Date() };
    this.warehouses.push(newWarehouse);
    return newWarehouse;
  }

  async getVendor(id: number): Promise<any | undefined> {
    return this.vendors.find(v => v.id === id);
  }

  async getAllVendors(): Promise<any[]> {
    return this.vendors;
  }

  async createVendor(vendor: any): Promise<any> {
    const newVendor = { id: this.nextId.vendor++, ...vendor, createdAt: new Date() };
    this.vendors.push(newVendor);
    return newVendor;
  }

  async getPartCatalogById(id: number): Promise<any | undefined> {
    return this.partCatalog.find(p => p.id === id);
  }

  async getAllPartCatalog(): Promise<any[]> {
    return this.partCatalog;
  }

  async createPartCatalog(part: any): Promise<any> {
    const newPart = { id: this.nextId.partCatalog++, ...part, createdAt: new Date() };
    this.partCatalog.push(newPart);
    return newPart;
  }

  async getStockItemByPartAndWarehouse(partCatalogId: number, warehouseId: number): Promise<any | undefined> {
    return this.stockItems.find(s => s.partCatalogId === partCatalogId && s.warehouseId === warehouseId);
  }

  async reserveStock(stockItemId: number, quantity: number): Promise<void> {
    const item = this.stockItems.find(s => s.id === stockItemId);
    if (item) {
      item.reserved = (item.reserved || 0) + quantity;
      item.updatedAt = new Date();
    }
  }

  async getRepairOrderById(id: number): Promise<any | undefined> {
    return this.repairOrders.find(r => r.id === id);
  }

  async getAllRepairOrders(): Promise<any[]> {
    return this.repairOrders;
  }

  async createRepairOrder(order: any): Promise<any> {
    const newOrder = { 
      id: this.nextId.repairOrder++, 
      ...order, 
      createdAt: new Date(), 
      updatedAt: new Date() 
    };
    this.repairOrders.push(newOrder);
    return newOrder;
  }

  async updateRepairOrder(id: number, orderData: any): Promise<any | undefined> {
    const index = this.repairOrders.findIndex(r => r.id === id);
    if (index === -1) return undefined;
    this.repairOrders[index] = { ...this.repairOrders[index], ...orderData, updatedAt: new Date() };
    return this.repairOrders[index];
  }

  async getRepairOrderParts(repairOrderId: number): Promise<any[]> {
    return this.repairOrderParts.filter(p => p.repairOrderId === repairOrderId);
  }

  async createRepairOrderPart(part: any): Promise<any> {
    const newPart = { id: this.nextId.repairOrderPart++, ...part, createdAt: new Date() };
    this.repairOrderParts.push(newPart);
    return newPart;
  }

  async getExternalRepairByOrderId(repairOrderId: number): Promise<any | undefined> {
    return this.externalRepairs.find(e => e.repairOrderId === repairOrderId);
  }

  async createExternalRepair(repair: any): Promise<any> {
    const newRepair = { id: this.nextId.externalRepair++, ...repair, createdAt: new Date() };
    this.externalRepairs.push(newRepair);
    return newRepair;
  }

  async updateExternalRepair(id: number, repairData: any): Promise<any | undefined> {
    const index = this.externalRepairs.findIndex(r => r.id === id);
    if (index === -1) return undefined;
    this.externalRepairs[index] = { ...this.externalRepairs[index], ...repairData };
    return this.externalRepairs[index];
  }

  async getDataWipeProof(repairOrderId: number): Promise<any | undefined> {
    return this.dataWipeProofs.find(d => d.repairOrderId === repairOrderId);
  }

  async createDataWipeProof(proof: any): Promise<any> {
    const newProof = { id: this.nextId.dataWipeProof++, ...proof, createdAt: new Date() };
    this.dataWipeProofs.push(newProof);
    return newProof;
  }

  async getRepairDocuments(repairOrderId: number): Promise<any[]> {
    return this.repairDocuments.filter(d => d.repairOrderId === repairOrderId);
  }

  async createRepairDocument(document: any): Promise<any> {
    const newDoc = { id: this.nextId.repairDocument++, ...document, uploadedAt: new Date() };
    this.repairDocuments.push(newDoc);
    return newDoc;
  }

  async getRepairUpdates(repairOrderId: number): Promise<any[]> {
    return this.repairUpdates.filter(u => u.repairOrderId === repairOrderId);
  }

  async createRepairUpdate(update: any): Promise<any> {
    const newUpdate = { id: this.nextId.repairUpdate++, ...update, createdAt: new Date() };
    this.repairUpdates.push(newUpdate);
    return newUpdate;
  }

  async getTradeInById(id: number): Promise<TradeIn | undefined> {
    return this.getTradeIn(id);
  }
}

// Classe DrizzleStorage qui utilise la vraie base de données pour les données utilisateur
class DrizzleStorage extends MemStorage {
  private initPromise: Promise<void> | null = null;

  constructor() {
    super();
  }

  // Initialiser les configurations essentielles en PostgreSQL (à appeler depuis server/index.ts)
  // Idempotent et protégé contre les appels multiples
  async initEssentialConfigs() {
    // Si déjà en cours d'initialisation, retourner la promesse existante
    if (this.initPromise) {
      return this.initPromise;
    }

    // Créer une nouvelle promesse d'initialisation
    this.initPromise = (async () => {
      try {
        console.log('[DrizzleStorage] Initializing essential configurations...');
        await this.initializeCreditPackages();
        await this.initializeKpiConfigs();
        await this.initializeWorkflowSteps();
        console.log('[DrizzleStorage] Essential configurations initialized successfully');
      } catch (error) {
        console.error('[DrizzleStorage] Error initializing configurations:', error);
        // Réinitialiser la promesse en cas d'erreur pour permettre un nouvel essai
        this.initPromise = null;
        throw error;
      }
    })();

    return this.initPromise;
  }

  private async initializeCreditPackages() {
    // Vérifier si des packages existent déjà
    const existing = await db.select().from(creditPackages).limit(1);
    if (existing.length > 0) {
      console.log('[DrizzleStorage] Credit packages already exist, skipping');
      return;
    }

    console.log('[DrizzleStorage] Creating credit packages...');
    const packages = [
      { name: "Pack Démarrage", credits: 5, price: 1500 },
      { name: "Pack Standard", credits: 20, price: 5000 },
      { name: "Pack Premium", credits: 50, price: 10000 },
    ];
    await db.insert(creditPackages).values(packages);
    console.log('[DrizzleStorage] Created 3 credit packages');
  }

  private async initializeKpiConfigs() {
    // Vérifier si une config existe déjà
    const existing = await db.select().from(kpiConfig).limit(1);
    if (existing.length > 0) {
      console.log('[DrizzleStorage] KPI config already exists, skipping');
      return;
    }

    console.log('[DrizzleStorage] Creating default KPI config...');
    await db.insert(kpiConfig).values({
      name: "Configuration par défaut",
      description: "Configuration KPI initiale du système",
      parameters: {
        stockPressureWeight: 0.3,
        agingPenaltyWeight: 0.2,
        minRecommendedPrice: 50,
        maxPriceAdjustment: 20,
        minStockPressure: 1.0,
        maxStockPressure: 3.0,
        agingThresholdDays: 30,
        maxAgingPenaltyPercent: 15,
      },
    });
    console.log('[DrizzleStorage] Created default KPI config');
  }

  private async initializeWorkflowSteps() {
    // Vérifier si des étapes existent déjà
    const existing = await db.select().from(workflowStepConfig).limit(1);
    if (existing.length > 0) {
      console.log('[DrizzleStorage] Workflow steps already exist, skipping');
      return;
    }

    console.log('[DrizzleStorage] Creating default workflow steps...');
    const defaultSteps = [
      {
        stepId: "security_verification",
        stepName: "Vérification de sécurité",
        stepDescription: "Analyse du rapport de sécurité et vérification de l'éligibilité de l'appareil",
        stepOrder: 1,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "cosmetic_analysis",
        stepName: "Analyse cosmétique",
        stepDescription: "Prise de photos et analyse de l'état cosmétique de l'appareil",
        stepOrder: 2,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "ai_functional_analysis",
        stepName: "Analyse fonctionnelle AI",
        stepDescription: "Tests fonctionnels automatisés utilisant l'intelligence artificielle",
        stepOrder: 3,
        isEnabled: true,
        isRequired: false,
      },
      {
        stepId: "configurable_tests",
        stepName: "Tests configurables",
        stepDescription: "Tests manuels ou via application selon la configuration administrateur",
        stepOrder: 4,
        isEnabled: true,
        isRequired: false,
      },
      {
        stepId: "evaluation_results",
        stepName: "Résultats d'évaluation",
        stepDescription: "Affichage du prix final et des détails de l'évaluation",
        stepOrder: 5,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "customer_information",
        stepName: "Informations client",
        stepDescription: "Collecte des informations personnelles du client",
        stepOrder: 6,
        isEnabled: true,
        isRequired: true,
      },
      {
        stepId: "contract_signature",
        stepName: "Contrat et signature",
        stepDescription: "Génération et signature du contrat de reprise",
        stepOrder: 7,
        isEnabled: true,
        isRequired: true,
      }
    ];
    await db.insert(workflowStepConfig).values(defaultSteps);
    console.log('[DrizzleStorage] Created 7 default workflow steps');
  }

  // Override des méthodes utilisateur pour utiliser PostgreSQL
  async getUser(id: number): Promise<User | undefined> {
    try {
      const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting user:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.getUser(id);
    }
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    try {
      const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting user by username:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.getUserByUsername(username);
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    try {
      const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting user by email:', error);
      return super.getUserByEmail(email);
    }
  }

  async getUserByPasswordSetupToken(token: string): Promise<User | undefined> {
    try {
      const result = await db.select().from(users).where(eq(users.passwordSetupToken, token)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting user by setup token:', error);
      return super.getUserByPasswordSetupToken(token);
    }
  }

  async createUser(userData: InsertUser): Promise<User> {
    // Vérifier si l'utilisateur existe déjà par nom d'utilisateur
    const existingByUsername = await this.getUserByUsername(userData.username);
    if (existingByUsername) {
      throw new Error(`Ce nom d'utilisateur est déjà utilisé: "${userData.username}"`);
    }
    // Vérifier si l'email est déjà utilisé
    if (userData.email) {
      const existingByEmail = await db.select().from(users).where(eq(users.email, userData.email)).limit(1);
      if (existingByEmail.length > 0) {
        throw new Error(`Cet email est déjà utilisé: "${userData.email}"`);
      }
    }
    const result = await db.insert(users).values(userData).returning();
    return result[0];
  }

  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    try {
      const result = await db.update(users)
        .set(userData)
        .where(eq(users.id, id))
        .returning();
      
      if (result.length > 0) {
        console.log(`[DrizzleStorage] User ${id} updated successfully with buyerProfile:`, userData.buyerProfile ? 'YES' : 'NO');
        return result[0];
      }
      return undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating user:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.updateUser(id, userData);
    }
  }

  async deleteUser(id: number): Promise<boolean> {
    try {
      const result = await db.delete(users).where(eq(users.id, id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error deleting user:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.deleteUser(id);
    }
  }

  async getUsersByShopId(shopId: number, filters?: { role?: string; q?: string }): Promise<User[]> {
    try {
      const conditions = [eq(users.shopId, shopId)];
      
      if (filters?.role) {
        conditions.push(eq(users.role, filters.role));
      }
      
      if (filters?.q) {
        conditions.push(
          or(
            like(users.username, `%${filters.q}%`),
            like(users.email, `%${filters.q}%`)
          )!
        );
      }
      
      const result = await db.select().from(users).where(and(...conditions));
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting users by shop ID:', error);
      return [];
    }
  }

  async getAllUsersForAdmin(filters?: { role?: string; q?: string }): Promise<User[]> {
    try {
      const conditions: any[] = [
        not(inArray(users.role, ['admin', 'global_admin']))
      ];
      if (filters?.role) {
        conditions.push(eq(users.role, filters.role));
      }
      if (filters?.q) {
        conditions.push(
          or(
            like(users.username, `%${filters.q}%`),
            like(users.email, `%${filters.q}%`)
          )!
        );
      }
      return await db.select().from(users).where(and(...conditions)).orderBy(users.id);
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all users for admin:', error);
      return [];
    }
  }

  async getAllUsersWithShops(): Promise<Array<{ shop: Shop | null; users: User[] }>> {
    try {
      // Récupérer toutes les boutiques et tous les utilisateurs
      const allShops = await db.select().from(shops);
      const allUsers = await db.select().from(users);
      
      // Grouper les utilisateurs par shopId
      const usersByShop = new Map<number | null, User[]>();
      
      allUsers.forEach(user => {
        const shopId = user.shopId;
        if (!usersByShop.has(shopId)) {
          usersByShop.set(shopId, []);
        }
        usersByShop.get(shopId)!.push(user);
      });
      
      // Créer le résultat: boutiques avec leurs utilisateurs
      const result: Array<{ shop: Shop | null; users: User[] }> = [];
      
      // Ajouter les boutiques avec leurs utilisateurs
      for (const shop of allShops) {
        const shopUsers = usersByShop.get(shop.id) || [];
        result.push({ shop, users: shopUsers });
      }
      
      // Ajouter un groupe pour les utilisateurs sans boutique (global admins)
      const usersWithoutShop = usersByShop.get(null) || [];
      if (usersWithoutShop.length > 0) {
        result.unshift({ shop: null, users: usersWithoutShop });
      }
      
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all users with shops:', error);
      return [];
    }
  }

  // Brand operations (DrizzleStorage)
  async getBrand(id: number): Promise<Brand | undefined> {
    try {
      const result = await db.select().from(brands).where(eq(brands.id, id)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting brand:', error);
      return super.getBrand(id);
    }
  }
  async getAllBrands(): Promise<Brand[]> {
    try {
      return await db.select().from(brands).orderBy(brands.name);
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all brands:', error);
      return super.getAllBrands();
    }
  }
  async createBrand(brandData: InsertBrand): Promise<Brand> {
    try {
      const result = await db.insert(brands).values(brandData).returning();
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error creating brand:', error);
      return super.createBrand(brandData);
    }
  }
  async updateBrand(id: number, brandData: Partial<Brand>): Promise<Brand | undefined> {
    try {
      const result = await db.update(brands).set(brandData).where(eq(brands.id, id)).returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating brand:', error);
      return super.updateBrand(id, brandData);
    }
  }
  async deleteBrand(id: number): Promise<boolean> {
    try {
      await db.delete(brands).where(eq(brands.id, id));
      return true;
    } catch (error) {
      console.error('[DrizzleStorage] Error deleting brand:', error);
      return super.deleteBrand(id);
    }
  }
  async getShopsByBrandId(brandId: number): Promise<Shop[]> {
    try {
      return await db.select().from(shops).where(eq(shops.brandId, brandId));
    } catch (error) {
      console.error('[DrizzleStorage] Error getting shops by brand:', error);
      return super.getShopsByBrandId(brandId);
    }
  }

  // Shop operations
  async getShop(id: number): Promise<Shop | undefined> {
    try {
      const result = await db.select().from(shops).where(eq(shops.id, id)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting shop:', error);
      return undefined;
    }
  }

  async getShopByStripeCustomerId(stripeCustomerId: string): Promise<Shop | undefined> {
    try {
      const result = await db.select().from(shops).where(eq(shops.stripeCustomerId, stripeCustomerId)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting shop by Stripe customer ID:', error);
      return undefined;
    }
  }

  async getAllShops(filters?: { query?: string; page?: number; limit?: number }): Promise<{ items: Shop[]; total: number }> {
    try {
      const page = filters?.page || 1;
      const limit = filters?.limit || 20;
      const offset = (page - 1) * limit;
      
      let query = db.select().from(shops);
      
      if (filters?.query) {
        query = query.where(like(shops.name, `%${filters.query}%`)) as any;
      }
      
      const items = await query.limit(limit).offset(offset);
      const totalResult = await db.select().from(shops);
      
      return {
        items,
        total: totalResult.length
      };
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all shops:', error);
      return { items: [], total: 0 };
    }
  }

  async createShop(shop: InsertShop): Promise<Shop> {
    try {
      const result = await db.insert(shops).values(shop).returning();
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error creating shop:', error);
      throw error;
    }
  }

  async updateShop(id: number, shopData: Partial<Shop>): Promise<Shop | undefined> {
    try {
      const result = await db.update(shops)
        .set({ ...shopData, updatedAt: new Date() })
        .where(eq(shops.id, id))
        .returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating shop:', error);
      return undefined;
    }
  }

  async deleteShop(id: number): Promise<boolean> {
    try {
      const result = await db.delete(shops).where(eq(shops.id, id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error deleting shop:', error);
      return false;
    }
  }

  // Override shop credit operations with atomic SQL
  async deductShopCredits(shopId: number, amount: number, userId?: number, description?: string): Promise<number> {
    try {
      // Atomic UPDATE with WHERE clause to prevent negative credits
      const result = await db.update(shops)
        .set({ 
          credits: sql`${shops.credits} - ${amount}`,
          updatedAt: new Date()
        })
        .where(and(
          eq(shops.id, shopId),
          gte(shops.credits, amount)
        ))
        .returning();
      
      if (!result || result.length === 0) {
        // Either shop doesn't exist or insufficient credits
        const shop = await this.getShop(shopId);
        if (!shop) {
          throw new Error("Shop not found");
        }
        throw new Error("Insufficient shop credits");
      }
      
      // If userId is provided, increment their creditsUsed counter
      if (userId) {
        await db.update(users)
          .set({ 
            creditsUsed: sql`${users.creditsUsed} + ${amount}`
          })
          .where(eq(users.id, userId));
      }
      
      const newBalance = result[0].credits || 0;
      console.log(`[DrizzleStorage] Deducted ${amount} credit(s) from shop ${shopId}. New balance: ${newBalance}`);
      if (userId) {
        console.log(`[DrizzleStorage] Incremented creditsUsed for user ${userId} by ${amount}`);
      }
      return newBalance;
    } catch (error) {
      console.error('[DrizzleStorage] Error deducting shop credits:', error);
      throw error;
    }
  }

  // Plan Config operations
  async getPlanConfig(planId: string): Promise<PlanConfig | undefined> {
    try {
      const result = await db.select().from(planConfigs).where(eq(planConfigs.planId, planId)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting plan config:', error);
      return undefined;
    }
  }

  async getAllPlanConfigs(activeOnly: boolean = false): Promise<PlanConfig[]> {
    try {
      const query = db.select().from(planConfigs);
      const result = activeOnly 
        ? await query.where(eq(planConfigs.isActive, true)).orderBy(planConfigs.sortOrder)
        : await query.orderBy(planConfigs.sortOrder);
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all plan configs:', error);
      return [];
    }
  }

  async createPlanConfig(planConfig: InsertPlanConfig): Promise<PlanConfig> {
    try {
      const result = await db.insert(planConfigs).values(planConfig).returning();
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error creating plan config:', error);
      throw error;
    }
  }

  async updatePlanConfig(id: number, planConfigData: Partial<PlanConfig>): Promise<PlanConfig | undefined> {
    try {
      const result = await db.update(planConfigs)
        .set({ ...planConfigData, updatedAt: new Date() })
        .where(eq(planConfigs.id, id))
        .returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating plan config:', error);
      return undefined;
    }
  }

  // Subscription operations
  async getSubscription(id: number): Promise<Subscription | undefined> {
    try {
      const result = await db.select().from(subscriptions).where(eq(subscriptions.id, id)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting subscription:', error);
      return undefined;
    }
  }

  async getAllSubscriptions(): Promise<Subscription[]> {
    try {
      const result = await db.select().from(subscriptions).orderBy(desc(subscriptions.createdAt));
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all subscriptions:', error);
      return [];
    }
  }

  async getSubscriptionByShopId(shopId: number): Promise<Subscription | undefined> {
    try {
      const result = await db.select().from(subscriptions).where(eq(subscriptions.shopId, shopId)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting subscription by shop ID:', error);
      return undefined;
    }
  }

  async createSubscription(subscription: InsertSubscription): Promise<Subscription> {
    try {
      const result = await db.insert(subscriptions).values(subscription).returning();
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error creating subscription:', error);
      throw error;
    }
  }

  async updateSubscription(id: number, subscriptionData: Partial<Subscription>): Promise<Subscription | undefined> {
    try {
      const result = await db.update(subscriptions)
        .set({ ...subscriptionData, updatedAt: new Date() })
        .where(eq(subscriptions.id, id))
        .returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating subscription:', error);
      return undefined;
    }
  }

  // Subscription Usage Stats
  async getShopUserCount(shopId: number): Promise<number> {
    try {
      const result = await db.select({ count: count() })
        .from(users)
        .where(eq(users.shopId, shopId));
      return result[0]?.count || 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting shop user count:', error);
      return 0;
    }
  }

  async getShopEvaluationCount(shopId: number, startDate?: Date): Promise<number> {
    try {
      const conditions = [eq(users.shopId, shopId)];
      if (startDate) {
        conditions.push(gte(tradeIns.createdAt, startDate));
      }
      
      const result = await db.select({ count: count() })
        .from(tradeIns)
        .innerJoin(users, eq(tradeIns.userId, users.id))
        .where(and(...conditions));
      
      return result[0]?.count || 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting shop evaluation count:', error);
      return 0;
    }
  }

  // Override des méthodes TradeIn pour utiliser PostgreSQL
  async getTradeIn(id: number): Promise<TradeIn | undefined> {
    try {
      const result = await db.select().from(tradeIns).where(eq(tradeIns.id, id)).limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-in:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.getTradeIn(id);
    }
  }

  async getAllTradeIns(): Promise<TradeIn[]> {
    try {
      const result = await db.select().from(tradeIns).orderBy(desc(tradeIns.createdAt));
      console.log(`[DrizzleStorage] Database returned ${result.length} trade-ins`);
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting all trade-ins:', error);
      return super.getAllTradeIns();
    }
  }

  async getTradeInsByUserId(userId: number): Promise<TradeIn[]> {
    try {
      const result = await db.select().from(tradeIns)
        .where(eq(tradeIns.userId, userId))
        .orderBy(desc(tradeIns.createdAt));
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-ins by user ID:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.getTradeInsByUserId(userId);
    }
  }

  async getTradeInsByStatus(status: string): Promise<TradeIn[]> {
    try {
      const result = await db.select().from(tradeIns)
        .where(eq(tradeIns.status, status))
        .orderBy(desc(tradeIns.createdAt));
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-ins by status:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.getTradeInsByStatus(status);
    }
  }

  async getTradeInsByShopId(shopId: number): Promise<TradeIn[]> {
    try {
      const { users: usersTable } = await import('@shared/schema');
      const { eq: eqOp, inArray } = await import('drizzle-orm');
      
      const shopUsers = await db.select({ id: usersTable.id }).from(usersTable)
        .where(eqOp(usersTable.shopId, shopId));
      const userIds = shopUsers.map(u => u.id);
      
      if (userIds.length === 0) return [];
      
      const result = await db.select().from(tradeIns)
        .where(inArray(tradeIns.userId, userIds))
        .orderBy(desc(tradeIns.createdAt));
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-ins by shop ID:', error);
      return super.getTradeInsByShopId(shopId);
    }
  }

  async getTradeInsByAssignedStores(shopIds: number[]): Promise<TradeIn[]> {
    if (shopIds.length === 0) return [];
    try {
      const { users: usersTable } = await import('@shared/schema');
      const { inArray } = await import('drizzle-orm');

      const shopUsers = await db.select({ id: usersTable.id }).from(usersTable)
        .where(inArray(usersTable.shopId, shopIds));
      const userIds = shopUsers.map(u => u.id);

      if (userIds.length === 0) return [];

      return await db.select().from(tradeIns)
        .where(inArray(tradeIns.userId, userIds))
        .orderBy(desc(tradeIns.createdAt));
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-ins by assigned stores:', error);
      return super.getTradeInsByAssignedStores(shopIds);
    }
  }

  async getTradeInsByBrandId(brandId: number): Promise<TradeIn[]> {
    try {
      const { inArray } = await import('drizzle-orm');
      const brandShops = await db.select({ id: shops.id }).from(shops).where(eq(shops.brandId, brandId));
      const brandShopIds = brandShops.map(s => s.id);
      if (brandShopIds.length === 0) return [];
      const brandUsers = await db.select({ id: users.id }).from(users).where(inArray(users.shopId, brandShopIds));
      const userIds = brandUsers.map(u => u.id);
      if (userIds.length === 0) return [];
      return await db.select().from(tradeIns).where(inArray(tradeIns.userId, userIds)).orderBy(desc(tradeIns.createdAt));
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-ins by brand:', error);
      return super.getTradeInsByBrandId(brandId);
    }
  }

  async createTradeIn(tradeInData: InsertTradeIn): Promise<TradeIn> {
    try {
      const result = await db.insert(tradeIns).values({
        ...tradeInData,
        status: tradeInData.status || 'pending',
        processingMode: tradeInData.processingMode || 'admin_validation',
        inventoryStatus: tradeInData.inventoryStatus || 'received',
        needsRepair: tradeInData.needsRepair || false,
        currency: tradeInData.currency || 'MAD'
      }).returning();
      
      console.log(`[DrizzleStorage] Trade-in created successfully with ID: ${result[0].id}`);
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error creating trade-in:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.createTradeIn(tradeInData);
    }
  }

  async updateTradeIn(id: number, tradeInData: Partial<TradeIn>): Promise<TradeIn | undefined> {
    try {
      const result = await db.update(tradeIns)
        .set({
          ...tradeInData,
          updatedAt: new Date()
        })
        .where(eq(tradeIns.id, id))
        .returning();
      
      if (result.length > 0) {
        console.log(`[DrizzleStorage] Trade-in ${id} updated successfully`);
        return result[0];
      }
      return undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating trade-in:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.updateTradeIn(id, tradeInData);
    }
  }

  async deleteTradeIn(id: number): Promise<boolean> {
    try {
      const result = await db.delete(tradeIns).where(eq(tradeIns.id, id)).returning();
      console.log(`[DrizzleStorage] Trade-in ${id} deleted:`, result.length > 0);
      return result.length > 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error deleting trade-in:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.deleteTradeIn(id);
    }
  }

  // Override des méthodes TradeIn Events pour utiliser PostgreSQL
  async addTradeInEvent(event: InsertTradeInEvent): Promise<TradeInEvent> {
    try {
      const result = await db.insert(tradeInEvents).values(event).returning();
      console.log(`[DrizzleStorage] TradeIn event created successfully for trade-in ${event.tradeInId}`);
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error creating trade-in event:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.addTradeInEvent(event);
    }
  }

  async listTradeInEvents(tradeInId: number): Promise<TradeInEvent[]> {
    try {
      const result = await db.select()
        .from(tradeInEvents)
        .where(eq(tradeInEvents.tradeInId, tradeInId))
        .orderBy(desc(tradeInEvents.createdAt));
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-in events:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.listTradeInEvents(tradeInId);
    }
  }

  // Override des méthodes TradeIn Logistics pour utiliser PostgreSQL
  async getLogistics(tradeInId: number): Promise<TradeInLogistics | undefined> {
    try {
      const result = await db.select()
        .from(tradeInLogistics)
        .where(eq(tradeInLogistics.tradeInId, tradeInId))
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting trade-in logistics:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.getLogistics(tradeInId);
    }
  }

  async upsertLogistics(logistics: InsertTradeInLogistics): Promise<TradeInLogistics> {
    try {
      // Try to find existing logistics first
      const existing = await this.getLogistics(logistics.tradeInId);
      
      if (existing) {
        // Update existing logistics
        const result = await db
          .update(tradeInLogistics)
          .set({
            ...logistics,
            lastUpdate: new Date(),
          })
          .where(eq(tradeInLogistics.tradeInId, logistics.tradeInId))
          .returning();
        
        console.log(`[DrizzleStorage] TradeIn logistics updated for trade-in ${logistics.tradeInId}`);
        return result[0];
      } else {
        // Create new logistics
        const result = await db
          .insert(tradeInLogistics)
          .values({
            ...logistics,
            lastUpdate: new Date(),
          })
          .returning();
        
        console.log(`[DrizzleStorage] TradeIn logistics created for trade-in ${logistics.tradeInId}`);
        return result[0];
      }
    } catch (error) {
      console.error('[DrizzleStorage] Error upserting trade-in logistics:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.upsertLogistics(logistics);
    }
  }

  async appendCheckpoint(tradeInId: number, checkpoint: any): Promise<TradeInLogistics | undefined> {
    try {
      const logistics = await this.getLogistics(tradeInId);
      if (!logistics) return undefined;

      const checkpoints = Array.isArray(logistics.checkpoints) ? logistics.checkpoints : [];
      checkpoints.push({
        ...checkpoint,
        timestamp: new Date().toISOString(),
      });

      return this.upsertLogistics({
        tradeInId,
        carrier: logistics.carrier,
        trackingNumber: logistics.trackingNumber,
        status: logistics.status,
        checkpoints,
        labelUrl: logistics.labelUrl,
      });
    } catch (error) {
      console.error('[DrizzleStorage] Error appending checkpoint:', error);
      // Fallback sur MemStorage en cas d'erreur
      return super.appendCheckpoint(tradeInId, checkpoint);
    }
  }

  // ========== REPAIR MODULE V1 METHODS ==========
  
  async getWarehouse(id: number): Promise<any | undefined> {
    return super.getWarehouse(id); // Fallback to MemStorage for now
  }

  async getAllWarehouses(): Promise<any[]> {
    return super.getAllWarehouses();
  }

  async createWarehouse(warehouse: any): Promise<any> {
    return super.createWarehouse(warehouse);
  }

  async getVendor(id: number): Promise<any | undefined> {
    return super.getVendor(id);
  }

  async getAllVendors(): Promise<any[]> {
    return super.getAllVendors();
  }

  async createVendor(vendor: any): Promise<any> {
    return super.createVendor(vendor);
  }

  async getPartCatalogById(id: number): Promise<any | undefined> {
    return super.getPartCatalogById(id);
  }

  async getAllPartCatalog(): Promise<any[]> {
    return super.getAllPartCatalog();
  }

  async createPartCatalog(part: any): Promise<any> {
    return super.createPartCatalog(part);
  }

  async getStockItemByPartAndWarehouse(partCatalogId: number, warehouseId: number): Promise<any | undefined> {
    return super.getStockItemByPartAndWarehouse(partCatalogId, warehouseId);
  }

  async reserveStock(stockItemId: number, quantity: number): Promise<void> {
    return super.reserveStock(stockItemId, quantity);
  }

  async getRepairOrderById(id: number): Promise<any | undefined> {
    return super.getRepairOrderById(id);
  }

  async getAllRepairOrders(): Promise<any[]> {
    return super.getAllRepairOrders();
  }

  async createRepairOrder(order: any): Promise<any> {
    return super.createRepairOrder(order);
  }

  async updateRepairOrder(id: number, orderData: any): Promise<any | undefined> {
    return super.updateRepairOrder(id, orderData);
  }

  async getRepairOrderParts(repairOrderId: number): Promise<any[]> {
    return super.getRepairOrderParts(repairOrderId);
  }

  async createRepairOrderPart(part: any): Promise<any> {
    return super.createRepairOrderPart(part);
  }

  async getExternalRepairByOrderId(repairOrderId: number): Promise<any | undefined> {
    return super.getExternalRepairByOrderId(repairOrderId);
  }

  async createExternalRepair(repair: any): Promise<any> {
    return super.createExternalRepair(repair);
  }

  async updateExternalRepair(id: number, repairData: any): Promise<any | undefined> {
    return super.updateExternalRepair(id, repairData);
  }

  async getDataWipeProof(repairOrderId: number): Promise<any | undefined> {
    return super.getDataWipeProof(repairOrderId);
  }

  async createDataWipeProof(proof: any): Promise<any> {
    return super.createDataWipeProof(proof);
  }

  async getRepairDocuments(repairOrderId: number): Promise<any[]> {
    return super.getRepairDocuments(repairOrderId);
  }

  async createRepairDocument(document: any): Promise<any> {
    return super.createRepairDocument(document);
  }

  async getRepairUpdates(repairOrderId: number): Promise<any[]> {
    return super.getRepairUpdates(repairOrderId);
  }

  async createRepairUpdate(update: any): Promise<any> {
    return super.createRepairUpdate(update);
  }

  async getTradeInById(id: number): Promise<TradeIn | undefined> {
    return this.getTradeIn(id);
  }

  // Pricing Data Persistence to Database
  async createDevicePricing(pricingData: InsertDevicePricing): Promise<DevicePricing> {
    try {
      const result = await db.insert(devicePricing).values(pricingData).returning();
      console.log('[DrizzleStorage] Device pricing saved to database:', pricingData.brand, pricingData.model);
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error saving device pricing to database:', error);
      // Fallback to memory storage
      return super.createDevicePricing(pricingData);
    }
  }

  async getAllDevicePricing(): Promise<DevicePricing[]> {
    try {
      const result = await db.select().from(devicePricing);
      console.log('[DrizzleStorage] Retrieved', result.length, 'device prices from database');
      // If database is empty, fallback to memory storage
      if (result.length === 0) {
        console.log('[DrizzleStorage] Database is empty, falling back to memory storage');
        return super.getAllDevicePricing();
      }
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting device pricing from database:', error);
      // Fallback to memory storage
      return super.getAllDevicePricing();
    }
  }

  async getDevicePricingByModel(brand: string, model: string): Promise<DevicePricing | undefined> {
    try {
      const result = await db.select().from(devicePricing)
        .where(and(
          sql`LOWER(${devicePricing.brand}) = LOWER(${brand})`,
          sql`LOWER(${devicePricing.model}) = LOWER(${model})`
        ))
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting device pricing by model:', error);
      return super.getDevicePricingByModel(brand, model);
    }
  }

  async updateDevicePricing(id: number, pricingData: Partial<DevicePricing>): Promise<DevicePricing | undefined> {
    try {
      const result = await db.update(devicePricing)
        .set({ ...pricingData, updatedAt: new Date() })
        .where(eq(devicePricing.id, id))
        .returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating device pricing:', error);
      return super.updateDevicePricing(id, pricingData);
    }
  }

  async deleteDevicePricing(id: number): Promise<boolean> {
    try {
      const result = await db.delete(devicePricing).where(eq(devicePricing.id, id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error deleting device pricing:', error);
      return super.deleteDevicePricing(id);
    }
  }

  async getBrandsModels(): Promise<Record<string, string[]>> {
    try {
      const result = await db.select().from(devicePricing);
      const groupedByBrand: Record<string, string[]> = {};
      const seenModels = new Set<string>();
      
      for (const pricing of result) {
        const brand = pricing.brand.toLowerCase();
        const model = pricing.model.toLowerCase();
        const key = `${brand}|${model}`;
        
        if (!groupedByBrand[brand]) {
          groupedByBrand[brand] = [];
        }
        
        if (!seenModels.has(key)) {
          groupedByBrand[brand].push(model);
          seenModels.add(key);
        }
      }
      
      // Sort models within each brand
      Object.keys(groupedByBrand).forEach(brand => {
        groupedByBrand[brand].sort();
      });
      
      return groupedByBrand;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting brands/models from database:', error);
      return super.getBrandsModels();
    }
  }

  async createRepairCost(repairCostData: InsertRepairCost): Promise<RepairCost> {
    try {
      const result = await db.insert(repairCosts).values(repairCostData).returning();
      console.log('[DrizzleStorage] Repair cost saved to database:', repairCostData.brand, repairCostData.model);
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error saving repair cost to database:', error);
      // Fallback to memory storage
      return super.createRepairCost(repairCostData);
    }
  }

  async getAllRepairCosts(): Promise<RepairCost[]> {
    try {
      const result = await db.select().from(repairCosts);
      console.log('[DrizzleStorage] Retrieved', result.length, 'repair costs from database');
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting repair costs from database:', error);
      // Fallback to memory storage
      return super.getAllRepairCosts();
    }
  }

  async getRepairCostsByModel(brand: string, model: string): Promise<RepairCost | undefined> {
    try {
      const result = await db.select().from(repairCosts)
        .where(and(
          sql`LOWER(${repairCosts.brand}) = LOWER(${brand})`,
          sql`LOWER(${repairCosts.model}) = LOWER(${model})`
        ))
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting repair costs by model:', error);
      return super.getRepairCostsByModel(brand, model);
    }
  }

  async updateRepairCost(id: number, repairCostData: Partial<RepairCost>): Promise<RepairCost | undefined> {
    try {
      const result = await db.update(repairCosts)
        .set({ ...repairCostData, updatedAt: new Date() })
        .where(eq(repairCosts.id, id))
        .returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating repair cost:', error);
      return super.updateRepairCost(id, repairCostData);
    }
  }

  async createGradeDiscount(gradeDiscountData: InsertGradeDiscount): Promise<GradeDiscount> {
    try {
      const result = await db.insert(gradeDiscounts).values(gradeDiscountData).returning();
      console.log('[DrizzleStorage] Grade discount saved to database:', gradeDiscountData.grade);
      return result[0];
    } catch (error) {
      console.error('[DrizzleStorage] Error saving grade discount to database:', error);
      // Fallback to memory storage
      return super.createGradeDiscount(gradeDiscountData);
    }
  }

  async getAllGradeDiscounts(): Promise<GradeDiscount[]> {
    try {
      const result = await db.select().from(gradeDiscounts);
      console.log('[DrizzleStorage] Retrieved', result.length, 'grade discounts from database');
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting grade discounts from database:', error);
      // Fallback to memory storage
      return super.getAllGradeDiscounts();
    }
  }

  async getGradeDiscountByGrade(grade: string): Promise<GradeDiscount | undefined> {
    try {
      const result = await db.select().from(gradeDiscounts)
        .where(sql`LOWER(${gradeDiscounts.grade}) = LOWER(${grade})`)
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting grade discount by grade:', error);
      return super.getGradeDiscountByGrade(grade);
    }
  }

  async getGradeDiscountByTypeAndGrade(type: string, grade: string): Promise<GradeDiscount | undefined> {
    try {
      const result = await db.select().from(gradeDiscounts)
        .where(and(
          sql`LOWER(${gradeDiscounts.type}) = LOWER(${type})`,
          sql`LOWER(${gradeDiscounts.grade}) = LOWER(${grade})`
        ))
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting grade discount by type and grade:', error);
      return undefined;
    }
  }

  async updateGradeDiscount(id: number, gradeDiscountData: Partial<GradeDiscount>): Promise<GradeDiscount | undefined> {
    try {
      const { type, grade, ...safeData } = gradeDiscountData as any;
      const result = await db.update(gradeDiscounts)
        .set({ ...safeData, updatedAt: new Date() })
        .where(eq(gradeDiscounts.id, id))
        .returning();
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating grade discount:', error);
      throw error;
    }
  }

  async deleteGradeDiscount(id: number): Promise<boolean> {
    try {
      const result = await db.delete(gradeDiscounts).where(eq(gradeDiscounts.id, id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error('[DrizzleStorage] Error deleting grade discount:', error);
      return super.deleteGradeDiscount(id);
    }
  }

  // Override des méthodes workflow steps pour utiliser PostgreSQL
  async getAllWorkflowSteps(): Promise<WorkflowStepConfig[]> {
    try {
      const result = await db.select().from(workflowStepConfig).orderBy(workflowStepConfig.stepOrder);
      console.log('[DrizzleStorage] Retrieved', result.length, 'workflow steps from database');
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting workflow steps from database:', error);
      return super.getAllWorkflowSteps();
    }
  }

  async getEnabledWorkflowSteps(): Promise<WorkflowStepConfig[]> {
    try {
      const result = await db.select().from(workflowStepConfig)
        .where(eq(workflowStepConfig.isEnabled, true))
        .orderBy(workflowStepConfig.stepOrder);
      return result;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting enabled workflow steps:', error);
      return super.getEnabledWorkflowSteps();
    }
  }

  async getWorkflowStep(stepId: string): Promise<WorkflowStepConfig | undefined> {
    try {
      const result = await db.select().from(workflowStepConfig)
        .where(eq(workflowStepConfig.stepId, stepId))
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting workflow step:', error);
      return super.getWorkflowStep(stepId);
    }
  }

  async updateWorkflowStep(stepId: string, stepData: Partial<WorkflowStepConfig>): Promise<WorkflowStepConfig | undefined> {
    try {
      const result = await db.update(workflowStepConfig)
        .set({ ...stepData, updatedAt: new Date() })
        .where(eq(workflowStepConfig.stepId, stepId))
        .returning();
      console.log('[DrizzleStorage] Workflow step updated:', stepId);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error updating workflow step:', error);
      return super.updateWorkflowStep(stepId, stepData);
    }
  }

  async getSystemConfig(key: string): Promise<SystemConfig | undefined> {
    try {
      const result = await db.select().from(systemConfig)
        .where(eq(systemConfig.key, key))
        .limit(1);
      return result[0] || undefined;
    } catch (error) {
      console.error('[DrizzleStorage] Error getting system config:', error);
      return super.getSystemConfig(key);
    }
  }

  async setSystemConfig(key: string, value: string, description?: string): Promise<SystemConfig> {
    try {
      const existing = await this.getSystemConfig(key);
      
      if (existing) {
        const result = await db.update(systemConfig)
          .set({ value, description: description ?? existing.description, updatedAt: new Date() })
          .where(eq(systemConfig.key, key))
          .returning();
        console.log('[DrizzleStorage] System config updated:', key);
        return result[0];
      } else {
        const result = await db.insert(systemConfig)
          .values({ key, value, description })
          .returning();
        console.log('[DrizzleStorage] System config created:', key);
        return result[0];
      }
    } catch (error) {
      console.error('[DrizzleStorage] Error setting system config:', error);
      return super.setSystemConfig(key, value, description);
    }
  }
}

// Exporter une instance qui utilise la vraie base de données
export const storage = new DrizzleStorage();