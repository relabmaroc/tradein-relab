import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Obtenir le chemin absolu dans un module ES
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Structure des coefficients de prix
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

// Chemin du fichier de stockage des coefficients
const COEFFICIENTS_FILE = path.join(__dirname, '../data/pricing_coefficients.json');

/**
 * Sauvegarde les coefficients dans un fichier JSON
 */
export async function savePricingCoefficients(coefficients: PricingCoefficients): Promise<PricingCoefficients> {
  try {
    // S'assurer que le répertoire data existe
    const dataDir = path.dirname(COEFFICIENTS_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    
    // Écrire les coefficients dans le fichier
    fs.writeFileSync(COEFFICIENTS_FILE, JSON.stringify(coefficients, null, 2));
    console.log('Coefficients de prix sauvegardés:', coefficients);
    return coefficients;
  } catch (error) {
    console.error('Erreur lors de la sauvegarde des coefficients:', error);
    throw new Error('Impossible de sauvegarder les coefficients de prix');
  }
}

/**
 * Récupère les coefficients depuis le fichier JSON ou utilise les valeurs par défaut
 */
export function getPricingCoefficients(): PricingCoefficients {
  try {
    // Vérifier si le fichier existe
    if (fs.existsSync(COEFFICIENTS_FILE)) {
      const data = fs.readFileSync(COEFFICIENTS_FILE, 'utf-8');
      const coefficients = JSON.parse(data) as PricingCoefficients;
      return validateCoefficients(coefficients);
    }
    
    // Si le fichier n'existe pas, créer avec les valeurs par défaut
    savePricingCoefficients(defaultCoefficients);
    return defaultCoefficients;
  } catch (error) {
    console.error('Erreur lors de la lecture des coefficients, utilisation des valeurs par défaut:', error);
    return defaultCoefficients;
  }
}

/**
 * Valide et complète les coefficients manquants avec des valeurs par défaut
 */
function validateCoefficients(coefficients: Partial<PricingCoefficients>): PricingCoefficients {
  // S'assurer que toutes les propriétés sont présentes
  const validatedCoefficients = { ...defaultCoefficients };
  
  // Vérifier et remplacer chaque valeur si elle est valide
  if (isValidNumber(coefficients.stockPressureRatio)) {
    validatedCoefficients.stockPressureRatio = coefficients.stockPressureRatio!;
  }
  
  if (isValidNumber(coefficients.agingPenaltyPerDay)) {
    validatedCoefficients.agingPenaltyPerDay = coefficients.agingPenaltyPerDay!;
  }
  
  if (isValidNumber(coefficients.defectPenalty)) {
    validatedCoefficients.defectPenalty = coefficients.defectPenalty!;
  }
  
  if (isValidNumber(coefficients.channelEbay)) {
    validatedCoefficients.channelEbay = coefficients.channelEbay!;
  }
  
  if (isValidNumber(coefficients.channelAmazon)) {
    validatedCoefficients.channelAmazon = coefficients.channelAmazon!;
  }
  
  if (isValidNumber(coefficients.channelDirect)) {
    validatedCoefficients.channelDirect = coefficients.channelDirect!;
  }
  
  if (isValidNumber(coefficients.marginRatioMin)) {
    validatedCoefficients.marginRatioMin = coefficients.marginRatioMin!;
  }
  
  if (isValidNumber(coefficients.marginRatioMax)) {
    validatedCoefficients.marginRatioMax = coefficients.marginRatioMax!;
  }
  
  return validatedCoefficients;
}

/**
 * Vérifie si une valeur est un nombre valide et non-NaN
 */
function isValidNumber(value: any): boolean {
  return typeof value === 'number' && !isNaN(value);
}