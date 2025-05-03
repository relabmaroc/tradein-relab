import OpenAI from "openai";
import fs from "fs";
import path from "path";

// Vérifier si la clé API est disponible
const hasApiKey = !!process.env.OPENAI_API_KEY;

// Initialiser OpenAI uniquement si la clé API est disponible
let openai: OpenAI | null = null;
try {
  if (hasApiKey) {
    // Utilisation du modèle GPT-4o, qui a des capacités de vision intégrées
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  } else {
    console.warn("OpenAI API key is not provided. Image analysis will be disabled.");
  }
} catch (error) {
  console.error("Error initializing OpenAI client:", error);
  openai = null;
}

// Interface pour les résultats d'analyse d'écran
export interface ScreenAnalysisResult {
  partType: string;
  micro_scratch_count: number;
  deep_scratch_count: number;
  cracks_detected: boolean;
  dirt_or_smudges: boolean;
  screen_status: string;
  screen_protector_detected: boolean;
  grade: string;
  explanation: string;
  defects: string[];
  // Champs compatibles avec l'ancienne interface
  microScratches: number;
  normalScratches: number;
  hasDirt: boolean;
  isCracked: boolean;
  hasProtector: boolean;
  isScreenOn: boolean;
  score: number;
  executionTime?: number;
}

/**
 * Classe pour l'analyse d'images d'écrans de téléphone
 */
export class ScreenAnalysisService {
  /**
   * Analyse une image d'écran de téléphone
   * @param imagePath Chemin vers l'image à analyser
   * @returns Résultat de l'analyse d'écran
   */
  async analyzeScreenImage(imagePath: string): Promise<ScreenAnalysisResult> {
    console.log(`Analyse d'écran requise: ${imagePath}`);
    const startTime = Date.now();
    
    try {
      // Vérifier si l'API OpenAI est disponible
      if (!hasApiKey || !openai) {
        console.warn("OpenAI API unavailable, screen analysis cannot be performed");
        throw new Error("Service d'analyse d'écran IA non disponible");
      }
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(imagePath)) {
        console.error(`Fichier non trouvé: ${imagePath}`);
        throw new Error(`Fichier image non trouvé: ${imagePath}`);
      }
      
      // Lire l'image et la convertir en base64
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      
      // Créer le prompt spécifique pour l'analyse d'écran
      const prompt = this.createScreenAnalysisPrompt();
      
      // Faire la requête à l'API OpenAI
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Tu es un expert en évaluation esthétique d'écrans de téléphones mobiles. 
            Ton objectif est d'analyser avec précision l'état de l'écran.
            Sois particulièrement attentif aux rayures (micro et normales), fissures, impacts et autres défauts visibles.
            Tu dois fournir une évaluation exacte et objective en te basant uniquement sur ce que tu peux voir.`
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: prompt
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`
                }
              }
            ],
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,     // Température basse pour des résultats plus stables
        max_tokens: 1500,     // Suffisant pour un rapport détaillé
        seed: 42              // Valeur fixe pour une meilleure cohérence entre les appels
      });
      
      // Extraire et parser la réponse
      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("Réponse OpenAI vide");
      }
      
      // Calculer le temps d'exécution
      const executionTime = (Date.now() - startTime) / 1000;
      
      try {
        // Parser le JSON et ajouter le temps d'exécution
        const result = JSON.parse(content) as ScreenAnalysisResult;
        result.executionTime = executionTime;
        result.partType = "screen"; // S'assurer que le type est correct
        
        console.log(`Analyse d'écran terminée en ${executionTime.toFixed(2)}s: Score ${result.score}, Grade ${result.grade}`);
        return result;
      } catch (parseError) {
        console.error("Erreur lors du parsing de la réponse JSON:", parseError);
        console.error("Contenu de la réponse:", content);
        throw new Error("Format de réponse OpenAI invalide");
      }
      
    } catch (error) {
      console.error(`Erreur lors de l'analyse d'écran:`, error);
      
      // En cas d'erreur, retourner un résultat par défaut
      return {
        partType: "screen",
        // Nouveaux champs
        micro_scratch_count: 0,
        deep_scratch_count: 0,
        cracks_detected: false,
        dirt_or_smudges: false,
        screen_status: "unknown",
        screen_protector_detected: false,
        grade: "N/A",
        explanation: `Erreur lors de l'analyse: ${error.message}`,
        // Champs compatibles avec l'ancienne interface
        score: 0,
        microScratches: 0,
        normalScratches: 0,
        hasDirt: false,
        isCracked: false,
        hasProtector: false,
        isScreenOn: false,
        defects: [`Erreur: ${error.message}`],
        executionTime: (Date.now() - startTime) / 1000
      };
    }
  }
  
  /**
   * Crée un prompt spécifique pour l'analyse d'écran
   * @returns Prompt pour l'API OpenAI
   */
  private createScreenAnalysisPrompt(): string {
    return `Analyse minutieusement cette image d'un écran de smartphone.
Tu dois inspecter chaque partie visible de l'écran et produire une évaluation technique complète.

Critères d'analyse :
1. Nombre exact de micro-rayures (fines, peu profondes)
2. Nombre exact de rayures profondes (sensibles au toucher)
3. Présence de fissures ou de bris
4. Présence de saleté (poussière, traces de doigts, taches)
5. Est-ce que l'écran est éteint ou allumé ?
6. Y a-t-il un film protecteur visible ?

Notation selon les critères :
- A+ : Aucun défaut visible
- A : Jusqu'à 3 micro-rayures seulement
- B : Jusqu'à 3 rayures profondes
- C : Plus de 3 rayures profondes
- D : Fissure(s) ou écran cassé

Format de sortie : JSON
{
  "partType": "screen",
  "micro_scratch_count": nombre,
  "deep_scratch_count": nombre,
  "cracks_detected": true/false,
  "dirt_or_smudges": true/false,
  "screen_status": "on"/"off",
  "screen_protector_detected": true/false,
  "grade": "A+"/"A"/...,
  "explanation": "texte",
  "defects": ["liste", "des", "défauts", "détectés"],
  "microScratches": nombre,
  "normalScratches": nombre,
  "hasDirt": true/false,
  "isCracked": true/false,
  "hasProtector": true/false,
  "isScreenOn": true/false,
  "score": nombre
}`;
  }
}

// Exporter l'instance du service
export const screenAnalysisService = new ScreenAnalysisService();