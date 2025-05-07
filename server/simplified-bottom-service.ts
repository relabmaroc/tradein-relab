import fs from 'fs';
import path from 'path';
import { geminiService } from './gemini-service';
import { BOTTOM_ANALYSIS_PROMPT } from './prompts/bottom-analysis-prompt';

/**
 * Service simplifié pour l'analyse du bas de l'appareil
 * Ce service ne retourne qu'un grade (A+, A, B, C ou D) sans analyse détaillée
 */
class SimplifiedBottomService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return geminiService.isAvailable();
  }

  /**
   * Analyse une image du bas du téléphone et retourne uniquement le grade
   */
  async analyzeBottomImage(filePath: string): Promise<any> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Demande d'analyse simplifiée du bas pour l'image: ${filePath}`);

      // Analyser l'image avec Gemini (en utilisant la méthode simplifiée)
      const result = await geminiService.analyzeBottomImageSimple(filePath, BOTTOM_ANALYSIS_PROMPT);
      console.log('Résultat brut de l\'analyse simplifiée du bas:', JSON.stringify(result, null, 2));
      
      const grade = result.overall_grade || "N/A";
      
      // Calculer un score à partir du grade
      const score = this.calculateScoreFromGrade(grade);
      
      return {
        overall_grade: grade,
        score,
        executionTime: result.executionTime
      };
    } catch (error) {
      console.error('Erreur lors de l\'analyse simplifiée du bas:', error);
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