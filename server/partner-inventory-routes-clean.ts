import express, { Request, Response } from "express";
import { authenticate, authorize } from "./auth";
import { inventoryService } from "./inventory-service";
import { uploadInventoryJsonSchema, priceRecommendationApprovalSchema, priceRecommendations } from "../shared/schema/inventory";
import { ZodError } from "zod";
import { getPricingCoefficients, savePricingCoefficients, PricingCoefficients } from "./pricing-coefficients-service";
import { db } from "./db";
import { eq } from "drizzle-orm";

/**
 * Crée les routes pour la gestion de l'inventaire des partenaires et les recommandations de prix
 */
export function createPartnerInventoryRoutes() {
  const router = express.Router();

  /**
   * Route temporaire pour tester l'upload d'inventaire sans authentification
   * POST /api/partner/test-upload-inventory
   */
  router.post("/api/partner/test-upload-inventory", async (req: Request, res: Response) => {
    try {
      // Valider les données avec Zod
      const validatedData = uploadInventoryJsonSchema.parse(req.body);
      const partnerId = 1; // ID de partenaire temporaire pour les tests

      // Supprimer l'inventaire existant pour ce partenaire
      await inventoryService.clearPartnerInventory(partnerId);

      // Ajouter chaque élément d'inventaire
      const inventoryItems = [];
      for (const item of validatedData.items) {
        const newItem = await inventoryService.addInventoryItem({
          ...item,
          partnerId: partnerId,
          defects: item.defects || undefined
        });
        inventoryItems.push(newItem);
      }

      res.status(201).json({
        message: "Inventaire uploadé avec succès",
        count: inventoryItems.length,
        items: inventoryItems
      });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          message: "Données invalides",
          errors: error.errors
        });
      } else {
        console.error("Erreur lors de l'upload d'inventaire:", error);
        res.status(500).json({
          message: "Erreur interne du serveur",
          error: error instanceof Error ? error.message : "Erreur inconnue"
        });
      }
    }
  });

  /**
   * Route pour obtenir l'inventaire d'un partenaire
   * GET /api/partner/inventory
   */
  router.get("/api/partner/inventory", authenticate, authorize(["partner", "admin"]), async (req: Request, res: Response) => {
    try {
      const partnerId = req.user?.role === 'admin' ? parseInt(req.query.partnerId as string) || 1 : req.user?.id || 1;
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      res.status(200).json({
        count: inventory.length,
        items: inventory
      });
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire:", error);
      res.status(500).json({
        message: "Erreur interne du serveur",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route temporaire pour obtenir l'inventaire d'un partenaire sans authentification
   * GET /api/partner/public-inventory
   */
  router.get("/api/partner/public-inventory", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      res.status(200).json({
        count: inventory.length,
        items: inventory
      });
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire:", error);
      res.status(500).json({
        message: "Erreur interne du serveur",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route temporaire pour générer des recommandations de prix sans authentification
   * GET /api/partner/test-recommend-prices
   */
  router.get("/api/partner/test-recommend-prices", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      
      console.log(`Génération de recommandations pour le partenaire ID ${partnerId}`);
      
      // Récupérer l'inventaire
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      if (inventory.length === 0) {
        return res.status(200).json({
          count: 0,
          recommendations: [],
          message: "Aucun élément d'inventaire trouvé"
        });
      }
      
      // Supprimer les anciennes recommandations
      await db.delete(priceRecommendations).where(eq(priceRecommendations.partnerId, partnerId));
      
      // Calculer des recommandations de prix pour chaque élément d'inventaire
      const recommendations = [];
      for (const item of inventory) {
        const cleanItem = {
          ...item,
          defects: item.defects || undefined
        };
        const recommendation = inventoryService.calculatePriceRecommendation(cleanItem, partnerId);
        const savedRecommendation = await inventoryService.addPriceRecommendation(recommendation);
        recommendations.push(savedRecommendation);
      }
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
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
   * Route temporaire pour tester l'obtention des recommandations de prix sans authentification
   * GET /api/partner/test-price-recommendations
   */
  router.get("/api/partner/test-price-recommendations", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      const recommendations = await inventoryService.getPartnerRecommendations(partnerId);
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la récupération des recommandations:", error);
      res.status(500).json({
        message: "Erreur interne du serveur",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route de test pour valider ou rejeter une recommandation de prix sans authentification
   * POST /api/partner/test-validate-recommendation
   */
  router.post("/api/partner/test-validate-recommendation", async (req: Request, res: Response) => {
    try {
      const { deviceModel, storage, condition, approved } = priceRecommendationApprovalSchema.parse(req.body);
      const partnerId = 1; // ID fixe pour les tests

      const updatedRecommendation = await inventoryService.updateRecommendationApproval(
        partnerId,
        deviceModel,
        storage,
        condition,
        approved
      );

      if (updatedRecommendation) {
        res.status(200).json({
          message: approved ? "Recommandation approuvée" : "Recommandation rejetée",
          recommendation: updatedRecommendation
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
   * Route de test pour récupérer les coefficients de prix
   * GET /api/partner/test-pricing-coefficients
   */
  router.get("/api/partner/test-pricing-coefficients", async (req: Request, res: Response) => {
    try {
      const coefficients = getPricingCoefficients();
      res.status(200).json(coefficients);
    } catch (error) {
      console.error("Erreur lors de la récupération des coefficients de prix:", error);
      res.status(500).json({
        message: "Erreur lors de la récupération des coefficients de prix",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route de test pour générer des recommandations avec la logique dynamique
   * GET /api/partner/test-recommend-prices-dynamic
   */
  router.get("/api/partner/test-recommend-prices-dynamic", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      
      console.log(`Génération de recommandations dynamiques pour le partenaire ID ${partnerId}`);
      
      // Récupérer l'inventaire
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      if (inventory.length === 0) {
        return res.status(200).json({
          count: 0,
          recommendations: [],
          message: "Aucun élément d'inventaire trouvé"
        });
      }
      
      // Calculer des recommandations de prix dynamiques pour chaque élément d'inventaire
      const recommendations = [];
      for (const item of inventory) {
        const cleanItem = {
          ...item,
          defects: item.defects || undefined
        };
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
      console.error("Erreur lors de la génération des recommandations dynamiques:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la génération des recommandations dynamiques",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route de test pour obtenir la configuration du système de prix dynamique
   * GET /api/partner/test-dynamic-pricing-config
   */
  router.get("/api/partner/test-dynamic-pricing-config", async (req: Request, res: Response) => {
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
   * Route de test pour mettre à jour la configuration du système de prix dynamique
   * POST /api/partner/test-update-dynamic-pricing-config
   */
  router.post("/api/partner/test-update-dynamic-pricing-config", async (req: Request, res: Response) => {
    try {
      const newConfig = req.body;
      inventoryService.updateDynamicPricingConfig(newConfig);
      const updatedConfig = inventoryService.getDynamicPricingConfig();
      
      res.status(200).json({
        message: "Configuration mise à jour avec succès",
        config: updatedConfig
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