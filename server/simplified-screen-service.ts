import fs from 'fs';
import { geminiService } from './gemini-service';
import { analysisHistoryService } from './analysis-history-service';

// Le prompt simplifié pour l'analyse d'écran - ne retourne que la note
const SIMPLIFIED_SCREEN_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre unique tâche est d'attribuer UNE SEULE note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation spécifique suivante :

## ÉCHELLE DE NOTATION DE L'ÉCRAN :

* **A+ :** État parfait. Aucune micro-rayure, rayure ou défaut visible.
* **A :** Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
* **B :** Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures distinctes mais non profondes.
* **C :** Présence de nombreuses rayures distinctes et visibles, potentiellement certaines plus profondes. Usure claire. Pas de fissures.
* **D :** Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.

## RÈGLES IMPORTANTES :

1. Toute fissure ou éclat entraîne automatiquement la note 'D', ignorant les autres rayures.
2. Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

**Instructions cruciales pour l'évaluation :**

* **Seuil de micro-rayures :** La note A autorise un maximum d'environ 3 à 5 micro-rayures extrêmement légères et à peine visibles *au total* sur l'ensemble de l'écran. Si un nombre plus important de micro-rayures est visible, ou si des rayures distinctes et facilement visibles sont présentes, la note doit être B ou inférieure.
* **Preuve irréfutable :** Pour qu'une rayure soit prise en compte et affecte la note, elle doit être visible sans ambiguïté comme une rayure sur l'écran lui-même. Les marques ambiguës, les reflets, la poussière ou les artefacts d'image doivent être ignorés. En cas de doute, privilégiez la note la plus élevée.
* **Distinction entre les rayures et les artefacts :** Faites très attention à distinguer les rayures réelles sur la surface en verre de l'écran des marques qui pourraient être des reflets de lumière, des ombres, de la poussière ou des artefacts de l'arrière-plan. Tenez compte uniquement des marques clairement identifiables comme des rayures sur l'écran lui-même. En cas de doute, considérez la marque comme un reflet ou un artefact, et non comme une rayure.

Format de la Réponse :
Votre réponse doit consister UNIQUEMENT en la note attribuée (par exemple : 'A+', 'B', 'D'). N'ajoutez aucune explication, justification ou texte supplémentaire.
`;

/**
 * Service pour l'analyse simplifiée des écrans (retourne uniquement la note)
 */
class SimplifiedScreenService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return geminiService.isAvailable();
  }

  /**
   * Analyse une image d'écran et retourne uniquement la note
   */
  async getScreenGrade(filePath: string): Promise<string> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Demande d'analyse simplifiée d'écran pour l'image: ${filePath}`);

      // Analyser l'image avec Gemini en utilisant le prompt simplifié
      const response = await geminiService.analyzeImage(filePath, SIMPLIFIED_SCREEN_PROMPT);
      
      // Nettoyer la réponse pour ne garder que le grade (A+, A, B, C ou D)
      let grade = response;
      
      // Si la réponse est une chaîne simple
      if (typeof response === 'string') {
        grade = response.trim();
      } 
      // Si la réponse est un objet avec du texte
      else if (typeof response === 'object' && response.rawText) {
        grade = response.rawText.trim();
      }
      
      // Extraire la note de la réponse (A+, A, B, C ou D)
      const gradeMatch = /^([A-D][+]?)$/i.exec(grade);
      if (gradeMatch) {
        // Standardiser le format de la note (majuscule)
        return gradeMatch[1].toUpperCase();
      }
      
      // Si aucune note valide n'est trouvée, retourner "N/A"
      console.warn(`Aucune note valide trouvée dans la réponse: "${grade}"`);
      return "N/A";
    } catch (error) {
      console.error('Erreur lors de l\'analyse simplifiée d\'écran:', error);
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
export const simplifiedScreenService = new SimplifiedScreenService();