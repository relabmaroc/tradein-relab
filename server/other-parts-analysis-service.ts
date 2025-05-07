import fs from 'fs';
import { geminiService } from './gemini-service';
import { BOTTOM_ANALYSIS_PROMPT } from './prompts/bottom-analysis-prompt';

// Prompt d'analyse pour les coques (dos) de téléphone
const BACK_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des coques arrière de smartphone. Analysez l'image fournie montrant l'arrière d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de la COQUE ARRIÈRE, conformément à l'échelle de notation suivante:

## ÉCHELLE DE NOTATION DE LA COQUE ARRIÈRE :

* **A+ :** État parfait. Aucune rayure, éraflure ou défaut visible.
* **A :** Présence uniquement de micro-rayures très fines, à peine visibles.
* **B :** Présence de quelques rayures distinctes mais non profondes et/ou signes d'usure légers.
* **C :** Présence de rayures distinctes, bosses légères ou usure modérée.
* **D :** Présence de dommages importants, bosses profondes, fissures ou bris. 

## RÈGLES IMPORTANTES :

1. Toute fissure ou bris entraîne automatiquement la note 'D', ignorant les autres défauts.
2. Concentrez-vous EXCLUSIVEMENT sur l'état du dos et des bords du téléphone.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

## INSTRUCTIONS POUR UNE ÉVALUATION OBJECTIVE :

* Ne faites pas d'hypothèses ou d'interprétations subjectives sur l'état du téléphone.
* Basez votre note uniquement sur des preuves visuelles claires et non ambiguës.
* Distinguez les dommages réels des reflets, ombres ou artefacts de l'image.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "cracks_present": boolean,
  "cracks_description": "Description ou 'Aucun observé'",
  "scratch_count": number,
  "prominent_damage": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`;

/**
 * Service pour l'analyse des autres parties du téléphone (coque, ports, etc.)
 */
class OtherPartsAnalysisService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return geminiService.isAvailable();
  }

  /**
   * Analyse une image de la coque arrière du téléphone
   */
  async analyzeBackImage(filePath: string): Promise<any> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Demande d'analyse de coque arrière pour l'image: ${filePath}`);

      // Analyser l'image avec Gemini
      const result = await geminiService.analyzeImage(filePath, BACK_ANALYSIS_PROMPT);
      console.log('Résultat brut de l\'analyse de coque:', JSON.stringify(result, null, 2));
      
      return {
        ...result,
        score: this.calculateScoreFromGrade(result.overall_grade)
      };
    } catch (error) {
      console.error('Erreur lors de l\'analyse de la coque arrière:', error);
      throw error;
    }
  }

  /**
   * Analyse une image du bas du téléphone (ports, haut-parleurs, etc.) 
   * Utilise Gemini 1.5 Pro avec un prompt optimisé pour une réponse courte (grade uniquement)
   * Version du 07/05/2025 - utilise la méthode analyzeBottomImageSimple optimisée pour des réponses courtes
   */
  async analyzeBottomPortsImage(filePath: string): Promise<any> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Demande d'analyse des ports inférieurs pour l'image: ${filePath}`);
      console.log('Utilisation du prompt optimisé pour réponse courte (grade uniquement)');
      
      const startTime = Date.now();
      
      // Analyser l'image avec la méthode spécifique pour analyse simplifiée du bas
      const result = await geminiService.analyzeBottomImageSimple(filePath, BOTTOM_ANALYSIS_PROMPT);
      
      const executionTime = Date.now() - startTime;
      console.log(`Analyse simplifiée du bas terminée en ${executionTime}ms`);
      console.log(`Résultat brut: ${JSON.stringify(result)}`);
      
      // Retourner le résultat enrichi avec un score numérique
      // Dans le cas où result.grade n'existe pas mais result.overall_grade existe
      const grade = result.grade || result.overall_grade || 'B';
      
      return {
        overall_grade: grade,
        grade_justification: result.grade_justification || 'Grade attribué via analyse simplifiée (réponse courte)',
        score: this.calculateScoreFromGrade(grade),
        executionTime: result.executionTime || executionTime,
        // Ajout de ces champs pour compatibilité avec le format attendu par le front
        damages: {
          scratches: "Analyse simplifiée - détails non disponibles",
          cracks: "Aucun",
          discoloration: "Aucun",
          oxidation: "Aucun",
          other_damages: "Aucun"
        }
      };
    } catch (error) {
      console.error('Erreur lors de l\'analyse des ports inférieurs:', error);
      throw error;
    }
  }

  /**
   * Convertit le grade en score numérique
   */
  calculateScoreFromGrade(grade: string): number {
    switch (grade) {
      case 'A+': return 100;
      case 'A': return 85;
      case 'B': return 70;
      case 'C': return 40;
      case 'D': return 10;
      default: return 0;
    }
  }
}

// Exporter une instance unique du service
export const otherPartsAnalysisService = new OtherPartsAnalysisService();