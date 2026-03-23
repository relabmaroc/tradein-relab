import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import rateLimit from "express-rate-limit";
import { storage } from "./storage";
import multer from "multer";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import session from "express-session";
// MemoryStore removed - using singleton storage's sessionStore
import { authenticate, authorize, requireRole, loginUser, registerUser, currentUser } from "./auth";
import "./types"; // Import types to extend Express interfaces
import { processImage, extractDeviceInfo, estimateTradeInValue } from "./ocr";
import { generateTradeInDocument, generateContractDocument } from "./pdf-generator";
import { analyzeDeviceCondition, calculateTradeInValue, generateDeviceDescription, analyzeFunctionalTest, detectTestType, analyzeAestheticPart, calculateAestheticGrade } from "./openai";
import { creditService } from "./credit-service";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { abTestService } from "./ab-test-service";
import { analyzePhoneImageWithGemini } from "./gemini";
import { geminiService } from "./gemini-service";
import { imeiVerificationService } from './imei-verification-service';
import { inventoryService } from "./inventory-service";
import { sendPasswordSetupEmail, sendWelcomeEmailWithPassword } from "./email-service";
import { generateTradeInsExcel } from "./excel-export";
import crypto from "crypto";

import ExcelJS from 'exceljs';
import { getVisionService } from "./vision-service";
import { imageUploadService } from "./image-upload-service";
import { flexibleAnalysisService } from "./flexible-analysis-service";
import { registerReportAnalysisRoutes } from "./report-analysis-routes";
import express from "express";
import { 
  insertTradeInSchema, 
  insertSupportTicketSchema, 
  insertNotificationSchema,
  insertDevicePricingSchema,
  insertRepairCostSchema,
  insertCreditPackageSchema,
  insertCreditTransactionSchema,
  creditPackages,
  insertGradeDiscountSchema,
  insertComponentInventorySchema,
  InsertPromptConfig,
  loginUserInputSchema,
  registerUserInputSchema,
  customerInfoInsertSchema,
  buyerProfileInsertSchema,
  buyerProfileSchema,
  insertTradeInEventSchema,
  insertTradeInLogisticsSchema,
  workflowStepConfig,
  insertWorkflowStepConfigSchema,
  insertShopSchema,
  insertSubscriptionSchema,
  insertUserSchema
} from "@shared/schema";
import { workflowStepConfig as workflowStepConfigTable } from "@shared/schema";
import { notificationService } from "./notification-service";
import { pricingService } from "./pricing-service";
import { notifySlackMinimal } from "./notifySlack";
// WebSocketServer supprimé car maintenant nous utilisons l'intégration Slack
import { registerDeviceDiagnosticRoutes } from "./device-diagnostics";
import { setupSupportRoutes } from "./support-routes";
// import SupportChatService supprimé
import { setupSlackRoutes } from "./slack-routes";
import { slackService } from "./slack-service";
import { tawkWebhookRouter } from "./webhooks/tawk";
import { ZodError } from "zod";
import { createGeminiAnalysisRoutes } from "./gemini-analysis-routes";
import { SimplePriceService } from "./simple-price-service";
import { createFeatureTestRoutes } from "./feature-test-routes";
import { setupRepairRoutes } from "./repair-routes";
import { setupRepairCompatRoutes } from "./repair-compat-routes";

// Helper function to extract device brand and model information for inventory
function extractDeviceInfoForInventory(tradeIn: any): { brand: string; model: string; storage?: string; color?: string } {
  const deviceModel = tradeIn.deviceModel;
  
  // Common brand patterns
  const brandPatterns = {
    'iPhone': 'Apple',
    'iPad': 'Apple',
    'Samsung': 'Samsung',
    'Galaxy': 'Samsung',
    'Huawei': 'Huawei',
    'Xiaomi': 'Xiaomi',
    'OnePlus': 'OnePlus',
    'Google': 'Google',
    'Pixel': 'Google'
  };
  
  // Extract brand
  let brand = 'Unknown';
  let model = deviceModel;
  
  for (const [pattern, brandName] of Object.entries(brandPatterns)) {
    if (deviceModel.toLowerCase().includes(pattern.toLowerCase())) {
      brand = brandName;
      break;
    }
  }
  
  // Extract storage from OCR results if available
  let storage: string | undefined;
  let color: string | undefined;
  
  if (tradeIn.ocrResults && typeof tradeIn.ocrResults === 'object') {
    const ocrData = tradeIn.ocrResults as any;
    
    // Try to extract storage
    if (ocrData.storage || ocrData.specifications?.storage) {
      storage = ocrData.storage || ocrData.specifications?.storage;
    }
    
    // Try to extract color
    if (ocrData.color || ocrData.specifications?.color) {
      color = ocrData.color || ocrData.specifications?.color;
    }
  }
  
  return { brand, model, storage, color };
}

// Helper function to determine device condition from evaluation
function determineCondition(tradeIn: any): string {
  // If we have repair information, lower the condition
  if (tradeIn.needsRepair) {
    return 'C'; // Needs repair
  }
  
  // Try to extract condition from evaluation value compared to a baseline
  const evaluationValue = tradeIn.evaluationValue || 0;
  
  // Basic heuristic based on evaluation value (this could be improved)
  if (evaluationValue >= 500) {
    return 'A'; // Excellent condition
  } else if (evaluationValue >= 300) {
    return 'B'; // Good condition  
  } else if (evaluationValue >= 150) {
    return 'C'; // Fair condition
  } else {
    return 'D'; // Poor condition
  }
}

// Function to add device to inventory after contract signature
async function addToInventoryAfterSignature(tradeIn: any): Promise<void> {
  // Extract device information from trade-in
  const deviceInfo = extractDeviceInfoForInventory(tradeIn);
  
  // Convert trade-in to inventory format
  const inventoryEntry = {
    partnerId: "1", // Internal company ID (string type)
    partnerName: "Trade-In Internal",
    deviceType: tradeIn.deviceType,
    brand: deviceInfo.brand,
    model: deviceInfo.model,
    storage: deviceInfo.storage, // Keep undefined if not available for proper matching
    color: deviceInfo.color, // Keep undefined if not available for proper matching
    condition: determineCondition(tradeIn),
    quantity: 1,
    currentPrice: tradeIn.evaluationValue || 0,
    costPrice: tradeIn.evaluationValue || 0,
    targetMargin: 0.20, // 20% margin by default
    rotationDays: 30,
    location: tradeIn.inventoryLocation || "warehouse",
    notes: `Added from signed contract ${tradeIn.id}. ${tradeIn.needsRepair ? 'Needs repair: ' + tradeIn.repairDetails : 'Good condition'}`
  };
  
  try {
    // Use the inventory service to add the item
    await inventoryService.uploadInventory([inventoryEntry]);
    
    // Update trade-in inventory status 
    await storage.updateTradeIn(tradeIn.id, {
      inventoryStatus: "in_inventory",
      inventoryLocation: inventoryEntry.location
    });
    
    console.log(`[Inventory] Successfully added ${tradeIn.deviceModel} to inventory`);
  } catch (error) {
    console.error('[Inventory] Failed to add device to inventory:', error);
    // Don't throw error - we don't want inventory failures to break contract signing
  }
}

// Setup storage for file uploads - use persistent directory (not temp)
const storage_config = multer.diskStorage({
  destination: (req, file, cb) => {
    // Create uploads directory if it doesn't exist - use persistent storage
    const uploadDir = path.join(process.cwd(), "uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueFileName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueFileName);
  }
});

const upload = multer({ 
  storage: storage_config,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Allow only image files
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.") as any, false);
    }
  }
});

// Separate upload handler for Excel/JSON files
const uploadExcel = multer({ 
  storage: storage_config,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Allow Excel and JSON files
    const allowedMimeTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
      "application/vnd.ms-excel", // .xls
      "application/json", // .json
      "text/csv" // .csv
    ];
    if (allowedMimeTypes.includes(file.mimetype) || file.originalname.endsWith('.xlsx') || file.originalname.endsWith('.json')) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only Excel (.xlsx), JSON, and CSV files are allowed.") as any, false);
    }
  }
});

// Variables pour stocker la configuration des tests (visible uniquement dans ce module)
let selectedTests = [
  "battery", "usb", "network", "wifi", "microphone", 
  "speaker", "touchscreen", "display", "cameras"
];
let diagnosticMode: 'manual' | 'app' = 'manual';

// Importer notre nouveau module de routes API
import { registerApiRoutes } from './api-routes';

// Rate limiter for OCR endpoints — 10 requests per minute per authenticated user
// These routes are protected by authenticate middleware, so userId is always present
const ocrRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req: Request) => `user_${(req as any).session?.user?.id ?? 'anon'}`,
  message: { error: 'Trop de requêtes OCR. Veuillez réessayer dans une minute.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
});

// ─── Working Hours Middleware ─────────────────────────────────────────────────

/**
 * Returns true if `current` (HH:mm) is within [start, end].
 * Handles overnight shifts where end < start (e.g. 22:00–06:00).
 */
function isTimeInRange(current: string, start: string, end: string): boolean {
  if (end < start) {
    // Overnight shift: allowed if after start OR before end
    return current >= start || current <= end;
  }
  return current >= start && current <= end;
}

/**
 * Middleware that blocks requests outside the user's configured working hours.
 * Must be used after `authenticate`.
 */
function checkWorkingHours(actionName: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.id;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ error: 'Unauthorized' });

      const start = (user as any).workingHoursStart || '00:00';
      const end   = (user as any).workingHoursEnd   || '23:59';

      // If no restriction is configured (full day), allow immediately
      if (start === '00:00' && end === '23:59') return next();

      const timezone = (user as any).timezone || 'Africa/Casablanca';

      // Get current HH:mm in user's timezone
      const now = new Date();
      const parts = new Intl.DateTimeFormat('fr-FR', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const hh = parts.find(p => p.type === 'hour')?.value   ?? '00';
      const mm = parts.find(p => p.type === 'minute')?.value ?? '00';
      const currentTime = `${hh}:${mm}`;

      const allowed = isTimeInRange(currentTime, start, end);

      if (!allowed) {
        console.warn(
          `[WorkingHours] BLOCKED userId=${userId} action=${actionName} ` +
          `currentTime=${currentTime} allowed=${start}-${end} tz=${timezone}`
        );
        return res.status(403).json({
          error: 'working_hours_violation',
          message: 'Diagnostics are only allowed during your working hours.',
          workingHoursStart: start,
          workingHoursEnd: end,
          timezone,
        });
      }

      next();
    } catch (err) {
      console.error('[WorkingHours] Middleware error:', err);
      next(); // Fail open so a misconfiguration doesn't block everything
    }
  };
}

// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalise un nom de modèle pour unifier les variantes d'écriture.
 * Ex: "Galaxy S23 Plus" → "Galaxy S23+" ; "S24 plus" → "S24+"
 */
function normalizeModelName(model: string): string {
  return model
    .replace(/\bplus\b/gi, '+')
    .replace(/\s\+/g, '+')
    .replace(/\+\s/g, '+')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Middleware pour servir les fichiers uploadés depuis le répertoire persistant
  const uploadDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadDir));
  
  // Configurer les nouvelles routes API pour l'analyse d'écran
  registerApiRoutes(app);
  
  // Ajouter les routes pour les tests fonctionnels séquentiels
  const featureTestRoutes = createFeatureTestRoutes();
  app.use(featureTestRoutes);
  console.log("Routes de tests fonctionnels séquentiels initialisées");
  
  // Setup session middleware using singleton storage's sessionStore
  // IMPORTANT: Configurer la session AVANT les routes qui utilisent authenticate
  app.use(session({
    secret: process.env.SESSION_SECRET || 'tradein-evaluation-secret',
    resave: false,
    saveUninitialized: false,
    proxy: true,
    cookie: { 
      secure: true,
      httpOnly: true,
      sameSite: 'none',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    },
    store: storage.sessionStore
  }));
  
  // Add current user middleware
  app.use(currentUser);
  
  // Ajouter les routes d'analyse Gemini optimisées (APRÈS session+auth middleware)
  const geminiAnalysisRoutes = createGeminiAnalysisRoutes(authenticate);
  app.use(geminiAnalysisRoutes);
  console.log("Routes d'analyse Gemini initialisées");
  
  // Ajouter les routes du module réparations V1
  setupRepairRoutes(app);
  console.log("Routes du module réparations V1 initialisées");
  
  // Ajouter les routes de compatibilité réparations
  setupRepairCompatRoutes(app);
  console.log("Routes de compatibilité réparations initialisées");
  
  // Ajouter les routes d'analyse de rapports
  registerReportAnalysisRoutes(app);
  console.log("Routes d'analyse de rapports initialisées");
  
  // Routes d'inventaire partenaire supprimées pour reset complet

  // Public API Routes (no authentication required)
  app.get('/api/public/plans', async (req: Request, res: Response) => {
    try {
      const plans = await storage.getAllPlanConfigs(true); // Only active plans
      
      const formattedPlans = plans.map(plan => ({
        planId: plan.planId,
        displayName: plan.displayName,
        description: plan.description,
        monthlyPrice: plan.monthlyPriceCents / 100, // Convert cents to euros
        currency: 'EUR',
        limits: {
          maxUsers: plan.maxUsers === 999999 ? 'Illimité' : plan.maxUsers,
          maxEvaluationsPerMonth: plan.maxEvaluationsPerMonth === 999999 ? 'Illimité' : plan.maxEvaluationsPerMonth,
        },
        features: plan.features || [],
        permissions: {
          aiAnalysis: plan.allowAiAnalysis,
          repairWorkflow: plan.allowRepairWorkflow,
          warehouseManagement: plan.allowWarehouseManagement,
          dataWipeProof: plan.allowDataWipeProof,
          advancedReporting: plan.allowAdvancedReporting,
          prioritySupport: plan.allowPrioritySupport,
          customBranding: plan.allowCustomBranding,
          apiAccess: plan.allowApiAccess,
        },
        recommended: plan.planId === 'professional', // Highlight Professional plan
      }));
      
      res.status(200).json({ ok: true, data: formattedPlans });
    } catch (error) {
      console.error('[Public API] Error fetching plans:', error);
      res.status(500).json({ ok: false, error: 'Erreur lors de la récupération des plans' });
    }
  });

  // Auth Routes
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      // Validate request body with Zod schema
      const validatedInput = registerUserInputSchema.parse(req.body);
      console.log('[Auth] Registration attempt for email:', validatedInput.email);
      
      const newUser = await registerUser(validatedInput);
      
      // Create a shop for the new user automatically with the currency they chose
      const newShop = await storage.createShop({
        name: `Boutique de ${newUser.username}`,
        address: null,
        phone: newUser.phone,
        email: newUser.email,
        currency: validatedInput.currency || "EUR",
      });
      
      // Update user with shopId
      const updatedUser = await storage.updateUser(newUser.id, {
        shopId: newShop.id,
      });
      
      // Create session after successful registration
      const { password, ...userWithoutPassword } = updatedUser!;
      req.session.userId = updatedUser!.id;
      req.session.user = userWithoutPassword;
      
      console.log('[Auth] Registration successful for user:', newUser.username, 'shop:', newShop.id);
      req.session.save((err) => {
        if (err) {
          console.error('[Auth] Session save error on registration:', err);
          return res.status(500).json({ message: 'Session error' });
        }
        res.status(201).json(userWithoutPassword);
      });
    } catch (error) {
      if (error instanceof ZodError) {
        console.log('[Auth] Invalid registration request format:', error.issues);
        const firstError = error.issues[0];
        res.status(400).json({ 
          message: firstError.message || 'Données de formulaire invalides'
        });
      } else if (error instanceof Error) {
        // Check if it's an email or username conflict
        if (error.message.includes("email")) {
          console.log('[Auth] Registration failed: Email already exists');
          res.status(409).json({ message: "Cette adresse email est déjà utilisée" });
        } else if (error.message.includes("nom d'utilisateur")) {
          console.log('[Auth] Registration failed: Username already exists');
          res.status(409).json({ message: "Ce nom d'utilisateur est déjà utilisé" });
        } else {
          console.log('[Auth] Registration failed:', error.message);
          res.status(400).json({ message: error.message });
        }
      } else {
        console.log('[Auth] Unknown registration error');
        res.status(500).json({ message: 'Une erreur inconnue est survenue' });
      }
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      // Validate request body with Zod schema
      const validatedInput = loginUserInputSchema.parse(req.body);
      console.log('[Auth] Login attempt for username:', validatedInput.username);
      
      const user = await loginUser(validatedInput);
      // Store only sanitized user in session (no password)
      const { password, ...userWithoutPassword } = user;
      req.session.userId = user.id;
      req.session.user = userWithoutPassword;
      
      console.log('[Auth] Login successful for user:', user.username);
      console.log('[Auth] Session ID:', req.sessionID);
      
      req.session.save((err) => {
        if (err) {
          console.error('[Auth] Session save error:', err);
          return res.status(500).json({ message: 'Session error' });
        }
        console.log('[Auth] Session saved, sessionId:', req.sessionID, 'userId:', req.session.userId);
        res.status(200).json(userWithoutPassword);
      });
    } catch (error) {
      if (error instanceof ZodError) {
        console.log('[Auth] Invalid login request format:', error.issues);
        res.status(400).json({ message: 'Invalid request format' });
      } else {
        console.log('[Auth] Login failed:', error instanceof Error ? error.message : 'Unknown error');
        res.status(401).json({ message: error instanceof Error ? error.message : 'Authentication failed' });
      }
    }
  });
  
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: 'Failed to logout' });
      }
      res.clearCookie('connect.sid');
      res.status(200).json({ message: 'Logged out successfully' });
    });
  });
  
  app.get('/api/auth/me', authenticate, (req: Request, res: Response) => {
    // User is already attached to request by authenticate middleware
    res.status(200).json(req.user);
  });

  // GET /api/check-working-hours – returns whether the current user may perform diagnostics right now
  app.get('/api/check-working-hours', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.id;
      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ error: 'Unauthorized' });

      const start = (user as any).workingHoursStart || '00:00';
      const end   = (user as any).workingHoursEnd   || '23:59';
      const timezone = (user as any).timezone || 'Africa/Casablanca';

      // No restriction configured
      if (start === '00:00' && end === '23:59') {
        return res.json({ allowed: true, workingHoursStart: start, workingHoursEnd: end, timezone });
      }

      const now   = new Date();
      const parts = new Intl.DateTimeFormat('fr-FR', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const hh   = parts.find(p => p.type === 'hour')?.value   ?? '00';
      const mm   = parts.find(p => p.type === 'minute')?.value ?? '00';
      const currentTime = `${hh}:${mm}`;

      const allowed = isTimeInRange(currentTime, start, end);

      res.json({ allowed, workingHoursStart: start, workingHoursEnd: end, timezone, currentTime });
    } catch (err) {
      console.error('[WorkingHours] Check endpoint error:', err);
      res.json({ allowed: true }); // Fail open
    }
  });

  // Buyer Profile Routes
  const REFURB_TECH_PROFILE = {
    companyName: 'Refurb Tech Sarl',
    ice: '003073462000026',
    address: {
      line1: '46 boulevard zerktouni',
      line2: '',
      postalCode: '',
      city: 'Casablanca',
      country: 'Maroc',
    },
    signerName: '',
    signerTitle: '',
  };

  // GET buyer profile — hardcoded Refurb Tech info only (no POS codes)
  app.get('/api/user/profile/buyer', authenticate, async (_req: Request, res: Response) => {
    res.status(200).json({ buyerProfile: REFURB_TECH_PROFILE });
  });

  // GET POS codes for the current user (seller codes, not buyer info)
  app.get('/api/user/pos-codes', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });
      res.status(200).json({
        posSellerCode: (user as any).posSellerCode || null,
        storeCode: (user as any).storeCode || null,
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch POS codes' });
    }
  });

  // PUT POS codes for the current user
  app.put('/api/user/pos-codes', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const { posSellerCode, storeCode } = req.body;
      const updatedUser = await storage.updateUser(userId, {
        posSellerCode: posSellerCode || null,
        storeCode: storeCode || null,
      } as any);
      if (!updatedUser) return res.status(404).json({ message: 'User not found' });
      res.status(200).json({ success: true, posSellerCode: (updatedUser as any).posSellerCode, storeCode: (updatedUser as any).storeCode });
    } catch (error) {
      res.status(500).json({ message: 'Failed to update POS codes' });
    }
  });

  // PUT /api/user/profile/buyer — no-op (Refurb Tech is hardcoded)
  app.put('/api/user/profile/buyer', authenticate, async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, buyerProfile: REFURB_TECH_PROFILE });
  });

  // Test Configuration Routes
  app.get('/api/user/test-configs', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      res.status(200).json({ testConfigs: user.testConfigs || {} });
    } catch (error) {
      console.error('[Test Configs] Error fetching:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ message: 'Failed to fetch test configurations' });
    }
  });

  app.patch('/api/user/test-configs', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const testConfigs = req.body;
      
      console.log('[Test Configs] Updating test configs for user:', userId);
      
      // Update user with new test configs
      const updatedUser = await storage.updateUser(userId, { testConfigs });
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      console.log('[Test Configs] Test configs updated successfully for user:', userId);
      res.status(200).json({ 
        success: true, 
        testConfigs: updatedUser.testConfigs 
      });
    } catch (error) {
      console.error('[Test Configs] Error updating:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ message: 'Failed to update test configurations' });
    }
  });

  // TradeIn Routes
  app.post('/api/trade-ins', authenticate, checkWorkingHours('create_evaluation'), async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const shopId = req.session.user.shopId;
      
      // Vérifier que l'utilisateur appartient à une boutique
      if (!shopId) {
        return res.status(400).json({ message: 'Utilisateur non associé à une boutique' });
      }
      
      // Parse and validate trade-in data first
      const tradeInData = insertTradeInSchema.parse({
        ...req.body,
        userId
      });
      
      // Create trade-in
      let newTradeIn;
      try {
        console.log('[TradeIn] Création d\'un nouveau trade-in pour user:', userId);
        newTradeIn = await storage.createTradeIn(tradeInData);
        console.log('[TradeIn] Trade-in créé #', newTradeIn.id, '| evaluationValue:', newTradeIn.evaluationValue, '| evaluationStatus:', newTradeIn.evaluationStatus);
      } catch (error) {
        throw error;
      }
      
      // Send Slack notification with validation link if evaluation has a value
      if (newTradeIn.evaluationValue && newTradeIn.evaluationStatus === 'pending') {
        console.log('[TradeIn] ✓ Conditions remplies pour notification Slack (evaluationValue présent + status pending)');
        const appUrl = process.env.REPLIT_DOMAINS 
          ? `https://${process.env.REPLIT_DOMAINS}`
          : 'http://localhost:5000';
        
        const msg = 
          `🔎 Nouvelle estimation à valider\n` +
          `Partner: User #${userId} | Appareil: ${newTradeIn.deviceType} ${newTradeIn.deviceModel}\n` +
          `Prix estimé: ${newTradeIn.evaluationValue} ${newTradeIn.currency || 'MAD'}\n` +
          `➡️ Vérifier : ${appUrl}/admin/estimations/${newTradeIn.id}`;
        
        notifySlackMinimal(msg);
        
        // Create in-app notification for admin/mid_admin users of the same shop (or with shop in assignedStores)
        try {
          const shopUsers = await storage.getUsersByShopId(shopId);
          const directAdmins = shopUsers.filter(u => u.role === 'admin' || u.role === 'mid_admin');
          // Also notify admins who have this shop in their assignedStores (multi-boutique admins)
          const allUsers = await storage.getAllUsersForAdmin();
          const multiAdmins = allUsers.filter(u =>
            (u.role === 'admin' || u.role === 'mid_admin') &&
            u.shopId !== shopId &&
            Array.isArray(u.assignedStores) && (u.assignedStores as number[]).includes(shopId)
          );
          const adminUsers = [...directAdmins, ...multiAdmins];
          for (const admin of adminUsers) {
            await notificationService.createNotification({
              userId: admin.id,
              tradeInId: newTradeIn.id,
              type: 'estimation_pending',
              title: 'Nouvelle estimation à valider',
              message: `${newTradeIn.deviceType} ${newTradeIn.deviceModel} - ${newTradeIn.evaluationValue} ${newTradeIn.currency || 'MAD'}`,
              iconName: 'alert-circle',
              priority: 'high',
            });
          }
          console.log(`[Notifications] ${adminUsers.length} notification(s) créée(s) pour les admins du shop #${shopId}`);
        } catch (notifError) {
          console.error('[Notifications] Erreur lors de la création des notifications:', notifError);
        }
      } else {
        console.log('[TradeIn] ⚠️ Notification Slack standard (pas d\'evaluationValue ou status != pending)');
        const msg =
          `🆕 Trade-In #${newTradeIn.id} | User:${userId} | ${newTradeIn.deviceType} ${newTradeIn.deviceModel}`;
        notifySlackMinimal(msg);
      }
      
      res.status(201).json(newTradeIn);
    } catch (error) {
      console.error('[TradeIn] Erreur lors de la création:', error instanceof Error ? error.message : error);
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid trade-in data', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });
  
  app.get('/api/trade-ins', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const role = req.session.user.role;
      const shopId = req.session.user.shopId;
      
      // Data visibility by role:
      // global_admin → all; brand_manager → all shops in their brand;
      // admin/mid_admin → their shop; store_manager → assigned stores;
      // manager → their shop; commercial → their own trade-ins
      let tradeIns;
      const currentUser = await storage.getUser(userId);
      const userBrandId = currentUser?.brandId;

      if (role === 'global_admin') {
        tradeIns = await storage.getAllTradeIns();
      } else if (role === 'brand_manager' && userBrandId) {
        tradeIns = await storage.getTradeInsByBrandId(userBrandId);
      } else if (role === 'validation_admin') {
        // validation_admin sees all trade-ins for validation purposes
        tradeIns = await storage.getAllTradeIns();
      } else if (role === 'admin' || role === 'mid_admin') {
        const assignedStores = (currentUser?.assignedStores as number[]) || [];
        if (assignedStores.length > 0) {
          tradeIns = await storage.getTradeInsByAssignedStores(assignedStores);
        } else if (shopId) {
          tradeIns = await storage.getTradeInsByShopId(shopId);
        } else {
          tradeIns = await storage.getAllTradeIns();
        }
      } else if (role === 'store_manager') {
        const assignedStores = (currentUser?.assignedStores as number[]) || [];
        tradeIns = await storage.getTradeInsByAssignedStores(assignedStores);
      } else if (role === 'manager' && shopId) {
        // Responsable Boutique sees their whole shop
        tradeIns = await storage.getTradeInsByShopId(shopId);
      } else {
        // commercial sees only their own trade-ins
        tradeIns = await storage.getTradeInsByUserId(userId);
      }
      
      res.status(200).json(tradeIns);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get('/api/trade-ins/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }
      
      const tradeIn = await storage.getTradeInById(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Check authorization: users can only see their own trade-ins, admins can see all, store_managers see assigned stores
      if (role === 'store_manager') {
        const currentUser = await storage.getUser(userId);
        const assignedStores = (currentUser?.assignedStores as number[]) || [];
        if (assignedStores.length > 0) {
          // Verify the trade-in belongs to one of the assigned stores
          const tradeInUser = await storage.getUser(tradeIn.userId);
          if (!tradeInUser || !tradeInUser.shopId || !assignedStores.includes(tradeInUser.shopId)) {
            return res.status(403).json({ message: 'Forbidden: Trade-in not in your assigned stores' });
          }
        } else {
          return res.status(403).json({ message: 'Forbidden: No assigned stores' });
        }
      } else if (role !== 'admin' && role !== 'mid_admin' && role !== 'validation_admin' && tradeIn.userId !== userId) {
        return res.status(403).json({ message: 'Forbidden: You can only view your own trade-ins' });
      }
      
      res.status(200).json(tradeIn);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get('/api/trade-ins/:id/history', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }
      
      const history = await storage.listTradeInEvents(tradeInId);
      res.status(200).json(history);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get('/api/trade-ins/:id/logistics', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }
      
      const logistics = await storage.getLogistics(tradeInId);
      
      if (!logistics) {
        return res.status(404).json({ message: 'Logistics not found' });
      }
      
      res.status(200).json(logistics);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // POST /api/trade-ins/:id/contract - Generate PDF contract
  app.post('/api/trade-ins/:id/contract', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const userId = req.session.user.id;
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }
      
      // Get the trade-in
      const tradeIn = await storage.getTradeInById(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Check authorization: owner, admin, mid_admin, or global_admin can generate
      const reqRole = req.session.user.role;
      const isAdminRole = ['admin', 'mid_admin', 'global_admin'].includes(reqRole);
      if (tradeIn.userId !== userId && !isAdminRole) {
        return res.status(403).json({ message: 'Forbidden: You can only generate contracts for your own trade-ins' });
      }
      
      // Get the user with buyer profile (owner of the trade-in)
      const user = await storage.getUser(tradeIn.userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Buyer = Refurb Tech (hardcoded). POS/RIB codes come from the individual user.
      const enrichedBuyerProfile = {
        ...REFURB_TECH_PROFILE,
        posSellerCode: (user as any).posSellerCode || null,
        storeCode: (user as any).storeCode || null,
        rib: (user as any).rib || null,
        orangeMoneyNumber: (user as any).orangeMoneyNumber || null,
      };

      // Generate the contract PDF
      const pdfBuffer = await generateContractDocument(
        tradeIn,
        enrichedBuyerProfile,
        tradeIn.customerInfo || {},
        { currency: tradeIn.currency || 'MAD' }
      );
      
      // Send the PDF as a download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="contract-TI-${String(tradeInId).padStart(6, '0')}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      res.status(200).send(pdfBuffer);
      
    } catch (error) {
      console.error('[Contract Generation] Error:', error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to generate contract' });
    }
  });

  // POST /api/trade-ins/:id/contract/sign - Sign contract and save signature
  app.post('/api/trade-ins/:id/contract/sign', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const userId = req.session.user.id;
      const { signature } = req.body;
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }
      
      if (!signature || typeof signature !== 'string') {
        return res.status(400).json({ message: 'Signature is required and must be a string' });
      }
      
      // Get the trade-in
      const tradeIn = await storage.getTradeInById(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Check authorization
      if (tradeIn.userId !== userId) {
        return res.status(403).json({ message: 'Forbidden: You can only sign contracts for your own trade-ins' });
      }
      
      // Update trade-in with signature
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
        signature: signature,
        status: 'signed'
      });
      
      if (!updatedTradeIn) {
        return res.status(404).json({ message: 'Failed to save signature' });
      }

      // Slack notification – same channel as estimation validation
      try {
        const appUrl = process.env.REPLIT_DOMAINS
          ? `https://${process.env.REPLIT_DOMAINS}`
          : 'http://localhost:5000';
        const msg =
          `✅ Contrat signé — Trade-In #${tradeInId}\n` +
          `Appareil: ${tradeIn.deviceType} ${tradeIn.deviceModel}\n` +
          `Valeur: ${tradeIn.evaluationValue ?? '—'} ${tradeIn.currency || 'MAD'}\n` +
          `➡️ Voir le dossier : ${appUrl}/admin/estimations/${tradeInId}`;
        notifySlackMinimal(msg);
      } catch (_) {}

      res.status(200).json(updatedTradeIn);
      
    } catch (error) {
      console.error('[Contract Sign] Error:', error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to sign contract' });
    }
  });

  // Upload cosmetic photos with grades
  app.post('/api/trade-ins/:id/cosmetic-photos', authenticate, checkWorkingHours('cosmetic_photos'), upload.array('photos', 10), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const userId = req.session.user.id;
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeInById(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      if (tradeIn.userId !== userId) {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ message: 'No photos provided' });
      }

      // Parse metadata from request body
      let photoMetadata: Array<{ label: string; grade?: string; analysisResult?: any }> = [];
      try {
        photoMetadata = JSON.parse(req.body.metadata || '[]');
      } catch (e) {
        console.warn('[CosmeticPhotos] Could not parse metadata:', e);
      }

      // Build cosmetic media array
      const cosmeticMedia = files.map((file, index) => {
        const meta = photoMetadata[index] || {};
        return {
          stepId: meta.label?.replace(/\s+/g, '-').toLowerCase() || `photo-${index}`,
          label: meta.label || `Photo ${index + 1}`,
          photoUrl: `/uploads/${file.filename}`,
          grade: meta.grade || null,
          analysisResult: meta.analysisResult || null,
          compression: {
            originalSize: parseInt(req.body[`originalSize_${index}`]) || null,
            compressedSize: file.size,
            format: file.mimetype.includes('webp') ? 'webp' : 'jpeg'
          }
        };
      });

      // Update trade-in with cosmetic media
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
        cosmeticMedia: cosmeticMedia,
        screenGrade: req.body.screenGrade || tradeIn.screenGrade,
        caseGrade: req.body.caseGrade || tradeIn.caseGrade
      });

      console.log(`[CosmeticPhotos] Saved ${files.length} photos for trade-in #${tradeInId}`);
      res.status(200).json({ 
        success: true, 
        photosCount: files.length,
        cosmeticMedia 
      });

    } catch (error) {
      console.error('[CosmeticPhotos] Error:', error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Failed to upload photos' });
    }
  });

  app.get('/api/users/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const requestedUserId = parseInt(req.params.id);
      const currentUserId = req.session.user.id;
      const currentUserRole = req.session.user.role;
      
      if (isNaN(requestedUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      // Users can only see their own info unless they're admin
      if (requestedUserId !== currentUserId && currentUserRole !== 'admin' && currentUserRole !== 'mid_admin') {
        return res.status(403).json({ message: 'Forbidden: You can only view your own information' });
      }
      
      const user = await storage.getUser(requestedUserId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Return only safe fields (no password)
      const { password, ...safeUser } = user;
      res.status(200).json(safeUser);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Routes pour le suivi d'inventaire (mid_admin)
  app.get('/api/inventory', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { status, location, needsRepair } = req.query;
      
      // Utiliser les vraies données du storage au lieu des données factices  
      const allTradeIns = await storage.getAllTradeIns();
      let filteredTradeIns = allTradeIns;
      
      // Appliquer les filtres si spécifiés
      if (status) {
        filteredTradeIns = filteredTradeIns.filter(item => 
          item.inventoryStatus === status || item.status === status
        );
      }
      
      if (location) {
        filteredTradeIns = filteredTradeIns.filter(item => 
          item.inventoryLocation === location
        );
      }
      
      if (needsRepair !== undefined) {
        const needsRepairBool = needsRepair === 'true';
        filteredTradeIns = filteredTradeIns.filter(item => 
          item.needsRepair === needsRepairBool
        );
      }
      
      // Supprimer estimatedDays des repairComponents
      const sanitizedTradeIns = filteredTradeIns.map(tradeIn => ({
        ...tradeIn,
        repairComponents: ((tradeIn.repairComponents as any[]) || []).map(({ estimatedDays, ...rest }: any) => rest)
      }));
      
      res.status(200).json(sanitizedTradeIns);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // PATCH /api/inventory/:id - Update inventory information
  app.patch('/api/inventory/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const { inventoryLocation, inventoryStatus, needsRepair, repairDetails, repairCost, repairComponents } = req.body;
      
      const updateData: any = {};
      if (inventoryLocation !== undefined) updateData.inventoryLocation = inventoryLocation;
      if (inventoryStatus !== undefined) updateData.inventoryStatus = inventoryStatus;  
      if (needsRepair !== undefined) updateData.needsRepair = needsRepair;
      if (repairDetails !== undefined) updateData.repairDetails = repairDetails;
      if (repairCost !== undefined) updateData.repairCost = repairCost;
      
      // Supprimer estimatedDays des repairComponents si fourni
      if (repairComponents !== undefined) {
        updateData.repairComponents = repairComponents.map(({ estimatedDays, ...rest }) => rest);
      }
      
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, updateData);
      
      if (!updatedTradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      res.status(200).json(updatedTradeIn);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // Helper function pour supprimer estimatedDays des repairComponents
  const stripEstimatedDays = (components: any[]) => 
    (components || []).map(({ estimatedDays, ...rest }) => rest);

  // Statistiques d'inventaire
  app.get('/api/inventory/stats', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const allTradeIns = await storage.getAllTradeIns();
      const totalDevices = allTradeIns.length;
      const needingRepair = allTradeIns.filter(t => t.needsRepair).length;
      const completed = allTradeIns.filter(t => t.status === 'completed').length;
      
      res.status(200).json({
        totalDevices,
        needingRepair,
        completed,
        repairRate: totalDevices > 0 ? Math.round((needingRepair / totalDevices) * 100) : 0
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // Generic trade-in update endpoint (status changes like decline)
  app.patch('/api/trade-ins/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }

      if (tradeIn.userId !== (req as any).user.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const { status, evaluationStatus } = req.body;
      const updateData: any = {};
      if (status) updateData.status = status;
      if (evaluationStatus) updateData.evaluationStatus = evaluationStatus;

      const updated = await storage.updateTradeIn(tradeInId, updateData);
      res.json(updated);
    } catch (error: any) {
      console.error('[PATCH /api/trade-ins/:id] Error:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  });

  // PATCH /api/trade-ins/:id/progress - Save draft progress at each evaluation step
  app.patch('/api/trade-ins/:id/progress', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const userId = req.session.user.id;

      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeInById(tradeInId);
      if (!tradeIn) return res.status(404).json({ error: 'Trade-in not found' });
      if (tradeIn.userId !== userId) return res.status(403).json({ error: 'Forbidden' });

      // Allowed fields for progress saving
      const allowed = [
        'deviceModel', 'deviceType', 'serialNumber', 'deviceStorage',
        'photoUrl', 'ocrResults', 'screenGrade', 'caseGrade', 'screenCracked',
        'cosmeticMedia', 'featureChecklist', 'evaluationValue', 'pricingFactors',
        'evaluationStatus', 'status', 'businessMeta',
        'rightSideGrade', 'leftSideGrade', 'topSideGrade', 'bottomSideGrade',
      ];

      const updateData: any = {};
      for (const field of allowed) {
        if (req.body[field] !== undefined) updateData[field] = req.body[field];
      }

      // Merge draftStep into existing businessMeta (don't overwrite other meta)
      if (req.body.draftStep !== undefined) {
        const existingMeta = (tradeIn.businessMeta as any) || {};
        updateData.businessMeta = { ...existingMeta, draftStep: req.body.draftStep };
      }

      const updated = await storage.updateTradeIn(tradeInId, updateData);

      // Si le draft vient d'être finalisé en "pending", envoyer les notifications admin
      const wasDraft = tradeIn.evaluationStatus === 'draft';
      const isNowPending = updateData.evaluationStatus === 'pending';
      if (wasDraft && isNowPending && updated?.evaluationValue) {
        const shopId = (await storage.getUser(userId))?.shopId;
        if (shopId) {
          const appUrl = process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS}` : 'http://localhost:5000';
          const msg =
            `🔎 Nouvelle estimation à valider\n` +
            `Partner: User #${userId} | Appareil: ${updated.deviceType} ${updated.deviceModel}\n` +
            `Prix estimé: ${updated.evaluationValue} ${updated.currency || 'MAD'}\n` +
            `➡️ Vérifier : ${appUrl}/admin/estimations/${updated.id}`;
          notifySlackMinimal(msg);

          try {
            const shopUsers = await storage.getUsersByShopId(shopId);
            const directAdmins = shopUsers.filter(u => u.role === 'admin' || u.role === 'mid_admin');
            const allUsers = await storage.getAllUsersForAdmin();
            const multiAdmins = allUsers.filter(u =>
              (u.role === 'admin' || u.role === 'mid_admin') &&
              u.shopId !== shopId &&
              Array.isArray(u.assignedStores) && (u.assignedStores as number[]).includes(shopId)
            );
            for (const admin of [...directAdmins, ...multiAdmins]) {
              await notificationService.createNotification({
                userId: admin.id, tradeInId: updated.id, type: 'estimation_pending',
                title: 'Nouvelle estimation à valider',
                message: `${updated.deviceType} ${updated.deviceModel} - ${updated.evaluationValue} ${updated.currency || 'MAD'}`,
                iconName: 'alert-circle', priority: 'high',
              });
            }
          } catch (notifError) {
            console.error('[Progress] Erreur notification:', notifError);
          }
        }
      }

      res.json(updated);
    } catch (error: any) {
      console.error('[PATCH /api/trade-ins/:id/progress] Error:', error);
      res.status(500).json({ error: error.message || 'Internal server error' });
    }
  });

  // Customer info update endpoint  
  app.patch('/api/trade-ins/:id/customer-info', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      // Valider le customerInfo avec le schema Zod
      const validatedCustomerInfo = customerInfoInsertSchema.parse(req.body);
      
      const updateData = {
        customerInfo: validatedCustomerInfo
      };
      
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, updateData);
      
      if (!updatedTradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      // Supprimer estimatedDays des repairComponents dans la réponse
      const responseTradeIn = {
        ...updatedTradeIn,
        repairComponents: stripEstimatedDays(updatedTradeIn.repairComponents)
      };
      
      res.status(200).json(responseTradeIn);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // OCR ID Document endpoint - Analyze ID document photo with Gemini AI
  app.post('/api/trade-ins/:id/ocr-id-document', authenticate, checkWorkingHours('ocr_id_document'), ocrRateLimiter, upload.single('idDocument'), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      if (!req.file) {
        return res.status(400).json({ error: 'No ID document image provided' });
      }
      
      const filePath = req.file.path;
      const idDocumentUrl = `/uploads/${req.file.filename}`;
      
      // Persist the file URL FIRST to prevent data loss if AI analysis fails
      await storage.updateTradeIn(tradeInId, { idDocumentUrl });
      console.log('[OCR] ID document photo persisted:', idDocumentUrl);
      
      // Check if Gemini service is available
      if (!geminiService.isAvailable()) {
        console.log('[OCR] Gemini service unavailable, photo saved but OCR skipped');
        
        return res.status(200).json({
          success: false,
          error: 'AI OCR service unavailable - photo saved for manual review',
          rawText: '',
          data: null,
          idDocumentUrl
        });
      }
      
      // Create OCR prompt for ID document extraction
      const ocrPrompt = `Vous êtes un expert en analyse de documents d'identité. Analysez cette image d'une pièce d'identité (carte d'identité, passeport, permis de conduire, etc.) et extrayez les informations suivantes.

INSTRUCTIONS:
1. Extrayez le NOM de famille (lastName)
2. Extrayez le PRÉNOM (firstName)  
3. Extrayez le NUMÉRO du document (idNumber) - peut être au format alphanumérique
4. Extrayez le NUMÉRO DE TÉLÉPHONE (phone) si visible sur le document
5. Extrayez l'ADRESSE si visible:
   - Ligne 1 de l'adresse (line1)
   - Ligne 2 optionnelle (line2)
   - Code postal (postalCode)
   - Ville (city)

RÈGLES IMPORTANTES:
- Transcrivez le texte EXACTEMENT comme il apparaît sur le document
- Si une information n'est pas visible ou illisible, laissez le champ vide ""
- Ne faites pas d'hypothèses - extrayez uniquement ce qui est clairement visible
- Pour les accents français/arabes, conservez-les
- Les noms peuvent être en MAJUSCULES sur le document

Retournez UNIQUEMENT un objet JSON valide avec cette structure exacte:
{
  "success": true,
  "data": {
    "firstName": { "value": "PRÉNOM", "confidence": 0.0-1.0 },
    "lastName": { "value": "NOM", "confidence": 0.0-1.0 },
    "idNumber": { "value": "NUMÉRO", "confidence": 0.0-1.0 },
    "phone": { "value": "TÉLÉPHONE", "confidence": 0.0-1.0 },
    "address": {
      "line1": { "value": "ADRESSE LIGNE 1", "confidence": 0.0-1.0 },
      "line2": { "value": "ADRESSE LIGNE 2", "confidence": 0.0-1.0 },
      "postalCode": { "value": "CODE POSTAL", "confidence": 0.0-1.0 },
      "city": { "value": "VILLE", "confidence": 0.0-1.0 }
    }
  }
}

Si l'image n'est pas une pièce d'identité valide ou est illisible:
{
  "success": false,
  "error": "Description du problème"
}`;

      try {
        // Call Gemini service for OCR analysis
        const analysisResult = await geminiService.analyzeImage(filePath, ocrPrompt);
        
        console.log('[OCR] Gemini analysis complete');
        
        // Return the OCR results
        res.status(200).json({
          success: analysisResult.success !== false,
          data: analysisResult.data || null,
          rawText: analysisResult.rawText || '',
          idDocumentUrl,
          error: analysisResult.error || null
        });
        
      } catch (analysisError) {
        console.error('[OCR] Gemini analysis error:', analysisError);
        
        // Photo is already saved - return success with OCR failure notice
        res.status(200).json({
          success: false,
          error: 'OCR analysis failed - photo saved for manual review',
          message: analysisError instanceof Error ? analysisError.message : 'Unknown error',
          idDocumentUrl,
          data: null
        });
      }
      
    } catch (error) {
      console.error('[OCR] Error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Admin pricing endpoints - GET device pricing
  app.get('/api/admin/pricing/devices', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      const devicePricings = await storage.getAllDevicePricing();
      res.status(200).json(devicePricings);
    } catch (error) {
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // PUT device pricing - Update individual device price
  app.put('/api/admin/pricing/devices/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ message: 'Invalid device ID' });
      }
      
      const { basePrice, storageUpcharges, colorUpcharges, model, deviceType, brand,
              storage64GB, storage128GB, storage256GB, storage512GB, storage1TB } = req.body;
      
      const updateData: any = {};
      if (basePrice !== undefined) updateData.basePrice = basePrice;
      if (model !== undefined) updateData.model = model;
      if (deviceType !== undefined) updateData.deviceType = deviceType;
      if (brand !== undefined) updateData.brand = brand;
      
      // Handle storageUpcharges - either as object or individual keys from frontend
      if (storageUpcharges !== undefined) {
        updateData.storageUpcharges = storageUpcharges;
      } else if (storage64GB !== undefined || storage128GB !== undefined || 
                 storage256GB !== undefined || storage512GB !== undefined || storage1TB !== undefined) {
        // Get existing device to merge storage upcharges
        const existingDevice = await storage.getDevicePricing(id);
        const existingStorage = existingDevice?.storageUpcharges || {};
        updateData.storageUpcharges = {
          ...existingStorage,
          ...(storage64GB !== undefined && { '64GB': storage64GB }),
          ...(storage128GB !== undefined && { '128GB': storage128GB }),
          ...(storage256GB !== undefined && { '256GB': storage256GB }),
          ...(storage512GB !== undefined && { '512GB': storage512GB }),
          ...(storage1TB !== undefined && { '1TB': storage1TB })
        };
      }
      
      if (colorUpcharges !== undefined) updateData.colorUpcharges = colorUpcharges;
      
      const updatedDevice = await storage.updateDevicePricing(id, updateData);
      
      if (!updatedDevice) {
        return res.status(404).json({ message: 'Device not found' });
      }
      
      console.log(`[Pricing] Updated device ${id}:`, updateData);
      res.status(200).json(updatedDevice);
    } catch (error) {
      console.error('[Pricing] Error updating device:', error);
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // GET grade discounts
  app.get('/api/admin/pricing/grades', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      const gradeDiscounts = await storage.getAllGradeDiscounts();
      res.status(200).json(gradeDiscounts);
    } catch (error) {
      res.status(500).json({ message: (error as Error).message });
    }
  });

  app.patch('/api/admin/pricing/grades/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "ID invalide" });
      }
      const { discountPercentage, description } = req.body;
      const updateData: any = {};
      if (discountPercentage !== undefined) updateData.discountPercentage = parseFloat(discountPercentage);
      if (description !== undefined) updateData.description = description;

      console.log(`[API] Updating grade discount ${id} with:`, updateData);
      const updated = await storage.updateGradeDiscount(id, updateData);
      if (!updated) {
        return res.status(404).json({ message: "Grade non trouvé" });
      }
      console.log(`[API] Grade discount ${id} updated:`, updated);
      res.status(200).json(updated);
    } catch (error: any) {
      console.error('[API] Error updating grade discount:', error);
      if (error.code === '23505') {
        return res.status(409).json({ message: "Un grade avec ce type et cette valeur existe déjà" });
      }
      res.status(500).json({ message: (error as Error).message });
    }
  });

  app.delete('/api/admin/pricing/grades/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "ID invalide" });
      }
      const deleted = await storage.deleteGradeDiscount(id);
      if (!deleted) {
        return res.status(404).json({ message: "Grade non trouvé" });
      }
      console.log(`[API] Grade discount ${id} deleted`);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('[API] Error deleting grade discount:', error);
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // Admin repair management endpoints
  app.get('/api/admin/pricing/repairs', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      // Force cache invalidation
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      
      const repairCosts = await storage.getAllRepairCosts();
      res.status(200).json(repairCosts);
    } catch (error) {
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // GET simple pricing rules (for battery discount, grades, etc.) - PUBLIC endpoint
  app.get('/api/admin/pricing-rules', async (req: Request, res: Response) => {
    try {
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      const rules = await storage.getSimplePricingRules();
      console.log('[API] GET /api/admin/pricing-rules - Returning rules:', rules);
      res.status(200).json(rules);
    } catch (error) {
      console.error('[API] GET /api/admin/pricing-rules - Error:', error);
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // PUT simple pricing rules - Save all rules including battery discount
  app.put('/api/admin/pricing-rules', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const rules = req.body;
      
      if (!rules || !rules.cosmetic || !rules.functional) {
        return res.status(400).json({ message: 'Invalid rules format' });
      }
      
      // Save rules to storage
      await storage.saveSimplePricingRules(rules);
      
      // Also save batteryDiscountRate to SystemConfig for fast access
      if (rules.batteryDiscountRate !== undefined) {
        await storage.setSystemConfig('batteryDiscountRate', rules.batteryDiscountRate.toString(), 'Battery discount rate (% per % missing)');
      }
      
      // Save samsungBatteryWeakDeduction to SystemConfig
      if (rules.samsungBatteryWeakDeduction !== undefined) {
        await storage.setSystemConfig('samsungBatteryWeakDeduction', rules.samsungBatteryWeakDeduction.toString(), 'Samsung weak battery flat deduction (DHS)');
      }
      
      console.log('[API] PUT /api/admin/pricing-rules - Updated all rules');
      res.status(200).json({ success: true, rules });
    } catch (error) {
      console.error('[API] PUT /api/admin/pricing-rules - Error:', error);
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // PATCH simple pricing rules - Update battery discount rate only
  app.patch('/api/admin/pricing-rules/battery-discount', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { batteryDiscountRate } = req.body;
      
      if (batteryDiscountRate === undefined || batteryDiscountRate === null) {
        return res.status(400).json({ message: 'batteryDiscountRate is required' });
      }
      
      const rate = parseFloat(batteryDiscountRate.toString());
      if (isNaN(rate) || rate < 0) {
        return res.status(400).json({ message: 'batteryDiscountRate must be a valid positive number' });
      }
      
      // Get current rules and update batteryDiscountRate
      const currentRules = await storage.getSimplePricingRules();
      const updatedRules = { ...currentRules, batteryDiscountRate: rate };
      await storage.saveSimplePricingRules(updatedRules);
      
      // Also save to SystemConfig
      await storage.setSystemConfig('batteryDiscountRate', rate.toString(), 'Battery discount rate (% per % missing)');
      
      console.log('[API] PATCH /api/admin/pricing-rules/battery-discount - Updated:', rate);
      res.status(200).json({ success: true, batteryDiscountRate: rate });
    } catch (error) {
      console.error('[API] PATCH /api/admin/pricing-rules/battery-discount - Error:', error);
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // GET brands and models
  app.get('/api/devices/brands-models', async (req: Request, res: Response) => {
    try {
      const brandsModels = await storage.getBrandsModels();
      res.json(brandsModels);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // POST /api/admin/pricing/devices/upload - Upload device pricing from Excel
  app.post('/api/admin/pricing/devices/upload', authenticate, authorize(['admin', 'mid_admin']), uploadExcel.single('file'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(fileBuffer as unknown as ArrayBuffer);
      const worksheet = workbook.worksheets[0];
      
      const headers: string[] = [];
      const rows: any[] = [];
      
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          row.eachCell((cell) => {
            headers.push(String(cell.value || ''));
          });
          return;
        }
        const rowData: Record<string, any> = {};
        row.eachCell((cell, colNumber) => {
          const header = headers[colNumber - 1];
          if (header) {
            rowData[header] = cell.value;
          }
        });
        rows.push(rowData);
      });

      console.log('[Device Upload] Total rows in Excel:', rows.length);
      console.log('[Device Upload] First row sample:', rows[0]);

      const savedPrices = [];
      let skippedCount = 0;
      
      for (const row of rows) {
        // Normalize column names (handle case-insensitive matching)
        const normalizedRow = {
          deviceType: row.deviceType || row['Device Type'] || row['device_type'] || 'phone',
          brand: row.brand || row['Brand'] || row['brand'] || '',
          model: row.model || row['Model'] || row['model'] || '',
          basePrice: row.basePrice || row['Base Price'] || row['base_price'] || row['Price'] || undefined,
          storageUpcharges: row.storageUpcharges || row['Storage Upcharges'] || row['storage_upcharges'],
          colorUpcharges: row.colorUpcharges || row['Color Upcharges'] || row['color_upcharges']
        };

        if (!normalizedRow.brand || !normalizedRow.model || normalizedRow.basePrice === undefined) {
          console.log('[Device Upload] Skipping invalid row:', { brand: normalizedRow.brand, model: normalizedRow.model, basePrice: normalizedRow.basePrice });
          skippedCount++;
          continue; // Skip invalid rows
        }

        try {
          const brandTrim = String(normalizedRow.brand).trim();
          const modelTrim = String(normalizedRow.model).trim();
          const basePriceValue = parseFloat(String(normalizedRow.basePrice));
          
          // Build storageUpcharges from individual columns or JSON object
          let storageUp: Record<string, number> = {};
          if (normalizedRow.storageUpcharges) {
            storageUp = typeof normalizedRow.storageUpcharges === 'string' 
              ? JSON.parse(normalizedRow.storageUpcharges) 
              : normalizedRow.storageUpcharges;
          } else {
            // Check for individual storage columns (64GB, 128GB, 256GB, 512GB, 1TB)
            if (row['64GB'] !== undefined) storageUp['64GB'] = parseFloat(row['64GB']) || 0;
            if (row['128GB'] !== undefined) storageUp['128GB'] = parseFloat(row['128GB']) || 0;
            if (row['256GB'] !== undefined) storageUp['256GB'] = parseFloat(row['256GB']) || 0;
            if (row['512GB'] !== undefined) storageUp['512GB'] = parseFloat(row['512GB']) || 0;
            if (row['1TB'] !== undefined) storageUp['1TB'] = parseFloat(row['1TB']) || 0;
          }
          
          const colorUp = normalizedRow.colorUpcharges ? (typeof normalizedRow.colorUpcharges === 'string' ? JSON.parse(normalizedRow.colorUpcharges) : normalizedRow.colorUpcharges) : {};

          // Check if device pricing already exists
          const existingDevice = await storage.getDevicePricingByModel(brandTrim, modelTrim);
          
          let pricing;
          if (existingDevice) {
            // Update existing device pricing
            pricing = await storage.updateDevicePricing(existingDevice.id, {
              deviceType: normalizedRow.deviceType,
              basePrice: basePriceValue,
              storageUpcharges: storageUp,
              colorUpcharges: colorUp
            });
            console.log('[Device Upload] Updated:', { brand: brandTrim, model: modelTrim, basePrice: basePriceValue });
          } else {
            // Create new device pricing
            pricing = await storage.createDevicePricing({
              deviceType: normalizedRow.deviceType,
              brand: brandTrim,
              model: modelTrim,
              basePrice: basePriceValue,
              storageUpcharges: storageUp,
              colorUpcharges: colorUp
            });
            console.log('[Device Upload] Created:', { brand: brandTrim, model: modelTrim, basePrice: basePriceValue });
          }
          savedPrices.push(pricing);
        } catch (rowError) {
          console.error('[Device Upload] Error saving row:', rowError);
          skippedCount++;
        }
      }

      console.log('[Device Upload] Summary - Saved:', savedPrices.length, 'Skipped:', skippedCount);

      res.status(200).json({
        ok: true,
        message: `Successfully imported ${savedPrices.length} device prices (${skippedCount} skipped)`,
        data: savedPrices
      });
    } catch (error) {
      console.error('Device pricing upload error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // POST /api/admin/pricing/repairs/upload - Upload repair costs from Excel
  app.post('/api/admin/pricing/repairs/upload', authenticate, authorize(['admin', 'mid_admin']), uploadExcel.single('file'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(fileBuffer as unknown as ArrayBuffer);
      const worksheet = workbook.worksheets[0];
      
      const headers: string[] = [];
      const rows: any[] = [];
      
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          row.eachCell((cell) => {
            headers.push(String(cell.value || ''));
          });
          return;
        }
        const rowData: Record<string, any> = {};
        row.eachCell((cell, colNumber) => {
          const header = headers[colNumber - 1];
          if (header) {
            rowData[header] = cell.value;
          }
        });
        rows.push(rowData);
      });

      console.log('[Repair Upload] Total rows in Excel:', rows.length);
      if (rows.length > 0) console.log('[Repair Upload] First row sample:', rows[0]);

      const savedRepairs = [];
      let skippedCount = 0;
      const knownColumns = ['deviceType', 'Device Type', 'device_type', 'brand', 'Brand', 'model', 'Model', 'repairs', 'Repairs'];

      for (const row of rows) {
        try {
          // Extract known columns
          const deviceType = row.deviceType || row['Device Type'] || row['device_type'] || 'phone';
          const brand = row.brand || row['Brand'] || row['brand'] || '';
          const model = row.model || row['Model'] || row['model'] || '';

          if (!brand || !model) {
            console.log('[Repair Upload] Skipping row - missing brand or model:', { brand, model });
            skippedCount++;
            continue;
          }

          // Build repairs object from all other columns (dynamic repair costs)
          const repairs: any = {};
          for (const [key, value] of Object.entries(row)) {
            // Skip known metadata columns
            if (!knownColumns.includes(key) && value !== null && value !== undefined && value !== '') {
              // Convert value to number if it's numeric
              repairs[key] = typeof value === 'number' ? value : parseFloat(String(value)) || value;
            }
          }

          // If no repairs found in dynamic columns, skip
          if (Object.keys(repairs).length === 0) {
            console.log('[Repair Upload] Skipping row - no repair columns found:', { brand, model });
            skippedCount++;
            continue;
          }

          // Check if repair cost already exists for this brand/model
          const existingRepair = await storage.getRepairCostsByModel(String(brand).trim(), String(model).trim());
          
          let repairCost;
          if (existingRepair) {
            // Update existing repair cost
            repairCost = await storage.updateRepairCost(existingRepair.id, {
              deviceType: deviceType,
              repairs: repairs
            });
            console.log('[Repair Upload] Updated:', { brand, model, repairCount: Object.keys(repairs).length });
          } else {
            // Create new repair cost
            repairCost = await storage.createRepairCost({
              deviceType: deviceType,
              brand: String(brand).trim(),
              model: String(model).trim(),
              repairs: repairs
            });
            console.log('[Repair Upload] Created:', { brand, model, repairCount: Object.keys(repairs).length });
          }
          savedRepairs.push(repairCost);
        } catch (rowError) {
          console.error('[Repair Upload] Error saving row:', rowError);
          skippedCount++;
        }
      }

      console.log('[Repair Upload] Summary - Saved:', savedRepairs.length, 'Skipped:', skippedCount);

      res.status(200).json({
        ok: true,
        message: `Successfully imported ${savedRepairs.length} repair costs (${skippedCount} skipped)`,
        data: savedRepairs
      });
    } catch (error) {
      console.error('Repair costs upload error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // POST /api/admin/pricing/grades/upload - Upload grade discounts from Excel
  app.post('/api/admin/pricing/grades/upload', authenticate, authorize(['admin', 'mid_admin']), uploadExcel.single('file'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(fileBuffer as unknown as ArrayBuffer);
      const worksheet = workbook.worksheets[0];
      
      const headers: string[] = [];
      const rows: any[] = [];
      
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          row.eachCell((cell) => {
            headers.push(String(cell.value || ''));
          });
          return;
        }
        const rowData: Record<string, any> = {};
        row.eachCell((cell, colNumber) => {
          const header = headers[colNumber - 1];
          if (header) {
            rowData[header] = cell.value;
          }
        });
        rows.push(rowData);
      });

      console.log('[Grade Upload] Total rows in Excel:', rows.length);
      if (rows.length > 0) console.log('[Grade Upload] First row sample:', rows[0]);

      const savedGrades = [];
      let skippedCount = 0;
      const knownColumns = ['type', 'Type', 'grade', 'Grade', 'discountPercentage', 'Discount Percentage', 'discount_percentage', 'discount', 'description', 'Description'];

      for (const row of rows) {
        try {
          // Extract metadata columns from explicit columns first
          let type = row.type || row['Type'] || '';
          const grade = row.grade || row['Grade'] || row['grade'] || '';
          const discountPercentage = row.discountPercentage || row['Discount Percentage'] || row['discount_percentage'] || row['discount'];

          if (!grade) {
            console.log('[Grade Upload] Skipping row - missing grade:', { grade });
            skippedCount++;
            continue;
          }

          if (discountPercentage === undefined) {
            console.log('[Grade Upload] Skipping row - missing discount percentage:', { grade, type });
            skippedCount++;
            continue;
          }

          // Build discounts object from all OTHER columns (dynamic, non-metadata columns)
          const discounts: any = {};
          for (const [key, value] of Object.entries(row)) {
            // Skip known metadata columns
            if (!knownColumns.includes(key) && value !== null && value !== undefined && value !== '') {
              // Convert value to number if it's numeric
              discounts[key] = typeof value === 'number' ? value : parseFloat(String(value)) || value;
            }
          }

          // If explicit type is provided, use it. Otherwise check for dynamic discount columns
          if (type) {
            // Use explicit type from column
            const gradeTrim = String(grade).trim();
            const discountNum = parseFloat(String(discountPercentage));
            
            // Check if grade discount already exists
            const existingGrade = await storage.getGradeDiscountByTypeAndGrade(type, gradeTrim);
            
            let gradeDiscount;
            if (existingGrade) {
              gradeDiscount = await storage.updateGradeDiscount(existingGrade.id, {
                discountPercentage: discountNum,
                description: row.description || row['Description'] || ''
              });
              console.log('[Grade Upload] Updated:', { type, grade: gradeTrim, discount: discountNum });
            } else {
              gradeDiscount = await storage.createGradeDiscount({
                type: type,
                grade: gradeTrim,
                discountPercentage: discountNum,
                description: row.description || row['Description'] || ''
              });
              console.log('[Grade Upload] Created:', { type, grade: gradeTrim, discount: discountNum });
            }
            savedGrades.push(gradeDiscount);
          } else if (Object.keys(discounts).length > 0) {
            for (const [gradeType, discountValue] of Object.entries(discounts)) {
              try {
                const gradeTrim = String(grade).trim();
                const discountNum = typeof discountValue === 'number' ? discountValue : parseFloat(String(discountValue));
                
                // Check if grade discount already exists for this type + grade combo
                const existingGrade = await storage.getGradeDiscountByTypeAndGrade(gradeType, gradeTrim);
                
                let gradeDiscount;
                if (existingGrade) {
                  // Update existing grade discount
                  gradeDiscount = await storage.updateGradeDiscount(existingGrade.id, {
                    discountPercentage: discountNum,
                    description: row.description || row['Description'] || ''
                  });
                  console.log('[Grade Upload] Updated:', { type: gradeType, grade: gradeTrim, discount: discountNum });
                } else {
                  // Create new grade discount
                  gradeDiscount = await storage.createGradeDiscount({
                    type: gradeType,
                    grade: gradeTrim,
                    discountPercentage: discountNum,
                    description: row.description || row['Description'] || ''
                  });
                  console.log('[Grade Upload] Created:', { type: gradeType, grade: gradeTrim, discount: discountNum });
                }
                savedGrades.push(gradeDiscount);
              } catch (discountError) {
                console.error('[Grade Upload] Error saving discount:', discountError);
              }
            }
          } else {
            // Fallback to single value format if no dynamic columns
            const discountPercentage = row.discountPercentage || row['Discount Percentage'] || row['discount_percentage'] || row['discount'];
            if (discountPercentage === undefined) {
              console.log('[Grade Upload] Skipping row - no discount value found:', { grade });
              skippedCount++;
              continue;
            }

            const gradeTrim = String(grade).trim();
            const discountNum = parseFloat(String(discountPercentage));
            
            // Check if grade discount already exists
            const existingGrade = await storage.getGradeDiscountByTypeAndGrade(type, gradeTrim);
            
            let gradeDiscount;
            if (existingGrade) {
              // Update existing grade discount
              gradeDiscount = await storage.updateGradeDiscount(existingGrade.id, {
                discountPercentage: discountNum,
                description: row.description || row['Description'] || ''
              });
              console.log('[Grade Upload] Updated (legacy format):', { type, grade: gradeTrim, discount: discountNum });
            } else {
              // Create new grade discount
              gradeDiscount = await storage.createGradeDiscount({
                type: type,
                grade: gradeTrim,
                discountPercentage: discountNum,
                description: row.description || row['Description'] || ''
              });
              console.log('[Grade Upload] Created (legacy format):', { type, grade: gradeTrim, discount: discountNum });
            }
            savedGrades.push(gradeDiscount);
          }
        } catch (rowError) {
          console.error('[Grade Upload] Error saving row:', rowError);
          skippedCount++;
        }
      }

      console.log('[Grade Upload] Summary - Saved:', savedGrades.length, 'Skipped:', skippedCount);

      res.status(200).json({
        ok: true,
        message: `Successfully imported ${savedGrades.length} grade discounts (${skippedCount} skipped)`,
        data: savedGrades
      });
    } catch (error) {
      console.error('Grade discount upload error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/admin/repairs/trade-ins', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      // Force cache invalidation
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      
      const allTradeIns = await storage.getAllTradeIns();
      console.log(`[DEBUG] Total trade-ins found: ${allTradeIns.length}`);
      
      // Filter trade-ins that have repair components or are repair-related
      const repairTradeIns = allTradeIns.filter(tradeIn => {
        const hasRepairComponents = tradeIn.repairComponents && 
          Array.isArray(tradeIn.repairComponents) && 
          tradeIn.repairComponents.length > 0;
        
        if (tradeIn.id <= 10) { // Only log first few for debugging
          console.log(`[DEBUG] Trade-in ${tradeIn.id}: hasRepairComponents=${hasRepairComponents}, repairComponents=${JSON.stringify(tradeIn.repairComponents)}`);
        }
        return hasRepairComponents;
      });
      
      console.log(`[DEBUG] Repair trade-ins found: ${repairTradeIns.length}`);
      
      // Strip estimatedDays from repair components and rename id to tradeInId for clarity
      const sanitizedTradeIns = repairTradeIns.map(tradeIn => ({
        ...tradeIn,
        tradeInId: tradeIn.id,
        repairComponents: stripEstimatedDays(tradeIn.repairComponents as any[])
      }));
      
      res.status(200).json(sanitizedTradeIns);
    } catch (error) {
      res.status(500).json({ message: (error as Error).message });
    }
  });

  // PATCH route for updating repair trade-ins (existing functionality)
  app.patch('/api/admin/repairs/trade-ins/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }

      // Validate update data with Zod (import will be available from above)
      const { tradeInUpdateSchema } = await import('@shared/schema');
      const updateValidation = tradeInUpdateSchema.safeParse(req.body);
      if (!updateValidation.success) {
        return res.status(400).json({ 
          error: 'Invalid update data',
          validationErrors: updateValidation.error.errors
        });
      }

      const updateData = updateValidation.data;
      
      // Strip estimatedDays from repairComponents if provided
      if (updateData.repairComponents && Array.isArray(updateData.repairComponents)) {
        updateData.repairComponents = updateData.repairComponents.map(({ estimatedDays, ...rest }: any) => rest);
      }
      
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, updateData);
      
      if (!updatedTradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      res.status(200).json(updatedTradeIn);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== EVALUATION VALIDATION ROUTES =====
  
  // PATCH /api/estimations/:id/validate - Admin validates an estimation (makes price visible to client)
  app.patch('/api/estimations/:id/validate', authenticate, authorize(['admin', 'mid_admin', 'validation_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid estimation ID' });
      }
      
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Estimation not found' });
      }
      
      // Update evaluation status to validated
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
        evaluationStatus: 'validated',
        updatedAt: new Date(),
      });
      
      // Create notification via notificationService (sends WebSocket real-time push)
      await notificationService.createNotification({
        userId: tradeIn.userId,
        tradeInId: tradeInId,
        type: 'success',
        title: 'Estimation validée',
        message: '✅ Votre estimation a été validée. Prix final disponible.',
        iconName: 'CheckCircle',
        priority: 'high',
        read: false,
      });
      
      // Broadcast estimation update event for real-time data refresh
      notificationService.broadcastToUser(tradeIn.userId, {
        type: 'estimation_updated',
        tradeInId: tradeInId,
        status: 'validated',
        evaluationValue: updatedTradeIn?.evaluationValue,
      });
      
      res.status(200).json(updatedTradeIn);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // PATCH /api/estimations/:id/revise - Admin requests revision for an estimation
  app.patch('/api/estimations/:id/revise', authenticate, authorize(['admin', 'mid_admin', 'validation_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid estimation ID' });
      }
      
      const { adminValidationComment } = req.body;
      if (!adminValidationComment || adminValidationComment.trim() === '') {
        return res.status(400).json({ error: 'Un commentaire est requis pour demander une révision' });
      }
      
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Estimation not found' });
      }
      
      // Update evaluation status to revision
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
        evaluationStatus: 'revision',
        adminValidationComment,
        updatedAt: new Date(),
      });
      
      // Create notification via notificationService (sends WebSocket real-time push)
      await notificationService.createNotification({
        userId: tradeIn.userId,
        tradeInId: tradeInId,
        type: 'warning',
        title: 'Révision requise',
        message: `🔁 Votre estimation a été renvoyée pour révision : ${adminValidationComment}`,
        iconName: 'AlertTriangle',
        priority: 'high',
        read: false,
      });
      
      // Broadcast estimation update event for real-time data refresh
      notificationService.broadcastToUser(tradeIn.userId, {
        type: 'estimation_updated',
        tradeInId: tradeInId,
        status: 'revision',
      });
      
      res.status(200).json(updatedTradeIn);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // PATCH /api/estimations/:id/update-grades - Admin updates grades and recalculates price
  app.patch('/api/estimations/:id/update-grades', authenticate, authorize(['admin', 'mid_admin', 'validation_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid estimation ID' });
      }
      
      const { screenGrade, caseGrade, rightSideGrade, leftSideGrade, topSideGrade, bottomSideGrade } = req.body;
      if (!screenGrade && !caseGrade && !rightSideGrade && !leftSideGrade && !topSideGrade && !bottomSideGrade) {
        return res.status(400).json({ error: 'Au moins un grade est requis' });
      }
      
      const validGrades = ['A+', 'A', 'B', 'C', 'D'];
      const gradeFields = { screenGrade, caseGrade, rightSideGrade, leftSideGrade, topSideGrade, bottomSideGrade };
      for (const [field, value] of Object.entries(gradeFields)) {
        if (value && !validGrades.includes(value as string)) {
          return res.status(400).json({ error: `Grade invalide pour ${field}: ${value}` });
        }
      }
      
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Estimation not found' });
      }
      
      const pricingFactors = tradeIn.pricingFactors as any;
      if (!pricingFactors || !pricingFactors.basePrice) {
        return res.status(400).json({ error: 'Pas de données de prix disponibles pour cette estimation' });
      }
      
      const existingAdjustments = pricingFactors.adjustments || [];
      
      const currentScreenGrade = tradeIn.screenGrade || 'A';
      const currentCaseGrade = tradeIn.caseGrade || 'A';
      const currentRightSideGrade = (tradeIn as any).rightSideGrade || null;
      const currentLeftSideGrade = (tradeIn as any).leftSideGrade || null;
      const currentTopSideGrade = (tradeIn as any).topSideGrade || null;
      const currentBottomSideGrade = (tradeIn as any).bottomSideGrade || null;
      
      const newScreenGrade = screenGrade || currentScreenGrade;
      const newCaseGrade = caseGrade || currentCaseGrade;
      const newRightSideGrade = rightSideGrade || currentRightSideGrade;
      const newLeftSideGrade = leftSideGrade || currentLeftSideGrade;
      const newTopSideGrade = topSideGrade || currentTopSideGrade;
      const newBottomSideGrade = bottomSideGrade || currentBottomSideGrade;
      
      console.log(`[GradeOverride] New grades: screen=${newScreenGrade}, case=${newCaseGrade}, right=${newRightSideGrade}, left=${newLeftSideGrade}, top=${newTopSideGrade}, bottom=${newBottomSideGrade}`);
      
      const allGradeDiscounts = await storage.getAllGradeDiscounts();
      const discountMap: Record<string, Record<string, number>> = {};
      for (const gd of allGradeDiscounts) {
        if (!discountMap[gd.type]) discountMap[gd.type] = {};
        discountMap[gd.type][gd.grade] = gd.discountPercentage;
      }
      
      const getDiscount = (type: string, grade: string | null): number => {
        if (!grade) return 0;
        return discountMap[type]?.[grade] || 0;
      };
      
      const basePrice = pricingFactors.basePrice;
      
      const nonCosmeticAdjustments = existingAdjustments.filter(
        (adj: any) => adj.category !== 'cosmetic'
      );
      
      const newCosmeticAdjustments: any[] = [];
      
      const screenDiscount = getDiscount('ecran', newScreenGrade);
      if (screenDiscount > 0 && !tradeIn.screenCracked) {
        newCosmeticAdjustments.push({
          factor: `Grade cosmétique Écran (${newScreenGrade})`,
          impact: screenDiscount,
          isPercentage: true,
          description: `Décote pour grade ${newScreenGrade} sur Écran`,
          category: 'cosmetic'
        });
      }
      
      const caseDiscount = getDiscount('coque', newCaseGrade);
      if (caseDiscount > 0) {
        newCosmeticAdjustments.push({
          factor: `Grade cosmétique Coque (${newCaseGrade})`,
          impact: caseDiscount,
          isPercentage: true,
          description: `Décote pour grade ${newCaseGrade} sur Coque`,
          category: 'cosmetic'
        });
      }
      
      const sideGradeEntries = [
        { grade: newRightSideGrade, type: 'cote_droit', label: 'Côté Droit' },
        { grade: newLeftSideGrade, type: 'cote_gauche', label: 'Côté Gauche' },
        { grade: newTopSideGrade, type: 'cote_haut', label: 'Côté Haut' },
        { grade: newBottomSideGrade, type: 'cote_bas', label: 'Côté Bas' },
      ];
      
      for (const side of sideGradeEntries) {
        const discount = getDiscount(side.type, side.grade);
        if (discount > 0) {
          newCosmeticAdjustments.push({
            factor: `Grade cosmétique ${side.label} (${side.grade})`,
            impact: discount,
            isPercentage: true,
            description: `Décote pour grade ${side.grade} sur ${side.label}`,
            category: 'cosmetic'
          });
        }
      }
      
      const allAdjustments = [...newCosmeticAdjustments, ...nonCosmeticAdjustments];
      
      let finalPrice = basePrice;
      for (const adj of allAdjustments) {
        if (adj.isPercentage) {
          finalPrice -= Math.round(basePrice * (adj.impact / 100));
        } else {
          finalPrice -= adj.impact;
        }
      }
      
      const repairCosts = pricingFactors.repairCosts || [];
      for (const repair of repairCosts) {
        finalPrice -= repair.cost || 0;
      }
      
      finalPrice = Math.max(0, finalPrice);
      const pricingRules = await storage.getSimplePricingRules();
      const roundingInterval = pricingRules?.roundingInterval || 10;
      finalPrice = Math.round(finalPrice / roundingInterval) * roundingInterval;
      
      const newPricingFactors = {
        ...pricingFactors,
        adjustments: allAdjustments,
        finalPrice,
        adminGradeOverride: {
          screenGrade: newScreenGrade,
          caseGrade: newCaseGrade,
          rightSideGrade: newRightSideGrade,
          leftSideGrade: newLeftSideGrade,
          topSideGrade: newTopSideGrade,
          bottomSideGrade: newBottomSideGrade,
          overriddenBy: req.session.user.username,
          overriddenAt: new Date().toISOString()
        }
      };
      
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
        screenGrade: newScreenGrade,
        caseGrade: newCaseGrade,
        rightSideGrade: newRightSideGrade,
        leftSideGrade: newLeftSideGrade,
        topSideGrade: newTopSideGrade,
        bottomSideGrade: newBottomSideGrade,
        evaluationValue: finalPrice,
        pricingFactors: newPricingFactors,
        updatedAt: new Date(),
      });
      
      console.log(`[GradeOverride] Admin ${req.session.user.username} updated grades for trade-in #${tradeInId}: screen=${newScreenGrade}, case=${newCaseGrade}, sides=[R:${newRightSideGrade},L:${newLeftSideGrade},T:${newTopSideGrade},B:${newBottomSideGrade}], newPrice=${finalPrice}`);
      
      // Create notification via notificationService (sends WebSocket real-time push)
      await notificationService.createNotification({
        userId: tradeIn.userId,
        tradeInId: tradeInId,
        type: 'info',
        title: 'Grades modifiés',
        message: `🔄 Les grades de votre estimation ont été modifiés par un administrateur. Nouveau prix : ${finalPrice}€`,
        iconName: 'RefreshCw',
        priority: 'high',
        read: false,
      });
      
      // Broadcast estimation update event for real-time data refresh
      notificationService.broadcastToUser(tradeIn.userId, {
        type: 'estimation_updated',
        tradeInId: tradeInId,
        status: 'grades_updated',
        evaluationValue: finalPrice,
        screenGrade: newScreenGrade,
        caseGrade: newCaseGrade,
      });
      
      res.status(200).json({
        success: true,
        tradeIn: updatedTradeIn,
        priceBreakdown: {
          basePrice,
          screenGrade: newScreenGrade,
          caseGrade: newCaseGrade,
          screenDiscount,
          caseDiscount,
          adjustments: allAdjustments,
          repairCosts,
          finalPrice,
          previousPrice: tradeIn.evaluationValue
        }
      });
    } catch (error) {
      console.error('[GradeOverride] Error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // GET /api/estimations/pending - Get all estimations requiring admin attention
  app.get('/api/estimations/pending', authenticate, authorize(['admin', 'mid_admin', 'validation_admin']), async (req: Request, res: Response) => {
    try {
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      const allTradeIns = await storage.getAllTradeIns();
      const estimations = allTradeIns.filter(t => 
        t.evaluationValue && 
        (t.evaluationStatus === 'pending' || t.evaluationStatus === 'validated' || t.evaluationStatus === 'revision')
      );
      estimations.sort((a, b) => {
        const statusOrder: Record<string, number> = { pending: 0, revision: 1, validated: 2 };
        const orderA = statusOrder[a.evaluationStatus || ''] ?? 3;
        const orderB = statusOrder[b.evaluationStatus || ''] ?? 3;
        if (orderA !== orderB) return orderA - orderB;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      // Enrich with boutique info
      const enriched = await Promise.all(estimations.map(async (e) => {
        const user = await storage.getUser(e.userId);
        const shop = user?.shopId ? await storage.getShop(user.shopId) : null;
        return { ...e, shopId: user?.shopId ?? null, shopName: shop?.name ?? null };
      }));
      res.status(200).json(enriched);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // ===== NOTIFICATION ROUTES =====
  
  // GET /api/notifications - Get all notifications for current user
  app.get('/api/notifications', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const notifications = await storage.getNotifications(userId);
      res.status(200).json(notifications);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // GET /api/notifications/unread - Get unread notifications count
  app.get('/api/notifications/unread', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const unreadNotifications = await storage.getUnreadNotificationsByUserId(userId);
      res.status(200).json({ count: unreadNotifications.length, notifications: unreadNotifications });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // PATCH /api/notifications/:id/read - Mark a notification as read
  app.patch('/api/notifications/:id/read', authenticate, async (req: Request, res: Response) => {
    try {
      const notificationId = parseInt(req.params.id);
      if (isNaN(notificationId)) {
        return res.status(400).json({ error: 'Invalid notification ID' });
      }
      
      const notification = await storage.getNotification(notificationId);
      if (!notification) {
        return res.status(404).json({ error: 'Notification not found' });
      }
      
      // Vérifier que la notification appartient à l'utilisateur
      const userId = req.session.user.id;
      if (notification.userId !== userId) {
        return res.status(403).json({ error: 'Unauthorized' });
      }
      
      const updatedNotification = await storage.markNotificationAsRead(notificationId);
      res.status(200).json(updatedNotification);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // POST /api/notifications/read-all - Mark all notifications as read for current user
  app.post('/api/notifications/read-all', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const count = await storage.markAllNotificationsAsRead(userId);
      res.status(200).json({ message: `${count} notifications marked as read` });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // ===== ADVANCED ORCHESTRATION ROUTES =====
  
  // Import orchestrator and validation schemas
  const { RepairOrchestrator } = await import('./orchestrator/stateMachine');
  const { orchestrationIntentSchema, tradeInUpdateSchema } = await import('@shared/schema');
  
  // POST /api/repairs/:id/transition - Trigger orchestrated transition
  app.post('/api/repairs/:id/transition', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      // Validate request body with Zod
      const intentValidation = orchestrationIntentSchema.safeParse(req.body);
      if (!intentValidation.success) {
        return res.status(400).json({ 
          error: 'Invalid orchestration intent',
          validationErrors: intentValidation.error.errors
        });
      }
      
      // Get current trade-in state
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      // Build orchestration context
      const context = {
        tradeInId,
        currentStep: (tradeIn as any).businessStep || "pending",
        repairComponents: tradeIn.repairComponents as any[] || [],
        partsAvailability: (tradeIn as any).partsAvailability || [],
        cannibalizationOptions: (tradeIn as any).cannibalizationOptions || [],
        repairActions: (tradeIn as any).repairActions || [],
        businessMeta: (tradeIn as any).businessMeta || {},
        repairCost: tradeIn.repairCost,
        externalProviderName: (tradeIn as any).externalProviderName
      };
      
      // Use validated intent
      const intent = intentValidation.data;
      
      // Run orchestration
      const orchestrationResult = RepairOrchestrator.orchestrate(context, intent);
      
      // If no errors, apply the patch
      if (orchestrationResult.errors.length === 0) {
        const updatedTradeIn = await storage.updateTradeIn(tradeInId, orchestrationResult.patchPayload);
        // Note: Remove appliedUpdate as it's not part of the spec contract
        res.status(200).json({
          ...orchestrationResult,
          appliedSuccessfully: true,
          updatedAt: updatedTradeIn?.updatedAt
        });
      } else {
        res.status(400).json(orchestrationResult);
      }
    } catch (error) {
      res.status(500).json({ 
        error: (error as Error).message,
        decision: { case: "internal", businessStep: "pending", explanation: "Erreur serveur" },
        patchPayload: {},
        requirements: [],
        nextChecklist: [],
        errors: [{ code: "VALIDATION", message: (error as Error).message }],
        meta: {}
      });
    }
  });
  
  // GET /api/repairs/:id/state - Get current repair state
  app.get('/api/repairs/:id/state', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      const state = {
        tradeInId,
        businessFlow: (tradeIn as any).businessFlow || "internal",
        businessStep: (tradeIn as any).businessStep || "pending", 
        businessMeta: (tradeIn as any).businessMeta || {},
        repairStatus: tradeIn.repairStatus,
        repairProvider: (tradeIn as any).repairProvider || "internal",
        repairActions: (tradeIn as any).repairActions || [],
        partsAvailability: (tradeIn as any).partsAvailability || [],
        cannibalizationOptions: (tradeIn as any).cannibalizationOptions || [],
        lastUpdated: tradeIn.updatedAt
      };
      
      res.status(200).json(state);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  // GET /api/repairs/:id/events - Get repair event history
  app.get('/api/repairs/:id/events', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      const events = {
        tradeInId,
        repairActions: (tradeIn as any).repairActions || [],
        eventHistory: (tradeIn as any).repairActions?.map((action: any) => ({
          ...action,
          formattedTime: new Date(action.timestamp).toLocaleString('fr-FR')
        })) || []
      };
      
      res.status(200).json(events);
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // POST /api/repairs/:id/transition - Trigger orchestration transition
  app.post('/api/repairs/:id/transition', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }

      const { action, payload } = req.body;
      if (!action) {
        return res.status(400).json({ error: 'Action is required' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }

      // Build orchestration context
      const context: any = {
        tradeInId,
        currentStep: (tradeIn as any).businessStep || "pending",
        repairComponents: tradeIn.repairComponents || [],
        partsAvailability: (tradeIn as any).partsAvailability || [],
        cannibalizationOptions: (tradeIn as any).cannibalizationOptions || [],
        repairActions: (tradeIn as any).repairActions || [],
        businessMeta: (tradeIn as any).businessMeta || {},
        repairCost: tradeIn.repairCost || undefined,
        externalProviderName: (tradeIn as any).externalProviderName
      };

      // Build orchestration intent
      const intent = {
        userInput: action,
        payload: payload || {}
      };

      const result = RepairOrchestrator.orchestrate(context, intent);

      if (result.errors && result.errors.length > 0) {
        return res.status(400).json({ 
          error: 'Transition failed', 
          details: result.errors,
          requirements: result.requirements 
        });
      }

      // Update trade-in with new orchestration state
      const updateData = {
        businessFlow: result.decision.case,
        businessStep: result.decision.businessStep,
        businessMeta: result.meta,
        repairActions: [...(context.repairActions || []), {
          action: action,
          timestamp: new Date().toISOString(),
          operator: req.user?.username || 'system',
          result: result.decision.explanation
        }],
        partsAvailability: result.patchPayload.partsAvailability || context.partsAvailability,
        cannibalizationOptions: result.patchPayload.cannibalizationOptions || context.cannibalizationOptions,
        updatedAt: new Date()
      };

      const updatedTradeIn = await storage.updateTradeIn(tradeInId, updateData);
      
      res.status(200).json({
        success: true,
        decision: result.decision,
        requirements: result.requirements,
        checklist: result.nextChecklist,
        tradeIn: updatedTradeIn
      });
    } catch (error) {
      console.error('Orchestration transition error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== SYSTEM CONFIGURATION ROUTES =====
  
  // GET /api/config/require-validation - Get system configuration for admin validation requirement
  app.get('/api/config/require-validation', authenticate, async (req: Request, res: Response) => {
    try {
      const config = await storage.getSystemConfig('requireAdminValidation');
      const isRequired = config ? JSON.parse(config.value) : true;
      
      res.status(200).json({
        ok: true,
        requireAdminValidation: isRequired,
        description: config?.description || 'Masque le prix tant que l\'admin n\'a pas validé',
      });
    } catch (error) {
      console.error('Error fetching admin validation config:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });
  
  // PATCH /api/config/require-validation - Update admin validation requirement (Manager/Admin only)
  app.patch('/api/config/require-validation', authenticate, requireRole('manager'), async (req: Request, res: Response) => {
    try {
      const { enabled } = req.body;
      
      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ 
          ok: false, 
          error: 'Le champ "enabled" doit être un booléen' 
        });
      }
      
      const config = await storage.setSystemConfig(
        'requireAdminValidation',
        JSON.stringify(enabled),
        'Active/désactive la validation manuelle admin avant affichage du prix au client'
      );
      
      res.status(200).json({
        ok: true,
        message: enabled 
          ? 'Validation admin activée - les prix seront masqués tant qu\'un admin ne les valide pas'
          : 'Validation admin désactivée - les prix s\'affichent immédiatement',
        requireAdminValidation: enabled,
        config
      });
    } catch (error) {
      console.error('Error updating admin validation config:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== MULTI-TENANT: SHOP MANAGEMENT ROUTES =====

  // GET /api/admin/shops-dashboard - Dashboard: trade-ins per shop and per commercial (admin only)
  app.get('/api/admin/shops-dashboard', authenticate, async (req: Request, res: Response) => {
    try {
      if (!['admin', 'global_admin'].includes(req.user!.role)) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }

      const { db } = await import('./db');
      const { sql: sqlTag } = await import('drizzle-orm');

      // Aggregate trade-ins per shop (via user → shop join)
      const shopStats: any[] = await db.execute(sqlTag`
        SELECT
          u.shop_id AS "shopId",
          COUNT(t.id) AS "totalTradeIns",
          COALESCE(SUM(t.evaluation_value), 0) AS "totalValue",
          COUNT(CASE WHEN t.status = 'signed' THEN 1 END) AS "signed",
          COUNT(CASE WHEN t.status = 'pending' THEN 1 END) AS "pending",
          COUNT(CASE WHEN t.status = 'declined' THEN 1 END) AS "declined"
        FROM trade_ins t
        JOIN users u ON t.user_id = u.id
        WHERE u.shop_id IS NOT NULL
        GROUP BY u.shop_id
      `);

      // Aggregate trade-ins per commercial (user)
      const commercialStats: any[] = await db.execute(sqlTag`
        SELECT
          u.id AS "userId",
          u.username,
          u.role,
          u.shop_id AS "shopId",
          COUNT(t.id) AS "totalTradeIns",
          COALESCE(SUM(t.evaluation_value), 0) AS "totalValue",
          COUNT(CASE WHEN t.status = 'signed' THEN 1 END) AS "signed",
          COUNT(CASE WHEN t.status = 'pending' THEN 1 END) AS "pending",
          COUNT(CASE WHEN t.status = 'declined' THEN 1 END) AS "declined",
          MAX(t.created_at) AS "lastTradeIn"
        FROM users u
        LEFT JOIN trade_ins t ON t.user_id = u.id
        WHERE u.role IN ('commercial', 'manager', 'store_manager', 'brand_manager')
        GROUP BY u.id, u.username, u.role, u.shop_id
        ORDER BY "totalTradeIns" DESC
      `);

      // Get all shops (high limit to ensure all shops are included)
      const shops = await storage.getAllShops({ limit: 5000 }).then(r => r.items);

      // Map rows (pg returns BigInt for COUNT, so cast to Number)
      const toNum = (v: any) => Number(v ?? 0);
      const shopStatsMap = new Map(
        (shopStats.rows || shopStats).map((r: any) => [r.shopId, {
          totalTradeIns: toNum(r.totalTradeIns),
          totalValue: toNum(r.totalValue),
          signed: toNum(r.signed),
          pending: toNum(r.pending),
          declined: toNum(r.declined),
        }])
      );

      const shopsWithStats = shops.map((shop: any) => ({
        id: shop.id,
        name: shop.name,
        brandId: shop.brandId,
        city: shop.city,
        country: shop.country,
        ...(shopStatsMap.get(shop.id) || { totalTradeIns: 0, totalValue: 0, signed: 0, pending: 0, declined: 0 }),
      }));

      const commercials = (commercialStats.rows || commercialStats).map((r: any) => ({
        userId: toNum(r.userId),
        username: r.username,
        role: r.role,
        shopId: r.shopId ? toNum(r.shopId) : null,
        totalTradeIns: toNum(r.totalTradeIns),
        totalValue: toNum(r.totalValue),
        signed: toNum(r.signed),
        pending: toNum(r.pending),
        declined: toNum(r.declined),
        lastTradeIn: r.lastTradeIn,
      }));

      res.status(200).json({ ok: true, shops: shopsWithStats, commercials });
    } catch (error) {
      console.error('[shops-dashboard] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/brand-manager/dashboard - Reporting détaillé pour le brand_manager (filtré par brand)
  app.get('/api/brand-manager/dashboard', authenticate, async (req: Request, res: Response) => {
    try {
      const sessionUser = req.user;
      const role = sessionUser?.role;

      if (!role || !['brand_manager', 'admin', 'global_admin'].includes(role)) {
        console.warn('[brand-manager/dashboard] Access denied - role:', role, 'userId:', sessionUser?.id);
        return res.status(403).json({ ok: false, error: 'Accès refusé. Rôle insuffisant.' });
      }

      // Fetch fresh user from DB to get latest brandId (session may be stale)
      const currentUser = await storage.getUser(sessionUser!.id);
      // Fallback to session brandId if DB fetch didn't return the user
      const brandId = currentUser?.brandId ?? (sessionUser as any)?.brandId;

      console.log('[brand-manager/dashboard] userId:', sessionUser?.id, 'role:', role, 'brandId from DB:', currentUser?.brandId, 'brandId final:', brandId);

      if (!brandId && role === 'brand_manager') {
        return res.status(400).json({ ok: false, error: 'Aucune marque associée à ce compte. Contactez votre administrateur.' });
      }

      const { db } = await import('./db');
      const { sql: sqlTag } = await import('drizzle-orm');

      // Period filter: month | quarter | all
      const period = (req.query.period as string) || 'all';
      let dateFilter = sqlTag``;
      if (period === 'month') {
        dateFilter = sqlTag`AND t.created_at >= date_trunc('month', NOW())`;
      } else if (period === 'quarter') {
        dateFilter = sqlTag`AND t.created_at >= NOW() - INTERVAL '3 months'`;
      }

      // Get brand info
      const brandInfo = brandId ? await storage.getBrand(brandId) : null;

      // Get shops for this brand
      const brandShops = brandId
        ? await storage.getShopsByBrandId(brandId)
        : await storage.getAllShops({ limit: 1000 }).then(r => r.items);

      const shopIds = brandShops.map((s: any) => s.id);

      if (shopIds.length === 0) {
        return res.json({ ok: true, brand: brandInfo, shops: [], commercials: [], period });
      }

      const toNum = (v: any) => Number(v ?? 0);

      // shopIds are integers from DB — safe to embed directly as raw SQL
      const shopIdsSql = sqlTag.raw(shopIds.join(', '));

      // Trade-in stats per shop
      const shopStats: any[] = await db.execute(sqlTag`
        SELECT
          u.shop_id AS "shopId",
          COUNT(t.id) AS "totalTradeIns",
          COALESCE(SUM(t.evaluation_value), 0) AS "totalValue",
          COUNT(CASE WHEN t.status = 'signed' THEN 1 END) AS "signed",
          COUNT(CASE WHEN t.status = 'pending' THEN 1 END) AS "pending",
          COUNT(CASE WHEN t.status = 'declined' THEN 1 END) AS "declined",
          MAX(t.created_at) AS "lastTradeIn"
        FROM users u
        LEFT JOIN trade_ins t ON t.user_id = u.id ${dateFilter}
        WHERE u.shop_id IN (${shopIdsSql})
        GROUP BY u.shop_id
      `);

      // Trade-in stats per commercial within brand
      const commercialStats: any[] = await db.execute(sqlTag`
        SELECT
          u.id AS "userId",
          u.username,
          u.role,
          u.shop_id AS "shopId",
          COUNT(t.id) AS "totalTradeIns",
          COALESCE(SUM(t.evaluation_value), 0) AS "totalValue",
          COUNT(CASE WHEN t.status = 'signed' THEN 1 END) AS "signed",
          COUNT(CASE WHEN t.status = 'pending' THEN 1 END) AS "pending",
          COUNT(CASE WHEN t.status = 'declined' THEN 1 END) AS "declined",
          MAX(t.created_at) AS "lastTradeIn"
        FROM users u
        LEFT JOIN trade_ins t ON t.user_id = u.id ${dateFilter}
        WHERE u.shop_id IN (${shopIdsSql})
          AND u.role = 'commercial'
        GROUP BY u.id, u.username, u.role, u.shop_id
        ORDER BY "totalTradeIns" DESC
      `);

      const shopStatsMap = new Map(
        (shopStats.rows || shopStats).map((r: any) => [toNum(r.shopId), {
          totalTradeIns: toNum(r.totalTradeIns),
          totalValue: toNum(r.totalValue),
          signed: toNum(r.signed),
          pending: toNum(r.pending),
          declined: toNum(r.declined),
          lastTradeIn: r.lastTradeIn,
        }])
      );

      const shopsWithStats = brandShops.map((shop: any) => ({
        id: shop.id,
        name: shop.name,
        address: shop.address,
        ...(shopStatsMap.get(shop.id) || { totalTradeIns: 0, totalValue: 0, signed: 0, pending: 0, declined: 0, lastTradeIn: null }),
      }));

      const commercials = (commercialStats.rows || commercialStats).map((r: any) => ({
        userId: toNum(r.userId),
        username: r.username,
        role: r.role,
        shopId: r.shopId ? toNum(r.shopId) : null,
        totalTradeIns: toNum(r.totalTradeIns),
        totalValue: toNum(r.totalValue),
        signed: toNum(r.signed),
        pending: toNum(r.pending),
        declined: toNum(r.declined),
        lastTradeIn: r.lastTradeIn,
      }));

      res.json({ ok: true, brand: brandInfo, shops: shopsWithStats, commercials, period });
    } catch (error) {
      console.error('[brand-manager/dashboard] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/manager/dashboard - Reporting pour manager/store_manager (filtré sur assignedStores)
  app.get('/api/manager/dashboard', authenticate, async (req: Request, res: Response) => {
    try {
      const sessionUser = req.user;
      const role = sessionUser?.role;

      if (!role || !['manager', 'store_manager', 'admin', 'global_admin'].includes(role)) {
        return res.status(403).json({ ok: false, error: 'Accès refusé. Rôle insuffisant.' });
      }

      const currentUser = await storage.getUser(sessionUser!.id);
      const assignedStores: number[] = (currentUser?.assignedStores as number[]) || [];

      // Determine shop scope:
      // - admin/global_admin → all shops
      // - store_manager → only their own shopId
      // - manager → their assignedStores
      let shopIds: number[];
      if (['admin', 'global_admin'].includes(role)) {
        const allShops = await storage.getAllShops({ limit: 1000 });
        shopIds = allShops.items.map((s: any) => s.id);
      } else if (role === 'store_manager') {
        shopIds = currentUser?.shopId ? [currentUser.shopId] : [];
      } else {
        shopIds = assignedStores;
      }

      if (shopIds.length === 0) {
        return res.json({ ok: true, shops: [], commercials: [], period: req.query.period || 'all' });
      }

      const { db } = await import('./db');
      const { sql: sqlTag } = await import('drizzle-orm');

      const period = (req.query.period as string) || 'all';
      let dateFilter = sqlTag``;
      if (period === 'month') {
        dateFilter = sqlTag`AND t.created_at >= date_trunc('month', NOW())`;
      } else if (period === 'quarter') {
        dateFilter = sqlTag`AND t.created_at >= NOW() - INTERVAL '3 months'`;
      }

      const shopIdsSql = sqlTag.raw(shopIds.join(', '));

      const shopStats: any[] = await db.execute(sqlTag`
        SELECT
          u.shop_id AS "shopId",
          COUNT(t.id) AS "totalTradeIns",
          COALESCE(SUM(t.evaluation_value), 0) AS "totalValue",
          COUNT(CASE WHEN t.status = 'signed' THEN 1 END) AS "signed",
          COUNT(CASE WHEN t.status = 'pending' THEN 1 END) AS "pending",
          COUNT(CASE WHEN t.status = 'declined' THEN 1 END) AS "declined",
          MAX(t.created_at) AS "lastTradeIn"
        FROM users u
        LEFT JOIN trade_ins t ON t.user_id = u.id ${dateFilter}
        WHERE u.shop_id IN (${shopIdsSql})
        GROUP BY u.shop_id
      `);

      const commercialStats: any[] = await db.execute(sqlTag`
        SELECT
          u.id AS "userId",
          u.username,
          u.role,
          u.shop_id AS "shopId",
          COUNT(t.id) AS "totalTradeIns",
          COALESCE(SUM(t.evaluation_value), 0) AS "totalValue",
          COUNT(CASE WHEN t.status = 'signed' THEN 1 END) AS "signed",
          COUNT(CASE WHEN t.status = 'pending' THEN 1 END) AS "pending",
          COUNT(CASE WHEN t.status = 'declined' THEN 1 END) AS "declined",
          MAX(t.created_at) AS "lastTradeIn"
        FROM users u
        LEFT JOIN trade_ins t ON t.user_id = u.id ${dateFilter}
        WHERE u.shop_id IN (${shopIdsSql})
          AND u.role = 'commercial'
        GROUP BY u.id, u.username, u.role, u.shop_id
        ORDER BY "totalTradeIns" DESC
      `);

      const toNum = (v: any) => Number(v ?? 0);

      // Fetch shop details for all assigned store IDs
      const shopsDetails = await Promise.all(shopIds.map((id: number) => storage.getShop(id)));

      const shopStatsMap = new Map(
        (shopStats.rows || shopStats).map((r: any) => [toNum(r.shopId), {
          totalTradeIns: toNum(r.totalTradeIns),
          totalValue: toNum(r.totalValue),
          signed: toNum(r.signed),
          pending: toNum(r.pending),
          declined: toNum(r.declined),
          lastTradeIn: r.lastTradeIn,
        }])
      );

      const shops = shopsDetails
        .filter(Boolean)
        .map((shop: any) => ({
          id: shop.id,
          name: shop.name,
          address: shop.address,
          ...(shopStatsMap.get(shop.id) || { totalTradeIns: 0, totalValue: 0, signed: 0, pending: 0, declined: 0, lastTradeIn: null }),
        }));

      const commercials = (commercialStats.rows || commercialStats).map((r: any) => ({
        userId: toNum(r.userId),
        username: r.username,
        role: r.role,
        shopId: r.shopId ? toNum(r.shopId) : null,
        totalTradeIns: toNum(r.totalTradeIns),
        totalValue: toNum(r.totalValue),
        signed: toNum(r.signed),
        pending: toNum(r.pending),
        declined: toNum(r.declined),
        lastTradeIn: r.lastTradeIn,
      }));

      res.json({ ok: true, shops, commercials, period });
    } catch (error) {
      console.error('[manager/dashboard] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/global-admin/dashboard - Get all dashboard data in one request (optimized loading)
  app.get('/api/global-admin/dashboard', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const [shops, subscriptions, usersWithShops] = await Promise.all([
        storage.getAllShops({ limit: 1000 }).then(r => r.items),
        storage.getAllSubscriptions(),
        storage.getAllUsersWithShops(),
      ]);

      res.status(200).json({
        ok: true,
        shops,
        subscriptions,
        shopsWithUsers: usersWithShops,
        totalUsers: usersWithShops.reduce((sum, item) => sum + item.users.length, 0),
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/global-admin/users - Get all users grouped by shop (global admin only)
  app.get('/api/global-admin/users', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const shopsWithUsers = await storage.getAllUsersWithShops();
      
      res.status(200).json({
        ok: true,
        shopsWithUsers,
        totalShops: shopsWithUsers.length,
        totalUsers: shopsWithUsers.reduce((sum, item) => sum + item.users.length, 0),
      });
    } catch (error) {
      console.error('Error fetching all users with shops:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== BRAND ROUTES =====

  // GET /api/brands - List all brands (admin+)
  app.get('/api/brands', authenticate, requireRole('brand_manager'), async (req: Request, res: Response) => {
    try {
      const allBrands = await storage.getAllBrands();
      res.status(200).json({ ok: true, brands: allBrands });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/brands - Create a brand (global admin only)
  app.post('/api/brands', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const { insertBrandSchema } = await import('@shared/schema');
      const brandData = insertBrandSchema.parse(req.body);
      const brand = await storage.createBrand(brandData);
      res.status(201).json({ ok: true, brand });
    } catch (error) {
      res.status(400).json({ ok: false, error: (error as Error).message });
    }
  });

  // PATCH /api/brands/:id - Update a brand (global admin only)
  app.patch('/api/brands/:id', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      const brand = await storage.updateBrand(id, req.body);
      if (!brand) return res.status(404).json({ ok: false, error: 'Brand not found' });
      res.status(200).json({ ok: true, brand });
    } catch (error) {
      res.status(400).json({ ok: false, error: (error as Error).message });
    }
  });

  // DELETE /api/brands/:id - Delete a brand (global admin only)
  app.delete('/api/brands/:id', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      await storage.deleteBrand(id);
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(400).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/brands/:id/shops - Get shops for a brand
  app.get('/api/brands/:id/shops', authenticate, requireRole('brand_manager'), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      const brandShops = await storage.getShopsByBrandId(id);
      res.status(200).json({ ok: true, shops: brandShops });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/shops - List all shops (global admin only)
  app.get('/api/shops', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const { query, page, limit } = req.query;
      
      const filters = {
        query: query as string | undefined,
        page: page ? parseInt(page as string, 10) : undefined,
        // Default to 2000 so admin pages always see all shops without pagination
        limit: limit ? parseInt(limit as string, 10) : 2000,
      };
      
      const result = await storage.getAllShops(filters);
      
      res.status(200).json({
        ok: true,
        shops: result.items,
        total: result.total,
        page: filters.page || 1,
        limit: filters.limit,
      });
    } catch (error) {
      console.error('Error fetching shops:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shops - Create a new shop (global admin only)
  app.post('/api/shops', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const shopData = insertShopSchema.parse(req.body);
      
      const newShop = await storage.createShop(shopData);
      
      res.status(201).json({
        ok: true,
        shop: newShop,
        message: 'Shop created successfully',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error creating shop:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/shops/:id - Get shop details (global admin or shop admin)
  app.get('/api/shops/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.id, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      // Check permissions: global admin or belongs to this shop
      if (req.user!.role !== 'admin' && req.user!.shopId !== shopId) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      const shop = await storage.getShop(shopId);
      
      if (!shop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      // Get shop subscription
      const subscription = await storage.getSubscriptionByShopId(shopId);
      
      res.status(200).json({
        ok: true,
        shop,
        subscription,
      });
    } catch (error) {
      console.error('Error fetching shop:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // PATCH /api/shops/:id - Update shop (global admin or shop admin)
  app.patch('/api/shops/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.id, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      // Check permissions: global_admin / admin or shop manager for this shop
      const isTopAdmin = ['admin', 'global_admin'].includes(req.user!.role);
      const isShopManager = req.user!.shopId === shopId && ['mid_admin', 'manager'].includes(req.user!.role);
      if (!isTopAdmin && !isShopManager) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      const updateData = insertShopSchema.partial().parse(req.body);
      const updatedShop = await storage.updateShop(shopId, updateData);
      
      if (!updatedShop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      res.status(200).json({
        ok: true,
        shop: updatedShop,
        message: 'Shop updated successfully',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error updating shop:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // DELETE /api/shops/:id - Delete a shop (global admin or admin only)
  app.delete('/api/shops/:id', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.id, 10);
      if (isNaN(shopId)) return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      const success = await storage.deleteShop(shopId);
      if (!success) return res.status(404).json({ ok: false, error: 'Shop not found' });
      return res.json({ ok: true });
    } catch (error) {
      console.error('Error deleting shop:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shops/:shopId/credits - Update shop credits (global admin only)
  app.post('/api/shops/:shopId/credits', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      const { credits } = req.body;
      
      if (typeof credits !== 'number' || credits < 0) {
        return res.status(400).json({ ok: false, error: 'Credits must be a non-negative number' });
      }
      
      const shop = await storage.getShop(shopId);
      if (!shop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      const updatedShop = await storage.updateShop(shopId, { credits });
      
      if (!updatedShop) {
        return res.status(500).json({ ok: false, error: 'Failed to update shop credits' });
      }
      
      res.status(200).json({
        ok: true,
        shop: updatedShop,
        message: `Shop credits updated to ${credits}`,
      });
    } catch (error) {
      console.error('Error updating shop credits:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== MULTI-TENANT: SUBSCRIPTION MANAGEMENT ROUTES =====

  // GET /api/subscriptions/all - Get all subscriptions (global admin only)
  app.get('/api/subscriptions/all', authenticate, requireRole('global_admin'), async (req: Request, res: Response) => {
    try {
      const subscriptions = await storage.getAllSubscriptions();
      
      res.status(200).json({
        ok: true,
        subscriptions,
        total: subscriptions.length,
      });
    } catch (error) {
      console.error('Error fetching all subscriptions:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/subscriptions/:shopId - Get subscription for a shop
  app.get('/api/subscriptions/:shopId', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      // Check permissions: global admin or belongs to this shop
      if (req.user!.role !== 'admin' && req.user!.shopId !== shopId) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      const subscription = await storage.getSubscriptionByShopId(shopId);
      
      if (!subscription) {
        return res.status(404).json({ ok: false, error: 'Subscription not found' });
      }
      
      res.status(200).json({
        ok: true,
        subscription,
      });
    } catch (error) {
      console.error('Error fetching subscription:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shops/:shopId/subscriptions - Create subscription for a shop (global admin only)
  app.post('/api/shops/:shopId/subscriptions', authenticate, requireRole('global_admin'), async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      // Verify that the shop exists
      const shop = await storage.getShop(shopId);
      if (!shop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      const subscriptionData = insertSubscriptionSchema.parse({
        ...req.body,
        shopId,
      });
      
      const newSubscription = await storage.createSubscription(subscriptionData);
      
      res.status(201).json({
        ok: true,
        subscription: newSubscription,
        message: 'Subscription created successfully',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        console.error('Zod validation error:', JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error creating subscription:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // PATCH /api/subscriptions/:id - Update subscription (global admin only)
  app.patch('/api/subscriptions/:id', authenticate, requireRole('global_admin'), async (req: Request, res: Response) => {
    try {
      const subscriptionId = parseInt(req.params.id, 10);
      
      if (isNaN(subscriptionId)) {
        return res.status(400).json({ ok: false, error: 'Invalid subscription ID' });
      }
      
      const updateData = insertSubscriptionSchema.partial().parse(req.body);
      const updatedSubscription = await storage.updateSubscription(subscriptionId, updateData);
      
      if (!updatedSubscription) {
        return res.status(404).json({ ok: false, error: 'Subscription not found' });
      }
      
      res.status(200).json({
        ok: true,
        subscription: updatedSubscription,
        message: 'Subscription updated successfully',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error updating subscription:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== MULTI-TENANT: USER MANAGEMENT BY SHOP ROUTES =====

  // GET /api/shops/:shopId/users - List users for a shop (hierarchical)
  app.get('/api/shops/:shopId/users', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      // Check permissions: global admin or belongs to this shop
      if (req.user!.role !== 'admin' && req.user!.shopId !== shopId) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      const { role, q } = req.query;
      
      const filters = {
        role: role as string | undefined,
        q: q as string | undefined,
      };
      
      const users = await storage.getUsersByShopId(shopId, filters);
      
      res.status(200).json({
        ok: true,
        users,
        total: users.length,
      });
    } catch (error) {
      console.error('Error fetching shop users:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shops/:shopId/users - Create user in a shop (shop admin or global admin)
  app.post('/api/shops/:shopId/users', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      
      if (isNaN(shopId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID' });
      }
      
      // Check permissions: global admin or shop admin for this shop
      if (req.user!.role !== 'admin' && 
          (req.user!.shopId !== shopId || !['mid_admin', 'manager'].includes(req.user!.role))) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      // Parse and validate user data
      const userData = insertUserSchema.parse({
        ...req.body,
        shopId, // Force shopId from URL
      });
      
      // Verify that the shop exists
      const shop = await storage.getShop(shopId);
      if (!shop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      // If managerId is provided, verify the manager exists and belongs to the shop
      if (userData.managerId) {
        const manager = await storage.getUser(userData.managerId);
        if (!manager || manager.shopId !== shopId) {
          return res.status(400).json({ ok: false, error: 'Invalid manager ID' });
        }
      }
      
      const newUser = await storage.createUser(userData);
      
      // Remove password from response
      const { password, ...userWithoutPassword } = newUser;
      
      res.status(201).json({
        ok: true,
        user: userWithoutPassword,
        message: 'User created successfully in shop',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error creating shop user:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // PATCH /api/shops/:shopId/users/:userId - Update user (shop admin or global admin)
  app.patch('/api/shops/:shopId/users/:userId', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      const userId = parseInt(req.params.userId, 10);
      
      if (isNaN(shopId) || isNaN(userId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID or user ID' });
      }
      
      // Check permissions: global admin OR (shop admin for THIS specific shop)
      const isGlobalAdmin = req.user!.role === 'global_admin';
      const isShopAdmin = req.user!.role === 'admin' && req.user!.shopId === shopId;
      
      if (!isGlobalAdmin && !isShopAdmin) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      // Verify user belongs to the shop
      const user = await storage.getUser(userId);
      if (!user || user.shopId !== shopId) {
        return res.status(404).json({ ok: false, error: 'User not found in this shop' });
      }
      
      // Parse update data (partial)
      const updateData = insertUserSchema.partial().parse(req.body);
      
      // Prevent self-deactivation
      if (updateData.isActive === false && userId === req.user!.id) {
        return res.status(400).json({ ok: false, error: 'Cannot deactivate your own account' });
      }
      
      // Update user
      const updatedUser = await storage.updateUser(userId, updateData);
      
      if (!updatedUser) {
        return res.status(404).json({ ok: false, error: 'Failed to update user' });
      }
      
      // Remove password from response
      const { password, ...userWithoutPassword } = updatedUser;
      
      res.status(200).json({
        ok: true,
        user: userWithoutPassword,
        message: 'User updated successfully',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error updating shop user:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // DELETE /api/shops/:shopId/users/:userId - Delete user (shop admin or global admin)
  app.delete('/api/shops/:shopId/users/:userId', authenticate, async (req: Request, res: Response) => {
    try {
      const shopId = parseInt(req.params.shopId, 10);
      const userId = parseInt(req.params.userId, 10);
      
      if (isNaN(shopId) || isNaN(userId)) {
        return res.status(400).json({ ok: false, error: 'Invalid shop ID or user ID' });
      }
      
      // Check permissions: global admin OR (shop admin for THIS specific shop)
      const isGlobalAdmin = req.user!.role === 'global_admin';
      const isShopAdmin = req.user!.role === 'admin' && req.user!.shopId === shopId;
      
      if (!isGlobalAdmin && !isShopAdmin) {
        return res.status(403).json({ ok: false, error: 'Access denied' });
      }
      
      // Prevent self-deletion
      if (userId === req.user!.id) {
        return res.status(400).json({ ok: false, error: 'Cannot delete your own account' });
      }
      
      // Verify user belongs to the shop
      const user = await storage.getUser(userId);
      if (!user || user.shopId !== shopId) {
        return res.status(404).json({ ok: false, error: 'User not found in this shop' });
      }
      
      // Delete user
      const deleted = await storage.deleteUser(userId);
      
      if (!deleted) {
        return res.status(404).json({ ok: false, error: 'Failed to delete user' });
      }
      
      res.status(200).json({
        ok: true,
        message: 'User deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting shop user:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/shop/users - List users for current user's shop (shop admin)
  app.get('/api/shop/users', authenticate, async (req: Request, res: Response) => {
    try {
      // Must be shop admin or manager
      if (!['admin', 'manager'].includes(req.user!.role)) {
        return res.status(403).json({ ok: false, error: 'Access denied. Admin or manager role required.' });
      }
      
      const { role, q } = req.query;
      const filters = {
        role: role as string | undefined,
        q: q as string | undefined,
      };

      let users;
      if (req.user!.role === 'admin') {
        // Admin sees ALL non-admin users across all shops
        users = await storage.getAllUsersForAdmin(filters);
      } else {
        const shopId = req.user!.shopId;
        if (!shopId) {
          return res.status(400).json({ ok: false, error: 'User not associated with a shop' });
        }
        users = await storage.getUsersByShopId(shopId, filters);
      }
      
      // Add creditsUsed to each user (already in schema)
      const usersWithCredits = users.map(user => {
        const { password, ...userWithoutPassword } = user;
        return {
          ...userWithoutPassword,
          creditsUsed: user.creditsUsed || 0,
        };
      });
      
      res.status(200).json({
        ok: true,
        users: usersWithCredits,
        total: usersWithCredits.length,
      });
    } catch (error) {
      console.error('Error fetching shop users:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // GET /api/shop/users/import-template - Download Excel template for bulk user import
  app.get('/api/shop/users/import-template', authenticate, async (req: Request, res: Response) => {
    try {
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      const XLSX = await import('xlsx');
      const headers = [
        'username', 'email', 'role', 'shopName', 'brandName', 'timezone',
        'phone', 'workingHoursStart', 'workingHoursEnd', 'posSellerCode', 'storeCode',
        'rib', 'orangeMoneyNumber'
      ];
      const example = [
        'jean.dupont', 'jean.dupont@example.com', 'commercial', 'Boutique Paris', '', 'Africa/Casablanca',
        '+212600000000', '08:00', '18:00', 'POS-0001', 'MAG-0001',
        'MA123456789012345678901234567890', '0612345678'
      ];
      const notes = [
        '* obligatoire', '* obligatoire', 'commercial | manager | store_manager | brand_manager', 'Nom exact de la boutique', 'Nom de la marque (optionnel)', 'ex: Africa/Casablanca',
        'optionnel', 'HH:mm (défaut: 00:00)', 'HH:mm (défaut: 23:59)', 'optionnel', 'optionnel',
        'RIB bancaire (optionnel)', 'Numéro Orange Money (optionnel)'
      ];
      const ws = XLSX.utils.aoa_to_sheet([headers, example, notes]);
      ws['!cols'] = headers.map(() => ({ wch: 30 }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Utilisateurs');
      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader('Content-Disposition', 'attachment; filename="template_import_utilisateurs.xlsx"');
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buf);
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shop/users/import - Bulk import users from Excel file
  const importUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
  app.post('/api/shop/users/import', authenticate, importUpload.single('file'), async (req: Request, res: Response) => {
    try {
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Access denied. Admin role required.' });
      }
      if (!req.file) {
        return res.status(400).json({ ok: false, error: 'No file uploaded.' });
      }
      const XLSX = await import('xlsx');
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
      const ws = wb.Sheets[wb.SheetNames[0]];

      // ── Detect format ──────────────────────────────────────────────────────────
      // BDD Orange format: first header row contains "Canal", "Code Boutique", etc.
      // Our internal format: headers are "username", "email", "role", etc.
      const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      const headerRow0: string[] = (rawRows[0] || []).map(h => String(h).trim().toLowerCase());
      const isBDDFormat = headerRow0.includes('canal') || headerRow0.includes('code boutique');

      // Load shops + brands for name→id resolution
      const shopsResult = await storage.getAllShops({ limit: 1000 });
      const allShops = shopsResult.items ?? shopsResult;
      const allBrands = await storage.getAllBrands();

      const results: { row: number; username: string; status: 'ok' | 'error'; error?: string }[] = [];

      // ── Normalise to a unified structure ───────────────────────────────────────
      type NormRow = {
        username: string; email: string; role: string; shopName: string; brandName: string;
        timezone: string; phone?: string; workingHoursStart: string; workingHoursEnd: string;
        posSellerCode?: string; storeCode?: string; rib?: string; orangeMoneyNumber?: string;
        rowNum: number;
        isBDD?: boolean; // BDD format: boutique introuvable = warning, pas échec
      };

      const normRows: NormRow[] = [];

      if (isBDDFormat) {
        // BDD Orange format: col indices based on detected headers
        const hdr = rawRows[0].map((h: any) => String(h).trim());

        const findCol = (keywords: string[]) => {
          for (let ki = 0; ki < keywords.length; ki++) {
            const kw = keywords[ki].toLowerCase();
            const idx = hdr.findIndex((h: string) => h.toLowerCase().includes(kw));
            if (idx !== -1) return idx;
          }
          return -1;
        };

        const iCodeBoutique = findCol(['code boutique']);
        // "Boutique" must NOT match "Code Boutique" — use exact match
        const iBoutique = hdr.findIndex((h: string) => h.trim().toLowerCase() === 'boutique');
        const iCodeVendeur = findCol(['code/vendeur', 'code vendeur', 'code_vendeur']);
        const iUsername = findCol(['vendeurs', "nom d'utilisateur", 'username']);
        const iEmail = findCol(['email']);
        const iRib = findCol(['rib orange', 'rib']);
        const iPhone = findCol(['téléphone', 'telephone', 'phone']);

        // Fill-down context
        let ctxShopName = '';
        let ctxStoreCode = '';

        for (let i = 1; i < rawRows.length; i++) {
          const r = rawRows[i];
          const rowNum = i + 1;

          // Fill-down boutique context when row has boutique info
          const boutique = iCodeBoutique >= 0 ? String(r[iCodeBoutique] ?? '').trim() : '';
          const shopNameCell = iBoutique >= 0 ? String(r[iBoutique] ?? '').trim() : '';
          if (boutique) ctxStoreCode = boutique;
          if (shopNameCell) ctxShopName = shopNameCell;

          const username = iUsername >= 0 ? String(r[iUsername] ?? '').replace(/[\r\n]+/g, ' ').trim() : '';
          const email = iEmail >= 0 ? String(r[iEmail] ?? '').trim() : '';
          if (!username && !email) continue; // blank row

          const posSellerCode = iCodeVendeur >= 0 ? String(r[iCodeVendeur] ?? '').trim() || undefined : undefined;
          const rib = iRib >= 0 ? String(r[iRib] ?? '').trim() || undefined : undefined;
          const phone = iPhone >= 0 ? String(r[iPhone] ?? '').trim() || undefined : undefined;

          normRows.push({
            username, email, role: 'commercial',
            shopName: ctxShopName, brandName: '',
            timezone: 'Africa/Casablanca', phone,
            workingHoursStart: '00:00', workingHoursEnd: '23:59',
            posSellerCode, storeCode: ctxStoreCode || undefined, rib,
            orangeMoneyNumber: undefined,
            rowNum, isBDD: true,
          });
        }
      } else {
        // Internal template format: use sheet_to_json with named headers
        const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: '' });
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const rowNum = i + 2;
          normRows.push({
            username: String(row['username'] || '').trim(),
            email: String(row['email'] || '').trim(),
            role: String(row['role'] || 'commercial').trim(),
            shopName: String(row['shopName'] || '').trim(),
            brandName: String(row['brandName'] || '').trim(),
            timezone: String(row['timezone'] || 'Africa/Casablanca').trim(),
            phone: String(row['phone'] || '').trim() || undefined,
            workingHoursStart: String(row['workingHoursStart'] || '').trim() || '00:00',
            workingHoursEnd: String(row['workingHoursEnd'] || '').trim() || '23:59',
            posSellerCode: String(row['posSellerCode'] || '').trim() || undefined,
            storeCode: String(row['storeCode'] || '').trim() || undefined,
            rib: String(row['rib'] || '').trim() || undefined,
            orangeMoneyNumber: String(row['orangeMoneyNumber'] || '').trim() || undefined,
            rowNum,
          });
        }
      }

      for (let i = 0; i < normRows.length; i++) {
        const { username, email, role, shopName: shopNameRaw, brandName: brandNameRaw,
                timezone, phone, workingHoursStart, workingHoursEnd,
                posSellerCode, storeCode, rib, orangeMoneyNumber, rowNum, isBDD } = normRows[i];
        try {
          if (!username || !email) {
            results.push({ row: rowNum, username: username || '?', status: 'error', error: 'username et email requis' });
            continue;
          }
          if (!['commercial', 'manager', 'store_manager', 'brand_manager'].includes(role)) {
            results.push({ row: rowNum, username, status: 'error', error: `Rôle invalide: ${role}` });
            continue;
          }

          // Resolve shopId
          let shopId: number | undefined;
          let shopWarning: string | undefined;
          if (shopNameRaw) {
            // 1) Try exact name match
            let shop = allShops.find(s => s.name.toLowerCase() === shopNameRaw.toLowerCase());
            // 2) For BDD format: also try partial name match or storeCode match
            if (!shop && isBDD) {
              shop = allShops.find(s => s.name.toLowerCase().includes(shopNameRaw.toLowerCase()) || shopNameRaw.toLowerCase().includes(s.name.toLowerCase()));
            }
            if (!shop && isBDD && storeCode) {
              shop = allShops.find(s => String((s as any).storeCode || '').toLowerCase() === storeCode.toLowerCase());
            }
            if (shop) {
              shopId = shop.id;
            } else if (isBDD) {
              // BDD format: boutique non trouvée → créer automatiquement
              const shopPayload: any = { name: shopNameRaw, currency: 'MAD' };
              if (storeCode) shopPayload.storeCode = storeCode;
              const newShop = await storage.createShop(shopPayload);
              allShops.push(newShop);
              shopId = newShop.id;
              shopWarning = `Boutique "${shopNameRaw}" créée automatiquement`;
            } else {
              // Internal format: boutique obligatoire
              results.push({ row: rowNum, username, status: 'error', error: `Boutique introuvable: "${shopNameRaw}"` });
              continue;
            }
          } else {
            shopId = req.user!.shopId ?? undefined;
          }

          // Resolve brandId — find or create brand, then also link the shop to that brand
          let brandId: number | undefined;
          if (brandNameRaw) {
            let brand = allBrands.find(b => b.name.toLowerCase() === brandNameRaw.toLowerCase());
            if (!brand) {
              // Only auto-create if the name doesn't match any existing shop name
              // (prevents boutique names from accidentally becoming brands)
              const matchesShop = allShops.some(s => s.name.toLowerCase() === brandNameRaw.toLowerCase());
              if (!matchesShop) {
                brand = await storage.createBrand({ name: brandNameRaw });
                allBrands.push(brand);
              }
            }
            if (brand) {
              brandId = brand.id;
              // Also assign this brand to the shop so the shop is linked to the brand
              if (shopId) {
                await storage.updateShop(shopId, { brandId: brand.id });
              }
            }
          }

          const setupToken = crypto.randomBytes(32).toString('hex');
          const setupExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days for bulk
          const tempPassword = crypto.randomBytes(16).toString('hex');

          const newUser = await storage.createUser({
            username,
            email,
            password: tempPassword,
            role: role as any,
            shopId: shopId ?? null,
            brandId: brandId ?? null,
            managerId: null,
            timezone,
            phone: phone ?? null,
            passwordSetupToken: setupToken,
            passwordSetupTokenExpiry: setupExpiry,
            isActive: true,
            emailVerified: false,
            assignedStores: [],
            workingHoursStart,
            workingHoursEnd,
            posSellerCode: posSellerCode ?? null,
            storeCode: storeCode ?? null,
            rib: rib ?? null,
            orangeMoneyNumber: orangeMoneyNumber ?? null,
          } as any);

          const shop = shopId ? await storage.getShop(shopId) : null;
          sendPasswordSetupEmail(newUser.email, newUser.username, setupToken, shop?.name)
            .catch((err: Error) => console.error('[ImportUser] Email failed:', err));

          results.push({ row: rowNum, username, status: 'ok', ...(shopWarning ? { error: shopWarning } : {}) });
        } catch (err: any) {
          results.push({ row: rowNum, username: username || '?', status: 'error', error: err.message });
        }
      }

      const successCount = results.filter(r => r.status === 'ok').length;
      const errorCount = results.filter(r => r.status === 'error').length;
      res.json({ ok: true, total: normRows.length, successCount, errorCount, results });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shop/users - Create user in current user's shop (shop admin)
  app.post('/api/shop/users', authenticate, async (req: Request, res: Response) => {
    try {
      // Must be shop admin
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Access denied. Admin role required.' });
      }
      
      const adminShopId = req.user!.shopId;
      if (!adminShopId) {
        return res.status(400).json({ ok: false, error: 'User not associated with a shop' });
      }

      // Use requested shopId if provided and shop exists, otherwise default to admin's shop
      let shopId = adminShopId;
      if (req.body.shopId && req.body.shopId !== adminShopId) {
        const requestedShop = await storage.getShop(req.body.shopId);
        if (!requestedShop) {
          return res.status(404).json({ ok: false, error: 'Boutique introuvable' });
        }
        shopId = req.body.shopId;
      }
      
      // Parse and validate user data
      const userData = insertUserSchema.parse({
        ...req.body,
        shopId, // Use resolved shopId
      });
      
      // Only allow creating non-admin roles
      if (!['commercial', 'manager', 'store_manager', 'brand_manager', 'admin', 'mid_admin'].includes(userData.role)) {
        return res.status(400).json({ ok: false, error: 'Rôle invalide' });
      }
      
      // If managerId is provided, verify the manager exists and belongs to the shop
      if (userData.managerId) {
        const manager = await storage.getUser(userData.managerId);
        if (!manager || manager.shopId !== shopId) {
          return res.status(400).json({ ok: false, error: 'Invalid manager ID' });
        }
      }
      
      const { hashPassword } = await import('./auth');
      const providedPassword = req.body.password as string | undefined;

      let finalPassword: string;
      let setupToken: string | null = null;
      let setupExpiry: Date | null = null;

      let plainPassword: string | null = null;
      if (providedPassword && providedPassword.trim().length > 0) {
        // Admin provided a password — save plain text for email, then hash
        plainPassword = providedPassword.trim();
        finalPassword = hashPassword(plainPassword);
      } else {
        // No password provided — generate a temp one and send setup email
        setupToken = crypto.randomBytes(32).toString('hex');
        setupExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
        finalPassword = crypto.randomBytes(16).toString('hex');
      }

      const newUser = await storage.createUser({
        ...userData,
        password: finalPassword,
        passwordSetupToken: setupToken as any,
        passwordSetupTokenExpiry: setupExpiry as any,
        timezone: (req.body.timezone as string) || 'Africa/Casablanca',
        assignedStores: req.body.assignedStores || [],
        workingHoursStart: (req.body.workingHoursStart as string) || '00:00',
        workingHoursEnd: (req.body.workingHoursEnd as string) || '23:59',
      });

      const shop = await storage.getShop(shopId);

      if (plainPassword) {
        // Password provided — send welcome email with credentials
        sendWelcomeEmailWithPassword(
          newUser.email,
          newUser.username,
          plainPassword,
          shop?.name
        ).catch((err: Error) => console.error('[CreateUser] Welcome email send failed:', err));
      } else if (setupToken) {
        // No password — send setup link email
        sendPasswordSetupEmail(
          newUser.email,
          newUser.username,
          setupToken,
          shop?.name
        ).catch((err: Error) => console.error('[CreateUser] Setup email send failed:', err));
      }
      
      // Remove password from response
      const { password, passwordSetupToken, ...userWithoutSensitive } = newUser;
      
      res.status(201).json({
        ok: true,
        user: userWithoutSensitive,
        message: providedPassword ? 'Utilisateur créé avec succès.' : 'Utilisateur créé. Un email de configuration a été envoyé.',
        ...(setupToken ? { setupUrl: `/setup-password?token=${setupToken}` } : {}),
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      const msg = (error as Error).message || '';
      if (msg.includes('déjà utilisé') || msg.includes('already exists') || msg.includes('duplicate')) {
        return res.status(409).json({ ok: false, error: msg });
      }
      console.error('Error creating user:', error);
      res.status(500).json({ ok: false, error: msg });
    }
  });

  // PATCH /api/shop/users/bulk - Bulk update multiple users (shop admin)
  app.patch('/api/shop/users/bulk', authenticate, async (req: Request, res: Response) => {
    try {
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Access denied.' });
      }
      const { userIds, updates } = req.body as { userIds: number[]; updates: Record<string, any> };
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({ ok: false, error: 'userIds doit être un tableau non-vide.' });
      }
      if (!updates || typeof updates !== 'object') {
        return res.status(400).json({ ok: false, error: 'updates requis.' });
      }
      // Strip dangerous / non-bulk-editable fields
      const allowedFields = ['workingHoursStart', 'workingHoursEnd', 'timezone', 'role', 'shopId', 'isActive'];
      const safeUpdates: Record<string, any> = {};
      for (const k of allowedFields) {
        if (updates[k] !== undefined && updates[k] !== '') safeUpdates[k] = updates[k];
      }
      if (Object.keys(safeUpdates).length === 0) {
        return res.status(400).json({ ok: false, error: 'Aucun champ à mettre à jour.' });
      }
      // Prevent role elevation
      if (safeUpdates.role && !['commercial', 'manager', 'store_manager', 'brand_manager'].includes(safeUpdates.role)) {
        return res.status(400).json({ ok: false, error: 'Rôle invalide.' });
      }
      let updatedCount = 0;
      for (const userId of userIds) {
        const user = await storage.getUser(userId);
        if (!user || ['admin', 'global_admin'].includes(user.role)) continue;
        if (user.id === req.user!.id && safeUpdates.isActive === false) continue; // no self-deactivation
        await storage.updateUser(userId, safeUpdates);
        updatedCount++;
      }
      res.json({ ok: true, updatedCount });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // PATCH /api/shop/users/:userId - Update user in current user's shop (shop admin)
  app.patch('/api/shop/users/:userId', authenticate, async (req: Request, res: Response) => {
    try {
      // Must be shop admin
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Access denied. Admin role required.' });
      }
      
      const userId = parseInt(req.params.userId, 10);
      if (isNaN(userId)) {
        return res.status(400).json({ ok: false, error: 'Invalid user ID' });
      }
      
      // Verify user exists and is not an admin/global_admin
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'User not found' });
      }
      if (['admin', 'global_admin'].includes(user.role)) {
        return res.status(403).json({ ok: false, error: 'Cannot edit an admin account' });
      }
      
      // Parse update data (partial)
      const updateData = insertUserSchema.partial().parse(req.body);
      
      // Prevent self-deactivation
      if (updateData.isActive === false && userId === req.user!.id) {
        return res.status(400).json({ ok: false, error: 'Cannot deactivate your own account' });
      }
      
      // Prevent role elevation to admin or global_admin
      if (updateData.role && !['commercial', 'manager', 'store_manager', 'brand_manager'].includes(updateData.role)) {
        return res.status(400).json({ ok: false, error: 'Can only set role to commercial, manager, store_manager, or brand_manager' });
      }

      // Hash password if provided
      if (updateData.password && updateData.password.trim().length > 0) {
        const { hashPassword } = await import('./auth');
        updateData.password = hashPassword(updateData.password.trim());
      } else {
        delete updateData.password;
      }
      
      // Include timezone, assignedStores, shopId, brandId and working hours if provided
      const extraFields: Record<string, any> = {};
      if (req.body.timezone) extraFields.timezone = req.body.timezone;
      if (req.body.assignedStores !== undefined) extraFields.assignedStores = req.body.assignedStores;
      if (req.body.workingHoursStart !== undefined) extraFields.workingHoursStart = req.body.workingHoursStart;
      if (req.body.workingHoursEnd !== undefined) extraFields.workingHoursEnd = req.body.workingHoursEnd;
      if (req.body.shopId !== undefined) extraFields.shopId = req.body.shopId;
      if (req.body.brandId !== undefined) extraFields.brandId = req.body.brandId;
      
      // Update user
      const updatedUser = await storage.updateUser(userId, { ...updateData, ...extraFields });
      
      if (!updatedUser) {
        return res.status(404).json({ ok: false, error: 'Failed to update user' });
      }
      
      // Remove password from response
      const { password, ...userWithoutPassword } = updatedUser;
      
      res.status(200).json({
        ok: true,
        user: userWithoutPassword,
        message: 'User updated successfully',
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ ok: false, error: error.errors });
      }
      console.error('Error updating user:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // DELETE /api/shop/users/:userId - Delete any non-admin user (shop admin)
  app.delete('/api/shop/users/:userId', authenticate, async (req: Request, res: Response) => {
    try {
      // Must be shop admin
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Access denied. Admin role required.' });
      }
      
      const userId = parseInt(req.params.userId, 10);
      if (isNaN(userId)) {
        return res.status(400).json({ ok: false, error: 'Invalid user ID' });
      }
      
      // Prevent self-deletion
      if (userId === req.user!.id) {
        return res.status(400).json({ ok: false, error: 'Cannot delete your own account' });
      }
      
      // Verify user exists and is not an admin/global_admin
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'User not found' });
      }
      if (['admin', 'global_admin'].includes(user.role)) {
        return res.status(403).json({ ok: false, error: 'Cannot delete an admin account' });
      }
      
      // Delete user
      const deleted = await storage.deleteUser(userId);
      
      if (!deleted) {
        return res.status(404).json({ ok: false, error: 'Failed to delete user' });
      }
      
      res.status(200).json({
        ok: true,
        message: 'User deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== CONDITIONAL PRICE ROUTE (with broken screen logic) =====
  app.post('/api/conditional-price', authenticate, async (req: Request, res: Response) => {
    try {
      const { brand, model, caseGrade, screenGrade, screenCracked } = req.body;
      
      if (!brand || !model) {
        return res.status(400).json({ ok: false, error: 'Brand and model required' });
      }

      const { EnhancedPriceCalculationService } = await import('./price-calculation-service-v2');
      const result = await EnhancedPriceCalculationService.calculateConditionalPrice(
        brand,
        model,
        caseGrade || 'A',
        screenGrade || 'A',
        screenCracked || false
      );

      res.json({ ok: true, result });
    } catch (error) {
      console.error('[ConditionalPrice] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== SCREEN-ONLY PRICE ROUTE =====
  app.post('/api/screen-only-price', authenticate, async (req: Request, res: Response) => {
    try {
      const { brand, model, screenGrade } = req.body;
      
      if (!brand || !model || !screenGrade) {
        return res.status(400).json({ ok: false, error: 'Brand, model, and screenGrade required' });
      }

      const { EnhancedPriceCalculationService } = await import('./price-calculation-service-v2');
      const result = await EnhancedPriceCalculationService.calculateScreenOnlyPrice(
        brand,
        model,
        screenGrade
      );

      res.json({ ok: true, result });
    } catch (error) {
      console.error('[ScreenOnlyPrice] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== QUICK ESTIMATE ROUTE =====
  app.post('/api/quick-estimate', authenticate, async (req: Request, res: Response) => {
    try {
      const { brand, model, capacity, batteryHealth } = req.body;
      
      if (!brand || !model) {
        return res.status(400).json({ ok: false, error: 'Brand and model are required' });
      }

      // Normalize model name: unify "Plus" ↔ "+" and strip brand prefix if included
      const BRAND_PREFIXES = ['samsung ', 'apple ', 'google ', 'huawei ', 'xiaomi ', 'oppo ', 'oneplus '];
      let rawModel = normalizeModelName(model).toLowerCase().trim();
      for (const prefix of BRAND_PREFIXES) {
        if (rawModel.startsWith(prefix)) { rawModel = rawModel.slice(prefix.length).trim(); break; }
      }
      const normalizedModel = rawModel;
      const normalizedBrand = brand.toLowerCase();

      // Get device pricing from configured data using provided brand
      let devicePricing = await storage.getDevicePricingByModel(normalizedBrand, normalizedModel);
      if (!devicePricing) {
        return res.status(404).json({ ok: false, error: `Prix de base non trouvé pour le modèle: ${model}` });
      }

      const basePrice = devicePricing.basePrice;

      // Calculate prices for each grade using configured grade discounts from DB
      const allGradeDiscounts = await storage.getAllGradeDiscounts();
      // gradeRules: general = total discount %, screen+case = component-specific discounts
      const gradeRules: Record<string, { screen: number; case: number; general: number }> = {
        'A+': { screen: 0, case: 0, general: 0 },
        'A':  { screen: 0, case: 0, general: 5 },
        'B':  { screen: 0, case: 0, general: 15 },
        'C':  { screen: 0, case: 0, general: 25 },
        'D':  { screen: 0, case: 0, general: 40 },
      };
      
      for (const gd of allGradeDiscounts) {
        if (!gradeRules[gd.grade]) {
          gradeRules[gd.grade] = { screen: 0, case: 0, general: 0 };
        }
        if (gd.type === 'ecran') {
          gradeRules[gd.grade].screen = gd.discountPercentage;
        } else if (gd.type === 'coque') {
          gradeRules[gd.grade].case = gd.discountPercentage;
        } else if (gd.type === 'general') {
          gradeRules[gd.grade].general = gd.discountPercentage;
        }
      }
      
      const grades = ['A+', 'A', 'B', 'C'];
      const priceByGrade: Record<string, number> = {};
      
      for (const grade of grades) {
        const rule = gradeRules[grade] || { screen: 0, case: 0, general: 0 };
        // Prefer 'general' total discount; fall back to screen+case sum if no general configured
        const hasSpecific = rule.screen > 0 || rule.case > 0;
        const totalDiscount = rule.general > 0
          ? rule.general
          : hasSpecific ? rule.screen + rule.case : 0;
        
        const deduction = Math.round(basePrice * (totalDiscount / 100));
        const finalPrice = Math.max(0, basePrice - deduction);
        
        const key = grade === 'A+' ? 'gradeAPlus' : `grade${grade}`;
        priceByGrade[key] = finalPrice;
      }

      console.log(`[QuickEstimate] Calculated prices for ${model}: ${JSON.stringify(priceByGrade)}`);
      res.status(200).json({ ok: true, estimate: priceByGrade });
    } catch (error) {
      console.error('[QuickEstimate] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== BILLING ROUTES (Stripe Subscription Management) =====
  
  app.get('/api/user/subscription', authenticate, async (req: Request, res: Response) => {
    try {
      if (!req.user!.shopId) {
        return res.status(200).json({ 
          subscription: null, 
          hasActiveSubscription: false,
          shopCredits: 0,
          hasAccess: false
        });
      }
      
      const subscription = await storage.getSubscriptionByShopId(req.user!.shopId);

      res.status(200).json({ 
        subscription, 
        hasActiveSubscription: true,
        shopCredits: 0,
        hasAccess: true
      });
    } catch (error) {
      console.error('[API] Error fetching user subscription:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Get shop credits balance for authenticated user
  app.get('/api/user/credits', authenticate, async (req: Request, res: Response) => {
    try {
      // Return 0 balance if user has no shop (consistent with subscription endpoint)
      if (!req.user!.shopId) {
        return res.status(200).json({ 
          balance: 0,
          shopId: null,
          shopName: null
        });
      }
      
      const shop = await storage.getShop(req.user!.shopId);
      
      // Return 0 if shop not found (graceful degradation)
      if (!shop) {
        return res.status(200).json({ 
          balance: 0,
          shopId: req.user!.shopId,
          shopName: null
        });
      }
      
      res.status(200).json({ 
        balance: shop.credits || 0,
        shopId: shop.id,
        shopName: shop.name
      });
    } catch (error) {
      console.error('[API] Error fetching shop credits:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  app.post('/api/billing/checkout', authenticate, async (req: Request, res: Response) => {
    try {
      const { plan } = req.body;
      
      if (!plan || !['starter', 'professional', 'enterprise'].includes(plan)) {
        return res.status(400).json({ ok: false, error: 'Invalid plan. Must be starter, professional, or enterprise' });
      }
      
      if (!req.user!.shopId) {
        return res.status(400).json({ ok: false, error: 'User must belong to a shop' });
      }
      
      const shop = await storage.getShop(req.user!.shopId);
      if (!shop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      const { createCheckoutSession } = await import('./services/stripe');
      const session = await createCheckoutSession(shop, plan as "starter" | "professional" | "enterprise");
      
      res.status(200).json({ ok: true, url: session.url });
    } catch (error) {
      console.error('[Billing] Checkout error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });
  
  app.post('/api/billing/portal', authenticate, requireRole(['admin', 'manager']), async (req: Request, res: Response) => {
    try {
      if (!req.user!.shopId) {
        return res.status(400).json({ ok: false, error: 'User must belong to a shop' });
      }
      
      const shop = await storage.getShop(req.user!.shopId);
      if (!shop) {
        return res.status(404).json({ ok: false, error: 'Shop not found' });
      }
      
      const { createBillingPortalSession } = await import('./services/stripe');
      const session = await createBillingPortalSession(shop);
      
      res.status(200).json({ ok: true, url: session.url });
    } catch (error) {
      console.error('[Billing] Portal error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== DIAGNOSTIC QR CODE PROCESSING =====
  
  app.post('/api/process-diagnostic-qr', authenticate, checkWorkingHours('rediag'), async (req: Request, res: Response) => {
    try {
      const diagnosticData = req.body;
      
      // Validate diagnostic data structure
      if (!diagnosticData.device || !diagnosticData.summary || !diagnosticData.tests) {
        return res.status(400).json({ ok: false, error: 'Invalid diagnostic data structure' });
      }

      console.log(`[Diagnostic QR] Processing diagnostic data for device: ${diagnosticData.device}`);

      // Extract key diagnostic information for pricing
      const failureRate = diagnosticData.summary.failed > 0 
        ? (diagnosticData.summary.failed / diagnosticData.summary.total) * 100 
        : 0;

      const diagnosticImpact = {
        device: diagnosticData.device,
        os: diagnosticData.os,
        testsPassed: diagnosticData.summary.passed,
        testsFailed: diagnosticData.summary.failed,
        testsSkipped: diagnosticData.summary.skipped,
        totalTests: diagnosticData.summary.total,
        successRate: diagnosticData.summary.rate,
        failureRate: Math.round(failureRate),
        failedTestDetails: diagnosticData.tests
          .filter((t: any) => t.status === 'fail')
          .map((t: any) => ({ name: t.name, details: t.details }))
      };

      // Calculate price adjustment based on diagnostic results
      // Failure rate impacts price: -2% per failed test (max -20%)
      const priceAdjustmentPercent = Math.max(-20, -2 * diagnosticData.summary.failed);

      console.log(`[Diagnostic QR] Impact: ${diagnosticImpact.failureRate}% failure rate, ${priceAdjustmentPercent}% price adjustment`);

      res.status(200).json({
        ok: true,
        diagnosticData: diagnosticImpact,
        priceAdjustment: {
          percentChange: priceAdjustmentPercent,
          impact: priceAdjustmentPercent < 0 ? 'NEGATIVE' : 'NEUTRAL',
          reason: diagnosticData.summary.failed > 0 
            ? `${diagnosticData.summary.failed} test(s) failed - device reliability may be affected`
            : 'All diagnostic tests passed - no price impact'
        }
      });
    } catch (error) {
      console.error('[Diagnostic QR] Error processing diagnostic data:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // Configuration terminée - toutes les routes supportent le stripEstimatedDays
  
  // ===== PRICING ENDPOINTS (Authenticated Users) =====
  // Public endpoint for device pricing (no authentication required for read access)
  app.get('/api/pricing/devices', async (req: Request, res: Response) => {
    try {
      console.log('[Pricing] GET /api/pricing/devices called');
      const devices = await storage.getAllDevicePricing();
      console.log('[Pricing] Raw devices from storage:', Array.isArray(devices) ? `Array of ${devices.length}` : typeof devices, devices?.length);
      
      // Convert to array if it's an object
      const devicesArray = Array.isArray(devices) ? devices : (devices ? Object.values(devices) : []);
      console.log('[Pricing] /api/pricing/devices returning', devicesArray.length, 'devices');
      
      if (devicesArray.length === 0) {
        console.warn('[Pricing] ⚠️ WARNING: No devices returned! DB might be empty');
      }
      
      res.set('Cache-Control', 'public, max-age=3600');
      res.json(devicesArray);
    } catch (error) {
      console.error('[Pricing] Error fetching devices:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/pricing/repairs', async (req: Request, res: Response) => {
    try {
      const repairs = await storage.getAllRepairCosts();
      // Convert to array if it's an object
      const repairsArray = Array.isArray(repairs) ? repairs : Object.values(repairs || {});
      res.set('Cache-Control', 'public, max-age=3600');
      res.json(repairsArray);
    } catch (error) {
      console.error('[Pricing] Error fetching repairs:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.get('/api/pricing/grades', async (req: Request, res: Response) => {
    try {
      const grades = await storage.getAllGradeDiscounts();
      // Convert to array if it's an object
      const gradesArray = Array.isArray(grades) ? grades : Object.values(grades || {});
      res.set('Cache-Control', 'public, max-age=3600');
      res.json(gradesArray);
    } catch (error) {
      console.error('[Pricing] Error fetching grades:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== TEST CONFIGURATION ROUTES =====
  app.get('/api/admin/test-configuration', authenticate, async (req: Request, res: Response) => {
    try {
      // Allow admin, mid_admin, and shop admins (roles containing 'admin')
      const userRole = (req.session as any)?.user?.role || '';
      if (!userRole.includes('admin')) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const config = await storage.getSystemConfig('test-configuration');
      if (config && config.value) {
        const parsed = typeof config.value === 'string' ? JSON.parse(config.value) : config.value;
        res.status(200).json(parsed);
      } else {
        res.status(200).json({ selectedTests: [], diagnosticMode: 'manual' });
      }
    } catch (error) {
      console.error('[Test Config] Error fetching configuration:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.post('/api/admin/test-configuration', authenticate, async (req: Request, res: Response) => {
    try {
      // Allow admin, mid_admin, and shop admins (roles containing 'admin')
      const userRole = (req.session as any)?.user?.role || '';
      if (!userRole.includes('admin')) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { testIds, diagnosticMode } = req.body;
      
      if (!testIds || !Array.isArray(testIds)) {
        return res.status(400).json({ error: 'testIds array is required' });
      }

      const config = {
        selectedTests: testIds,
        diagnosticMode: diagnosticMode || 'manual'
      };

      await storage.setSystemConfig('test-configuration', JSON.stringify(config));
      res.status(200).json({ ok: true, message: 'Configuration sauvegardée' });
    } catch (error) {
      console.error('[Test Config] Error saving configuration:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== WORKFLOW STEPS ROUTES =====
  
  // Route publique pour récupérer les étapes activées (utilisée par le workflow d'évaluation)
  app.get('/api/evaluation/workflow-steps', authenticate, async (req: Request, res: Response) => {
    try {
      const steps = await storage.getEnabledWorkflowSteps();
      res.status(200).json(steps);
    } catch (error) {
      console.error('[Workflow Steps] Error fetching enabled steps:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });
  
  app.get('/api/admin/workflow-steps', authenticate, async (req: Request, res: Response) => {
    try {
      const userRole = (req.session as any)?.user?.role || '';
      if (!userRole.includes('admin')) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const steps = await storage.getAllWorkflowSteps();
      res.status(200).json(steps);
    } catch (error) {
      console.error('[Workflow Steps] Error fetching steps:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.put('/api/admin/workflow-steps/:stepId', authenticate, async (req: Request, res: Response) => {
    try {
      const userRole = (req.session as any)?.user?.role || '';
      if (!userRole.includes('admin')) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { stepId } = req.params;
      const { isEnabled, isRequired } = req.body;

      await db.update(workflowStepConfigTable)
        .set({ isEnabled: isEnabled !== undefined ? isEnabled : undefined, isRequired: isRequired !== undefined ? isRequired : undefined })
        .where(eq(workflowStepConfigTable.stepId, stepId));

      res.status(200).json({ ok: true, message: 'Étape mise à jour' });
    } catch (error) {
      console.error('[Workflow Steps] Error updating step:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== QR CODE IMAGE DECODE ROUTE =====
  app.post('/api/qr-decode-image', authenticate, async (req: Request, res: Response) => {
    try {
      const { imagePath } = req.body;
      if (!imagePath) {
        return res.status(400).json({ ok: false, error: 'imagePath required' });
      }

      const { decodeQRFromImage } = await import('./qr-decoder');
      const report = await decodeQRFromImage(imagePath);
      
      res.status(200).json({ ok: true, report });
    } catch (error) {
      console.error('[QR Decode] Error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== USER CURRENCY ROUTES =====
  app.get('/api/user/currency', authenticate, async (req: Request, res: Response) => {
    try {
      const user = req.user as any;
      const shop = await storage.getShop(user.shopId);
      res.json({ currency: shop?.currency ?? "EUR" });
    } catch (error) {
      console.error('[Currency] Error fetching currency:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  app.patch('/api/user/currency', authenticate, async (req: Request, res: Response) => {
    // Currency cannot be changed after account creation
    res.status(403).json({ error: 'La devise est définie à la création du compte et ne peut pas être modifiée.' });
  });

  // ===== PASSWORD SETUP ROUTES =====

  // GET /api/auth/setup-password/validate - Validate setup token
  app.get('/api/auth/setup-password/validate', async (req: Request, res: Response) => {
    try {
      const { token } = req.query;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ ok: false, error: 'Token manquant' });
      }
      const user = await storage.getUserByPasswordSetupToken(token);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'Lien invalide ou expiré' });
      }
      if (user.passwordSetupTokenExpiry && new Date(user.passwordSetupTokenExpiry) < new Date()) {
        return res.status(410).json({ ok: false, error: 'Ce lien a expiré. Contactez votre administrateur.' });
      }
      res.json({ ok: true, username: user.username, email: user.email });
    } catch (error) {
      console.error('[SetupPassword] Validate error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/auth/setup-password - Set password using token
  app.post('/api/auth/setup-password', async (req: Request, res: Response) => {
    try {
      const { token, password } = req.body;
      if (!token || !password) {
        return res.status(400).json({ ok: false, error: 'Token et mot de passe requis' });
      }
      if (password.length < 8) {
        return res.status(400).json({ ok: false, error: 'Le mot de passe doit contenir au moins 8 caractères' });
      }
      const user = await storage.getUserByPasswordSetupToken(token);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'Lien invalide ou expiré' });
      }
      if (user.passwordSetupTokenExpiry && new Date(user.passwordSetupTokenExpiry) < new Date()) {
        return res.status(410).json({ ok: false, error: 'Ce lien a expiré. Contactez votre administrateur.' });
      }
      // Hash password and clear token
      const bcrypt = await import('bcrypt');
      const hashedPassword = await bcrypt.hash(password, 10);
      await storage.updateUser(user.id, {
        password: hashedPassword,
        passwordSetupToken: null as any,
        passwordSetupTokenExpiry: null as any,
      });
      res.json({ ok: true, message: 'Mot de passe configuré avec succès. Vous pouvez maintenant vous connecter.' });
    } catch (error) {
      console.error('[SetupPassword] Set error:', error);
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // POST /api/shop/users/:userId/resend-setup-email - Resend setup email
  app.post('/api/shop/users/:userId/resend-setup-email', authenticate, async (req: Request, res: Response) => {
    try {
      if (req.user!.role !== 'admin') {
        return res.status(403).json({ ok: false, error: 'Admin role required' });
      }
      const userId = parseInt(req.params.userId, 10);
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'User not found' });
      }
      const setupToken = crypto.randomBytes(32).toString('hex');
      const setupExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await storage.updateUser(userId, {
        passwordSetupToken: setupToken,
        passwordSetupTokenExpiry: setupExpiry,
      });
      const shop = await storage.getShop(req.user!.shopId!);
      const sent = await sendPasswordSetupEmail(user.email, user.username, setupToken, shop?.name);
      res.json({ 
        ok: true, 
        sent,
        setupUrl: `/setup-password?token=${setupToken}`,
        message: sent ? 'Email envoyé' : 'Email non configuré - lien de configuration inclus'
      });
    } catch (error) {
      res.status(500).json({ ok: false, error: (error as Error).message });
    }
  });

  // ===== REJECTION REASON ROUTE =====

  // PATCH /api/trade-ins/:id/rejection-reason - Save client rejection reason
  app.patch('/api/trade-ins/:id/rejection-reason', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) return res.status(400).json({ error: 'Invalid ID' });
      const { rejectionReason } = req.body;
      const validReasons = ['price_too_low', 'changed_mind', 'device_not_available', 'other'];
      if (!rejectionReason || typeof rejectionReason !== 'string') {
        return res.status(400).json({ error: 'rejectionReason is required' });
      }
      if (!validReasons.includes(rejectionReason)) {
        return res.status(400).json({ error: `rejectionReason must be one of: ${validReasons.join(', ')}` });
      }
      const updated = await storage.updateTradeIn(tradeInId, { 
        rejectionReason: rejectionReason,
        status: 'rejected',
      });
      if (!updated) return res.status(404).json({ error: 'Trade-in not found' });
      res.json({ ok: true, tradeIn: updated });
    } catch (error) {
      console.error('[RejectionReason] Error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== EXCEL EXPORT ROUTE =====

  // GET /api/admin/trade-ins/export - Export all trade-ins as Excel
  app.get('/api/admin/trade-ins/export', authenticate, async (req: Request, res: Response) => {
    try {
      const user = req.user as any;
      if (!['admin', 'manager', 'global_admin', 'store_manager'].includes(user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      const { status, from, to } = req.query;
      let tradeIns: any[] = [];
      
      if (user.role === 'global_admin') {
        tradeIns = await storage.getAllTradeIns();
      } else if (user.shopId) {
        tradeIns = await storage.getTradeInsByShop(user.shopId);
      } else {
        tradeIns = await storage.getTradeInsByUser(user.id);
      }
      
      // Apply filters
      if (status && status !== 'all') {
        tradeIns = tradeIns.filter((t: any) => t.status === status);
      }
      if (from) {
        const fromDate = new Date(from as string);
        tradeIns = tradeIns.filter((t: any) => new Date(t.createdAt) >= fromDate);
      }
      if (to) {
        const toDate = new Date(to as string);
        toDate.setHours(23, 59, 59, 999);
        tradeIns = tradeIns.filter((t: any) => new Date(t.createdAt) <= toDate);
      }

      const shop = user.shopId ? await storage.getShop(user.shopId) : null;
      const buffer = generateTradeInsExcel({
        tradeIns,
        shopName: shop?.name,
        dateFrom: from as string,
        dateTo: to as string,
      });
      
      const filename = `reprises_${new Date().toISOString().slice(0,10)}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (error) {
      console.error('[Excel Export] Error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== OCR RIB DOCUMENT ROUTE =====

  // POST /api/trade-ins/:id/ocr-rib-document - OCR scan of RIB bank document
  app.post('/api/trade-ins/:id/ocr-rib-document', authenticate, checkWorkingHours('ocr_rib_document'), ocrRateLimiter, upload.single('ribDocument'), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      if (isNaN(tradeInId)) return res.status(400).json({ error: 'Invalid trade-in ID' });
      if (!req.file) return res.status(400).json({ error: 'No RIB document image provided' });
      
      const filePath = req.file.path;
      
      if (!geminiService.isAvailable()) {
        return res.status(200).json({
          success: false,
          error: 'AI service unavailable',
          data: null
        });
      }
      
      const ribPrompt = `Vous êtes un expert en analyse de documents bancaires. Analysez cette image d'un Relevé d'Identité Bancaire (RIB) ou d'un document bancaire similaire.

INSTRUCTIONS:
1. Extrayez le RIB complet (numéro de compte bancaire, format: banque + guichet + numéro + clé)
2. Extrayez le numéro IBAN si visible
3. Extrayez le nom du titulaire du compte
4. Extrayez le numéro de téléphone si visible

RÈGLES:
- Transcrivez les chiffres EXACTEMENT comme ils apparaissent
- Si une information n'est pas visible, laissez vide ""
- Le RIB marocain est au format: XXX XX XXXXXXXXXX XX

Retournez UNIQUEMENT un objet JSON:
{
  "success": true,
  "data": {
    "rib": { "value": "RIB COMPLET", "confidence": 0.0-1.0 },
    "iban": { "value": "IBAN", "confidence": 0.0-1.0 },
    "accountHolder": { "value": "NOM TITULAIRE", "confidence": 0.0-1.0 },
    "phone": { "value": "TÉLÉPHONE", "confidence": 0.0-1.0 }
  }
}

Si le document n'est pas un RIB valide: { "success": false, "error": "Description" }`;
      
      try {
        const analysisResult = await geminiService.analyzeImage(filePath, ribPrompt);
        res.status(200).json({
          success: analysisResult.success !== false,
          data: analysisResult.data || null,
          error: analysisResult.error || null
        });
      } catch (err) {
        res.status(200).json({ success: false, error: 'OCR failed', data: null });
      }
    } catch (error) {
      console.error('[OCR RIB] Error:', error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // ===== IMEI VERIFICATION ROUTES =====

  // POST /api/verify-imei — Check an IMEI against blacklist services
  app.post('/api/verify-imei', authenticate, async (req: Request, res: Response) => {
    try {
      const { imei } = req.body;
      if (!imei || typeof imei !== 'string') {
        return res.status(400).json({ success: false, error: 'IMEI requis' });
      }
      const { result, providersAttempted, fromCache } = await imeiVerificationService.verifyIMEI(imei);
      res.json({ success: true, data: result, providersAttempted, fromCache });
    } catch (error) {
      console.error('[IMEI route] error:', error);
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  // GET /api/imei/providers — Admin: list provider statuses
  app.get('/api/imei/providers', authenticate, async (_req: Request, res: Response) => {
    try {
      const providers = imeiVerificationService.getProviderStatuses();
      res.json({ success: true, providers });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  // DELETE /api/imei/cache — Admin: clear IMEI cache
  app.delete('/api/imei/cache', authenticate, async (req: Request, res: Response) => {
    try {
      const { imei } = req.body;
      imeiVerificationService.clearCache(imei);
      res.json({ success: true, message: imei ? `Cache effacé pour ${imei}` : 'Cache IMEI entièrement vidé' });
    } catch (error) {
      res.status(500).json({ success: false, error: (error as Error).message });
    }
  });

  // ===== USER TIMEZONE UPDATE ROUTE =====

  // PATCH /api/user/timezone - Update current user's timezone
  app.patch('/api/user/timezone', authenticate, async (req: Request, res: Response) => {
    try {
      const { timezone } = req.body;
      if (!timezone || typeof timezone !== 'string') {
        return res.status(400).json({ error: 'timezone is required' });
      }
      const userId = (req.user as any).id;
      const updated = await storage.updateUser(userId, { timezone });
      if (!updated) return res.status(404).json({ error: 'User not found' });
      const { password, ...safe } = updated;
      res.json({ ok: true, user: safe });
    } catch (error) {
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Create HTTP server with the configured Express app
  const httpServer = createServer(app);
  
  // Initialize WebSocket notification service
  notificationService.initialize(httpServer, '/ws/notifications');
  
  return httpServer;
}
