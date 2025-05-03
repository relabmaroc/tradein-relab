import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Configuration
const apiKey = process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-flash'; // Modèle recommandé dans le message d'erreur, remplace gemini-pro-vision qui est déprécié
 
// Prompt exactement comme fourni par l'utilisateur pour l'analyse d'images
const ANALYSIS_PROMPT = `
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

IMPORTANT: Your answer must be a JSON object that follows this format:
{
  "overall_grade": "string",
  "grade_justification": "string",
  "screen_cracks": "string",
  "scratch_count": number,
  "scratch_locations": "string",
  "frame_damage": "string",
  "other_damage": "string",
  "limitations": "string",
  "score": number
}

The score field should be a number from 0 to 100, where Excellent = 90-100, Good = 75-89, Fair = 50-74, Poor = 25-49, Damaged/Broken = 0-24.
`;

// Prompt pour le scoring d'écran
const SCREEN_SCORING_PROMPT = `
Act as a highly meticulous smartphone screen condition assessor, specializing in identifying and quantifying defects **only on the screen surface**. You will be provided with an image showing the screen of a smartphone.

Your task is to analyze the screen glass for **cracks, scratches, and significant dirt/smudges**, and provide a detailed report based on the following strict criteria:

**Defect Definitions:**
*   **Crack:** A fracture in the glass, typically appearing as a distinct line (straight, jagged, or spiderwebbing) that goes *through* the glass layer. Cracks are usually obvious and more severe than scratches.
*   **Scratch:** A visible line or mark *on* the glass surface that disrupts the smooth finish but does not fracture the entire glass layer. Scratches catch the light differently and are not easily wiped off. Distinguish from smudges, fingerprints, or dust. Ignore marks clearly on a screen protector unless specified otherwise.
*   **Dirt/Smudge:** Surface contaminants like fingerprints, grease, dust clusters, or residue that *can* typically be wiped off and do not represent permanent damage to the glass itself.

**Analysis & Counting:**
1.  **Screen Cracks:**
    *   Identify if any cracks are present.
    *   If cracks are found, describe their location, pattern (e.g., single line, spiderweb), and severity (e.g., hairline, major).
2.  **Screen Scratches (Categorized):**
    *   **Major Scratches:** Clearly visible without needing excessive zoom/angling. Often longer, deeper, or more prominent. Count each distinct major scratch and provide a brief description (location, approximate length/shape).
    *   **Minor Scratches:** Fainter, shorter, or only clearly visible under direct light/specific angles/zoom. Must be definite marks on the glass. Count each distinct minor scratch identifiable with reasonable certainty.
3.  **Dirt/Smudges:**
    *   Note the presence and general location of any significant visible dirt, smudges, or fingerprints that obscure the view or could be mistaken for damage. Describe briefly (e.g., "Fingerprints visible across the lower half", "Dust particles clustered near top edge").

**Handling Uncertainty:**
*   If a mark is ambiguous (could be dust, a deep smudge, or a very faint scratch), do *not* include it in the scratch counts. Mention it briefly in the \`uncertain_marks_observed\` field if significant.

**Grade Assignment:**
After completing your analysis, you must assign a single grade based on the following criteria:
*   **A+:** Perfect condition. No scratches, cracks, or defects visible.
*   **A:** Only a few very fine minor scratches present. No major scratches. No cracks.
*   **B:** Presence of minor scratches AND a small number (1-4) of distinct major scratches, but not deep. No cracks.
*   **C:** Many visible scratches, potentially some deeper ones. Clear wear. No cracks.
*   **D:** At least one crack or chip visible on the screen glass (highest priority rule).

**Output Format:**
Provide your analysis in JSON format.

**JSON Output Structure:**

{
  "analysis_target": "Screen Surface Defects (Cracks, Scratches, Dirt)",
  "screen_cracks_present": boolean, 
  "screen_crack_description": "string",
  "major_scratch_count": number,
  "minor_scratch_count": number, 
  "total_distinct_scratch_count": number,
  "major_scratch_descriptions": [
    "string: Location (e.g., top-left, center), Description (e.g., ~1cm diagonal, short deep mark)"
  ],
  "dirt_smudges_observed": "string",
  "uncertain_marks_observed": "string",
  "assessment_notes": "string",
  "grade": "string A+ through D",
  "score": number
}

---

The score field should be a number from 0 to 100, where A+ = 95-100, A = 85-94, B = 75-84, C = 60-74, D = 0-59.

Now, analyze the provided image based *only* on these instructions and output the JSON object.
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
  private genAI: GoogleGenerativeAI | null;
  
  constructor() {
    if (!apiKey) {
      console.warn('GOOGLE_API_KEY is not set. Gemini service will not work!');
      this.genAI = null;
    } else {
      this.genAI = new GoogleGenerativeAI(apiKey);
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
      throw new Error(`Failed to convert image to base64: ${errorMessage}`);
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
      if (!this.isAvailable()) {
        throw new Error('Gemini API service not available. Check your API key.');
      }
      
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
      
      // On sait que this.genAI est non-null ici grâce à la vérification isAvailable() précédente
      const model = this.genAI!.getGenerativeModel({ model: MODEL_NAME });
      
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
      } catch (error: unknown) {
        // Si le parsing échoue, retourner la réponse textuelle
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.warn('Failed to parse JSON response from Gemini:', errorMessage);
        return {
          analysisText: responseText,
          executionTime,
          error: 'Failed to parse structured data from response'
        };
      }
    } catch (error: unknown) {
      console.error('Error analyzing image with Gemini:', error);
      throw error;
    }
  }

  /**
   * Analyse une image avec un prompt spécifique
   * Utilisé pour les analyses personnalisées comme le scoring d'écran
   */
  async analyzeImageWithSpecificPrompt(filePath: string, customPrompt: string): Promise<string> {
    try {
      if (!this.isAvailable()) {
        throw new Error('Gemini API service not available. Check your API key.');
      }
      
      console.log(`Analyzing image with custom prompt: ${filePath.substring(0, 50)}...`);
      const startTime = Date.now();
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Lire le fichier image
      const imageData = await this.imageToBase64(filePath);
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
      
      // On sait que this.genAI est non-null ici grâce à la vérification isAvailable() précédente
      const model = this.genAI!.getGenerativeModel({ model: MODEL_NAME });
      
      // Créer la requête avec le prompt personnalisé
      const result = await model.generateContent([
        customPrompt,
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
      console.log(`Custom prompt analysis completed in ${executionTime}ms`);
      
      return responseText;
    } catch (error: unknown) {
      console.error('Error analyzing image with custom prompt:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to analyze image with custom prompt: ${errorMessage}`);
    }
  }
}

// Exporter une instance unique du service
export const geminiService = new GeminiService();

// Pour pouvoir l'importer dans routes.ts
export function getGeminiService(): GeminiService {
  return geminiService;
}