import fs from 'fs';
import { geminiService } from './gemini-service';

// Le prompt simplifié pour l'analyse du bas du téléphone - ne retourne que la note
const SIMPLIFIED_BOTTOM_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des smartphones. Analysez attentivement l'image fournie, qui montre le bas d'un smartphone. Votre tâche est d'évaluer l'état cosmétique de cette partie spécifique et de fournir une note (A+, A, B, C ou D) selon les critères suivants :

**Échelle de notation :**

* **A+ :** Parfait. Aucune marque, rayure, éraflure, bosse, décoloration ou autre défaut visible. Tous les composants (port de charge, grilles de haut-parleur, microphone, etc.) sont en parfait état.
* **A :** Excellent. Quelques micro-rayures extrêmement fines et à peine visibles sont acceptables. Aucun autre défaut cosmétique n'est autorisé.
* **B :** Bon. Présence de micro-rayures plus visibles et/ou de quelques rayures légères. De très petites éraflures ou imperfections mineures sur les bords sont acceptables.
* **C :** Correct. Rayures et éraflures plus prononcées. Petits impacts, bosses ou décoloration localisée. L'usure est clairement visible, mais aucun dommage structurel majeur.
* **D :** Mauvais. Dommages importants, tels que des fissures, des éclats, des bosses profondes, une forte décoloration ou oxydation. Dommages visibles aux composants (port de charge, grilles de haut-parleur, etc.).

**Instructions spécifiques :**

* **Zone d'analyse :** Concentrez-vous exclusivement sur le bas du smartphone. Ignorez le reste de l'appareil.
* **Détection des rayures :** Identifiez et décrivez les rayures visibles. Distinguez les micro-rayures (très fines, à peine visibles) des rayures plus profondes. Indiquez leur nombre, longueur et emplacement.
* **Distinction cruciale entre saleté et rayures :** Portez une attention *particulière* à la distinction entre les saletés (traces de doigts, poussière, taches) et les rayures. Les rayures sont des marques permanentes, tandis que les saletés peuvent être nettoyées. **En cas de doute, privilégiez l'hypothèse de la saleté.** Ne tenez compte que des rayures *clairement identifiées* pour l'évaluation.
* **Éraflures, impacts, décoloration, oxydation :** Notez la présence, la taille et la profondeur des éraflures, impacts ou bosses. Décrivez toute décoloration ou oxydation.
* **État des composants :** Examinez attentivement l'état du port de charge, des grilles de haut-parleur, du microphone et de tout autre composant visible sur le bas du téléphone. Signalez tout dommage ou anomalie.
* **Film protecteur :** Si un film protecteur est présent, essayez d'évaluer l'état du téléphone *en dessous* du film. Si cela n'est pas possible, considérez l'état comme bon.
* **Preuve visuelle irréfutable :** Basez votre évaluation *uniquement* sur des preuves visuelles claires et non ambiguës. N'extrapoler pas. Si un défaut ne peut être clairement identifié comme une rayure, une éraflure, etc., ne le prenez pas en compte pour la notation.
* **Principe de prudence :** En cas de doute sur la nature d'une marque (rayure ou saleté), ou sur la gravité d'un défaut, optez pour la note la plus élevée (la moins pénalisante).

**Format de la réponse :** Indiquez UNIQUEMENT la note (A+, A, B, C ou D). N'ajoutez aucune autre information.
`;

/**
 * Service pour l'analyse simplifiée du bas du téléphone (retourne uniquement la note)
 */
class SimplifiedBottomService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return geminiService.isAvailable();
  }

  /**
   * Analyse une image du bas du téléphone et retourne uniquement la note
   */
  async getBottomGrade(filePath: string): Promise<string> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Demande d'analyse simplifiée du bas du téléphone pour l'image: ${filePath}`);

      // Analyser l'image avec Gemini en utilisant le prompt simplifié
      const response = await geminiService.analyzeImage(filePath, SIMPLIFIED_BOTTOM_PROMPT);
      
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
      console.error('Erreur lors de l\'analyse simplifiée du bas du téléphone:', error);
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
export const simplifiedBottomService = new SimplifiedBottomService();