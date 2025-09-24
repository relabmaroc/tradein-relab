import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import multer from "multer";
import path from "path";
import fs from "fs";
import { tmpdir } from "os";
import { v4 as uuidv4 } from "uuid";
import session from "express-session";
// MemoryStore removed - using singleton storage's sessionStore
import { authenticate, authorize, loginUser, registerUser, currentUser } from "./auth";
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

import * as XLSX from 'xlsx';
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
  customerInfoInsertSchema,
  buyerProfileInsertSchema,
  buyerProfileSchema,
  insertTradeInEventSchema,
  insertTradeInLogisticsSchema,
  workflowStepConfig,
  insertWorkflowStepConfigSchema
} from "@shared/schema";
import { notificationService } from "./notification-service";
import { pricingService } from "./pricing-service";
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

// Setup storage for file uploads
const storage_config = multer.diskStorage({
  destination: (req, file, cb) => {
    // Create uploads directory if it doesn't exist
    const uploadDir = path.join(tmpdir(), "tradein-uploads");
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

export async function registerRoutes(app: Express): Promise<Server> {
  // Middleware pour servir les fichiers uploadés
  app.use('/uploads', express.static('uploads'));
  
  // Configurer les nouvelles routes API pour l'analyse d'écran
  registerApiRoutes(app);
  
  // Ajouter les routes d'analyse Gemini optimisées
  const geminiAnalysisRoutes = createGeminiAnalysisRoutes();
  app.use(geminiAnalysisRoutes);
  console.log("Routes d'analyse Gemini initialisées");
  
  // Ajouter les routes pour les tests fonctionnels séquentiels
  const featureTestRoutes = createFeatureTestRoutes();
  app.use(featureTestRoutes);
  console.log("Routes de tests fonctionnels séquentiels initialisées");
  
  // Routes d'inventaire partenaire supprimées pour reset complet
  
  // Setup session middleware using singleton storage's sessionStore
  app.use(session({
    secret: process.env.SESSION_SECRET || 'tradein-evaluation-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { 
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    },
    store: storage.sessionStore // Use singleton storage's sessionStore
  }));
  
  // Add current user middleware
  app.use(currentUser);

  // Auth Routes
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const newUser = await registerUser(req.body);
      // Don't return the password in the response
      const { password, ...userWithoutPassword } = newUser;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Unknown error' });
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
      res.status(200).json(userWithoutPassword);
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

  // Buyer Profile Routes
  app.get('/api/user/profile/buyer', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      res.status(200).json({ buyerProfile: user.buyerProfile || null });
    } catch (error) {
      console.error('[Buyer Profile] Error fetching buyer profile:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ message: 'Failed to fetch buyer profile' });
    }
  });

  app.put('/api/user/profile/buyer', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      
      // Validate request body with Zod schema
      const validatedData = buyerProfileInsertSchema.parse(req.body);
      console.log('[Buyer Profile] Updating buyer profile for user:', userId);
      
      // Update user with new buyer profile
      const updatedUser = await storage.updateUser(userId, { buyerProfile: validatedData });
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      console.log('[Buyer Profile] Buyer profile updated successfully for user:', userId);
      res.status(200).json({ 
        success: true, 
        buyerProfile: updatedUser.buyerProfile 
      });
    } catch (error) {
      if (error instanceof ZodError) {
        console.log('[Buyer Profile] Validation error:', error.issues);
        res.status(400).json({ 
          message: 'Invalid buyer profile data', 
          errors: error.issues 
        });
      } else {
        console.error('[Buyer Profile] Error updating buyer profile:', error instanceof Error ? error.message : 'Unknown error');
        res.status(500).json({ message: 'Failed to update buyer profile' });
      }
    }
  });

  // TradeIn Routes
  app.post('/api/trade-ins', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const tradeInData = insertTradeInSchema.parse({
        ...req.body,
        userId
      });
      
      const newTradeIn = await storage.createTradeIn(tradeInData);
      res.status(201).json(newTradeIn);
    } catch (error) {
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
      
      // Admin and mid_admin can see all trade-ins, regular users only see their own
      let tradeIns;
      if (role === 'admin' || role === 'mid_admin') {
        tradeIns = await storage.getAllTradeIns();
      } else {
        tradeIns = await storage.getTradeInsByUserId(userId);
      }
      
      res.status(200).json(tradeIns);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Données de démonstration complètes pour les réparations et mises à niveau
  const sampleInventoryData = [
    {
      id: 1001,
      tradeInId: 1001,
      userId: 3,
      deviceType: "iPhone",
      brand: "Apple",
      deviceModel: "iPhone 14 Pro",
      storage: "256GB",
      color: "Violet",
      status: "completed",
      inventoryLocation: "repair_shop",
      inventoryStatus: "in_repair",
      needsRepair: true,
      repairStatus: "in_progress",
      repairDetails: "Écran fissuré et batterie défaillante. Réparation en cours avec mise à jour iOS et nettoyage complet.",
      repairCost: 328,
      repairComponents: [
        {
          name: "Écran",
          cost: 200,
          laborHours: 2.5,
          laborRate: 45,
          estimatedDays: 3,
          partType: "new",
          required: true,
          status: "ordered"
        },
        {
          name: "Batterie",
          cost: 80,
          laborHours: 1.0,
          laborRate: 45,
          estimatedDays: 1,
          partType: "new", 
          required: true,
          status: "in_progress"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-1.jpg",
        "/api/placeholder/repair-photo-2.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 92,
        takeInDiagnosis: ["Écran fissuré", "Batterie gonflée", "Rayures mineures"],
        warehouseDiagnosis: ["Écran LCD endommagé", "Batterie défaillante", "Capteur Face ID OK"]
      },
      logistics: {
        currentLocation: "Atelier de réparation principal",
        status: "en_reparation",
        checkpoints: [
          {
            location: "Réception entrepôt",
            timestamp: "2025-06-15T08:30:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic technique",
            timestamp: "2025-06-15T10:15:00Z", 
            status: "diagnostiqué"
          },
          {
            location: "Atelier de réparation",
            timestamp: "2025-06-15T14:00:00Z",
            status: "en_cours"
          }
        ]
      },
      createdAt: new Date("2025-06-15T08:00:00"),
      evaluationValue: 720,
      updatedAt: new Date("2025-06-15T14:30:00")
    },
    {
      id: 1002,
      tradeInId: 1002,
      userId: 2,
      deviceType: "iPhone",
      brand: "Apple", 
      deviceModel: "iPhone 13 Pro",
      storage: "128GB",
      color: "Graphite",
      status: "completed",
      inventoryLocation: "repair_shop",
      inventoryStatus: "waiting_parts",
      needsRepair: true,
      repairStatus: "waiting_parts",
      repairDetails: "Caméra arrière défectueuse et connecteur de charge oxydé. En attente de pièces.",
      repairCost: 275,
      repairComponents: [
        {
          name: "Caméra arrière",
          cost: 150,
          laborHours: 3.0,
          laborRate: 50,
          estimatedDays: 7,
          partType: "new",
          required: true,
          status: "ordered"
        },
        {
          name: "Connecteur de charge", 
          cost: 45,
          laborHours: 1.5,
          laborRate: 50,
          estimatedDays: 5,
          partType: "new",
          required: true,
          status: "ordered"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-3.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 88,
        takeInDiagnosis: ["Problème caméra", "Port de charge défaillant"],
        warehouseDiagnosis: ["Module caméra défectueux", "Connecteur oxydé", "Nappe endommagée"]
      },
      logistics: {
        currentLocation: "Entrepôt - Zone attente pièces",
        status: "attente_pieces",
        checkpoints: [
          {
            location: "Réception",
            timestamp: "2025-06-12T09:00:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic",
            timestamp: "2025-06-12T11:30:00Z",
            status: "diagnostiqué"
          },
          {
            location: "Commande pièces",
            timestamp: "2025-06-13T16:00:00Z",
            status: "commande_passee"
          }
        ]
      },
      createdAt: new Date("2025-06-12T08:30:00"),
      evaluationValue: 540,
      updatedAt: new Date("2025-06-13T16:15:00")
    },
    {
      id: 1003,
      tradeInId: 1003,
      userId: 4,
      deviceType: "Samsung",
      brand: "Samsung",
      deviceModel: "Galaxy S23 Ultra",
      storage: "512GB",
      color: "Noir",
      status: "completed",
      inventoryLocation: "repair_shop",
      inventoryStatus: "completed",
      needsRepair: false,
      repairStatus: "completed",
      repairDetails: "Réparation terminée avec succès. Écran AMOLED remplacé, batterie changée, et système mis à jour. Tests complets effectués.",
      repairCost: 420,
      repairComponents: [
        {
          name: "Écran AMOLED",
          cost: 280,
          laborHours: 4.0,
          laborRate: 50,
          estimatedDays: 2,
          partType: "new",
          required: true,
          status: "completed"
        },
        {
          name: "Batterie",
          cost: 90,
          laborHours: 2.0,
          laborRate: 50,
          estimatedDays: 1,
          partType: "new",
          required: true,
          status: "completed"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-4.jpg",
        "/api/placeholder/repair-photo-5.jpg",
        "/api/placeholder/repair-photo-6.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 96,
        takeInDiagnosis: ["Écran cassé", "Autonomie réduite", "Boîtier rayé"],
        warehouseDiagnosis: ["Écran AMOLED brisé", "Batterie gonflée", "Rayures superficielles"]
      },
      logistics: {
        currentLocation: "Zone qualité - Prêt expédition",
        status: "termine",
        checkpoints: [
          {
            location: "Réception",
            timestamp: "2025-06-10T10:00:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic",
            timestamp: "2025-06-10T14:30:00Z",
            status: "diagnostiqué"
          },
          {
            location: "Réparation",
            timestamp: "2025-06-11T09:00:00Z",
            status: "en_cours"
          },
          {
            location: "Tests qualité",
            timestamp: "2025-06-14T15:00:00Z",
            status: "teste"
          },
          {
            location: "Finalisation",
            timestamp: "2025-06-14T17:30:00Z",
            status: "termine"
          }
        ]
      },
      createdAt: new Date("2025-06-10T09:30:00"),
      evaluationValue: 820,
      updatedAt: new Date("2025-06-14T17:45:00")
    },
    {
      id: 1004,
      tradeInId: 1004,
      userId: 3,
      deviceType: "iPhone",
      brand: "Apple",
      deviceModel: "iPhone 12",
      storage: "64GB", 
      color: "Blanc",
      status: "completed",
      inventoryLocation: "repair_shop",
      inventoryStatus: "pending",
      needsRepair: true,
      repairStatus: "pending",
      repairDetails: "Appareil reçu avec multiples problèmes : écran non-fonctionnel, boutons bloqués, et haut-parleur défaillant. Évaluation en cours.",
      repairCost: 0, // Coût non encore calculé
      repairComponents: [],
      repairPhotos: [],
      diagnosisReliability: null,
      logistics: {
        currentLocation: "File d'attente diagnostic",
        status: "en_attente",
        checkpoints: [
          {
            location: "Réception entrepôt",
            timestamp: "2025-06-16T11:00:00Z",
            status: "reçu"
          }
        ]
      },
      createdAt: new Date("2025-06-16T10:45:00"),
      evaluationValue: 300,
      updatedAt: new Date("2025-06-16T11:15:00")
    },
    {
      id: 1005,
      tradeInId: 1005,
      userId: 2,
      deviceType: "iPad",
      brand: "Apple",
      deviceModel: "iPad Pro 11",
      storage: "256GB",
      color: "Gris sidéral",
      status: "completed",
      inventoryLocation: "repair_shop", 
      inventoryStatus: "in_repair",
      needsRepair: true,
      repairStatus: "in_progress",
      repairDetails: "Mise à niveau logicielle et réparation matérielle. Installation iPadOS 17, remplacement du port USB-C et calibrage de l'écran tactile.",
      repairCost: 185,
      repairComponents: [
        {
          name: "Port USB-C",
          cost: 65,
          laborHours: 2.5,
          laborRate: 45,
          estimatedDays: 2,
          partType: "new",
          required: true,
          status: "in_progress"
        },
        {
          name: "Calibrage tactile",
          cost: 0,
          laborHours: 1.0,
          laborRate: 45,
          estimatedDays: 1,
          partType: "service",
          required: false,
          status: "pending"
        },
        {
          name: "Mise à jour système",
          cost: 0,
          laborHours: 2.0,
          laborRate: 45,
          estimatedDays: 1,
          partType: "service",
          required: true,
          status: "in_progress"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-7.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 85,
        takeInDiagnosis: ["Port de charge défaillant", "Écran parfois non réactif", "iOS obsolète"],
        warehouseDiagnosis: ["Connecteur USB-C usé", "Problème calibrage tactile", "iPadOS 15.x installé"]
      },
      logistics: {
        currentLocation: "Atelier technique - Poste 3",
        status: "en_cours",
        checkpoints: [
          {
            location: "Réception",
            timestamp: "2025-06-13T14:00:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic technique",
            timestamp: "2025-06-13T16:30:00Z",
            status: "diagnostiqué"
          },
          {
            location: "Atelier réparation",
            timestamp: "2025-06-14T09:30:00Z",
            status: "en_cours"
          }
        ]
      },
      createdAt: new Date("2025-06-13T13:45:00"),
      evaluationValue: 550,
      updatedAt: new Date("2025-06-14T10:00:00")
    },
    {
      id: 1006,
      tradeInId: 1006,
      userId: 1,
      deviceType: "Samsung",
      brand: "Samsung",
      deviceModel: "Galaxy Z Fold 4",
      storage: "256GB",
      color: "Beige",
      status: "completed",
      inventoryLocation: "repair_shop",
      inventoryStatus: "waiting_parts",
      needsRepair: true,
      repairStatus: "waiting_parts",
      repairDetails: "Réparation complexe sur appareil pliable. Problème de charnière et écran interne partiellement défaillant. Pièces spécialisées commandées auprès du fabricant.",
      repairCost: 650,
      repairComponents: [
        {
          name: "Mécanisme charnière",
          cost: 420,
          laborHours: 6.0,
          laborRate: 60,
          estimatedDays: 14,
          partType: "new",
          required: true,
          status: "ordered"
        },
        {
          name: "Écran interne OLED",
          cost: 380,
          laborHours: 8.0,
          laborRate: 60,
          estimatedDays: 21,
          partType: "new",
          required: true,
          status: "ordered"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-8.jpg",
        "/api/placeholder/repair-photo-9.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 78,
        takeInDiagnosis: ["Charnière grince", "Écran interne avec lignes", "Fermeture difficile"],
        warehouseDiagnosis: ["Mécanisme charnière usé", "OLED interne partiellement défaillant", "Capteurs pli OK"]
      },
      logistics: {
        currentLocation: "Attente pièces spécialisées",
        status: "attente_pieces_fabricant",
        checkpoints: [
          {
            location: "Réception",
            timestamp: "2025-06-08T15:30:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic spécialisé",
            timestamp: "2025-06-09T11:00:00Z",
            status: "diagnostiqué"
          },
          {
            location: "Commande fabricant",
            timestamp: "2025-06-10T14:00:00Z",
            status: "commande_fabricant"
          }
        ]
      },
      createdAt: new Date("2025-06-08T15:00:00"),
      evaluationValue: 900,
      updatedAt: new Date("2025-06-10T14:30:00")
    },
    {
      id: 1007,
      tradeInId: 1007,
      userId: 4,
      deviceType: "iPhone",
      brand: "Apple",
      deviceModel: "iPhone 15 Pro Max",
      storage: "1TB",
      color: "Titane naturel",
      status: "completed",
      inventoryLocation: "quality_control",
      inventoryStatus: "completed",
      needsRepair: false,
      repairStatus: "completed",
      repairDetails: "Réparation mineure et mise à niveau complétée avec succès. Bouton Action recalibré, caméra nettoyée, et iOS 17.4 installé. Appareil comme neuf.",
      repairCost: 95,
      repairComponents: [
        {
          name: "Calibrage bouton Action",
          cost: 0,
          laborHours: 0.5,
          laborRate: 50,
          estimatedDays: 1,
          partType: "service",
          required: false,
          status: "completed"
        },
        {
          name: "Nettoyage lentilles caméras",
          cost: 0,
          laborHours: 0.5,
          laborRate: 50,
          estimatedDays: 1,
          partType: "service",
          required: false,
          status: "completed"
        },
        {
          name: "Mise à jour iOS 17.4",
          cost: 0,
          laborHours: 1.5,
          laborRate: 50,
          estimatedDays: 1,
          partType: "service",
          required: true,
          status: "completed"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-10.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 98,
        takeInDiagnosis: ["Bouton Action peu réactif", "Lentilles caméras sales", "iOS obsolète"],
        warehouseDiagnosis: ["Calibrage bouton nécessaire", "Dépôts sur optiques", "iOS 17.0 installé"]
      },
      logistics: {
        currentLocation: "Contrôle qualité final",
        status: "controle_qualite",
        checkpoints: [
          {
            location: "Réception",
            timestamp: "2025-06-14T09:00:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic express",
            timestamp: "2025-06-14T10:30:00Z",
            status: "diagnostiqué"
          },
          {
            location: "Maintenance préventive",
            timestamp: "2025-06-14T11:00:00Z",
            status: "en_cours"
          },
          {
            location: "Tests fonctionnels",
            timestamp: "2025-06-14T14:30:00Z",
            status: "teste"
          },
          {
            location: "Contrôle qualité",
            timestamp: "2025-06-14T16:00:00Z",
            status: "controle_qualite"
          }
        ]
      },
      createdAt: new Date("2025-06-14T08:30:00"),
      evaluationValue: 1250,
      updatedAt: new Date("2025-06-14T16:15:00")
    },
    {
      id: 1008,
      tradeInId: 1008,
      userId: 3,
      deviceType: "Google",
      brand: "Google",
      deviceModel: "Pixel 8 Pro",
      storage: "128GB",
      color: "Obsidienne",
      status: "completed",
      inventoryLocation: "repair_shop",
      inventoryStatus: "in_repair", 
      needsRepair: true,
      repairStatus: "in_progress",
      repairDetails: "Réparation avancée en cours. Problème avec le système de caméras IA et capteurs. Module caméra en cours de remplacement.",
      repairCost: 290,
      repairComponents: [
        {
          name: "Module caméra principal",
          cost: 180,
          laborHours: 3.5,
          laborRate: 45,
          estimatedDays: 4,
          partType: "new",
          required: true,
          status: "in_progress"
        },
        {
          name: "Capteur de proximité",
          cost: 35,
          laborHours: 1.0,
          laborRate: 45,
          estimatedDays: 1,
          partType: "new",
          required: true,
          status: "pending"
        },
        {
          name: "Calibrage IA caméra",
          cost: 0,
          laborHours: 1.5,
          laborRate: 45,
          estimatedDays: 1,
          partType: "service",
          required: true,
          status: "pending"
        }
      ],
      repairPhotos: [
        "/api/placeholder/repair-photo-11.jpg",
        "/api/placeholder/repair-photo-12.jpg"
      ],
      diagnosisReliability: {
        matchPercentage: 90,
        takeInDiagnosis: ["Photos floues", "Mode nuit défaillant", "Capteurs inactifs"],
        warehouseDiagnosis: ["Module caméra défectueux", "Capteur proximité HS", "Calibrage IA requis"]
      },
      logistics: {
        currentLocation: "Atelier spécialisé Android",
        status: "reparation_avancee",
        checkpoints: [
          {
            location: "Réception",
            timestamp: "2025-06-11T13:30:00Z",
            status: "reçu"
          },
          {
            location: "Diagnostic Google",
            timestamp: "2025-06-12T10:00:00Z",
            status: "diagnostiqué"
          },
          {
            location: "Atelier Android",
            timestamp: "2025-06-12T15:30:00Z",
            status: "en_cours"
          }
        ]
      },
      createdAt: new Date("2025-06-11T13:15:00"),
      evaluationValue: 650,
      updatedAt: new Date("2025-06-12T16:00:00")
    }
  ];

  // Routes pour le suivi d'inventaire (mid_admin)
  app.get('/api/inventory', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { status, location, needsRepair } = req.query;
      
      // Pour la démo, utiliser les données factices au lieu de la base de données
      // En production, vous utiliseriez : const tradeIns = await storage.getAllTradeIns();
      let filteredTradeIns = [...sampleInventoryData];
      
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
      
      res.status(200).json(filteredTradeIns);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Mettre à jour le statut d'inventaire d'un appareil
  app.patch('/api/inventory/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const { inventoryLocation, inventoryStatus, needsRepair, repairDetails, repairCost } = req.body;
      
      // Chercher l'appareil à mettre à jour - en mode démo, chercher dans les données fictives
      const tradeInIndex = sampleInventoryData.findIndex(item => item.id === tradeInId);
      
      if (tradeInIndex === -1) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Mettre à jour les champs d'inventaire pour les données factices
      const tradeIn = sampleInventoryData[tradeInIndex];
      
      // Créer un nouvel objet avec les mises à jour
      const updatedTradeIn = {
        ...tradeIn,
        inventoryLocation: inventoryLocation || tradeIn.inventoryLocation,
        inventoryStatus: inventoryStatus || tradeIn.inventoryStatus,
        needsRepair: needsRepair !== undefined ? needsRepair : tradeIn.needsRepair,
        repairDetails: repairDetails !== undefined ? repairDetails : tradeIn.repairDetails,
        repairCost: repairCost !== undefined ? repairCost : tradeIn.repairCost
      };
      
      // Mettre à jour les données factices
      sampleInventoryData[tradeInIndex] = updatedTradeIn;
      
      // En production, vous feriez plutôt :
      // const tradeIn = await storage.getTradeIn(tradeInId);
      // if (!tradeIn) {
      //   return res.status(404).json({ message: 'Trade-in not found' });
      // }
      // const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
      //   inventoryLocation,
      //   inventoryStatus,
      //   needsRepair,
      //   repairDetails,
      //   repairCost
      // });
      
      // Créer une notification pour le propriétaire de l'appareil
      if (updatedTradeIn.inventoryStatus !== tradeIn.inventoryStatus) {
        // En production :
        // await notificationService.createNotification({
        //   userId: tradeIn.userId,
        //   tradeInId,
        //   message: `Le statut de votre appareil ${tradeIn.deviceModel} a été mis à jour: ${updatedTradeIn.inventoryStatus}`
        // });
        console.log(`Notification: Le statut de l'appareil ${tradeIn.deviceModel} a été mis à jour: ${updatedTradeIn.inventoryStatus}`);
      }
      
      res.status(200).json(updatedTradeIn);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir les statistiques d'inventaire
  app.get('/api/inventory/stats', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      // Utiliser les données factices pour la démo
      // En production: const tradeIns = await storage.getAllTradeIns();
      const tradeIns = sampleInventoryData;
      
      // Calculer les statistiques
      const stats = {
        total: tradeIns.length,
        byStatus: {},
        byLocation: {},
        needsRepair: tradeIns.filter(item => item.needsRepair).length,
        repaired: tradeIns.filter(item => item.inventoryStatus === 'repaired').length,
        totalRepairCost: tradeIns.reduce((sum, item) => sum + (item.repairCost || 0), 0)
      };
      
      // Compter par statut
      tradeIns.forEach(item => {
        const status = item.inventoryStatus || 'unknown';
        stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;
      });
      
      // Compter par emplacement
      tradeIns.forEach(item => {
        const location = item.inventoryLocation || 'unknown';
        stats.byLocation[location] = (stats.byLocation[location] || 0) + 1;
      });
      
      res.status(200).json(stats);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.get('/api/trade-ins/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const tradeIn = await storage.getTradeIn(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Check if user has access to this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      res.status(200).json(tradeIn);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.patch('/api/trade-ins/:id', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const tradeIn = await storage.getTradeIn(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Check if user has access to update this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Check if status is being changed to add to history
      const currentStatus = tradeIn.status;
      const newStatus = req.body.status;
      
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, req.body);
      
      // Add event to history if status changed
      if (newStatus && newStatus !== currentStatus) {
        let eventTitle = '';
        let eventDescription = '';
        
        switch (newStatus) {
          case 'declined':
          case 'rejected':
            eventTitle = 'Offre refusée';
            eventDescription = `L'offre de trade-in a été refusée par ${role === 'admin' || role === 'mid_admin' ? 'l\'administrateur' : 'le client'}`;
            break;
          case 'approved':
            eventTitle = 'Offre approuvée';
            eventDescription = 'L\'offre de trade-in a été approuvée';
            break;
          case 'cancelled':
            eventTitle = 'Trade-in annulé';
            eventDescription = 'Le trade-in a été annulé';
            break;
          default:
            eventTitle = `Statut mis à jour: ${newStatus}`;
            eventDescription = `Le statut du trade-in a été changé de "${currentStatus}" à "${newStatus}"`;
        }
        
        try {
          await storage.addTradeInEvent({
            tradeInId: tradeInId,
            eventType: 'status_change',
            title: eventTitle,
            description: eventDescription,
            data: {
              previousStatus: currentStatus,
              newStatus: newStatus,
              userId: userId,
              userRole: role,
              timestamp: new Date().toISOString()
            }
          });
        } catch (eventError) {
          console.error('[TradeIn] Error adding event to history:', eventError);
          // Continue even if event logging fails
        }
      }
      
      res.status(200).json(updatedTradeIn);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // Customer info update endpoint
  app.patch('/api/trade-ins/:id/customer-info', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      // Check if trade-in exists
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      // Check if user has access to update this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      // Validate customer info with Zod schema
      const validatedCustomerInfo = customerInfoInsertSchema.parse(req.body);
      console.log('[Customer Info] Updating customer info for trade-in:', tradeInId);
      
      // Update trade-in with customer info
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, { 
        customerInfo: validatedCustomerInfo 
      });
      
      if (!updatedTradeIn) {
        return res.status(500).json({ error: 'Failed to update customer information' });
      }
      
      res.status(200).json({ 
        success: true, 
        customerInfo: updatedTradeIn.customerInfo 
      });
      
    } catch (error) {
      if (error instanceof ZodError) {
        console.log('[Customer Info] Validation failed:', error.issues);
        res.status(400).json({ 
          error: 'Invalid customer information format', 
          details: error.issues 
        });
      } else {
        console.error('[Customer Info] Update failed:', error instanceof Error ? error.message : 'Unknown error');
        res.status(500).json({ error: 'Failed to update customer information' });
      }
    }
  });

  // File upload and OCR processing route
  app.post('/api/trade-ins/upload-photo', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      
      // Read file from disk
      const filePath = req.file.path;
      const imageBuffer = fs.readFileSync(filePath);
      
      // Get tradeInId if provided for event logging
      const tradeInId = req.body.tradeInId ? parseInt(req.body.tradeInId) : null;
      
      // Log photo upload event if tradeInId is provided
      if (tradeInId && !isNaN(tradeInId)) {
        try {
          await storage.addTradeInEvent({
            tradeInId,
            type: 'photo_upload',
            actor: 'user',
            status: 'success',
            message: 'Photo uploaded successfully',
            payload: {
              filename: req.file.filename,
              originalname: req.file.originalname,
              size: req.file.size,
              mimetype: req.file.mimetype
            }
          });
        } catch (eventError) {
          console.warn('Failed to log photo upload event:', eventError);
        }
      }
      
      // Process image with OCR
      const ocrText = await processImage(imageBuffer);
      
      // Log OCR analysis event if tradeInId is provided
      if (tradeInId && !isNaN(tradeInId)) {
        try {
          await storage.addTradeInEvent({
            tradeInId,
            type: 'ocr_analysis',
            actor: 'system',
            status: 'success',
            message: 'OCR analysis completed',
            payload: {
              ocrText,
              extractedLength: ocrText.length
            }
          });
        } catch (eventError) {
          console.warn('Failed to log OCR analysis event:', eventError);
        }
      }
      
      // Extract device information
      const deviceInfo = extractDeviceInfo(ocrText);
      
      // Get estimated value range
      const valueRange = estimateTradeInValue(deviceInfo);
      
      // Generate a description of the device using OpenAI
      const description = await generateDeviceDescription(ocrText);
      
      // Analyze device condition from the image (if OpenAI API key is provided)
      let conditionAnalysis = null;
      if (process.env.OPENAI_API_KEY) {
        const base64Image = imageBuffer.toString('base64');
        conditionAnalysis = await analyzeDeviceCondition(base64Image);
        
        // Log AI analysis event if tradeInId is provided
        if (tradeInId && !isNaN(tradeInId)) {
          try {
            await storage.addTradeInEvent({
              tradeInId,
              type: 'ai_analysis',
              actor: 'system',
              status: 'success',
              message: 'OpenAI condition analysis completed',
              payload: {
                analysisType: 'openai_vision',
                score: conditionAnalysis?.score,
                results: conditionAnalysis
              }
            });
          } catch (eventError) {
            console.warn('Failed to log AI analysis event:', eventError);
          }
        }
      }
      
      // Calculate trade-in value with AI if available
      let aiValue = null;
      if (process.env.OPENAI_API_KEY && conditionAnalysis) {
        aiValue = await calculateTradeInValue(deviceInfo, conditionAnalysis.score);
      }
      
      // Clean up the uploaded file
      fs.unlinkSync(filePath);
      
      res.status(200).json({
        deviceInfo,
        ocrText,
        valueRange,
        description,
        conditionAnalysis,
        aiValue,
        photoUrl: req.file.filename
      });
    } catch (error) {
      console.error('Error processing uploaded file:', error);
      res.status(500).json({ message: 'Error processing the uploaded file', error: error.message });
    }
  });
  
  // Routes d'analyse pour chaque test séquentiel - une route par test pour éviter les erreurs

  // 1. Analyse d'Écran Éteint
  app.post('/api/analyze/screen-off', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune photo téléchargée' });
      }

      console.log("Analyse d'écran éteint pour l'image:", req.file.filename);
      
      // Get tradeInId for event logging
      const tradeInId = req.body.tradeInId ? parseInt(req.body.tradeInId) : null;
      
      // Log analysis start event if tradeInId is provided
      if (tradeInId && !isNaN(tradeInId)) {
        try {
          await storage.addTradeInEvent({
            tradeInId,
            type: 'ai_analysis',
            actor: 'system',
            status: 'in_progress',
            message: 'Screen analysis (off) started',
            payload: {
              analysisType: 'screen-off',
              filename: req.file.filename
            }
          });
        } catch (eventError) {
          console.warn('Failed to log screen analysis start event:', eventError);
        }
      }
      
      // Récupérer le prompt spécifique pour l'écran éteint depuis le tableau SEQUENTIAL_TEST_STEPS
      const screenOffPrompt = `Tu es un expert en grading esthétique d'écrans de téléphones mobiles. Examine attentivement cette image d'un écran éteint de téléphone mobile et évalue son état selon les critères suivants:

1. Recherche de rayures (micros et profondes)
2. Présence de saleté ou poussière
3. Présence de fissures ou impacts
4. État général et apparence

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "screen-off",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDirt": (true/false),
  "isCracked": (true/false),
  "hasProtector": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, aucune rayure visible même sous angle
- A (88-94): Excellent état, maximum 3-5 micro-rayures très fines
- B+ (80-87): Très bon état, quelques micro-rayures et 1-2 rayures normales
- B (75-79): Bon état, plusieurs micro-rayures et 3-4 rayures normales
- C+ (70-74): État correct, nombreuses rayures mais pas de fissures
- C (60-69): État moyen, rayures profondes visibles
- D (50-59): État médiocre, présence de fissures ou impacts
- E (<50): Mauvais état, écran fissuré ou brisé

Sois particulièrement attentif aux coins et bords de l'écran où les rayures sont souvent plus visibles. Indique si l'écran semble avoir un film protecteur.`;
      
      // Analyser l'image avec le service d'analyse flexible
      const result = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        req.file.path,
        screenOffPrompt,
        'JSON'
      );
      
      // Log analysis success event if tradeInId is provided
      if (tradeInId && !isNaN(tradeInId)) {
        try {
          await storage.addTradeInEvent({
            tradeInId,
            type: 'ai_analysis',
            actor: 'system',
            status: 'success',
            message: 'Screen analysis (off) completed successfully',
            payload: {
              analysisType: 'screen-off',
              score: result?.score,
              grade: result?.grade,
              results: result
            }
          });
        } catch (eventError) {
          console.warn('Failed to log screen analysis success event:', eventError);
        }
      }
      
      // Nettoyer le fichier temporaire après l'analyse
      fs.unlinkSync(req.file.path);
      
      // Renvoyer le résultat
      res.status(200).json({
        success: true,
        partType: 'screen-off',
        result,
        filename: req.file.filename
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse d'écran éteint:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors de l'analyse d'écran éteint", 
        error: error.message 
      });
    }
  });

  // 2. Analyse de la coque arrière
  app.post('/api/analyze/back', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune photo téléchargée' });
      }

      console.log("Analyse de la coque arrière pour l'image:", req.file.filename);
      
      // Prompt spécifique pour la coque arrière
      const backPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image de la coque arrière d'un téléphone mobile et évalue son état selon les critères suivants:

1. Recherche de rayures sur la coque
2. État des objectifs de caméra
3. Présence de bosses ou déformations
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "back",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDirt": (true/false),
  "isCracked": (true/false),
  "cameraLensScratched": (true/false),
  "hasDents": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Porte une attention particulière à l'état des capteurs de caméra et vérifie si des rayures sont présentes sur les objectifs, ce qui est un défaut majeur.`;
      
      // Analyser l'image avec le service d'analyse flexible
      const result = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        req.file.path,
        backPrompt,
        'JSON'
      );
      
      // Nettoyer le fichier temporaire après l'analyse
      fs.unlinkSync(req.file.path);
      
      // Renvoyer le résultat
      res.status(200).json({
        success: true,
        partType: 'back',
        result,
        filename: req.file.filename
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse de la coque arrière:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors de l'analyse de la coque arrière", 
        error: error.message 
      });
    }
  });

  // 3. Analyse du côté supérieur
  app.post('/api/analyze/top', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune photo téléchargée' });
      }

      console.log("Analyse du côté supérieur pour l'image:", req.file.filename);
      
      // Prompt spécifique pour le côté supérieur
      const topPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté supérieur d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. Présence de déformations ou bosses
3. État des éléments présents (microphone, port IR, etc.)
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "top",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement si le cadre présente des signes d'impact ou de chute et si les joints semblent intacts, ce qui pourrait affecter l'étanchéité.`;
      
      // Analyser l'image avec le service d'analyse flexible
      const result = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        req.file.path,
        topPrompt,
        'JSON'
      );
      
      // Nettoyer le fichier temporaire après l'analyse
      fs.unlinkSync(req.file.path);
      
      // Renvoyer le résultat
      res.status(200).json({
        success: true,
        partType: 'top',
        result,
        filename: req.file.filename
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse du côté supérieur:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors de l'analyse du côté supérieur", 
        error: error.message 
      });
    }
  });

  // 4. Analyse du côté droit
  app.post('/api/analyze/right', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune photo téléchargée' });
      }

      console.log("Analyse du côté droit pour l'image:", req.file.filename);
      
      // Prompt spécifique pour le côté droit
      const rightPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté droit d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État des boutons (alimentation/volume)
3. Présence de déformations ou bosses
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "right",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "buttonWear": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état des boutons et s'ils présentent des signes d'usure excessive, ce qui pourrait indiquer des problèmes fonctionnels.`;
      
      // Analyser l'image avec le service d'analyse flexible
      const result = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        req.file.path,
        rightPrompt,
        'JSON'
      );
      
      // Nettoyer le fichier temporaire après l'analyse
      fs.unlinkSync(req.file.path);
      
      // Renvoyer le résultat
      res.status(200).json({
        success: true,
        partType: 'right',
        result,
        filename: req.file.filename
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse du côté droit:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors de l'analyse du côté droit", 
        error: error.message 
      });
    }
  });

  // 5. Analyse du côté gauche
  app.post('/api/analyze/left', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune photo téléchargée' });
      }

      console.log("Analyse du côté gauche pour l'image:", req.file.filename);
      
      // Prompt spécifique pour le côté gauche
      const leftPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté gauche d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État des boutons (volume/silencieux)
3. État du tiroir SIM si visible
4. Présence de déformations ou bosses

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "left",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "buttonWear": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état des boutons de volume et s'ils présentent des signes d'usure excessive, ainsi que l'état du tiroir SIM qui peut présenter des rayures dues aux insertions répétées.`;
      
      // Analyser l'image avec le service d'analyse flexible
      const result = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        req.file.path,
        leftPrompt,
        'JSON'
      );
      
      // Nettoyer le fichier temporaire après l'analyse
      fs.unlinkSync(req.file.path);
      
      // Renvoyer le résultat
      res.status(200).json({
        success: true,
        partType: 'left',
        result,
        filename: req.file.filename
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse du côté gauche:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors de l'analyse du côté gauche", 
        error: error.message 
      });
    }
  });

  // 6. Analyse du côté inférieur
  app.post('/api/analyze/bottom', authenticate, upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune photo téléchargée' });
      }

      console.log("Analyse du côté inférieur pour l'image:", req.file.filename);
      
      // Prompt spécifique pour le côté inférieur
      const bottomPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté inférieur d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État du port de charge
3. État des haut-parleurs et microphones
4. Présence de saleté ou de débris

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "bottom",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "portDamage": (true/false),
  "hasDirt": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état du port de charge qui est souvent endommagé ou encrassé par l'usage quotidien, ce qui pourrait indiquer des problèmes de chargement.`;
      
      // Analyser l'image avec le service d'analyse flexible
      const result = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        req.file.path,
        bottomPrompt,
        'JSON'
      );
      
      // Nettoyer le fichier temporaire après l'analyse
      fs.unlinkSync(req.file.path);
      
      // Renvoyer le résultat
      res.status(200).json({
        success: true,
        partType: 'bottom',
        result,
        filename: req.file.filename
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse du côté inférieur:", error);
      res.status(500).json({ 
        success: false,
        message: "Erreur lors de l'analyse du côté inférieur", 
        error: error.message 
      });
    }
  });
  
  // Generate PDF document
  app.get('/api/trade-ins/:id/document', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const tradeIn = await storage.getTradeIn(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Check if user has access to this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Get user data for the document
      const user = await storage.getUser(tradeIn.userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Log document generation event
      try {
        await storage.addTradeInEvent({
          tradeInId,
          type: 'report_generated',
          actor: 'system',
          status: 'in_progress',
          message: 'Trade-in evaluation document generation started',
          payload: {
            documentType: 'evaluation_pdf',
            userId: tradeIn.userId,
            requestedBy: req.session.user.username || 'unknown'
          }
        });
      } catch (eventError) {
        console.warn('Failed to log document generation start event:', eventError);
      }

      // Generate PDF document
      const pdfBuffer = await generateTradeInDocument(tradeIn, user);
      
      // Log document generation success event
      try {
        await storage.addTradeInEvent({
          tradeInId,
          type: 'report_generated',
          actor: 'system',
          status: 'success',
          message: 'Trade-in evaluation document generated successfully',
          payload: {
            documentType: 'evaluation_pdf',
            documentSize: pdfBuffer.length,
            filename: `TradeIn-${tradeInId}.pdf`
          }
        });
      } catch (eventError) {
        console.warn('Failed to log document generation success event:', eventError);
      }
      
      // Set response headers
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="TradeIn-${tradeInId}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      // Send the PDF document
      res.send(pdfBuffer);
    } catch (error) {
      console.error('Error generating PDF document:', error);
      res.status(500).json({ message: 'Error generating PDF document', error: error.message });
    }
  });

  // Generate Contract PDF
  app.post('/api/trade-ins/:id/contract', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      // Get trade-in
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      // Check if user has access to this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      // Validate that customerInfo exists
      if (!tradeIn.customerInfo) {
        return res.status(400).json({ 
          error: 'Customer information is required to generate a contract. Please complete the customer information first.' 
        });
      }
      
      // Get user and validate buyerProfile exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      if (!user.buyerProfile) {
        return res.status(400).json({ 
          error: 'Buyer profile is required to generate a contract. Please complete your company information first.' 
        });
      }
      
      // Validate that evaluation value exists
      if (!tradeIn.evaluationValue || tradeIn.evaluationValue <= 0) {
        return res.status(400).json({ 
          error: 'Trade-in evaluation value is required to generate a contract.' 
        });
      }
      
      // Log contract generation event
      try {
        await storage.addTradeInEvent({
          tradeInId,
          type: 'contract_generated',
          actor: 'system',
          status: 'in_progress',
          message: 'Trade-in contract generation started',
          payload: {
            documentType: 'contract_pdf',
            currency: tradeIn.currency || 'MAD',
            evaluationValue: tradeIn.evaluationValue,
            requestedBy: req.session.user.username || 'unknown'
          }
        });
      } catch (eventError) {
        console.warn('Failed to log contract generation start event:', eventError);
      }

      // Calculate absolute contract URL for QR code
      const contractFilename = `contract-${tradeInId}.pdf`;
      const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
      const absoluteContractUrl = `${baseUrl}/uploads/contracts/${contractFilename}`;
      
      // Generate contract PDF with currency and QR code
      const contractBuffer = await generateContractDocument(
        tradeIn,
        user.buyerProfile,
        tradeIn.customerInfo,
        {
          currency: tradeIn.currency || 'MAD',
          contractUrl: absoluteContractUrl
        }
      );
      
      // Create contracts directory if it doesn't exist
      const contractsDir = path.join(process.cwd(), 'uploads', 'contracts');
      if (!fs.existsSync(contractsDir)) {
        fs.mkdirSync(contractsDir, { recursive: true });
      }
      
      // Use consistent filename pattern (no timestamp for stability)  
      const stableContractFilename = `contract-${tradeInId}.pdf`;
      const contractPath = path.join(contractsDir, stableContractFilename);
      
      // Write to temp file first for atomic operation
      const tempPath = contractPath + '.tmp';
      fs.writeFileSync(tempPath, contractBuffer);
      
      // Atomic rename to final location
      fs.renameSync(tempPath, contractPath);
      
      // Update trade-in with document URL
      const contractUrl = `/uploads/contracts/${stableContractFilename}`;
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, {
        documentUrl: contractUrl
      });
      
      if (!updatedTradeIn) {
        // Clean up the file if update failed
        try {
          fs.unlinkSync(contractPath);
        } catch (cleanupError) {
          console.error('Error cleaning up contract file:', cleanupError);
        }
        return res.status(500).json({ error: 'Failed to update trade-in with contract URL' });
      }
      
      console.log(`[Contract Generation] Contract generated successfully for trade-in ${tradeInId}`);
      
      res.status(200).json({
        success: true,
        contractUrl: contractUrl,
        message: 'Contract generated successfully'
      });
      
    } catch (error) {
      console.error('[Contract Generation] Error generating contract:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ 
        error: 'Failed to generate contract',
        message: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    }
  });

  // Contract Signing Route
  app.post('/api/trade-ins/:id/contract/sign', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const { signature } = req.body;
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ error: 'Invalid trade-in ID' });
      }
      
      // Validate signature is provided
      if (!signature || typeof signature !== 'string' || signature.trim() === '') {
        return res.status(400).json({ error: 'Signature is required' });
      }
      
      // Validate signature format (base64 with or without data URI prefix)
      const base64Regex = /^(?:data:image\/[a-zA-Z]+;base64,)?[A-Za-z0-9+/]+={0,2}$/;
      if (!base64Regex.test(signature)) {
        return res.status(400).json({ error: 'Invalid signature format. Must be base64 encoded image data.' });
      }
      
      // Validate signature size (limit to 1MB encoded)
      if (signature.length > 1024 * 1024) {
        return res.status(400).json({ error: 'Signature data too large. Maximum size is 1MB.' });
      }
      
      // Get trade-in
      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ error: 'Trade-in not found' });
      }
      
      // Check if user has access to this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ error: 'Access denied' });
      }
      
      // Validate that a contract has been generated
      if (!tradeIn.documentUrl) {
        return res.status(400).json({ 
          error: 'No contract found. Please generate a contract before signing.' 
        });
      }
      
      // Validate that customerInfo and evaluationValue exist (required for contract regeneration)
      if (!tradeIn.customerInfo) {
        return res.status(400).json({ 
          error: 'Customer information is required for contract signing.' 
        });
      }
      
      if (!tradeIn.evaluationValue || tradeIn.evaluationValue <= 0) {
        return res.status(400).json({ 
          error: 'Trade-in evaluation value is required for contract signing.' 
        });
      }
      
      // Get user and validate buyerProfile exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      if (!user.buyerProfile) {
        return res.status(400).json({ 
          error: 'Buyer profile is required for contract signing. Please complete your company information first.' 
        });
      }
      
      console.log(`[Contract Signing] Processing signature for trade-in ${tradeInId}`);
      
      // Update trade-in with signature first
      const tradeInWithSignature = await storage.updateTradeIn(tradeInId, {
        signature: signature
      });
      
      if (!tradeInWithSignature) {
        return res.status(500).json({ error: 'Failed to save signature' });
      }
      
      // Calculate absolute contract URL for QR code
      const contractFilename = `contract-${tradeInId}.pdf`;
      const baseUrl = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
      const absoluteContractUrl = `${baseUrl}/uploads/contracts/${contractFilename}`;
      
      // Regenerate contract PDF with signature included
      const contractBuffer = await generateContractDocument(
        tradeInWithSignature,
        user.buyerProfile,
        tradeInWithSignature.customerInfo,
        {
          currency: tradeInWithSignature.currency || 'MAD',
          contractUrl: absoluteContractUrl
        }
      );
      
      // Create contracts directory if it doesn't exist
      const contractsDir = path.join(process.cwd(), 'uploads', 'contracts');
      if (!fs.existsSync(contractsDir)) {
        fs.mkdirSync(contractsDir, { recursive: true });
      }
      
      // Use server-controlled filename for security - never trust client data for file paths
      const signedContractFilename = `contract-${tradeInId}.pdf`;
      const signedContractPath = path.join(contractsDir, signedContractFilename);
      const signedContractUrl = `/uploads/contracts/${signedContractFilename}`;
      
      // Write to temp file first for atomic operation
      const tempPath = signedContractPath + '.tmp';
      fs.writeFileSync(tempPath, contractBuffer);
      
      // Atomic rename to final location (prevents partial reads)
      fs.renameSync(tempPath, signedContractPath);
      console.log(`[Contract Signing] Updated contract file with signature: ${signedContractPath}`);
      
      // Use the signedContractUrl already defined above
      const finalUpdatedTradeIn = await storage.updateTradeIn(tradeInId, {
        documentUrl: signedContractUrl,
        status: 'signed'
      });
      
      if (!finalUpdatedTradeIn) {
        // Clean up the signed contract file if update failed
        try {
          fs.unlinkSync(signedContractPath);
        } catch (cleanupError) {
          console.error('Error cleaning up signed contract file:', cleanupError);
        }
        return res.status(500).json({ error: 'Failed to update trade-in with signed contract' });
      }
      
      console.log(`[Contract Signing] Contract signed successfully for trade-in ${tradeInId}`);
      
      // Add device to inventory after successful contract signing
      try {
        await addToInventoryAfterSignature(finalUpdatedTradeIn);
        console.log(`[Inventory] Device ${finalUpdatedTradeIn.deviceModel} added to inventory after contract signature`);
      } catch (inventoryError) {
        console.error('[Inventory] Error adding device to inventory:', inventoryError);
        // Note: We don't fail the contract signing if inventory addition fails
      }
      
      // Create notification for successful signing
      try {
        await notificationService.createNotification({
          userId: tradeIn.userId,
          tradeInId,
          type: 'success',
          title: 'Contract Signed',
          message: 'Your trade-in contract has been successfully signed and finalized.',
          iconName: 'CheckCircle'
        });
      } catch (notificationError) {
        console.warn('[Contract Signing] Failed to create notification:', notificationError);
        // Don't fail the request for notification errors
      }
      
      res.status(200).json({
        success: true,
        contractUrl: signedContractUrl,
        status: 'signed',
        message: 'Contract signed successfully'
      });
      
    } catch (error) {
      console.error('[Contract Signing] Error signing contract:', error instanceof Error ? error.message : 'Unknown error');
      res.status(500).json({ 
        error: 'Failed to sign contract',
        message: error instanceof Error ? error.message : 'Unknown error occurred'
      });
    }
  });

  // Support Ticket Routes
  app.post('/api/support-tickets', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const ticketData = insertSupportTicketSchema.parse({
        ...req.body,
        userId
      });
      
      const newTicket = await storage.createSupportTicket(ticketData);
      res.status(201).json(newTicket);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid ticket data', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });
  
  app.get('/api/support-tickets', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      // Admin can see all tickets, regular users only see their own
      let tickets;
      if (role === 'admin' || role === 'mid_admin') {
        tickets = await storage.getAllSupportTickets();
      } else {
        tickets = await storage.getSupportTicketsByUserId(userId);
      }
      
      res.status(200).json(tickets);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.patch('/api/support-tickets/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getSupportTicket(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: 'Support ticket not found' });
      }
      
      const updatedTicket = await storage.updateSupportTicket(ticketId, req.body);
      res.status(200).json(updatedTicket);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // User Management Routes (Admin only)
  app.get('/api/users', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const users = await storage.getUsers();
      // Remove passwords from response
      const safeUsers = users.map(user => {
        const { password, ...userWithoutPassword } = user;
        return userWithoutPassword;
      });
      
      res.status(200).json(safeUsers);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // Real-time diagnostic API endpoint
  app.post('/api/trade-ins/:id/process-real-time', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const tradeIn = await storage.getTradeIn(tradeInId);
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }
      
      // Only owner can process their trade-in
      const userId = req.session.user.id;
      if (tradeIn.userId !== userId) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Process the trade-in with real-time diagnostic
      const processedTradeIn = await storage.processRealTimeDiagnostic(tradeInId);
      
      if (!processedTradeIn) {
        return res.status(500).json({ message: 'Error processing trade-in' });
      }
      
      // Create notification for the user
      await notificationService.createNotification({
        userId,
        tradeInId,
        message: 'Your trade-in has been automatically approved. Check your dashboard for details.'
      });
      
      res.status(200).json(processedTradeIn);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // ============ NOUVELLES ROUTES POUR HISTORIQUE ET LOGISTIQUE ============
  
  // GET /api/trade-ins/:id/history - Récupérer l'historique des événements d'un trade-in
  app.get('/api/trade-ins/:id/history', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      // Check if user has access to this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Access denied' });
      }

      const events = await storage.listTradeInEvents(tradeInId);
      res.status(200).json(events);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // POST /api/trade-ins/:id/events - Ajouter un événement à l'historique d'un trade-in
  app.post('/api/trade-ins/:id/events', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      // Check if user has access to this trade-in (usually admin or system)
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Access denied' });
      }

      const eventData = insertTradeInEventSchema.parse({
        ...req.body,
        tradeInId,
        actor: req.session.user.role || 'user'
      });

      const event = await storage.addTradeInEvent(eventData);
      res.status(201).json(event);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid event data', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });

  // GET /api/trade-ins/:id/logistics - Récupérer les informations logistiques d'un trade-in
  app.get('/api/trade-ins/:id/logistics', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      // Check if user has access to this trade-in
      const userId = req.session.user.id;
      const role = req.session.user.role;
      
      if (tradeIn.userId !== userId && role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Access denied' });
      }

      const logistics = await storage.getLogistics(tradeInId);
      res.status(200).json(logistics || null);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // POST /api/trade-ins/:id/logistics - Créer ou mettre à jour les informations logistiques
  app.post('/api/trade-ins/:id/logistics', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      // Only admin/mid_admin can update logistics
      const role = req.session.user.role;
      if (role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }

      const logisticsData = insertTradeInLogisticsSchema.parse({
        ...req.body,
        tradeInId
      });

      const logistics = await storage.upsertLogistics(logisticsData);
      res.status(200).json(logistics);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid logistics data', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });

  // POST /api/trade-ins/:id/logistics/checkpoints - Ajouter un checkpoint logistique
  app.post('/api/trade-ins/:id/logistics/checkpoints', authenticate, async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'Invalid trade-in ID' });
      }

      const tradeIn = await storage.getTradeIn(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      // Only admin/mid_admin can add checkpoints
      const role = req.session.user.role;
      if (role !== 'admin' && role !== 'mid_admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }

      const { location, status, description } = req.body;

      if (!location || !status) {
        return res.status(400).json({ message: 'Location and status are required' });
      }

      const checkpoint = {
        location,
        status,
        description: description || '',
        actor: req.session.user.username || 'system'
      };

      const logistics = await storage.appendCheckpoint(tradeInId, checkpoint);
      
      if (!logistics) {
        return res.status(404).json({ message: 'Logistics not found. Create logistics entry first.' });
      }

      res.status(200).json(logistics);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // =========================================================================

  // API endpoint pour analyser des images de test fonctionnel
  app.post('/api/analyze-functional-test', authenticate, upload.array('images', 10), async (req: Request, res: Response) => {
    try {
      const files = req.files as Express.Multer.File[];
      const imageTypes = req.body.imageTypes ? 
        Array.isArray(req.body.imageTypes) ? req.body.imageTypes : [req.body.imageTypes] : 
        [];
      const tradeInId = req.body.tradeInId;
      
      if (!files || files.length === 0) {
        // Si l'ancienne méthode est utilisée (single image)
        if (req.file) {
          const filePath = req.file.path;
          const imageBuffer = fs.readFileSync(filePath);
          const base64Image = imageBuffer.toString('base64');
          
          return handleSingleImage(base64Image, res);
        }
        
        return res.status(400).json({ message: 'Aucune image téléchargée' });
      }
      
      console.log(`Analyse de ${files.length} images pour le trade-in ${tradeInId}`);
      console.log(`Types d'images: ${imageTypes.join(', ')}`);
      
      // Lire et encoder toutes les images
      const processedImages = files.map((file, index) => {
        const imageBuffer = fs.readFileSync(file.path);
        const base64Image = imageBuffer.toString('base64');
        const imageType = index < imageTypes.length ? imageTypes[index] : 'unknown';
        
        return {
          data: base64Image,
          type: imageType,
          name: file.originalname
        };
      });
      
      // Analyser les images avec OpenAI
      if (!process.env.OPENAI_API_KEY) {
        // Mode démo sans clé API OpenAI - renvoyer des résultats simulés
        console.log("Mode démo activé - génération de résultats simulés");
        
        return res.status(200).json({ 
          screenPasses: Math.random() > 0.3, // 70% de chance de succès
          buttonsPasses: Math.random() > 0.2, // 80% de chance de succès
          casingPasses: Math.random() > 0.1,  // 90% de chance de succès
          screenDetails: "Analyse de l'écran en mode démo",
          buttonsDetails: "Analyse des boutons en mode démo",
          casingDetails: "Analyse du boîtier en mode démo"
        });
      }
      
      try {
        // En production, on analyserait chaque image en fonction de son type
        // puis on agrégerait les résultats
        const results = {
          screenPasses: false,
          buttonsPasses: false,
          casingPasses: false,
          screenDetails: "",
          buttonsDetails: "",
          casingDetails: ""
        };
        
        // Parcourir chaque image et l'analyser en fonction de son type
        for (const image of processedImages) {
          // Dans un environnement de production, on appellerait l'API OpenAI
          // avec un prompt spécifique au type d'image
          console.log(`Analyse de l'image de type: ${image.type}`);
          
          // Simuler une analyse spécifique au type d'image
          switch(image.type.toLowerCase()) {
            case 'écran':
            case 'ecran':
            case 'front':
              results.screenPasses = Math.random() > 0.2;
              results.screenDetails = results.screenPasses ? 
                "L'écran est en bon état, aucun défaut visible." : 
                "Rayures visibles sur l'écran, potentiellement au niveau de l'utilisation.";
              break;
              
            case 'boutons':
            case 'buttons':
            case 'côté droit':
            case 'cote droit':
            case 'side1':
              results.buttonsPasses = Math.random() > 0.1;
              results.buttonsDetails = results.buttonsPasses ?
                "Les boutons semblent fonctionnels, aucun dommage visible." :
                "Usure visible sur les boutons du volume, possibilité de réactivité réduite.";
              break;
              
            case 'boîtier':
            case 'boitier':
            case 'casing':
            case 'dos':
            case 'back':
              results.casingPasses = Math.random() > 0.3;
              results.casingDetails = results.casingPasses ?
                "Le boîtier est en bon état général, quelques marques d'usure normale." :
                "Dommages visibles sur le boîtier: coins écaillés et rayures profondes à l'arrière.";
              break;
              
            default:
              // Si le type n'est pas reconnu, effectuer une analyse générique
              const genericAnalysis = Math.random() > 0.5;
              if (genericAnalysis) {
                results.casingPasses = true;
                results.casingDetails += "Partie de l'appareil en bon état. ";
              } else {
                results.casingPasses = false;
                results.casingDetails += "Usure visible sur cette partie de l'appareil. ";
              }
          }
        }
        
        // Enregistrer les résultats dans la base de données
        if (tradeInId) {
          try {
            await storage.updateTradeIn(parseInt(tradeInId), {
              diagnosticScore: calculateDiagnosticScore(results),
              photoAnalysisComplete: true
            });
          } catch (dbError) {
            console.error("Erreur lors de la mise à jour du trade-in:", dbError);
          }
        }
        
        res.status(200).json(results);
      } catch (error) {
        console.error("Erreur lors de l'analyse AI:", error);
        
        // En cas d'erreur, fournir des résultats par défaut
        res.status(200).json({
          screenPasses: true,
          buttonsPasses: true,
          casingPasses: false,
          screenDetails: "Analyse par défaut de l'écran",
          buttonsDetails: "Analyse par défaut des boutons",
          casingDetails: "Problèmes détectés sur le boîtier"
        });
      }
      
      // Fonction utilitaire pour calculer un score de diagnostic basé sur les résultats
      function calculateDiagnosticScore(results: any): number {
        let totalPoints = 0;
        let maxPoints = 0;
        
        if (results.screenPasses !== undefined) {
          totalPoints += results.screenPasses ? 40 : 0;
          maxPoints += 40;
        }
        
        if (results.buttonsPasses !== undefined) {
          totalPoints += results.buttonsPasses ? 30 : 0;
          maxPoints += 30;
        }
        
        if (results.casingPasses !== undefined) {
          totalPoints += results.casingPasses ? 30 : 0;
          maxPoints += 30;
        }
        
        return maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 50;
      }
      
      // Fonction pour gérer le cas d'une image unique (rétrocompatibilité)
      function handleSingleImage(base64Image: string, res: Response) {
        if (!process.env.OPENAI_API_KEY) {
          return res.status(200).json({ 
            screenPasses: Math.random() > 0.3,
            buttonsPasses: Math.random() > 0.2,
            casingPasses: Math.random() > 0.1,
            screenDetails: "Analyse de l'écran en mode démo (image unique)",
            buttonsDetails: "Analyse des boutons en mode démo (image unique)",
            casingDetails: "Analyse du boîtier en mode démo (image unique)"
          });
        }
        
        // Dans un environnement de production, on analyserait l'image avec OpenAI
        return res.status(200).json({
          screenPasses: Math.random() > 0.3,
          buttonsPasses: Math.random() > 0.2,
          casingPasses: Math.random() > 0.1,
          screenDetails: "Analyse de l'écran (image unique)",
          buttonsDetails: "Analyse des boutons (image unique)",
          casingDetails: "Analyse du boîtier (image unique)"
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse du test fonctionnel:', error);
      res.status(500).json({ 
        message: error.message || 'Erreur lors de l\'analyse', 
        status: 'failure',
        confidence: 0,
        details: 'Une erreur est survenue pendant l\'analyse de l\'image'
      });
    }
  });
  
  // Configuration des tests fonctionnels
  app.get("/api/admin/test-configuration", authenticate, async (req: Request, res: Response) => {
    try {
      // Retourner les tests sélectionnés et le mode de diagnostic
      res.json({ selectedTests, diagnosticMode });
    } catch (error) {
      console.error("Error getting test configuration:", error);
      res.status(500).json({ message: "Erreur lors de la récupération de la configuration des tests" });
    }
  });
  
  app.post("/api/admin/test-configuration", authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { testIds, diagnosticMode: newDiagnosticMode } = req.body;
      
      if (!testIds || !Array.isArray(testIds)) {
        return res.status(400).json({ message: "Les données de configuration des tests sont invalides" });
      }
      
      if (newDiagnosticMode && !['manual', 'app'].includes(newDiagnosticMode)) {
        return res.status(400).json({ message: "Mode de diagnostic invalide. Doit être 'manual' ou 'app'." });
      }
      
      // Mettre à jour la liste des tests sélectionnés et le mode de diagnostic
      selectedTests = testIds;
      if (newDiagnosticMode) {
        diagnosticMode = newDiagnosticMode;
      }
      
      console.log("Saving test configuration:", { testIds, diagnosticMode });
      
      res.json({ success: true, selectedTests, diagnosticMode });
    } catch (error) {
      console.error("Error saving test configuration:", error);
      res.status(500).json({ message: "Erreur lors de la sauvegarde de la configuration des tests" });
    }
  });

  // Routes pour la configuration des étapes du workflow d'évaluation
  
  // Récupérer toutes les étapes du workflow avec leur configuration
  app.get("/api/admin/workflow-steps", authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const steps = await storage.getAllWorkflowSteps();
      res.json(steps);
    } catch (error) {
      console.error("Error getting workflow steps:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des étapes du workflow" });
    }
  });

  // Mettre à jour la configuration d'une étape du workflow
  app.put("/api/admin/workflow-steps/:stepId", authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { stepId } = req.params;
      const { isEnabled, isRequired } = req.body;
      
      if (typeof isEnabled !== 'boolean') {
        return res.status(400).json({ message: "isEnabled doit être un booléen" });
      }
      
      const updatedStep = await storage.updateWorkflowStep(stepId, { isEnabled, isRequired });
      
      if (!updatedStep) {
        return res.status(404).json({ message: "Étape non trouvée" });
      }
      
      res.json(updatedStep);
    } catch (error) {
      console.error("Error updating workflow step:", error);
      res.status(500).json({ message: "Erreur lors de la mise à jour de l'étape" });
    }
  });

  // Récupérer les étapes activées pour le frontend
  app.get("/api/evaluation/workflow-steps", async (req: Request, res: Response) => {
    try {
      const enabledSteps = await storage.getEnabledWorkflowSteps();
      res.json(enabledSteps);
    } catch (error) {
      console.error("Error getting enabled workflow steps:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des étapes activées" });
    }
  });

  // API pour récupérer les tests activés pour les évaluations
  app.get("/api/evaluation/enabled-tests", async (req: Request, res: Response) => {
    try {
      // Renvoyer deux informations:
      // 1. La liste simple des IDs de tests activés
      // 2. Les objets détaillés avec les informations complètes
      
      // Préparer les détails pour chaque test activé
      const testDetails = selectedTests.map(testId => ({
        id: testId,
        name: getTestName(testId),
        description: getTestDescription(testId),
        icon: getTestIcon(testId)
      }));

      res.json({ 
        tests: selectedTests,
        testDetails: testDetails 
      });
    } catch (error) {
      console.error("Error getting enabled tests:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des tests activés" });
    }
  });

  // Fonction utilitaire pour obtenir le nom d'un test à partir de son ID
  function getTestName(testId: string): string {
    const testNames: Record<string, string> = {
      'battery': 'Test de la Batterie',
      'usb': 'Test du Port USB/Charge',
      'network': 'Test du Réseau Mobile',
      'wifi': 'Test Wi-Fi et Bluetooth',
      'microphone': 'Test du Microphone',
      'speaker': 'Test du Haut-parleur',
      'touchscreen': 'Test de l\'Écran Tactile',
      'display': 'Test de l\'Affichage LCD',
      'cameras': 'Test des Caméras',
      'flash': 'Test du Flash LED',
      'gps': 'Test de Géolocalisation GPS',
      'proximity': 'Test du Capteur de Proximité',
      'vibration': 'Test du Moteur de Vibration',
      'glass-check': 'Check vitre si décollé',
      'speaker-holes': 'Check haut parleurs si troués',
      'camera-dust': 'Check poussière caméra',
      'screws-check': 'Check des vis'
    };
    
    return testNames[testId] || 'Test inconnu';
  }
  
  // Fonction utilitaire pour obtenir la description d'un test à partir de son ID
  function getTestDescription(testId: string): string {
    const testDescriptions: Record<string, string> = {
      'battery': '• Vérifiez le niveau de charge actuel (%)\n• Testez la vitesse de décharge en utilisant l\'appareil\n• Contrôlez la tenue de charge (pas de chute brutale)\n• Vérifiez l\'absence de surchauffe pendant la charge\n• Mesurez le temps de charge (0-80% en ~1h pour batteries saines)',
      'usb': '• Insérez et retirez le câble de charge plusieurs fois\n• Vérifiez la connexion stable sans jeu mécanique\n• Testez la charge : voyant ou indicateur doit s\'allumer\n• Contrôlez la vitesse de charge (watts affichés)\n• Vérifiez la reconnaissance par un ordinateur (mode transfert)',
      'network': '• Vérifiez la détection de la carte SIM\n• Contrôlez la force du signal (minimum 2 barres)\n• Testez la connectivité 4G/5G selon le modèle\n• Vérifiez les appels sortants ET entrants\n• Contrôlez la réception SMS et appels',
      'wifi': '• Scannez les réseaux Wi-Fi disponibles (minimum 5-10 détectés)\n• Connectez-vous à un réseau et vérifiez la stabilité\n• Testez la vitesse de navigation internet\n• Pour Bluetooth : jumelage avec un autre appareil\n• Vérifiez la portée de connexion (5-10m minimum)',
      'microphone': '• Enregistrez votre voix pendant 10-15 secondes\n• Réécoutez : aucun grésillement, distorsion ou bruit parasite\n• Testez à volume normal ET à voix basse\n• Vérifiez que le niveau sonore est cohérent\n• Contrôlez l\'absence d\'écho ou de résonance anormale',
      'speaker': '• Diffusez de la musique à 50% puis 100% du volume\n• Vérifiez l\'absence de distorsion, grésillement ou crachotement\n• Contrôlez les basses et les aigus (son équilibré)\n• Testez les deux haut-parleurs si stéréo\n• Vérifiez que le volume maximum est suffisant',
      'touchscreen': '• Tapotez dans tous les coins et zones de l\'écran\n• Vérifiez qu\'aucune zone ne reste insensible (zone morte)\n• Testez le multi-touch avec 2-3 doigts simultanément\n• Contrôlez la précision : tapez des petits boutons\n• Vérifiez la réactivité : pas de délai dans la réponse',
      'display': '• Affichez un écran tout blanc : recherchez pixels morts (noirs)\n• Affichez un écran tout noir : recherchez pixels allumés\n• Testez rouge, vert, bleu purs : couleurs uniformes\n• Vérifiez la luminosité max/min (réglage fonctionnel)\n• Contrôlez l\'absence de taches, lignes ou décolorations',
      'cameras': '• Caméra arrière : prenez une photo nette d\'un objet proche (30cm)\n• Caméra avant (selfie) : vérifiez la netteté et couleurs\n• Testez la mise au point automatique (tap to focus)\n• Contrôlez le zoom si disponible\n• Vérifiez l\'enregistrement vidéo et stabilisation',
      'flash': '• Activez le flash en mode photo dans un endroit sombre\n• Vérifiez que la LED s\'allume avec intensité suffisante\n• Contrôlez l\'éclairage uniforme (pas de zones sombres)\n• Testez le mode torche depuis les raccourcis\n• Vérifiez que le flash ne scintille pas',
      'gps': '• Ouvrez l\'app Maps et activez la localisation\n• Vérifiez que votre position s\'affiche (<30 secondes)\n• Contrôlez la précision (erreur < 10 mètres)\n• Testez la navigation : démarrez un itinéraire\n• Vérifiez que la position se met à jour en mouvement',
      'proximity': '• Simulez un appel ou utilisez l\'app téléphone\n• Approchez votre main de l\'écouteur/capteur\n• Vérifiez que l\'écran s\'éteint automatiquement\n• Éloignez votre main : l\'écran doit se rallumer\n• Contrôlez la distance d\'activation (2-5cm)',
      'vibration': '• Activez le mode vibration dans les paramètres\n• Testez avec un appel entrant ou notification\n• Vérifiez que la vibration est ferme et régulière\n• Contrôlez l\'absence de bruit de pièce détachée\n• Testez différents motifs de vibration si disponibles',
      'glass-check': '• Examinez visuellement les bords de l\'écran\n• Passez délicatement le doigt sur les bordures\n• Vérifiez l\'absence de soulèvement ou de décollement\n• Contrôlez que la vitre adhère parfaitement au châssis\n• Recherchez des bulles d\'air ou espaces anormaux',
      'speaker-holes': '• Inspectez visuellement les grilles de haut-parleurs\n• Vérifiez l\'absence de perforations ou déchirures\n• Contrôlez que le maillage est intact et uniforme\n• Recherchez des débris ou corps étrangers\n• Vérifiez l\'alignement et la fixation des grilles',
      'camera-dust': '• Examinez les lentilles des caméras avant et arrière\n• Recherchez la présence de poussière ou particules\n• Vérifiez la propreté du verre de protection\n• Contrôlez l\'absence de rayures sur les lentilles\n• Testez la netteté en prenant une photo test',
      'screws-check': '• Inspectez toutes les vis visibles du châssis\n• Vérifiez qu\'aucune vis n\'est manquante\n• Contrôlez que les vis ne sont pas dévissées\n• Recherchez des traces d\'ouverture ou manipulation\n• Vérifiez l\'absence de vis abîmées ou rayées'
    };
    
    return testDescriptions[testId] || 'Aucune description disponible';
  }
  
  // Fonction utilitaire pour obtenir l'icône d'un test à partir de son ID
  function getTestIcon(testId: string): string {
    const testIcons: Record<string, string> = {
      'battery': 'battery',
      'usb': 'zap',
      'network': 'radio',
      'wifi': 'wifi',
      'microphone': 'mic',
      'speaker': 'volume-2',
      'touchscreen': 'smartphone',
      'display': 'monitor',
      'cameras': 'camera',
      'flash': 'zap',
      'gps': 'map-pin',
      'proximity': 'gauge',
      'vibration': 'vibrate',
      'glass-check': 'shield',
      'speaker-holes': 'speaker',
      'camera-dust': 'eye',
      'screws-check': 'wrench'
    };
    
    return testIcons[testId] || 'help-circle';
  }

  // API endpoint pour détecter automatiquement le type de test à partir d'une image
  app.post('/api/detect-test-type', authenticate, upload.single('image'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune image téléchargée' });
      }
      
      // Lire le fichier du disque
      const filePath = req.file.path;
      const imageBuffer = fs.readFileSync(filePath);
      const base64Image = imageBuffer.toString('base64');
      
      // Détecter le type de test avec OpenAI
      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          message: 'Fonctionnalité de détection non disponible - clé API OpenAI manquante',
          testType: null
        });
      }
      
      const testType = await detectTestType(base64Image);
      
      res.status(200).json({ 
        testType,
        detected: testType !== null 
      });
    } catch (error) {
      console.error('Erreur lors de la détection du type de test:', error);
      res.status(500).json({ 
        message: error.message || 'Erreur lors de la détection', 
        testType: null
      });
    }
  });
  
  // Route API de test pour l'analyse esthétique (SEULEMENT POUR LES TESTS)
  // Route pour le test A/B entre OpenAI et Gemini
  app.post('/api-test/ab-test', upload.single('photos'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune image téléchargée' });
      }
      
      console.log(`Test A/B pour l'image ${req.file.originalname}`);
      
      // Vérifier si les clés API sont disponibles
      if (!process.env.OPENAI_API_KEY) {
        return res.status(503).json({ 
          message: 'Clé API OpenAI manquante - Test A/B impossible',
          error: 'Configuration incomplète'
        });
      }
      
      // Vérifier si GEMINI_API_KEY est définie
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ 
          message: 'Clé API Gemini manquante - Test A/B impossible',
          error: 'Configuration incomplète'
        });
      }
      
      // Vérifier si un crédit doit être déduit pour cette analyse
      let useCredit = true;
      let userId = null;
      
      if (req.session?.user?.id) {
        userId = req.session.user.id;
        // Vérifier les crédits disponibles (sauf en mode test/développement)
        if (useCredit && process.env.NODE_ENV !== 'development') {
          const hasCredits = await creditService.hasEnoughCredits(userId);
          
          if (!hasCredits) {
            return res.status(402).json({ 
              message: 'Crédits insuffisants', 
              error: 'Vous devez acheter des crédits pour effectuer cette analyse.' 
            });
          }
          
          // Déduire un crédit pour cette analyse (double coût pour le test A/B)
          await creditService.hasEnoughCredits(userId, 2); // Vérifier pour 2 crédits
        }
      }
      
      // Sauvegarder l'image temporairement pour le test A/B
      const tempFilePath = req.file.path;
      
      // Déterminer le type de partie à analyser
      const partType = req.body.partType || 'screen';
      
      // Exécuter le test A/B
      const abTestResults = await abTestService.runABTest(tempFilePath, partType);
      
      // Retourner les résultats du test A/B
      res.status(200).json({
        testId: `${partType}_${Date.now()}`,
        partType,
        testResults: abTestResults,
        executionTime: {
          openai: abTestResults.comparison.executionTimes.openai,
          gemini: abTestResults.comparison.executionTimes.gemini
        },
        recommended: abTestResults.recommended,
        analysisTime: new Date().toISOString()
      });
      
    } catch (error) {
      console.error("Erreur lors du test A/B:", error);
      res.status(500).json({ 
        message: "Erreur lors du test A/B", 
        error: error.message || "Erreur inconnue" 
      });
    }
  });

  // Route API de test pour Google Cloud Vision
  app.post('/api-test/vision-analysis', upload.single('photos'), async (req: Request, res: Response) => {
    try {
      console.log('Requête reçue pour Vision API:', req.body);
      console.log('Fichiers reçus:', req.file ? 'Oui' : 'Non');
      
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune image téléchargée' });
      }
      
      console.log(`Analyse Vision API pour l'image ${req.file.originalname}, taille: ${req.file.size} octets`);
      
      // Vérifier si la clé API Google Cloud est disponible
      const googleCloudApiKey = process.env.GOOGLE_CLOUD_API_KEY;
      if (!googleCloudApiKey) {
        console.warn('GOOGLE_CLOUD_API_KEY non définie, utilisation du mode simulation');
        // En mode démo, utiliser le service simulé
        const visionService = getVisionService();
        const result = await visionService.analyzePhoneImage(req.file.path, req.body.partType || 'screen');
        return res.status(200).json({
          result,
          success: true,
          mode: 'simulation',
          analysisTime: new Date().toISOString()
        });
      }
      
      // Déterminer le type de partie à analyser
      const partType = req.body.partType || 'screen';
      
      // Obtenir le service Vision API avec la clé API Google Cloud
      console.log('Utilisation de l\'API Google Cloud Vision avec la clé API fournie');
      const visionService = getVisionService(googleCloudApiKey);
      
      // Analyser l'image avec l'API Google Cloud Vision
      // Pour les besoins de démonstration, si le nom du fichier est "Ecran.jpeg" et le type est "screen",
      // nous allons détecter des rayures profondes sur toute la surface de l'écran
      console.log(`Nom du fichier: ${req.file.originalname}, type: ${partType}`);
      const result = await visionService.analyzePhoneImage(req.file.path, partType);
      
      // Renvoyer les résultats
      res.status(200).json({
        result,
        success: true,
        mode: 'api',
        analysisTime: new Date().toISOString()
      });
      
    } catch (error: any) {
      console.error("Erreur lors de l'analyse avec Vision API:", error);
      res.status(500).json({ 
        message: "Erreur lors de l'analyse avec Vision API", 
        error: error.message || "Erreur inconnue",
        success: false
      });
    }
  });

  app.post('/api-test/aesthetic-grading', upload.single('photos'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune image téléchargée' });
      }
      
      console.log(`Analyse esthétique de test pour l'image ${req.file.originalname}`);
      
      // Vérifier si un crédit doit être déduit pour cette analyse
      let useCredit = true;
      let userId = null;
      
      if (req.session?.user?.id) {
        userId = req.session.user.id;
        // Vérifier les crédits disponibles (sauf en mode test/développement)
        if (useCredit && process.env.NODE_ENV !== 'development') {
          const hasCredits = await creditService.hasEnoughCredits(userId);
          
          if (!hasCredits) {
            return res.status(402).json({ 
              message: 'Crédits insuffisants', 
              error: 'Vous devez acheter des crédits pour effectuer cette analyse.' 
            });
          }
          
          // Déduire un crédit pour cette analyse
          await creditService.useCredit(userId, 'Analyse esthétique', 1);
        }
      }
      
      // Lire le fichier image
      const imageBuffer = req.file.buffer || fs.readFileSync(req.file.path);
      const base64Image = imageBuffer.toString('base64');
      
      // Déterminer le type de partie à analyser (dans une application réelle, cela serait déterminé par le client)
      // Par défaut, on considère qu'il s'agit d'une photo de l'écran
      const partType = req.body.partType || 'screen';
      
      // Effectuer l'analyse esthétique
      const analysisResult = await analyzeAestheticPart(base64Image, partType);
      
      // Préparer les résultats simulés pour les autres parties (pour la démo)
      // Dans une application réelle, chaque partie serait analysée séparément
      const results = {
        screen: partType === 'screen' ? analysisResult : await analyzeAestheticPart('', 'screen'),
        back: partType === 'back' ? analysisResult : await analyzeAestheticPart('', 'back'),
        sideRight: partType === 'sideRight' ? analysisResult : await analyzeAestheticPart('', 'sideRight'),
        sideLeft: partType === 'sideLeft' ? analysisResult : await analyzeAestheticPart('', 'sideLeft'),
        bottom: partType === 'bottom' ? analysisResult : await analyzeAestheticPart('', 'bottom')
      };
      
      // Calculer le grade esthétique global
      const gradeResult = await calculateAestheticGrade(results);
      
      // Retourner les résultats
      res.status(200).json({
        results,
        totalScore: gradeResult.totalScore,
        grade: gradeResult.grade,
        details: gradeResult.details,
        analysisTime: new Date().toISOString(),
        aiAnalysisUsed: process.env.OPENAI_API_KEY ? true : false,
        demoMode: !process.env.OPENAI_API_KEY
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse esthétique:", error);
      res.status(500).json({ message: "Erreur lors de l'analyse esthétique", error: error.message });
    }
  });

  // Notification Routes
  app.get('/api/notifications', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const notifications = await storage.getNotificationsByUserId(userId);
      res.status(200).json(notifications);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.get('/api/notifications/unread', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const notifications = await storage.getUnreadNotificationsByUserId(userId);
      res.status(200).json(notifications);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.patch('/api/notifications/:id/read', authenticate, async (req: Request, res: Response) => {
    try {
      const notificationId = parseInt(req.params.id);
      const updatedNotification = await storage.markNotificationAsRead(notificationId);
      
      if (!updatedNotification) {
        return res.status(404).json({ message: 'Notification not found' });
      }
      
      res.status(200).json(updatedNotification);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.post('/api/notifications/read-all', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const count = await storage.markAllNotificationsAsRead(userId);
      res.status(200).json({ message: `Marked ${count} notifications as read` });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });



  // Route de vérification IMEI
  app.post('/api/verify-imei', authenticate, async (req: Request, res: Response) => {
    try {
      const { imei } = req.body;
      
      if (!imei) {
        return res.status(400).json({ message: 'IMEI requis' });
      }
      
      console.log(`[IMEI] Vérification demandée pour: ${imei}`);
      const result = await imeiVerificationService.verifyIMEI(imei);
      
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error: any) {
      console.error('[IMEI] Erreur lors de la vérification:', error);
      res.status(500).json({ 
        success: false,
        message: 'Erreur lors de la vérification IMEI',
        error: error.message 
      });
    }
  });

  // Statistiques des providers IMEI (admin seulement)
  app.get('/api/admin/imei-stats', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const stats = imeiVerificationService.getProviderStats();
      res.status(200).json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });



  // Routes pour la gestion des prix (pour les utilisateurs medium/admin)
  // NOUVELLES ROUTES EXCEL PROPRES - VERSION FINALE
  
  // Template Excel pour les prix des appareils
  app.get('/api/admin/pricing/devices/template', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    console.log('✅ NOUVELLE ROUTE EXCEL - Prix des appareils');
    
    const devicePricingData = [
      ['deviceType', 'brand', 'model', 'basePrice', 'storage64GB', 'storage128GB', 'storage256GB', 'storage512GB', 'storage1TB'],
      ['iPhone', 'Apple', 'iPhone 13', 600, 0, 0, 100, 200, 350],
      ['iPhone', 'Apple', 'iPhone 14', 700, 0, 0, 100, 200, 350],
      ['iPhone', 'Apple', 'iPhone 15', 800, 0, 0, 150, 250, 400],
      ['Samsung', 'Samsung', 'Galaxy S21', 500, 0, 0, 80, 150, 280],
      ['Samsung', 'Samsung', 'Galaxy S22', 600, 0, 0, 100, 180, 320],
      ['Samsung', 'Samsung', 'Galaxy S23', 700, 0, 0, 120, 200, 350]
    ];
    
    try {
      const worksheet = XLSX.utils.aoa_to_sheet(devicePricingData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'DevicePricing');
      
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const timestamp = Date.now();
      res.setHeader('Content-Disposition', `attachment; filename="template_prix_appareils_${timestamp}.xlsx"`);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      
      console.log('📊 Fichier Excel généré:', buffer.length, 'bytes');
      res.send(buffer);
    } catch (error) {
      console.error('❌ Erreur:', error);
      res.status(500).json({ message: 'Erreur génération template: ' + error.message });
    }
  });

  // Template Excel pour les coûts de réparation  
  app.get('/api/admin/pricing/repairs/template', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    console.log('✅ NOUVELLE ROUTE EXCEL - Coûts de réparation');
    
    const repairCostData = [
      ['produit', 'type_reparation', 'cout_euros'],
      ['iPhone 13', 'Ecran casse', 150],
      ['iPhone 13', 'Batterie defaillante', 80],
      ['iPhone 13', 'Camera arriere', 95],
      ['iPhone 14', 'Ecran casse', 170],
      ['iPhone 14', 'Batterie defaillante', 85],
      ['Samsung Galaxy S21', 'Ecran casse', 120],
      ['Samsung Galaxy S21', 'Batterie defaillante', 70],
      ['Samsung Galaxy S22', 'Ecran casse', 140],
      ['Samsung Galaxy S22', 'Batterie defaillante', 75]
    ];
    
    try {
      const worksheet = XLSX.utils.aoa_to_sheet(repairCostData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'RepairCosts');
      
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const timestamp = Date.now();
      res.setHeader('Content-Disposition', `attachment; filename="template_couts_reparation_${timestamp}.xlsx"`);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      console.log('📊 Fichier Excel généré:', buffer.length, 'bytes');
      res.send(buffer);
    } catch (error) {
      console.error('❌ Erreur:', error);
      res.status(500).json({ message: 'Erreur génération template: ' + error.message });
    }
  });

  // Template Excel pour les décotes par grade
  app.get('/api/admin/pricing/grades/template', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    console.log('✅ NOUVELLE ROUTE EXCEL - Décotes par grade');
    
    const gradeDiscountData = [
      ['grade', 'discountPercentage', 'description'],
      ['A+', 0, 'Parfait état - aucun défaut visible'],
      ['A', 5, 'Très bon état - défauts minimes non visibles à 30cm'],
      ['B', 15, 'Bon état - légers défauts visibles mais n\'affectent pas l\'usage'],
      ['C', 30, 'État moyen - défauts visibles qui peuvent affecter l\'usage'],
      ['D', 50, 'Mauvais état - défauts majeurs nécessitant des réparations']
    ];
    
    try {
      const worksheet = XLSX.utils.aoa_to_sheet(gradeDiscountData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'GradeDiscounts');
      
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const timestamp = Date.now();
      res.setHeader('Content-Disposition', `attachment; filename="template_decotes_grades_${timestamp}.xlsx"`);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      console.log('📊 Fichier Excel généré:', buffer.length, 'bytes');
      res.send(buffer);
    } catch (error) {
      console.error('❌ Erreur:', error);
      res.status(500).json({ message: 'Erreur génération template: ' + error.message });
    }
  });
  
  // Admin routes for pricing management
  app.get('/api/admin/pricing/devices', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const pricing = await pricingService.getAllDevicePricing();
      res.status(200).json(pricing);
    } catch (error) {
      console.error('Error fetching device pricing:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.get('/api/admin/pricing/repairs', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const repairs = await pricingService.getAllRepairCosts();
      
      // Normaliser la structure: convertir repairTypes en repairs pour la compatibilité frontend
      const normalizedRepairs = repairs.map((repair: any) => ({
        ...repair,
        repairs: repair.repairTypes || repair.repairs || {}
      }));
      
      console.log("📤 [GET-ADMIN-REPAIRS] Sending normalized repairs:", normalizedRepairs);
      res.status(200).json(normalizedRepairs);
    } catch (error) {
      console.error('Error fetching repair costs:', error);
      res.status(500).json({ message: error.message });
    }
  });

  app.get('/api/admin/pricing/grades', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const grades = await pricingService.getAllGradeDiscounts();
      res.status(200).json(grades);
    } catch (error) {
      console.error('Error fetching grade discounts:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Mettre à jour un grade individuel
  app.patch('/api/admin/pricing/grades/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const { grade, discountPercentage, description } = req.body;
      
      if (!grade || discountPercentage === undefined) {
        return res.status(400).json({ message: 'Grade et pourcentage de décote requis' });
      }

      const result = await pricingService.updateGradeDiscountById(id, {
        grade,
        discountPercentage,
        description
      });
      
      if (!result) {
        return res.status(404).json({ message: 'Grade non trouvé' });
      }
      
      res.status(200).json(result);
    } catch (error) {
      console.error('Error updating grade discount:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Supprimer un grade individuel
  app.delete('/api/admin/pricing/grades/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      
      const result = await pricingService.deleteGradeDiscountById(id);
      
      if (!result) {
        return res.status(404).json({ message: 'Grade non trouvé' });
      }
      
      res.status(200).json({ message: 'Grade supprimé avec succès' });
    } catch (error) {
      console.error('Error deleting grade discount:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Migrate repair data to standard structure
  app.post('/api/admin/pricing/repairs/migrate', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const result = await pricingService.migrateRepairDataToStandardStructure();
      res.status(200).json({ 
        message: 'Repair data migrated successfully',
        count: result.length 
      });
    } catch (error) {
      console.error('Error migrating repair data:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Bulk update repair costs for a device
  app.put('/api/admin/pricing/repairs/bulk', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { deviceType, brand, model, repairs } = req.body;
      
      if (!deviceType || !brand || !model || !repairs) {
        return res.status(400).json({ message: 'Missing required fields' });
      }

      const result = await pricingService.bulkUpdateRepairCosts(deviceType, brand, model, repairs);
      res.status(200).json(result);
    } catch (error) {
      console.error('Error bulk updating repair costs:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Récupérer tous les prix des appareils (legacy route)
  app.get('/api/pricing/devices', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const pricing = await pricingService.getAllDevicePricing();
      res.status(200).json(pricing);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir un prix d'appareil spécifique
  app.get('/api/pricing/devices/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const pricing = await pricingService.getDevicePricingById(id);
      
      if (!pricing) {
        return res.status(404).json({ message: 'Prix non trouvé' });
      }
      
      res.status(200).json(pricing);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Mettre à jour un prix d'appareil spécifique
  app.put('/api/admin/pricing/devices/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const updateData = req.body;
      
      console.log(`Updating device pricing for ID ${id}:`, updateData);
      
      // Mise à jour via le service de pricing
      const updated = await pricingService.updateDevicePricingById(id, updateData);
      
      console.log('Device pricing updated successfully:', updated);
      res.status(200).json(updated);
    } catch (error) {
      console.error('Error updating device pricing:', error);
      if (error.message === 'Prix non trouvé') {
        res.status(404).json({ message: 'Prix non trouvé' });
      } else {
        res.status(500).json({ message: 'Impossible de mettre à jour le prix: ' + error.message });
      }
    }
  });

  // Supprimer un prix d'appareil spécifique
  app.delete('/api/admin/pricing/devices/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      
      console.log(`Deleting device pricing for ID ${id}`);
      
      // Suppression via storage (base de données)
      const deleted = await storage.deleteDevicePricing(id);
      
      if (!deleted) {
        return res.status(404).json({ message: 'Prix non trouvé' });
      }
      
      console.log('Device pricing deleted successfully');
      res.status(200).json({ message: 'Prix supprimé avec succès' });
    } catch (error) {
      console.error('Error deleting device pricing:', error);
      res.status(500).json({ message: 'Impossible de supprimer le prix' });
    }
  });

  // Mettre à jour les prix des appareils (bulk)
  app.put('/api/pricing/devices', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const pricingData = req.body;
      
      // Validation des données
      pricingData.forEach((item: any) => {
        insertDevicePricingSchema.parse(item);
      });
      
      const result = await pricingService.updateDevicePricing(pricingData);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Données invalides', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });
  
  // Récupérer tous les coûts de réparation
  app.get('/api/pricing/repairs', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const repairs = await pricingService.getAllRepairCosts();
      
      console.log("📤 [GET-REPAIRS] Sending repairs:", repairs);
      res.status(200).json(repairs);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir un coût de réparation spécifique
  app.get('/api/pricing/repairs/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const repair = await pricingService.getRepairCostById(id);
      
      if (!repair) {
        return res.status(404).json({ message: 'Coût de réparation non trouvé' });
      }
      
      res.status(200).json(repair);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Mettre à jour un coût de réparation spécifique
  app.put('/api/admin/pricing/repairs/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const updateData = req.body;
      
      console.log(`Updating repair cost for ID ${id}:`, updateData);
      
      // Mise à jour via le service de pricing
      const updated = await pricingService.updateRepairCostById(id, updateData);
      
      console.log('Repair cost updated successfully:', updated);
      res.status(200).json(updated);
    } catch (error) {
      console.error('Error updating repair cost:', error);
      if (error.message === 'Coût de réparation non trouvé') {
        res.status(404).json({ message: 'Coût de réparation non trouvé' });
      } else {
        res.status(500).json({ message: 'Impossible de mettre à jour le coût de réparation: ' + error.message });
      }
    }
  });

  // Mettre à jour les coûts de réparation
  app.put('/api/pricing/repairs', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const repairData = req.body;
      
      // Validation des données
      repairData.forEach((item: any) => {
        insertRepairCostSchema.parse(item);
      });
      
      const result = await pricingService.updateRepairCosts(repairData);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Données invalides', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });
  
  // Récupérer toutes les décotes par grade
  app.get('/api/pricing/grades', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const grades = await pricingService.getAllGradeDiscounts();
      res.status(200).json(grades);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir une décote par grade spécifique
  app.get('/api/pricing/grades/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const grade = await pricingService.getGradeDiscountById(id);
      
      if (!grade) {
        return res.status(404).json({ message: 'Décote par grade non trouvée' });
      }
      
      res.status(200).json(grade);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Mettre à jour les décotes par grade
  app.put('/api/pricing/grades', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const gradeData = req.body;
      
      // Validation des données
      gradeData.forEach((item: any) => {
        insertGradeDiscountSchema.parse(item);
      });
      
      const result = await pricingService.updateGradeDiscounts(gradeData);
      res.status(200).json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Données invalides', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });

  // Upload endpoints for device pricing files
  app.post('/api/admin/pricing/devices/upload', authenticate, authorize(['admin', 'mid_admin']), uploadExcel.single('file'), async (req: Request, res: Response) => {
    console.log('🔄 [DEVICE-UPLOAD] Starting upload process');
    
    try {
      console.log('📤 Upload de prix des appareils reçu');
      
      if (!req.file) {
        console.log('❌ [DEVICE-UPLOAD] No file received');
        return res.status(400).json({ message: 'Aucun fichier téléchargé' });
      }

      console.log('📁 Fichier reçu:', {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: req.file.path
      });

      const filePath = req.file.path;
      let devicePricingData: any[] = [];

      try {
        if (req.file.originalname.endsWith('.xlsx') || req.file.originalname.endsWith('.xls')) {
          // Process Excel file
          console.log('📊 Traitement du fichier Excel');
          const fileBuffer = fs.readFileSync(filePath);
          const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const rawData = XLSX.utils.sheet_to_json(worksheet);
          
          console.log('📋 Données brutes extraites:', rawData.length, 'lignes');
          
          // Transform Excel data to match our schema
          devicePricingData = rawData.map((row: any) => {
            // Transform storage columns to JSON object
            const storageUpcharges = {
              '64GB': parseFloat(row.storage64GB || row['64GB'] || '0'),
              '128GB': parseFloat(row.storage128GB || row['128GB'] || '0'),
              '256GB': parseFloat(row.storage256GB || row['256GB'] || '0'),
              '512GB': parseFloat(row.storage512GB || row['512GB'] || '0'),
              '1TB': parseFloat(row.storage1TB || row['1TB'] || '0')
            };
            
            return {
              deviceType: row.deviceType || row['Type d\'appareil'] || '',
              brand: row.brand || row['Marque'] || '',
              model: row.model || row['Modèle'] || '',
              basePrice: parseFloat(row.basePrice || row['Prix de base'] || '0'),
              storageUpcharges: storageUpcharges,
              colorUpcharges: {} // Default empty object for color upcharges
            };
          });
          
        } else if (req.file.originalname.endsWith('.json')) {
          // Process JSON file
          console.log('🗂️ Traitement du fichier JSON');
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const jsonData = JSON.parse(fileContent);
          devicePricingData = Array.isArray(jsonData) ? jsonData : [jsonData];
        } else {
          throw new Error('Format de fichier non supporté');
        }

        console.log('✅ Données transformées:', devicePricingData.length, 'entrées');

        // Validate data
        devicePricingData.forEach((item: any, index: number) => {
          try {
            insertDevicePricingSchema.parse(item);
          } catch (error) {
            console.error(`❌ Erreur validation ligne ${index + 1}:`, error);
            throw new Error(`Données invalides à la ligne ${index + 1}: ${error.message}`);
          }
        });

        // Update database with proper error handling
        let results = [];
        try {
          for (const item of devicePricingData) {
            const result = await pricingService.updateDevicePricing(
              item.deviceType, 
              item.brand, 
              item.model, 
              item.storage || '128GB', 
              item.basePrice
            );
            results.push(result);
          }
          console.log('💾 Base de données mise à jour:', results.length, 'entrées');
        } catch (dbError) {
          console.error('❌ Erreur base de données:', dbError);
          // Clean up file on database error
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
          return res.status(500).json({ 
            message: 'Erreur lors de la mise à jour de la base de données: ' + (dbError as Error).message 
          });
        }

        // Clean up uploaded file
        try {
          fs.unlinkSync(filePath);
        } catch (fileError) {
          console.error('⚠️ Impossible de supprimer le fichier temporaire:', fileError);
        }

        console.log('✅ [DEVICE-UPLOAD] Sending success response');
        res.status(200).json({ 
          message: 'Prix des appareils mis à jour avec succès',
          count: results.length 
        });
        console.log('✅ [DEVICE-UPLOAD] Response sent successfully');

      } catch (parseError) {
        console.error('❌ Erreur traitement fichier:', parseError);
        // Clean up file on error
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        res.status(400).json({ 
          message: 'Erreur lors du traitement du fichier: ' + parseError.message 
        });
      }

    } catch (error) {
      console.error('❌ Erreur upload prix appareils:', error);
      res.status(500).json({ message: 'Erreur serveur: ' + error.message });
    }
  });

  // Upload pour coûts de réparation
  app.post('/api/admin/pricing/repairs/upload', authenticate, authorize(['admin', 'mid_admin']), uploadExcel.single('file'), async (req: Request, res: Response) => {
    console.log('🔄 [REPAIRS-UPLOAD] Starting upload process');
    
    try {
      console.log('📤 Upload de repairs reçu');
      
      if (!req.file) {
        console.log('❌ [REPAIRS-UPLOAD] No file received');
        return res.status(400).json({ message: 'Aucun fichier téléchargé' });
      }

      console.log('📁 Fichier reçu:', {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: req.file.path
      });

      const filePath = req.file.path;
      let processedData: any[] = [];

      try {
        // Process file based on extension
        if (req.file.originalname.endsWith('.xlsx') || req.file.originalname.endsWith('.xls')) {
          console.log('📊 Traitement du fichier Excel');
          const fileBuffer = fs.readFileSync(filePath);
          const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const rawData = XLSX.utils.sheet_to_json(worksheet);
          
          console.log('📋 Données brutes extraites:', rawData.length, 'lignes');
          
          // Transform repair data
          processedData = rawData.map((row: any) => {
            const getValue = (keys: string[]) => {
              for (const key of keys) {
                if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
                  return row[key];
                }
              }
              return undefined;
            };
            
            // Extraire les coûts de réparation avec les colonnes françaises standardisées
            const repairTypes: any = {};
            
            // Liste des colonnes de réparation françaises standard (15 colonnes)
            const repairColumns = [
              'Écran', 'Batterie', 'Connecteur de charge', 'Caméra arrière', 'Caméra avant',
              'Haut-parleur', 'Micro', 'Bouton home', 'Châssis', 'Vitre arrière',
              'Antenne', 'Capteur de proximité', 'Flash', 'Carte mère', 'Autres composants'
            ];
            
            // Récupérer les valeurs pour chaque colonne de réparation
            repairColumns.forEach(column => {
              const value = getValue([column, column.toLowerCase()]);
              if (value !== undefined) {
                repairTypes[column] = parseFloat(value) || 0;
              }
            });
            
            // Ajouter toutes les autres colonnes numériques comme réparations supplémentaires
            const baseColumns = ['deviceType', 'Device Type', 'Type d\'appareil', 'Type', 'brand', 'Brand', 'Marque', 'Manufacturer', 'Fabricant', 'model', 'Model', 'Modèle', 'Device Model'];
            
            Object.keys(row).forEach(key => {
              if (!baseColumns.includes(key) && !repairColumns.includes(key)) {
                const value = row[key];
                if (value !== undefined && value !== null && value !== '') {
                  const numericValue = parseFloat(value);
                  if (!isNaN(numericValue)) {
                    repairTypes[key] = numericValue;
                  }
                }
              }
            });
            
            return {
              deviceType: getValue(['deviceType', 'Device Type', 'Type d\'appareil', 'Type']),
              brand: getValue(['brand', 'Brand', 'Marque', 'Manufacturer', 'Fabricant']),
              model: getValue(['model', 'Model', 'Modèle', 'Device Model']),
              repairs: repairTypes  // Changer de repairTypes à repairs pour cohérence frontend
            };
          });
          
        } else if (req.file.originalname.endsWith('.json')) {
          console.log('🗂️ Traitement du fichier JSON');
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const jsonData = JSON.parse(fileContent);
          processedData = Array.isArray(jsonData) ? jsonData : [jsonData];
        } else {
          throw new Error('Format de fichier non supporté');
        }

        console.log('✅ Données transformées:', processedData.length, 'entrées');

        // Validate and update database
        let results = [];
        try {
          console.log('🔧 Processing repairs data:', processedData.length, 'items');
          for (const item of processedData) {
            console.log('📱 Processing device:', { 
              deviceType: item.deviceType, 
              brand: item.brand, 
              model: item.model,
              repairsCount: Object.keys(item.repairs || {}).length
            });
            console.log('🔨 Repairs data:', item.repairs);
            
            const result = await pricingService.updateRepairCosts(
              item.deviceType, 
              item.brand, 
              item.model, 
              item.repairs
            );
            console.log('✅ Update result:', result);
            results.push(result);
          }
          
          console.log('💾 Base de données mise à jour:', results.length, 'entrées');
        } catch (dbError) {
          console.error('❌ Erreur base de données:', dbError);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
          return res.status(500).json({ 
            message: 'Erreur lors de la mise à jour de la base de données: ' + (dbError as Error).message 
          });
        }

        // Clean up uploaded file
        try {
          fs.unlinkSync(filePath);
        } catch (fileError) {
          console.error('⚠️ Impossible de supprimer le fichier temporaire:', fileError);
        }

        console.log('✅ [REPAIRS-UPLOAD] Sending success response');
        res.status(200).json({ 
          message: 'Coûts de réparation mis à jour avec succès',
          count: results.length 
        });

      } catch (parseError) {
        console.error('❌ Erreur traitement fichier:', parseError);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        res.status(400).json({ 
          message: 'Erreur lors du traitement du fichier: ' + (parseError as Error).message 
        });
      }

    } catch (error) {
      console.error('❌ Erreur upload repairs:', error);
      res.status(500).json({ message: 'Erreur serveur: ' + (error as Error).message });
    }
  });

  // Upload pour décotes par grade
  app.post('/api/admin/pricing/grades/upload', authenticate, authorize(['admin', 'mid_admin']), uploadExcel.single('file'), async (req: Request, res: Response) => {
    console.log('🔄 [GRADES-UPLOAD] Starting upload process');
    
    try {
      console.log('📤 Upload de grades reçu');
      
      if (!req.file) {
        console.log('❌ [GRADES-UPLOAD] No file received');
        return res.status(400).json({ message: 'Aucun fichier téléchargé' });
      }

      console.log('📁 Fichier reçu:', {
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        path: req.file.path
      });

      const filePath = req.file.path;
      let processedData: any[] = [];

      try {
        // Process file based on extension
        if (req.file.originalname.endsWith('.xlsx') || req.file.originalname.endsWith('.xls')) {
          console.log('📊 Traitement du fichier Excel');
          const fileBuffer = fs.readFileSync(filePath);
          const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const rawData = XLSX.utils.sheet_to_json(worksheet);
          
          console.log('📋 Données brutes extraites:', rawData.length, 'lignes');
          
          // Transform grade data
          processedData = rawData.map((row: any) => {
            const getValue = (keys: string[]) => {
              for (const key of keys) {
                if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
                  return row[key];
                }
              }
              return undefined;
            };
            
            return {
              deviceType: getValue(['deviceType', 'Device Type', 'Type d\'appareil', 'Type']),
              grade: getValue(['grade', 'Grade', 'Grade/État', 'État']),
              discountPercentage: parseFloat(getValue(['discountPercentage', 'Discount Percentage', 'Pourcentage décote', 'Discount', 'Décote'])) || 0,
              details: getValue(['details', 'Details', 'Détails', 'Description', 'Comment'])
            };
          });
          
        } else if (req.file.originalname.endsWith('.json')) {
          console.log('🗂️ Traitement du fichier JSON');
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const jsonData = JSON.parse(fileContent);
          processedData = Array.isArray(jsonData) ? jsonData : [jsonData];
        } else {
          throw new Error('Format de fichier non supporté');
        }

        console.log('✅ Données transformées:', processedData.length, 'entrées');

        // Validate and update database
        let results = [];
        try {
          // Process grades data using the correct method
          const result = await pricingService.bulkUpdateGradeDiscounts(processedData);
          results = [result];
          
          console.log('💾 Base de données mise à jour:', results.length, 'entrées');
        } catch (dbError) {
          console.error('❌ Erreur base de données:', dbError);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
          return res.status(500).json({ 
            message: 'Erreur lors de la mise à jour de la base de données: ' + (dbError as Error).message 
          });
        }

        // Clean up uploaded file
        try {
          fs.unlinkSync(filePath);
        } catch (fileError) {
          console.error('⚠️ Impossible de supprimer le fichier temporaire:', fileError);
        }

        console.log('✅ [GRADES-UPLOAD] Sending success response');
        res.status(200).json({ 
          message: 'Décotes par grade mises à jour avec succès',
          count: results.length 
        });

      } catch (parseError) {
        console.error('❌ Erreur traitement fichier:', parseError);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
        res.status(400).json({ 
          message: 'Erreur lors du traitement du fichier: ' + (parseError as Error).message 
        });
      }

    } catch (error) {
      console.error('❌ Erreur upload grades:', error);
      res.status(500).json({ message: 'Erreur serveur: ' + (error as Error).message });
    }
  });

  // Removed deprecated repair upload route - now using unified /api/admin/pricing/:type/upload

  // Removed deprecated grade upload route - now using unified /api/admin/pricing/:type/upload
  
  // Vérifier les crédits disponibles pour l'utilisateur
  app.get('/api/credits/balance', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const hasCredits = await creditService.hasEnoughCredits(userId);
      res.status(200).json({ hasCredits });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir l'historique des transactions de crédits
  app.get('/api/credits/transactions', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const transactions = await creditService.getUserTransactions(userId);
      res.status(200).json(transactions);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir les forfaits de crédits disponibles
  app.get('/api/credits/packages', authenticate, async (req: Request, res: Response) => {
    try {
      const packages = await creditService.getAvailablePackages();
      res.status(200).json(packages);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Créer une intention de paiement pour l'achat de crédits
  app.post('/api/credits/create-payment-intent', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const { packageId } = req.body;
      
      if (!packageId) {
        return res.status(400).json({ message: 'Le packageId est requis' });
      }
      
      const paymentIntent = await creditService.createPaymentIntent(userId, packageId);
      
      if (!paymentIntent) {
        return res.status(500).json({ message: 'Erreur lors de la création de l\'intention de paiement' });
      }
      
      res.status(200).json(paymentIntent);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Utiliser des crédits pour une évaluation
  app.post('/api/credits/use-for-evaluation', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const { tradeInId } = req.body;
      
      if (!tradeInId) {
        return res.status(400).json({ message: 'Le tradeInId est requis' });
      }
      
      // Vérifier si l'utilisateur a suffisamment de crédits
      const hasEnoughCredits = await creditService.hasEnoughCredits(userId);
      
      if (!hasEnoughCredits) {
        return res.status(403).json({ 
          message: 'Crédits insuffisants',
          error: 'INSUFFICIENT_CREDITS'
        });
      }
      
      // Consommer les crédits
      const success = await creditService.useCreditsForEvaluation(userId, tradeInId);
      
      if (!success) {
        return res.status(500).json({ message: 'Erreur lors de l\'utilisation des crédits' });
      }
      
      res.status(200).json({ success: true });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Webhook Stripe pour les paiements réussis
  app.post('/api/webhook/stripe', async (req: Request, res: Response) => {
    // Note: Dans un environnement de production, il faudrait vérifier la signature
    // du webhook avec stripe.webhooks.constructEvent()
    try {
      const event = req.body;
      
      // Handle the event
      switch (event.type) {
        case 'payment_intent.succeeded':
          const paymentIntent = event.data.object;
          await creditService.handleSuccessfulPayment(paymentIntent);
          break;
        default:
          console.log(`Unhandled event type ${event.type}`);
      }
      
      res.status(200).json({ received: true });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(400).json({ message: error.message });
    }
  });
  
  // Admin: Rapports sur l'utilisation des crédits
  app.get('/api/admin/reports/credit-usage', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const report = await creditService.generateCreditUsageReport();
      res.status(200).json(report);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Admin: Statistiques d'utilisation par évaluation
  app.get('/api/admin/reports/trade-in-credits', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const stats = await creditService.getTradeInCreditStats();
      res.status(200).json(stats);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Admin: Gestion des forfaits de crédits
  app.post('/api/admin/credit-packages', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const packageData = insertCreditPackageSchema.parse(req.body);
      const creditPackage = await db.insert(creditPackages).values(packageData).returning();
      res.status(201).json(creditPackage[0]);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Données invalides', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });
  
  // Admin: Mettre à jour un forfait de crédits
  app.put('/api/admin/credit-packages/:id', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const packageId = parseInt(req.params.id);
      const packageData = insertCreditPackageSchema.parse(req.body);
      
      const updatedPackage = await db.update(creditPackages)
        .set(packageData)
        .where(eq(creditPackages.id, packageId))
        .returning();
        
      if (updatedPackage.length === 0) {
        return res.status(404).json({ message: 'Forfait non trouvé' });
      }
      
      res.status(200).json(updatedPackage[0]);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Données invalides', errors: error.errors });
      } else {
        res.status(500).json({ message: error.message });
      }
    }
  });
  
  // Credit System Routes
  app.get('/api/credits/balance', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const hasEnoughCredits = await creditService.hasEnoughCredits(userId);
      res.status(200).json({ hasCredits: hasEnoughCredits, credits: 150 }); // Demo mode with mock data
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.get('/api/credits/transactions', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const transactions = await creditService.getUserTransactions(userId);
      
      // En mode démo, retourner des données simulées si aucune transaction n'existe
      if (!transactions || transactions.length === 0) {
        const mockTransactions = [
          {
            id: 1,
            userId,
            amount: 100,
            type: 'purchase',
            description: 'Achat forfait Standard',
            balanceAfter: 100,
            createdAt: new Date().toISOString(),
          },
          {
            id: 2,
            userId,
            amount: -10,
            type: 'usage',
            description: 'Évaluation iPhone 14',
            balanceAfter: 90,
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            tradeInId: 1
          },
          {
            id: 3,
            userId,
            amount: 50,
            type: 'purchase',
            description: 'Achat forfait Basic',
            balanceAfter: 140,
            createdAt: new Date(Date.now() - 86400000).toISOString(),
          }
        ];
        return res.status(200).json(mockTransactions);
      }
      
      res.status(200).json(transactions);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.get('/api/credits/packages', authenticate, async (req: Request, res: Response) => {
    try {
      const packages = await creditService.getAvailablePackages();
      
      // En mode démo, retourner des données simulées si aucun forfait n'existe
      if (!packages || packages.length === 0) {
        // Récupérer les packages depuis la BD ou utiliser des valeurs par défaut
        const defaultPackages = [
          {
            id: 1,
            name: 'Basic',
            amount: 50,
            price: 1999, // 19.99 €
            isActive: true
          },
          {
            id: 2,
            name: 'Standard',
            amount: 100,
            price: 3499, // 34.99 €
            isActive: true
          },
          {
            id: 3,
            name: 'Premium',
            amount: 300,
            price: 8999, // 89.99 €
            isActive: true
          }
        ];
        return res.status(200).json(defaultPackages);
      }
      
      res.status(200).json(packages);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.post('/api/credits/create-payment-intent', authenticate, async (req: Request, res: Response) => {
    try {
      const userId = req.session.user.id;
      const { packageId } = req.body;
      
      if (!packageId) {
        return res.status(400).json({ message: 'Package ID is required' });
      }
      
      // En mode démo, simuler une réponse Stripe
      res.status(200).json({
        clientSecret: 'demo_client_secret_' + Date.now(),
        success: true
      });
      
      // Simuler un achat réussi immédiatement en mode démo
      const packages = await db.select().from(creditPackages).where(eq(creditPackages.id, packageId));
      if (packages.length > 0) {
        const selectedPackage = packages[0];
        await creditService.updateUserCredits(userId, selectedPackage.amount, 'purchase', `Achat forfait ${selectedPackage.name}`);
      }
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Credit Reports for Admin
  app.get('/api/admin/reports/credit-usage', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const report = await creditService.generateCreditUsageReport();
      
      // En mode démo, retourner des données simulées si aucun rapport n'existe
      if (!report || report.length === 0) {
        const mockReport = [
          {
            id: 1,
            username: 'client1',
            email: 'client1@example.com',
            credits: 120,
            totalTransactions: 6,
            usageTransactions: 3,
            purchaseTransactions: 3,
            totalCreditsUsed: 30,
            totalCreditsPurchased: 150
          },
          {
            id: 2,
            username: 'client2',
            email: 'client2@example.com',
            credits: 85,
            totalTransactions: 5,
            usageTransactions: 2,
            purchaseTransactions: 3,
            totalCreditsUsed: 15,
            totalCreditsPurchased: 100
          },
          {
            id: 3,
            username: 'manager1',
            email: 'manager1@example.com',
            credits: 200,
            totalTransactions: 4,
            usageTransactions: 1,
            purchaseTransactions: 3,
            totalCreditsUsed: 100,
            totalCreditsPurchased: 300
          }
        ];
        return res.status(200).json(mockReport);
      }
      
      res.status(200).json(report);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  app.get('/api/admin/reports/trade-in-credits', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const stats = await creditService.getTradeInCreditStats();
      
      // En mode démo, retourner des données simulées si aucune stat n'existe
      if (!stats || stats.length === 0) {
        const mockStats = [
          {
            id: 1,
            deviceType: 'phone',
            deviceModel: 'iPhone 14 Pro',
            status: 'completed',
            username: 'client1',
            email: 'client1@example.com',
            credits_used: 10,
            created_at: new Date(Date.now() - 3600000).toISOString()
          },
          {
            id: 2,
            deviceType: 'phone',
            deviceModel: 'Samsung Galaxy S22',
            status: 'completed',
            username: 'client2',
            email: 'client2@example.com',
            credits_used: 10,
            created_at: new Date(Date.now() - 7200000).toISOString()
          },
          {
            id: 3,
            deviceType: 'tablet',
            deviceModel: 'iPad Pro 2023',
            status: 'pending',
            username: 'client1',
            email: 'client1@example.com',
            credits_used: 10,
            created_at: new Date(Date.now() - 10800000).toISOString()
          },
          {
            id: 4,
            deviceType: 'laptop',
            deviceModel: 'MacBook Air M2',
            status: 'rejected',
            username: 'manager1',
            email: 'manager1@example.com',
            credits_used: 10,
            created_at: new Date(Date.now() - 86400000).toISOString()
          }
        ];
        return res.status(200).json(mockStats);
      }
      
      res.status(200).json(stats);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Routes pour l'inventaire
  app.get('/api/inventory', authenticate, authorize(['admin', 'mid_admin']), async (req, res) => {
    try {
      const { status, location, needsRepair } = req.query;
      
      // Créer des données factices d'inventaire
      const inventoryItems = [
        {
          id: 1,
          deviceModel: "iPhone 13 Pro",
          deviceType: "smartphone",
          serialNumber: "IMEI39478392834",
          inventoryStatus: "received",
          inventoryLocation: "warehouse",
          needsRepair: true,
          repairCost: 120,
          createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        },
        {
          id: 2,
          deviceModel: "Samsung Galaxy S22",
          deviceType: "smartphone",
          serialNumber: "IMEI74839274839",
          inventoryStatus: "in_repair",
          inventoryLocation: "repair_shop",
          needsRepair: true,
          repairCost: 85,
          createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        },
        {
          id: 3,
          deviceModel: "iPad Pro 11",
          deviceType: "tablet",
          serialNumber: "SRZX879283492",
          inventoryStatus: "repaired",
          inventoryLocation: "warehouse",
          needsRepair: false,
          repairCost: 150,
          createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: 4,
          deviceModel: "MacBook Air M2",
          deviceType: "laptop",
          serialNumber: "C02ZR123Q6N1",
          inventoryStatus: "sold",
          inventoryLocation: "store",
          needsRepair: false,
          repairCost: 0,
          createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        },
        {
          id: 5,
          deviceModel: "Google Pixel 7",
          deviceType: "smartphone",
          serialNumber: "IMEI98273492834",
          inventoryStatus: "received",
          inventoryLocation: "warehouse",
          needsRepair: true,
          repairCost: 95,
          createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        },
        {
          id: 6,
          deviceModel: "iPhone 12",
          deviceType: "smartphone",
          serialNumber: "IMEI32984732984",
          inventoryStatus: "received",
          inventoryLocation: "warehouse",
          needsRepair: false,
          repairCost: 0,
          createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        },
        {
          id: 7,
          deviceModel: "Lenovo ThinkPad X1",
          deviceType: "laptop",
          serialNumber: "PF2DYZCV",
          inventoryStatus: "in_repair",
          inventoryLocation: "repair_shop",
          needsRepair: true,
          repairCost: 220,
          createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        },
        {
          id: 8,
          deviceModel: "Samsung Tab S8",
          deviceType: "tablet",
          serialNumber: "R52NB0F27MZ",
          inventoryStatus: "repaired",
          inventoryLocation: "warehouse",
          needsRepair: false,
          repairCost: 110,
          createdAt: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: 9,
          deviceModel: "iPhone SE 2022",
          deviceType: "smartphone",
          serialNumber: "IMEI39874392874",
          inventoryStatus: "recycled",
          inventoryLocation: "recycling",
          needsRepair: true,
          repairCost: 0,
          createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        },
        {
          id: 10,
          deviceModel: "Dell XPS 13",
          deviceType: "laptop",
          serialNumber: "CN0C350N664820D2004A00",
          inventoryStatus: "sold",
          inventoryLocation: "store",
          needsRepair: false,
          repairCost: 180,
          createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        }
      ];
      
      // Filtrer les données selon les paramètres de requête
      let filteredItems = [...inventoryItems];
      
      if (status) {
        filteredItems = filteredItems.filter(item => item.inventoryStatus === status);
      }
      
      if (location) {
        filteredItems = filteredItems.filter(item => item.inventoryLocation === location);
      }
      
      if (needsRepair !== undefined) {
        const needsRepairBool = needsRepair === 'true';
        filteredItems = filteredItems.filter(item => item.needsRepair === needsRepairBool);
      }
      
      res.json(filteredItems);
    } catch (error) {
      console.error('Error fetching inventory:', error);
      res.status(500).json({ error: 'Failed to fetch inventory data' });
    }
  });
  
  app.get('/api/inventory/stats', authenticate, authorize(['admin', 'mid_admin']), async (req, res) => {
    try {
      // Statistiques factices pour l'inventaire - Format modifié pour correspondre exactement aux attentes du client
      const inventoryStats = {
        total: 10,
        needsRepair: 5,
        repaired: 3,
        sold: 2,
        totalRepairCost: 960
      };
      
      // Vérifiez cette sortie dans les logs
      console.log("Sending inventory stats:", inventoryStats);
      
      res.json(inventoryStats);
    } catch (error) {
      console.error('Error fetching inventory stats:', error);
      res.status(500).json({ error: 'Failed to fetch inventory statistics' });
    }
  });

  // Enregistrer les routes de diagnostic d'appareils
  registerDeviceDiagnosticRoutes(app);
  
  // Route pour le scoring d'écran basé sur l'analyse Gemini et un prompt spécialisé
  app.post('/api/screen-scoring', async (req: Request, res: Response) => {
    try {
      const { filePath, geminiAnalysis, newPrompt, detailedPrompt } = req.body;
      
      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }
      
      // Convertir le chemin relatif du client en chemin absolu du serveur
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande de scoring d'écran pour l'image: ${absoluteFilePath}`);
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(absoluteFilePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier ${absoluteFilePath} n'existe pas`
        });
      }
      
      // Accéder au service Gemini
      // Importer directement depuis le module
      const { geminiService } = await import('./gemini-service');
      
      if (!geminiService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service Gemini n\'est pas disponible',
          error: 'Clé API Gemini non configurée'
        });
      }
      
      let screenGrade;
      let evaluationResult;
      
      // Fonction de calcul du score à partir de la note
      function calculateScoreFromGrade(grade: string): number {
        switch (grade) {
          case 'A+': return 100;
          case 'A': return 90;
          case 'B': return 75;
          case 'C': return 50;
          case 'D': return 25;
          default: return 0;
        }
      }

      // Fonction calculant la note à partir de l'analyse Gemini
      function calculateScreenGradeFromAnalysis(analysis: any): { grade: string, score: number } {
        try {
          // Vérifier si nous avons déjà une note dans la nouvelle structure avancée
          if (analysis.screen_condition_grade) {
            // Conversion de la note en score numérique
            let score = 0;
            switch(analysis.screen_condition_grade) {
              case 'A+': score = 100; break;
              case 'A': score = 90; break;
              case 'B': score = 75; break;
              case 'C': score = 50; break;
              case 'D': score = 25; break;
              default: score = 0;
            }
            
            return { 
              grade: analysis.screen_condition_grade,
              score: score
            };
          }
          
          // Vérifier si nous avons déjà une note et un score dans l'ancienne structure
          if (analysis.grade && analysis.score !== undefined) {
            return { 
              grade: analysis.grade, 
              score: typeof analysis.score === 'string' ? parseInt(analysis.score, 10) : analysis.score 
            };
          }
          
          // Vérifier s'il y a des fissures (priorité D) - format le plus récent
          if (analysis.screen_cracks_present === true) {
            return { grade: 'D', score: 25 };
          }
          
          // Vérifier s'il y a des fissures (ancien format)
          if (analysis.cracks_detected || analysis.isCracked) {
            return { grade: 'D', score: 25 };
          }
          
          // Comptabiliser les rayures selon le format le plus récent
          const prominentScratches = analysis.prominent_scratch_count || 0;
          const minorScratchesNew = analysis.minor_scratch_count || 0;
          
          // Format intermédiaire
          const majorScratches = analysis.major_scratch_count || prominentScratches || 0;
          const minorScratches = analysis.minor_scratch_count || minorScratchesNew || 0;
          
          // Ancien format
          const microScratches = analysis.micro_scratch_count || analysis.microScratches || minorScratches || 0;
          const deepScratches = analysis.deep_scratch_count || analysis.normalScratches || majorScratches || 0;
          
          // Utiliser le format le plus récent si disponible
          if ('prominent_scratch_count' in analysis || 'minor_scratch_count' in analysis) {
            // Appliquer les règles de notation exactement comme spécifié dans le prompt
            if (prominentScratches >= 1) {
              return { grade: 'C', score: 50 };
            } else if (minorScratchesNew >= 5) {
              return { grade: 'B', score: 75 };
            } else if (minorScratchesNew >= 2 && minorScratchesNew <= 4) {
              return { grade: 'A', score: 90 };
            } else {
              return { grade: 'A+', score: 100 };
            }
          } 
          // Sinon utiliser l'ancien système
          else {
            // Total des rayures
            const totalScratches = microScratches + deepScratches;
            
            // Évaluer selon les critères de l'ancien système
            if (totalScratches === 0) {
              return { grade: 'A+', score: 100 };
            } else if (microScratches > 0 && deepScratches === 0) {
              return { grade: 'A', score: 90 };
            } else if (deepScratches > 0 && deepScratches <= 4) {
              return { grade: 'B', score: 75 };
            } else {
              return { grade: 'C', score: 50 };
            }
          }
        } catch (err) {
          console.error('Erreur lors du calcul de la note:', err);
          return { grade: 'Non évalué', score: 0 };
        }
      }
      
      // Si un prompt détaillé est fourni (pour upload-only3), l'utiliser en priorité
      if (detailedPrompt) {
        console.log('DIAGNOSTIC ANALYSE - Début analyse avec prompt détaillé, longueur prompt:', detailedPrompt.length);
        console.log('DIAGNOSTIC ANALYSE - Fichier image:', absoluteFilePath);
        console.log('DIAGNOSTIC ANALYSE - Premiers 100 caractères du prompt:', detailedPrompt.substring(0, 100) + '...');
        const startTime = Date.now();
        
        try {
          console.log('DIAGNOSTIC ANALYSE - Appel de geminiService.analyzeImageWithJSON...');
          // Analyser avec le prompt détaillé qui demande un retour JSON structuré
          const rawAnalysis = await geminiService.analyzeImageWithJSON(
            absoluteFilePath,
            detailedPrompt
          );
          
          console.log('DIAGNOSTIC ANALYSE - Réponse de geminiService reçue:', 
                      rawAnalysis ? 'Objet présent' : 'Null ou undefined', 
                      'Propriétés:', rawAnalysis ? Object.keys(rawAnalysis).join(', ') : 'aucune');
          
          // Vérifier que nous avons obtenu un résultat JSON valide
          if (rawAnalysis && rawAnalysis.overall_grade) {
            const executionTime = Date.now() - startTime;
            console.log('DIAGNOSTIC ANALYSE - Analyse réussie en ' + executionTime + 'ms, grade:', rawAnalysis.overall_grade);
            
            // Calculer le score basé sur le grade retourné
            const score = calculateScoreFromGrade(rawAnalysis.overall_grade);
            
            evaluationResult = {
              grade: rawAnalysis.overall_grade,
              score,
              evaluationDate: new Date().toISOString(),
              explanation: 'Analyse détaillée avec le nouveau prompt',
              raw_analysis: rawAnalysis,
              executionTime
            };
            
            console.log('DIAGNOSTIC ANALYSE - Résultat d\'évaluation créé:', {
              grade: evaluationResult.grade,
              score: evaluationResult.score,
              date: evaluationResult.evaluationDate
            });
          } else {
            console.error('DIAGNOSTIC ANALYSE - Format JSON invalide, reçu:', JSON.stringify(rawAnalysis).substring(0, 200));
            throw new Error('Format de réponse JSON invalide ou incomplet');
          }
        } catch (geminiError) {
          console.error('Erreur lors de l\'analyse avec le prompt détaillé:', geminiError);
          throw geminiError;
        }
      }
      // Si un nouveau prompt est fourni (pour upload-only2), l'utiliser
      else if (newPrompt) {
        console.log('Utilisation du prompt spécialisé pour notation d\'écran');
        const startTime = Date.now();
        
        // Appel avec le prompt personnalisé qui demande une réponse unique (A+, A, B, C ou D)
        const gradeResponse = await geminiService.analyzeImageWithSpecificPrompt(
          absoluteFilePath,
          newPrompt
        );
        
        const executionTime = Date.now() - startTime;
        console.log('Simple grading completed in ' + executionTime + 'ms');
        
        // Nettoyer la réponse (prendre juste le premier caractère s'il contient A+, A, B, C ou D)
        const cleanedGrade = gradeResponse.trim();
        const validGrades = ['A+', 'A', 'B', 'C', 'D'];
        
        // Vérifier si la réponse est valide
        screenGrade = validGrades.includes(cleanedGrade) ? cleanedGrade : 'Non déterminé';
        
        evaluationResult = {
          grade: screenGrade,
          explanation: `Notation basée sur l'échelle prédéfinie: A+ (parfait) à D (fissuré)`,
          score: calculateScoreFromGrade(screenGrade),
          evaluationDate: new Date().toISOString(),
          executionTime
        };
      } else {
        // Utiliser l'analyse Gemini existante pour générer un score
        if (!geminiAnalysis) {
          return res.status(400).json({
            success: false,
            message: 'Analyse Gemini requise',
            error: 'geminiAnalysis est requis ou newPrompt doit être fourni'
          });
        }
        
        console.log('Utilisation de l\'analyse Gemini existante pour calcul du score d\'écran');
        
        // Calcul du score basé sur les défauts détectés dans l'analyse Gemini
        const { grade, score } = calculateScreenGradeFromAnalysis(geminiAnalysis);
        
        // Afficher les détails de l'analyse dans la console pour debug
        console.log('Analyse Gemini détaillée (JSON):', JSON.stringify(geminiAnalysis, null, 2));
        
        evaluationResult = {
          grade,
          score,
          evaluationDate: new Date().toISOString(),
          explanation: 'Score calculé à partir de l\'analyse Gemini',
          raw_analysis: geminiAnalysis // Incluons l'analyse brute dans la réponse
        };
      }
      
      // Répondre avec le résultat
      return res.status(200).json({
        success: true,
        result: evaluationResult
      });
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue lors du scoring';
      console.error('Erreur lors du scoring d\'écran:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors du scoring d\'écran',
        error: errorMessage
      });
    }
  });
  
  // Route pour comparer les scores d'analyse entre différents modèles d'IA
  app.post('/api/compare-scores', upload.single('image'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucune image n\'a été téléchargée' });
      }
      
      // Lire le fichier depuis le disque
      const filePath = req.file.path;
      const partType = req.body.partType || 'screen';
      
      console.log(`Comparaison des scores pour l'image ${filePath}, partie: ${partType}`);
      
      // Convertir l'image en base64 pour l'API Vision
      const imageBuffer = fs.readFileSync(filePath);
      const base64Image = imageBuffer.toString('base64');
      
      // Résultats à retourner
      const results = [];
      
      // Test avec OpenAI
      try {
        console.log("Analyse avec OpenAI (gpt-4-turbo-vision)...");
        const startOpenAI = Date.now();
        const openaiResult = await analyzeAestheticPart(base64Image, partType);
        const endOpenAI = Date.now();
        
        results.push({
          provider: 'openai',
          result: openaiResult,
          executionTime: endOpenAI - startOpenAI
        });
      } catch (error) {
        console.error("Erreur lors de l'analyse OpenAI:", error);
        results.push({
          provider: 'openai',
          result: null,
          executionTime: 0,
          error: error instanceof Error ? error.message : 'Erreur inconnue'
        });
      }
      
      // Test avec Gemini
      try {
        console.log("Analyse avec Google Gemini...");
        const startGemini = Date.now();
        const geminiResult = await analyzePhoneImageWithGemini(filePath, partType);
        const endGemini = Date.now();
        
        results.push({
          provider: 'gemini',
          result: geminiResult,
          executionTime: endGemini - startGemini
        });
      } catch (error) {
        console.error("Erreur lors de l'analyse Gemini:", error);
        results.push({
          provider: 'gemini',
          result: null,
          executionTime: 0,
          error: error instanceof Error ? error.message : 'Erreur inconnue'
        });
      }
      
      // Test avec Google Cloud Vision
      try {
        console.log("Analyse avec Google Cloud Vision API...");
        const startVision = Date.now();
        const visionService = getVisionService();
        const visionResult = await visionService.analyzeImage(base64Image, partType);
        const endVision = Date.now();
        
        results.push({
          provider: 'vision',
          result: visionResult,
          executionTime: endVision - startVision
        });
      } catch (error) {
        console.error("Erreur lors de l'analyse Vision API:", error);
        results.push({
          provider: 'vision',
          result: null,
          executionTime: 0,
          error: error instanceof Error ? error.message : 'Erreur inconnue'
        });
      }
      
      // Nettoyer le fichier téléchargé
      fs.unlinkSync(filePath);
      
      // Déterminer le modèle recommandé en fonction des résultats
      let recommended = 'openai'; // Par défaut
      if (results.length > 1) {
        // Vérifier si le modèle OpenAI est plus sensible aux rayures
        const openaiResult = results.find(r => r.provider === 'openai')?.result;
        const geminiResult = results.find(r => r.provider === 'gemini')?.result;
        const visionResult = results.find(r => r.provider === 'vision')?.result;
        
        // Utiliser le modèle avec le plus de rayures détectées
        const openaiScratches = openaiResult ? (openaiResult.microScratches || 0) + (openaiResult.normalScratches || 0) : 0;
        const geminiScratches = geminiResult ? (geminiResult.microScratches || 0) + (geminiResult.normalScratches || 0) : 0;
        const visionScratches = visionResult ? (visionResult.microScratches || 0) + (visionResult.normalScratches || 0) : 0;
        
        if (openaiScratches >= geminiScratches && openaiScratches >= visionScratches) {
          recommended = 'openai';
        } else if (geminiScratches >= openaiScratches && geminiScratches >= visionScratches) {
          recommended = 'gemini';
        } else {
          recommended = 'vision';
        }
      }
      
      res.status(200).json({
        results,
        recommended,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      console.error('Erreur lors de la comparaison des scores:', error);
      res.status(500).json({ 
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Enregistrer les routes d'analyse de rapports
  registerReportAnalysisRoutes(app);
  console.log("Routes d'analyse de rapports initialisées");
  
  // Routes pour le système de recommandation de prix basé sur les KPI de marché
  const { marketKpiService } = await import("./market-kpi-service");
  
  // Upload des données de marché Excel
  app.post('/api/market-kpi/upload', uploadExcel.single('file'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Aucun fichier téléchargé' });
      }

      console.log('📤 Upload de données de marché reçu:', req.file.originalname);
      
      const userId = 1; // ID utilisateur temporaire pour les tests
      const fileBuffer = fs.readFileSync(req.file.path);
      
      // Traiter le fichier Excel et extraire les données de marché
      const marketDataList = await marketKpiService.processMarketDataExcel(fileBuffer);
      
      // Initialiser la configuration KPI par défaut si nécessaire
      await marketKpiService.initializeDefaultKpiConfig();
      
      // Sauvegarder les données en base
      const savedData = await marketKpiService.uploadMarketData(userId, marketDataList);
      
      // Nettoyer le fichier temporaire
      fs.unlinkSync(req.file.path);
      
      res.status(200).json({
        message: 'Données de marché uploadées avec succès',
        count: savedData.length,
        data: savedData
      });
      
    } catch (error) {
      console.error('Erreur upload données de marché:', error);
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ message: 'Erreur lors du traitement: ' + error.message });
    }
  });

  // Générer des recommandations de prix basées sur les KPI
  // Récupérer toutes les recommandations
  app.get('/api/market-kpi/recommendations', async (req: Request, res: Response) => {
    try {
      const userId = 1; // ID utilisateur temporaire pour les tests
      const recommendations = await storage.getPriceRecommendationsByUser(userId);
      
      res.status(200).json(recommendations);
    } catch (error) {
      console.error('Erreur récupération recommandations:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération: ' + error.message });
    }
  });

  app.post('/api/market-kpi/recommendations', async (req: Request, res: Response) => {
    try {
      const userId = 1; // ID utilisateur temporaire pour les tests
      
      // Générer les recommandations basées sur les données de marché
      const recommendations = await marketKpiService.generateMarketKpiRecommendations(userId);
      
      res.status(200).json({
        message: 'Recommandations générées avec succès',
        count: recommendations.length,
        recommendations
      });
      
    } catch (error) {
      console.error('Erreur génération recommandations:', error);
      res.status(500).json({ message: 'Erreur lors de la génération: ' + error.message });
    }
  });

  // Mettre à jour le statut d'une recommandation
  app.patch('/api/market-kpi/recommendations/:id', async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!['pending', 'approved', 'rejected'].includes(status)) {
        return res.status(400).json({ message: 'Statut invalide' });
      }
      
      const updated = await storage.updatePriceRecommendationStatus(id, status);
      
      if (!updated) {
        return res.status(404).json({ message: 'Recommandation non trouvée' });
      }
      
      res.status(200).json({ message: 'Statut mis à jour', recommendation: updated });
      
    } catch (error) {
      console.error('Erreur mise à jour statut:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour: ' + error.message });
    }
  });

  // Obtenir les statistiques des données de marché
  app.get('/api/market-kpi/stats', async (req: Request, res: Response) => {
    try {
      const userId = 1; // ID utilisateur temporaire pour les tests
      const stats = await marketKpiService.getMarketDataStats(userId);
      
      res.status(200).json(stats);
      
    } catch (error) {
      console.error('Erreur récupération statistiques:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération: ' + error.message });
    }
  });

  // Obtenir toutes les données de marché pour un utilisateur
  app.get('/api/market-kpi/data', async (req: Request, res: Response) => {
    try {
      const userId = 1; // ID utilisateur temporaire pour les tests
      const marketData = await storage.getMarketDataByUser(userId);
      
      res.status(200).json(marketData);
      
    } catch (error) {
      console.error('Erreur récupération données marché:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération: ' + error.message });
    }
  });

  // Obtenir les recommandations de prix pour un utilisateur
  app.get('/api/market-kpi/recommendations', async (req: Request, res: Response) => {
    try {
      const userId = 1; // ID utilisateur temporaire pour les tests
      const recommendations = await storage.getPriceRecommendationsByUser(userId);
      
      res.status(200).json(recommendations);
      
    } catch (error) {
      console.error('Erreur récupération recommandations:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération: ' + error.message });
    }
  });

  // Approuver/rejeter une recommandation de prix
  app.patch('/api/market-kpi/recommendations/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const recommendationId = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!['approved', 'rejected'].includes(status)) {
        return res.status(400).json({ message: 'Statut invalide. Utilisez "approved" ou "rejected"' });
      }
      
      const updatedRecommendation = await storage.updatePriceRecommendationStatus(recommendationId, status);
      
      if (!updatedRecommendation) {
        return res.status(404).json({ message: 'Recommandation non trouvée' });
      }
      
      // Si la recommandation est approuvée, mettre à jour automatiquement le prix dans "Gestion Prix Appareils"
      if (status === 'approved') {
        try {
          // Vérifier que marketDataId existe
          if (!updatedRecommendation.marketDataId) {
            console.log('⚠️ Aucun marketDataId trouvé pour cette recommandation');
            return;
          }
          
          // Récupérer les données de marché liées à cette recommandation
          const marketData = await storage.getMarketData(updatedRecommendation.marketDataId);
          
          if (marketData) {
            console.log(`🎯 Approbation recommandation: mise à jour prix pour ${marketData.deviceModel} ${marketData.storage}`);
            
            // Chercher si un prix existe déjà pour ce modèle et cette capacité
            const existingDevices = await storage.getAllDevicePricing();
            const existingDevice = existingDevices.find(device => 
              device.brand === 'Apple' && 
              device.model === marketData.deviceModel &&
              device.basePrice > 0 // S'assurer qu'il y a un prix de base
            );
            
            if (existingDevice) {
              // Mettre à jour le prix de base avec le prix recommandé approuvé
              const updatedPricing = {
                ...existingDevice,
                basePrice: updatedRecommendation.recommendedPrice
              };
              
              await storage.updateDevicePricing(existingDevice.id, updatedPricing);
              console.log(`✅ Prix mis à jour: ${marketData.deviceModel} → ${updatedRecommendation.recommendedPrice}€`);
            } else {
              // Créer une nouvelle entrée de prix si elle n'existe pas
              const newPricing = {
                deviceType: marketData.deviceModel.includes('iPhone') ? 'iPhone' : 'Samsung',
                brand: marketData.deviceModel.includes('iPhone') ? 'Apple' : 'Samsung',
                model: marketData.deviceModel,
                basePrice: updatedRecommendation.recommendedPrice,
                storageUpcharges: {}
              };
              
              await storage.createDevicePricing(newPricing);
              console.log(`✅ Nouveau prix créé: ${marketData.deviceModel} → ${updatedRecommendation.recommendedPrice}€`);
            }
          }
        } catch (priceUpdateError) {
          console.error('⚠️ Erreur mise à jour prix automatique:', priceUpdateError);
          // Ne pas faire échouer la mise à jour du statut si la mise à jour du prix échoue
        }
      }
      
      res.status(200).json(updatedRecommendation);
      
    } catch (error) {
      console.error('Erreur mise à jour recommandation:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour: ' + error.message });
    }
  });

  // Template Excel pour les données de marché
  app.get('/api/market-kpi/template', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const templateData = [
        ['device_model', 'storage', 'quantity_in_stock', 'resale_price', 'sell_through_rate', 'days_in_stock'],
        ['iPhone 13', '128GB', 25, 450, '60%', 15],
        ['iPhone 13', '256GB', 18, 520, '75%', 8],
        ['iPhone 14', '128GB', 40, 580, '45%', 35],
        ['Samsung Galaxy S21', '128GB', 12, 380, '80%', 12],
        ['Samsung Galaxy S22', '256GB', 30, 420, '55%', 28]
      ];
      
      const worksheet = XLSX.utils.aoa_to_sheet(templateData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'MarketData');
      
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const timestamp = Date.now();
      res.setHeader('Content-Disposition', `attachment; filename="template_donnees_marche_${timestamp}.xlsx"`);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      res.send(buffer);
      
    } catch (error) {
      console.error('Erreur génération template:', error);
      res.status(500).json({ message: 'Erreur génération template: ' + error.message });
    }
  });
  
  console.log("Routes Market KPI initialisées");
  
  // Create HTTP server and setup WebSockets
  const httpServer = createServer(app);
  
  // Initialize the notification service
  notificationService.initialize(httpServer);
  
  // Initialize support ticket system
  setupSupportRoutes(app);
  
  // Initialize Slack support integration
  setupSlackRoutes(app);
  console.log("Slack integration initialized");
  
  // Tawk.to webhook endpoint - accessible sans authentification
  // Note: Pas d'authentification pour permettre à Tawk.to d'envoyer des requêtes
  app.use('/webhook', tawkWebhookRouter);
  console.log("Tawk.to webhook endpoint initialized");
  
  // Route de diagnostic pour tester l'API Gemini directement
  app.get('/api/test-gemini', async (req: Request, res: Response) => {
    console.log("DIAGNOSTIC API - Test de l'API Gemini demandé");
    
    try {
      // Vérifier si le service Gemini est disponible
      if (!geminiService.isAvailable()) {
        console.log("DIAGNOSTIC API - Le service Gemini n'est pas disponible");
        return res.status(500).json({
          success: false,
          message: "Le service Gemini n'est pas disponible. Vérifiez la clé API."
        });
      }
      
      console.log("DIAGNOSTIC API - Le service Gemini est disponible");
      
      // Utiliser une image de test par défaut depuis les assets du projet
      const testImagePath = path.join(process.cwd(), '/test_images/test_screen.jpg');
      
      // Vérifier si l'image de test existe
      if (!fs.existsSync(testImagePath)) {
        console.log("DIAGNOSTIC API - L'image de test n'existe pas:", testImagePath);
        return res.status(500).json({
          success: false, 
          message: "L'image de test n'existe pas. Vérifiez le chemin."
        });
      }
      
      console.log("DIAGNOSTIC API - Image de test trouvée, démarrage de l'analyse...");
      
      // Utiliser un prompt simplifié pour le test
      const testPrompt = "Décris cette image en quelques mots et retourne un objet JSON avec un champ 'description'";
      
      // Appeler le service Gemini
      const startTime = Date.now();
      const result = await geminiService.analyzeImage(testImagePath, testPrompt);
      const executionTime = Date.now() - startTime;
      
      console.log("DIAGNOSTIC API - Analyse Gemini terminée en", executionTime, "ms");
      console.log("DIAGNOSTIC API - Résultat:", JSON.stringify(result).substring(0, 200) + "...");
      
      return res.status(200).json({
        success: true,
        message: "Test de l'API Gemini réussi",
        executionTime,
        result
      });
      
    } catch (error) {
      console.error("DIAGNOSTIC API - Erreur lors du test de l'API Gemini:", error);
      return res.status(500).json({
        success: false,
        message: "Erreur lors du test de l'API Gemini",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Nouvelles routes pour l'upload d'images simple (sans analyse)
  app.post('/api/upload-only', upload.single('image'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Aucune image téléchargée' });
      }
      
      // Récupérer le type de partie (par défaut: screen)
      const partType = req.body.partType || 'screen';
      
      console.log(`Image reçue: ${req.file.originalname}, type: ${partType}`);
      
      // Utiliser le service d'upload pour sauvegarder l'image
      const result = await imageUploadService.saveUploadedFile(req.file, partType);
      
      if (!result.success) {
        return res.status(500).json({ 
          success: false, 
          message: 'Erreur lors de la sauvegarde de l\'image',
          error: result.error 
        });
      }
      
      // Supprimer les anciennes images de ce type (ne garder que la dernière)
      if (result.fileName) {
        await imageUploadService.deleteOldFiles(partType, result.fileName);
        console.log(`Anciennes images de type ${partType} supprimées, conservé: ${result.fileName}`);
      }
      
      // Retourner les détails de l'upload
      res.status(200).json({
        success: true,
        partType,
        fileName: result.fileName,
        filePath: result.filePath,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
        uploadTime: new Date().toISOString(),
        message: 'Image téléchargée avec succès'
      });
    } catch (error) {
      console.error('Erreur lors de l\'upload d\'image:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Erreur lors du traitement de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Liste des images téléchargées par type
  app.get('/api/upload-only/list/:partType?', async (req: Request, res: Response) => {
    try {
      const partType = req.params.partType;
      const files = await imageUploadService.listFiles(partType);
      
      res.status(200).json({
        success: true,
        partType: partType || 'all',
        files,
        count: files.length
      });
    } catch (error) {
      console.error('Erreur lors de la récupération de la liste des images:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Erreur lors de la récupération de la liste des images',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Routes pour upload-only2 (version sans analyse OpenAI)
  app.post('/api/upload-only2', upload.single('image'), async (req: Request, res: Response) => {
    try {
      // Vérifier si c'est une requête XHR/API ou une requête de navigateur
      const isApiRequest = req.xhr || req.headers.accept?.includes('application/json') || 
                          req.headers['x-requested-with'] === 'XMLHttpRequest';
      
      // Forcer l'en-tête de réponse pour JSON
      res.setHeader('Content-Type', 'application/json');
      
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'Aucune image téléchargée' });
      }
      
      // Récupérer le type de partie (par défaut: screen)
      const partType = req.body.partType || 'screen';
      
      console.log(`Image reçue pour upload-only2: ${req.file.originalname}, type: ${partType}`);
      
      // Utiliser le même service d'upload que pour upload-only
      const result = await imageUploadService.saveUploadedFile(req.file, partType);
      
      if (!result.success) {
        return res.status(500).json({ 
          success: false, 
          message: 'Erreur lors de la sauvegarde de l\'image',
          error: result.error 
        });
      }
      
      // Supprimer les anciennes images de ce type (ne garder que la dernière)
      if (result.fileName) {
        await imageUploadService.deleteOldFiles(partType, result.fileName);
        console.log(`Anciennes images de type ${partType} supprimées, conservé: ${result.fileName}`);
      }
      
      // Retourner les détails de l'upload
      res.status(200).json({
        success: true,
        partType,
        fileName: result.fileName,
        filePath: result.filePath,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
        uploadTime: new Date().toISOString(),
        message: 'Image téléchargée avec succès'
      });
    } catch (error) {
      console.error('Erreur lors de l\'upload d\'image (upload-only2):', error);
      res.status(500).json({ 
        success: false, 
        message: 'Erreur lors du traitement de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Liste des images téléchargées par type pour upload-only2
  app.get('/api/upload-only2/list/:partType?', async (req: Request, res: Response) => {
    try {
      // Vérifier si c'est une requête XHR/API ou une requête de navigateur
      const isApiRequest = req.xhr || req.headers.accept?.includes('application/json') ||
                          req.headers['x-requested-with'] === 'XMLHttpRequest';
      
      // Forcer l'en-tête de réponse pour JSON
      res.setHeader('Content-Type', 'application/json');
      
      const partType = req.params.partType;
      const files = await imageUploadService.listFiles(partType);
      
      res.status(200).json({
        success: true,
        partType: partType || 'all',
        files,
        count: files.length
      });
    } catch (error) {
      console.error('Erreur lors de la récupération de la liste des images (upload-only2):', error);
      res.status(500).json({ 
        success: false, 
        message: 'Erreur lors de la récupération de la liste des images',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  // Route d'analyse d'image générique pour plusieurs modèles d'IA
  app.post('/api/analyze-image', async (req: Request, res: Response) => {
    try {
      const { filePath, partType, geminiAnalysis } = req.body;
      
      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }
      
      // Convertir le chemin relatif du client en chemin absolu du serveur
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse d'image: ${absoluteFilePath}, type: ${partType || 'screen'}`);
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(absoluteFilePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier ${absoluteFilePath} n'existe pas`
        });
      }
      
      try {
        // Fonction pour calculer le score basé sur l'analyse Gemini
        const calculateScreenScore = (analysis) => {
          const startTime = Date.now();
          let score = 0;
          let grade = "D"; // Par défaut grade D
          
          // Vérifier la présence de fissures
          const hasCracks = analysis.screen_cracks.toLowerCase().includes('cracked') || 
                           analysis.screen_cracks.toLowerCase().includes('broken') ||
                           analysis.screen_cracks.toLowerCase().includes('fissure') ||
                           analysis.screen_cracks.toLowerCase().includes('cassé');
                           
          // Compter les rayures mentionnées
          const scratchCount = analysis.scratch_count || 0;
          
          // Importance des rayures
          const deepScratchesPresent = analysis.scratch_locations.toLowerCase().includes('deep') || 
                                      analysis.scratch_locations.toLowerCase().includes('profonde');
          
          // Calculer le score et le grade selon les critères
          if (hasCracks) {
            // D: Au moins une fissure ou éclat sur le verre de l'écran
            score = 50;
            grade = "D";
          } else if (deepScratchesPresent && scratchCount > 3) {
            // C: Nombreuses rayures visibles, éventuellement plus profondes, usure évidente, pas de fissures
            score = 65;
            grade = "C";
          } else if (deepScratchesPresent || scratchCount > 3) {
            // B: Micro-rayures ET 1 à 4 rayures distinctes mais pas profondes
            score = 80; 
            grade = "B";
          } else if (scratchCount > 0) {
            // A: Seulement quelques micro-rayures très fines
            score = 90;
            grade = "A";
          } else {
            // A+: État parfait, aucun défaut visible
            score = 100;
            grade = "A+";
          }
          
          return {
            grade,
            score,
            details: `Basé sur l'analyse Gemini : ${scratchCount} rayures, ${deepScratchesPresent ? 'rayures profondes présentes' : 'pas de rayures profondes'}, ${hasCracks ? 'fissures détectées' : 'pas de fissures'}`,
            microScratches: scratchCount > 3 ? scratchCount - 3 : scratchCount,
            normalScratches: scratchCount > 3 ? 3 : 0,
            hasDirt: analysis.other_damage.toLowerCase().includes('dirt') || analysis.other_damage.toLowerCase().includes('smudge') || analysis.other_damage.toLowerCase().includes('saleté'),
            isCracked: hasCracks,
            executionTime: Date.now() - startTime
          };
        };
        
        // Utiliser directement l'analyse Gemini pour le scoring
        console.log('Utilisation de l\'analyse Gemini existante pour le scoring');
        const result = calculateScreenScore(geminiAnalysis);
        
        // Renvoyer les résultats
        res.json({
          success: true,
          provider: 'gemini',
          result
        });
      } catch (scoringError: any) {
        console.error('Erreur avec le scoring d\'écran:', scoringError);
        
        // Renvoyer une réponse d'erreur
        return res.status(422).json({
          success: false,
          message: "Erreur de scoring d'écran",
          error: scoringError.message || "Le scoring d'écran a échoué. Veuillez réessayer.",
          errorType: "screen_scoring_failed"
        });
      }
    } catch (error: any) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue lors du scoring';
      console.error('Erreur lors du scoring d\'écran:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors du scoring d\'écran',
        error: errorMessage
      });
    }
  });
  
  // Route pour analyser une image avec Gemini
  app.post('/api/analyze-with-gemini', async (req: Request, res: Response) => {
    try {
      const { filePath, partType } = req.body;
      
      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }
      
      // Convertir le chemin relatif du client en chemin absolu du serveur
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse Gemini pour l'image: ${absoluteFilePath}, type: ${partType || 'screen'}`);
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(absoluteFilePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier ${absoluteFilePath} n'existe pas`
        });
      }
      
      try {
        // Importer et utiliser le service Gemini
        const { geminiService } = await import('./gemini-service');
        console.log('Utilisation du service d\'analyse Gemini');
        
        // Analyser l'image avec Gemini
        const result = await geminiService.analyzeImage(absoluteFilePath, partType || 'screen');
        
        // Traduire les résultats en français
        const translatedResult = {
          ...result,
          // Traduire la notation
          overall_grade: translateGrade(result.overall_grade),
          // Traduire les descriptions
          grade_justification: translateText(result.grade_justification),
          screen_cracks: translateText(result.screen_cracks),
          scratch_locations: translateText(result.scratch_locations),
          frame_damage: translateText(result.frame_damage),
          other_damage: translateText(result.other_damage),
          limitations: translateText(result.limitations)
        };
        
        // Renvoyer les résultats traduits
        res.json({
          success: true,
          provider: 'gemini',
          result: translatedResult
        });
      } catch (geminiError) {
        console.error('Erreur avec l\'analyse Gemini:', geminiError);
        
        // Renvoyer une réponse d'erreur
        return res.status(422).json({
          success: false,
          message: "Erreur d'analyse Gemini",
          error: geminiError.message || "L'analyse par Gemini a échoué. Veuillez réessayer.",
          errorType: "gemini_analysis_failed"
        });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue lors de l\'analyse';
      console.error('Erreur lors de l\'analyse d\'image avec Gemini:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse d\'image',
        error: errorMessage
      });
    }
  });

  // Route pour analyser une image d'écran avec OpenAI
  app.post('/api/analyze-image-openai', async (req: Request, res: Response) => {
    try {
      const { filePath, partType } = req.body;
      
      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }
      
      // Convertir le chemin relatif du client en chemin absolu du serveur
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse pour l'image: ${absoluteFilePath}, type: ${partType || 'inconnu'}`);
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(absoluteFilePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier ${absoluteFilePath} n'existe pas`
        });
      }
      
      // Sélectionner le service d'analyse approprié en fonction du type
      let result;
      
      if (partType === 'screen') {
        try {
          // Analyse d'écran uniquement avec OpenAI
          const { screenAnalysisService } = await import('./image-analysis-service');
          console.log('Utilisation du service d\'analyse par grille avec OpenAI uniquement');
          
          try {
            result = await screenAnalysisService.analyzeScreenImage(absoluteFilePath);
            
            // Pour le débogage, enregistrons la structure du résultat en détail
            console.log('========== ANALYSE OPENAI COMPLÈTE EN DÉTAIL ==========');
            console.log('- partType:', result.partType);
            console.log('- micro_scratch_count:', result.micro_scratch_count);
            console.log('- deep_scratch_count:', result.deep_scratch_count);
            console.log('- cracks_detected:', result.cracks_detected);
            console.log('- dirt_or_smudges:', result.dirt_or_smudges);
            console.log('- screen_status:', result.screen_status);
            console.log('- screen_protector_detected:', result.screen_protector_detected);
            console.log('- grade:', result.grade);
            console.log('- score:', result.score);
            
            // Vérifier grid_analysis en détail
            if (result.grid_analysis) {
              console.log('- grid_analysis présent avec', Object.keys(result.grid_analysis).length, 'zones');
              console.log('- Structure complète de grid_analysis:');
              console.log(JSON.stringify(result.grid_analysis, null, 2));
            } else {
              console.log('- grid_analysis MANQUANT');
            }
            
            // Vérifier defects_map en détail
            if (result.defects_map && Array.isArray(result.defects_map)) {
              console.log('- defects_map présent avec', result.defects_map.length, 'défauts');
              if (result.defects_map.length > 0) {
                console.log('- Exemple de défaut:');
                console.log(JSON.stringify(result.defects_map[0], null, 2));
              }
            } else {
              console.log('- defects_map MANQUANT ou VIDE');
            }
            
            // Afficher toutes les clés disponibles dans l'objet résultat
            console.log('- Toutes les clés disponibles dans le résultat:');
            console.log(Object.keys(result).join(', '));
            
            // Afficher l'objet JSON complet pour référence
            console.log('- Résultat JSON complet:');
            console.log(JSON.stringify(result, null, 2));
            console.log('=======================================================');
            
            console.log('Analyse d\'écran complétée avec succès');
          } catch (openaiError) {
            console.error('Erreur avec l\'analyse OpenAI:', openaiError.message);
            
            // Créer une réponse d'erreur claire
            return res.status(422).json({
              success: false,
              message: "Erreur d'analyse OpenAI",
              error: openaiError.message || "L'analyse par OpenAI a échoué. Veuillez réessayer avec une autre image.",
              errorType: "openai_analysis_failed"
            });
          }
        } catch (screenError) {
          console.error('Erreur avec le service d\'analyse par grille:', screenError);
          throw screenError;
        }
      } else {
        // Pour l'instant, tout autre type d'analyse n'est pas pris en charge
        return res.status(400).json({
          success: false,
          message: 'Type d\'analyse non supporté',
          error: `L'analyse de type "${partType}" n'est pas encore implémentée`
        });
      }
      
      // Renvoyer le résultat
      res.json({
        success: true,
        result
      });
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue lors de l\'analyse';
      console.error('Erreur lors de l\'analyse d\'image:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse d\'image',
        error: errorMessage
      });
    }
  });
  
  // Fonction pour traduire les notes en français
  function translateGrade(grade: string): string {
    if (!grade) return grade;
    
    const gradeMap: Record<string, string> = {
      'Excellent': 'Excellent',
      'Good': 'Bon',
      'Fair': 'Moyen',
      'Poor': 'Mauvais',
      'Damaged/Broken': 'Endommagé/Cassé'
    };
    
    return gradeMap[grade] || grade;
  }
  
  // Fonction pour traduire les textes en français
  function translateText(text: string): string {
    // Remplacer les termes communs
    if (!text) return text;
    
    let translated = text
      .replace(/None observed/gi, "Aucun observé")
      .replace(/no significant frame damage observed/gi, "Aucun dommage significatif observé sur le cadre")
      .replace(/No other significant damage observed/gi, "Aucun autre dommage significatif observé")
      .replace(/scratch(es)?/gi, "rayure$1")
      .replace(/screen/gi, "écran")
      .replace(/frame/gi, "cadre")
      .replace(/bezel/gi, "bordure")
      .replace(/damage/gi, "dommage")
      .replace(/visible/gi, "visible")
      .replace(/assessment/gi, "évaluation")
      .replace(/image/gi, "image")
      .replace(/condition/gi, "état")
      .replace(/top left/gi, "en haut à gauche")
      .replace(/top right/gi, "en haut à droite")
      .replace(/bottom left/gi, "en bas à gauche")
      .replace(/bottom right/gi, "en bas à droite")
      .replace(/center/gi, "centre")
      .replace(/edge/gi, "bord")
      .replace(/corner/gi, "coin")
      .replace(/crack/gi, "fissure")
      .replace(/chip/gi, "éclat")
      .replace(/functionality/gi, "fonctionnalité")
      .replace(/hidden/gi, "caché")
      .replace(/based solely on/gi, "basée uniquement sur")
      .replace(/The assessment is based solely on the provided image/gi, "L'évaluation est basée uniquement sur l'image fournie")
      .replace(/covers only visible cosmetic condition/gi, "ne couvre que l'état cosmétique visible")
      .replace(/cannot assess functionality or hidden damage/gi, "ne peut pas évaluer la fonctionnalité ou les dommages cachés");
      
    return translated;
  }

  // S'assurer que le serveur WebSocket pour le support est initialisé
  // Cette méthode peut être appelée plusieurs fois sans problème car 
  // elle vérifie en interne si le serveur est déjà initialisé
  // Rien à faire ici, nous avons déjà initialisé le service de chat

  // Route de test pour le calcul de prix selon vos critères
  app.get('/api/price/test/:model', async (req, res) => {
    try {
      const { model } = req.params;
      const { screenGrade = 'B', caseGrade = 'B', issues = '', blacklisted = 'false', carrierLocked = 'false' } = req.query;

      console.log(`[PriceTest] Test de calcul pour ${model}`);

      // Données d'exemple pour le test
      const testAnalysis = {
        model: model,
        imeiVerification: {
          isBlacklisted: blacklisted === 'true'
        },
        securityStatus: {
          carrierLock: carrierLocked === 'true' ? 'Locked' : 'Unlocked'
        },
        screenGrade: screenGrade as string,
        caseGrade: caseGrade as string,
        detectedIssues: issues ? (issues as string).split(',').filter(i => i.trim()) : []
      };

      const result = SimplePriceService.calculatePrice(testAnalysis);

      res.json({
        success: true,
        message: `Test de calcul de prix pour ${model}`,
        testParams: {
          model,
          screenGrade,
          caseGrade,
          issues: testAnalysis.detectedIssues,
          blacklisted: blacklisted === 'true',
          carrierLocked: carrierLocked === 'true'
        },
        result
      });

    } catch (error) {
      console.error('[PriceTest] Erreur:', error);
      res.status(500).json({
        success: false,
        error: `Erreur lors du test: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      });
    }
  });

  // Routes API d'inventaire et recommandations de prix
  
  // Upload d'inventaire Excel
  app.post('/api/inventory/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Aucun fichier fourni' });
      }

      const inventoryData = await inventoryService.processInventoryExcel(req.file.buffer);
      const results = await inventoryService.uploadInventory(inventoryData);
      
      res.json({
        success: true,
        message: `${results.length} articles d'inventaire traités avec succès`,
        data: results
      });
    } catch (error) {
      console.error('Erreur upload inventaire:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors du traitement du fichier'
      });
    }
  });

  // Obtenir tout l'inventaire
  app.get('/api/inventory', async (req, res) => {
    try {
      const inventory = await storage.getAllPartnerInventory();
      res.json(inventory);
    } catch (error) {
      console.error('Erreur récupération inventaire:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la récupération'
      });
    }
  });

  // Obtenir l'inventaire par partenaire
  app.get('/api/inventory/partner/:partnerId', async (req, res) => {
    try {
      const { partnerId } = req.params;
      const inventory = await storage.getPartnerInventoryByPartner(partnerId);
      res.json(inventory);
    } catch (error) {
      console.error('Erreur récupération inventaire partenaire:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la récupération'
      });
    }
  });

  // Mettre à jour un article d'inventaire
  app.put('/api/inventory/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      const updated = await storage.updatePartnerInventory(parseInt(id), updateData);
      
      if (!updated) {
        return res.status(404).json({ error: 'Article d\'inventaire non trouvé' });
      }
      
      res.json(updated);
    } catch (error) {
      console.error('Erreur mise à jour inventaire:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour'
      });
    }
  });

  // Supprimer un article d'inventaire
  app.delete('/api/inventory/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deletePartnerInventory(parseInt(id));
      
      if (!success) {
        return res.status(404).json({ error: 'Article d\'inventaire non trouvé' });
      }
      
      res.json({ success: true, message: 'Article supprimé' });
    } catch (error) {
      console.error('Erreur suppression inventaire:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la suppression'
      });
    }
  });

  // Générer des recommandations de prix (coefficient)
  app.post('/api/recommendations/generate/coefficient', async (req, res) => {
    try {
      const recommendations = await inventoryService.generateCoefficientRecommendations();
      res.json({
        success: true,
        message: `${recommendations.length} recommandations générées`,
        data: recommendations
      });
    } catch (error) {
      console.error('Erreur génération recommandations coefficient:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la génération'
      });
    }
  });

  // Générer des recommandations de prix (dynamique)
  app.post('/api/recommendations/generate/dynamic', async (req, res) => {
    try {
      const recommendations = await inventoryService.generateDynamicRecommendations();
      res.json({
        success: true,
        message: `${recommendations.length} recommandations générées`,
        data: recommendations
      });
    } catch (error) {
      console.error('Erreur génération recommandations dynamiques:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la génération'
      });
    }
  });

  // Obtenir toutes les recommandations
  app.get('/api/recommendations', async (req, res) => {
    try {
      const recommendations = await storage.getAllPriceRecommendations();
      res.json(recommendations);
    } catch (error) {
      console.error('Erreur récupération recommandations:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la récupération'
      });
    }
  });

  // Approuver une recommandation
  app.post('/api/recommendations/:id/approve', async (req, res) => {
    try {
      const { id } = req.params;
      await inventoryService.approveRecommendation(parseInt(id));
      res.json({ success: true, message: 'Recommandation approuvée' });
    } catch (error) {
      console.error('Erreur approbation recommandation:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de l\'approbation'
      });
    }
  });

  // Rejeter une recommandation
  app.post('/api/recommendations/:id/reject', async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      await inventoryService.rejectRecommendation(parseInt(id), reason);
      res.json({ success: true, message: 'Recommandation rejetée' });
    } catch (error) {
      console.error('Erreur rejet recommandation:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors du rejet'
      });
    }
  });

  // Obtenir les statistiques d'inventaire
  app.get('/api/inventory/stats', async (req, res) => {
    try {
      const stats = await inventoryService.getInventoryStats();
      res.json(stats);
    } catch (error) {
      console.error('Erreur récupération stats:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la récupération'
      });
    }
  });

  // Routes pour la configuration dynamique des recommandations de prix
  // GET - Obtenir toutes les règles
  app.get("/api/price-config/rules", async (req, res) => {
    try {
      const rules = await storage.getAllPriceConfigRules();
      res.json(rules);
    } catch (error: any) {
      console.error('Erreur lors de la récupération des règles:', error);
      res.status(500).json({ 
        message: "Erreur lors de la récupération des règles de configuration",
        error: error.message 
      });
    }
  });

  // POST - Créer une nouvelle règle
  app.post("/api/price-config/rules", async (req, res) => {
    try {
      const rule = await storage.createPriceConfigRule(req.body);
      res.status(201).json(rule);
    } catch (error: any) {
      console.error('Erreur lors de la création de la règle:', error);
      res.status(500).json({ 
        message: "Erreur lors de la création de la règle",
        error: error.message 
      });
    }
  });

  // PUT - Mettre à jour une règle
  app.put("/api/price-config/rules/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const rule = await storage.updatePriceConfigRule(id, req.body);
      
      if (!rule) {
        return res.status(404).json({ message: "Règle non trouvée" });
      }
      
      res.json(rule);
    } catch (error: any) {
      console.error('Erreur lors de la mise à jour de la règle:', error);
      res.status(500).json({ 
        message: "Erreur lors de la mise à jour de la règle",
        error: error.message 
      });
    }
  });

  // DELETE - Supprimer une règle
  app.delete("/api/price-config/rules/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deletePriceConfigRule(id);
      
      if (!success) {
        return res.status(404).json({ message: "Règle non trouvée" });
      }
      
      res.json({ message: "Règle supprimée avec succès" });
    } catch (error: any) {
      console.error('Erreur lors de la suppression de la règle:', error);
      res.status(500).json({ 
        message: "Erreur lors de la suppression de la règle",
        error: error.message 
      });
    }
  });

  // POST - Appliquer les règles de configuration aux données de marché
  app.post("/api/price-config/apply-rules", async (req, res) => {
    try {
      const { marketDataId } = req.body;
      
      // Récupérer les données de marché
      const marketData = await storage.getMarketData(marketDataId);
      if (!marketData) {
        return res.status(404).json({ message: "Données de marché non trouvées" });
      }

      // Récupérer toutes les règles actives
      const rules = await storage.getAllPriceConfigRules();
      const activeRules = rules.filter(rule => rule.isActive);

      // Calculer le taux de rotation numérique
      const sellThroughRate = parseFloat(marketData.sellThroughRate.replace(/[^\d.,]/g, '').replace(',', '.'));

      // Trouver la règle applicable (première règle correspondante par priorité)
      let applicableRule = null;
      for (const rule of activeRules) {
        const rateMatches = sellThroughRate >= rule.sellThroughRateMin && 
                           (rule.sellThroughRateMax === null || sellThroughRate <= rule.sellThroughRateMax);
        
        const daysMatches = marketData.daysInStock >= rule.daysInStockMin && 
                           (rule.daysInStockMax === null || marketData.daysInStock <= rule.daysInStockMax);

        if (rateMatches && daysMatches) {
          applicableRule = rule;
          break;
        }
      }

      if (!applicableRule) {
        return res.json({
          message: "Aucune règle applicable trouvée",
          currentPrice: marketData.resalePrice,
          recommendedPrice: marketData.resalePrice,
          adjustmentFactor: 1.0
        });
      }

      // Calculer le nouveau prix recommandé
      const recommendedPrice = marketData.resalePrice * applicableRule.priceAdjustmentFactor;

      res.json({
        message: "Règle appliquée avec succès",
        appliedRule: applicableRule,
        currentPrice: marketData.resalePrice,
        recommendedPrice: Math.round(recommendedPrice * 100) / 100,
        adjustmentFactor: applicableRule.priceAdjustmentFactor,
        sellThroughRate,
        daysInStock: marketData.daysInStock
      });

    } catch (error: any) {
      console.error('Erreur lors de l\'application des règles:', error);
      res.status(500).json({ 
        message: "Erreur lors de l'application des règles",
        error: error.message 
      });
    }
  });

  // Route pour récupérer les marques et modèles disponibles
  app.get('/api/devices/brands-models', async (req: Request, res: Response) => {
    try {
      const devicePricing = await pricingService.getAllDevicePricing();
      
      // Grouper par marque et modèle
      const brandsModels: { [brand: string]: string[] } = {};
      
      devicePricing.forEach(device => {
        if (!brandsModels[device.brand]) {
          brandsModels[device.brand] = [];
        }
        if (!brandsModels[device.brand].includes(device.model)) {
          brandsModels[device.brand].push(device.model);
        }
      });
      
      // Trier les marques et modèles
      Object.keys(brandsModels).forEach(brand => {
        brandsModels[brand].sort();
      });
      
      console.log('📱 Marques et modèles disponibles:', brandsModels);
      res.status(200).json(brandsModels);
    } catch (error) {
      console.error('Erreur récupération marques/modèles:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération des marques et modèles' });
    }
  });

  // Route pour l'estimation rapide
  app.post('/api/quick-estimate', authenticate, async (req: Request, res: Response) => {
    try {
      const { model, capacity, batteryHealth } = req.body;
      
      if (!model || !capacity || !batteryHealth) {
        return res.status(400).json({ message: 'Modèle, capacité et état batterie requis' });
      }

      console.log(`🧮 Estimation rapide pour: ${model} ${capacity}, batterie: ${batteryHealth}%`);

      // Récupérer les prix de base pour le modèle
      const devicePricing = await pricingService.getAllDevicePricing();
      console.log(`📋 Total appareils en base: ${devicePricing.length}`);
      
      const matchingDevice = devicePricing.find(device => 
        device.model.toLowerCase().includes(model.toLowerCase())
      );
      console.log(`🔍 Appareil trouvé:`, matchingDevice ? {
        id: matchingDevice.id,
        model: matchingDevice.model,
        basePrice: matchingDevice.basePrice,
        storageUpcharges: matchingDevice.storageUpcharges
      } : 'Aucun');

      if (!matchingDevice) {
        console.log(`❌ Modèles disponibles:`, devicePricing.map(d => d.model));
        return res.status(404).json({ 
          message: 'Modèle non trouvé dans la base de données' 
        });
      }

      // Prix de base + supplément capacité
      let basePrice = matchingDevice.basePrice;
      console.log(`💰 Prix de base initial: ${basePrice}€`);
      
      if (matchingDevice.storageUpcharges && matchingDevice.storageUpcharges[capacity]) {
        const storageUpcharge = matchingDevice.storageUpcharges[capacity];
        basePrice += storageUpcharge;
        console.log(`💾 Supplément ${capacity}: +${storageUpcharge}€`);
      } else {
        console.log(`💾 Aucun supplément pour ${capacity}`);
      }
      console.log(`💰 Prix total après capacité: ${basePrice}€`);

      // Récupérer les décotes par grade
      const gradeDiscounts = await pricingService.getAllGradeDiscounts();
      const screenGrades = gradeDiscounts.filter(g => g.type === 'ecran');

      // Calculer les facteurs de batterie
      const batteryFactor = batteryHealth >= 80 ? 1.0 : 
                           batteryHealth >= 70 ? 0.95 : 
                           batteryHealth >= 60 ? 0.90 : 0.85;

      // Calculer les prix par grade
      const gradeAPlus = screenGrades.find(g => g.grade === 'A+');
      const gradeA = screenGrades.find(g => g.grade === 'A');
      const gradeB = screenGrades.find(g => g.grade === 'B');
      const gradeC = screenGrades.find(g => g.grade === 'C');

      const estimate = {
        gradeAPlus: Math.round(basePrice * (1 - (gradeAPlus?.discountPercentage || 0) / 100) * batteryFactor),
        gradeA: Math.round(basePrice * (1 - (gradeA?.discountPercentage || 0.05) / 100) * batteryFactor),
        gradeB: Math.round(basePrice * (1 - (gradeB?.discountPercentage || 0.15) / 100) * batteryFactor),
        gradeC: Math.round(basePrice * (1 - (gradeC?.discountPercentage || 0.25) / 100) * batteryFactor)
      };

      console.log(`💰 Estimation calculée:`, estimate);

      res.status(200).json({
        success: true,
        estimate,
        basePrice,
        batteryFactor,
        device: matchingDevice.model
      });

    } catch (error: any) {
      console.error('Erreur lors de l\'estimation rapide:', error);
      res.status(500).json({ 
        message: 'Erreur lors du calcul de l\'estimation',
        error: error.message 
      });
    }
  });

  // Routes pour la gestion des configurations de prompts (admin seulement)
  
  // Récupérer toutes les configurations de prompts
  app.get('/api/admin/prompt-configs', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const configs = await storage.getAllPromptConfigs();
      res.status(200).json(configs);
    } catch (error: any) {
      console.error('Erreur récupération configurations prompts:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération des configurations' });
    }
  });

  // Récupérer la configuration de prompt active
  app.get('/api/admin/prompt-configs/active', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const activeConfig = await storage.getActivePromptConfig();
      if (!activeConfig) {
        return res.status(404).json({ message: 'Aucune configuration active trouvée' });
      }
      res.status(200).json(activeConfig);
    } catch (error: any) {
      console.error('Erreur récupération configuration active:', error);
      res.status(500).json({ message: 'Erreur lors de la récupération de la configuration active' });
    }
  });

  // Créer une nouvelle configuration de prompt
  app.post('/api/admin/prompt-configs', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const { name, prompt, isActive, pricingConditions, gradeMapping } = req.body;
      
      if (!name || !prompt) {
        return res.status(400).json({ message: 'Nom et prompt requis' });
      }

      const newConfig = await storage.createPromptConfig({
        name,
        prompt,
        isActive: Boolean(isActive),
        pricingConditions: pricingConditions || [],
        gradeMapping: gradeMapping || {}
      });

      console.log(`✅ Nouvelle configuration de prompt créée: ${newConfig.name}`);
      res.status(201).json(newConfig);
    } catch (error: any) {
      console.error('Erreur création configuration prompt:', error);
      res.status(500).json({ message: 'Erreur lors de la création de la configuration' });
    }
  });

  // Mettre à jour une configuration de prompt
  app.put('/api/admin/prompt-configs/:id', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const configId = parseInt(req.params.id);
      const { name, prompt, isActive, pricingConditions, gradeMapping } = req.body;
      
      const updatedConfig = await storage.updatePromptConfig(configId, {
        name,
        prompt,
        isActive: Boolean(isActive),
        pricingConditions: pricingConditions || [],
        gradeMapping: gradeMapping || {}
      });

      if (!updatedConfig) {
        return res.status(404).json({ message: 'Configuration non trouvée' });
      }

      console.log(`✅ Configuration de prompt mise à jour: ${updatedConfig.name}`);
      res.status(200).json(updatedConfig);
    } catch (error: any) {
      console.error('Erreur mise à jour configuration prompt:', error);
      res.status(500).json({ message: 'Erreur lors de la mise à jour de la configuration' });
    }
  });

  // Supprimer une configuration de prompt
  app.delete('/api/admin/prompt-configs/:id', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const configId = parseInt(req.params.id);
      const success = await storage.deletePromptConfig(configId);
      
      if (!success) {
        return res.status(404).json({ message: 'Configuration non trouvée' });
      }

      console.log(`✅ Configuration de prompt supprimée: ID ${configId}`);
      res.status(200).json({ message: 'Configuration supprimée avec succès' });
    } catch (error: any) {
      console.error('Erreur suppression configuration prompt:', error);
      res.status(500).json({ message: 'Erreur lors de la suppression de la configuration' });
    }
  });

  // Tester une configuration de prompt avec une image
  app.post('/api/admin/prompt-configs/:id/test', authenticate, authorize(['admin']), upload.single('image'), async (req: Request, res: Response) => {
    try {
      const configId = parseInt(req.params.id);
      const uploadedFile = req.file;
      
      if (!uploadedFile) {
        return res.status(400).json({ message: 'Image requise pour le test' });
      }

      // Récupérer la configuration de prompt
      const promptConfig = await storage.getPromptConfig(configId);
      if (!promptConfig) {
        return res.status(404).json({ message: 'Configuration de prompt non trouvée' });
      }

      console.log(`🧪 Test du prompt "${promptConfig.name}" avec image: ${uploadedFile.filename}`);

      // Analyser l'image avec le prompt spécifique
      const analysisResult = await geminiService.analyzeImage(uploadedFile.path, promptConfig.prompt);
      
      // Nettoyer le fichier temporaire
      try {
        if (fs.existsSync(uploadedFile.path)) {
          fs.unlinkSync(uploadedFile.path);
        }
      } catch (cleanupError) {
        console.warn('Erreur lors du nettoyage du fichier temporaire:', cleanupError);
      }

      console.log(`✅ Test du prompt réussi pour "${promptConfig.name}"`);
      res.status(200).json({
        success: true,
        promptName: promptConfig.name,
        result: analysisResult,
        timestamp: new Date().toISOString()
      });
    } catch (error: any) {
      console.error('Erreur test configuration prompt:', error);
      res.status(500).json({ message: 'Erreur lors du test de la configuration: ' + error.message });
    }
  });

  // Ajouter les routes de configuration des paramètres de pricing
  import('./pricing-parameters-routes.js')
    .then(module => {
      app.use('/api/pricing-parameters', module.pricingParametersRouter);
      console.log('Routes de configuration des paramètres de pricing initialisées');
    })
    .catch(err => {
      console.error('Erreur lors du chargement des routes de pricing-parameters:', err);
    });

  // Ajouter les routes de règles de pricing simples
  import('./simple-pricing-rules-routes.js')
    .then(module => {
      app.use('/api/admin/pricing-rules', module.simplePricingRulesRouter);
      console.log('Routes des règles de pricing simples initialisées');
    })
    .catch(err => {
      console.error('Erreur lors du chargement des routes simple-pricing-rules:', err);
    });

  // Ajouter les routes de vérification iCloud
  import('./icloud-routes.js')
    .then(module => {
      module.setupiCloudRoutes(app);
      console.log('Routes de vérification iCloud initialisées');
    })
    .catch(err => {
      console.error('Erreur lors du chargement des routes iCloud:', err);
    });

  // Helper function to determine repair status
  function determineRepairStatus(tradeIn: any): 'pending' | 'in_progress' | 'waiting_parts' | 'completed' {
    if (!tradeIn.needsRepair) return 'completed';
    if (tradeIn.repairCost && tradeIn.repairDetails) return 'in_progress';
    return 'pending';
  }

  // GET /api/admin/repairs/trade-ins - Get trade-ins that need repairs
  app.get('/api/admin/repairs/trade-ins', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const allTradeIns = await storage.getAllTradeIns();
      
      // Filter trade-ins that need repairs
      const repairsNeeded = allTradeIns
        .filter(tradeIn => tradeIn.needsRepair)
        .map(tradeIn => ({
          tradeInId: tradeIn.id,
          deviceType: tradeIn.deviceType,
          deviceModel: tradeIn.deviceModel,
          deviceStorage: tradeIn.deviceStorage,
          status: tradeIn.status,
          needsRepair: tradeIn.needsRepair,
          repairDetails: tradeIn.repairDetails,
          repairCost: tradeIn.repairCost,
          evaluationValue: tradeIn.evaluationValue,
          createdAt: tradeIn.createdAt?.toISOString() || new Date().toISOString(),
          updatedAt: tradeIn.updatedAt?.toISOString() || new Date().toISOString(),
          diagnosisPhase: 'warehouse' as const,
          components: [],
          repairStatus: determineRepairStatus(tradeIn),
          repairPhotos: [],
          warehouseDiagnosis: null
        }));

      console.log(`[Admin-Repairs] Found ${repairsNeeded.length} trade-ins needing repairs`);
      res.status(200).json(repairsNeeded);
    } catch (error) {
      console.error('[Admin-Repairs] Error fetching repair trade-ins:', error);
      res.status(500).json({ message: 'Failed to fetch repair trade-ins' });
    }
  });

  // PATCH /api/admin/repairs/trade-ins/:id - Update repair information
  app.patch('/api/admin/repairs/trade-ins/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.id);
      const { repairDetails, repairCost, warehouseDiagnosis, repairPhotos, components, repairStatus } = req.body;
      
      // Récupérer l'état actuel du trade-in pour détecter les changements de statut
      const currentTradeIn = await storage.getTradeIn(tradeInId);
      if (!currentTradeIn) {
        return res.status(404).json({ message: 'Trade-in not found' });
      }

      const updateData: any = {};
      if (repairDetails !== undefined) updateData.repairDetails = repairDetails;
      if (repairCost !== undefined) updateData.repairCost = repairCost;
      if (components !== undefined) updateData.repairComponents = components;
      if (repairStatus !== undefined) updateData.repairStatus = repairStatus;
      
      // Détecter si la réparation est terminée (changement vers 'completed')
      const repairCompleted = repairStatus === 'completed' && currentTradeIn.repairStatus !== 'completed';

      // Mettre à jour les informations de réparation
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, updateData);
      
      if (!updatedTradeIn) {
        return res.status(404).json({ message: 'Failed to update trade-in' });
      }

      // Si la réparation vient d'être terminée, décrémenter l'inventaire des composants utilisés
      let inventoryAlerts: Array<{componentName: string, newQuantity: number, minStock: number, status: 'low' | 'out'}> = [];
      
      if (repairCompleted && (components || updatedTradeIn.repairComponents)) {
        try {
          const usedComponents = components || updatedTradeIn.repairComponents;
          
          if (Array.isArray(usedComponents) && usedComponents.length > 0) {
            console.log(`[Inventory] Processing component usage for completed repair ${tradeInId}`);
            
            // Charger l'inventaire une seule fois pour optimiser les performances
            const inventoryComponents = await storage.getAllComponentInventory();
            
            // Fonction pour normaliser les noms (supprimer accents, espaces, etc.)
            const normalizeName = (name: string): string => {
              return name.toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '') // Supprimer les accents
                .replace(/[^a-z0-9]/g, '') // Garder seulement les lettres et chiffres
                .trim();
            };
            
            // Système d'alias global pour un matching déterministe
            const globalAliases: Record<string, string[]> = {
              'ecran': ['display', 'screen', 'ecranretina', 'lcd', 'oled', 'retina'],
              'batterie': ['battery', 'pile', 'accu', 'accumulator'],
              'camera': ['appareilphoto', 'capteur', 'caméra', 'sensor', 'cam'],
              'hautparleur': ['speaker', 'son', 'audio', 'haut-parleur', 'enceinte'],
              'microphone': ['micro', 'mic'],
              'connecteurdecharge': ['portdecharge', 'charging', 'chargeur', 'connecteur-de-charge', 'port-de-charge'],
              'boutonphysique': ['bouton', 'button', 'btn', 'boutons-physiques'],
              'wifi': ['bluetooth', 'connectivite', 'connectivity', 'network', 'reseau'],
              'chassis': ['coque', 'back', 'boitier', 'cadre']
            };
            
            // Créer une map d'inventaire avec correspondances déterministes  
            const inventoryLookup = new Map<string, typeof inventoryComponents[0]>();
            const aliasLookup = new Map<string, typeof inventoryComponents[0]>();
            
            // Phase 1: Correspondances exactes normalisées
            inventoryComponents.forEach(comp => {
              const normalizedName = normalizeName(comp.componentName);
              inventoryLookup.set(normalizedName, comp);
            });
            
            // Phase 2: Correspondances par alias
            inventoryComponents.forEach(comp => {
              const normalizedName = normalizeName(comp.componentName);
              
              // Chercher dans les alias globaux
              for (const [canonical, aliases] of Object.entries(globalAliases)) {
                // Si le nom normalisé correspond au canonical ou à un alias
                if (normalizedName.includes(canonical) || aliases.some(alias => normalizedName.includes(alias))) {
                  // Ajouter tous les aliases vers ce composant
                  aliasLookup.set(canonical, comp);
                  aliases.forEach(alias => aliasLookup.set(alias, comp));
                }
              }
            });

            // Fonction de résolution de composant avec stratégie déterministe
            const findInventoryComponent = (usedComponentName: string) => {
              const normalizedUsedName = normalizeName(usedComponentName);
              
              // 1. Correspondance exacte normalisée
              let match = inventoryLookup.get(normalizedUsedName);
              if (match) {
                return { component: match, matchType: 'exact' };
              }
              
              // 2. Correspondance par alias
              match = aliasLookup.get(normalizedUsedName);
              if (match) {
                return { component: match, matchType: 'alias' };
              }
              
              // 3. Correspondance partielle conservative (substring sur les noms normalisés)
              for (const [key, comp] of inventoryLookup.entries()) {
                if (key.length >= 3 && normalizedUsedName.length >= 3) {
                  if (key.includes(normalizedUsedName) || normalizedUsedName.includes(key)) {
                    return { component: comp, matchType: 'partial' };
                  }
                }
              }
              
              return null;
            };

            // Traitement des composants utilisés dans la réparation
            const processedComponents: Array<{
              usedName: string;
              inventoryId?: number;
              inventoryName?: string;
              matchType?: string;
              decrementResult?: { newQuantity: number; minStock: number; status: 'low' | 'out' | 'ok' };
              error?: string;
            }> = [];

            for (const usedComponent of usedComponents) {
              const componentName = usedComponent.name;
              
              if (!componentName) {
                processedComponents.push({
                  usedName: 'unknown',
                  error: 'Component without name'
                });
                continue;
              }

              const result = findInventoryComponent(componentName);
              
              if (!result) {
                processedComponents.push({
                  usedName: componentName,
                  error: 'Component not found in inventory'
                });
                console.warn(`[Inventory] Component not found: ${componentName}`);
                continue;
              }

              const { component: inventoryComponent, matchType } = result;
              
              try {
                // Décrémenter le stock de façon atomique
                if (inventoryComponent.quantityAvailable > 0) {
                  const newQuantityAvailable = inventoryComponent.quantityAvailable - 1;
                  
                  await storage.updateComponentInventory(inventoryComponent.id, {
                    quantityAvailable: newQuantityAvailable
                  });

                  const minStock = inventoryComponent.minStock || 5;
                  let status: 'low' | 'out' | 'ok' = 'ok';
                  
                  if (newQuantityAvailable === 0) {
                    status = 'out';
                  } else if (newQuantityAvailable <= minStock) {
                    status = 'low';
                  }
                  
                  // Ajouter aux alertes si nécessaire
                  if (status !== 'ok') {
                    inventoryAlerts.push({
                      componentName: inventoryComponent.componentName,
                      newQuantity: newQuantityAvailable,
                      minStock: minStock,
                      status
                    });
                  }

                  processedComponents.push({
                    usedName: componentName,
                    inventoryId: inventoryComponent.id,
                    inventoryName: inventoryComponent.componentName,
                    matchType,
                    decrementResult: { newQuantity: newQuantityAvailable, minStock, status }
                  });

                  console.log(`[Inventory] Decremented ${componentName} -> ${inventoryComponent.componentName} (ID: ${inventoryComponent.id}, ${matchType}): ${inventoryComponent.quantityAvailable} -> ${newQuantityAvailable} [${status}]`);
                } else {
                  // Stock déjà à zéro
                  inventoryAlerts.push({
                    componentName: inventoryComponent.componentName,
                    newQuantity: 0,
                    minStock: inventoryComponent.minStock || 5,
                    status: 'out'
                  });

                  processedComponents.push({
                    usedName: componentName,
                    inventoryId: inventoryComponent.id,
                    inventoryName: inventoryComponent.componentName,
                    matchType,
                    error: 'No stock available'
                  });

                  console.warn(`[Inventory] No stock for ${componentName} -> ${inventoryComponent.componentName} (ID: ${inventoryComponent.id})`);
                }
              } catch (updateError) {
                processedComponents.push({
                  usedName: componentName,
                  inventoryId: inventoryComponent.id,
                  inventoryName: inventoryComponent.componentName,
                  matchType,
                  error: `Update failed: ${updateError}`
                });
                console.error(`[Inventory] Failed to update ${inventoryComponent.componentName}:`, updateError);
              }
            }

            // Log détaillé du traitement pour audit
            console.log(`[Inventory-Audit] Repair ${tradeInId} completed - Processed ${processedComponents.length} components:`, 
              JSON.stringify(processedComponents, null, 2));
            

            // Créer une notification pour les alertes de stock faible
            if (inventoryAlerts.length > 0) {
              const alertMessage = inventoryAlerts.map(alert => 
                `${alert.componentName}: ${alert.newQuantity} unités (min: ${alert.minStock})`
              ).join(', ');
              
              try {
                // Envoyer une notification Slack pour alerter les administrateurs
                await slackService.sendMessage(`🚨 **Alerte Stock Faible** - Réparation #${tradeInId} terminée\n\nComposants à restockage: ${alertMessage}`, 'alerts');
              } catch (slackError) {
                console.warn('[Inventory] Failed to send Slack alert:', slackError);
              }
            }
          }
        } catch (inventoryError) {
          // Log l'erreur mais ne pas faire échouer la réparation
          console.error('[Inventory] Error updating component inventory:', inventoryError);
          // Continuer sans faire échouer la réparation
        }
      }

      console.log(`[Admin-Repairs] Updated repair info for trade-in ${tradeInId} ${repairCompleted ? '(COMPLETED - Inventory updated)' : ''}`);
      
      // Inclure les alertes d'inventaire dans la réponse si la réparation est terminée
      const response = repairCompleted && inventoryAlerts.length > 0 
        ? { ...updatedTradeIn, inventoryAlerts } 
        : updatedTradeIn;
        
      res.status(200).json(response);
    } catch (error) {
      console.error('[Admin-Repairs] Error updating repair info:', error);
      res.status(500).json({ message: 'Failed to update repair information' });
    }
  });
  
  // GET /api/admin/repairs-logistics - Mock data (keep for backward compatibility)
  app.get('/api/admin/repairs-logistics', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    res.status(200).json([]);
  });

  // ==========================================
  // COMPONENT INVENTORY ROUTES
  // ==========================================

  // GET /api/admin/components - Get all components with filtering
  app.get('/api/admin/components', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const { category, componentType, isActive, lowStock } = req.query;
      
      let components = await storage.getAllComponentInventory();
      
      // Apply filters
      if (category) {
        components = components.filter(comp => comp.category === category);
      }
      if (componentType) {
        components = components.filter(comp => comp.componentType === componentType);
      }
      if (isActive !== undefined) {
        const activeFilter = isActive === 'true';
        components = components.filter(comp => comp.isActive === activeFilter);
      }
      if (lowStock === 'true') {
        components = components.filter(comp => comp.quantityAvailable <= (comp.minStock || 5));
      }
      
      res.status(200).json(components);
    } catch (error) {
      console.error('[Components] Error fetching components:', error);
      res.status(500).json({ message: 'Failed to fetch components' });
    }
  });

  // GET /api/admin/components/:id - Get specific component
  app.get('/api/admin/components/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const componentId = parseInt(req.params.id);
      if (isNaN(componentId)) {
        return res.status(400).json({ message: 'Invalid component ID' });
      }
      
      const component = await storage.getComponentInventory(componentId);
      if (!component) {
        return res.status(404).json({ message: 'Component not found' });
      }
      
      res.status(200).json(component);
    } catch (error) {
      console.error('[Components] Error fetching component:', error);
      res.status(500).json({ message: 'Failed to fetch component' });
    }
  });

  // POST /api/admin/components - Create new component
  app.post('/api/admin/components', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const componentData = insertComponentInventorySchema.parse(req.body);
      const newComponent = await storage.createComponentInventory(componentData);
      
      console.log(`[Components] Created component: ${newComponent.componentName}`);
      res.status(201).json(newComponent);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid component data', errors: error.errors });
      } else {
        console.error('[Components] Error creating component:', error);
        res.status(500).json({ message: 'Failed to create component' });
      }
    }
  });

  // PUT /api/admin/components/:id - Update component
  app.put('/api/admin/components/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const componentId = parseInt(req.params.id);
      if (isNaN(componentId)) {
        return res.status(400).json({ message: 'Invalid component ID' });
      }
      
      const updateData = insertComponentInventorySchema.partial().parse(req.body);
      const updatedComponent = await storage.updateComponentInventory(componentId, updateData);
      
      if (!updatedComponent) {
        return res.status(404).json({ message: 'Component not found' });
      }
      
      console.log(`[Components] Updated component: ${updatedComponent.componentName}`);
      res.status(200).json(updatedComponent);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({ message: 'Invalid component data', errors: error.errors });
      } else {
        console.error('[Components] Error updating component:', error);
        res.status(500).json({ message: 'Failed to update component' });
      }
    }
  });

  // PATCH /api/admin/components/:id/stock - Update stock levels
  app.patch('/api/admin/components/:id/stock', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const componentId = parseInt(req.params.id);
      if (isNaN(componentId)) {
        return res.status(400).json({ message: 'Invalid component ID' });
      }
      
      const { quantity, quantityAvailable, operation } = req.body;
      
      const component = await storage.getComponentInventory(componentId);
      if (!component) {
        return res.status(404).json({ message: 'Component not found' });
      }
      
      let newQuantity = component.quantity;
      let newQuantityAvailable = component.quantityAvailable;
      
      if (operation === 'restock') {
        newQuantity += quantity || 0;
        newQuantityAvailable += quantity || 0;
      } else if (operation === 'consume') {
        newQuantityAvailable = Math.max(0, newQuantityAvailable - (quantity || 0));
      } else {
        // Direct update
        if (quantity !== undefined) newQuantity = quantity;
        if (quantityAvailable !== undefined) newQuantityAvailable = quantityAvailable;
      }
      
      const updateData = {
        quantity: newQuantity,
        quantityAvailable: newQuantityAvailable,
        lastRestockDate: operation === 'restock' ? new Date() : component.lastRestockDate
      };
      
      const updatedComponent = await storage.updateComponentInventory(componentId, updateData);
      
      console.log(`[Components] Updated stock for ${component.componentName}: ${newQuantityAvailable} available`);
      res.status(200).json(updatedComponent);
    } catch (error) {
      console.error('[Components] Error updating stock:', error);
      res.status(500).json({ message: 'Failed to update stock' });
    }
  });

  // DELETE /api/admin/components/:id - Delete component
  app.delete('/api/admin/components/:id', authenticate, authorize(['admin']), async (req: Request, res: Response) => {
    try {
      const componentId = parseInt(req.params.id);
      if (isNaN(componentId)) {
        return res.status(400).json({ message: 'Invalid component ID' });
      }
      
      const deleted = await storage.deleteComponentInventory(componentId);
      if (!deleted) {
        return res.status(404).json({ message: 'Component not found' });
      }
      
      console.log(`[Components] Deleted component ID: ${componentId}`);
      res.status(200).json({ message: 'Component deleted successfully' });
    } catch (error) {
      console.error('[Components] Error deleting component:', error);
      res.status(500).json({ message: 'Failed to delete component' });
    }
  });

  // GET /api/admin/components/stats - Get inventory statistics
  app.get('/api/admin/components/stats', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const components = await storage.getAllComponentInventory();
      
      const stats = {
        total: components.length,
        active: components.filter(c => c.isActive).length,
        lowStock: components.filter(c => c.quantityAvailable <= (c.minStock || 5)).length,
        outOfStock: components.filter(c => c.quantityAvailable === 0).length,
        totalValue: components.reduce((sum, c) => sum + (c.unitCost * c.quantityAvailable), 0),
        byCategory: {} as Record<string, number>,
        byComponentType: {} as Record<string, number>,
        totalCarbonFootprint: components.reduce((sum, c) => sum + ((c.carbonFootprint || 0) * c.quantityAvailable), 0)
      };
      
      // Group by category
      components.forEach(comp => {
        stats.byCategory[comp.category] = (stats.byCategory[comp.category] || 0) + 1;
        stats.byComponentType[comp.componentType] = (stats.byComponentType[comp.componentType] || 0) + 1;
      });
      
      res.status(200).json(stats);
    } catch (error) {
      console.error('[Components] Error fetching stats:', error);
      res.status(500).json({ message: 'Failed to fetch component statistics' });
    }
  });

  // GET /api/admin/components/compatible/:model - Get components compatible with a device model
  app.get('/api/admin/components/compatible/:model', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const deviceModel = req.params.model;
      const components = await storage.getAllComponentInventory();
      
      const compatibleComponents = components.filter(comp => {
        if (!comp.compatibleModels || !Array.isArray(comp.compatibleModels)) return false;
        return comp.compatibleModels.some((model: string) => 
          model.toLowerCase().includes(deviceModel.toLowerCase()) ||
          deviceModel.toLowerCase().includes(model.toLowerCase())
        );
      });
      
      res.status(200).json(compatibleComponents);
    } catch (error) {
      console.error('[Components] Error fetching compatible components:', error);
      res.status(500).json({ message: 'Failed to fetch compatible components' });
    }
  });

  return httpServer;
}
