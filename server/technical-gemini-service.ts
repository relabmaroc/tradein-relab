import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { TechnicalData } from './technical-analysis-service';

// Configuration pour l'API Gemini
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-pro';

/**
 * Service dédié pour l'analyse technique avec Gemini
 * Ce service est séparé du service Gemini principal pour éviter les conflits
 */
class TechnicalGeminiService {
  private genAI: GoogleGenerativeAI | null = null;
  
  constructor() {
    this.initialize();
  }
  
  /**
   * Initialise le service avec l'API Gemini
   */
  private initialize(): void {
    try {
      if (!apiKey) {
        console.warn('TECHNICAL GEMINI SERVICE - Clé API non trouvée. Vérifiez vos variables d\'environnement.');
        return;
      }
      
      this.genAI = new GoogleGenerativeAI(apiKey);
      console.log('TECHNICAL GEMINI SERVICE - Service initialisé avec succès');
    } catch (error) {
      console.error('TECHNICAL GEMINI SERVICE - Erreur lors de l\'initialisation:', error);
      this.genAI = null;
    }
  }
  
  /**
   * Vérifie si le service est disponible
   */
  public isAvailable(): boolean {
    if (this.genAI === null) {
      // Si le service n'est pas encore initialisé, essayer de l'initialiser
      this.initialize();
    }
    return this.genAI !== null;
  }
  
  /**
   * Extrait les informations techniques d'une image d'écran de diagnostic
   * @param imagePath Chemin vers l'image à analyser
   * @returns Les données techniques extraites
   */
  public async extractTechnicalData(imagePath: string): Promise<TechnicalData> {
    try {
      console.log(`TECHNICAL GEMINI SERVICE - Début de l'extraction depuis: ${imagePath}`);
      
      // Vérifier que le service est disponible
      if (!this.isAvailable()) {
        throw new Error('Service Gemini non initialisé. Vérifiez votre clé API.');
      }
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(imagePath)) {
        throw new Error(`Fichier image non trouvé: ${imagePath}`);
      }
      
      // Créer le dossier pour les résultats si nécessaire
      const analysisDir = path.join(process.cwd(), 'temp', 'analysis');
      if (!fs.existsSync(analysisDir)) {
        fs.mkdirSync(analysisDir, { recursive: true });
      }
      
      // Convertir l'image en base64
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      
      // Prompt spécifique pour l'extraction des données techniques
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
      
      // Configuration du modèle optimisée pour l'extraction de données précises
      const model = this.genAI!.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0,          // Température à 0 pour des résultats déterministes
          maxOutputTokens: 4096,   // Allocation suffisante pour le JSON complet
          topP: 0.95,              // Paramètres standards pour l'extraction de données
          topK: 40,
        },
        safetySettings: [
          {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
        ],
      });
      
      // Préparer les données pour la génération
      const imagePart = {
        inlineData: {
          mimeType: 'image/jpeg',
          data: base64Image
        }
      };
      
      // Effectuer l'analyse avec l'API Gemini
      console.log(`TECHNICAL GEMINI SERVICE - Analyse en cours avec ${MODEL_NAME}...`);
      const startTime = Date.now();
      const result = await model.generateContent([technicalAnalysisPrompt, imagePart]);
      
      const response = await result.response;
      const responseText = response.text().trim();
      const executionTime = Date.now() - startTime;
      console.log(`TECHNICAL GEMINI SERVICE - Analyse terminée en ${executionTime}ms`);
      
      // Extraire et parser le JSON de la réponse
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('Le format de réponse ne contient pas de JSON valide');
      }
      
      // Parser le JSON extrait
      const technicalData = JSON.parse(jsonMatch[0]) as TechnicalData;
      
      // Enregistrer les résultats pour référence
      const resultPath = path.join(analysisDir, `technical-${uuidv4()}.json`);
      fs.writeFileSync(resultPath, JSON.stringify({
        ...technicalData,
        _meta: {
          executionTime,
          model: MODEL_NAME,
          timestamp: new Date().toISOString()
        }
      }, null, 2));
      
      console.log('TECHNICAL GEMINI SERVICE - Extraction des données techniques terminée avec succès');
      return technicalData;
      
    } catch (error: any) {
      console.error('TECHNICAL GEMINI SERVICE - Erreur lors de l\'extraction:', error.message);
      throw error;
    }
  }
}

// Exporter une instance unique du service
export const technicalGeminiService = new TechnicalGeminiService();