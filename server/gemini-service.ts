import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Le prompt d'analyse d'écran simplifié
const DETAILED_ANALYSIS_PROMPT = `
Act as an expert smartphone condition assessor. Analyze the provided image showing the front of a smartphone. Your analysis should be detailed and objective.

## ANALYSIS TASKS:

1. **Overall Condition Grade:** Assign a single overall condition grade (A, B, C, or D) based on the visible cosmetic condition.
2. **Grade Justification:** Briefly explain the primary reasons for the assigned grade.
3. **Detailed Damage Assessment:** Itemize observed damage, focusing only on clearly visible evidence:
   * **Screen Cracks/Chips:** State if any cracks or significant chips are visible on the screen glass. If none, state 'None observed'.
   * **Screen Scratches:**
     * Count the number of distinct scratches on the screen glass.
     * Determine if scratches are visible from more than 20 cm away.
     * Describe the location (e.g., top left, bottom right, across middle, near edge) and characteristics (e.g., long, short, faint, distinct, diagonal) of the most prominent scratches.
   * **Frame/Bezel Damage:** Describe any visible damage to the visible portions of the frame/bezel.
   * **Other Visible Damage:** Note any other significant cosmetic damage clearly visible.
4. **Limitations:** Briefly state that the assessment is based solely on the provided image, covers only visible cosmetic condition, and cannot assess functionality or hidden damage.

Analyze the image now based on these instructions.

Please format your response as JSON with the following structure:
{
  "overall_grade": "A|B|C|D",
  "grade_justification": "Brief explanation",
  "screen_cracks_present": boolean,
  "screen_cracks_description": "Description or 'None observed'",
  "screen_scratch_count": number,
  "scratches_visible_from_20cm": boolean,
  "prominent_scratches": [
    { "location": "location", "description": "characteristics" }
  ],
  "frame_damage": "Description or 'No significant frame damage observed'",
  "other_damage": "Description or 'No other significant damage observed'",
  "assessment_notes": "Any additional notes including limitations"
}
`;

// Configuration avec le modèle Gemini approprié
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
// Utiliser directement gemini-1.5-pro
const MODEL_NAME = 'gemini-1.5-pro';          // Modèle disponible pour l'analyse d'images

/**
 * Service pour l'analyse d'images utilisant l'API Gemini de Google
 */
class GeminiService {
  private genAI: GoogleGenerativeAI | null;
  
  constructor() {
    try {
      if (!apiKey) {
        console.warn('GEMINI_API_KEY ou GOOGLE_API_KEY n\'est pas défini. Le service Gemini ne fonctionnera pas !');
        this.genAI = null;
      } else {
        this.genAI = new GoogleGenerativeAI(apiKey);
        console.log(`Gemini API initialisée avec le modèle: ${MODEL_NAME}`);
      }
    } catch (error) {
      console.error('Erreur lors de l\'initialisation du service Gemini:', error);
      this.genAI = null;
    }
  }
  
  /**
   * Vérifie si le service Gemini est disponible (clé API configurée)
   */
  isAvailable(): boolean {
    return !!this.genAI;
  }
  
  /**
   * Convertit une image en Base64
   */
  private async imageToBase64(filePath: string): Promise<string> {
    try {
      const imageBuffer = fs.readFileSync(filePath);
      return imageBuffer.toString('base64');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Impossible de convertir l'image en base64: ${errorMessage}`);
    }
  }
  
  /**
   * Méthode principale d'analyse d'image avec le prompt détaillé
   */
  async analyzeImage(filePath: string, customPrompt: string = DETAILED_ANALYSIS_PROMPT): Promise<any> {
    try {
      if (!this.isAvailable()) {
        throw new Error('Le service Gemini API n\'est pas disponible. Vérifiez votre clé API.');
      }
      
      console.log(`Analyse d'image en cours...`);
      const startTime = Date.now();
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Fichier non trouvé: ${filePath}`);
      }

      // Lire le fichier image
      const imageData = await this.imageToBase64(filePath);
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
      
      // Configuration du modèle avec safety settings
      const model = this.genAI!.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0,      // Température 0 pour des réponses déterministes
          maxOutputTokens: 4096, // Permettre des réponses JSON plus longues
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
      
      // Envoyer la requête
      console.log(`Analyse avec le modèle ${MODEL_NAME}...`);
      const result = await model.generateContent([
        customPrompt,
        {
          inlineData: {
            mimeType,
            data: imageData
          }
        }
      ]);
      
      // Succès de l'analyse
      console.log(`Analyse réussie avec le modèle ${MODEL_NAME}`);
      
      const response = await result.response;
      const responseText = response.text();
      
      // Calculer le temps d'exécution
      const executionTime = Date.now() - startTime;
      console.log(`Analyse terminée en ${executionTime}ms`);
      
      // Traiter la réponse JSON
      try {
        // Extraire le JSON de la réponse
        let jsonStr = responseText;
        const openBrace = responseText.indexOf('{');
        const closeBrace = responseText.lastIndexOf('}');
        
        if (openBrace !== -1 && closeBrace !== -1 && openBrace < closeBrace) {
          jsonStr = responseText.substring(openBrace, closeBrace + 1);
        }
        
        // Parser le JSON
        const parsedResponse = JSON.parse(jsonStr);
        
        // Ajouter le temps d'exécution
        return {
          ...parsedResponse,
          executionTime
        };
      } catch (jsonError) {
        console.error('Impossible de parser le JSON de la réponse Gemini:', jsonError);
        
        // Si le parsing échoue, retourner un objet avec la réponse textuelle
        return {
          executionTime,
          error: 'Impossible d\'extraire des données structurées de la réponse',
          rawText: responseText
        };
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Erreur lors de l\'analyse d\'image avec Gemini:', errorMessage);
      throw error;
    }
  }
}

// Exporter une instance unique du service
export const geminiService = new GeminiService();