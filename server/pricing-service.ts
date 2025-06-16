import { db } from "./db";
import { repairCosts, devicePricing, gradeDiscounts } from "@shared/schema";
import { sql } from "drizzle-orm";

export class PricingService {
  /**
   * Récupérer tous les coûts de réparation
   */
  async getRepairCosts() {
    try {
      const costs = await db.select().from(repairCosts);
      
      return costs.map(cost => {
        const repairs = cost.repairTypes as any || {};
        
        return {
          deviceType: cost.deviceType,
          brand: cost.brand,
          model: cost.model,
          repairs: repairs
        };
      });
    } catch (error) {
      console.error('Error getting repair costs:', error);
      throw new Error('Failed to get repair costs');
    }
  }

  /**
   * Créer un nouvel enregistrement de coût de réparation
   */
  async createRepairCost(deviceType: string, brand: string, model: string, repairTypes: any) {
    try {
      const standardRepairTypes = {
        ecran: repairTypes.ecran || 0,
        batterie: repairTypes.batterie || 0,
        connecteur_de_charge: repairTypes.connecteur_de_charge || 0,
        haut_parleur: repairTypes.haut_parleur || 0,
        micro: repairTypes.micro || 0,
        camera: repairTypes.camera || 0,
        boutons_physiques: repairTypes.boutons_physiques || 0,
        tiroir_sim_sd: repairTypes.tiroir_sim_sd || 0,
        vibreur: repairTypes.vibreur || 0,
        capteurs: repairTypes.capteurs || 0,
        face_id: repairTypes.face_id || 0,
        wifi: repairTypes.wifi || 0,
        bluetooth: repairTypes.bluetooth || 0,
        antenne_reseau: repairTypes.antenne_reseau || 0,
        carte_mere: repairTypes.carte_mere || 0
      };

      const [created] = await db.insert(repairCosts).values({
        deviceType,
        brand,
        model,
        repairTypes: standardRepairTypes
      }).returning();
      
      return created;
    } catch (error) {
      console.error('Error creating repair cost:', error);
      throw new Error('Failed to create repair cost');
    }
  }

  /**
   * Mettre à jour les coûts de réparation pour un appareil
   */
  async bulkUpdateRepairCosts(deviceType: string, brand: string, model: string, repairs: any) {
    try {
      console.log('Bulk update repair costs called with:', { deviceType, brand, model, repairs });
      
      const existing = await db.select().from(repairCosts).where(
        sql`${repairCosts.deviceType} = ${deviceType} AND ${repairCosts.brand} = ${brand} AND ${repairCosts.model} = ${model}`
      );

      console.log('Found existing records:', existing.length);

      if (existing.length > 0) {
        // Update existing record
        const currentRepairs = existing[0].repairTypes as any || {};
        const updatedRepairs = { ...currentRepairs, ...repairs };
        
        console.log('Updating with repair data:', updatedRepairs);
        
        const [updated] = await db.update(repairCosts)
          .set({ repairTypes: updatedRepairs })
          .where(
            sql`${repairCosts.deviceType} = ${deviceType} AND ${repairCosts.brand} = ${brand} AND ${repairCosts.model} = ${model}`
          )
          .returning();
        
        console.log('Update successful:', updated);
        return updated;
      } else {
        // Create new record
        console.log('Creating new record with repairs:', repairs);
        
        const [created] = await db.insert(repairCosts).values({
          deviceType,
          brand,
          model,
          repairTypes: repairs
        }).returning();
        
        console.log('Creation successful:', created);
        return created;
      }
    } catch (error) {
      console.error('Error bulk updating repair costs:', error);
      throw new Error('Failed to bulk update repair costs: ' + (error as Error).message);
    }
  }

  /**
   * Récupérer tous les prix des appareils
   */
  async getDevicePricing() {
    try {
      return await db.select().from(devicePricing);
    } catch (error) {
      console.error('Error getting device pricing:', error);
      throw new Error('Failed to get device pricing');
    }
  }

  /**
   * Mettre à jour les prix des appareils
   */
  async updateDevicePricing(deviceType: string, brand: string, model: string, storage: string, basePrice: number) {
    try {
      console.log('Update device pricing called with:', { deviceType, brand, model, storage, basePrice });
      
      const existing = await db.select().from(devicePricing).where(
        sql`${devicePricing.deviceType} = ${deviceType} AND ${devicePricing.brand} = ${brand} AND ${devicePricing.model} = ${model}`
      );

      if (existing.length > 0) {
        // Update existing record
        const [updated] = await db.update(devicePricing)
          .set({ basePrice, storageUpcharges: {}, colorUpcharges: {} })
          .where(
            sql`${devicePricing.deviceType} = ${deviceType} AND ${devicePricing.brand} = ${brand} AND ${devicePricing.model} = ${model}`
          )
          .returning();
        
        console.log('Device pricing update successful:', updated);
        return updated;
      } else {
        // Create new record
        const [created] = await db.insert(devicePricing).values({
          deviceType,
          brand,
          model,
          basePrice,
          storageUpcharges: {},
          colorUpcharges: {}
        }).returning();
        
        console.log('Device pricing creation successful:', created);
        return created;
      }
    } catch (error) {
      console.error('Error updating device pricing:', error);
      throw new Error('Failed to update device pricing: ' + (error as Error).message);
    }
  }

  /**
   * Mettre à jour les coûts de réparation (alias pour bulkUpdateRepairCosts)
   */
  async updateRepairCosts(deviceType: string, brand: string, model: string, repairs: any) {
    return this.bulkUpdateRepairCosts(deviceType, brand, model, repairs);
  }

  /**
   * Récupérer toutes les décotes par grade
   */
  async getGradeDiscounts() {
    try {
      return await db.select().from(gradeDiscounts);
    } catch (error) {
      console.error('Error getting grade discounts:', error);
      throw new Error('Failed to get grade discounts');
    }
  }

  /**
   * Calculer le prix final d'un appareil
   */
  async calculateFinalPrice(
    deviceType: string, 
    brand: string, 
    model: string, 
    storage: string, 
    grade: string,
    repairCosts: number = 0
  ) {
    try {
      // Get base price
      const devicePrices = await db.select().from(devicePricing).where(
        sql`${devicePricing.deviceType} = ${deviceType} AND ${devicePricing.brand} = ${brand} AND ${devicePricing.model} = ${model}`
      );
      
      if (devicePrices.length === 0) {
        throw new Error('Device pricing not found');
      }
      
      const device = devicePrices[0];
      const basePrice = device.basePrice;
      const storageUpcharges = device.storageUpcharges as any || {};
      const storagePrice = basePrice + (storageUpcharges[storage] || 0);
      
      // Get grade discount
      const gradeDiscountData = await db.select().from(gradeDiscounts).where(
        sql`${gradeDiscounts.grade} = ${grade}`
      );
      
      if (gradeDiscountData.length === 0) {
        throw new Error('Grade discount not found');
      }
      
      const discountPercentage = gradeDiscountData[0].discountPercentage;
      const discountAmount = (storagePrice * discountPercentage) / 100;
      
      // Calculate final price
      const finalPrice = storagePrice - discountAmount - repairCosts;
      
      return {
        basePrice,
        storagePrice,
        discountAmount,
        repairCosts,
        finalPrice: Math.max(0, finalPrice) // Don't go below 0
      };
    } catch (error) {
      console.error('Error calculating final price:', error);
      throw new Error('Failed to calculate final price');
    }
  }
}

export const pricingService = new PricingService();