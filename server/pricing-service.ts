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
        const repairs = cost.repairs as any || {};
        
        return {
          id: cost.id,
          deviceType: cost.deviceType,
          brand: cost.brand,
          model: cost.model,
          repairs: repairs,
          createdAt: cost.createdAt,
          updatedAt: cost.updatedAt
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
  async createRepairCost(deviceType: string, brand: string, model: string, repairs: any) {
    try {
      const [created] = await db.insert(repairCosts).values({
        deviceType,
        brand,
        model,
        repairs: repairs
      }).returning();
      
      console.log('Repair cost created successfully:', created);
      return created;
    } catch (error) {
      console.error('Error creating repair cost:', error);
      throw error;
    }
  }

  /**
   * Récupérer un coût de réparation par ID
   */
  async getRepairCostById(id: number) {
    try {
      const result = await db.select().from(repairCosts).where(sql`${repairCosts.id} = ${id}`);
      return result[0] || null;
    } catch (error) {
      console.error('Error getting repair cost by ID:', error);
      throw new Error('Failed to get repair cost by ID');
    }
  }

  /**
   * Mettre à jour un coût de réparation par ID
   */
  async updateRepairCostById(id: number, updateData: any) {
    try {
      const [updated] = await db.update(repairCosts)
        .set(updateData)
        .where(sql`${repairCosts.id} = ${id}`)
        .returning();
      
      console.log('Repair cost updated successfully:', updated);
      return updated;
    } catch (error) {
      console.error('Error updating repair cost by ID:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour les coûts de réparation pour un appareil
   */
  async updateRepairCosts(deviceType: string, brand: string, model: string, repairs: any) {
    try {
      console.log('Update repair costs called with:', { deviceType, brand, model, repairs });
      
      const existing = await db.select().from(repairCosts).where(
        sql`${repairCosts.deviceType} = ${deviceType} AND ${repairCosts.brand} = ${brand} AND ${repairCosts.model} = ${model}`
      );

      console.log('Found existing records:', existing.length);

      if (existing.length > 0) {
        // Update existing record
        const currentRepairs = existing[0].repairs as any || {};
        const updatedRepairs = { ...currentRepairs, ...repairs };
        
        console.log('Updating with repair data:', updatedRepairs);
        
        const [updated] = await db.update(repairCosts)
          .set({ repairs: updatedRepairs })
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
          repairs: repairs
        }).returning();
        
        console.log('Creation successful:', created);
        return created;
      }
    } catch (error) {
      console.error('Error updating repair costs:', error);
      throw new Error('Failed to update repair costs: ' + (error as Error).message);
    }
  }

  /**
   * Récupérer tous les prix des appareils
   */
  async getDevicePricing() {
    try {
      const pricing = await db.select().from(devicePricing);
      return pricing;
    } catch (error) {
      console.error('Error getting device pricing:', error);
      throw new Error('Failed to get device pricing');
    }
  }

  /**
   * Récupérer un prix d'appareil par ID
   */
  async getDevicePricingById(id: number) {
    try {
      const result = await db.select().from(devicePricing).where(sql`${devicePricing.id} = ${id}`);
      return result[0] || null;
    } catch (error) {
      console.error('Error getting device pricing by ID:', error);
      throw new Error('Failed to get device pricing by ID');
    }
  }

  /**
   * Mettre à jour un prix d'appareil par ID
   */
  async updateDevicePricingById(id: number, updateData: any) {
    try {
      console.log(`Updating device pricing for ID ${id}:`, updateData);
      
      // Vérifier d'abord que l'enregistrement existe
      const existing = await this.getDevicePricingById(id);
      if (!existing) {
        throw new Error('Prix non trouvé');
      }
      
      console.log('Existing device pricing:', existing);
      
      // Construire les données de mise à jour
      const updateFields: any = {
        updatedAt: new Date()
      };
      
      if (updateData.deviceType) updateFields.deviceType = updateData.deviceType;
      if (updateData.brand) updateFields.brand = updateData.brand;
      if (updateData.model) updateFields.model = updateData.model;
      if (updateData.basePrice !== undefined) updateFields.basePrice = updateData.basePrice;
      
      // Gérer les stockages - fusionner avec les valeurs existantes
      const currentStorageUpcharges = (existing.storageUpcharges || {}) as Record<string, number>;
      console.log('Current storage upcharges:', currentStorageUpcharges);
      
      const newStorageUpcharges = { ...currentStorageUpcharges };
      
      let hasStorageChanges = false;
      if (updateData.storage64GB !== undefined) {
        newStorageUpcharges['64GB'] = updateData.storage64GB;
        hasStorageChanges = true;
        console.log('Setting 64GB to:', updateData.storage64GB);
      }
      if (updateData.storage128GB !== undefined) {
        newStorageUpcharges['128GB'] = updateData.storage128GB;
        hasStorageChanges = true;
        console.log('Setting 128GB to:', updateData.storage128GB);
      }
      if (updateData.storage256GB !== undefined) {
        newStorageUpcharges['256GB'] = updateData.storage256GB;
        hasStorageChanges = true;
        console.log('Setting 256GB to:', updateData.storage256GB);
      }
      if (updateData.storage512GB !== undefined) {
        newStorageUpcharges['512GB'] = updateData.storage512GB;
        hasStorageChanges = true;
        console.log('Setting 512GB to:', updateData.storage512GB);
      }
      if (updateData.storage1TB !== undefined) {
        newStorageUpcharges['1TB'] = updateData.storage1TB;
        hasStorageChanges = true;
        console.log('Setting 1TB to:', updateData.storage1TB);
      }
      
      // Mettre à jour seulement si des changements de stockage sont présents
      if (hasStorageChanges) {
        updateFields.storageUpcharges = newStorageUpcharges;
        console.log('New storage upcharges will be:', newStorageUpcharges);
      } else {
        console.log('No storage changes detected');
      }
      
      console.log('Update fields being applied:', updateFields);
      
      const [updated] = await db.update(devicePricing)
        .set(updateFields)
        .where(sql`${devicePricing.id} = ${id}`)
        .returning();
      
      if (!updated) {
        throw new Error('Échec de la mise à jour');
      }
      
      console.log('Device pricing updated successfully:', updated);
      return updated;
    } catch (error) {
      console.error('Error updating device pricing by ID:', error);
      throw error;
    }
  }

  /**
   * Mettre à jour les prix des appareils
   */
  async updateDevicePricing(deviceType: string, brand: string, model: string, storage: string, basePrice: number) {
    try {
      const existing = await db.select().from(devicePricing).where(
        sql`${devicePricing.deviceType} = ${deviceType} AND ${devicePricing.brand} = ${brand} AND ${devicePricing.model} = ${model}`
      );

      if (existing.length > 0) {
        // Update existing record
        const currentUpcharges = existing[0].storageUpcharges as any || {};
        const updatedUpcharges = { ...currentUpcharges, [storage]: basePrice };
        
        const [updated] = await db.update(devicePricing)
          .set({ 
            basePrice: storage === 'base' ? basePrice : existing[0].basePrice,
            storageUpcharges: storage !== 'base' ? updatedUpcharges : currentUpcharges
          })
          .where(
            sql`${devicePricing.deviceType} = ${deviceType} AND ${devicePricing.brand} = ${brand} AND ${devicePricing.model} = ${model}`
          )
          .returning();
        
        return updated;
      } else {
        // Create new record
        const storageUpcharges = storage !== 'base' ? { [storage]: basePrice } : {};
        
        const [created] = await db.insert(devicePricing).values({
          deviceType,
          brand,
          model,
          basePrice: storage === 'base' ? basePrice : 0,
          storageUpcharges,
          colorUpcharges: {}
        }).returning();
        
        return created;
      }
    } catch (error) {
      console.error('Error updating device pricing:', error);
      throw new Error('Failed to update device pricing');
    }
  }

  /**
   * Récupérer toutes les remises de grade
   */
  async getGradeDiscounts() {
    try {
      const discounts = await db.select().from(gradeDiscounts);
      return discounts;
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
      const pricing = await db.select().from(devicePricing).where(
        sql`${devicePricing.deviceType} = ${deviceType} AND ${devicePricing.brand} = ${brand} AND ${devicePricing.model} = ${model}`
      );

      if (pricing.length === 0) {
        throw new Error('Pricing not found for this device');
      }

      const devicePrice = pricing[0];
      let finalPrice = devicePrice.basePrice;

      // Add storage upcharge
      const storageUpcharges = devicePrice.storageUpcharges as any || {};
      if (storageUpcharges[storage]) {
        finalPrice += storageUpcharges[storage];
      }

      // Apply grade discount
      const discounts = await db.select().from(gradeDiscounts).where(
        sql`${gradeDiscounts.grade} = ${grade}`
      );

      if (discounts.length > 0) {
        const discountPercentage = discounts[0].discountPercentage;
        finalPrice = finalPrice * (1 - discountPercentage / 100);
      }

      // Subtract repair costs
      finalPrice = Math.max(0, finalPrice - repairCosts);

      return {
        basePrice: devicePrice.basePrice,
        storageUpcharge: storageUpcharges[storage] || 0,
        gradeDiscount: discounts.length > 0 ? discounts[0].discountPercentage : 0,
        repairCosts,
        finalPrice: Math.round(finalPrice * 100) / 100
      };
    } catch (error) {
      console.error('Error calculating final price:', error);
      throw new Error('Failed to calculate final price');
    }
  }

  /**
   * Mettre à jour les remises de grade
   */
  async updateGradeDiscounts(gradeDiscountsData: any[]) {
    try {
      // Clear existing data
      await db.delete(gradeDiscounts);
      
      // Insert new data
      const results = [];
      for (const discount of gradeDiscountsData) {
        const [inserted] = await db.insert(gradeDiscounts)
          .values({
            type: discount.type,
            grade: discount.grade,
            discountPercentage: discount.discountPercentage,
            description: discount.description
          })
          .returning();
        results.push(inserted);
      }
      
      return results;
    } catch (error) {
      console.error('Error updating grade discounts:', error);
      throw new Error('Failed to update grade discounts');
    }
  }

  /**
   * Obtenir une remise de grade par ID
   */
  async getGradeDiscountById(id: number) {
    try {
      const result = await db.select().from(gradeDiscounts).where(sql`${gradeDiscounts.id} = ${id}`);
      return result[0] || null;
    } catch (error) {
      console.error('Error getting grade discount by ID:', error);
      throw new Error('Failed to get grade discount by ID');
    }
  }

  /**
   * Mettre à jour un grade individuel par ID
   */
  async updateGradeDiscountById(id: number, data: { type?: string; grade: string; discountPercentage: number; description?: string }) {
    try {
      const updateData: any = {
        grade: data.grade,
        discountPercentage: data.discountPercentage,
        updatedAt: new Date()
      };

      // Ajouter le type si fourni
      if (data.type) {
        updateData.type = data.type;
      }

      // Seulement ajouter description si elle est fournie et non vide
      if (data.description !== undefined && data.description !== null && data.description.trim() !== '') {
        updateData.description = data.description.trim();
      }

      const result = await db.update(gradeDiscounts)
        .set(updateData)
        .where(sql`${gradeDiscounts.id} = ${id}`)
        .returning();
      
      return result[0] || null;
    } catch (error) {
      console.error('Error updating grade discount by ID:', error);
      throw new Error('Failed to update grade discount');
    }
  }

  /**
   * Supprimer un grade individuel par ID
   */
  async deleteGradeDiscountById(id: number) {
    try {
      const result = await db.delete(gradeDiscounts)
        .where(sql`${gradeDiscounts.id} = ${id}`)
        .returning();
      
      return result[0] || null;
    } catch (error) {
      console.error('Error deleting grade discount by ID:', error);
      throw new Error('Failed to delete grade discount');
    }
  }

  /**
   * Mise à jour groupée des remises de grade
   */
  async bulkUpdateGradeDiscounts(gradeDiscounts: any[]) {
    return this.updateGradeDiscounts(gradeDiscounts);
  }

  /**
   * Alias methods for compatibility
   */
  async getAllRepairCosts() {
    return this.getRepairCosts();
  }

  async getAllDevicePricing() {
    return this.getDevicePricing();
  }

  async getAllGradeDiscounts() {
    return this.getGradeDiscounts();
  }

  async bulkUpdateRepairCosts(deviceType: string, brand: string, model: string, repairs: any) {
    return this.updateRepairCosts(deviceType, brand, model, repairs);
  }
}

export const pricingService = new PricingService();