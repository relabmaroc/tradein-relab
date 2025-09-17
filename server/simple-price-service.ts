/**
 * Service de calcul de prix simplifié basé sur vos critères :
 * 1. Vérifications de sécurité (non blacklisté, non bloqué opérateur)
 * 2. Décote cosmétique (grading écran/coque)
 * 3. Décote pannes (coûts de réparation)
 * 
 * Utilise désormais les règles configurables via SimplePricingRulesService
 */

import { SimplePricingRulesService, type SimplePricingRules } from './simple-pricing-rules-service.js';

export interface PriceResult {
  success: boolean;
  finalPrice?: number;
  breakdown?: {
    basePrice: number;
    cosmeticDeductions: number;
    repairDeductions: number;
    totalDeductions: number;
  };
  disqualified?: boolean;
  disqualificationReason?: string;
  error?: string;
}

export class SimplePriceService {
  
  /**
   * Calcule le prix final d'un appareil avec les règles configurables
   */
  static async calculatePrice(analysis: {
    model: string;
    imeiVerification?: { isBlacklisted?: boolean };
    securityStatus?: { carrierLock?: string };
    screenGrade?: string;
    caseGrade?: string;
    detectedIssues?: string[];
  }): Promise<PriceResult> {
    
    try {
      console.log(`[SimplePricing] Calcul pour ${analysis.model}`);

      // 1. Vérifications de sécurité
      if (analysis.imeiVerification?.isBlacklisted === true) {
        return {
          success: false,
          disqualified: true,
          disqualificationReason: 'IMEI blacklisté - appareil non éligible'
        };
      }

      if (analysis.securityStatus?.carrierLock === 'Locked') {
        return {
          success: false,
          disqualified: true,
          disqualificationReason: 'Appareil bloqué opérateur - non éligible'
        };
      }

      // 2. Prix de base selon le modèle
      const basePrice = this.getBasePrice(analysis.model);
      if (!basePrice) {
        return {
          success: false,
          error: `Prix de base non trouvé pour ${analysis.model}`
        };
      }

      // 3. Récupérer les règles de pricing configurables
      const pricingRules = await SimplePricingRulesService.getRules();

      // 4. Décotes cosmétiques avec règles configurables
      const cosmeticDeductions = this.calculateCosmeticDeductionsWithRules(
        pricingRules,
        basePrice, 
        analysis.screenGrade || 'C', 
        analysis.caseGrade || 'C'
      );

      // 5. Décotes pannes avec règles configurables
      const repairDeductions = this.calculateRepairDeductionsWithRules(
        pricingRules,
        analysis.detectedIssues || []
      );

      const totalDeductions = cosmeticDeductions + repairDeductions;
      const finalPrice = Math.max(0, basePrice - totalDeductions);

      console.log(`[SimplePricing] Prix calculé: ${finalPrice}€ (base: ${basePrice}€, décotes: -${totalDeductions}€)`);

      return {
        success: true,
        finalPrice,
        breakdown: {
          basePrice,
          cosmeticDeductions,
          repairDeductions,
          totalDeductions
        }
      };

    } catch (error) {
      console.error('[SimplePricing] Erreur:', error);
      return {
        success: false,
        error: `Erreur de calcul: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Prix de base par modèle
   */
  private static getBasePrice(model: string): number | null {
    const prices: Record<string, number> = {
      'iPhone 13 Pro': 650,
      'iPhone 13': 500,
      'iPhone 13 mini': 450,
      'iPhone 13 Pro Max': 750,
      'iPhone 12': 400,
      'iPhone 12 Pro': 550,
      'iPhone 11': 300,
      'iPhone 11 Pro': 450
    };

    return prices[model] || null;
  }

  /**
   * Calcule les décotes cosmétiques avec les règles configurables
   */
  private static calculateCosmeticDeductionsWithRules(
    pricingRules: SimplePricingRules, 
    basePrice: number, 
    screenGrade: string, 
    caseGrade: string
  ): number {
    // Utiliser les règles configurables
    const screenDiscount = this.getCosmeticDiscount(pricingRules, screenGrade, 'screen');
    const caseDiscount = this.getCosmeticDiscount(pricingRules, caseGrade, 'case');

    const screenDeduction = Math.round(basePrice * (screenDiscount / 100));
    const caseDeduction = Math.round(basePrice * (caseDiscount / 100));

    return screenDeduction + caseDeduction;
  }

  /**
   * Trouve la décote cosmétique pour un grade donné selon les règles configurables
   */
  private static getCosmeticDiscount(pricingRules: SimplePricingRules, grade: string, partType: 'screen' | 'case'): number {
    const normalizedGrade = grade.replace(/[+-]/g, '');
    const rule = pricingRules.cosmetic.find(r => r.grade === normalizedGrade);
    
    if (!rule) {
      console.warn(`[SimplePricing] Grade cosmétique non trouvé: ${normalizedGrade}, utilisation de 20%`);
      return 20;
    }
    
    return partType === 'screen' ? rule.screenDiscount : rule.caseDiscount;
  }

  /**
   * Calcule les décotes pour pannes avec les règles configurables
   */
  private static calculateRepairDeductionsWithRules(pricingRules: SimplePricingRules, issues: string[]): number {
    let totalRepairCost = 0;

    for (const issue of issues) {
      const issueLower = issue.toLowerCase();
      
      if (issueLower.includes('screen') || issueLower.includes('écran')) {
        totalRepairCost += this.getRepairCost(pricingRules, 'screen');
      } else if (issueLower.includes('battery') || issueLower.includes('batterie')) {
        totalRepairCost += this.getRepairCost(pricingRules, 'battery');
      } else if (issueLower.includes('back') || issueLower.includes('dos')) {
        totalRepairCost += this.getRepairCost(pricingRules, 'back_glass');
      } else if (issueLower.includes('camera')) {
        totalRepairCost += this.getRepairCost(pricingRules, 'camera');
      } else if (issueLower.includes('speaker') || issueLower.includes('haut-parleur')) {
        totalRepairCost += this.getRepairCost(pricingRules, 'speaker');
      }
    }

    return totalRepairCost;
  }

  /**
   * Trouve le coût de réparation pour un composant donné selon les règles configurables
   */
  private static getRepairCost(pricingRules: SimplePricingRules, component: string): number {
    const rule = pricingRules.repairs.find(r => 
      r.component.toLowerCase() === component.toLowerCase() ||
      component.toLowerCase().includes(r.component.toLowerCase())
    );
    
    if (!rule) {
      console.warn(`[SimplePricing] Coût de réparation non trouvé pour ${component}, utilisation de 100`);
      return 100;
    }
    
    return rule.cost;
  }
}