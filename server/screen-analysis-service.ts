import fs from 'fs';
import { geminiService } from './gemini-service';
import { SCREEN_ANALYSIS_PROMPT } from './prompts/screen-analysis-prompt';

/**
 * Interface pour les résultats d'analyse d'écran
 */
export interface ScreenAnalysisResult {
  screen_condition_grade: string;
  screen_cracks_present: boolean;
  screen_crack_description: string;
  prominent_scratch_count: number;
  minor_scratch_count: number;
  total_distinct_scratch_count: number;
  prominent_scratch_details: Array<{
    location: string;
    description: string;
  }>;
  minor_scratch_locations: string[];
  dirt_smudges_observed: string;
  uncertain_marks_observed: string;
  assessment_notes: string;
  score?: number;
  executionTime?: number;
}

/**
 * Service pour l'analyse des écrans de téléphone
 */
class ScreenAnalysisService {
  /**
   * Vérifie si le service est disponible (services IA configurés)
   */
  isAvailable(): boolean {
    return geminiService.isAvailable();
  }

  /**
   * Analyse une image d'écran et retourne les résultats détaillés
   */
  async analyzeScreenImage(filePath: string): Promise<ScreenAnalysisResult> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Analyse d'écran pour l'image: ${filePath.substring(0, 50)}...`);

      // Utiliser le service Gemini pour l'analyse avec le prompt spécifique
      const analysisResult = await geminiService.analyzeImage(filePath, SCREEN_ANALYSIS_PROMPT);

      // Ajouter le score basé sur le grade
      const result: ScreenAnalysisResult = {
        ...analysisResult,
        score: this.calculateScoreFromGrade(analysisResult.screen_condition_grade)
      };

      return result;
    } catch (error) {
      console.error('Erreur lors de l\'analyse d\'écran:', error);
      throw error;
    }
  }

  /**
   * Convertit le grade en score numérique
   */
  calculateScoreFromGrade(grade: string): number {
    switch (grade) {
      case 'A+': return 100;
      case 'A': return 90;
      case 'B': return 75;
      case 'C': return 50;
      case 'D': return 25;
      default: return 0;
    }
  }
}

// Exporter une instance unique du service
export const screenAnalysisService = new ScreenAnalysisService();