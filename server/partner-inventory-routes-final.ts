import express, { Request, Response } from "express";
import { authenticate, authorize } from "./auth";
import { inventoryService } from "./inventory-service";
import { uploadInventoryJsonSchema, priceRecommendationApprovalSchema, priceRecommendations } from "../shared/schema/inventory";
import { ZodError } from "zod";
import { db } from "./db";
import { eq } from "drizzle-orm";

/**
 * Routes pour la gestion d'inventaire des partenaires
 * Configuration Excel uniquement - pas de système JSON
 */
export function createPartnerInventoryRoutes(): express.Router {
  const router = express.Router();

  /**
   * Upload d'inventaire depuis un fichier Excel/CSV
   * POST /api/partner/upload-inventory
   */
  router.post("/api/partner/upload-inventory", authenticate, authorize(["admin", "partner"]), async (req: Request, res: Response) => {
    try {
      const validatedData = uploadInventoryJsonSchema.parse(req.body);
      
      const result = [];
      for (const item of validatedData.items) {
        const addedItem = await inventoryService.addInventoryItem(validatedData.partnerId, item);
        result.push(addedItem);
      }
      
      res.status(200).json({
        message: "Inventaire uploadé avec succès",
        count: result.length,
        items: result
      });
    } catch (error) {
      if (error instanceof ZodError) {
        console.error("Erreur de validation lors de l'upload d'inventaire:", error.errors);
        res.status(400).json({
          message: "Données d'inventaire invalides",
          errors: error.errors
        });
      } else {
        console.error("Erreur lors de l'upload d'inventaire:", error);
        res.status(500).json({
          message: "Erreur interne du serveur lors de l'upload d'inventaire",
          error: error instanceof Error ? error.message : "Erreur inconnue"
        });
      }
    }
  });

  /**
   * Récupération de l'inventaire public d'un partenaire
   * GET /api/partner/public-inventory
   */
  router.get("/api/partner/public-inventory", async (req: Request, res: Response) => {
    try {
      const partnerId = parseInt(req.query.partnerId as string) || 1;
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      res.status(200).json({
        count: inventory.length,
        items: inventory
      });
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire public:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la récupération de l'inventaire",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Génération de recommandations de prix dynamiques
   * GET /api/partner/generate-recommendations
   */
  router.get("/api/partner/generate-recommendations", authenticate, authorize(["admin", "partner"]), async (req: Request, res: Response) => {
    try {
      const partnerId = parseInt(req.query.partnerId as string) || 1;
      const type = req.query.type as string || "dynamic"; // Par défaut : système dynamique Excel
      
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      if (inventory.length === 0) {
        return res.status(200).json({
          count: 0,
          recommendations: [],
          message: "Aucun élément d'inventaire trouvé"
        });
      }
      
      const recommendations = [];
      for (const item of inventory) {
        const cleanItem = {
          ...item,
          defects: item.defects || undefined
        };
        
        // Utilise uniquement le système dynamique (Excel)
        const recommendation = inventoryService.calculatePriceRecommendationDynamic(cleanItem, partnerId);
        const savedRecommendation = await inventoryService.addPriceRecommendation(recommendation);
        recommendations.push(savedRecommendation);
      }
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations,
        type: "dynamic"
      });
    } catch (error) {
      console.error("Erreur lors de la génération des recommandations:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la génération des recommandations",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Validation (approbation/rejet) d'une recommandation de prix
   * POST /api/partner/approve-recommendation
   */
  router.post("/api/partner/approve-recommendation", authenticate, authorize(["admin", "partner"]), async (req: Request, res: Response) => {
    try {
      const validatedData = priceRecommendationApprovalSchema.parse(req.body);
      
      const updated = await db
        .update(priceRecommendations)
        .set({ 
          approved: validatedData.approved,
          updatedAt: new Date()
        })
        .where(eq(priceRecommendations.id, req.body.recommendationId))
        .returning();

      if (updated.length > 0) {
        res.status(200).json({
          message: validatedData.approved ? "Recommandation approuvée" : "Recommandation rejetée",
          recommendation: updated[0]
        });
      } else {
        res.status(404).json({
          message: "Recommandation non trouvée"
        });
      }
    } catch (error) {
      console.error("Erreur lors de la validation de la recommandation:", error);
      res.status(500).json({
        message: "Erreur interne du serveur",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Configuration du système de prix dynamique Excel
   * GET /api/partner/dynamic-pricing-config
   */
  router.get("/api/partner/dynamic-pricing-config", authenticate, authorize(["admin"]), async (req: Request, res: Response) => {
    try {
      const config = inventoryService.getDynamicPricingConfig();
      res.status(200).json(config);
    } catch (error) {
      console.error("Erreur lors de la récupération de la configuration dynamique:", error);
      res.status(500).json({
        message: "Erreur lors de la récupération de la configuration dynamique",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Mise à jour de la configuration du système de prix dynamique Excel
   * POST /api/partner/update-dynamic-pricing-config
   */
  router.post("/api/partner/update-dynamic-pricing-config", authenticate, authorize(["admin"]), async (req: Request, res: Response) => {
    try {
      const newConfig = req.body;
      inventoryService.updateDynamicPricingConfig(newConfig);
      
      res.status(200).json({
        message: "Configuration dynamique mise à jour avec succès",
        config: newConfig
      });
    } catch (error) {
      console.error("Erreur lors de la mise à jour de la configuration dynamique:", error);
      res.status(500).json({
        message: "Erreur lors de la mise à jour de la configuration dynamique",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  return router;
}