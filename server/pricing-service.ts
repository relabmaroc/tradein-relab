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
      console.log('🔍 [PRICING-SERVICE] Fetching all device pricing from database...');
      
      // First, let's check if the table exists and has the right structure
      try {
        const tableInfo = await db.execute(sql`SELECT column_name FROM information_schema.columns WHERE table_name = 'device_pricing'`);
        console.log('📊 [PRICING-SERVICE] Table structure:', tableInfo);
      } catch (structureError) {
        console.log('⚠️ [PRICING-SERVICE] Could not check table structure:', structureError);
      }
      
      const pricing = await db.select().from(devicePricing);
      console.log('📊 [PRICING-SERVICE] Raw pricing data from DB:', pricing);
      console.log('📊 [PRICING-SERVICE] Pricing count:', pricing?.length || 0);
      
      if (pricing && pricing.length > 0) {
        console.log('📊 [PRICING-SERVICE] Sample item:', JSON.stringify(pricing[0], null, 2));
      } else {
        console.log('⚠️ [PRICING-SERVICE] No pricing data found in database');
        
        // Let's check if the table is completely empty or if there's an issue
        try {
          const count = await db.execute(sql`SELECT COUNT(*) as count FROM device_pricing`);
          console.log('📊 [PRICING-SERVICE] Direct count query result:', count);
        } catch (countError) {
          console.error('❌ [PRICING-SERVICE] Error counting rows:', countError);
        }
      }
      
      return pricing;
    } catch (error) {
      console.error('❌ [PRICING-SERVICE] Error fetching device pricing:', error);
      console.error('❌ [PRICING-SERVICE] Error details:', error instanceof Error ? error.message : 'Unknown error');
      console.error('❌ [PRICING-SERVICE] Error stack:', error instanceof Error ? error.stack : 'No stack trace');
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