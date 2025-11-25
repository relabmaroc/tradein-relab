import fs from 'fs';
import path from 'path';
import { geminiService } from './gemini-service';
import { AppleSerialService } from './apple-serial-service';
import { PriceCalculationService } from './price-calculation-service';

interface DeviceReport {
  // Informations générales
  model: string;
  color: string | null;
  capacity: string | null;
  salesModel: string | null;
  salesArea: string | null;
  modelNumber: string | null;
  serial: string;
  imei: string | null;
  ios: string;
  activationDate: string | null;
  
  // État de la batterie
  batteryHealth: string;
  batteryCapacity: number; // niveau de batterie actuel (battery life)
  batteryCycles: number;
  batteryStatus: string;
  
  // Stockage
  storageTotal: number;
  storageAvailable: number;
  storageUsed: number;
  storagePercentage: number;
  
  // Statut de sécurité
  securityStatus: {
    iCloudLock: string;
    findMyiPhone: string;
    carrierLock: string;
  };
  
  // Authenticité des composants (Original ou Changé)
  componentAuthenticity: {
    bluetooth: string;
    cellular: string;
    wifi: string;
    serialNumber: string;
    carteMere: string;
    batterie: string;
    cameraArriere: string;
    cameraAvant: string;
    ecran: string;
  };
}

/**
 * Prompt pour l'analyse d'image de rapport de diagnostic
 */
const REPORT_ANALYSIS_PROMPT = `
Analysez cette capture d'écran d'un rapport de diagnostic d'iPhone ou iPad.
Extrayez toutes les informations visibles dans l'image concernant l'appareil, notamment :

1. Informations générales :
   - Modèle exact (ex: iPhone14,2, iPhone 13 Pro)
   - Couleur de l'appareil
   - Capacité de stockage (ex: 128GB, 256GB)
   - Sales Model (modèle de vente)
   - Sales Area (région de vente)
   - Model Number (numéro de modèle)
   - Numéro de série
   - IMEI (si visible)
   - Version iOS
   - Date d'activation (si visible)

2. État de la batterie :
   - Niveau de batterie actuel : TRÈS IMPORTANT - Cherchez le texte "Battery Life" dans le rapport (souvent en bas à gauche). Extrayez LE NOMBRE ENTIER après "Battery Life" (ex: si vous voyez "Battery Life 87%" retournez 87, si vous voyez "Battery Life: 92%" retournez 92). Ceci est batteryCapacity et DOIT être un nombre entier entre 0 et 100. Si vous ne trouvez pas "Battery Life", cherchez "Battery" suivi d'un pourcentage.
   - État de santé "Battery Health" (si visible, ex: "92%", "Good", "Normal", etc.)
   - Nombre de cycles (si visible, ex: 156, 234, etc. - doit être un nombre entier)
   - Statut de charge (ex: "Charging", "Not Charging", "Charging Disabled")

3. Informations de stockage :
   - Espace total (en GB)
   - Espace disponible (en GB)
   - Espace utilisé (en GB)
   - Pourcentage d'utilisation

4. Statut de sécurité :
   - État du verrouillage iCloud ("Unlocked" ou "Locked")
   - État de Localiser mon iPhone ("Enabled", "Disabled")
   - État du verrouillage opérateur ("Unlocked" ou "Locked")

5. Authenticité des composants - Analysez si chaque composant est "Original", "Changé" ou "Décision utilisateur requise" :
   - Bluetooth
   - Cellular
   - WiFi
   - Serial Number
   - Carte mère
   - Batterie
   - Caméra arrière
   - Caméra avant
   - Écran
   
   IMPORTANT: 
   - Si le rapport affiche explicitement "User Decision Needed" ou "Décision utilisateur requise" ou "Decision Needed", retournez EXACTEMENT "Décision utilisateur requise"
   - Si vous ne pouvez pas déterminer avec certitude si un composant est original ou changé (aucune indication claire), utilisez "Décision utilisateur requise"
   - Sinon, retournez "Original" ou "Changé" selon ce que le rapport indique clairement

Ne faites aucune supposition sur des informations non visibles dans l'image.
Si une information n'est pas présente, mettez "Unknown" ou null selon le format demandé.

Répondez UNIQUEMENT en format JSON avec la structure suivante, sans aucun texte supplémentaire:

{
  "model": string,
  "color": string ou null,
  "capacity": string ou null,
  "salesModel": string ou null,
  "salesArea": string ou null,
  "modelNumber": string ou null,
  "serial": string,
  "imei": string ou null,
  "ios": string,
  "activationDate": string ou null,
  "batteryHealth": string,
  "batteryCapacity": number,
  "batteryCycles": number,
  "batteryStatus": string,
  "storageTotal": number,
  "storageAvailable": number,
  "storageUsed": number,
  "storagePercentage": number,
  "securityStatus": {
    "iCloudLock": string,
    "findMyiPhone": string,
    "carrierLock": string
  },
  "componentAuthenticity": {
    "bluetooth": string,
    "cellular": string,
    "wifi": string,
    "serialNumber": string,
    "carteMere": string,
    "batterie": string,
    "cameraArriere": string,
    "cameraAvant": string,
    "ecran": string
  }
}
`;

/**
 * Service pour analyser les images de rapports de diagnostic
 */
export const reportAnalysisService = {
  /**
   * Analyse une image de rapport de diagnostic
   * @param imagePath Chemin de l'image à analyser
   * @returns Résultat de l'analyse
   */
  async analyzeReportImage(imagePath: string): Promise<{ success: boolean; data?: DeviceReport; error?: string; rawText?: string }> {
    try {
      // Vérifier que le fichier existe
      if (!fs.existsSync(imagePath)) {
        return {
          success: false,
          error: `Le fichier ${imagePath} n'existe pas`
        };
      }

      console.log(`[ReportAnalysis] Analyse de l'image: ${imagePath}`);

      // Appeler Gemini 2.5 Pro pour analyser l'image
      const analysisResult = await geminiService.analyzeImageWithJSON(
        imagePath,
        REPORT_ANALYSIS_PROMPT
      );

      console.log('[ReportAnalysis] Résultat brut de Gemini:', JSON.stringify(analysisResult, null, 2));

      // Si Gemini ne renvoie pas un objet JSON valide
      if (!analysisResult || typeof analysisResult !== 'object') {
        console.error('[ReportAnalysis] Échec: Gemini n\'a pas renvoyé un objet JSON valide');
        return {
          success: false,
          error: 'L\'analyse n\'a pas produit de résultat valide'
        };
      }

      // Si Gemini a retourné une erreur
      if (analysisResult.error) {
        console.error('[ReportAnalysis] Erreur dans la réponse Gemini:', analysisResult.error);
        return {
          success: false,
          error: analysisResult.error,
          rawText: analysisResult.rawText
        };
      }

      // S'assurer que les propriétés numériques sont bien des nombres avec extraction robuste
      const extractNumber = (value: any): number => {
        if (typeof value === 'number' && !isNaN(value)) return value;
        if (typeof value === 'string') {
          // Extraire le nombre du string (ex: "87%", "87", "Battery Life: 87%")
          const match = value.match(/(\d+)/);
          const num = match ? parseInt(match[1], 10) : NaN;
          return !isNaN(num) ? num : 0;
        }
        return 0;
      };

      const processedResult: DeviceReport = {
        ...analysisResult,
        batteryCapacity: extractNumber(analysisResult.batteryCapacity),
        batteryCycles: extractNumber(analysisResult.batteryCycles),
        storageTotal: extractNumber(analysisResult.storageTotal),
        storageAvailable: extractNumber(analysisResult.storageAvailable),
        storageUsed: extractNumber(analysisResult.storageUsed),
        storagePercentage: extractNumber(analysisResult.storagePercentage),
      };

      // Enregistrer le résultat dans un fichier temporaire
      const resultsDir = path.join(process.cwd(), 'temp', 'analysis');
      if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
      }
      
      const timestamp = Date.now();
      const baseFilename = path.basename(imagePath);
      const resultPath = path.join(
        resultsDir,
        `report-analysis-${baseFilename}-${timestamp}.json`
      );
      
      fs.writeFileSync(
        resultPath,
        JSON.stringify(processedResult, null, 2),
        'utf8'
      );
      
      console.log(`[ReportAnalysis] Résultat enregistré: ${resultPath}`);
      
      return {
        success: true,
        data: processedResult
      };
    } catch (error) {
      console.error('[ReportAnalysis] Erreur:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      };
    }
  }
};