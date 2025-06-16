import { InsertInventoryItem, InsertPriceRecommendation } from "../shared/schema/inventory";

/**
 * Configuration pour le système de prix dynamique
 * Les paramètres sont maintenant gérés via Excel uniquement
 */
export interface DynamicPricingConfig {
  // Impact de la rotation sur le prix (5% à 20%)
  rotationImpact: number;
  
  // Seuils pour la rotation rapide/lente
  fastRotationThreshold: number;
  slowRotationThreshold: number;
  
  // Multiplicateurs pour différents états de condition
  conditionMultipliers: {
    [key: string]: number;
  };
  
  // Ajustements par canal de vente
  channelAdjustments: {
    [key: string]: number;
  };
  
  // Pénalités pour l'âge du stock
  agingFactors: {
    daysThreshold: number;
    penaltyPerDay: number;
  };
  
  // Ajustements pour la santé de la batterie
  batteryHealthFactors: {
    excellentThreshold: number;
    goodThreshold: number;
    poorPenalty: number;
  };
}

/**
 * Configuration par défaut pour le système de prix dynamique
 * Utilisée uniquement si aucune configuration Excel n'est disponible
 */
const fallbackConfig: DynamicPricingConfig = {
  rotationImpact: 0.15, // 15% par défaut
  fastRotationThreshold: 0.8,
  slowRotationThreshold: 0.5,
  conditionMultipliers: {
    "Excellent": 1.0,
    "Good": 0.85,
    "Fair": 0.7,
    "Poor": 0.55
  },
  channelAdjustments: {
    "eBay": 1.05,
    "Amazon": 1.08,
    "Direct": 1.0,
    "Marketplace": 1.03
  },
  agingFactors: {
    daysThreshold: 30,
    penaltyPerDay: 0.002
  },
  batteryHealthFactors: {
    excellentThreshold: 0.9,
    goodThreshold: 0.8,
    poorPenalty: 0.15
  }
};

/**
 * Service pour le calcul des prix dynamiques avec interface configurable
 */
export class DynamicPricingService {
  private config: DynamicPricingConfig;

  constructor(config: DynamicPricingConfig = fallbackConfig) {
    this.config = config;
  }

  /**
   * Met à jour la configuration du système de prix dynamique
   */
  updateConfig(newConfig: Partial<DynamicPricingConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Récupère la configuration actuelle
   */
  getConfig(): DynamicPricingConfig {
    return { ...this.config };
  }

  /**
   * Calcule une recommandation de prix en utilisant la logique dynamique
   */
  calculateDynamicPrice(item: InsertInventoryItem, partnerId: number): InsertPriceRecommendation {
    let basePrice = item.resalePrice;
    let adjustments: string[] = [];
    let totalAdjustment = 1.0;

    // 1. Ajustement basé sur la rotation des stocks
    const rotationAdjustment = this.calculateRotationAdjustment(item.sellThroughRate);
    totalAdjustment *= rotationAdjustment.multiplier;
    adjustments.push(rotationAdjustment.reason);

    // 2. Ajustement basé sur l'état/condition
    const conditionAdjustment = this.calculateConditionAdjustment(item.condition);
    totalAdjustment *= conditionAdjustment.multiplier;
    adjustments.push(conditionAdjustment.reason);

    // 3. Ajustement basé sur le canal de vente
    const channelAdjustment = this.calculateChannelAdjustment(item.resaleChannel);
    totalAdjustment *= channelAdjustment.multiplier;
    adjustments.push(channelAdjustment.reason);

    // 4. Pénalité pour l'âge du stock
    const agingAdjustment = this.calculateAgingAdjustment(item.daysInStock);
    totalAdjustment *= agingAdjustment.multiplier;
    adjustments.push(agingAdjustment.reason);

    // 5. Ajustement pour la santé de la batterie
    const batteryAdjustment = this.calculateBatteryAdjustment(item.batteryHealth);
    totalAdjustment *= batteryAdjustment.multiplier;
    adjustments.push(batteryAdjustment.reason);

    // 6. Traitement des défauts
    const defectAdjustment = this.calculateDefectAdjustment(item.defects);
    totalAdjustment *= defectAdjustment.multiplier;
    adjustments.push(defectAdjustment.reason);

    const finalPrice = Math.round(basePrice * totalAdjustment);
    
    const reason = `Logique dynamique: ${adjustments.join(' ')} Prix final: ${finalPrice}€ (ajustement total: ${((totalAdjustment - 1) * 100).toFixed(1)}%)`;

    return {
      partnerId,
      deviceModel: item.deviceModel,
      storage: item.storage,
      condition: item.condition,
      recommendedPrice: finalPrice,
      reason,
      approved: false,
      inventory: item
    };
  }

  private calculateRotationAdjustment(sellThroughRate: number): { multiplier: number; reason: string } {
    if (sellThroughRate >= this.config.fastRotationThreshold) {
      const increase = 1 + this.config.rotationImpact;
      return {
        multiplier: increase,
        reason: `+${(this.config.rotationImpact * 100).toFixed(1)}% (rotation rapide: ${(sellThroughRate * 100).toFixed(1)}%).`
      };
    } else if (sellThroughRate <= this.config.slowRotationThreshold) {
      const decrease = 1 - (this.config.rotationImpact * 0.7);
      return {
        multiplier: decrease,
        reason: `-${(this.config.rotationImpact * 0.7 * 100).toFixed(1)}% (rotation lente: ${(sellThroughRate * 100).toFixed(1)}%).`
      };
    } else {
      return {
        multiplier: 1.0,
        reason: `Pas d'ajustement de rotation (${(sellThroughRate * 100).toFixed(1)}%).`
      };
    }
  }

  private calculateConditionAdjustment(condition: string): { multiplier: number; reason: string } {
    const multiplier = this.config.conditionMultipliers[condition] || 0.8;
    const change = ((multiplier - 1) * 100);
    return {
      multiplier,
      reason: `${change >= 0 ? '+' : ''}${change.toFixed(1)}% (état: ${condition}).`
    };
  }

  private calculateChannelAdjustment(channel: string): { multiplier: number; reason: string } {
    const multiplier = this.config.channelAdjustments[channel] || 1.0;
    const change = ((multiplier - 1) * 100);
    return {
      multiplier,
      reason: `${change >= 0 ? '+' : ''}${change.toFixed(1)}% (canal: ${channel}).`
    };
  }

  private calculateAgingAdjustment(daysInStock: number): { multiplier: number; reason: string } {
    if (daysInStock > this.config.agingFactors.daysThreshold) {
      const excessDays = daysInStock - this.config.agingFactors.daysThreshold;
      const penalty = excessDays * this.config.agingFactors.penaltyPerDay;
      const multiplier = Math.max(0.5, 1 - penalty);
      return {
        multiplier,
        reason: `-${(penalty * 100).toFixed(1)}% (${daysInStock} jours en stock).`
      };
    }
    return {
      multiplier: 1.0,
      reason: `Pas de pénalité d'âge (${daysInStock} jours).`
    };
  }

  private calculateBatteryAdjustment(batteryHealth: number): { multiplier: number; reason: string } {
    if (batteryHealth >= this.config.batteryHealthFactors.excellentThreshold) {
      return {
        multiplier: 1.0,
        reason: `Pas d'ajustement batterie (${(batteryHealth * 100).toFixed(0)}%).`
      };
    } else if (batteryHealth >= this.config.batteryHealthFactors.goodThreshold) {
      const reduction = (this.config.batteryHealthFactors.excellentThreshold - batteryHealth) * 0.5;
      return {
        multiplier: 1 - reduction,
        reason: `-${(reduction * 100).toFixed(1)}% (batterie: ${(batteryHealth * 100).toFixed(0)}%).`
      };
    } else {
      return {
        multiplier: 1 - this.config.batteryHealthFactors.poorPenalty,
        reason: `-${(this.config.batteryHealthFactors.poorPenalty * 100).toFixed(1)}% (batterie faible: ${(batteryHealth * 100).toFixed(0)}%).`
      };
    }
  }

  private calculateDefectAdjustment(defects?: string): { multiplier: number; reason: string } {
    if (!defects || defects.trim() === '') {
      return {
        multiplier: 1.0,
        reason: `Pas de défauts signalés.`
      };
    }

    // Estimation simple du nombre de défauts basée sur la longueur du texte
    const defectSeverity = Math.min(defects.length / 50, 1); // Normalise entre 0 et 1
    const penalty = defectSeverity * 0.1; // Maximum 10% de réduction
    
    return {
      multiplier: 1 - penalty,
      reason: `-${(penalty * 100).toFixed(1)}% (défauts détectés).`
    };
  }
}

export const dynamicPricingService = new DynamicPricingService();