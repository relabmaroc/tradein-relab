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
  defect_details?: string[]; // Description détaillée des défauts dans cette zone
}

// Interface pour l'analyse complète de la grille
export type GridZoneKey = 
  'top_left' | 'top_center' | 'top_right' | 
  'middle_left' | 'middle_center' | 'middle_right' | 
  'bottom_left' | 'bottom_center' | 'bottom_right';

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
  [key: string]: GridZoneAnalysis; // Pour permettre l'accès par indice de chaîne
}

// Interface pour représenter les défauts individuels avec leur position précise
export interface DefectDetail {
  type: string; // micro_scratch, deep_scratch, crack, dirt, etc.
  location: string; // top_left, middle_center, etc.
  position: string; // description précise de l'emplacement dans la zone
  length_mm?: number; // longueur approximative en mm (si applicable)
  orientation?: string; // horizontal, vertical, diagonal
  description: string; // description détaillée du défaut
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
  detailed_analysis?: string; // Description détaillée textuelle
  grid_analysis: GridAnalysis;
  defects_map?: DefectDetail[]; // Carte détaillée des défauts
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
  // Champs pour la gestion des erreurs
  analysisMessage?: string;
  analysisError?: boolean;
}

/**
 * Classe pour l'analyse d'images d'écrans de téléphone
 */
export class ScreenAnalysisService {
  /**
   * Valide si la réponse d'OpenAI est complète et correcte
   * @param result Résultat d'analyse à valider
   * @returns true si la réponse est valide, false sinon
   */
  private validateOpenAIResponse(result: ScreenAnalysisResult): boolean {
    // Vérifier les champs essentiels
    if (
      result.partType !== "screen" ||
      result.micro_scratch_count === undefined ||
      result.deep_scratch_count === undefined ||
      result.cracks_detected === undefined ||
      result.dirt_or_smudges === undefined ||
      result.screen_status === undefined ||
      result.screen_protector_detected === undefined ||
      result.grade === undefined ||
      result.explanation === undefined ||
      !result.grid_analysis ||
      !result.defects ||
      !Array.isArray(result.defects) ||
      typeof result.score !== 'number'
    ) {
      console.error("Champs essentiels manquants dans la réponse OpenAI");
      return false;
    }

    // Vérifier que l'analyse de grille est complète
    const gridZones = [
      'top_left', 'top_center', 'top_right',
      'middle_left', 'middle_center', 'middle_right',
      'bottom_left', 'bottom_center', 'bottom_right'
    ];

    for (const zone of gridZones) {
      if (!result.grid_analysis[zone] || 
          result.grid_analysis[zone].micro_scratches === undefined ||
          result.grid_analysis[zone].deep_scratches === undefined ||
          !Array.isArray(result.grid_analysis[zone].other_defects)) {
        console.error(`Zone de grille '${zone}' manquante ou incomplète`);
        return false;
      }
    }

    // Vérifier la cohérence des données
    const totalMicroScratches = Object.values(result.grid_analysis)
      .reduce((sum, zone) => sum + (zone.micro_scratches || 0), 0);
    const totalDeepScratches = Object.values(result.grid_analysis)
      .reduce((sum, zone) => sum + (zone.deep_scratches || 0), 0);

    // Vérifier si le nombre de rayures dans l'analyse de grille correspond au total
    if (totalMicroScratches !== result.micro_scratch_count) {
      console.error(`Incohérence dans le nombre de micro-rayures: total=${result.micro_scratch_count}, dans grille=${totalMicroScratches}`);
      return false;
    }

    if (totalDeepScratches !== result.deep_scratch_count) {
      console.error(`Incohérence dans le nombre de rayures profondes: total=${result.deep_scratch_count}, dans grille=${totalDeepScratches}`);
      return false;
    }

    // Si nous avons une carte des défauts, vérifier qu'elle est cohérente
    if (result.defects_map) {
      if (!Array.isArray(result.defects_map)) {
        console.error("defects_map n'est pas un tableau");
        return false;
      }

      // Vérifier que chaque défaut dans la carte a les propriétés requises
      for (const defect of result.defects_map) {
        if (!defect.type || !defect.location || !defect.position || !defect.description) {
          console.error("Défaut incomplet dans defects_map:", defect);
          return false;
        }
      }
    }

    return true;
  }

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
        
        // Vérification complète de la validité des données retournées par OpenAI
        if (!this.validateOpenAIResponse(result)) {
          console.error("Analyse OpenAI incomplète ou incorrecte");
          console.error("Contenu partiel de la réponse:", JSON.stringify(result, null, 2));
          throw new Error("Erreur d'analyse OpenAI: données incomplètes ou incorrectes");
        }
        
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
        detailed_analysis: "Analyse détaillée non disponible en raison d'une erreur de traitement",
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
        defects_map: [],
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
    return `Analyse minutieusement cette image d'un écran de smartphone en utilisant un système de grid précis pour localiser exactement chaque défaut.

Méthode d'analyse par grid:
1. Divise mentalement l'écran en grid de 3x3 (9 zones égales: haut-gauche, haut-centre, haut-droite, milieu-gauche, etc.)
2. Analyse systématiquement CHAQUE zone une par une
3. Pour CHAQUE défaut trouvé, décris précisément :
   - Dans quelle zone il se trouve (ex: "top_left", "middle_center", etc.)
   - Sa position exacte dans cette zone (ex: "coin supérieur droit", "centre", "bord inférieur")
   - Sa longueur approximative en mm
   - Son orientation (horizontale, verticale, diagonale)
   - Sa profondeur visible (micro-rayure superficielle ou rayure profonde)
4. Compte avec précision le nombre de défauts par type dans CHAQUE zone

Critères d'analyse :
1. Micro-rayures: fines, peu profondes, parfois visibles uniquement sous certains angles ou éclairages
2. Rayures profondes: sensibles au toucher, clairement visibles sous tous les angles
3. Fissures: bris du verre avec ou sans fragmentation (indiquer longueur et ramifications)
4. Saleté: poussière, traces de doigts, taches (préciser la zone affectée)
5. État d'allumage: écran allumé ou éteint (crucial pour l'analyse des rayures)
6. Film protecteur: présence ou absence (impact sur l'évaluation)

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
  "explanation": "Description générale de l'état de l'écran",
  "detailed_analysis": "Description détaillée avec l'emplacement précis de CHAQUE défaut",
  "grid_analysis": {
    "top_left": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": ["micro-rayure horizontale de 3mm près du bord supérieur", "etc."]
    },
    "top_center": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": ["rayure profonde verticale de 5mm au centre", "etc."]
    },
    "top_right": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    },
    "middle_left": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    },
    "middle_center": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    },
    "middle_right": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    },
    "bottom_left": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    },
    "bottom_center": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    },
    "bottom_right": {
      "micro_scratches": n,
      "deep_scratches": n,
      "other_defects": [],
      "defect_details": []
    }
  },
  "defects_map": [
    {
      "type": "micro_scratch" ou "deep_scratch" ou "crack" ou "dirt",
      "location": "top_left", "middle_center", etc.,
      "position": "description précise de l'emplacement dans la zone",
      "length_mm": nombre approximatif,
      "orientation": "horizontal", "vertical", "diagonal",
      "description": "description détaillée du défaut"
    }
  ],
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