import type { Express, Request, Response } from "express";
import { storage } from "./storage";
import { authenticate, authorize } from "./auth";
import { z } from "zod";
import {
  repairOrderInsertSchema,
  repairOrderPartInsertSchema,
  externalRepairInsertSchema,
  dataWipeProofInsertSchema,
  repairDocumentInsertSchema,
  repairUpdateInsertSchema
} from "@shared/schema";
import {
  RepairStatus,
  isValidTransition,
  isValidStatus,
  canPerformAction
} from "./repair-state-machine";

// Feature flag check
const isRepairsV1Enabled = () => process.env.FEATURE_REPAIRS_V1 === "true";

// Middleware pour dry-run
const dryRunMiddleware = (req: Request, res: Response, next: Function) => {
  req.dryRun = req.headers["x-dry-run"] === "1";
  next();
};

// Schéma de validation pour la transition avec enum
const transitionSchema = z.object({
  toStatus: z.enum([
    RepairStatus.RECEIVED,
    RepairStatus.DIAGNOSIS,
    RepairStatus.NO_ISSUE_VERIFY,
    RepairStatus.DATA_WIPE,
    RepairStatus.CLEANING,
    RepairStatus.PACKAGING,
    RepairStatus.READY_FOR_SALE,
    RepairStatus.NEEDS_REPAIR,
    RepairStatus.INTERNAL_IN_PROGRESS,
    RepairStatus.EXTERNAL_QUOTED,
    RepairStatus.EXTERNAL_AWAIT_APPROVAL,
    RepairStatus.EXTERNAL_IN_PROGRESS,
    RepairStatus.QA_CHECK,
    RepairStatus.CLOSED,
    RepairStatus.CANCELLED,
  ]),
  message: z.string().optional(),
  meta: z.any().optional(),
});

// Schéma pour assignation interne
const assignInternalSchema = z.object({
  parts: z.array(z.object({
    partCatalogId: z.number(),
    quantity: z.number(),
    origin: z.enum(["NEW", "REFURBISHED", "CANNIBALIZED"]),
  })),
  warehouseId: z.number(),
});

// Schéma pour réparation externe
const requestExternalSchema = z.object({
  vendorId: z.number(),
  estimatedCost: z.number().optional(),
  notes: z.string().optional(),
});

// Schéma pour validation manager
const approveExternalSchema = z.object({
  approve: z.boolean(),
  rejectionReason: z.string().optional(),
});

export function setupRepairRoutes(app: Express) {
  // POST /api/v1/repairs - Créer un ordre de réparation depuis un trade-in
  app.post("/api/v1/repairs", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const { tradeInId, priority, notes } = repairOrderInsertSchema.parse(req.body);

      // Vérifier que le trade-in existe
      const tradeIn = await storage.getTradeInById(tradeInId);
      if (!tradeIn) {
        return res.status(404).json({ message: "Trade-in non trouvé" });
      }

      // Créer l'ordre de réparation
      const repairOrder = await storage.createRepairOrder({
        tradeInId,
        status: "RECEIVED",
        priority: priority || "MEDIUM",
        notes,
        totalCost: 0,
      });

      // Créer le premier update dans la timeline
      await storage.createRepairUpdate({
        repairOrderId: repairOrder.id,
        toStatus: "RECEIVED",
        message: "Ordre de réparation créé",
        createdBy: req.user?.id,
      });

      res.status(201).json(repairOrder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur création repair order:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs/:id/transition - Changer le statut
  app.post("/api/v1/repairs/:id/transition", authenticate, authorize(["admin", "manager"]), dryRunMiddleware, async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { toStatus, message, meta } = transitionSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Valider la transition
      if (!isValidTransition(repairOrder.status, toStatus)) {
        return res.status(400).json({
          message: `Transition invalide de ${repairOrder.status} vers ${toStatus}`,
          currentStatus: repairOrder.status,
          requestedStatus: toStatus,
        });
      }

      if (req.dryRun) {
        return res.json({
          dryRun: true,
          wouldTransition: {
            from: repairOrder.status,
            to: toStatus,
          },
          valid: true,
        });
      }

      // Mettre à jour le statut
      const updated = await storage.updateRepairOrder(repairOrderId, {
        status: toStatus,
      });

      // Créer l'entrée dans la timeline
      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: repairOrder.status,
        toStatus,
        message,
        meta,
        createdBy: req.user?.id,
      });

      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur transition:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs/:id/assign-internal - Assigner réparation interne avec réservation de pièces
  app.post("/api/v1/repairs/:id/assign-internal", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { parts, warehouseId } = assignInternalSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Vérifier précondition du workflow
      if (!canPerformAction(repairOrder.status, 'ASSIGN_INTERNAL')) {
        return res.status(400).json({
          message: `Impossible d'assigner une réparation interne avec le statut ${repairOrder.status}. Statut requis: NEEDS_REPAIR`,
          currentStatus: repairOrder.status,
        });
      }

      // Vérifier la disponibilité et réserver les pièces
      let totalCost = 0;
      const reservedParts = [];

      for (const part of parts) {
        // Vérifier le stock
        const stockItem = await storage.getStockItemByPartAndWarehouse(part.partCatalogId, warehouseId);
        if (!stockItem) {
          return res.status(409).json({
            message: `Pièce ${part.partCatalogId} non disponible dans l'entrepôt ${warehouseId}`,
          });
        }

        const availableQty = stockItem.quantity - stockItem.reserved;
        if (availableQty < part.quantity) {
          return res.status(409).json({
            message: `Stock insuffisant pour la pièce ${part.partCatalogId}. Disponible: ${availableQty}, Requis: ${part.quantity}`,
          });
        }

        // Réserver la pièce
        await storage.reserveStock(stockItem.id, part.quantity);

        // Récupérer le prix de la pièce
        const partCatalog = await storage.getPartCatalogById(part.partCatalogId);
        const unitCost = partCatalog?.unitPrice || 0;
        totalCost += unitCost * part.quantity;

        // Créer l'entrée RepairOrderPart
        const repairPart = await storage.createRepairOrderPart({
          repairOrderId,
          partCatalogId: part.partCatalogId,
          stockItemId: stockItem.id,
          quantity: part.quantity,
          origin: part.origin,
          unitCost,
          status: "RESERVED",
        });

        reservedParts.push(repairPart);
      }

      // Mettre à jour l'ordre de réparation
      const updated = await storage.updateRepairOrder(repairOrderId, {
        status: "INTERNAL_IN_PROGRESS",
        repairType: "INTERNAL",
        assignedWarehouseId: warehouseId,
        totalCost,
      });

      // Timeline
      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: repairOrder.status,
        toStatus: "INTERNAL_IN_PROGRESS",
        message: `Réparation interne assignée avec ${parts.length} pièce(s) réservée(s)`,
        createdBy: req.user?.id,
      });

      res.json({ repairOrder: updated, parts: reservedParts });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur assign-internal:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs/:id/request-external - Demander réparation externe
  app.post("/api/v1/repairs/:id/request-external", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { vendorId, estimatedCost, notes } = requestExternalSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Vérifier précondition du workflow
      if (!canPerformAction(repairOrder.status, 'REQUEST_EXTERNAL')) {
        return res.status(400).json({
          message: `Impossible de demander une réparation externe avec le statut ${repairOrder.status}. Statut requis: NEEDS_REPAIR`,
          currentStatus: repairOrder.status,
        });
      }

      // Créer l'enregistrement de réparation externe
      const externalRepair = await storage.createExternalRepair({
        repairOrderId,
        vendorId,
        quoteAmount: estimatedCost,
        quotedAt: new Date(),
        notes,
      });

      // Mettre à jour le statut
      const updatedOrder = await storage.updateRepairOrder(repairOrderId, {
        status: "EXTERNAL_QUOTED",
        repairType: "EXTERNAL",
      });

      // Timeline
      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: repairOrder.status,
        toStatus: "EXTERNAL_QUOTED",
        message: `Devis externe demandé au fournisseur ${vendorId}`,
        createdBy: req.user?.id,
      });

      res.json({ repairOrder: updatedOrder, externalRepair });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur request-external:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs/:id/approve-external - Manager approuve/refuse devis externe
  app.post("/api/v1/repairs/:id/approve-external", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { approve, rejectionReason } = approveExternalSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Vérifier précondition du workflow
      if (!canPerformAction(repairOrder.status, 'APPROVE_EXTERNAL')) {
        return res.status(400).json({
          message: `Impossible d'approuver une réparation externe avec le statut ${repairOrder.status}. Statut requis: EXTERNAL_AWAIT_APPROVAL`,
          currentStatus: repairOrder.status,
        });
      }

      const externalRepair = await storage.getExternalRepairByOrderId(repairOrderId);
      if (!externalRepair) {
        return res.status(404).json({ message: "Réparation externe non trouvée" });
      }

      // Mettre à jour la réparation externe
      await storage.updateExternalRepair(externalRepair.id, {
        approved: approve,
        approvedBy: req.user?.id,
        approvedAt: new Date(),
        rejectionReason: approve ? null : rejectionReason,
      });

      // Mettre à jour le statut de l'ordre
      const newStatus = approve ? "EXTERNAL_IN_PROGRESS" : "NEEDS_REPAIR";
      await storage.updateRepairOrder(repairOrderId, {
        status: newStatus,
      });

      // Timeline
      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: repairOrder.status,
        toStatus: newStatus,
        message: approve
          ? "Devis externe approuvé - Réparation en cours chez le prestataire"
          : `Devis externe refusé: ${rejectionReason}`,
        createdBy: req.user?.id,
      });

      res.json({ approved: approve, status: newStatus });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur approve-external:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs/:id/data-wipe - Enregistrer preuve d'effacement
  app.post("/api/v1/repairs/:id/data-wipe", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const data = dataWipeProofInsertSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Vérifier précondition du workflow
      if (!canPerformAction(repairOrder.status, 'DATA_WIPE')) {
        return res.status(400).json({
          message: `Impossible d'effectuer l'effacement des données avec le statut ${repairOrder.status}. Statuts requis: NO_ISSUE_VERIFY ou QA_CHECK`,
          currentStatus: repairOrder.status,
        });
      }

      // Créer la preuve d'effacement
      const proof = await storage.createDataWipeProof({
        ...data,
        repairOrderId,
      });

      // Transition 1: vers DATA_WIPE
      await storage.updateRepairOrder(repairOrderId, {
        status: RepairStatus.DATA_WIPE,
      });

      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: repairOrder.status,
        toStatus: RepairStatus.DATA_WIPE,
        message: `Données effacées avec méthode: ${data.method}`,
        createdBy: req.user?.id,
      });

      // Transition 2: vers CLEANING
      const finalOrder = await storage.updateRepairOrder(repairOrderId, {
        status: RepairStatus.CLEANING,
      });

      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: RepairStatus.DATA_WIPE,
        toStatus: RepairStatus.CLEANING,
        message: `Transition vers nettoyage`,
        createdBy: req.user?.id,
      });

      res.json({ proof, repairOrder: finalOrder });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur data-wipe:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs/:id/documents - Ajouter un document justificatif
  app.post("/api/v1/repairs/:id/documents", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const data = repairDocumentInsertSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      const document = await storage.createRepairDocument({
        ...data,
        repairOrderId,
        uploadedBy: req.user?.id,
      });

      res.json(document);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur add document:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // GET /api/v1/repairs - Liste des ordres de réparation
  app.get("/api/v1/repairs", authenticate, async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const orders = await storage.getAllRepairOrders();
      res.json(orders);
    } catch (error) {
      console.error("Erreur get repairs:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // GET /api/v1/repairs/:id - Détail d'un ordre avec timeline, parts, documents
  app.get("/api/v1/repairs/:id", authenticate, async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Récupérer les données associées
      const timeline = await storage.getRepairUpdates(repairOrderId);
      const parts = await storage.getRepairOrderParts(repairOrderId);
      const documents = await storage.getRepairDocuments(repairOrderId);
      const externalRepair = await storage.getExternalRepairByOrderId(repairOrderId);
      const dataWipeProof = await storage.getDataWipeProof(repairOrderId);

      res.json({
        repairOrder,
        timeline,
        parts,
        documents,
        externalRepair,
        dataWipeProof,
      });
    } catch (error) {
      console.error("Erreur get repair detail:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });
}
