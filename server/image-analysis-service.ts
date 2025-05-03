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

// Interface pour l'analyse par zone de la grille
export interface GridZoneAnalysis {
  micro_scratches: number;
  deep_scratches: number;
  other_defects: string[];
}

// Interface pour l'analyse complète de la grille
export interface GridAnalysis {
  top_left: GridZoneAnalysis;
  top_center: GridZoneAnalysis;
  top_right: GridZoneAnalysis;
  middle_left: GridZoneAnalysis;
  middle_center: GridZoneAnalysis;
  middle_right: GridZoneAnalysis;
  bottom_left: GridZoneAnalysis;
  bottom_center: GridZoneAnalysis;
  bottom_right: GridZoneAnalysis;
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
  grid_analysis: GridAnalysis;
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
      
      // Créer une grille d'analyse vide
      const emptyGridZone: GridZoneAnalysis = {
        micro_scratches: 0,
        deep_scratches: 0,
        other_defects: []
      };
      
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
        grid_analysis: {
          top_left: {...emptyGridZone},
          top_center: {...emptyGridZone},
          top_right: {...emptyGridZone},
          middle_left: {...emptyGridZone},
          middle_center: {...emptyGridZone},
          middle_right: {...emptyGridZone},
          bottom_left: {...emptyGridZone},
          bottom_center: {...emptyGridZone},
          bottom_right: {...emptyGridZone}
        },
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
    return `Analyse minutieusement cette image d'un écran de smartphone en utilisant un système de grid précis.

Méthode d'analyse par grid:
1. Divise mentalement l'écran en grid de 3x3 (9 zones égales: haut-gauche, haut-centre, haut-droite, milieu-gauche, etc.)
2. Analyse systématiquement CHAQUE zone une par une
3. Identifie la position exacte des défauts en utilisant ce système de coordonnées
4. Compte avec précision le nombre de défauts dans CHAQUE zone puis donne le total

Critères d'analyse :
1. Nombre exact de micro-rayures (fines, peu profondes, parfois visibles sous certains angles)
2. Nombre exact de rayures profondes (sensibles au toucher, clairement visibles)
3. Présence de fissures ou de bris (indiquer leur longueur approximative en mm)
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
  "micro_scratch_count": nombre total de micro-rayures,
  "deep_scratch_count": nombre total de rayures profondes,
  "cracks_detected": true/false,
  "dirt_or_smudges": true/false,
  "screen_status": "on"/"off",
  "screen_protector_detected": true/false,
  "grade": "A+"/"A"/...,
  "explanation": "texte détaillé incluant le positionnement des défauts selon le grid",
  "grid_analysis": {
    "top_left": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "top_center": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "top_right": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "middle_left": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "middle_center": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "middle_right": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "bottom_left": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "bottom_center": {"micro_scratches": n, "deep_scratches": n, "other_defects": []},
    "bottom_right": {"micro_scratches": n, "deep_scratches": n, "other_defects": []}
  },
  "defects": ["liste", "des", "défauts", "détectés"],
  "microScratches": nombre total (identique à micro_scratch_count),
  "normalScratches": nombre total (identique à deep_scratch_count),
  "hasDirt": true/false (identique à dirt_or_smudges),
  "isCracked": true/false (identique à cracks_detected),
  "hasProtector": true/false (identique à screen_protector_detected),
  "isScreenOn": true/false (dérivé de screen_status),
  "score": nombre calculé selon le barème
}`;
  }
}

// Exporter l'instance du service
export const screenAnalysisService = new ScreenAnalysisService();