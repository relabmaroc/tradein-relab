import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Configuration avec le dernier modèle Gemini
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL_NAME = 'gemini-1.5-flash-latest';  // Utiliser le dernier modèle disponible

// Prompt détaillé pour l'analyse d'écran
const SCREEN_ANALYSIS_PROMPT = `
Agissez en tant qu'expert méticuleuse en évaluation de l'état des écrans de smartphones, spécialisé dans l'identification et la quantification des défauts **uniquement sur la surface de l'écran**. Vous allez analyser une image montrant l'écran d'un smartphone.

Votre tâche est d'analyser le verre de l'écran pour détecter les **fissures, rayures (en distinguant entre rayures importantes et mineures, et en notant leurs emplacements), et saletés/traces significatives**, compter les défauts pertinents, puis attribuer une **Note d'État de l'Écran** spécifique basée *uniquement* sur les critères ci-dessous.

**Définitions et catégorisation des défauts:**
* **Fissure:** Une fracture *à travers* le verre (ligne, dentelée, toile d'araignée).
* **Rayure importante:** Une rayure **immédiatement visible** dans des conditions normales d'observation. Se distingue par sa **longueur, profondeur, largeur ou contraste**.
* **Rayure mineure:** Une rayure **non immédiatement évidente**. Nécessite une **inspection plus attentive, des angles d'éclairage spécifiques ou une inclinaison** pour être clairement vue. Inclut les rayures très fines, courtes ou légères.
* **Saleté/Trace:** Contaminants de surface (empreintes digitales, poussière, résidus). Notez leur présence mais **ne les incluez pas dans la notation A+/A/B/C/D**.

**Descripteurs de localisation:** Utilisez des termes simples comme: haut-gauche, haut-centre, haut-droite, milieu-gauche, centre, milieu-droite, bas-gauche, bas-centre, bas-droite, près du bord [spécifique].

**Analyse et comptage:**
1. **Fissures d'écran:** Déterminez si des fissures sont présentes (Vrai/Faux). Si Vrai, décrivez leur emplacement et leur motif.
2. **Rayures d'écran:**
   * Identifiez et comptez les **Rayures importantes** distinctes. Pour chacune, notez son emplacement et une brève description (par ex., longueur, forme).
   * Identifiez et comptez les **Rayures mineures** distinctes. Pour chacune, notez son emplacement.
3. **Saleté/Traces:** Notez toute observation significative.

**Règles de notation de l'état de l'écran (à appliquer dans cet ordre):**
1. **Note D:** Si \`screen_cracks_present\` est Vrai.
2. **Note C:** Si \`screen_cracks_present\` est Faux, ET \`prominent_scratch_count\` est 1 ou plus.
3. **Note B:** Si \`screen_cracks_present\` est Faux, ET \`prominent_scratch_count\` est 0, ET \`minor_scratch_count\` est 5 ou plus (considéré comme "nombreux").
4. **Note A:** Si \`screen_cracks_present\` est Faux, ET \`prominent_scratch_count\` est 0, ET \`minor_scratch_count\` est entre 2 et 4 (inclus).
5. **Note A+:** Si \`screen_cracks_present\` est Faux, ET \`prominent_scratch_count\` est 0, ET \`minor_scratch_count\` est 0 ou 1.

**Gestion de l'incertitude:**
* Si une marque est ambiguë (poussière vs. légère rayure), ne l'incluez *pas* dans le comptage des rayures. Mentionnez-la dans \`uncertain_marks_observed\`.

**Format de sortie:**
* Fournissez votre analyse strictement dans le format JSON suivant. La \`screen_condition_grade\` doit être déterminée en utilisant les règles ci-dessus basées sur vos observations de défauts. Remplissez tous les champs de localisation avec précision.

**Structure de sortie JSON:**

{
  "analysis_target": "Défauts de surface d'écran et Note (Fissures, Rayures Importantes/Mineures avec Localisations, Saleté)",
  "screen_condition_grade": "string", // Doit être l'une des valeurs: "A+", "A", "B", "C", "D"
  "screen_cracks_present": boolean,
  "screen_crack_description": "string", // Décrire si présent, ou "Aucune observée"
  "prominent_scratch_count": number,
  "minor_scratch_count": number,
  "total_distinct_scratch_count": number, // Somme des comptages de rayures importantes et mineures
  "prominent_scratch_details": [ // Liste d'objets, un par rayure importante
    {
      "location": "string", // ex., "centre", "haut-gauche"
      "description": "string" // ex., "ligne diagonale distincte d'~1.5cm", "marque courte profonde"
    }
    // Ajoutez plus d'objets si nécessaire, ou laissez vide [] si le comptage est 0
  ],
  "minor_scratch_locations": [ // Liste de chaînes, une par rayure mineure
    "string" // ex., "haut-droite", "milieu-gauche près du bord", "bas-centre"
    // Ajoutez plus de chaînes si nécessaire, ou laissez vide [] si le comptage est 0
  ],
  "dirt_smudges_observed": "string", // Décrivez les saletés/traces significatives, ou "Aucune significative observée"
  "uncertain_marks_observed": "string", // Décrivez les marques ambiguës, ou "Aucune observée"
  "assessment_notes": "string" // Notes sur la qualité de l'image/facteurs affectant l'évaluation
}

---

Maintenant, analysez l'image fournie en vous basant *uniquement* sur ces instructions, déterminez les comptages, emplacements et descriptions, appliquez les règles de notation, et produisez l'objet JSON résultant.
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
        
        // Parser le JSON
        const parsedResponse = JSON.parse(jsonStr);
        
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