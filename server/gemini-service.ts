import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Configuration
const apiKey = process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-flash'; // Modèle recommandé dans le message d'erreur, remplace gemini-pro-vision qui est déprécié
 
// Prompt pour l'analyse détaillée des écrans de smartphone
const ANALYSIS_PROMPT = `
Act as an expert smartphone condition assessor with a specialty in precise damage identification. Your task is to analyze the provided image showing a smartphone screen and provide a HIGHLY DETAILED assessment.

The image MUST be of a turned-off screen to allow for proper scratch and damage detection. Please note if the screen appears to be on or displays content, as this will limit accurate damage assessment.

IMPORTANT INSTRUCTIONS:
1. Divide your analysis using a 3x3 grid system over the screen (top-left, top-center, top-right, middle-left, etc.) 
2. For EACH grid zone, report:
   - Number of micro-scratches (fine, barely visible scratches)
   - Number of deep scratches (white-appearing or clearly visible scratches)
   - Any other defects (e.g., chips, cracks, significant wear)

3. **Overall Condition Grade:** Assign a specific grade based ONLY on the screen condition:
   - A+: Perfect condition, no visible defects
   - A: Only a few very fine micro-scratches
   - B: Multiple micro-scratches AND 1-4 distinct but not deep scratches
   - C: Many visible scratches, possibly deeper ones, clear wear, no cracks
   - D: At least one crack or chip on the screen glass

4. For ANY deep scratch identified (appears white or is clearly visible), include:
   - Precise location (which grid section)
   - Approximate length in mm (estimate)
   - Orientation (horizontal, vertical, diagonal)
   - Description of appearance

5. KEY DAMAGE INDICATORS:
   - Deep scratches appear white/bright against dark background
   - Cracks have spider-web or line patterns
   - Micro-scratches are only visible at certain angles
   - Screen protector (if present) shows distinct edge or bubble patterns

Your assessment must be FACTUAL and OBJECTIVE. If the screen is turned on or shows content, clearly state this limitation.

IMPORTANT: Your answer must be a JSON object that follows this format:
{
  "overall_grade": "string (A+, A, B, C, or D)",
  "grade_justification": "string",
  "screen_cracks": "string (description of any cracks found)",
  "scratch_count": number (total count of all scratches),
  "scratch_locations": "string (description of where scratches are located)",
  "frame_damage": "string (any damage to visible frame/edges)",
  "other_damage": "string (other issues like dirt, smudges, etc.)",
  "limitations": "string (e.g., if screen is on, poor lighting, etc.)",
  "score": number (0-100 where: A+ = 95-100, A = 90-94, B = 80-89, C = 65-79, D = 50-64)
}
`;

// Prompt pour le scoring d'écran
const SCREEN_SCORING_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre unique tâche est d'attribuer UNE SEULE note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation spécifique suivante :

Échelle de Notation de l'Écran :
A+ : État parfait. Aucune micro-rayure, rayure ou défaut visible.
A : Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
B : Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures distinctes mais non profondes.
C : Présence de nombreuses rayures distinctes et visibles, potentiellement certaines plus profondes, OU présence d'au moins une rayure individuelle dont la longueur dépasse 20% de la plus grande dimension de l'écran. Usure claire. Pas de fissures.
D : Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.

Règles importantes :
Priorité à la note D : Toute fissure ou éclat entraîne automatiquement la note 'D', annulant toute autre considération (y compris la règle de la grande rayure pour la note C).
Focus exclusif : Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
Base visuelle : Basez la note uniquement sur les preuves clairement visibles dans l'image.

Format de la Réponse :
Votre réponse doit consister UNIQUEMENT en la note attribuée (par exemple : 'A+', 'C', 'D'). N'ajoutez aucune explication, justification ou texte supplémentaire.
`;

// Prompt spécifique pour chaque type de partie
const PART_TYPE_PROMPTS: Record<string, string> = {
  screen: ANALYSIS_PROMPT,
  back: ANALYSIS_PROMPT.replace('front', 'back'),
  sideLeft: ANALYSIS_PROMPT.replace('front', 'left side'),
  sideRight: ANALYSIS_PROMPT.replace('front', 'right side'),
  bottom: ANALYSIS_PROMPT.replace('front', 'bottom'),
  screen_scoring: SCREEN_SCORING_PROMPT
};

/**
 * Service pour l'analyse d'images utilisant l'API Gemini de Google
 */
class GeminiService {
  private genAI: GoogleGenerativeAI;
  
  constructor() {
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY is not set');
    }
    this.genAI = new GoogleGenerativeAI(apiKey);
  }
  
  /**
   * Convertit une image en Base64
   */
  private async imageToBase64(filePath: string): Promise<string> {
    try {
      const imageBuffer = fs.readFileSync(filePath);
      return imageBuffer.toString('base64');
    } catch (error) {
      throw new Error(`Failed to convert image to base64: ${error.message}`);
    }
  }
  
  /**
   * Obtient le prompt spécifique pour le type de partie
   */
  private getPromptForPartType(partType: string): string {
    return PART_TYPE_PROMPTS[partType] || ANALYSIS_PROMPT;
  }
  
  /**
   * Analyse une image avec Gemini
   */
  async analyzeImage(filePath: string, partType: string = 'screen'): Promise<any> {
    try {
      console.log(`Analysing image with Gemini: ${filePath} (${partType})`);
      const startTime = Date.now();
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Lire le fichier image
      const imageData = await this.imageToBase64(filePath);
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';

      // Préparer le prompt pour le type de partie
      const prompt = this.getPromptForPartType(partType);
      
      // Initialiser le modèle
      const model = this.genAI.getGenerativeModel({ model: MODEL_NAME });
      
      // Créer la requête
      const result = await model.generateContent([
        prompt,
        {
          inlineData: {
            mimeType,
            data: imageData
          }
        }
      ]);
      
      const response = await result.response;
      const responseText = response.text();
      
      // Calculer le temps d'exécution
      const executionTime = Date.now() - startTime;
      console.log(`Gemini analysis completed in ${executionTime}ms`);
      
      // Essayer de parser le JSON si possible
      try {
        // Essayer d'extraire le JSON de la réponse
        let jsonStr = responseText;
        // Si la réponse contient du texte avant et après le JSON, essayons de l'extraire
        const openBrace = responseText.indexOf('{');
        const closeBrace = responseText.lastIndexOf('}');
        
        if (openBrace !== -1 && closeBrace !== -1 && openBrace < closeBrace) {
          jsonStr = responseText.substring(openBrace, closeBrace + 1);
          const parsedResponse = JSON.parse(jsonStr);
          return {
            ...parsedResponse,
            executionTime,
            rawResponse: responseText
          };
        } else {
          // Si aucun JSON n'est trouvé, essayer de parser toute la réponse
          const parsedResponse = JSON.parse(responseText);
          return {
            ...parsedResponse,
            executionTime,
            rawResponse: responseText
          };
        }
      } catch (error) {
        // Si le parsing échoue, retourner la réponse textuelle
        console.warn('Failed to parse JSON response from Gemini:', error.message);
        return {
          analysisText: responseText,
          executionTime,
          error: 'Failed to parse structured data from response'
        };
      }
    } catch (error) {
      console.error('Error analyzing image with Gemini:', error);
      throw error;
    }
  }
}

export const geminiService = new GeminiService();