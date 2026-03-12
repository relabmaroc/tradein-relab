import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import cors from "cors";
import { stripeWebhookRouter } from "./webhooks/stripe";
import { storage } from "./storage";

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Server] Unhandled promise rejection (non-fatal):', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught exception (non-fatal):', err.message);
});

const app = express();

// IMPORTANT: Configure Express to trust Replit's proxy for secure cookies
// Must be set BEFORE session middleware is initialized
app.set('trust proxy', 1);

// Stripe webhook must be registered BEFORE express.json() to access raw body
app.use("/api/webhooks", stripeWebhookRouter);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Configuration CORS avec support des credentials
// En développement Replit, l'origine peut varier donc on accepte toutes les origines .replit.dev
app.use(cors({
  origin: (origin, callback) => {
    // Permettre les requêtes sans origine (Postman, curl, etc.) et les domaines Replit
    if (!origin || origin.includes('.replit.dev') || origin.includes('localhost')) {
      callback(null, true);
    } else {
      callback(null, true); // En dev, on accepte tout pour l'instant
    }
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Initialiser les configurations essentielles avant de démarrer le serveur
  try {
    await storage.initEssentialConfigs();
  } catch (err) {
    console.error('[Server] DB init failed, server will still start:', (err as Error)?.message ?? err);
  }
  
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Middleware d\'erreur a capturé:', err);
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    // Ne pas exécuter throw après avoir répondu
    res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
