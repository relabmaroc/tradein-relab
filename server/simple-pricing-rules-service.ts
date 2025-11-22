/**
 * Service pour gérer les règles de pricing simples et configurables
 * Basé sur SimplePriceService mais avec des règles configurables
 */

import { eq, and } from "drizzle-orm";
import { db } from "./db.js";
import { gradeDiscounts } from "@shared/schema.js";
import { storage } from "./storage.js";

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
  batteryDiscountRate: number;
}

export class SimplePricingRulesService {
  
  /**
   * Valeurs par défaut hardcodées du SimplePriceService
   */
  private static getDefaultRules(): SimplePricingRules {
    return {
      cosmetic: [
        { grade: "A", screenDiscount: 0, caseDiscount: 0, description: "Parfait état" },
        { grade: "B", screenDiscount: 8, caseDiscount: 8, description: "Très bon état" },
        { grade: "C", screenDiscount: 18, caseDiscount: 18, description: "Bon état" },
        { grade: "D", screenDiscount: 35, caseDiscount: 35, description: "État acceptable" }
      ],
      functional: [
        { grade: "B", discount: 15, description: "Problème mineur" },
        { grade: "C", discount: 30, description: "Problème modéré" },
        { grade: "D", discount: 50, description: "Problème important" },
        { grade: "E", discount: 70, description: "Problème majeur" }
      ],
      thresholds: [
        { component: "Écran", threshold: 60, description: "Points minimum pour éviter la réparation" },
        { component: "Dos", threshold: 70, description: "Points minimum pour éviter la réparation" }
      ],
      repairs: [
        { component: "screen", cost: 280, description: "Réparation écran iPhone 13 Pro" },
        { component: "battery", cost: 89, description: "Remplacement batterie" },
        { component: "back_glass", cost: 150, description: "Réparation vitre arrière" },
        { component: "camera", cost: 120, description: "Réparation caméra" },
        { component: "speaker", cost: 60, description: "Réparation haut-parleur" }
      ],
      roundingInterval: 10,
      batteryDiscountRate: 0.7
    };
  }

  /**
   * Récupérer toutes les règles de pricing simples
   */
  static async getRules(): Promise<SimplePricingRules> {
    try {
      // Récupérer les règles sauvegardées depuis le storage
      const savedRules = await storage.getSimplePricingRules();
      
      // Si des règles sont sauvegardées, les retourner, sinon utiliser les règles par défaut
      if (savedRules) {
        console.log('[SimplePricingRules] Utilisation des règles persistées');
        return savedRules;
      }
      
      console.log('[SimplePricingRules] Utilisation des règles par défaut');
      return this.getDefaultRules();
    } catch (error) {
      console.error('[SimplePricingRules] Erreur lors de la récupération:', error);
      return this.getDefaultRules();
    }
  }

  /**
   * Sauvegarder les règles de pricing simples
   */
  static async saveRules(rules: SimplePricingRules): Promise<boolean> {
    try {
      console.log('[SimplePricingRules] Sauvegarde des règles:');
      console.log('- Règles cosmétiques:', rules.cosmetic);
      console.log('- Règles fonctionnelles:', rules.functional);
      console.log('- Seuils de réparation:', rules.thresholds);
      console.log('- Coûts de réparation:', rules.repairs);
      console.log('- Taux de décote batterie:', rules.batteryDiscountRate);

      // Validation des données
      this.validateRules(rules);

      // Sauvegarder en storage
      await storage.saveSimplePricingRules(rules);

      // Synchroniser avec les gradeDiscounts existants si nécessaire
      await this.syncGradeDiscounts(rules.cosmetic);

      console.log('[SimplePricingRules] ✅ Règles sauvegardées avec succès');
      return true;

    } catch (error) {
      console.error('[SimplePricingRules] Erreur lors de la sauvegarde:', error);
      throw new Error(`Erreur lors de la sauvegarde: ${error instanceof Error ? error.message : 'Erreur inconnue'}`);
    }
  }

  /**
   * Valider les règles avant sauvegarde
   */
  private static validateRules(rules: SimplePricingRules): void {
    // Validation des règles cosmétiques
    for (const rule of rules.cosmetic) {
      if (!rule.grade || rule.screenDiscount < 0 || rule.screenDiscount > 100) {
        throw new Error(`Règle cosmétique invalide pour le grade ${rule.grade}`);
      }
      if (rule.caseDiscount < 0 || rule.caseDiscount > 100) {
        throw new Error(`Décote coque invalide pour le grade ${rule.grade}`);
      }
    }

    // Validation des règles fonctionnelles
    for (const rule of rules.functional) {
      if (!rule.grade || rule.discount < 0 || rule.discount > 100) {
        throw new Error(`Règle fonctionnelle invalide pour le grade ${rule.grade}`);
      }
    }

    // Validation des seuils
    for (const threshold of rules.thresholds) {
      if (!threshold.component || threshold.threshold < 0 || threshold.threshold > 100) {
        throw new Error(`Seuil invalide pour ${threshold.component}`);
      }
    }

    // Validation des coûts de réparation
    for (const repair of rules.repairs) {
      if (!repair.component || repair.cost < 0) {
        throw new Error(`Coût de réparation invalide pour ${repair.component}`);
      }
    }

    // Validation arrondi
    if (rules.roundingInterval <= 0) {
      throw new Error('Intervalle d\'arrondi doit être positif');
    }

    // Validation taux de décote batterie
    if (typeof rules.batteryDiscountRate !== 'number' || rules.batteryDiscountRate < 0 || rules.batteryDiscountRate > 10) {
      throw new Error('Taux de décote batterie doit être entre 0 et 10');
    }
  }

  /**
   * Synchroniser avec la table gradeDiscounts existante
   */
  private static async syncGradeDiscounts(cosmeticRules: CosmeticGradeRule[]): Promise<void> {
    try {
      // Synchroniser les décotes d'écran
      for (const rule of cosmeticRules) {
        await this.upsertGradeDiscount('ecran', rule.grade, rule.screenDiscount, `Décote écran ${rule.description}`);
        await this.upsertGradeDiscount('coque', rule.grade, rule.caseDiscount, `Décote coque ${rule.description}`);
      }
    } catch (error) {
      console.error('[SimplePricingRules] Erreur sync gradeDiscounts:', error);
    }
  }

  /**
   * Insérer ou mettre à jour une décote de grade
   */
  private static async upsertGradeDiscount(type: string, grade: string, discountPercentage: number, description: string): Promise<void> {
    try {
      const existing = await db
        .select()
        .from(gradeDiscounts)
        .where(and(
          eq(gradeDiscounts.type, type),
          eq(gradeDiscounts.grade, grade)
        ))
        .limit(1);

      if (existing.length > 0) {
        // Mettre à jour
        await db
          .update(gradeDiscounts)
          .set({ 
            discountPercentage,
            description,
            updatedAt: new Date()
          })
          .where(and(
            eq(gradeDiscounts.type, type),
            eq(gradeDiscounts.grade, grade)
          ));
      } else {
        // Insérer
        await db
          .insert(gradeDiscounts)
          .values({
            type,
            grade,
            discountPercentage,
            description
          });
      }
    } catch (error) {
      console.error(`[SimplePricingRules] Erreur upsert ${type}/${grade}:`, error);
    }
  }

  /**
   * Calculer le prix selon les règles configurées
   * Version configurable de SimplePriceService.calculatePrice
   */
  static async calculatePriceWithRules(
    rules: SimplePricingRules,
    analysis: {
      model: string;
      basePrice: number;
      imeiVerification?: { isBlacklisted?: boolean };
      securityStatus?: { carrierLock?: string };
      screenGrade?: string;
      caseGrade?: string;
      detectedIssues?: string[];
    }
  ) {
    try {
      console.log(`[SimplePricingRules] Calcul pour ${analysis.model}`);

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

      // 2. Décotes cosmétiques avec règles configurables
      const cosmeticDeductions = this.calculateCosmeticDeductionsWithRules(
        rules.cosmetic,
        analysis.basePrice,
        analysis.screenGrade || 'C',
        analysis.caseGrade || 'C'
      );

      // 3. Décotes pannes avec règles configurables
      const repairDeductions = this.calculateRepairDeductionsWithRules(
        rules.repairs,
        analysis.detectedIssues || []
      );

      const totalDeductions = cosmeticDeductions + repairDeductions;
      // Aucun prix minimum - le prix peut descendre à 0€ selon les décotes
      const finalPrice = Math.max(0, analysis.basePrice - totalDeductions);

      console.log(`[SimplePricingRules] Prix calculé: ${finalPrice}€ (base: ${analysis.basePrice}€, décotes: -${totalDeductions}€)`);

      return {
        success: true,
        finalPrice,
        breakdown: {
          basePrice: analysis.basePrice,
          cosmeticDeductions,
          repairDeductions,
          totalDeductions
        }
      };

    } catch (error) {
      console.error('[SimplePricingRules] Erreur calcul:', error);
      return {
        success: false,
        error: `Erreur de calcul: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      };
    }
  }

  /**
   * Calcul des décotes cosmétiques avec règles configurables
   */
  private static calculateCosmeticDeductionsWithRules(
    cosmeticRules: CosmeticGradeRule[],
    basePrice: number,
    screenGrade: string,
    caseGrade: string
  ): number {
    const screenRule = cosmeticRules.find(r => r.grade === screenGrade.replace(/[+-]/g, ''));
    const caseRule = cosmeticRules.find(r => r.grade === caseGrade.replace(/[+-]/g, ''));

    const screenDiscount = screenRule?.screenDiscount || 20; // Fallback
    const caseDiscount = caseRule?.caseDiscount || 20; // Fallback

    const screenDeduction = Math.round(basePrice * (screenDiscount / 100));
    const caseDeduction = Math.round(basePrice * (caseDiscount / 100));

    return screenDeduction + caseDeduction;
  }

  /**
   * Calcul des décotes pannes avec règles configurables
   */
  private static calculateRepairDeductionsWithRules(
    repairRules: RepairCostRule[],
    issues: string[]
  ): number {
    let totalRepairCost = 0;

    for (const issue of issues) {
      const issueLower = issue.toLowerCase();
      
      let matchedRule: RepairCostRule | undefined;

      if (issueLower.includes('screen') || issueLower.includes('écran')) {
        matchedRule = repairRules.find(r => r.component === 'screen');
      } else if (issueLower.includes('battery') || issueLower.includes('batterie')) {
        matchedRule = repairRules.find(r => r.component === 'battery');
      } else if (issueLower.includes('back') || issueLower.includes('dos')) {
        matchedRule = repairRules.find(r => r.component === 'back_glass');
      } else if (issueLower.includes('camera')) {
        matchedRule = repairRules.find(r => r.component === 'camera');
      } else if (issueLower.includes('speaker') || issueLower.includes('haut-parleur')) {
        matchedRule = repairRules.find(r => r.component === 'speaker');
      }

      if (matchedRule) {
        totalRepairCost += matchedRule.cost;
      }
    }

    return totalRepairCost;
  }
}