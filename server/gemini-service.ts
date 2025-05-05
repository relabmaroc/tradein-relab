import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Le prompt d'analyse fourni
const DETAILED_ANALYSIS_PROMPT = `
Act as an expert smartphone condition assessor. Analyze the provided image showing the front of a smartphone. Perform the following tasks and structure your response accordingly:

1.  **Overall Condition Grade:** Assign a single overall condition grade based on the visible cosmetic condition. Use one of the following grades: [Excellent, Good, Fair, Poor, Damaged/Broken].
2.  **Grade Justification:** Briefly explain the primary reasons for the assigned grade.
3.  **Detailed Damage Assessment:** Itemize observed damage, focusing only on clearly visible evidence:
    *   **Screen Cracks/Chips:** State if any cracks or significant chips are visible on the screen glass. If none, state 'None observed'.
    *   **Screen Scratches:**
        *   Attempt to count the number of *clearly visible* distinct scratches on the screen glass. Provide an approximate count or range.
        *   Describe the location (e.g., top left, bottom right, across middle, near edge) and characteristics (e.g., long, short, faint, distinct, diagonal) of the most prominent scratches.
    *   **Frame/Bezel Damage:** Describe any visible damage to the visible portions of the frame/bezel (e.g., nicks, scuffs, dents, finish wear, bends). Specify location if possible (e.g., left edge, top corner). If none, state 'No significant frame damage observed on visible portions'.
    *   **Other Visible Damage:** Note any other significant cosmetic damage clearly visible (e.g., damage to camera lens if visible, discoloration). If none, state 'No other significant damage observed'.
4.  **Tone and Certainty:** Provide the assessment in a factual and objective tone. Only report damage that is clearly visible; if unsure about a mark (e.g., dust vs. scratch), note the uncertainty.
5.  **Limitations:** Briefly state that the assessment is based solely on the provided image, covers only visible cosmetic condition, and cannot assess functionality or hidden damage.

Analyze the image now based on these instructions.

Please format your response as JSON with the following structure:
{
  "overall_grade": "Excellent|Good|Fair|Poor|Damaged/Broken",
  "grade_justification": "Brief explanation",
  "screen_cracks_present": boolean,
  "screen_cracks_description": "Description or 'None observed'",
  "screen_scratch_count": number,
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
// Utiliser gemini-pro-vision de préférence, ou gemini-1.5-pro comme alternative
const PRIMARY_MODEL = 'gemini-pro-vision';    // Meilleure qualité pour la vision
const FALLBACK_MODEL = 'gemini-1.5-pro';      // Modèle alternatif
const MODEL_NAME = PRIMARY_MODEL;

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
      
      // Essayer avec le modèle principal, puis le modèle de secours si nécessaire
      let modelToUse = PRIMARY_MODEL;
      let result;
      
      try {
        // Configuration du modèle avec safety settings
        const model = this.genAI!.getGenerativeModel({
          model: modelToUse,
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
          
        // Envoyer la requête avec le modèle principal
        console.log(`Tentative avec le modèle ${modelToUse}...`);
        result = await model.generateContent([
          customPrompt,
          {
            inlineData: {
              mimeType,
              data: imageData
            }
          }
        ]);
      } catch (modelError: any) {
        // Si le modèle principal échoue, essayer avec le modèle de secours
        console.log(`Erreur avec le modèle ${modelToUse}: ${modelError.message}`);
        console.log(`Tentative avec le modèle de secours ${FALLBACK_MODEL}...`);
        
        modelToUse = FALLBACK_MODEL;
        const fallbackModel = this.genAI!.getGenerativeModel({
          model: modelToUse,
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 4096,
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
        
        // Envoyer la requête avec le modèle de secours
        result = await fallbackModel.generateContent([
          customPrompt,
          {
            inlineData: {
              mimeType,
              data: imageData
            }
          }
        ]);
      }
      
      // Une fois que nous avons un résultat, peu importe le modèle utilisé
      console.log(`Analyse réussie avec le modèle ${modelToUse}`);
      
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