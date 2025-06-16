import { db } from "./db";
import { partnerInventory as inventoryItems, priceRecommendations } from "../shared/schema/inventory";
import type { InventoryItem, InsertInventoryItem, PriceRecommendation, InsertPriceRecommendation } from "../shared/schema/inventory";
import { eq, and } from "drizzle-orm";
import { getPricingCoefficients } from "./pricing-coefficients-service";
import { dynamicPricingService, DynamicPricingConfig } from "./dynamic-pricing-service";

/**
 * Service pour gérer les fonctionnalités d'inventaire des partenaires et les recommandations de prix
 */
class InventoryService {
  private tempInventory: InsertInventoryItem[] = [];
  private tempRecommendations: InsertPriceRecommendation[] = [];

  /**
   * Ajouter un élément d'inventaire dans la base de données
   * @param item Les données d'inventaire à ajouter
   */
  async addInventoryItem(item: InsertInventoryItem): Promise<InventoryItem> {
    try {
      const [inventoryItem] = await db
        .insert(inventoryItems)
        .values(item)
        .returning();
      return inventoryItem;
    } catch (error) {
      console.error("Erreur lors de l'ajout de l'élément d'inventaire:", error);
      throw error;
    }
  }

  /**
   * Obtenir tous les éléments d'inventaire pour un partenaire
   * @param partnerId L'ID du partenaire
   */
  async getPartnerInventory(partnerId: number): Promise<InventoryItem[]> {
    try {
      const inventory = await db
        .select()
        .from(inventoryItems)
        .where(eq(inventoryItems.partnerId, partnerId));
      return inventory;
    } catch (error) {
      console.error("Erreur lors de la récupération de l'inventaire:", error);
      return this.tempInventory.filter(item => item.partnerId === partnerId) as InventoryItem[];
    }
  }

  /**
   * Supprimer tous les éléments d'inventaire d'un partenaire avant d'en ajouter de nouveaux
   * @param partnerId L'ID du partenaire
   */
  async clearPartnerInventory(partnerId: number): Promise<void> {
    try {
      await db.delete(inventoryItems).where(eq(inventoryItems.partnerId, partnerId));
    } catch (error) {
      console.error("Erreur lors de la suppression de l'inventaire:", error);
      this.tempInventory = this.tempInventory.filter(item => item.partnerId !== partnerId);
    }
  }

  /**
   * Ajouter une recommandation de prix
   * @param recommendation La recommandation de prix à ajouter
   */
  async addPriceRecommendation(recommendation: InsertPriceRecommendation): Promise<PriceRecommendation> {
    try {
      const [priceRecommendation] = await db
        .insert(priceRecommendations)
        .values([{
          ...recommendation,
          inventory: recommendation.inventory || {}
        }])
        .returning();
      return priceRecommendation as PriceRecommendation;
    } catch (error) {
      console.error("Erreur lors de l'ajout de la recommandation de prix:", error);
      const tempRec = { ...recommendation, id: Date.now(), createdAt: new Date(), updatedAt: new Date() };
      this.tempRecommendations.push(tempRec);
      return tempRec as PriceRecommendation;
    }
  }

  /**
   * Obtenir toutes les recommandations de prix pour un partenaire
   * @param partnerId L'ID du partenaire
   */
  async getPartnerRecommendations(partnerId: number): Promise<PriceRecommendation[]> {
    try {
      const recommendations = await db
        .select()
        .from(priceRecommendations)
        .where(eq(priceRecommendations.partnerId, partnerId));
      return recommendations as PriceRecommendation[];
    } catch (error) {
      console.error("Erreur lors de la récupération des recommandations:", error);
      return this.tempRecommendations.filter(rec => rec.partnerId === partnerId) as PriceRecommendation[];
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
        return this.tempRecommendations[index] as PriceRecommendation;
      }
      
      return null;
    }
  }

  /**
   * Calculer une recommandation de prix avec l'ancienne logique (coefficients statiques)
   * @param item L'élément d'inventaire
   * @param partnerId L'ID du partenaire
   */
  calculatePriceRecommendationLegacy(item: InsertInventoryItem, partnerId: number): InsertPriceRecommendation {
    // Récupérer les coefficients de prix configurés
    const coefficients = getPricingCoefficients();
    
    // Initialiser la recommandation avec le prix de revente comme base
    let recommendedPrice = item.resalePrice;
    let reason = "Logique legacy: ";

    // Ajuster en fonction de la quantité en stock et du coefficient de pression de stock
    if (item.quantityInStock > 10) {
      const stockPressureFactor = coefficients.stockPressureRatio;
      const stockReduction = Math.min(25, item.quantityInStock * (1 - stockPressureFactor) * 10);
      recommendedPrice *= (1 - stockReduction / 100);
      reason += `Prix réduit de ${stockReduction.toFixed(1)}% en raison d'un stock élevé (${item.quantityInStock} unités, coefficient: ${stockPressureFactor}). `;
    }

    // Ajuster en fonction du taux de rotation des stocks
    if (typeof item.sellThroughRate === 'number') {
      if (item.sellThroughRate > 0.7) {
        recommendedPrice *= 1.1;
        reason += "Prix augmenté de 10% en raison d'un taux de rotation élevé. ";
      } else if (item.sellThroughRate < 0.3) {
        recommendedPrice *= 0.9;
        reason += "Prix réduit de 10% en raison d'un taux de rotation faible. ";
      }
    }

    // Ajuster en fonction du temps en stock avec coefficient de pénalité de vieillissement
    if (item.daysInStock > 60) {
      const agingPenalty = Math.min(20, (item.daysInStock - 60) * coefficients.agingPenaltyPerDay);
      recommendedPrice *= (1 - agingPenalty / 100);
      reason += `Prix réduit de ${agingPenalty.toFixed(1)}% en raison du vieillissement (${item.daysInStock} jours, pénalité: ${coefficients.agingPenaltyPerDay}/jour). `;
    }

    // Ajuster en fonction de l'état de la batterie
    if (typeof item.batteryHealth === 'number') {
      const batteryPercentage = item.batteryHealth * 100;
      if (batteryPercentage < 90) {
        const batteryPenalty = Math.min(25, (90 - batteryPercentage) * 0.01);
        recommendedPrice *= (1 - batteryPenalty);
        reason += `Prix réduit de ${(batteryPenalty * 100).toFixed(1)}% en raison de la santé de la batterie à ${batteryPercentage.toFixed(0)}%. `;
      }
    }

    // Ajuster en fonction des défauts avec coefficient de pénalité
    if (item.defects && item.defects.length > 0) {
      const defectPenalty = Math.min(30, item.defects.length * coefficients.defectPenalty);
      recommendedPrice *= (1 - defectPenalty / 100);
      reason += `Prix réduit de ${defectPenalty.toFixed(1)}% en raison des défauts (${item.defects.length} défauts, coefficient: ${coefficients.defectPenalty}). `;
    }

    // Ajuster en fonction du canal de revente
    const channelCoefficient = coefficients.channels[item.resaleChannel as keyof typeof coefficients.channels] || 1;
    recommendedPrice *= channelCoefficient;
    if (channelCoefficient !== 1) {
      reason += `Prix ajusté par ${((channelCoefficient - 1) * 100).toFixed(1)}% pour le canal ${item.resaleChannel} (coefficient: ${channelCoefficient}). `;
    }

    // Appliquer la marge configurée
    const marginRatio = coefficients.margins[item.condition as keyof typeof coefficients.margins] || 0.7;
    recommendedPrice *= marginRatio;
    reason += `Marge appliquée: ${((1 - marginRatio) * 100).toFixed(1)}% pour l'état "${item.condition}". `;

    // Limites de sécurité
    const minPrice = item.resalePrice * 0.3;
    const maxPrice = item.resalePrice * 0.85;
    
    if (recommendedPrice < minPrice) {
      recommendedPrice = minPrice;
      reason += "Prix ajusté au minimum sécurisé (30% du prix de revente). ";
    } else if (recommendedPrice > maxPrice) {
      recommendedPrice = maxPrice;
      reason += "Prix ajusté au maximum sécurisé (85% du prix de revente). ";
    }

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
   * Calculer une recommandation de prix (méthode par défaut - utilise la logique legacy)
   * @param item L'élément d'inventaire
   * @param partnerId L'ID du partenaire
   */
  calculatePriceRecommendation(item: InsertInventoryItem, partnerId: number): InsertPriceRecommendation {
    return this.calculatePriceRecommendationLegacy(item, partnerId);
  }

  /**
   * Calculer une recommandation de prix avec la logique dynamique
   * @param item L'élément d'inventaire
   * @param partnerId L'ID du partenaire
   */
  calculatePriceRecommendationDynamic(item: InsertInventoryItem, partnerId: number): InsertPriceRecommendation {
    return dynamicPricingService.calculateDynamicPrice(item, partnerId);
  }

  /**
   * Obtenir la configuration du système de prix dynamique
   */
  getDynamicPricingConfig(): DynamicPricingConfig {
    return dynamicPricingService.getConfig();
  }

  /**
   * Mettre à jour la configuration du système de prix dynamique
   * @param config Nouvelle configuration (partielle)
   */
  updateDynamicPricingConfig(config: Partial<DynamicPricingConfig>): void {
    dynamicPricingService.updateConfig(config);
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
}

export const inventoryService = new InventoryService();