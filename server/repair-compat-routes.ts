import type { Express, Request, Response } from "express";
import { storage } from "./storage";
import { authenticate, authorize } from "./auth";
import { z } from "zod";
import {
  toModuleStatus,
  toModulePartOrigin,
  adaptRepairOrderOut,
  adaptPartOut,
  adaptExternalRepairOut
} from "./repair-mapping";
import { isValidTransition } from "./repair-state-machine";

// Feature flag check
const isRepairsV1Enabled = () => process.env.FEATURE_REPAIRS_V1 === "true";

// Middleware pour dry-run
const dryRunMiddleware = (req: Request, res: Response, next: Function) => {
  req.dryRun = req.headers["x-dry-run"] === "1";
  next();
};

// Schémas de validation pour compatibilité
const transitionCompatSchema = z.object({
  statut: z.string(),
  message: z.string().optional(),
  meta: z.any().optional(),
});

const assignInternalCompatSchema = z.object({
  pieces: z.array(z.object({
    id_piece: z.number(),
    quantite: z.number(),
    origine: z.enum(["NEUF", "RECONDITIONNE", "CANNIBALISE"]),
  })),
  entrepot_id: z.number(),
});

const externalQuoteCompatSchema = z.object({
  fournisseur_id: z.number(),
  montant_estime: z.number().optional(),
  notes: z.string().optional(),
});

const approveQuoteCompatSchema = z.object({
  approuver: z.boolean(),
  raison_rejet: z.string().optional(),
});

export function setupRepairCompatRoutes(app: Express) {
  // GET /api/v1/repairs-compat - Liste avec mapping
  app.get("/api/v1/repairs-compat", authenticate, async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const orders = await storage.getAllRepairOrders();
      const adapted = orders.map(adaptRepairOrderOut);
      res.json(adapted);
    } catch (error) {
      console.error("Erreur get repairs compat:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // GET /api/v1/repairs-compat/:id - Détail avec mapping
  app.get("/api/v1/repairs-compat/:id", authenticate, async (req: Request, res: Response) => {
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
        ordre: adaptRepairOrderOut(repairOrder),
        historique: timeline,
        pieces: parts.map(adaptPartOut),
        documents,
        reparation_externe: externalRepair ? adaptExternalRepairOut(externalRepair) : null,
        preuve_effacement: dataWipeProof,
      });
    } catch (error) {
      console.error("Erreur get repair detail compat:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs-compat/:id/transition - Transition avec mapping de statuts
  app.post("/api/v1/repairs-compat/:id/transition", authenticate, authorize(["admin", "manager"]), dryRunMiddleware, async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { statut, message, meta } = transitionCompatSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Convertir le statut ancien vers nouveau
      const toStatus = toModuleStatus(statut);

      // Valider la transition
      if (!isValidTransition(repairOrder.status, toStatus)) {
        return res.status(400).json({
          message: `Transition invalide de ${repairOrder.status} vers ${toStatus}`,
          statut_actuel: repairOrder.status,
          statut_demande: toStatus,
        });
      }

      if (req.dryRun) {
        return res.json({
          simulation: true,
          transition: {
            de: repairOrder.status,
            vers: toStatus,
          },
          valide: true,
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

      res.json(adaptRepairOrderOut(updated));
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur transition compat:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs-compat/:id/assign-internal - Assignation interne avec mapping
  app.post("/api/v1/repairs-compat/:id/assign-internal", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { pieces, entrepot_id } = assignInternalCompatSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Convertir les pièces vers le format module
      const parts = pieces.map(p => ({
        partCatalogId: p.id_piece,
        quantity: p.quantite,
        origin: toModulePartOrigin(p.origine),
      }));

      // Vérifier la disponibilité et réserver les pièces
      let totalCost = 0;
      const reservedParts = [];

      for (const part of parts) {
        const stockItem = await storage.getStockItemByPartAndWarehouse(part.partCatalogId, entrepot_id);
        if (!stockItem) {
          return res.status(409).json({
            message: `Pièce ${part.partCatalogId} non disponible dans l'entrepôt ${entrepot_id}`,
          });
        }

        const availableQty = stockItem.quantity - stockItem.reserved;
        if (availableQty < part.quantity) {
          return res.status(409).json({
            message: `Stock insuffisant pour la pièce ${part.partCatalogId}. Disponible: ${availableQty}, Requis: ${part.quantity}`,
          });
        }

        await storage.reserveStock(stockItem.id, part.quantity);

        const partCatalog = await storage.getPartCatalogById(part.partCatalogId);
        const unitCost = partCatalog?.unitPrice || 0;
        totalCost += unitCost * part.quantity;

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
        assignedWarehouseId: entrepot_id,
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

      res.json({
        ordre: adaptRepairOrderOut(updated),
        pieces: reservedParts.map(adaptPartOut),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur assign-internal compat:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs-compat/:id/external-quote - Devis externe avec mapping
  app.post("/api/v1/repairs-compat/:id/external-quote", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { fournisseur_id, montant_estime, notes } = externalQuoteCompatSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      // Créer l'enregistrement de réparation externe
      const externalRepair = await storage.createExternalRepair({
        repairOrderId,
        vendorId: fournisseur_id,
        quoteAmount: montant_estime,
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
        message: `Devis externe demandé au fournisseur ${fournisseur_id}`,
        createdBy: req.user?.id,
      });

      res.json({
        ordre: adaptRepairOrderOut(updatedOrder),
        reparation_externe: adaptExternalRepairOut(externalRepair),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur external-quote compat:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // POST /api/v1/repairs-compat/:id/approve-quote - Validation devis avec mapping
  app.post("/api/v1/repairs-compat/:id/approve-quote", authenticate, authorize(["admin", "manager"]), async (req: Request, res: Response) => {
    try {
      if (!isRepairsV1Enabled()) {
        return res.status(404).json({ message: "Module réparations V1 non activé" });
      }

      const repairOrderId = parseInt(req.params.id);
      const { approuver, raison_rejet } = approveQuoteCompatSchema.parse(req.body);

      const repairOrder = await storage.getRepairOrderById(repairOrderId);
      if (!repairOrder) {
        return res.status(404).json({ message: "Ordre de réparation non trouvé" });
      }

      const externalRepair = await storage.getExternalRepairByOrderId(repairOrderId);
      if (!externalRepair) {
        return res.status(404).json({ message: "Réparation externe non trouvée" });
      }

      // Mettre à jour la réparation externe
      await storage.updateExternalRepair(externalRepair.id, {
        approved: approuver,
        approvedBy: req.user?.id,
        approvedAt: new Date(),
        rejectionReason: approuver ? null : raison_rejet,
      });

      // Mettre à jour le statut de l'ordre
      const newStatus = approuver ? "EXTERNAL_IN_PROGRESS" : "NEEDS_REPAIR";
      await storage.updateRepairOrder(repairOrderId, {
        status: newStatus,
      });

      // Timeline
      await storage.createRepairUpdate({
        repairOrderId,
        fromStatus: repairOrder.status,
        toStatus: newStatus,
        message: approuver
          ? "Devis externe approuvé - Réparation en cours chez le prestataire"
          : `Devis externe refusé: ${raison_rejet}`,
        createdBy: req.user?.id,
      });

      res.json({ approuve: approuver, statut: newStatus });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Données invalides", errors: error.errors });
      }
      console.error("Erreur approve-quote compat:", error);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });
}
