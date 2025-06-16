import { db } from './db';
import { devicePricing, repairCosts, gradeDiscounts } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

/**
 * Service pour gérer les prix et les coûts des appareils
 */
class PricingService {
  /**
   * Récupérer tous les prix des appareils
   */
  async getAllDevicePricing() {
    try {
      const pricing = await db.select().from(devicePricing);
      return pricing;
    } catch (error) {
      console.error('Error fetching device pricing:', error);
      throw new Error('Failed to fetch device pricing');
    }
  }

  /**
   * Récupérer le prix d'un appareil spécifique
   */
  async getDevicePricingById(id: number) {
    try {
      const [pricing] = await db.select().from(devicePricing).where(eq(devicePricing.id, id));
      return pricing;
    } catch (error) {
      console.error(`Error fetching device pricing with ID ${id}:`, error);
      throw new Error('Failed to fetch device pricing');
    }
  }

  /**
   * Mettre à jour ou créer les prix des appareils
   */
  async updateDevicePricing(data: any[]) {
    try {
      // Supprimer les anciens prix
      await db.delete(devicePricing);
      
      // Insérer les nouveaux prix
      const result = await db.insert(devicePricing).values(data).returning();
      return result;
    } catch (error) {
      console.error('Error updating device pricing:', error);
      throw new Error('Failed to update device pricing');
    }
  }

  /**
   * Récupérer tous les coûts de réparation
   */
  async getAllRepairCosts() {
    try {
      const costs = await db.select().from(repairCosts);
      return costs;
    } catch (error) {
      console.error('Error fetching repair costs:', error);
      throw new Error('Failed to fetch repair costs');
    }
  }

  /**
   * Récupérer les coûts de réparation d'un appareil spécifique
   */
  async getRepairCostsById(id: number) {
    try {
      const [costs] = await db.select().from(repairCosts).where(eq(repairCosts.id, id));
      return costs;
    } catch (error) {
      console.error(`Error fetching repair costs with ID ${id}:`, error);
      throw new Error('Failed to fetch repair costs');
    }
  }

  /**
   * Mettre à jour ou créer les coûts de réparation
   */
  async updateRepairCosts(data: any[]) {
    try {
      // Supprimer les anciens coûts
      await db.delete(repairCosts);
      
      // Insérer les nouveaux coûts
      const result = await db.insert(repairCosts).values(data).returning();
      return result;
    } catch (error) {
      console.error('Error updating repair costs:', error);
      throw new Error('Failed to update repair costs');
    }
  }

  /**
   * Migrer les données de réparation vers la structure complète
   */
  async migrateRepairDataToStandardStructure() {
    try {
      const existingData = await this.getAllRepairCosts();
      const standardRepairTypes = {
        ecran: 0,
        batterie: 0,
        connecteur_de_charge: 0,
        haut_parleur: 0,
        micro: 0,
        camera: 0,
        boutons_physiques: 0,
        tiroir_sim_sd: 0,
        vibreur: 0,
        capteurs: 0,
        face_id: 0,
        wifi: 0,
        bluetooth: 0,
        antenne_reseau: 0,
        carte_mere: 0
      };

      const migratedData = [];

      for (const device of existingData) {
        const newRepairData = { ...standardRepairTypes };
        
        // Map existing repair data to new structure
        if (device.otherRepairs) {
          if (device.otherRepairs.buttonreplacement !== undefined) {
            newRepairData.boutons_physiques = device.otherRepairs.buttonreplacement;
          }
          if (device.otherRepairs.camerareplacement !== undefined) {
            newRepairData.camera = device.otherRepairs.camerareplacement;
          }
          if (device.otherRepairs.speakerreplacement !== undefined) {
            newRepairData.haut_parleur = device.otherRepairs.speakerreplacement;
          }
          if (device.otherRepairs.chargingportreplacement !== undefined) {
            newRepairData.connecteur_de_charge = device.otherRepairs.chargingportreplacement;
          }
        }

        migratedData.push({
          deviceType: device.deviceType,
          brand: device.brand,
          model: device.model,
          screenRepair: device.screenRepair || 0,
          batteryRepair: device.batteryRepair || 0,
          otherRepairs: newRepairData
        });
      }

      return await this.updateRepairCosts(migratedData);
    } catch (error) {
      console.error('Error migrating repair data:', error);
      throw new Error('Failed to migrate repair data');
    }
  }

  /**
   * Mettre à jour en masse les coûts de réparation pour un appareil
   */
  async bulkUpdateRepairCosts(deviceType: string, brand: string, model: string, repairs: any) {
    try {
      console.log('Bulk update repair costs called with:', { deviceType, brand, model, repairs });
      
      const existing = await db.select().from(repairCosts).where(
        sql`${repairCosts.deviceType} = ${deviceType} AND ${repairCosts.brand} = ${brand} AND ${repairCosts.model} = ${model}`
      );

      console.log('Found existing records:', existing.length);

      if (existing.length > 0) {
        // Update existing record - preserve current structure and update with new values
        const currentRepairs = existing[0].otherRepairs as any || {};
        const updatedRepairs = { ...currentRepairs, ...repairs };
        
        console.log('Updating with repair data:', updatedRepairs);
        
        const [updated] = await db.update(repairCosts)
          .set({ otherRepairs: updatedRepairs })
          .where(
            sql`${repairCosts.deviceType} = ${deviceType} AND ${repairCosts.brand} = ${brand} AND ${repairCosts.model} = ${model}`
          )
          .returning();
        
        console.log('Update successful:', updated);
        return updated;
      } else {
        // Create new record - use the repair data as-is since it matches your current structure
        console.log('Creating new record with repairs:', repairs);
        
        const [created] = await db.insert(repairCosts).values({
          deviceType,
          brand,
          model,
          screenReplacement: 0,
          batteryReplacement: 0,
          backGlassReplacement: 0,
          otherRepairs: repairs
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
   * Récupérer toutes les décotes par grade
   */
  async getAllGradeDiscounts() {
    try {
      const discounts = await db.select().from(gradeDiscounts);
      return discounts;
    } catch (error) {
      console.error('Error fetching grade discounts:', error);
      throw new Error('Failed to fetch grade discounts');
    }
  }

  /**
   * Récupérer une décote par grade spécifique
   */
  async getGradeDiscountById(id: number) {
    try {
      const [discount] = await db.select().from(gradeDiscounts).where(eq(gradeDiscounts.id, id));
      return discount;
    } catch (error) {
      console.error(`Error fetching grade discount with ID ${id}:`, error);
      throw new Error('Failed to fetch grade discount');
    }
  }

  /**
   * Mettre à jour ou créer les décotes par grade
   */
  async updateGradeDiscounts(data: any[]) {
    try {
      // Supprimer les anciennes décotes
      await db.delete(gradeDiscounts);
      
      // Insérer les nouvelles décotes
      const result = await db.insert(gradeDiscounts).values(data).returning();
      return result;
    } catch (error) {
      console.error('Error updating grade discounts:', error);
      throw new Error('Failed to update grade discounts');
    }
  }

  /**
   * Calculer la valeur de reprise d'un appareil
   */
  calculateTradeInValue(deviceInfo: any, conditionGrade: string) {
    try {
      // Logic pour calculer la valeur de reprise
      // À implémenter selon les besoins
      return 0;
    } catch (error) {
      console.error('Error calculating trade-in value:', error);
      throw new Error('Failed to calculate trade-in value');
    }
  }
}

export const pricingService = new PricingService();