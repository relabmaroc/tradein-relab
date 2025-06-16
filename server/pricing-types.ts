/**
 * Interface pour les paramètres dynamiques de calcul de pricing
 */
export interface DynamicPricingParams {
  rotationImpact: 'low' | 'medium' | 'high' | 'very-high';
  priceAdjustment: number;
  stockThreshold: number;
  marginTarget: number;
}

/**
 * Type pour identifier le type de logique utilisée
 */
export type PricingLogicType = 'legacy' | 'dynamic';

/**
 * Interface pour la réponse des recommandations avec métadonnées
 */
export interface PricingRecommendationResponse {
  count: number;
  recommendations: any[];
  logic: PricingLogicType;
  params?: DynamicPricingParams;
}