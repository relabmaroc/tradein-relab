import fs from 'fs';
import path from 'path';
import { geminiService } from './gemini-service';
import { v4 as uuidv4 } from 'uuid';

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
    
    // Vérifier que le fichier existe
    if (!fs.existsSync(imagePath)) {
      throw new Error(`Le fichier image n'existe pas: ${imagePath}`);
    }
    
    // Créer le dossier pour les résultats d'analyse si nécessaire
    const analysisDir = path.join(process.cwd(), 'temp', 'analysis');
    if (!fs.existsSync(analysisDir)) {
      fs.mkdirSync(analysisDir, { recursive: true });
    }
    
    // Convertir l'image en base64
    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');
    
    // Construire le prompt pour l'API Gemini
    const technicalAnalysisPrompt = `
Tu es un expert en analyse d'images d'écrans de diagnostics techniques d'iPhone. Examine attentivement cette capture d'écran d'un iPhone qui affiche ses informations techniques et diagnostiques.

Extrais précisément les informations suivantes et réponds UNIQUEMENT au format JSON structuré comme spécifié:

1. Informations de l'appareil:
   - Modèle exact (comme "iPhone14,2")
   - Numéro de série
   - IMEI
   - Version iOS
   - Date de production (si visible)

2. État de la batterie:
   - Niveau de batterie (pourcentage)
   - Santé de la batterie
   - Nombre de cycles
   - Statut de charge (Charging/Not Charging)

3. Informations de stockage:
   - Capacité totale (en GB)
   - Espace disponible (en GB)
   - Espace utilisé (en GB)
   - Pourcentage utilisé

4. Statut de sécurité:
   - État du verrouillage iCloud (Locked/Unlocked)
   - État de Find My iPhone (Enabled/Disabled)
   - État du verrouillage opérateur (Locked/Unlocked)

5. Authenticité des composants:
   - Écran (Original/Non-Original)
   - Caméra avant (Original/Non-Original)
   - Caméra arrière (Original/Non-Original)
   - Batterie (Original/Non-Original)

Format de réponse JSON STRICT:
{
  "deviceInfo": {
    "model": "string",
    "serial": "string",
    "imei": "string",
    "ios": "string",
    "production": "string"
  },
  "batteryStatus": {
    "level": number,
    "health": "string",
    "cycles": number,
    "status": "string"
  },
  "storageInfo": {
    "total": "string",
    "available": "string",
    "used": "string",
    "percentage": number
  },
  "securityStatus": {
    "icloudLock": "string",
    "findMyIphone": "string",
    "carrierLock": "string"
  },
  "componentAuthenticity": {
    "display": "string",
    "frontCamera": "string",
    "rearCamera": "string",
    "battery": "string"
  }
}

N'inclus AUCUN texte supplémentaire, commentaire ou explication dans ta réponse - SEULEMENT le JSON.
Si certaines informations ne sont pas visibles dans l'image, utilise des valeurs par défaut logiques ou "Unknown".
`;

    console.log('Appel du service Gemini pour analyse technique...');
    
    // Utiliser la méthode d'analyse d'image pour extraire les informations
    const result = await geminiService.analyzeImageWithJSON('technical', base64Image, technicalAnalysisPrompt);
    
    // S'assurer que le résultat est au format attendu
    const technicalData = result as unknown as TechnicalData;
    
    // Enregistrer les résultats pour référence
    const resultPath = path.join(analysisDir, `technical-${uuidv4()}.json`);
    fs.writeFileSync(resultPath, JSON.stringify(technicalData, null, 2));
    
    console.log('Extraction des données techniques terminée avec succès');
    return technicalData;
    
  } catch (error) {
    console.error('Erreur lors de l\'extraction des données techniques:', error);
    throw error;
  }
}