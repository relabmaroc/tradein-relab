import express from 'express';
import { pricingParametersService } from './pricing-parameters-service.js';
import { insertPricingParameterSchema } from '@shared/schema.js';
import { visionService } from './vision-service.js';
import { z } from 'zod';

export const pricingParametersRouter = express.Router();

// Middleware de vérification admin
const requireSuperAdmin = (req: any, res: any, next: any) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès réservé aux super administrateurs' });
  }
  next();
};

// GET /api/pricing-parameters - Récupérer tous les paramètres pour l'interface admin
pricingParametersRouter.get('/', requireSuperAdmin, async (req, res) => {
  try {
    const parameters = await pricingParametersService.getAllParameters();
    res.json({
      success: true,
      data: parameters
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des paramètres:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la récupération des paramètres' 
    });
  }
});

// GET /api/pricing-parameters/category/:category - Récupérer les paramètres d'une catégorie
pricingParametersRouter.get('/category/:category', requireSuperAdmin, async (req, res) => {
  try {
    const { category } = req.params;
    const parameters = await pricingParametersService.getParametersByCategory(category);
    res.json({
      success: true,
      data: parameters
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des paramètres de catégorie:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la récupération des paramètres de catégorie' 
    });
  }
});

// GET /api/pricing-parameters/:id - Récupérer un paramètre spécifique
pricingParametersRouter.get('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'ID invalide' });
    }

    const parameter = await pricingParametersService.getParameterById(id);

    if (!parameter) {
      return res.status(404).json({ success: false, error: 'Paramètre non trouvé' });
    }

    res.json({
      success: true,
      data: parameter
    });
  } catch (error) {
    console.error('Erreur lors de la récupération du paramètre:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la récupération du paramètre' 
    });
  }
});

// POST /api/pricing-parameters - Créer un nouveau paramètre
pricingParametersRouter.post('/', requireSuperAdmin, async (req, res) => {
  try {
    const validationResult = insertPricingParameterSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        success: false, 
        error: 'Données invalides', 
        details: validationResult.error.errors 
      });
    }

    const newParameter = await pricingParametersService.createParameter(validationResult.data);
    
    // Invalider le cache VisionService après création
    await visionService.invalidateConfigCache();
    
    res.status(201).json({
      success: true,
      data: newParameter
    });
  } catch (error) {
    console.error('Erreur lors de la création du paramètre:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la création du paramètre' 
    });
  }
});

// PUT /api/pricing-parameters/:id - Mettre à jour un paramètre
pricingParametersRouter.put('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'ID invalide' });
    }

    // Schéma de validation pour la mise à jour (tous les champs optionnels)
    const updateSchema = insertPricingParameterSchema.partial().extend({
      parameterValue: z.number(),
    });

    const validationResult = updateSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ 
        success: false, 
        error: 'Données invalides', 
        details: validationResult.error.errors 
      });
    }

    // Récupérer le paramètre existant pour validation des limites
    const existingParam = await pricingParametersService.getParameterById(id);

    if (!existingParam) {
      return res.status(404).json({ success: false, error: 'Paramètre non trouvé' });
    }

    // Valider les limites si la valeur est modifiée
    if ('parameterValue' in validationResult.data) {
      const validationError = pricingParametersService.validateParameterValue(
        existingParam,
        validationResult.data.parameterValue!
      );
      
      if (validationError) {
        return res.status(400).json({ 
          success: false, 
          error: validationError 
        });
      }
    }

    const updatedParameter = await pricingParametersService.updateParameter(id, validationResult.data);
    
    // Invalider le cache VisionService après mise à jour
    await visionService.invalidateConfigCache();
    
    res.json({
      success: true,
      data: updatedParameter
    });
  } catch (error) {
    console.error('Erreur lors de la mise à jour du paramètre:', error);
    
    if (error instanceof Error && error.message.includes('non trouvé')) {
      return res.status(404).json({ 
        success: false, 
        error: error.message 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la mise à jour du paramètre' 
    });
  }
});

// DELETE /api/pricing-parameters/:id - Supprimer un paramètre
pricingParametersRouter.delete('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'ID invalide' });
    }

    await pricingParametersService.deleteParameter(id);
    
    // Invalider le cache VisionService après suppression
    await visionService.invalidateConfigCache();
    
    res.json({
      success: true,
      message: 'Paramètre supprimé avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la suppression du paramètre:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la suppression du paramètre' 
    });
  }
});

// POST /api/pricing-parameters/reset-defaults - Réinitialiser les paramètres par défaut
pricingParametersRouter.post('/reset-defaults', requireSuperAdmin, async (req, res) => {
  try {
    await pricingParametersService.initializeDefaultParameters();
    
    // Invalider le cache VisionService après réinitialisation
    await visionService.invalidateConfigCache();
    
    res.json({
      success: true,
      message: 'Paramètres par défaut réinitialisés avec succès'
    });
  } catch (error) {
    console.error('Erreur lors de la réinitialisation:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de la réinitialisation' 
    });
  }
});

// GET /api/pricing-parameters/export - Exporter tous les paramètres
pricingParametersRouter.get('/export', requireSuperAdmin, async (req, res) => {
  try {
    const parameters = await pricingParametersService.exportParameters();
    res.json({
      success: true,
      data: parameters,
      exportDate: new Date().toISOString(),
      count: parameters.length
    });
  } catch (error) {
    console.error('Erreur lors de l\'export:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de l\'export' 
    });
  }
});

// POST /api/pricing-parameters/import - Importer des paramètres depuis un backup
pricingParametersRouter.post('/import', requireSuperAdmin, async (req, res) => {
  try {
    const { parameters } = req.body;
    
    if (!Array.isArray(parameters)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Le format d\'import doit contenir un tableau de paramètres' 
      });
    }

    // Valider chaque paramètre
    for (const param of parameters) {
      const validationResult = insertPricingParameterSchema.safeParse(param);
      if (!validationResult.success) {
        return res.status(400).json({ 
          success: false, 
          error: `Paramètre invalide: ${param.parameterName}`, 
          details: validationResult.error.errors 
        });
      }
    }

    await pricingParametersService.importParameters(parameters);
    
    // Invalider le cache VisionService après import
    await visionService.invalidateConfigCache();
    
    res.json({
      success: true,
      message: `${parameters.length} paramètres importés avec succès`
    });
  } catch (error) {
    console.error('Erreur lors de l\'import:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Erreur lors de l\'import' 
    });
  }
});

console.log('Routes de configuration des paramètres de pricing initialisées');