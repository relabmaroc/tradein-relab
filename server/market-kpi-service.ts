import { storage } from "./storage";
import { 
  MarketData, InsertMarketData, 
  PriceRecommendation, InsertPriceRecommendation,
  KpiConfig, InsertKpiConfig
} from "@shared/schema";
import ExcelJS from 'exceljs';

export interface MarketDataUpload {
  device_model: string;
  storage: string;
  quantity_in_stock: number;
  resale_price: number;
  sell_through_rate: string;
  days_in_stock: number;
}

export interface KPIResults {
  stockPressureRatio: number;
  agingPenalty: number;
  recommendedBuybackPrice: number;
  factors: any;
  reasoning: string;
}

export class MarketKpiService {
  
  // Traiter le fichier Excel des données de marché
  async processMarketDataExcel(buffer: Buffer): Promise<MarketDataUpload[]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const worksheet = workbook.worksheets[0];
    
    const marketData: MarketDataUpload[] = [];
    const headers: string[] = [];
    
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell((cell) => {
          headers.push(String(cell.value || ''));
        });
        return;
      }
      
      const rowData: Record<string, any> = {};
      row.eachCell((cell, colNumber) => {
        const header = headers[colNumber - 1];
        if (header) {
          rowData[header] = cell.value;
        }
      });
      
      if (!rowData.device_model || !rowData.storage) return;
      
      marketData.push({
        device_model: String(rowData.device_model || '').trim(),
        storage: String(rowData.storage || '').trim(),
        quantity_in_stock: parseInt(rowData.quantity_in_stock || 0),
        resale_price: parseFloat(rowData.resale_price || 0),
        sell_through_rate: String(rowData.sell_through_rate || '').trim(),
        days_in_stock: parseInt(rowData.days_in_stock || 0)
      });
    });
    
    return marketData;
  }
  
  // Calculer le Stock Pressure Ratio
  private calculateStockPressureRatio(quantityInStock: number, sellThroughRate: string): number {
    // Extraire le nombre de ventes par semaine
    const match = sellThroughRate.match(/(\d+)/);
    if (!match) return 999; // Si pas de données, considérer comme surstock
    
    const salesPerWeek = parseInt(match[1]);
    if (salesPerWeek === 0) return 999;
    
    return quantityInStock / salesPerWeek;
  }
  
  // Calculer la pénalité d'âge
  private calculateAgingPenalty(daysInStock: number, agingRules: any): number {
    let penalty = 0;
    
    if (daysInStock >= 120) penalty = agingRules['120'] || 0.20;
    else if (daysInStock >= 90) penalty = agingRules['90'] || 0.10;
    else if (daysInStock >= 60) penalty = agingRules['60'] || 0.05;
    else if (daysInStock >= 30) penalty = agingRules['30'] || 0.02;
    
    return penalty;
  }
  
  // Calculer la décote de pression de stock
  private calculateStockPressureDiscount(ratio: number, thresholds: any): number {
    if (ratio >= thresholds.high.min) return thresholds.high.discount;
    if (ratio >= thresholds.medium.min) return thresholds.medium.discount;
    return thresholds.low.discount;
  }
  
  // Calculer tous les KPI et le prix recommandé
  async calculateKPIs(marketData: MarketDataUpload, configName: string = 'default'): Promise<KPIResults> {
    // Récupérer la configuration KPI
    const config = await storage.getKpiConfigByName(configName);
    if (!config) {
      throw new Error(`Configuration KPI "${configName}" non trouvée`);
    }
    
    // Extraire les paramètres depuis le JSON
    const params = config.parameters as any;
    
    const stockPressureRatio = this.calculateStockPressureRatio(
      marketData.quantity_in_stock, 
      marketData.sell_through_rate
    );
    
    // Utiliser des règles de pénalité par défaut si non définies
    const defaultAgingRules = {
      "30": 0.02,
      "60": 0.05,
      "90": 0.10,
      "120": 0.20
    };
    
    const agingPenalty = this.calculateAgingPenalty(
      marketData.days_in_stock,
      defaultAgingRules
    );
    
    // Utiliser des seuils de pression de stock par défaut
    const defaultStockThresholds = {
      "low": { "min": 0, "max": 2, "discount": 0 },
      "medium": { "min": 2, "max": 4, "discount": 0.05 },
      "high": { "min": 4, "max": 999, "discount": 0.15 }
    };
    
    const stockDiscount = this.calculateStockPressureDiscount(
      stockPressureRatio,
      defaultStockThresholds
    );
    
    // Calcul du prix de reprise recommandé
    // Prix de base = Prix de revente (sans décote de marge automatique)
    const baseProfitMargin = 0; // Pas de marge automatique
    const basePrice = marketData.resale_price;
    
    // Appliquer uniquement les pénalités de stock et d'âge
    const totalDiscount = stockDiscount + agingPenalty;
    const recommendedBuybackPrice = basePrice * (1 - totalDiscount);
    
    const factors = {
      basePrice: basePrice,
      baseProfitMargin: baseProfitMargin,
      stockPressureRatio: stockPressureRatio,
      stockDiscount: stockDiscount,
      agingPenalty: agingPenalty,
      totalDiscount: totalDiscount,
      finalPrice: recommendedBuybackPrice
    };
    
    const reasoning = this.generateRecommendationReasoning(marketData, factors, config);
    
    return {
      stockPressureRatio,
      agingPenalty,
      recommendedBuybackPrice: Math.round(recommendedBuybackPrice * 100) / 100,
      factors,
      reasoning
    };
  }
  
  // Générer le raisonnement de la recommandation
  private generateRecommendationReasoning(data: MarketDataUpload, factors: any, config: KpiConfig): string {
    let reasoning = `Analyse pour ${data.device_model} ${data.storage}:\n`;
    reasoning += `• Prix de revente: ${data.resale_price}€\n`;
    reasoning += `• Prix de base: ${factors.basePrice.toFixed(2)}€\n`;
    
    if (factors.stockPressureRatio > 4) {
      reasoning += `• ⚠️ Surstock détecté (ratio: ${factors.stockPressureRatio.toFixed(1)})\n`;
      reasoning += `• Décote surstock: -${(factors.stockDiscount * 100).toFixed(1)}%\n`;
    }
    
    if (data.days_in_stock > 30) {
      reasoning += `• ⏰ Stock ancien (${data.days_in_stock} jours)\n`;
      reasoning += `• Pénalité âge: -${(factors.agingPenalty * 100).toFixed(1)}%\n`;
    }
    
    if (factors.totalDiscount === 0) {
      reasoning += `• Aucune pénalité appliquée\n`;
    }
    
    reasoning += `• Prix final recommandé: ${factors.finalPrice.toFixed(2)}€`;
    
    return reasoning;
  }
  
  // Traiter et stocker les données de marché
  async uploadMarketData(userId: number, marketDataList: MarketDataUpload[]): Promise<MarketData[]> {
    const results: MarketData[] = [];
    
    for (const data of marketDataList) {
      // Calculer les KPI
      const kpiResults = await this.calculateKPIs(data);
      
      // Créer l'entrée de données de marché
      const marketDataEntry: InsertMarketData = {
        userId,
        deviceModel: data.device_model,
        storage: data.storage,
        quantityInStock: data.quantity_in_stock,
        resalePrice: data.resale_price,
        sellThroughRate: data.sell_through_rate,
        daysInStock: data.days_in_stock
      };
      
      const created = await storage.createMarketData({
        ...marketDataEntry,
        stockPressureRatio: kpiResults.stockPressureRatio,
        agingPenalty: kpiResults.agingPenalty,
        recommendedBuybackPrice: kpiResults.recommendedBuybackPrice
      });
      
      results.push(created);
    }
    
    return results;
  }
  
  // Générer des recommandations basées sur les KPI de marché
  async generateMarketKpiRecommendations(userId: number): Promise<PriceRecommendation[]> {
    console.log(`🔄 Génération des recommandations pour l'utilisateur ${userId}`);
    
    const marketDataList = await storage.getMarketDataByUser(userId);
    console.log(`📊 Données de marché trouvées: ${marketDataList.length}`);
    
    // Récupérer les recommandations existantes pour éviter les doublons
    const existingRecommendations = await storage.getPriceRecommendationsByUser(userId);
    console.log(`📋 Recommandations existantes: ${existingRecommendations.length}`);
    
    const recommendations: PriceRecommendation[] = [];
    
    for (const marketData of marketDataList) {
      console.log(`🔍 Traitement de: ${marketData.deviceModel} ${marketData.storage}`);
      
      // Vérifier si une recommandation existe déjà pour ce modèle/capacité (éviter les doublons)
      const existingRecommendation = existingRecommendations.find(rec => {
        const existingMarketData = marketDataList.find(md => md.id === rec.marketDataId);
        return existingMarketData && 
               existingMarketData.deviceModel === marketData.deviceModel && 
               existingMarketData.storage === marketData.storage;
      });
      
      if (existingRecommendation) {
        console.log(`⚠️ Recommandation existante trouvée pour ${marketData.deviceModel} ${marketData.storage} (statut: ${existingRecommendation.status})`);
        
        // Si la recommandation existe déjà et n'est pas rejetée, on la garde
        if (existingRecommendation.status !== 'rejected') {
          console.log(`✅ Conservation de la recommandation existante`);
          recommendations.push(existingRecommendation);
          continue;
        } else {
          console.log(`🔄 Remplacement de la recommandation rejetée`);
        }
      }
      
      // Calculer les KPI à nouveau pour s'assurer de la fraîcheur
      const uploadData: MarketDataUpload = {
        device_model: marketData.deviceModel,
        storage: marketData.storage,
        quantity_in_stock: marketData.quantityInStock,
        resale_price: marketData.resalePrice,
        sell_through_rate: marketData.sellThroughRate,
        days_in_stock: marketData.daysInStock
      };
      
      console.log(`📋 Données upload:`, uploadData);
      
      const kpiResults = await this.calculateKPIs(uploadData);
      console.log(`💡 KPI calculés:`, kpiResults);
      
      // Vérifier s'il y a une baisse de prix significative (au moins 1€ ou 1%)
      const currentPrice = marketData.resalePrice;
      const recommendedPrice = kpiResults.recommendedBuybackPrice;
      const priceDifference = currentPrice - recommendedPrice;
      const percentageChange = (priceDifference / currentPrice) * 100;
      
      console.log(`💰 Analyse prix: actuel=${currentPrice}€, recommandé=${recommendedPrice}€, différence=${priceDifference.toFixed(2)}€ (${percentageChange.toFixed(1)}%)`);
      
      // Créer une recommandation seulement s'il y a une baisse significative
      if (priceDifference >= 1 || percentageChange >= 1) {
        console.log(`📉 Baisse significative détectée - création de la recommandation`);
        
        const recommendation: InsertPriceRecommendation = {
          marketDataId: marketData.id,
          recommendationType: 'market_kpi',
          currentPrice: marketData.resalePrice,
          recommendedPrice: kpiResults.recommendedBuybackPrice,
          confidence: this.calculateConfidence(kpiResults),
          factors: kpiResults.factors,
          reasoning: kpiResults.reasoning,
          status: 'pending'
        };
        
        console.log(`🎯 Recommandation à créer:`, recommendation);
        
        const created = await storage.createPriceRecommendation(recommendation);
        console.log(`✅ Recommandation créée:`, created);
        
        recommendations.push(created);
      } else {
        console.log(`➡️ Aucune baisse significative - pas de recommandation créée`);
      }
    }
    
    console.log(`📈 Total des recommandations: ${recommendations.length} (nouvelles + conservées)`);
    return recommendations;
  }
  
  // Calculer la confiance de la recommandation
  private calculateConfidence(kpiResults: KPIResults): number {
    let confidence = 0.9; // Base de confiance élevée
    
    // Réduire la confiance si données de vente faibles
    if (kpiResults.stockPressureRatio > 10) confidence -= 0.2;
    
    // Réduire la confiance pour stock très ancien
    if (kpiResults.factors.agingPenalty > 0.15) confidence -= 0.1;
    
    return Math.max(0.5, confidence); // Minimum 50% de confiance
  }
  
  // Initialiser la configuration KPI par défaut
  async initializeDefaultKpiConfig(): Promise<KpiConfig> {
    const existing = await storage.getKpiConfigByName('default');
    if (existing) return existing;
    
    const defaultConfig = {
      name: 'default',
      description: 'Configuration KPI standard pour les calculs de recommandations de prix',
      parameters: {
        stockPressureThresholds: {
          "low": { "min": 0, "max": 2, "discount": 0 },
          "medium": { "min": 2, "max": 4, "discount": 0.05 },
          "high": { "min": 4, "max": 999, "discount": 0.15 }
        },
        agingPenaltyRules: {
          "30": 0.02,
          "60": 0.05,
          "90": 0.10,
          "120": 0.20
        },
        baseProfitMargin: 0.30
      }
    };
    
    return await storage.createKpiConfig(defaultConfig);
  }
  
  // Obtenir les statistiques des données de marché
  async getMarketDataStats(userId: number): Promise<any> {
    const marketDataList = await storage.getMarketDataByUser(userId);
    
    if (marketDataList.length === 0) {
      return {
        totalDevices: 0,
        averageStockPressure: 0,
        averageAgingPenalty: 0,
        averageRecommendedPrice: 0,
        totalStockValue: 0,
        overstockDevices: 0
      };
    }
    
    const totalDevices = marketDataList.length;
    const averageStockPressure = marketDataList.reduce((sum: number, item: MarketData) => 
      sum + (item.stockPressureRatio || 0), 0) / totalDevices;
    const averageAgingPenalty = marketDataList.reduce((sum: number, item: MarketData) => 
      sum + (item.agingPenalty || 0), 0) / totalDevices;
    const averageRecommendedPrice = marketDataList.reduce((sum: number, item: MarketData) => 
      sum + (item.recommendedBuybackPrice || 0), 0) / totalDevices;
    const totalStockValue = marketDataList.reduce((sum: number, item: MarketData) => 
      sum + (item.recommendedBuybackPrice || 0) * item.quantityInStock, 0);
    const overstockDevices = marketDataList.filter((item: MarketData) => 
      (item.stockPressureRatio || 0) > 4).length;
    
    return {
      totalDevices,
      averageStockPressure: Math.round(averageStockPressure * 100) / 100,
      averageAgingPenalty: Math.round(averageAgingPenalty * 10000) / 100, // en %
      averageRecommendedPrice: Math.round(averageRecommendedPrice * 100) / 100,
      totalStockValue: Math.round(totalStockValue * 100) / 100,
      overstockDevices
    };
  }
}

export const marketKpiService = new MarketKpiService();