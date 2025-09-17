import { eq, and } from "drizzle-orm";
import { db } from "./db.js";
import { pricingParameters, type PricingParameter, type InsertPricingParameter } from "@shared/schema.js";

export class PricingParametersService {
  
  // Récupérer tous les paramètres par catégorie
  async getParametersByCategory(category: string): Promise<PricingParameter[]> {
    const result = await db
      .select()
      .from(pricingParameters)
      .where(and(
        eq(pricingParameters.category, category),
        eq(pricingParameters.isActive, true)
      ))
      .orderBy(pricingParameters.order, pricingParameters.subcategory);
    
    return result;
  }

  // Récupérer un paramètre spécifique
  async getParameter(category: string, subcategory: string, parameterName: string): Promise<PricingParameter | null> {
    const result = await db
      .select()
      .from(pricingParameters)
      .where(and(
        eq(pricingParameters.category, category),
        eq(pricingParameters.subcategory, subcategory),
        eq(pricingParameters.parameterName, parameterName),
        eq(pricingParameters.isActive, true)
      ))
      .limit(1);
    
    return result[0] || null;
  }

  // Récupérer un paramètre par ID
  async getParameterById(id: number): Promise<PricingParameter | null> {
    const result = await db
      .select()
      .from(pricingParameters)
      .where(and(
        eq(pricingParameters.id, id),
        eq(pricingParameters.isActive, true)
      ))
      .limit(1);
    
    return result[0] || null;
  }

  // Récupérer la valeur d'un paramètre
  async getParameterValue(category: string, subcategory: string, parameterName: string, defaultValue: number = 0): Promise<number> {
    const parameter = await this.getParameter(category, subcategory, parameterName);
    return parameter?.parameterValue || defaultValue;
  }

  // Mettre à jour un paramètre
  async updateParameter(id: number, updates: Partial<InsertPricingParameter>): Promise<PricingParameter> {
    const result = await db
      .update(pricingParameters)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(pricingParameters.id, id))
      .returning();
    
    if (result.length === 0) {
      throw new Error(`Paramètre avec l'ID ${id} non trouvé`);
    }
    
    return result[0];
  }

  // Créer un nouveau paramètre
  async createParameter(parameterData: InsertPricingParameter): Promise<PricingParameter> {
    const result = await db
      .insert(pricingParameters)
      .values(parameterData)
      .returning();
    
    return result[0];
  }

  // Supprimer un paramètre (soft delete)
  async deleteParameter(id: number): Promise<void> {
    await db
      .update(pricingParameters)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(pricingParameters.id, id));
  }

  // Récupérer tous les paramètres pour l'interface admin
  async getAllParameters(): Promise<Record<string, PricingParameter[]>> {
    const allParameters = await db
      .select()
      .from(pricingParameters)
      .where(eq(pricingParameters.isActive, true))
      .orderBy(pricingParameters.category, pricingParameters.order, pricingParameters.subcategory);
    
    // Grouper par catégorie
    const grouped: Record<string, PricingParameter[]> = {};
    for (const param of allParameters) {
      if (!grouped[param.category]) {
        grouped[param.category] = [];
      }
      grouped[param.category].push(param);
    }
    
    return grouped;
  }

  // Initialiser les paramètres par défaut
  async initializeDefaultParameters(): Promise<void> {
    console.log('[PricingParameters] Initialisation des paramètres par défaut...');

    // Définir tous les paramètres par défaut du système
    const defaultParameters: InsertPricingParameter[] = [
      // Vision Analysis Weights (for aggregation)
      { category: 'vision_weights', subcategory: 'screen', parameterName: 'weight', parameterValue: 0.3, parameterType: 'percentage', description: 'Poids de l\'écran dans l\'analyse globale', unit: '%', minValue: 0, maxValue: 1, order: 1 },
      { category: 'vision_weights', subcategory: 'back', parameterName: 'weight', parameterValue: 0.3, parameterType: 'percentage', description: 'Poids du dos dans l\'analyse globale', unit: '%', minValue: 0, maxValue: 1, order: 2 },
      { category: 'vision_weights', subcategory: 'sideRight', parameterName: 'weight', parameterValue: 0.15, parameterType: 'percentage', description: 'Poids du côté droit dans l\'analyse globale', unit: '%', minValue: 0, maxValue: 1, order: 3 },
      { category: 'vision_weights', subcategory: 'sideLeft', parameterName: 'weight', parameterValue: 0.15, parameterType: 'percentage', description: 'Poids du côté gauche dans l\'analyse globale', unit: '%', minValue: 0, maxValue: 1, order: 4 },
      { category: 'vision_weights', subcategory: 'bottom', parameterName: 'weight', parameterValue: 0.1, parameterType: 'percentage', description: 'Poids du bas dans l\'analyse globale', unit: '%', minValue: 0, maxValue: 1, order: 5 },

      // Vision Analysis Part Factors (for severity adjustments)
      { category: 'vision_weights', subcategory: 'screen', parameterName: 'factor', parameterValue: 1.0, parameterType: 'number', description: 'Facteur de sévérité pour l\'écran', unit: '', minValue: 0.5, maxValue: 1.5, order: 6 },
      { category: 'vision_weights', subcategory: 'back', parameterName: 'factor', parameterValue: 0.95, parameterType: 'number', description: 'Facteur de sévérité pour le dos', unit: '', minValue: 0.5, maxValue: 1.5, order: 7 },
      { category: 'vision_weights', subcategory: 'sideRight', parameterName: 'factor', parameterValue: 0.9, parameterType: 'number', description: 'Facteur de sévérité pour le côté droit', unit: '', minValue: 0.5, maxValue: 1.5, order: 8 },
      { category: 'vision_weights', subcategory: 'sideLeft', parameterName: 'factor', parameterValue: 0.9, parameterType: 'number', description: 'Facteur de sévérité pour le côté gauche', unit: '', minValue: 0.5, maxValue: 1.5, order: 9 },
      { category: 'vision_weights', subcategory: 'bottom', parameterName: 'factor', parameterValue: 0.85, parameterType: 'number', description: 'Facteur de sévérité pour le bas', unit: '', minValue: 0.5, maxValue: 1.5, order: 10 },

      // Grade Thresholds
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'a_plus', parameterValue: 95, parameterType: 'number', description: 'Seuil minimum pour le grade A+', unit: 'points', minValue: 90, maxValue: 100, order: 1 },
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'a', parameterValue: 88, parameterType: 'number', description: 'Seuil minimum pour le grade A', unit: 'points', minValue: 80, maxValue: 94, order: 2 },
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'b_plus', parameterValue: 80, parameterType: 'number', description: 'Seuil minimum pour le grade B+', unit: 'points', minValue: 75, maxValue: 87, order: 3 },
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'b', parameterValue: 75, parameterType: 'number', description: 'Seuil minimum pour le grade B', unit: 'points', minValue: 70, maxValue: 79, order: 4 },
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'c_plus', parameterValue: 70, parameterType: 'number', description: 'Seuil minimum pour le grade C+', unit: 'points', minValue: 65, maxValue: 74, order: 5 },
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'c', parameterValue: 60, parameterType: 'number', description: 'Seuil minimum pour le grade C', unit: 'points', minValue: 55, maxValue: 69, order: 6 },
      { category: 'grade_thresholds', subcategory: 'general', parameterName: 'd', parameterValue: 50, parameterType: 'number', description: 'Seuil minimum pour le grade D', unit: 'points', minValue: 40, maxValue: 59, order: 7 },

      // Pricing Coefficients
      { category: 'pricing_coefficients', subcategory: 'general', parameterName: 'stock_pressure_ratio', parameterValue: 0.95, parameterType: 'number', description: 'Ratio de pression du stock', unit: '', minValue: 0.5, maxValue: 1.5, order: 1 },
      { category: 'pricing_coefficients', subcategory: 'general', parameterName: 'aging_penalty_per_day', parameterValue: 0.001, parameterType: 'number', description: 'Pénalité de vieillissement par jour', unit: '', minValue: 0, maxValue: 0.01, order: 2 },
      { category: 'pricing_coefficients', subcategory: 'general', parameterName: 'defect_penalty', parameterValue: 0.15, parameterType: 'percentage', description: 'Pénalité pour défauts', unit: '%', minValue: 0, maxValue: 0.5, order: 3 },
      { category: 'pricing_coefficients', subcategory: 'channel', parameterName: 'ebay', parameterValue: 1.05, parameterType: 'number', description: 'Coefficient canal eBay', unit: '', minValue: 0.8, maxValue: 1.5, order: 4 },
      { category: 'pricing_coefficients', subcategory: 'channel', parameterName: 'amazon', parameterValue: 1.10, parameterType: 'number', description: 'Coefficient canal Amazon', unit: '', minValue: 0.8, maxValue: 1.5, order: 5 },
      { category: 'pricing_coefficients', subcategory: 'channel', parameterName: 'direct', parameterValue: 1.00, parameterType: 'number', description: 'Coefficient canal direct', unit: '', minValue: 0.8, maxValue: 1.5, order: 6 },

      // Evaluation Factors
      { category: 'evaluation_factors', subcategory: 'ram', parameterName: 'extended_bonus', parameterValue: 50, parameterType: 'number', description: 'Bonus pour RAM étendue (16GB+)', unit: '€', minValue: 0, maxValue: 200, order: 1 },
      { category: 'evaluation_factors', subcategory: 'cosmetic', parameterName: 'case_wear_penalty', parameterValue: 5, parameterType: 'percentage', description: 'Pénalité pour usure de la coque', unit: '%', minValue: 0, maxValue: 20, order: 2 },
      { category: 'evaluation_factors', subcategory: 'functional', parameterName: 'screen_repair_base', parameterValue: 100, parameterType: 'number', description: 'Coût de base pour réparation écran', unit: '€', minValue: 50, maxValue: 300, order: 3 },
      { category: 'evaluation_factors', subcategory: 'functional', parameterName: 'battery_repair_base', parameterValue: 60, parameterType: 'number', description: 'Coût de base pour remplacement batterie', unit: '€', minValue: 30, maxValue: 150, order: 4 },

      // Defect Impact Factors
      { category: 'defect_impacts', subcategory: 'screen', parameterName: 'crack_major', parameterValue: 80, parameterType: 'percentage', description: 'Impact fissure majeure écran', unit: '%', minValue: 50, maxValue: 100, order: 1 },
      { category: 'defect_impacts', subcategory: 'screen', parameterName: 'crack_minor', parameterValue: 30, parameterType: 'percentage', description: 'Impact fissure mineure écran', unit: '%', minValue: 10, maxValue: 50, order: 2 },
      { category: 'defect_impacts', subcategory: 'screen', parameterName: 'scratch_deep', parameterValue: 20, parameterType: 'percentage', description: 'Impact rayure profonde écran', unit: '%', minValue: 10, maxValue: 40, order: 3 },
      { category: 'defect_impacts', subcategory: 'back', parameterName: 'scratch_deep', parameterValue: 15, parameterType: 'percentage', description: 'Impact rayure profonde dos', unit: '%', minValue: 5, maxValue: 30, order: 4 },
      { category: 'defect_impacts', subcategory: 'back', parameterName: 'dent', parameterValue: 25, parameterType: 'percentage', description: 'Impact bosselure dos', unit: '%', minValue: 10, maxValue: 40, order: 5 },
    ];

    // Insérer les paramètres par défaut seulement s'ils n'existent pas déjà
    for (const paramData of defaultParameters) {
      const existing = await this.getParameter(
        paramData.category,
        paramData.subcategory,
        paramData.parameterName
      );

      if (!existing) {
        await this.createParameter(paramData);
        console.log(`[PricingParameters] Créé: ${paramData.category}.${paramData.subcategory}.${paramData.parameterName}`);
      }
    }

    console.log('[PricingParameters] Initialisation des paramètres terminée');
  }

  // Valider les limites d'un paramètre
  validateParameterValue(parameter: PricingParameter, newValue: number): string | null {
    if (parameter.minValue !== null && newValue < parameter.minValue) {
      return `La valeur doit être supérieure ou égale à ${parameter.minValue}`;
    }
    
    if (parameter.maxValue !== null && newValue > parameter.maxValue) {
      return `La valeur doit être inférieure ou égale à ${parameter.maxValue}`;
    }
    
    return null; // Valide
  }

  // Export des paramètres pour backup
  async exportParameters(): Promise<PricingParameter[]> {
    return await db
      .select()
      .from(pricingParameters)
      .where(eq(pricingParameters.isActive, true));
  }

  // Import des paramètres depuis backup
  async importParameters(parameters: InsertPricingParameter[]): Promise<void> {
    for (const paramData of parameters) {
      const existing = await this.getParameter(
        paramData.category,
        paramData.subcategory,
        paramData.parameterName
      );

      if (existing) {
        await this.updateParameter(existing.id, paramData);
      } else {
        await this.createParameter(paramData);
      }
    }
  }
}

// Instance singleton
export const pricingParametersService = new PricingParametersService();