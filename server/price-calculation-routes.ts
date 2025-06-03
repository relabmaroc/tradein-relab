/**
 * Routes API pour le calcul de prix selon les critères :
 * - Vérifications de sécurité (non blacklisté, non bloqué opérateur)
 * - Décote cosmétique (grading écran/coque)
 * - Décote pannes (coûts de réparation)
 */

import { Router } from 'express';
import { PriceCalculationService } from './price-calculation-service';
import { storage } from './storage';

const router = Router();

/**
 * Test du calcul de prix avec des données d'exemple
 */
router.get('/api/price/test/:model', async (req, res) => {
  try {
    const { model } = req.params;
    const { screenGrade = 'B', caseGrade = 'B', issues = '' } = req.query;

    console.log(`[PriceCalculation] Test de calcul pour ${model}`);

    // Données d'exemple pour le test
    const testAnalysis = {
      model: model,
      serial: 'J7X9V7N7TL',
      imei: '350060428843544',
      color: 'Sierra Blue',
      capacity: '128GB',
      batteryHealth: 'Good',
      securityStatus: {
        iCloudLock: 'Unlocked',
        findMyiPhone: 'Disabled',
        carrierLock: 'Unlocked'
      },
      imeiVerification: {
        isValid: true,
        isBlacklisted: false,
        source: 'test'
      },
      screenGrade: screenGrade as string,
      caseGrade: caseGrade as string,
      detectedIssues: issues ? (issues as string).split(',') : []
    };

    const result = await PriceCalculationService.calculatePrice(testAnalysis);

    res.json({
      success: true,
      message: `Test de calcul de prix pour ${model}`,
      testParams: {
        model,
        screenGrade,
        caseGrade,
        issues: testAnalysis.detectedIssues
      },
      result
    });

  } catch (error) {
    console.error('[PriceCalculation] Erreur test:', error);
    res.status(500).json({
      success: false,
      error: `Erreur lors du test: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
    });
  }
});

/**
 * Calculer le prix pour un appareil avec données complètes
 */
router.post('/api/price/calculate', async (req, res) => {
  try {
    const deviceAnalysis = req.body;

    console.log(`[PriceCalculation] Calcul demandé pour:`, deviceAnalysis);

    const result = await PriceCalculationService.calculatePrice(deviceAnalysis);

    res.json({
      success: true,
      message: 'Calcul de prix effectué',
      result
    });

  } catch (error) {
    console.error('[PriceCalculation] Erreur calcul:', error);
    res.status(500).json({
      success: false,
      error: `Erreur lors du calcul: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
    });
  }
});

/**
 * Récupérer tous les prix de base des appareils
 */
router.get('/api/price/devices', async (req, res) => {
  try {
    const devices = await storage.getAllDevicePricing();
    res.json({
      success: true,
      devices
    });
  } catch (error) {
    console.error('[PriceCalculation] Erreur récupération devices:', error);
    res.status(500).json({
      success: false,
      error: 'Erreur lors de la récupération des prix'
    });
  }
});

/**
 * Récupérer tous les coûts de réparation
 */
router.get('/api/price/repairs', async (req, res) => {
  try {
    const repairs = await storage.getAllRepairCosts();
    res.json({
      success: true,
      repairs
    });
  } catch (error) {
    console.error('[PriceCalculation] Erreur récupération repairs:', error);
    res.status(500).json({
      success: false,
      error: 'Erreur lors de la récupération des coûts de réparation'
    });
  }
});

/**
 * Récupérer tous les grades et décotes
 */
router.get('/api/price/grades', async (req, res) => {
  try {
    const grades = await storage.getAllGradeDiscounts();
    res.json({
      success: true,
      grades
    });
  } catch (error) {
    console.error('[PriceCalculation] Erreur récupération grades:', error);
    res.status(500).json({
      success: false,
      error: 'Erreur lors de la récupération des grades'
    });
  }
});

export { router as priceCalculationRoutes };