/**
 * Service de calcul de prix pour les appareils trade-in
 * Basé sur les critères de sécurité, grading cosmétique et pannes
 */

import { storage } from './storage';

// Interface pour les résultats d'analyse
export interface DeviceAnalysisResult {
  model: string;
  serial?: string;
  imei?: string;
  color?: string;
  capacity?: string;
  batteryHealth?: string;
  securityStatus?: {
    iCloudLock?: string;
    findMyiPhone?: string;
    carrierLock?: string;
  };
  imeiVerification?: {
    isValid: boolean;
    isBlacklisted?: boolean;
    source?: string;
  };
  // Grades cosmétiques
  screenGrade?: string;
  caseGrade?: string;
  // Pannes détectées
  detectedIssues?: string[];
}

// Interface pour le résultat du calcul de prix
export interface PriceCalculationResult {
  success: boolean;
  finalPrice?: number;
  breakdown?: {
    basePrice: number;
    cosmeticDeductions: {
      screenDeduction: number;
      caseDeduction: number;
      totalCosmetic: number;
    };
    repairDeductions: {
      items: Array<{
        issue: string;
        cost: number;
      }>;
      totalRepair: number;
    };
    securityIssues: string[];
  };
  error?: string;
  disqualified?: boolean;
  disqualificationReason?: string;
}

/**
 * Service principal de calcul de prix
 */
export class PriceCalculationService {
  
  /**
   * Calcule le prix final d'un appareil basé sur l'analyse
   */
  static async calculatePrice(analysisResult: DeviceAnalysisResult): Promise<PriceCalculationResult> {
    try {
      console.log(`[PriceCalculation] Calcul du prix pour ${analysisResult.model}`);

      // 1. Vérifications de sécurité (critères d'éligibilité)
      const securityCheck = this.checkSecurityEligibility(analysisResult);
      if (!securityCheck.eligible) {
        return {
          success: false,
          disqualified: true,
          disqualificationReason: securityCheck.reason,
          error: `Appareil non éligible: ${securityCheck.reason}`
        };
      }

      // 2. Récupérer le prix de base depuis la base de données
      const basePrice = await this.getBasePrice(analysisResult.model);
      if (!basePrice) {
        return {
          success: false,
          error: `Prix de base non trouvé pour le modèle: ${analysisResult.model}`
        };
      }

      // 3. Calculer les décotes cosmétiques
      const cosmeticDeductions = await this.calculateCosmeticDeductions(
        analysisResult.model,
        analysisResult.screenGrade || 'C',
        analysisResult.caseGrade || 'C'
      );

      // 4. Calculer les décotes pour pannes
      const repairDeductions = await this.calculateRepairDeductions(
        analysisResult.model,
        analysisResult.detectedIssues || []
      );

      // 5. Calcul du prix final
      const finalPrice = Math.max(0, 
        basePrice - cosmeticDeductions.totalCosmetic - repairDeductions.totalRepair
      );

      console.log(`[PriceCalculation] Prix calculé: ${finalPrice}€ (base: ${basePrice}€, cosmétique: -${cosmeticDeductions.totalCosmetic}€, réparations: -${repairDeductions.totalRepair}€)`);

      return {
        success: true,
        finalPrice,
        breakdown: {
          basePrice,
          cosmeticDeductions,
          repairDeductions,
          securityIssues: securityCheck.issues
        }
      };

    } catch (error) {
      console.error('[PriceCalculation] Erreur lors du calcul:', error);
      return {
        success: false,
        error: `Erreur lors du calcul: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Vérifie l'éligibilité de sécurité de l'appareil
   */
  private static checkSecurityEligibility(analysis: DeviceAnalysisResult): {
    eligible: boolean;
    reason?: string;
    issues: string[];
  } {
    const issues: string[] = [];

    // Vérification IMEI blacklist
    if (analysis.imeiVerification?.isBlacklisted === true) {
      issues.push('IMEI blacklisté');
      return {
        eligible: false,
        reason: 'IMEI blacklisté - appareil non éligible',
        issues
      };
    }

    // Vérification du blocage opérateur
    if (analysis.securityStatus?.carrierLock === 'Locked') {
      issues.push('Bloqué opérateur');
      return {
        eligible: false,
        reason: 'Appareil bloqué opérateur - non éligible',
        issues
      };
    }

    // Vérification iCloud (warning mais pas bloquant)
    if (analysis.securityStatus?.iCloudLock === 'Locked') {
      issues.push('iCloud activé (déduction supplémentaire)');
    }

    return {
      eligible: true,
      issues
    };
  }

  /**
   * Récupère le prix de base d'un modèle depuis la base de données
   */
  private static async getBasePrice(model: string): Promise<number | null> {
    try {
      // Normaliser le nom du modèle pour la recherche
      const normalizedModel = this.normalizeModelName(model);
      
      // Chercher dans la base de données par modèle
      const pricing = await storage.getDevicePricingByModel('Apple', normalizedModel);
      
      if (pricing) {
        return pricing.basePrice;
      }

      // Si pas trouvé, essayer avec des variantes courantes
      const modelVariants = this.getModelVariants(normalizedModel);
      for (const variant of modelVariants) {
        const variantPricing = await storage.getDevicePricingByModel('Apple', variant);
        if (variantPricing) {
          return variantPricing.basePrice;
        }
      }

      console.warn(`[PriceCalculation] Prix de base non trouvé pour: ${model} (normalisé: ${normalizedModel})`);
      return null;

    } catch (error) {
      console.error('[PriceCalculation] Erreur lors de la récupération du prix de base:', error);
      return null;
    }
  }

  /**
   * Calcule les décotes cosmétiques basées sur les grades écran et coque
   */
  private static async calculateCosmeticDeductions(
    model: string,
    screenGrade: string,
    caseGrade: string
  ): Promise<{
    screenDeduction: number;
    caseDeduction: number;
    totalCosmetic: number;
  }> {
    try {
      // Récupérer les pourcentages de décote depuis la base de données
      const screenDiscount = await this.getGradeDiscount(screenGrade);
      const caseDiscount = await this.getGradeDiscount(caseGrade);

      // Récupérer le prix de base pour calculer les décotes
      const basePrice = await this.getBasePrice(model) || 0;

      const screenDeduction = Math.round(basePrice * (screenDiscount / 100));
      const caseDeduction = Math.round(basePrice * (caseDiscount / 100));

      return {
        screenDeduction,
        caseDeduction,
        totalCosmetic: screenDeduction + caseDeduction
      };

    } catch (error) {
      console.error('[PriceCalculation] Erreur lors du calcul des décotes cosmétiques:', error);
      return {
        screenDeduction: 0,
        caseDeduction: 0,
        totalCosmetic: 0
      };
    }
  }

  /**
   * Calcule les décotes pour les pannes détectées
   */
  private static async calculateRepairDeductions(
    model: string,
    detectedIssues: string[]
  ): Promise<{
    items: Array<{ issue: string; cost: number }>;
    totalRepair: number;
  }> {
    try {
      const repairItems: Array<{ issue: string; cost: number }> = [];
      let totalRepair = 0;

      // Récupérer les coûts de réparation pour ce modèle
      const normalizedModel = this.normalizeModelName(model);
      const repairCosts = await storage.getRepairCostsByModel('Apple', normalizedModel);

      if (!repairCosts) {
        console.warn(`[PriceCalculation] Coûts de réparation non trouvés pour: ${model}`);
        return { items: [], totalRepair: 0 };
      }

      // Mapper les problèmes détectés aux coûts de réparation
      for (const issue of detectedIssues) {
        const cost = this.mapIssueToCost(issue, repairCosts);
        if (cost > 0) {
          repairItems.push({ issue, cost });
          totalRepair += cost;
        }
      }

      return {
        items: repairItems,
        totalRepair
      };

    } catch (error) {
      console.error('[PriceCalculation] Erreur lors du calcul des décotes de réparation:', error);
      return { items: [], totalRepair: 0 };
    }
  }

  /**
   * Récupère le pourcentage de décote pour un grade donné
   */
  private static async getGradeDiscount(grade: string): Promise<number> {
    try {
      // Normaliser le grade (supprimer les +/-)
      const normalizedGrade = grade.replace(/[+-]/g, '');
      
      // Récupérer depuis la base de données
      const gradeData = await storage.getGradeDiscountByGrade(normalizedGrade);
      
      if (gradeData) {
        return gradeData.discountPercentage;
      }

      // Valeurs par défaut si pas trouvées en base
      const defaultDiscounts: Record<string, number> = {
        'A': 0,   // Parfait
        'B': 5,   // Très bon
        'C': 15,  // Bon
        'D': 30   // Acceptable
      };

      return defaultDiscounts[normalizedGrade] || 20;

    } catch (error) {
      console.error('[PriceCalculation] Erreur lors de la récupération du grade:', error);
      return 20; // Décote par défaut
    }
  }

  /**
   * Mappe un problème détecté à un coût de réparation
   */
  private static mapIssueToCost(issue: string, repairCosts: any): number {
    const issueLower = issue.toLowerCase();

    if (issueLower.includes('screen') || issueLower.includes('écran') || issueLower.includes('display')) {
      return repairCosts.screenReplacement || 0;
    }

    if (issueLower.includes('battery') || issueLower.includes('batterie')) {
      return repairCosts.batteryReplacement || 0;
    }

    if (issueLower.includes('back') || issueLower.includes('dos') || issueLower.includes('glass')) {
      return repairCosts.backGlassReplacement || 0;
    }

    // Autres réparations depuis le JSON
    if (repairCosts.otherRepairs && typeof repairCosts.otherRepairs === 'object') {
      for (const [key, cost] of Object.entries(repairCosts.otherRepairs)) {
        if (issueLower.includes(key.toLowerCase())) {
          return typeof cost === 'number' ? cost : 0;
        }
      }
    }

    return 0;
  }

  /**
   * Normalise le nom du modèle pour la recherche en base
   */
  private static normalizeModelName(model: string): string {
    return model
      .replace(/^iPhone\s*/i, 'iPhone ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Génère des variantes du nom de modèle pour la recherche
   */
  private static getModelVariants(model: string): string[] {
    const variants: string[] = [];
    
    // Variantes avec/sans espaces
    variants.push(model.replace(/\s/g, ''));
    variants.push(model.replace(/iPhone(\d+)/i, 'iPhone $1'));
    
    // Variantes avec Pro/Max
    if (model.includes('Pro')) {
      variants.push(model.replace(' Pro', 'Pro'));
      variants.push(model.replace('Pro', ' Pro'));
    }
    
    return Array.from(new Set(variants)); // Supprimer les doublons
  }
}