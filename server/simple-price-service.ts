/**
 * Service de calcul de prix simplifié basé sur vos critères :
 * 1. Vérifications de sécurité (non blacklisté, non bloqué opérateur)
 * 2. Décote cosmétique (grading écran/coque)
 * 3. Décote pannes (coûts de réparation)
 * 
 * Utilise désormais les règles configurables via SimplePricingRulesService
 */

import { SimplePricingRulesService, type SimplePricingRules } from './simple-pricing-rules-service.js';
import { PricingService } from './pricing-service.js';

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

      // 2. Prix de base selon le modèle depuis la base de données
      const basePrice = await this.getBasePriceFromDatabase(analysis.model);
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

      // 5. Décotes pannes depuis la base de données
      const repairDeductions = await this.calculateRepairDeductionsFromDatabase(
        analysis.model,
        analysis.detectedIssues || []
      );

      const totalDeductions = cosmeticDeductions + repairDeductions;
      const rawPrice = basePrice - totalDeductions;
      
      // Appliquer le prix minimum configurable
      const finalPrice = Math.max(pricingRules.minimumPrice, rawPrice);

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
   * Prix de base par modèle depuis la base de données
   */
  private static async getBasePriceFromDatabase(model: string): Promise<number | null> {
    try {
      const pricingService = new PricingService();
      const allPricing = await pricingService.getDevicePricing();
      
      // Rechercher le prix exact par modèle
      const exactMatch = allPricing.find(p => p.model === model);
      if (exactMatch) {
        console.log(`[SimplePricing] Prix trouvé pour ${model}: ${exactMatch.basePrice}€`);
        return exactMatch.basePrice;
      }
      
      // Recherche partielle (pour les variantes)
      const partialMatch = allPricing.find(p => 
        model.toLowerCase().includes(p.model.toLowerCase()) ||
        p.model.toLowerCase().includes(model.toLowerCase())
      );
      
      if (partialMatch) {
        console.log(`[SimplePricing] Prix trouvé (match partiel) pour ${model}: ${partialMatch.basePrice}€`);
        return partialMatch.basePrice;
      }
      
      console.warn(`[SimplePricing] Aucun prix trouvé pour ${model}`);
      return null;
      
    } catch (error) {
      console.error('[SimplePricing] Erreur récupération prix:', error);
      return null;
    }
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
   * Calcule les décotes pour pannes depuis la base de données
   */
  private static async calculateRepairDeductionsFromDatabase(model: string, issues: string[]): Promise<number> {
    try {
      const pricingService = new PricingService();
      const allRepairCosts = await pricingService.getRepairCosts();
      
      // Trouver les coûts de réparation pour ce modèle
      const modelRepairCosts = allRepairCosts.find(rc => 
        rc.model === model || 
        model.toLowerCase().includes(rc.model.toLowerCase()) ||
        rc.model.toLowerCase().includes(model.toLowerCase())
      );
      
      if (!modelRepairCosts) {
        console.warn(`[SimplePricing] Aucun coût de réparation trouvé pour ${model}`);
        return 0;
      }
      
      let totalRepairCost = 0;
      const repairs = modelRepairCosts.repairs as any || {};
      
      for (const issue of issues) {
        const issueLower = issue.toLowerCase();
        let repairCost = 0;
        
        if (issueLower.includes('screen') || issueLower.includes('écran')) {
          repairCost = repairs.screen || repairs.ecran || 0;
        } else if (issueLower.includes('battery') || issueLower.includes('batterie')) {
          repairCost = repairs.battery || repairs.batterie || 0;
        } else if (issueLower.includes('back') || issueLower.includes('dos')) {
          repairCost = repairs.back_glass || repairs.back || repairs.dos || 0;
        } else if (issueLower.includes('camera')) {
          repairCost = repairs.camera || repairs.appareil_photo || 0;
        } else if (issueLower.includes('speaker') || issueLower.includes('haut-parleur')) {
          repairCost = repairs.speaker || repairs.haut_parleur || 0;
        }
        
        if (repairCost > 0) {
          console.log(`[SimplePricing] Coût réparation ${issue}: ${repairCost}€`);
          totalRepairCost += repairCost;
        }
      }
      
      return totalRepairCost;
      
    } catch (error) {
      console.error('[SimplePricing] Erreur récupération coûts réparation:', error);
      return 0;
    }
  }

  /**
   * Trouve le coût de réparation pour un composant donné selon les règles configurables (fallback)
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