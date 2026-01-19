import { storage } from "./storage";
import { 
  PartnerInventory, InsertPartnerInventory, 
  PriceRecommendation, InsertPriceRecommendation 
} from "@shared/schema";
import ExcelJS from 'exceljs';

export interface InventoryUploadData {
  partnerId: string;
  partnerName: string;
  deviceType: string;
  brand: string;
  model: string;
  storage?: string;
  color?: string;
  condition: string;
  quantity: number;
  currentPrice?: number;
  costPrice?: number;
  targetMargin?: number;
  rotationDays?: number;
  location?: string;
  notes?: string;
}

export class InventoryService {
  
  // Traitement des fichiers Excel d'inventaire
  async processInventoryExcel(buffer: Buffer): Promise<InventoryUploadData[]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const worksheet = workbook.worksheets[0];
    
    if (!worksheet || worksheet.rowCount < 2) {
      throw new Error('Le fichier Excel doit contenir au moins une ligne de données après les en-têtes');
    }
    
    const headers: string[] = [];
    const firstRow = worksheet.getRow(1);
    firstRow.eachCell((cell) => {
      headers.push(String(cell.value || ''));
    });
    
    const rows: any[][] = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const rowData: any[] = [];
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        rowData[colNumber - 1] = cell.value;
      });
      rows.push(rowData);
    });
    
    // Mapping des colonnes attendues
    const columnMapping = {
      'Partner ID': 'partnerId',
      'ID Partenaire': 'partnerId',
      'Partner Name': 'partnerName', 
      'Nom Partenaire': 'partnerName',
      'Device Type': 'deviceType',
      'Type Appareil': 'deviceType',
      'Brand': 'brand',
      'Marque': 'brand',
      'Model': 'model',
      'Modèle': 'model',
      'Storage': 'storage',
      'Stockage': 'storage',
      'Color': 'color',
      'Couleur': 'color',
      'Condition': 'condition',
      'État': 'condition',
      'Quantity': 'quantity',
      'Quantité': 'quantity',
      'Current Price': 'currentPrice',
      'Prix Actuel': 'currentPrice',
      'Cost Price': 'costPrice',
      'Prix Coût': 'costPrice',
      'Target Margin': 'targetMargin',
      'Marge Cible': 'targetMargin',
      'Rotation Days': 'rotationDays',
      'Jours Rotation': 'rotationDays',
      'Location': 'location',
      'Lieu': 'location',
      'Notes': 'notes'
    };
    
    const result: InventoryUploadData[] = [];
    
    for (const row of rows) {
      if (row.length === 0 || !row[0]) continue; // Ignorer les lignes vides
      
      const item: any = {};
      
      headers.forEach((header, index) => {
        const mappedField = columnMapping[header as keyof typeof columnMapping];
        if (mappedField && row[index] !== undefined && row[index] !== null && row[index] !== '') {
          let value = row[index];
          
          // Conversion des types numériques
          if (['quantity', 'currentPrice', 'costPrice', 'targetMargin', 'rotationDays'].includes(mappedField)) {
            value = parseFloat(value);
            if (isNaN(value)) value = undefined;
          }
          
          item[mappedField] = value;
        }
      });
      
      // Validation des champs requis
      if (!item.partnerId || !item.partnerName || !item.deviceType || 
          !item.brand || !item.model || !item.condition || !item.quantity) {
        console.warn('Ligne ignorée - champs requis manquants:', item);
        continue;
      }
      
      result.push(item);
    }
    
    return result;
  }
  
  // Upload et traitement de l'inventaire
  async uploadInventory(inventoryData: InventoryUploadData[]): Promise<PartnerInventory[]> {
    const results: PartnerInventory[] = [];
    
    for (const item of inventoryData) {
      try {
        // Vérifier si l'item existe déjà
        const existingInventory = await this.findExistingInventory(item);
        
        if (existingInventory) {
          // Mettre à jour l'existant
          const updated = await storage.updatePartnerInventory(existingInventory.id, {
            quantity: existingInventory.quantity + item.quantity,
            currentPrice: item.currentPrice || existingInventory.currentPrice,
            costPrice: item.costPrice || existingInventory.costPrice,
            targetMargin: item.targetMargin || existingInventory.targetMargin,
            rotationDays: item.rotationDays || existingInventory.rotationDays,
            location: item.location || existingInventory.location,
            notes: item.notes || existingInventory.notes,
          });
          
          if (updated) results.push(updated);
        } else {
          // Créer un nouvel item
          const newInventory: InsertPartnerInventory = {
            partnerId: item.partnerId,
            partnerName: item.partnerName,
            deviceType: item.deviceType,
            brand: item.brand,
            model: item.model,
            storage: item.storage,
            color: item.color,
            condition: item.condition,
            quantity: item.quantity,
            currentPrice: item.currentPrice,
            costPrice: item.costPrice,
            targetMargin: item.targetMargin || 0.15,
            rotationDays: item.rotationDays || 30,
            location: item.location,
            notes: item.notes,
          };
          
          const created = await storage.createPartnerInventory(newInventory);
          results.push(created);
        }
      } catch (error) {
        console.error('Erreur lors du traitement de l\'item d\'inventaire:', item, error);
      }
    }
    
    return results;
  }
  
  // Trouver un inventaire existant
  private async findExistingInventory(item: InventoryUploadData): Promise<PartnerInventory | undefined> {
    const allInventory = await storage.getAllPartnerInventory();
    
    return allInventory.find(inv => 
      inv.partnerId === item.partnerId &&
      inv.deviceType === item.deviceType &&
      inv.brand === item.brand &&
      inv.model === item.model &&
      inv.storage === item.storage &&
      inv.color === item.color &&
      inv.condition === item.condition
    );
  }
  
  // Générer des recommandations de prix (coefficient)
  async generateCoefficientRecommendations(): Promise<PriceRecommendation[]> {
    const inventory = await storage.getAllPartnerInventory();
    const recommendations: PriceRecommendation[] = [];
    
    // Coefficients par condition (legacy system)
    const coefficients = {
      'A': 0.85,
      'B': 0.75,
      'C': 0.65,
      'D': 0.50
    };
    
    for (const item of inventory) {
      if (!item.costPrice) continue;
      
      const coefficient = coefficients[item.condition as keyof typeof coefficients] || 0.70;
      const recommendedPrice = item.costPrice * (1 + (item.targetMargin || 0.15)) * coefficient;
      
      const recommendation: InsertPriceRecommendation = {
        inventoryId: item.id,
        recommendationType: 'coefficient',
        currentPrice: item.currentPrice,
        recommendedPrice: Math.round(recommendedPrice * 100) / 100,
        confidence: 0.8,
        factors: {
          coefficient,
          targetMargin: item.targetMargin || 0.15,
          costPrice: item.costPrice,
          condition: item.condition
        },
        reasoning: `Prix calculé avec coefficient ${coefficient} pour condition ${item.condition}`,
        status: 'pending'
      };
      
      const created = await storage.createPriceRecommendation(recommendation);
      recommendations.push(created);
    }
    
    return recommendations;
  }
  
  // Générer des recommandations de prix (dynamique)
  async generateDynamicRecommendations(): Promise<PriceRecommendation[]> {
    const inventory = await storage.getAllPartnerInventory();
    const recommendations: PriceRecommendation[] = [];
    
    // Paramètres dynamiques (Excel-configurable)
    const dynamicParams = {
      rotationImpact: {
        fast: 0.05,    // <15 jours: +5%
        medium: 0.02,  // 15-30 jours: +2%
        slow: -0.10    // >30 jours: -10%
      },
      conditionMultipliers: {
        'A': 1.0,
        'B': 0.9,
        'C': 0.8,
        'D': 0.65
      },
      channelAdjustments: {
        online: 0.03,   // +3% pour vente en ligne
        retail: 0.00,   // prix de base pour magasin
        wholesale: -0.05 // -5% pour vente en gros
      },
      agingFactor: 0.01, // -1% par mois d'âge
      batteryHealthAdjustment: {
        excellent: 0.02,  // >90%: +2%
        good: 0.00,       // 80-90%: prix de base
        fair: -0.05,      // 60-80%: -5%
        poor: -0.15       // <60%: -15%
      }
    };
    
    for (const item of inventory) {
      if (!item.costPrice) continue;
      
      let finalPrice = item.costPrice * (1 + (item.targetMargin || 0.15));
      
      // Appliquer le multiplicateur de condition
      const conditionMultiplier = dynamicParams.conditionMultipliers[item.condition as keyof typeof dynamicParams.conditionMultipliers] || 0.8;
      finalPrice *= conditionMultiplier;
      
      // Impact de la rotation
      const rotationDays = item.rotationDays || 30;
      let rotationAdjustment = 0;
      if (rotationDays < 15) {
        rotationAdjustment = dynamicParams.rotationImpact.fast;
      } else if (rotationDays <= 30) {
        rotationAdjustment = dynamicParams.rotationImpact.medium;
      } else {
        rotationAdjustment = dynamicParams.rotationImpact.slow;
      }
      finalPrice *= (1 + rotationAdjustment);
      
      // Ajustement par canal (assumé 'retail' par défaut)
      finalPrice *= (1 + dynamicParams.channelAdjustments.retail);
      
      const recommendation: InsertPriceRecommendation = {
        inventoryId: item.id,
        recommendationType: 'dynamic',
        currentPrice: item.currentPrice,
        recommendedPrice: Math.round(finalPrice * 100) / 100,
        confidence: 0.85,
        factors: {
          conditionMultiplier,
          rotationAdjustment,
          channelAdjustment: dynamicParams.channelAdjustments.retail,
          targetMargin: item.targetMargin || 0.15,
          costPrice: item.costPrice,
          rotationDays
        },
        reasoning: `Prix dynamique: condition=${item.condition} (${conditionMultiplier}), rotation=${rotationDays}j (${rotationAdjustment > 0 ? '+' : ''}${(rotationAdjustment * 100).toFixed(1)}%)`,
        status: 'pending'
      };
      
      const created = await storage.createPriceRecommendation(recommendation);
      recommendations.push(created);
    }
    
    return recommendations;
  }
  
  // Approuver une recommandation
  async approveRecommendation(recommendationId: number): Promise<void> {
    const recommendation = await storage.getPriceRecommendation(recommendationId);
    if (!recommendation) {
      throw new Error('Recommandation non trouvée');
    }
    
    // Mettre à jour le prix dans l'inventaire
    await storage.updatePartnerInventory(recommendation.inventoryId, {
      currentPrice: recommendation.recommendedPrice
    });
    
    // Marquer la recommandation comme approuvée
    await storage.updatePriceRecommendation(recommendationId, {
      status: 'approved',
      appliedAt: new Date()
    });
  }
  
  // Rejeter une recommandation
  async rejectRecommendation(recommendationId: number, reason?: string): Promise<void> {
    await storage.updatePriceRecommendation(recommendationId, {
      status: 'rejected',
      reasoning: reason || 'Rejetée par l\'utilisateur'
    });
  }
  
  // Obtenir les statistiques d'inventaire
  async getInventoryStats(): Promise<any> {
    const inventory = await storage.getAllPartnerInventory();
    const recommendations = await storage.getAllPriceRecommendations();
    
    const stats = {
      totalItems: inventory.length,
      totalQuantity: inventory.reduce((sum, item) => sum + item.quantity, 0),
      totalValue: inventory.reduce((sum, item) => sum + (item.currentPrice || 0) * item.quantity, 0),
      byCondition: {} as any,
      byPartner: {} as any,
      recommendations: {
        pending: recommendations.filter(r => r.status === 'pending').length,
        approved: recommendations.filter(r => r.status === 'approved').length,
        rejected: recommendations.filter(r => r.status === 'rejected').length
      }
    };
    
    // Statistiques par condition
    inventory.forEach(item => {
      if (!stats.byCondition[item.condition]) {
        stats.byCondition[item.condition] = { count: 0, quantity: 0, value: 0 };
      }
      stats.byCondition[item.condition].count++;
      stats.byCondition[item.condition].quantity += item.quantity;
      stats.byCondition[item.condition].value += (item.currentPrice || 0) * item.quantity;
    });
    
    // Statistiques par partenaire
    inventory.forEach(item => {
      if (!stats.byPartner[item.partnerName]) {
        stats.byPartner[item.partnerName] = { count: 0, quantity: 0, value: 0 };
      }
      stats.byPartner[item.partnerName].count++;
      stats.byPartner[item.partnerName].quantity += item.quantity;
      stats.byPartner[item.partnerName].value += (item.currentPrice || 0) * item.quantity;
    });
    
    return stats;
  }
}

export const inventoryService = new InventoryService();