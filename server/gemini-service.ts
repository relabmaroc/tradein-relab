import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Le prompt d'analyse d'écran avec barème précis
const DETAILED_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone.

## ÉCHELLE DE NOTATION DE L'ÉCRAN :

* **A+ :** État parfait. Aucune micro-rayure, rayure ou défaut visible.
* **A :** Présence uniquement de quelques micro-rayures très légères, invisibles à plus de 20 cm de distance et à l'œil nu. Maximum 2 micro-rayures.
* **B+ :** Quelques micro-rayures visibles sous certains angles ou éclairages, mais invisibles à plus de 25 cm. Maximum 4 micro-rayures.
* **B :** Plusieurs micro-rayures visibles ou 1-2 rayures légères. Invisibles à plus de 30 cm. Maximum 6 micro-rayures.
* **C+ :** Plusieurs rayures visibles de taille moyenne, mais aucune rayure profonde. Visibles à plus de 30 cm.
* **C :** Rayures moyennes à profondes visibles, potentiellement ressenties au toucher, mais sans impact sur la fonctionnalité.
* **D :** Écran avec des rayures profondes et nombreuses, impactant potentiellement la visibilité ou l'expérience utilisateur.
* **F :** Écran fissuré, cassé ou avec des dommages structurels.

## TÂCHES D'ANALYSE :

1. **Grade de l'écran :** Attribuez une note unique selon le barème ci-dessus.
2. **Justification du grade :** Expliquez brièvement pourquoi vous avez attribué cette note.
3. **Évaluation détaillée des dommages :**
   * **Fissures/Éclats :** Indiquez si des fissures ou éclats sont visibles sur l'écran. Si aucun, indiquez "Aucun observé".
   * **Rayures d'écran :**
     * Comptez le nombre de rayures distinctes sur l'écran.
     * Déterminez si les rayures sont visibles à plus de 20 cm de distance.
     * Décrivez l'emplacement (ex: haut gauche, bas droit, milieu) et les caractéristiques (ex: longue, courte, légère, marquée, diagonale) des rayures les plus prominentes.
   * **Dommages au cadre/bord :** Décrivez tout dommage visible sur le cadre ou les bords.
   * **Autres dommages visibles :** Notez tout autre dommage cosmétique clairement visible.
4. **Limites :** Indiquez brièvement que l'évaluation est basée uniquement sur l'image fournie, ne couvre que l'état cosmétique visible, et ne peut pas évaluer la fonctionnalité ou les dommages cachés.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B+|B|C+|C|D|F",
  "grade_justification": "Brève explication",
  "screen_cracks_present": boolean,
  "screen_cracks_description": "Description ou 'Aucun observé'",
  "screen_scratch_count": number,
  "scratches_visible_from_20cm": boolean,
  "prominent_scratches": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "frame_damage": "Description ou 'Aucun dommage significatif observé'",
  "other_damage": "Description ou 'Aucun autre dommage significatif observé'",
  "assessment_notes": "Notes supplémentaires incluant les limites"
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