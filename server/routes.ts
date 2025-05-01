import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import multer from "multer";
import path from "path";
import fs from "fs";
import { tmpdir } from "os";
import { v4 as uuidv4 } from "uuid";
import session from "express-session";
import MemoryStore from "memorystore";
import { authenticate, authorize, loginUser, registerUser, currentUser } from "./auth";
import { processImage, extractDeviceInfo, estimateTradeInValue } from "./ocr";
import { generateTradeInDocument } from "./pdf-generator";
import { analyzeDeviceCondition, calculateTradeInValue, generateDeviceDescription } from "./openai";
import { 
  insertTradeInSchema, 
  insertSupportTicketSchema, 
  insertNotificationSchema,
  insertDevicePricingSchema,
  insertRepairCostsSchema,
  insertGradeDiscountSchema 
} from "@shared/schema";
import { notificationService } from "./notification-service";
import { pricingService } from "./pricing-service";
import { WebSocketServer } from "ws";
import { ZodError } from "zod";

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

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup session middleware
  const SessionStore = MemoryStore(session);
  app.use(session({
    secret: process.env.SESSION_SECRET || 'tradein-evaluation-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { 
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    },
    store: new SessionStore({
      checkPeriod: 86400000 // prune expired entries every 24h
    })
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
      res.status(400).json({ message: error.message });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const user = await loginUser(req.body);
      // Set user in session
      req.session.userId = user.id;
      req.session.user = user;
      
      res.status(200).json(user);
    } catch (error) {
      res.status(401).json({ message: error.message });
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
      
      const updatedTradeIn = await storage.updateTradeIn(tradeInId, req.body);
      res.status(200).json(updatedTradeIn);
    } catch (error) {
      res.status(500).json({ message: error.message });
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
      
      // Process image with OCR
      const ocrText = await processImage(imageBuffer);
      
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
      
      // Generate PDF document
      const pdfBuffer = await generateTradeInDocument(tradeIn, user);
      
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

  // Routes pour la gestion des prix (pour les utilisateurs medium/admin)
  
  // Récupérer tous les prix des appareils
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
  
  // Mettre à jour les prix des appareils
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
      res.status(200).json(repairs);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Obtenir un coût de réparation spécifique
  app.get('/api/pricing/repairs/:id', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const repair = await pricingService.getRepairCostsById(id);
      
      if (!repair) {
        return res.status(404).json({ message: 'Coût de réparation non trouvé' });
      }
      
      res.status(200).json(repair);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Mettre à jour les coûts de réparation
  app.put('/api/pricing/repairs', authenticate, authorize(['admin', 'mid_admin']), async (req: Request, res: Response) => {
    try {
      const repairData = req.body;
      
      // Validation des données
      repairData.forEach((item: any) => {
        insertRepairCostsSchema.parse(item);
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
  
  // Create HTTP server and setup WebSockets
  const httpServer = createServer(app);
  
  // Initialize the notification service
  notificationService.initialize(httpServer);
  
  return httpServer;
}
