import fs from 'fs';
import { geminiService } from './gemini-service';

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

// Prompt d'analyse pour les parties inférieures (port de charge, etc.)
const BOTTOM_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des parties inférieures de smartphone (port de charge, haut-parleur, microphone). Analysez l'image fournie montrant le bas d'un smartphone. Votre tâche est d'attribuer une note basée sur l'état fonctionnel et cosmétique, conformément à l'échelle suivante:

## ÉCHELLE DE NOTATION DES PARTIES INFÉRIEURES :

* **A+ :** État parfait. Aucun défaut visible, ports parfaitement propres.
* **A :** Très bon état. Ports légèrement utilisés mais parfaitement fonctionnels.
* **B :** Bon état. Légère usure visible, peut contenir de la poussière minime.
* **C :** État passable. Usure visible, accumulation de poussière/débris, signes d'oxydation légers.
* **D :** État dégradé. Dommages visibles, ports potentiellement défectueux ou fortement encrassés.

## INSTRUCTIONS D'ÉVALUATION :

1. Évaluez la propreté et l'intégrité du port de charge, des haut-parleurs et des microphones.
2. Recherchez tout signe d'oxydation, de corrosion ou de dommage lié à l'eau.
3. Notez la présence de débris, poussière ou corps étrangers dans les ports.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "charging_port_condition": "Description de l'état",
  "speaker_condition": "Description de l'état",
  "damage_present": boolean,
  "oxidation_signs": boolean,
  "dust_debris_level": "None|Low|Medium|High",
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
   * Analyse une image de la partie inférieure du téléphone (port de charge, etc.)
   */
  async analyzeBottomPortsImage(filePath: string): Promise<any> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Demande d'analyse des ports inférieurs pour l'image: ${filePath}`);

      // Analyser l'image avec Gemini
      const result = await geminiService.analyzeImage(filePath, BOTTOM_ANALYSIS_PROMPT);
      console.log('Résultat brut de l\'analyse des ports:', JSON.stringify(result, null, 2));
      
      return {
        ...result,
        score: this.calculateScoreFromGrade(result.overall_grade)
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