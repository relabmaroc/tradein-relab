import { ScreenAnalysisResult } from './screen-analysis-service';

/**
 * Service d'analyse d'écran avec résultats vides
 */
class ScreenAnalysisServiceImpl {
  /**
   * Le service est toujours disponible
   */
  isAvailable(): boolean {
    return true;
  }

  /**
   * Ne fait aucune analyse réelle, simule simplement le processus
   * et renvoie des valeurs vides
   */
  async analyzeScreenImage(filePath: string): Promise<ScreenAnalysisResult> {
    console.log(`Analyse pour l'image: ${filePath}`);
    
    // Simuler un temps de traitement 
    const startTime = Date.now();
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000));
    const executionTime = Date.now() - startTime;
    
    console.log(`Analyse avec résultats vides terminée en ${executionTime}ms`);
    
    // Renvoie un résultat vide
    const emptyResult: ScreenAnalysisResult = {
      screen_condition_grade: "",
      screen_cracks_present: false,
      screen_crack_description: "",
      prominent_scratch_count: 0,
      minor_scratch_count: 0,
      total_distinct_scratch_count: 0,
      prominent_scratch_details: [],
      minor_scratch_locations: [],
      dirt_smudges_observed: "",
      uncertain_marks_observed: "",
      assessment_notes: "Analyse désactivée. Module en attente d'implémentation future.",
      executionTime,
      score: 0
    };
    
    return emptyResult;
  }
}

// Exporter une instance unique du service
export const analysisService = new ScreenAnalysisServiceImpl();