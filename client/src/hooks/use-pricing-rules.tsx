import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

// Types pour les règles de pricing configurables
export interface CosmeticGradeRule {
  grade: string;
  screenDiscount: number;
  caseDiscount: number;
  description: string;
}

export interface FunctionalGradeRule {
  grade: string;
  discount: number;
  description: string;
}

export interface RepairCostRule {
  component: string;
  cost: number;
  description: string;
}

export interface RepairThreshold {
  component: string;
  threshold: number;
  description: string;
}

export interface SimplePricingRules {
  cosmetic: CosmeticGradeRule[];
  functional: FunctionalGradeRule[];
  thresholds: RepairThreshold[];
  repairs: RepairCostRule[];
  roundingInterval: number;
  batteryDiscountRate: number; // % de décote par % manquant de batterie (Apple)
  samsungBatteryWeakDeduction: number; // Décote fixe batterie faible Samsung (DHS)
}

/**
 * Hook pour récupérer les règles de pricing configurables
 */
export function usePricingRules() {
  return useQuery<SimplePricingRules>({
    queryKey: ['/api/admin/pricing-rules'],
    queryFn: async () => {
      console.log('[usePricingRules] Fetching pricing rules...');
      const response = await fetch('/api/admin/pricing-rules');
      if (!response.ok) {
        console.error('[usePricingRules] HTTP error:', response.status);
        throw new Error(`HTTP ${response.status}: Erreur lors de la récupération des règles`);
      }
      const data = await response.json();
      console.log('[usePricingRules] Rules loaded successfully:', data);
      return data as SimplePricingRules;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 3
  });
}

/**
 * Utilitaires pour travailler avec les règles de pricing
 */
export class PricingRulesUtil {
  
  /**
   * Trouve la décote cosmétique pour un grade donné
   */
  static getCosmeticDiscount(rules: SimplePricingRules, grade: string, partType: 'screen' | 'case'): number {
    const normalizedGrade = grade.replace(/[+-]/g, '');
    const rule = rules.cosmetic.find(r => r.grade === normalizedGrade);
    
    if (!rule) {
      console.warn(`[PricingRules] Grade cosmétique non trouvé: ${normalizedGrade}, utilisation de 20%`);
      return 20;
    }
    
    return partType === 'screen' ? rule.screenDiscount : rule.caseDiscount;
  }
  
  /**
   * Trouve la décote fonctionnelle pour un grade donné
   */
  static getFunctionalDiscount(rules: SimplePricingRules, grade: string): number {
    const normalizedGrade = grade.replace(/[+-]/g, '');
    const rule = rules.functional.find(r => r.grade === normalizedGrade);
    
    if (!rule) {
      console.warn(`[PricingRules] Grade fonctionnel non trouvé: ${normalizedGrade}, utilisation de 30%`);
      return 30;
    }
    
    return rule.discount;
  }
  
  /**
   * Trouve le seuil de réparation pour un composant donné
   */
  static getRepairThreshold(rules: SimplePricingRules, component: string): number {
    const rule = rules.thresholds.find(r => 
      r.component.toLowerCase() === component.toLowerCase()
    );
    
    if (!rule) {
      console.warn(`[PricingRules] Seuil non trouvé pour ${component}, utilisation de 60`);
      return 60;
    }
    
    return rule.threshold;
  }
  
  /**
   * Trouve le coût de réparation pour un composant donné
   */
  static getRepairCost(rules: SimplePricingRules, component: string): number {
    const rule = rules.repairs.find(r => 
      r.component.toLowerCase() === component.toLowerCase() ||
      component.toLowerCase().includes(r.component.toLowerCase())
    );
    
    if (!rule) {
      console.warn(`[PricingRules] Coût de réparation non trouvé pour ${component}, utilisation de 100`);
      return 100;
    }
    
    return rule.cost;
  }

  /**
   * Calcule les décotes cosmétiques avec les règles configurables
   */
  static calculateCosmeticDeductions(
    rules: SimplePricingRules, 
    basePrice: number, 
    screenGrade: string, 
    caseGrade: string
  ): number {
    const screenDiscount = this.getCosmeticDiscount(rules, screenGrade, 'screen');
    const caseDiscount = this.getCosmeticDiscount(rules, caseGrade, 'case');

    const screenDeduction = Math.round(basePrice * (screenDiscount / 100));
    const caseDeduction = Math.round(basePrice * (caseDiscount / 100));

    return screenDeduction + caseDeduction;
  }

  /**
   * Calcule les décotes de réparation avec les règles configurables
   */
  static calculateRepairDeductions(rules: SimplePricingRules, issues: string[]): number {
    let totalRepairCost = 0;

    for (const issue of issues) {
      const issueLower = issue.toLowerCase();
      
      if (issueLower.includes('screen') || issueLower.includes('écran')) {
        totalRepairCost += this.getRepairCost(rules, 'screen');
      } else if (issueLower.includes('battery') || issueLower.includes('batterie')) {
        totalRepairCost += this.getRepairCost(rules, 'battery');
      } else if (issueLower.includes('back') || issueLower.includes('dos')) {
        totalRepairCost += this.getRepairCost(rules, 'back_glass');
      } else if (issueLower.includes('camera')) {
        totalRepairCost += this.getRepairCost(rules, 'camera');
      } else if (issueLower.includes('speaker') || issueLower.includes('haut-parleur')) {
        totalRepairCost += this.getRepairCost(rules, 'speaker');
      }
    }

    return totalRepairCost;
  }
  
  /**
   * Détermine si une réparation est nécessaire selon les seuils configurés
   */
  static needsRepair(rules: SimplePricingRules, component: string, score: number): boolean {
    const threshold = this.getRepairThreshold(rules, component);
    return score < threshold;
  }

  /**
   * Récupère le taux de décote batterie configurable (Apple)
   */
  static getBatteryDiscountRate(rules: SimplePricingRules): number {
    return rules.batteryDiscountRate || 0.7; // Défaut à 0.7% si non configuré
  }

  /**
   * Récupère la décote fixe batterie faible Samsung (DHS)
   */
  static getSamsungBatteryWeakDeduction(rules: SimplePricingRules): number {
    return rules.samsungBatteryWeakDeduction ?? 500; // Défaut à 500 DHS si non configuré
  }
}