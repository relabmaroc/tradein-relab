import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Configuration avec le modèle Gemini approprié
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-flash';  // Modèle disponible pour l'API

// Prompt fonctionnel original utilisé à 3h30 (version restaurée)
const SCREEN_ANALYSIS_PROMPT = `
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
   * Nettoie les résultats précédents en supprimant les fichiers
   */
  cleanupPreviousResults(): void {
    console.log('\n\n==== NETTOYAGE DES RÉSULTATS PRÉCÉDENTS DANS GEMINI-SERVICE ====');
    try {
      const tempDir = path.join(process.cwd(), 'temp');
      if (fs.existsSync(tempDir)) {
        const tempFiles = fs.readdirSync(tempDir);
        console.log(`- Trouvé ${tempFiles.length} fichiers dans ${tempDir}`);
        
        let deletedCount = 0;
        for (const file of tempFiles) {
          if (file.includes('.json')) {
            const filePath = path.join(tempDir, file);
            try {
              fs.unlinkSync(filePath);
              deletedCount++;
              console.log(`- Supprimé: ${file}`);
            } catch (err) {
              console.warn(`- Erreur lors de la suppression de ${file}:`, err);
            }
          }
        }
        console.log(`- ${deletedCount} fichiers supprimés`);
        
        // Vérifier après la suppression
        const remainingFiles = fs.readdirSync(tempDir);
        console.log(`- ${remainingFiles.length} fichiers restants après nettoyage`);
      } else {
        console.log('- Répertoire temp n\'existe pas');
      }
    } catch (err) {
      console.warn('Erreur lors du nettoyage des résultats précédents:', err);
    }
    console.log('==== FIN DU NETTOYAGE ====\n\n');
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
      // Supprimer les anciens résultats d'analyse
      this.cleanupPreviousResults();
      
      if (!this.isAvailable()) {
        throw new Error('Gemini API service not available. Check your API key.');
      }
      
      console.log(`Analyzing image with JSON prompt: ${filePath.substring(0, 50)}...`);
      const startTime = Date.now();
      // Générer un timestamp unique pour ce run d'analyse
      const analysisId = `analysis_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      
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
          temperature: 0,  // Utiliser une température de 0 pour des réponses 100% déterministes
          maxOutputTokens: 4096,  // Permettre des réponses JSON plus longues
          seed: 42,  // Utiliser une seed fixe pour assurer la cohérence entre les exécutions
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
        
        // Écrire le JSON dans un fichier temporaire avec timestamp
        const tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        
        // Utiliser un nom de fichier avec timestamp pour éviter les conflits
        const timestamp = Date.now();
        const debugFilePath = path.join(tempDir, `gemini-result-${timestamp}.json`);
        fs.writeFileSync(debugFilePath, JSON.stringify(parsedResponse, null, 2));
        console.log(`Résultat JSON Gemini écrit dans: ${debugFilePath}`);
        
        // Ajouter le temps d'exécution, la réponse brute et un identifiant unique
        return {
          ...parsedResponse,
          executionTime,
          rawResponse: responseText,
          analysisTimestamp: timestamp, // Ajout du timestamp dans le résultat
          analysisId: `analysis_${timestamp}` // Identifiant unique pour cette analyse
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