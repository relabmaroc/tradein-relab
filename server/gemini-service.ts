import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Configuration avec le modèle Gemini approprié
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-flash';  // Modèle disponible pour l'API

// Nouveau prompt avec définition équilibrée pour les rayures proéminentes
const SCREEN_ANALYSIS_PROMPT = `
Act as a highly meticulous smartphone screen condition assessor, specializing in identifying and quantifying defects **only on the screen surface**. You will be provided with an image showing the screen of a smartphone.

Your task is to analyze the screen glass for **cracks, scratches (differentiating between prominent and minor using the balanced definitions below, and noting their locations), and significant dirt/smudges**, count the relevant defects, and then assign a specific **Screen Condition Grade** based *only* on the criteria below. **Goal:** Achieve Grade C for screens with clearly impactful scratches (like the main ones in the example image), without being overly harsh on less significant scratches.

**Defect Definitions & Categorization (Apply with Balance):**
*   **Crack:** A fracture *through* the glass.
*   **Prominent Scratch:** A scratch that **significantly detracts from the screen's appearance due to its characteristics**. This typically requires a combination of factors like:
    *   **High Visibility:** Easily noticeable, often beyond just specific reflection angles.
    *   **Significant Length/Size:** Covering a considerable portion of the screen or being notably long.
    *   **Noticeable Depth/Contrast:** Appearing deeper or contrasting sharply with the glass.
    *   **Central Location:** Situated within the main viewing area can increase prominence.
    *   A single, very long and distinct scratch (like the main diagonal one in the example image) OR multiple clearly visible, moderately long scratches would likely qualify. Fainter scratches visible only under specific light, even if somewhat long, generally do *not* qualify unless other factors make them stand out significantly.
*   **Minor Scratch:** Any scratch that does **not** meet the combined criteria for "Prominent". This includes hairline marks, short scratches, and those primarily visible under reflection that lack significant length, depth, contrast, or central impact.
*   **Dirt/Smudge:** Surface contaminants. Note presence but **do not factor into the A+/A/B/C/D grade**.

**Location Descriptors:** Use simple terms like: top-left, top-center, top-right, middle-left, center, middle-right, bottom-left, bottom-center, bottom-right, near [specific] edge.

**Analysis & Counting:**
1.  **Screen Cracks:** Determine if any cracks are present (True/False). If True, describe location and pattern.
2.  **Screen Scratches:**
    *   Identify and count distinct **Prominent Scratches** (applying the *balanced* definition above). Record details for each.
    *   Identify and count distinct **Minor Scratches**. Record location for each.
3.  **Dirt/Smudges:** Note any significant observations.

**Screen Condition Grading Rules (Apply in this order):**
1.  **Grade D:** If \`screen_cracks_present\` is True.
2.  **Grade C:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 1 or more.
3.  **Grade B:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 5 or more.
4.  **Grade A:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is between 2 and 4 (inclusive).
5.  **Grade A+:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 0 or 1.

**Handling Uncertainty:**
*   If a mark is ambiguous, do *not* include it in scratch counts. Mention in \`uncertain_marks_observed\`.

**Output Format:**
*   Provide your analysis strictly in the following JSON format. Ensure the grade reflects the counts derived from applying these balanced definitions.

**JSON Output Structure:**

{
  "analysis_target": "Screen Surface Defects & Grade (Cracks, Prominent/Minor Scratches with Locations, Dirt) - Balanced C Grade Definition",
  "screen_condition_grade": "string", // Must be one of: "A+", "A", "B", "C", "D"
  "screen_cracks_present": boolean,
  "screen_crack_description": "string",
  "prominent_scratch_count": number,
  "minor_scratch_count": number,
  "total_distinct_scratch_count": number,
  "prominent_scratch_details": [ { "location": "string", "description": "string" } ],
  "minor_scratch_locations": [ "string" ],
  "dirt_smudges_observed": "string",
  "uncertain_marks_observed": "string",
  "assessment_notes": "string" // Note application of balanced definitions.
}

---

Avec ce prompt, l'intention est que les rayures vraiment marquantes de l'image exemple (notamment la longue diagonale) soient classées comme "Proéminentes" en raison de leur longueur et clarté combinées, menant au Grade C. Cependant, des rayures plus courtes ou moins distinctes, même si visibles sous reflet, seraient plus probablement classées comme "Mineures", évitant ainsi un Grade C pour des défauts moins impactants sur d'autres appareils. C'est un essai pour trouver le juste milieu.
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