import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { technicalGeminiService } from './technical-gemini-service';

export interface TechnicalData {
  deviceInfo: {
    model: string;
    serial: string;
    imei: string;
    ios: string;
    production?: string;
  };
  batteryStatus: {
    level: number;
    health: string;
    cycles: number;
    status: string;
  };
  storageInfo: {
    total: string;
    available: string;
    used: string;
    percentage: number;
  };
  securityStatus: {
    icloudLock: string;
    findMyIphone: string;
    carrierLock: string;
  };
  componentAuthenticity: {
    display: string;
    frontCamera: string;
    rearCamera: string;
    battery: string;
  };
}

// Fonction principale pour extraire les informations techniques d'une image
export async function extractTechnicalData(imagePath: string): Promise<TechnicalData> {
  try {
    console.log(`Début de l'extraction des données techniques à partir de l'image: ${imagePath}`);
    
    // Utiliser notre service dédié pour extraire les données techniques réelles
    // Aucune donnée simulée ici, tout est extrait de l'image fournie
    const technicalData = await technicalGeminiService.extractTechnicalData(imagePath);
    
    console.log('Extraction des données techniques terminée avec succès');
    return technicalData;
    
  } catch (error) {
    console.error('Erreur lors de l\'extraction des données techniques:', error);
    throw error;
  }
}