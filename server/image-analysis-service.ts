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
  score: number;
  grade: string;
  details: string;
  microScratches: number;
  normalScratches: number;
  hasDirt: boolean;
  isCracked: boolean;
  hasProtector: boolean;
  isScreenOn: boolean;
  defects: string[];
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
        score: 0,
        grade: "N/A",
        details: `Erreur lors de l'analyse: ${error.message}`,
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
    return `Analyse cette image d'écran de téléphone.
    
    Évalue son état esthétique en utilisant ces critères spécifiques:
    1. Rayures fines (micro-rayures) - souvent visibles sous certains angles seulement
    2. Rayures normales (visibles facilement)
    3. Présence de saleté, poussière ou traces de doigts
    4. Présence de fissures ou d'impacts
    5. Présence d'un film protecteur
    6. État d'allumage de l'écran (allumé ou éteint)
    
    Retourne ton analyse au format JSON structuré comme suit:
    {
      "partType": "screen",
      "score": (note de 0 à 100),
      "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
      "details": "description détaillée de l'état de l'écran",
      "microScratches": (nombre de micro-rayures, 0 si aucune),
      "normalScratches": (nombre de rayures normales, 0 si aucune),
      "hasDirt": (true/false),
      "isCracked": (true/false),
      "hasProtector": (true/false),
      "isScreenOn": (true/false),
      "defects": ["liste", "des", "défauts", "détectés"]
    }
    
    Utilise cette échelle de notation pour attribuer un grade:
    - A+ (95-100): Écran parfait, comme neuf, sans aucun défaut
    - A (88-94): Excellent état, peut-être une ou deux micro-rayures minimes
    - B+ (80-87): Très bon état, quelques micro-rayures visibles sous certains angles
    - B (75-79): Bon état, micro-rayures visibles et/ou une rayure normale mineure
    - C+ (70-74): État correct, plusieurs rayures visibles mais pas trop profondes
    - C (60-69): État moyen, rayures visibles et/ou traces d'usure notables
    - D (50-59): État médiocre, rayures importantes et/ou petits impacts
    - E (<50): Mauvais état, écran très rayé et/ou fissuré
    
    Pénalités à appliquer pour les défauts (soustraire du score maximum de 100):
    - Micro-rayures: -12 points par rayure
    - Rayures normales: -25 points par rayure
    - Fissures: -45 points par fissure
    - Saleté/traces: -8 points
    - Écran allumé: 0 points (mais note que cela rend l'analyse des rayures moins fiable)
    - Film protecteur présent: +3 points bonus (car il a protégé l'écran)
    
    Important: Un écran éteint permet une meilleure analyse des rayures.
    Si l'écran est allumé, indique-le clairement dans ton évaluation car cela peut masquer certains défauts.`;
  }
}

// Exporter l'instance du service
export const screenAnalysisService = new ScreenAnalysisService();