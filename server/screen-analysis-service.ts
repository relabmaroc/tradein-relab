import fs from 'fs';
import { geminiService } from './gemini-service';
import { analysisHistoryService } from './analysis-history-service';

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
  analysisId?: string; // ID de l'entrée d'historique associée
}

/**
 * Service pour l'analyse des écrans de téléphone
 * Cette version utilise l'API Gemini
 */
class ScreenAnalysisService {
  /**
   * Vérifie si le service est disponible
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

      console.log(`Demande d'analyse d'écran pour l'image: ${filePath}`);

      // Analyser l'image avec Gemini
      const geminiResult = await geminiService.analyzeImage(filePath);
      console.log('Résultat brut de Gemini:', JSON.stringify(geminiResult, null, 2));
      
      // Convertir le résultat de Gemini au format attendu
      const result: ScreenAnalysisResult = {
        // Mapper l'état de l'écran en grade
        screen_condition_grade: this.mapGradeFromOverallCondition(geminiResult.overall_grade),
        // Indiquer si des fissures sont présentes
        screen_cracks_present: geminiResult.screen_cracks_present || false,
        screen_crack_description: geminiResult.screen_cracks_description || "",
        // Compter les rayures
        prominent_scratch_count: geminiResult.prominent_scratches?.length || 0,
        minor_scratch_count: geminiResult.screen_scratch_count || 0,
        total_distinct_scratch_count: (geminiResult.prominent_scratches?.length || 0) + (geminiResult.screen_scratch_count || 0),
        // Détails des rayures importantes
        prominent_scratch_details: geminiResult.prominent_scratches || [],
        // Emplacements des micro-rayures (à extraire du texte)
        minor_scratch_locations: this.extractScratchLocations(geminiResult),
        // Autres observations
        dirt_smudges_observed: geminiResult.other_damage || "",
        uncertain_marks_observed: "",
        assessment_notes: geminiResult.assessment_notes || geminiResult.grade_justification || "",
        // Autres informations
        executionTime: geminiResult.executionTime,
      };
      
      // Calculer le score basé sur le grade
      result.score = this.calculateScoreFromGrade(result.screen_condition_grade);
      
      // Sauvegarder le résultat brut de Gemini et l'analyse transformée dans l'historique
      const historyEntry = analysisHistoryService.addAnalysis({
        rawGeminiResult: geminiResult,
        transformedResult: result,
      }, filePath);
      
      // Ajouter l'ID de l'historique au résultat
      result.analysisId = historyEntry.id;
      
      console.log(`Résultat d'analyse enregistré avec l'ID: ${historyEntry.id}`);
      
      return result;
    } catch (error) {
      console.error('Erreur lors de l\'analyse d\'écran:', error);
      throw error;
    }
  }

  /**
   * Extrait les emplacements des rayures à partir du résultat Gemini
   */
  private extractScratchLocations(geminiResult: any): string[] {
    if (geminiResult.prominent_scratches && Array.isArray(geminiResult.prominent_scratches)) {
      return geminiResult.prominent_scratches.map((scratch: {location: string}) => scratch.location);
    }
    return [];
  }

  /**
   * Convertit un état général en un grade
   */
  private mapGradeFromOverallCondition(condition: string): string {
    // Si le grade est déjà au format correct (A+, A, B, C, D), le retourner directement
    if (/^[A-D][+]?$/.test(condition)) {
      return condition;
    }
    
    switch (condition?.toLowerCase()) {
      case 'a+': return 'A+';
      case 'a': return 'A';
      case 'b': return 'B';
      case 'c': return 'C';
      case 'd': return 'D';
      // Compatibilité avec les anciens formats
      case 'excellent': return 'A+';
      case 'good': return 'A';
      case 'fair': return 'B'; 
      case 'poor': return 'C';
      case 'damaged/broken':
      case 'damaged': 
      case 'broken': return 'D';
      default: return 'B'; // Valeur par défaut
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
export const screenAnalysisService = new ScreenAnalysisService();