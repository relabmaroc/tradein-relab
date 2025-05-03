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

Your task is to analyze the screen glass for **cracks, scratches (differentiating between prominent and minor, and noting their locations), and significant dirt/smudges**, count the relevant defects, and then assign a specific **Screen Condition Grade** based *only* on the criteria below.

**Defect Definitions & Categorization:**
*   **Crack:** A fracture *through* the glass (line, jagged, spiderweb).
*   **Prominent Scratch:** A scratch that is **immediately noticeable** under normal viewing conditions. Stands out due to **length, depth, width, or contrast**.
*   **Minor Scratch:** A scratch that is **not immediately obvious**. Requires **closer inspection, specific lighting angles, or tilting** to be clearly seen. Includes hairline, fine, short, or faint scratches.
*   **Dirt/Smudge:** Surface contaminants (fingerprints, dust, residue). Note presence but **do not factor into the A+/A/B/C/D grade**.

**Location Descriptors:** Use simple terms like: top-left, top-center, top-right, middle-left, center, middle-right, bottom-left, bottom-center, bottom-right, near [specific] edge.

**Analysis & Counting:**
1.  **Screen Cracks:** Determine if any cracks are present (True/False). If True, describe location and pattern.
2.  **Screen Scratches:**
    *   Identify and count distinct **Prominent Scratches**. For each, record its location and a brief description (e.g., length, shape).
    *   Identify and count distinct **Minor Scratches**. For each, record its location.
3.  **Dirt/Smudges:** Note any significant observations.

**Screen Condition Grading Rules (Apply in this order):**
1.  **Grade D:** If \`screen_cracks_present\` is True.
2.  **Grade C:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 1 or more.
3.  **Grade B:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 5 or more (considered "numerous").
4.  **Grade A:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is between 2 and 4 (inclusive).
5.  **Grade A+:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 0 or 1.

**Handling Uncertainty:**
*   If a mark is ambiguous (dust vs. faint scratch), do *not* include it in scratch counts. Mention in \`uncertain_marks_observed\`.

**Output Format:**
*   Provide your analysis strictly in the following JSON format. The \`screen_condition_grade\` must be determined using the rules above based on your defect findings. Populate all location fields accurately.

**JSON Output Structure:**

{
  "analysis_target": "Screen Surface Defects & Grade (Cracks, Prominent/Minor Scratches with Locations, Dirt)",
  "screen_condition_grade": "string", // Must be one of: "A+", "A", "B", "C", "D"
  "screen_cracks_present": boolean,
  "screen_crack_description": "string", // Describe if present, or "None observed"
  "prominent_scratch_count": number,
  "minor_scratch_count": number,
  "total_distinct_scratch_count": number, // Sum of prominent and minor counts
  "prominent_scratch_details": [ // List of objects, one per prominent scratch
    {
      "location": "string", // e.g., "center", "top-left"
      "description": "string" // e.g., "~1.5cm distinct diagonal line", "deep short mark"
    }
    // Add more objects as needed, or leave empty [] if count is 0
  ],
  "minor_scratch_locations": [ // List of strings, one per minor scratch
    "string" // e.g., "top-right", "middle-left near edge", "bottom-center"
    // Add more strings as needed, or leave empty [] if count is 0
  ],
  "dirt_smudges_observed": "string", // Describe significant dirt/smudges, or "None significant observed"
  "uncertain_marks_observed": "string", // Describe ambiguous marks, or "None observed"
  "assessment_notes": "string" // Notes on image quality/factors affecting assessment
}

---

Now, analyze the provided image based *only* on these instructions, determine the counts, locations, and descriptions, apply the grading rules, and output the resulting JSON object.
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
  
  /**
   * Analyse une image avec un prompt qui retourne une réponse JSON structurée
   * Spécialement conçu pour l'analyse détaillée de l'écran avec le nouveau prompt
   */
  async analyzeImageWithJSON(filePath: string, customPrompt: string): Promise<any> {
    try {
      if (!this.isAvailable()) {
        throw new Error('Gemini API service not available. Check your API key.');
      }
      
      console.log(`Analyzing image with JSON prompt: ${filePath.substring(0, 50)}...`);
      const startTime = Date.now();
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Lire le fichier image
      const imageData = await this.imageToBase64(filePath);
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
      
      // On sait que this.genAI est non-null ici grâce à la vérification isAvailable() précédente
      const model = this.genAI!.getGenerativeModel({ 
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0.1,  // Utiliser une température basse pour des réponses plus cohérentes
          maxOutputTokens: 2048,  // Permettre des réponses JSON plus longues
        }
      });
      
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
      console.log(`JSON analysis completed in ${executionTime}ms`);
      
      // Essayer de parser le JSON
      try {
        // Essayer d'extraire le JSON de la réponse
        let jsonStr = responseText;
        
        // Si la réponse contient du texte avant et après le JSON, essayons de l'extraire
        const openBrace = responseText.indexOf('{');
        const closeBrace = responseText.lastIndexOf('}');
        
        if (openBrace !== -1 && closeBrace !== -1 && openBrace < closeBrace) {
          jsonStr = responseText.substring(openBrace, closeBrace + 1);
        }
        
        // Parse le JSON et ajoute le temps d'exécution
        const parsedResult = JSON.parse(jsonStr);
        
        // Retourner le résultat avec des métadonnées supplémentaires
        return {
          ...parsedResult,
          executionTime,
          _raw: responseText // Conserver la réponse brute pour le débogage
        };
      } catch (jsonError) {
        console.error("Failed to parse JSON response:", jsonError);
        // Si le JSON n'est pas valide, retourner quand même la réponse textuelle 
        // pour permettre le diagnostic du problème
        return {
          error: "Invalid JSON response",
          rawResponse: responseText,
          executionTime
        };
      }
    } catch (error: unknown) {
      console.error('Error analyzing image with JSON prompt:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to analyze image with JSON prompt: ${errorMessage}`);
    }
  }
}

// Exporter une instance unique du service
export const geminiService = new GeminiService();

// Pour pouvoir l'importer dans routes.ts
export function getGeminiService(): GeminiService {
  return geminiService;
}