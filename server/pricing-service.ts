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