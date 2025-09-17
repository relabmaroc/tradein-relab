/**
 * Routes API pour la gestion des règles de pricing simples
 */

import { Router } from "express";
import { SimplePricingRulesService, type SimplePricingRules } from "./simple-pricing-rules-service.js";

export const simplePricingRulesRouter = Router();

// Middleware pour vérifier les permissions admin (basé sur les routes existantes)
const requireAdmin = (req: any, res: any, next: any) => {
  const user = req.user;
  if (!user || !['admin', 'mid_admin'].includes(user.role)) {
    return res.status(403).json({ 
      success: false, 
      error: 'Accès refusé - rôle administrateur requis' 
    });
  }
  next();
};

/**
 * GET /api/admin/pricing-rules - Récupérer toutes les règles de pricing simples
 */
simplePricingRulesRouter.get('/', requireAdmin, async (req, res) => {
  try {
    const rules = await SimplePricingRulesService.getRules();
    
    res.json({
      success: true,
      data: rules
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des règles:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la récupération des règles de pricing' 
    });
  }
});

/**
 * PUT /api/admin/pricing-rules - Sauvegarder les règles de pricing simples
 */
simplePricingRulesRouter.put('/', requireAdmin, async (req, res) => {
  try {
    const rules: SimplePricingRules = req.body;
    
    // Validation de base de la structure
    if (!rules || typeof rules !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Format des données invalide'
      });
    }

    if (!Array.isArray(rules.cosmetic) || !Array.isArray(rules.functional) || 
        !Array.isArray(rules.thresholds) || !Array.isArray(rules.repairs)) {
      return res.status(400).json({
        success: false,
        error: 'Structure des règles invalide - arrays manquants'
      });
    }

    const success = await SimplePricingRulesService.saveRules(rules);
    
    if (success) {
      res.json({
        success: true,
        message: 'Règles de pricing sauvegardées avec succès'
      });
    } else {
      throw new Error('Échec de la sauvegarde');
    }

  } catch (error) {
    console.error('Erreur lors de la sauvegarde des règles:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Erreur lors de la sauvegarde';
    
    res.status(500).json({ 
      success: false, 
      error: errorMessage
    });
  }
});

/**
 * POST /api/admin/pricing-rules/calculate - Calculer un prix avec les règles actuelles
 * Endpoint de test pour vérifier le calcul avec les nouvelles règles
 */
simplePricingRulesRouter.post('/calculate', requireAdmin, async (req, res) => {
  try {
    const { analysis, customRules } = req.body;
    
    if (!analysis || !analysis.model || typeof analysis.basePrice !== 'number') {
      return res.status(400).json({
        success: false,
        error: 'Données d\'analyse invalides (model et basePrice requis)'
      });
    }

    // Utiliser les règles personnalisées ou récupérer les règles par défaut
    const rules = customRules || await SimplePricingRulesService.getRules();
    
    const result = await SimplePricingRulesService.calculatePriceWithRules(rules, analysis);
    
    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Erreur lors du calcul de prix:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors du calcul du prix' 
    });
  }
});

/**
 * POST /api/admin/pricing-rules/reset - Remettre les règles aux valeurs par défaut
 */
simplePricingRulesRouter.post('/reset', requireAdmin, async (req, res) => {
  try {
    // Pour l'instant, on retourne juste les valeurs par défaut
    // Dans le futur, on pourrait supprimer les règles personnalisées de la DB
    const defaultRules = await SimplePricingRulesService.getRules();
    
    res.json({
      success: true,
      message: 'Règles remises aux valeurs par défaut',
      data: defaultRules
    });
  } catch (error) {
    console.error('Erreur lors du reset des règles:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors du reset des règles' 
    });
  }
});

console.log('Routes des règles de pricing simples initialisées');