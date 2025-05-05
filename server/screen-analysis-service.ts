import fs from 'fs';
import { analysisService } from './mock-analysis-service';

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
 * Cette version utilise le service d'analyse statique au lieu de l'API Gemini
 */
class ScreenAnalysisService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return analysisService.isAvailable();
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

      console.log(`Demande d'analyse d'écran pour l'image: ${filePath}`);

      // Utiliser le service d'analyse statique
      const result = await analysisService.analyzeScreenImage(filePath);
      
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