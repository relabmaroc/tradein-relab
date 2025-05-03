import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Configuration avec le modèle Gemini approprié
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-flash';  // Modèle disponible pour l'API

// Prompt mis à jour avec des définitions plus strictes pour les rayures proéminentes
const SCREEN_ANALYSIS_PROMPT = `
Act as a highly meticulous smartphone screen condition assessor, specializing in identifying and quantifying defects **only on the screen surface**. You will be provided with an image showing the screen of a smartphone.

Your task is to analyze the screen glass for **cracks, scratches (differentiating between prominent and minor using the specific definitions below, and noting their locations), and significant dirt/smudges**, count the relevant defects, and then assign a specific **Screen Condition Grade** based *only* on the criteria below. **Goal:** Apply a high threshold for "prominent" scratches, similar to specialized APIs; many scratches visible only under reflection should be classified as "minor".

**Defect Definitions & Categorization (Apply Strictly):**
*   **Crack:** A fracture *through* the glass (line, jagged, spiderweb).
*   **Prominent Scratch:** A scratch that is **exceptionally noticeable and severe**. It must typically possess characteristics like significant **depth or width**, potentially feeling rough to the touch (even hypothetically), or being clearly visible as a distinct line **even when the screen is on** (not just under reflection). A simple long scratch visible mainly due to reflection does **not** automatically qualify as prominent. Requires strong evidence of severity beyond just being visible.
*   **Minor Scratch:** Any scratch that does **not** meet the strict criteria for "Prominent". This includes **fine hairline scratches, shorter marks, OR longer/noticeable scratches that are primarily visible due to light reflection** on the surface and lack significant apparent depth or width. If a scratch is mainly visible when tilting the phone into the light, classify it as minor unless it's exceptionally deep/wide.
*   **Dirt/Smudge:** Surface contaminants. Note presence but **do not factor into the A+/A/B/C/D grade**.

**Location Descriptors:** Use simple terms like: top-left, top-center, top-right, middle-left, center, middle-right, bottom-left, bottom-center, bottom-right, near [specific] edge.

**Analysis & Counting:**
1.  **Screen Cracks:** Determine if any cracks are present (True/False). If True, describe location and pattern.
2.  **Screen Scratches:**
    *   Identify and count distinct **Prominent Scratches** (applying the *strict* definition above). For each, record location and description.
    *   Identify and count distinct **Minor Scratches** (applying the *inclusive* definition above). For each, record its location.
3.  **Dirt/Smudges:** Note any significant observations.

**Screen Condition Grading Rules (Apply in this order):**
1.  **Grade D:** If \`screen_cracks_present\` is True.
2.  **Grade C:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 1 or more.
3.  **Grade B:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 5 or more.
4.  **Grade A:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is between 2 and 4 (inclusive).
5.  **Grade A+:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 0 or 1.

**Handling Uncertainty:**
*   If a mark is ambiguous (dust vs. faint scratch), do *not* include it in scratch counts. Mention in \`uncertain_marks_observed\`.

**Output Format:**
*   Provide your analysis strictly in the following JSON format. The \`screen_condition_grade\` must be determined using the rules above based on your defect findings following the *adjusted definitions*.

**JSON Output Structure:**

{
  "analysis_target": "Screen Surface Defects & Grade (Cracks, Prominent/Minor Scratches with Locations, Dirt) - Adjusted Thresholds",
  "screen_condition_grade": "string", // Must be one of: "A+", "A", "B", "C", "D"
  "screen_cracks_present": boolean,
  "screen_crack_description": "string",
  "prominent_scratch_count": number,
  "minor_scratch_count": number,
  "total_distinct_scratch_count": number,
  "prominent_scratch_details": [
    {
      "location": "string",
      "description": "string"
    }
  ],
  "minor_scratch_locations": [
    "string"
  ],
  "dirt_smudges_observed": "string",
  "uncertain_marks_observed": "string",
  "assessment_notes": "string" // Note application of adjusted thresholds if relevant
}

---

Now, analyze the provided image again using *this specific prompt* with the adjusted definitions.
`;

/**
 * Service pour l'analyse d'images utilisant l'API Gemini de Google
 */
class GeminiService {
  private genAI: GoogleGenerativeAI | null;
  
  constructor() {
    if (!apiKey) {
      console.warn('GEMINI_API_KEY or GOOGLE_API_KEY is not set. Gemini service will not work!');
      this.genAI = null;
    } else {
      this.genAI = new GoogleGenerativeAI(apiKey);
      console.log(`Gemini API initialized with model: ${MODEL_NAME}`);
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
   * Méthode principale d'analyse d'image
   * Pour maintenir la compatibilité avec le code existant
   */
  async analyzeImage(filePath: string, partType: string = 'screen'): Promise<any> {
    // Réutiliser analyzeImageWithJSON avec le prompt par défaut
    return this.analyzeImageWithJSON(filePath);
  }

  /**
   * Analyse une image avec un prompt spécifique
   * Version simplifiée pour la compatibilité
   */
  async analyzeImageWithSpecificPrompt(filePath: string, customPrompt: string): Promise<string> {
    const result = await this.analyzeImageWithJSON(filePath, customPrompt);
    return result.rawResponse || JSON.stringify(result);
  }

  /**
   * Analyse une image avec un prompt JSON et retourne un objet JSON structuré
   */
  async analyzeImageWithJSON(filePath: string, customPrompt: string = SCREEN_ANALYSIS_PROMPT): Promise<any> {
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
      
      // Configuration du modèle avec safety settings pour éviter les refus
      const model = this.genAI!.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0.1,  // Utiliser une température basse pour des réponses cohérentes
          maxOutputTokens: 4096,  // Permettre des réponses JSON plus longues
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
      
      // Afficher la réponse brute pour débogage
      console.log("\n\n=== RÉPONSE BRUTE DE GEMINI ===");
      console.log(responseText);
      console.log("=== FIN RÉPONSE BRUTE DE GEMINI ===\n\n");
      
      // Essayer de parser le JSON
      try {
        // Essayer d'extraire le JSON de la réponse
        let jsonStr = responseText;
        
        // Si la réponse contient du texte avant et après le JSON, essayons de l'extraire
        const openBrace = responseText.indexOf('{');
        const closeBrace = responseText.lastIndexOf('}');
        
        if (openBrace !== -1 && closeBrace !== -1 && openBrace < closeBrace) {
          jsonStr = responseText.substring(openBrace, closeBrace + 1);
          
          // Afficher le JSON extrait pour débogage
          console.log("=== JSON EXTRAIT ===");
          console.log(jsonStr);
          console.log("=== FIN JSON EXTRAIT ===");
        }
        
        // Parser le JSON
        const parsedResponse = JSON.parse(jsonStr);
        
        // Écrire le JSON dans un fichier temporaire
        const tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        
        const debugFilePath = path.join(tempDir, 'gemini-json-result.json');
        fs.writeFileSync(debugFilePath, JSON.stringify(parsedResponse, null, 2));
        console.log(`Résultat JSON Gemini écrit dans: ${debugFilePath}`);
        
        // Ajouter le temps d'exécution et la réponse brute
        return {
          ...parsedResponse,
          executionTime,
          rawResponse: responseText
        };
      } catch (jsonError) {
        console.error('Failed to parse JSON from Gemini response:', jsonError);
        
        // Si le parsing échoue, retourner un objet avec la réponse textuelle
        return {
          analysisText: responseText,
          executionTime,
          error: 'Failed to parse structured data from response'
        };
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Error analyzing image with Gemini:', errorMessage);
      throw error;
    }
  }
}

// Exporter une instance unique du service
export const geminiService = new GeminiService();