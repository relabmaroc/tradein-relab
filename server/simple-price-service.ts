/**
 * Service de calcul de prix simplifié basé sur vos critères :
 * 1. Vérifications de sécurité (non blacklisté, non bloqué opérateur)
 * 2. Décote cosmétique (grading écran/coque)
 * 3. Décote pannes (coûts de réparation)
 */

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
   * Calcule le prix final d'un appareil
   */
  static calculatePrice(analysis: {
    model: string;
    imeiVerification?: { isBlacklisted?: boolean };
    securityStatus?: { carrierLock?: string };
    screenGrade?: string;
    caseGrade?: string;
    detectedIssues?: string[];
  }): PriceResult {
    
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

      // 3. Décotes cosmétiques
      const cosmeticDeductions = this.calculateCosmeticDeductions(
        basePrice, 
        analysis.screenGrade || 'C', 
        analysis.caseGrade || 'C'
      );

      // 4. Décotes pannes
      const repairDeductions = this.calculateRepairDeductions(
        analysis.model,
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
   * Calcule les décotes cosmétiques
   */
  private static calculateCosmeticDeductions(basePrice: number, screenGrade: string, caseGrade: string): number {
    const gradeDiscounts: Record<string, number> = {
      'A': 0,   // Parfait
      'B': 8,   // Très bon
      'C': 18,  // Bon  
      'D': 35   // Acceptable
    };

    const screenDiscount = gradeDiscounts[screenGrade.replace(/[+-]/g, '')] || 20;
    const caseDiscount = gradeDiscounts[caseGrade.replace(/[+-]/g, '')] || 20;

    const screenDeduction = Math.round(basePrice * (screenDiscount / 100));
    const caseDeduction = Math.round(basePrice * (caseDiscount / 100));

    return screenDeduction + caseDeduction;
  }

  /**
   * Calcule les décotes pour pannes
   */
  private static calculateRepairDeductions(model: string, issues: string[]): number {
    const repairCosts: Record<string, Record<string, number>> = {
      'iPhone 13 Pro': {
        'screen': 280,
        'battery': 89,
        'back_glass': 150,
        'camera': 120,
        'speaker': 60
      },
      'iPhone 13': {
        'screen': 250,
        'battery': 89,
        'back_glass': 130,
        'camera': 100,
        'speaker': 60
      }
    };

    const modelCosts = repairCosts[model] || repairCosts['iPhone 13'];
    let totalRepairCost = 0;

    for (const issue of issues) {
      const issueLower = issue.toLowerCase();
      
      if (issueLower.includes('screen') || issueLower.includes('écran')) {
        totalRepairCost += modelCosts.screen || 250;
      } else if (issueLower.includes('battery') || issueLower.includes('batterie')) {
        totalRepairCost += modelCosts.battery || 89;
      } else if (issueLower.includes('back') || issueLower.includes('dos')) {
        totalRepairCost += modelCosts.back_glass || 130;
      } else if (issueLower.includes('camera')) {
        totalRepairCost += modelCosts.camera || 100;
      } else if (issueLower.includes('speaker') || issueLower.includes('haut-parleur')) {
        totalRepairCost += modelCosts.speaker || 60;
      }
    }

    return totalRepairCost;
  }
}