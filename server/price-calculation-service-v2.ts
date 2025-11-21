/**
 * Enhanced Price Calculation Service with "Broken Screen" Logic
 * - If screenCracked=true: ignore screen grade, show conditional price (as if screen perfect)
 * - Separate endpoint for screen-only price calculation
 */

import { storage } from './storage';

export interface ConditionalPriceResult {
  basePrice: number;
  withoutScreenGrade: number; // Prix si on ignore le grade écran (écran incassable)
  screenGradeDeduction: number; // Coût du grade écran
  finalPriceWithScreenGrade: number; // Prix final avec grade écran appliqué
  isBroken: boolean;
  discountPercentage: number;
}

export class EnhancedPriceCalculationService {
  /**
   * Calculate conditional price when screen is cracked
   * Returns price WITHOUT screen grade + option to add screen-only price
   */
  static async calculateConditionalPrice(
    brand: string,
    model: string,
    caseGrade: string,
    screenGrade: string,
    screenCracked: boolean
  ): Promise<ConditionalPriceResult> {
    try {
      const normalizedBrand = brand.toLowerCase();
      const normalizedModel = model.toLowerCase();

      // Get base price
      const devicePricing = await storage.getDevicePricingByModel(normalizedBrand, normalizedModel);
      if (!devicePricing) {
        throw new Error(`Prix de base non trouvé pour: ${brand} ${model}`);
      }

      const basePrice = devicePricing.basePrice;

      // Get case grade discount (always applied)
      const caseDiscountData = await storage.getGradeDiscountByTypeAndGrade('general', caseGrade);
      const caseDiscount = caseDiscountData?.discountPercentage || 0;
      const caseDeduction = Math.round(basePrice * (caseDiscount / 100));

      let result: ConditionalPriceResult;

      if (screenCracked) {
        // Écran incassable: ignorer le grade écran, montrer le prix conditionnel
        result = {
          basePrice,
          withoutScreenGrade: Math.max(0, basePrice - caseDeduction),
          screenGradeDeduction: 0, // Pas de déduction écran
          finalPriceWithScreenGrade: 0, // À calculer séparément
          isBroken: true,
          discountPercentage: caseDiscount,
        };
      } else {
        // Écran intact: appliquer les deux grades
        const screenDiscountData = await storage.getGradeDiscountByTypeAndGrade('general', screenGrade);
        const screenDiscount = screenDiscountData?.discountPercentage || 0;
        const screenDeduction = Math.round(basePrice * (screenDiscount / 100));
        
        result = {
          basePrice,
          withoutScreenGrade: Math.max(0, basePrice - caseDeduction),
          screenGradeDeduction: screenDeduction,
          finalPriceWithScreenGrade: Math.max(0, basePrice - caseDeduction - screenDeduction),
          isBroken: false,
          discountPercentage: screenDiscount + caseDiscount,
        };
      }

      return result;
    } catch (error) {
      console.error('[EnhancedPriceCalculation] Error:', error);
      throw error;
    }
  }

  /**
   * Calculate SCREEN-ONLY price (après que l'écran a été réparé/remplacé)
   */
  static async calculateScreenOnlyPrice(
    brand: string,
    model: string,
    screenGrade: string
  ): Promise<{ screenPrice: number; discount: number }> {
    try {
      const normalizedBrand = brand.toLowerCase();
      const normalizedModel = model.toLowerCase();

      const devicePricing = await storage.getDevicePricingByModel(normalizedBrand, normalizedModel);
      if (!devicePricing) {
        throw new Error(`Prix de base non trouvé pour: ${brand} ${model}`);
      }

      const basePrice = devicePricing.basePrice;
      const screenDiscountData = await storage.getGradeDiscountByTypeAndGrade('general', screenGrade);
      const screenDiscount = screenDiscountData?.discountPercentage || 0;
      const screenDeduction = Math.round(basePrice * (screenDiscount / 100));

      return {
        screenPrice: Math.max(0, basePrice - screenDeduction),
        discount: screenDiscount,
      };
    } catch (error) {
      console.error('[EnhancedPriceCalculation] Error calculating screen-only price:', error);
      throw error;
    }
  }
}
