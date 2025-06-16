import { db } from "./db";
import { partnerInventory, priceRecommendations, insertInventoryItemSchema, insertPriceRecommendationSchema } from "../shared/schema/inventory";
import { eq, and } from "drizzle-orm";
import type { InsertInventoryItem, InsertPriceRecommendation, InventoryItem, PriceRecommendation } from "../shared/schema/inventory";
import { getPricingCoefficients, PricingCoefficients } from "./pricing-coefficients-service";

/**
 * Service pour gérer les fonctionnalités d'inventaire des partenaires et les recommandations de prix
 */
class InventoryService {
  // Stockage temporaire pour les tests si la base de données n'est pas disponible
  private tempInventory: InsertInventoryItem[] = [];
  private tempRecommendations: InsertPriceRecommendation[] = [];

  /**
   * Ajouter un élément d'inventaire dans la base de données
   * @param item Les données d'inventaire à ajouter
   */
  async addInventoryItem(item: InsertInventoryItem): Promise<InventoryItem> {
    try {
      const [newItem] = await db.insert(partnerInventory).values(item).returning();
      return newItem;
    } catch (error) {
      console.error("Erreur lors de l'ajout de l'élément d'inventaire:", error);
      // Fallback en mémoire si la base de données n'est pas disponible
      const tempItem = { ...item, id: this.tempInventory.length + 1, createdAt: new Date(), updatedAt: new Date() };
      this.tempInventory.push(tempItem as any);
      return tempItem as InventoryItem;
    }
  }

  /**
   * Obtenir tous les éléments d'inventaire pour un partenaire
   * @param partnerId L'ID du partenaire
   */
  async getPartnerInventory(partnerId: number): Promise<InventoryItem[]> {
    try {
      return await db.select().from(partnerInventory).where(eq(partnerInventory.partnerId, partnerId));
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire du partenaire:", error);
      // Fallback en mémoire
      return this.tempInventory.filter(item => item.partnerId === partnerId) as InventoryItem[];
    }
  }

  /**
   * Supprimer tous les éléments d'inventaire d'un partenaire avant d'en ajouter de nouveaux
   * @param partnerId L'ID du partenaire
   */
  async clearPartnerInventory(partnerId: number): Promise<void> {
    try {
      await db.delete(partnerInventory).where(eq(partnerInventory.partnerId, partnerId));
    } catch (error) {
      console.error("Erreur lors de la suppression de l'inventaire du partenaire:", error);
      // Fallback en mémoire
      this.tempInventory = this.tempInventory.filter(item => item.partnerId !== partnerId);
    }
  }

  /**
   * Ajouter une recommandation de prix
   * @param recommendation La recommandation de prix à ajouter
   */
  async addPriceRecommendation(recommendation: InsertPriceRecommendation): Promise<PriceRecommendation> {
    try {
      const [newRecommendation] = await db.insert(priceRecommendations).values(recommendation).returning();
      return newRecommendation;
    } catch (error) {
      console.error("Erreur lors de l'ajout de la recommandation de prix:", error);
      // Fallback en mémoire
      const tempRecommendation = { 
        ...recommendation, 
        id: this.tempRecommendations.length + 1, 
        createdAt: new Date(), 
        updatedAt: new Date() 
      };
      this.tempRecommendations.push(tempRecommendation as any);
      return tempRecommendation as PriceRecommendation;
    }
  }

  /**
   * Obtenir toutes les recommandations de prix pour un partenaire
   * @param partnerId L'ID du partenaire
   */
  async getPartnerRecommendations(partnerId: number): Promise<PriceRecommendation[]> {
    try {
      return await db.select().from(priceRecommendations).where(eq(priceRecommendations.partnerId, partnerId));
    } catch (error) {
      console.error("Erreur lors de la récupération des recommandations pour le partenaire:", error);
      // Fallback en mémoire
      return this.tempRecommendations.filter(item => item.partnerId === partnerId) as PriceRecommendation[];
    }
  }

  /**
   * Mettre à jour l'approbation d'une recommandation de prix
   * @param partnerId L'ID du partenaire
   * @param deviceModel Le modèle d'appareil
   * @param storage La capacité de stockage
   * @param condition L'état de l'appareil
   * @param approved Statut d'approbation
   */
  async updateRecommendationApproval(
    partnerId: number, 
    deviceModel: string, 
    storage: string, 
    condition: string, 
    approved: boolean
  ): Promise<PriceRecommendation | null> {
    try {
      const [updatedRecommendation] = await db
        .update(priceRecommendations)
        .set({ approved, updatedAt: new Date() })
        .where(
          and(
            eq(priceRecommendations.partnerId, partnerId),
            eq(priceRecommendations.deviceModel, deviceModel),
            eq(priceRecommendations.storage, storage),
            eq(priceRecommendations.condition, condition)
          )
        )
        .returning();
      
      return updatedRecommendation || null;
    } catch (error) {
      console.error("Erreur lors de la mise à jour de l'approbation:", error);
      
      // Fallback en mémoire
      const index = this.tempRecommendations.findIndex(
        rec => rec.partnerId === partnerId && 
              rec.deviceModel === deviceModel &&
              rec.storage === storage &&
              rec.condition === condition
      );
      
      if (index !== -1) {
        this.tempRecommendations[index].approved = approved;
        this.tempRecommendations[index].updatedAt = new Date();
        return this.tempRecommendations[index] as PriceRecommendation;
      }
      
      return null;
    }
  }

  /**
   * Calculer une recommandation de prix basée sur les données d'inventaire
   * @param item L'élément d'inventaire
   * @param partnerId L'ID du partenaire
   */
  calculatePriceRecommendation(item: InsertInventoryItem, partnerId: number): InsertPriceRecommendation {
    // Récupérer les coefficients de prix configurés
    const coefficients = getPricingCoefficients();
    
    // Initialiser la recommandation avec le prix de revente comme base
    let recommendedPrice = item.resalePrice;
    let reason = "";

    // Ajuster en fonction de la quantité en stock et du coefficient de pression de stock
    if (item.quantityInStock > 10) {
      // Utiliser le coefficient de pression de stock pour calculer la réduction
      const stockPressureFactor = coefficients.stockPressureRatio;
      const stockReduction = Math.min(25, item.quantityInStock * (1 - stockPressureFactor) * 10);
      recommendedPrice *= (1 - stockReduction / 100);
      reason += `Prix réduit de ${stockReduction.toFixed(1)}% en raison d'un stock élevé (${item.quantityInStock} unités, coefficient: ${stockPressureFactor}). `;
    }

    // Ajuster en fonction du taux de rotation des stocks
    if (typeof item.sellThroughRate === 'number') {
      if (item.sellThroughRate > 0.7) {
        // Augmenter le prix pour les modèles qui se vendent rapidement
        recommendedPrice *= 1.1;
        reason += "Prix augmenté de 10% en raison d'un taux de rotation élevé. ";
      } else if (item.sellThroughRate < 0.3) {
        // Réduire le prix pour les modèles qui se vendent lentement
        recommendedPrice *= 0.9;
        reason += "Prix réduit de 10% en raison d'un taux de rotation faible. ";
      }
    }

    // Ajuster en fonction des jours en stock et de la pénalité de vieillissement
    if (item.daysInStock > 30) {
      // Utiliser le coefficient de pénalité de vieillissement
      const agingPenalty = coefficients.agingPenaltyPerDay;
      const daysAdjustment = Math.min(20, (item.daysInStock - 30) * agingPenalty * 100);
      recommendedPrice *= (1 - daysAdjustment / 100);
      reason += `Prix réduit de ${daysAdjustment.toFixed(1)}% car en stock depuis ${item.daysInStock} jours (pénalité journalière: ${(agingPenalty * 100).toFixed(2)}%). `;
    }

    // Ajuster en fonction de l'état de la batterie
    if (typeof item.batteryHealth === 'number') {
      // batteryHealth est maintenant un nombre entre 0 et 1
      const batteryPercentage = item.batteryHealth * 100;
      if (batteryPercentage < 85) {
        const batteryReduction = Math.min(20, (85 - batteryPercentage) * 0.5);
        recommendedPrice *= (1 - batteryReduction / 100);
        reason += `Prix réduit de ${batteryReduction.toFixed(1)}% en raison de la santé de la batterie à ${batteryPercentage.toFixed(0)}%. `;
      }
    }

    // Ajuster en fonction des défauts et du coefficient de pénalité pour défauts
    if (item.defects && item.defects.length > 0) {
      // Utiliser le coefficient de pénalité pour défauts
      const defectPenaltyCoeff = coefficients.defectPenalty;
      const defectFactor = Math.min(item.defects.length * 0.01, 1); // Facteur de 0 à 1 basé sur la longueur du texte
      const defectReduction = defectFactor * defectPenaltyCoeff * 100;
      recommendedPrice *= (1 - defectReduction / 100);
      reason += `Prix réduit de ${defectReduction.toFixed(1)}% en raison des défauts signalés (pénalité: ${(defectPenaltyCoeff * 100).toFixed(0)}%). `;
    }

    // Appliquer le coefficient du canal de revente
    let channelCoefficient = 1;
    if (item.resaleChannel) {
      const channel = item.resaleChannel.toLowerCase();
      if (channel.includes('ebay')) {
        channelCoefficient = coefficients.channelEbay;
        reason += `Ajustement selon le canal de vente eBay (coefficient: ${channelCoefficient}). `;
      } else if (channel.includes('amazon')) {
        channelCoefficient = coefficients.channelAmazon;
        reason += `Ajustement selon le canal de vente Amazon (coefficient: ${channelCoefficient}). `;
      } else if (channel.includes('direct') || channel.includes('store')) {
        channelCoefficient = coefficients.channelDirect;
        reason += `Ajustement selon le canal de vente direct/magasin (coefficient: ${channelCoefficient}). `;
      }
      recommendedPrice *= channelCoefficient;
    }

    // Appliquer la limite de ratio de marge (prix de revente / prix de reprise)
    const minTradeInPrice = item.resalePrice / coefficients.marginRatioMax;
    const maxTradeInPrice = item.resalePrice / coefficients.marginRatioMin;
    
    if (recommendedPrice < minTradeInPrice) {
      recommendedPrice = minTradeInPrice;
      reason += `Prix augmenté pour maintenir un ratio de marge maximum de ${coefficients.marginRatioMax}. `;
    } else if (recommendedPrice > maxTradeInPrice) {
      recommendedPrice = maxTradeInPrice;
      reason += `Prix réduit pour maintenir un ratio de marge minimum de ${coefficients.marginRatioMin}. `;
    }

    // Arrondir le prix recommandé au nombre entier le plus proche
    recommendedPrice = Math.round(recommendedPrice);

    return {
      partnerId,
      deviceModel: item.deviceModel,
      storage: item.storage,
      condition: item.condition,
      recommendedPrice,
      reason: reason.trim(),
      approved: false,
      inventory: item as any,
    };
  }

  /**
   * Génère automatiquement des recommandations de prix pour tous les éléments d'inventaire d'un partenaire
   * @param partnerId L'ID du partenaire
   */
  async generateRecommendationsForPartner(partnerId: number): Promise<PriceRecommendation[]> {
    try {
      console.log(`Génération de recommandations pour le partenaire ID ${partnerId}`);
      
      // 1. Supprimer les anciennes recommandations
      await db.delete(priceRecommendations).where(eq(priceRecommendations.partnerId, partnerId));
      
      // 2. Récupérer l'inventaire actuel
      const inventory = await this.getPartnerInventory(partnerId);
      console.log(`Nombre d'éléments d'inventaire trouvés: ${inventory.length}`);
      
      if (inventory.length === 0) {
        return [];
      }
      
      // 3. Générer une recommandation pour chaque élément d'inventaire
      const recommendations: PriceRecommendation[] = [];
      for (const item of inventory) {
        // Créer la recommandation
        const recommendation = this.calculatePriceRecommendation(item, partnerId);
        
        // Ajouter à la base de données
        const savedRecommendation = await this.addPriceRecommendation(recommendation);
        recommendations.push(savedRecommendation);
      }
      
      console.log(`${recommendations.length} recommandations générées avec succès`);
      return recommendations;
    } catch (error) {
      console.error("Erreur lors de la génération des recommandations:", error);
      return [];
    }
  }

  /**
   * Approuver une recommandation de prix
   * @param recommendationId L'ID de la recommandation à approuver
   */
  async approveRecommendation(recommendationId: number): Promise<PriceRecommendation> {
    try {
      const [updatedRecommendation] = await db
        .update(priceRecommendations)
        .set({ approved: true, updatedAt: new Date() })
        .where(eq(priceRecommendations.id, recommendationId))
        .returning();
      
      if (!updatedRecommendation) {
        throw new Error(`Recommandation avec l'ID ${recommendationId} non trouvée`);
      }
      
      return updatedRecommendation;
    } catch (error) {
      console.error("Erreur lors de l'approbation de la recommandation:", error);
      // Fallback en mémoire pour les tests
      const tempRec = this.tempRecommendations.find((r: any) => r.id === recommendationId);
      if (tempRec) {
        (tempRec as any).approved = true;
        (tempRec as any).updatedAt = new Date();
        return tempRec as PriceRecommendation;
      }
      throw error;
    }
  }

  /**
   * Rejeter une recommandation de prix (marquer comme non approuvée)
   * @param recommendationId L'ID de la recommandation à rejeter
   */
  async rejectRecommendation(recommendationId: number): Promise<PriceRecommendation> {
    try {
      const [updatedRecommendation] = await db
        .update(priceRecommendations)
        .set({ approved: false, updatedAt: new Date() })
        .where(eq(priceRecommendations.id, recommendationId))
        .returning();
      
      if (!updatedRecommendation) {
        throw new Error(`Recommandation avec l'ID ${recommendationId} non trouvée`);
      }
      
      return updatedRecommendation;
    } catch (error) {
      console.error("Erreur lors du rejet de la recommandation:", error);
      // Fallback en mémoire pour les tests
      const tempRec = this.tempRecommendations.find((r: any) => r.id === recommendationId);
      if (tempRec) {
        (tempRec as any).approved = false;
        (tempRec as any).updatedAt = new Date();
        return tempRec as PriceRecommendation;
      }
      throw error;
    }
  }
}

export const inventoryService = new InventoryService();