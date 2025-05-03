import fs from 'fs';
import path from 'path';
import { geminiService } from './gemini-service';

// Nous n'avons plus besoin de définir le prompt ici, car il est déjà défini dans gemini-service.ts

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
  async analyzeScreenImage(filePath: string): Promise<any> {
    try {
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`Analyse d'écran pour l'image: ${filePath.substring(0, 50)}...`);
      const startTime = Date.now();

      // Utiliser le service Gemini pour l'analyse
      // Le prompt par défaut dans geminiService sera utilisé
      const analysisResult = await geminiService.analyzeImageWithJSON(filePath);

      // Calculer le temps d'exécution
      const executionTime = Date.now() - startTime;
      console.log(`Analyse d'écran terminée en ${executionTime}ms`);

      // Ajouter le score basé sur le grade
      const result = {
        ...analysisResult,
        score: this.calculateScoreFromGrade(analysisResult.screen_condition_grade),
        executionTime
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