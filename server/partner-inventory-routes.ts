import express, { Request, Response } from "express";
import { authenticate, authorize } from "./auth";
import { inventoryService } from "./inventory-service";
import { uploadInventoryJsonSchema, priceRecommendationApprovalSchema } from "../shared/schema/inventory";
import { ZodError } from "zod";
import { getPricingCoefficients, savePricingCoefficients, PricingCoefficients } from "./pricing-coefficients-service";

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
          partnerId
        });
        inventoryItems.push(newItem);
      }
      
      // Générer automatiquement des recommandations de prix
      try {
        console.log("Génération automatique des recommandations après upload...");
        await inventoryService.generateRecommendationsForPartner(partnerId);
        console.log("Recommandations générées avec succès");
      } catch (recError) {
        console.error("Erreur lors de la génération automatique des recommandations:", recError);
      }

      // Répondre avec les éléments d'inventaire ajoutés
      res.status(201).json({
        message: `${inventoryItems.length} élément(s) d'inventaire uploadé(s) avec succès`,
        count: inventoryItems.length,
        items: inventoryItems
      });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          message: "Données d'inventaire invalides",
          errors: error.errors
        });
      } else {
        console.error("Erreur lors de l'upload d'inventaire:", error);
        res.status(500).json({
          message: "Erreur interne du serveur lors de l'upload d'inventaire",
          error: error.message
        });
      }
    }
  });

  /**
   * Route pour uploader les données d'inventaire au format JSON
   * POST /api/partner/upload-inventory
   */
  router.post("/api/partner/upload-inventory", authenticate, authorize(["partner", "admin"]), async (req: Request, res: Response) => {
    try {
      // Valider les données avec Zod
      const validatedData = uploadInventoryJsonSchema.parse(req.body);
      // Utiliser l'ID de l'utilisateur de la session
      const partnerId = req.user?.id || 1; // Fallback à l'ID 1 pour les tests

      // Supprimer l'inventaire existant pour ce partenaire
      await inventoryService.clearPartnerInventory(partnerId);

      // Ajouter chaque élément d'inventaire
      const inventoryItems = [];
      for (const item of validatedData.items) {
        const newItem = await inventoryService.addInventoryItem({
          ...item,
          partnerId
        });
        inventoryItems.push(newItem);
      }

      // Répondre avec les éléments d'inventaire ajoutés
      res.status(201).json({
        message: `${inventoryItems.length} élément(s) d'inventaire uploadé(s) avec succès`,
        count: inventoryItems.length,
        items: inventoryItems
      });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          message: "Données d'inventaire invalides",
          errors: error.errors
        });
      } else {
        console.error("Erreur lors de l'upload d'inventaire:", error);
        res.status(500).json({
          message: "Erreur interne du serveur lors de l'upload d'inventaire",
          error: error.message
        });
      }
    }
  });

  /**
   * Route temporaire pour obtenir l'inventaire d'un partenaire sans authentification
   * GET /api/partner/test-inventory
   */
  router.get("/api/partner/test-inventory", async (req: Request, res: Response) => {
    try {
      // Utiliser un ID de partenaire fixe pour les tests
      const partnerId = 1;
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      res.status(200).json({
        count: inventory.length,
        items: inventory
      });
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire (test):", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la récupération de l'inventaire",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });
  
  /**
   * Route temporaire supplémentaire pour obtenir l'inventaire partenaire sans authentification
   * GET /api/partner/public-inventory
   */
  router.get("/api/partner/public-inventory", async (req: Request, res: Response) => {
    try {
      // Utiliser un ID de partenaire fixe pour les tests
      const partnerId = 1;
      console.log("Récupération de l'inventaire public pour le partenaire ID:", partnerId);
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      console.log(`Inventaire récupéré: ${inventory.length} éléments`);
      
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
   * Route pour obtenir l'inventaire d'un partenaire
   * GET /api/partner/inventory
   */
  router.get("/api/partner/inventory", authenticate, authorize(["partner", "admin"]), async (req: Request, res: Response) => {
    try {
      console.log("État de l'authentification:", {
        isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
        user: req.user,
        userId: req.user?.id,
        username: req.user?.username,
        role: req.user?.role
      });

      if (!req.user || !req.user.id) {
        return res.status(401).json({
          message: "Utilisateur non authentifié ou ID manquant",
          debug: {
            userExists: !!req.user,
            hasId: !!(req.user?.id)
          }
        });
      }

      const partnerId = req.user.id;
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      res.status(200).json({
        count: inventory.length,
        items: inventory
      });
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la récupération de l'inventaire",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });
  
  /**
   * Route publique temporaire pour obtenir l'inventaire d'un partenaire sans authentification
   * GET /api/partner/public-inventory
   */
  router.get("/api/partner/public-inventory", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID de partenaire temporaire pour les tests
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
   * Route temporaire pour consulter les recommandations existantes sans authentification
   * GET /api/partner/test-price-recommendations
   */
  router.get("/api/partner/test-price-recommendations", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID de partenaire temporaire pour les tests
      const recommendations = await inventoryService.getPartnerRecommendations(partnerId);
      
      // Vérifier s'il y a des recommandations
      if (recommendations.length === 0) {
        // S'il n'y en a pas, essayer de générer automatiquement
        await inventoryService.generateRecommendationsForPartner(partnerId);
        // Récupérer à nouveau après génération
        const freshRecommendations = await inventoryService.getPartnerRecommendations(partnerId);
        
        return res.status(200).json({
          count: freshRecommendations.length,
          message: "Recommandations générées automatiquement",
          recommendations: freshRecommendations
        });
      }
      
      // Retourner les recommandations existantes
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la récupération des recommandations:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la récupération des recommandations",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route temporaire pour tester la génération de recommandations de prix sans authentification
   * GET /api/partner/test-recommend-prices
   */
  router.get("/api/partner/test-recommend-prices", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID de partenaire temporaire pour les tests
      
      // Récupérer l'inventaire du partenaire
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      if (inventory.length === 0) {
        return res.status(404).json({
          message: "Aucun élément d'inventaire trouvé pour générer des recommandations",
        });
      }
      
      // Calculer des recommandations de prix pour chaque élément d'inventaire
      const recommendations = [];
      for (const item of inventory) {
        const recommendation = inventoryService.calculatePriceRecommendation(item, partnerId);
        const savedRecommendation = await inventoryService.addPriceRecommendation(recommendation);
        recommendations.push(savedRecommendation);
      }
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la génération des recommandations de prix:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la génération des recommandations de prix",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });


  /**
   * Nouvelle route spécifique pour générer directement les recommandations de prix
   * GET /api/partner/generate-direct-recommendations
   */
  router.get("/api/partner/generate-direct-recommendations", async (req: Request, res: Response) => {
    try {
      console.log("Tentative de génération directe des recommandations...");
      
      const partnerId = 1; // ID fixe pour les tests
      
      // 1. Récupérer l'inventaire actuel
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      console.log(`Nombre d'éléments d'inventaire trouvés: ${inventory.length}`);
      
      if (inventory.length === 0) {
        return res.status(200).json({
          success: false,
          message: "Aucun élément d'inventaire trouvé",
          recommendations: []
        });
      }
      
      // 2. Générer les recommandations
      // Cette méthode supprime les anciennes et en génère de nouvelles
      const recommendations = await inventoryService.generateRecommendationsForPartner(partnerId);
      
      console.log(`${recommendations.length} recommandations directes générées avec succès`);
      
      // 3. Répondre avec les recommandations générées
      return res.status(200).json({
        success: true,
        message: `${recommendations.length} recommandations générées avec succès`,
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la génération directe des recommandations:", error);
      
      // S'assurer que la réponse est toujours du JSON valide, même en cas d'erreur
      return res.status(500).json({
        success: false,
        message: "Erreur lors de la génération des recommandations",
        error: error instanceof Error ? error.message : "Erreur inconnue",
        recommendations: []
      });
    }
  });

  /**
   * Route originale avec authentification pour obtenir des recommandations de prix
   * GET /api/partner/recommend-prices
   */
  router.get("/api/partner/recommend-prices", authenticate, authorize(["partner", "admin"]), async (req: Request, res: Response) => {
    try {
      const partnerId = req.user?.id || 1; // Fallback à l'ID 1 pour les tests
      
      // Récupérer l'inventaire du partenaire
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      
      if (inventory.length === 0) {
        return res.status(404).json({
          message: "Aucun élément d'inventaire trouvé pour générer des recommandations",
        });
      }
      
      // Calculer des recommandations de prix pour chaque élément d'inventaire
      const recommendations = [];
      for (const item of inventory) {
        const recommendation = inventoryService.calculatePriceRecommendation(item, partnerId);
        const savedRecommendation = await inventoryService.addPriceRecommendation(recommendation);
        recommendations.push(savedRecommendation);
      }
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la génération des recommandations de prix:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la génération des recommandations de prix",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route pour réinitialiser les recommandations de test
   * POST /api/partner/reset-test-recommendations
   */
  router.post("/api/partner/reset-test-recommendations", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      
      // Récupérer toutes les recommandations existantes
      const recommendations = await inventoryService.getPartnerRecommendations(partnerId);
      
      // Mettre à jour toutes les recommandations pour qu'elles soient en attente (approved = null)
      for (const rec of recommendations) {
        await inventoryService.updateRecommendationApproval(
          partnerId,
          rec.deviceModel,
          rec.storage,
          rec.condition,
          null // Mettre approved à null
        );
      }
      
      // Récupérer les recommandations mises à jour
      const updatedRecommendations = await inventoryService.getPartnerRecommendations(partnerId);
      
      res.status(200).json({
        message: "Recommandations réinitialisées avec succès",
        count: updatedRecommendations.length,
        recommendations: updatedRecommendations
      });
    } catch (error) {
      console.error("Erreur lors de la réinitialisation des recommandations:", error);
      res.status(500).json({
        message: "Erreur interne du serveur",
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
      const partnerId = 1; // ID de partenaire temporaire pour les tests
      const recommendations = await inventoryService.getPartnerRecommendations(partnerId);
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la récupération des recommandations:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la récupération des recommandations",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route originale avec authentification pour obtenir les recommandations de prix existantes
   * GET /api/partner/price-recommendations
   */
  router.get("/api/partner/price-recommendations", authenticate, authorize(["partner", "admin"]), async (req: Request, res: Response) => {
    try {
      const partnerId = req.user?.id || 1; // Fallback à l'ID 1 pour les tests
      const recommendations = await inventoryService.getPartnerRecommendations(partnerId);
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations
      });
    } catch (error) {
      console.error("Erreur lors de la récupération des recommandations:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la récupération des recommandations",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route pour valider ou rejeter une recommandation de prix
   * POST /api/partner/validate-recommendation
   */
  router.post("/api/partner/validate-recommendation", authenticate, authorize(["admin", "mid_admin", "manager"]), async (req: Request, res: Response) => {
    try {
      // Valider les données avec Zod
      const validatedData = priceRecommendationApprovalSchema.parse(req.body);
      const partnerId = req.user?.id || 1; // Fallback à l'ID 1 pour les tests
      
      // Mettre à jour l'approbation de la recommandation
      const updatedRecommendation = await inventoryService.updateRecommendationApproval(
        partnerId,
        validatedData.deviceModel,
        validatedData.storage,
        validatedData.condition,
        validatedData.approved
      );
      
      if (!updatedRecommendation) {
        return res.status(404).json({
          message: "Recommandation de prix non trouvée"
        });
      }
      
      res.status(200).json({
        message: validatedData.approved 
          ? "Recommandation de prix acceptée avec succès" 
          : "Recommandation de prix rejetée",
        recommendation: updatedRecommendation
      });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          message: "Données de validation invalides",
          errors: error.errors
        });
      } else {
        console.error("Erreur lors de la validation de la recommandation:", error);
        res.status(500).json({
          message: "Erreur interne du serveur lors de la validation de la recommandation",
          error: error.message
        });
      }
    }
  });
  
  /**
   * Route de test pour valider ou rejeter une recommandation de prix sans authentification
   * POST /api/partner/test-validate-recommendation
   */
  router.post("/api/partner/test-validate-recommendation", async (req: Request, res: Response) => {
    try {
      // Valider les données avec Zod
      const validatedData = priceRecommendationApprovalSchema.parse(req.body);
      const partnerId = 1; // ID fixe pour les tests
      
      console.log("Test de validation de recommandation:", validatedData);
      
      // Mettre à jour l'approbation de la recommandation
      const updatedRecommendation = await inventoryService.updateRecommendationApproval(
        partnerId,
        validatedData.deviceModel,
        validatedData.storage,
        validatedData.condition,
        validatedData.approved
      );
      
      if (!updatedRecommendation) {
        return res.status(404).json({
          message: "Recommandation de prix non trouvée"
        });
      }
      
      res.status(200).json({
        message: validatedData.approved 
          ? "Recommandation de prix acceptée avec succès" 
          : "Recommandation de prix rejetée",
        recommendation: updatedRecommendation
      });
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          message: "Données de validation invalides",
          errors: error.errors
        });
      } else {
        console.error("Erreur lors de la validation de la recommandation (test):", error);
        res.status(500).json({
          message: "Erreur interne du serveur lors de la validation de la recommandation",
          error: error instanceof Error ? error.message : "Erreur inconnue"
        });
      }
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
   * Récupère les coefficients de prix actuels
   * GET /api/partner/pricing-coefficients
   */
  router.get("/api/partner/pricing-coefficients", authenticate, authorize(["admin"]), async (req: Request, res: Response) => {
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
   * Met à jour les coefficients de prix et régénère les recommandations si demandé
   * POST /api/partner/update-pricing-coefficients
   */
  router.post("/api/partner/update-pricing-coefficients", authenticate, authorize(["admin"]), async (req: Request, res: Response) => {
    try {
      // Valider les données reçues
      const updatedCoefficients: PricingCoefficients = {
        stockPressureRatio: parseFloat(req.body.stockPressureRatio) || 0.95,
        agingPenaltyPerDay: parseFloat(req.body.agingPenaltyPerDay) || 0.001,
        defectPenalty: parseFloat(req.body.defectPenalty) || 0.15,
        channelEbay: parseFloat(req.body.channelEbay) || 1.05,
        channelAmazon: parseFloat(req.body.channelAmazon) || 1.10,
        channelDirect: parseFloat(req.body.channelDirect) || 1.00,
        marginRatioMin: parseFloat(req.body.marginRatioMin) || 1.3,
        marginRatioMax: parseFloat(req.body.marginRatioMax) || 1.6
      };

      // Enregistrer les coefficients mis à jour
      const savedCoefficients = await savePricingCoefficients(updatedCoefficients);
      
      // Optionnellement, si "regenerateRecommendations" est true, régénérer les recommandations
      if (req.body.regenerateRecommendations === true) {
        // Récupérer tous les éléments d'inventaire
        const partnerId = 1; // Pour tester, à remplacer par la valeur appropriée en production
        const inventory = await inventoryService.getPartnerInventory(partnerId);
        
        // Supprimer les recommandations existantes
        await inventoryService.clearPartnerRecommendations(partnerId);
        
        // Calculer de nouvelles recommandations avec les nouveaux coefficients
        const recommendations = [];
        for (const item of inventory) {
          const recommendation = inventoryService.calculatePriceRecommendation(item, partnerId);
          const savedRecommendation = await inventoryService.addPriceRecommendation(recommendation);
          recommendations.push(savedRecommendation);
        }
      }
      
      res.status(200).json({
        message: "Coefficients de prix mis à jour avec succès",
        coefficients: savedCoefficients
      });
    } catch (error) {
      console.error("Erreur lors de la mise à jour des coefficients de prix:", error);
      res.status(500).json({
        message: "Erreur lors de la mise à jour des coefficients de prix",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  /**
   * Route pour générer des recommandations avec logique dynamique
   * POST /api/partner/price-recommendations-dynamic
   */
  router.post("/api/partner/price-recommendations-dynamic", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      
      // Paramètres dynamiques depuis le frontend
      const dynamicParams = {
        rotationImpact: req.body.rotationImpact || 'medium',
        priceAdjustment: parseInt(req.body.priceAdjustment) || 10,
        stockThreshold: parseInt(req.body.stockThreshold) || 60,
        marginTarget: parseInt(req.body.marginTarget) || 30
      };
      
      console.log(`Génération de recommandations DYNAMIQUES pour le partenaire ID ${partnerId}`, dynamicParams);
      
      // Récupérer l'inventaire
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      const recommendations = [];
      
      // Générer les recommandations avec la logique dynamique
      for (const item of inventory) {
        const recommendation = inventoryService.calculatePriceRecommendationDynamic(item, partnerId, dynamicParams);
        recommendations.push({
          ...recommendation,
          id: Math.floor(Math.random() * 10000), // ID temporaire pour l'affichage
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations,
        params: dynamicParams,
        logic: 'dynamic'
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
   * Route pour générer des recommandations avec logique legacy
   * POST /api/partner/price-recommendations-legacy
   */
  router.post("/api/partner/price-recommendations-legacy", async (req: Request, res: Response) => {
    try {
      const partnerId = 1; // ID fixe pour les tests
      
      console.log(`Génération de recommandations LEGACY pour le partenaire ID ${partnerId}`);
      
      // Récupérer l'inventaire
      const inventory = await inventoryService.getPartnerInventory(partnerId);
      const recommendations = [];
      
      // Générer les recommandations avec la logique legacy
      for (const item of inventory) {
        const recommendation = inventoryService.calculatePriceRecommendationLegacy(item, partnerId);
        recommendations.push({
          ...recommendation,
          id: Math.floor(Math.random() * 10000), // ID temporaire pour l'affichage
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
      
      res.status(200).json({
        count: recommendations.length,
        recommendations: recommendations,
        logic: 'legacy'
      });
    } catch (error) {
      console.error("Erreur lors de la génération des recommandations legacy:", error);
      res.status(500).json({
        message: "Erreur interne du serveur lors de la génération des recommandations legacy",
        error: error instanceof Error ? error.message : "Erreur inconnue"
      });
    }
  });

  return router;
}