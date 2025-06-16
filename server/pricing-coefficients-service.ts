// Structure des coefficients de prix (système legacy - statique)
export interface PricingCoefficients {
  // Coefficient de pression de stock (impacte le prix en fonction de la quantité)
  stockPressureRatio: number;
  
  // Pénalité pour les articles plus anciens
  agingPenaltyPerDay: number;
  
  // Pénalité pour les défauts signalés
  defectPenalty: number;
  
  // Coefficients par canal de vente
  channelEbay: number;
  channelAmazon: number;
  channelDirect: number;
  
  // Ratio de marge minimum et maximum (prix de revente / prix de reprise)
  marginRatioMin: number;
  marginRatioMax: number;

  // Support pour l'ancienne structure de canaux et marges
  channels: {
    [key: string]: number;
  };
  margins: {
    [key: string]: number;
  };
}

// Valeurs par défaut des coefficients
export const defaultCoefficients: PricingCoefficients = {
  stockPressureRatio: 0.95,
  agingPenaltyPerDay: 0.001,
  defectPenalty: 0.15, 
  channelEbay: 1.05,
  channelAmazon: 1.10,
  channelDirect: 1.00,
  marginRatioMin: 1.3,
  marginRatioMax: 1.6,
  channels: {
    'ebay': 1.05,
    'amazon': 1.10,
    'direct': 1.00,
    'marketplace': 1.08
  },
  margins: {
    'excellent': 0.8,
    'good': 0.75,
    'fair': 0.7,
    'poor': 0.6
  }
};

/**
 * Récupère les coefficients (système legacy - statique)
 * La configuration Excel est gérée par le système dynamique
 */
export function getPricingCoefficients(): PricingCoefficients {
  // Retourne directement les coefficients par défaut
  // Plus de fichier JSON - configuration Excel uniquement pour le système dynamique
  return defaultCoefficients;
}

