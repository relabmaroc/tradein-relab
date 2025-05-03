import { analyzePhoneImageWithGemini } from './gemini';
// openAIAnalyzer a été supprimé comme demandé
import { getVisionService } from './vision-service';
import fs from 'fs';
import path from 'path';

type AIProvider = 'openai' | 'gemini' | 'vision';
type TestResult = {
  provider: AIProvider;
  result: any;
  executionTime: number;
  error?: string;
};



/**
 * Service pour effectuer des tests A/B entre différents modèles d'IA
 */
class ABTestService {
  private testResults: Record<string, TestResult[]> = {};
  
  /**
   * Compare les résultats des trois modèles
   */
  private compareThreeResults(
    openaiResult: any, 
    geminiResult: any,
    visionResult: any,
    openaiTime: number,
    geminiTime: number,
    visionTime: number
  ) {
    // Extraire les scores
    const openaiScore = openaiResult?.score || 0;
    const geminiScore = geminiResult?.score || 0;
    const visionScore = visionResult?.score || 0;
    
    // Calculer les différences de score
    const scoreDifference = {
      openaiGemini: Math.abs(openaiScore - geminiScore),
      openaiVision: Math.abs(openaiScore - visionScore),
      geminiVision: Math.abs(geminiScore - visionScore)
    };
    
    // Comparer les grades
    const gradeDifference = {
      openaiGemini: openaiResult?.grade !== geminiResult?.grade,
      openaiVision: openaiResult?.grade !== visionResult?.grade,
      geminiVision: geminiResult?.grade !== visionResult?.grade
    };
    
    // Extraire les défauts détectés
    const openaiDefects = openaiResult?.defects || [];
    const geminiDefects = geminiResult?.defects || [];
    const visionDefects = visionResult?.defects || [];
    
    // Identifier les défauts uniques à chaque modèle
    const uniqueOpenAIDefects = openaiDefects.filter(
      (defect: string) => !geminiDefects.includes(defect) && !visionDefects.includes(defect)
    );
    
    const uniqueGeminiDefects = geminiDefects.filter(
      (defect: string) => !openaiDefects.includes(defect) && !visionDefects.includes(defect)
    );
    
    const uniqueVisionDefects = visionDefects.filter(
      (defect: string) => !openaiDefects.includes(defect) && !geminiDefects.includes(defect)
    );
    
    // Défauts communs à au moins deux modèles (plus susceptibles d'être corrects)
    const openaiGeminiDefects = openaiDefects.filter(
      (defect: string) => geminiDefects.includes(defect) && !visionDefects.includes(defect)
    );
    
    const openaiVisionDefects = openaiDefects.filter(
      (defect: string) => visionDefects.includes(defect) && !geminiDefects.includes(defect)
    );
    
    const geminiVisionDefects = geminiDefects.filter(
      (defect: string) => visionDefects.includes(defect) && !openaiDefects.includes(defect)
    );
    
    // Défauts détectés par tous les modèles (très susceptibles d'être corrects)
    const commonDefects = openaiDefects.filter(
      (defect: string) => geminiDefects.includes(defect) && visionDefects.includes(defect)
    );
    
    // Regrouper toutes les différences
    const defectsDifference = [
      ...uniqueOpenAIDefects.map((defect: string) => `OpenAI uniquement: ${defect}`),
      ...uniqueGeminiDefects.map((defect: string) => `Gemini uniquement: ${defect}`),
      ...uniqueVisionDefects.map((defect: string) => `Vision uniquement: ${defect}`),
      ...openaiGeminiDefects.map((defect: string) => `OpenAI+Gemini: ${defect}`),
      ...openaiVisionDefects.map((defect: string) => `OpenAI+Vision: ${defect}`),
      ...geminiVisionDefects.map((defect: string) => `Gemini+Vision: ${defect}`),
      ...commonDefects.map((defect: string) => `Tous les modèles: ${defect}`)
    ];
    
    return {
      scoreDifference,
      gradeDifference,
      defectsDifference,
      executionTimes: {
        openai: openaiTime,
        gemini: geminiTime,
        vision: visionTime
      }
    };
  }
  
  /**
   * Détermine le modèle recommandé parmi les trois options
   */
  private determineRecommendedModelThree(
    comparison: any,
    openaiError?: string,
    geminiError?: string,
    visionError?: string
  ): AIProvider {
    // Compter le nombre de modèles fonctionnels
    const functionalModels: AIProvider[] = [];
    if (!openaiError) functionalModels.push('openai');
    if (!geminiError) functionalModels.push('gemini');
    if (!visionError) functionalModels.push('vision');
    
    // Si un seul modèle fonctionne, le recommander
    if (functionalModels.length === 1) {
      return functionalModels[0];
    }
    
    // Si tous les modèles ont échoué, recommander Vision (qui est le plus spécialisé)
    if (functionalModels.length === 0) {
      return 'vision';
    }
    
    // Si tous fonctionnent, considérer la vitesse d'exécution et la spécialisation
    const times = comparison.executionTimes;
    
    // Pour l'analyse d'image, favoriser Vision qui est spécialisé dans cette tâche
    if (functionalModels.includes('vision')) {
      if (times.vision < times.openai * 1.5 && times.vision < times.gemini * 1.5) {
        return 'vision';
      }
    }
    
    // Sinon, comparer OpenAI et Gemini par vitesse d'exécution
    if (functionalModels.includes('openai') && functionalModels.includes('gemini')) {
      return times.openai < times.gemini ? 'openai' : 'gemini';
    }
    
    // Fallback (ne devrait pas être atteint mais nécessaire pour le compilateur)
    return functionalModels[0];
  }
  
  /**
   * Effectue un test A/B/C sur une image avec OpenAI, Gemini et Google Cloud Vision
   */
  async runABTest(imagePath: string, partType: string): Promise<{
    results: {
      openai: any;
      gemini: any;
      vision: any;
    };
    comparison: {
      scoreDifference: {
        openaiGemini: number;
        openaiVision: number;
        geminiVision: number;
      };
      gradeDifference: {
        openaiGemini: boolean;
        openaiVision: boolean;
        geminiVision: boolean;
      };
      defectsDifference: string[];
      executionTimes: {
        openai: number;
        gemini: number;
        vision: number;
      };
    };
    recommended: AIProvider;
  }> {
    const testId = `${partType}_${Date.now()}`;
    
    // Tester avec OpenAI
    const openaiStart = Date.now();
    let openaiResult;
    let openaiError;
    
    try {
      // Utilisation de la fonction d'analyse d'OpenAI existante
      // Cette partie est désactivée car nous avons supprimé openAIAnalyzer
      openaiResult = { error: "OpenAI analyzer has been removed as requested" };
    } catch (error) {
      console.error("Erreur lors de l'analyse OpenAI:", error);
      openaiError = error.message;
      openaiResult = {
        partType,
        success: false,
        error: error.message
      };
    }
    
    const openaiEnd = Date.now();
    const openaiExecutionTime = openaiEnd - openaiStart;
    
    // Tester avec Gemini 
    const geminiStart = Date.now();
    let geminiResult;
    let geminiError;
    
    try {
      // Obtenir la clé API Gemini depuis les variables d'environnement
      const geminiApiKey = process.env.GEMINI_API_KEY;
      
      // Appeler l'analyse avec la clé API
      geminiResult = await analyzePhoneImageWithGemini(imagePath, partType, geminiApiKey);
      
      // Si le résultat indique une erreur (pas d'exception mais un message d'erreur)
      if (geminiResult.error) {
        geminiError = geminiResult.error;
      }
    } catch (error) {
      console.error("Erreur lors de l'analyse Gemini:", error);
      geminiError = error.message;
      geminiResult = {
        partType,
        success: false,
        error: error.message
      };
    }
    
    const geminiEnd = Date.now();
    const geminiExecutionTime = geminiEnd - geminiStart;
    
    // Tester avec Google Cloud Vision
    const visionStart = Date.now();
    let visionResult;
    let visionError;
    
    try {
      // Initialiser le service Vision
      const visionService = getVisionService();
      
      // Analyser l'image avec Google Cloud Vision
      visionResult = await visionService.analyzePhoneImage(imagePath, partType);
      
      // Si le résultat indique une erreur
      if (!visionResult.success) {
        visionError = visionResult.error;
      }
    } catch (error) {
      console.error("Erreur lors de l'analyse Google Cloud Vision:", error);
      visionError = error.message;
      visionResult = {
        partType,
        score: 0,
        grade: 'E',
        details: "Erreur lors de l'analyse",
        microScratches: 0,
        normalScratches: 0,
        hasDirt: false,
        isCracked: false,
        defects: [],
        success: false,
        error: error.message
      };
    }
    
    const visionEnd = Date.now();
    const visionExecutionTime = visionEnd - visionStart;
    
    // Stocker les résultats du test
    this.testResults[testId] = [
      {
        provider: 'openai',
        result: openaiResult,
        executionTime: openaiExecutionTime,
        error: openaiError
      },
      {
        provider: 'gemini',
        result: geminiResult,
        executionTime: geminiExecutionTime,
        error: geminiError
      },
      {
        provider: 'vision',
        result: visionResult,
        executionTime: visionExecutionTime,
        error: visionError
      }
    ];
    
    // Comparer les résultats
    const comparison = this.compareThreeResults(
      openaiResult, 
      geminiResult, 
      visionResult,
      openaiExecutionTime, 
      geminiExecutionTime,
      visionExecutionTime
    );
    
    // Déterminer le modèle recommandé en fonction des performances
    const recommended = this.determineRecommendedModelThree(
      comparison, 
      openaiError, 
      geminiError,
      visionError
    );
    
    return {
      results: {
        openai: openaiResult,
        gemini: geminiResult,
        vision: visionResult
      },
      comparison,
      recommended
    };
  }
  
  /**
   * Compare les résultats des deux modèles
   */
  private compareResults(
    openaiResult: any, 
    geminiResult: any,
    openaiTime: number,
    geminiTime: number
  ) {
    // Différence de score
    const openaiScore = openaiResult?.score || 0;
    const geminiScore = geminiResult?.score || 0;
    const scoreDifference = Math.abs(openaiScore - geminiScore);
    
    // Différence de grade
    const gradeDifference = openaiResult?.grade !== geminiResult?.grade;
    
    // Différence de défauts détectés
    const openaiDefects = openaiResult?.defects || [];
    const geminiDefects = geminiResult?.defects || [];
    
    const uniqueOpenAIDefects = openaiDefects.filter((defect: string) => 
      !geminiDefects.includes(defect)
    );
    
    const uniqueGeminiDefects = geminiDefects.filter((defect: string) => 
      !openaiDefects.includes(defect)
    );
    
    const defectsDifference = [
      ...uniqueOpenAIDefects.map((defect: string) => `OpenAI uniquement: ${defect}`),
      ...uniqueGeminiDefects.map((defect: string) => `Gemini uniquement: ${defect}`)
    ];
    
    return {
      scoreDifference,
      gradeDifference,
      defectsDifference,
      executionTimes: {
        openai: openaiTime,
        gemini: geminiTime
      }
    };
  }
  
  /**
   * Détermine le modèle recommandé en fonction des résultats
   */
  private determineRecommendedModel(
    comparison: any,
    openaiError?: string,
    geminiError?: string
  ): AIProvider {
    // Si un seul modèle a produit une erreur, recommander l'autre
    if (openaiError && !geminiError) return 'gemini';
    if (!openaiError && geminiError) return 'openai';
    
    // Si les deux ont produit des erreurs, recommander celui avec le message d'erreur le moins grave
    if (openaiError && geminiError) {
      // Logique simplifiée: recommander Gemini par défaut en cas d'erreurs simultanées
      return 'gemini';
    }
    
    // Sans erreur, privilégier la rapidité d'exécution
    if (comparison.executionTimes.openai < comparison.executionTimes.gemini) {
      return 'openai';
    } else {
      return 'gemini';
    }
  }
  
  /**
   * Récupère les résultats d'un test spécifique
   */
  getTestResults(testId: string): TestResult[] | null {
    return this.testResults[testId] || null;
  }
  
  /**
   * Récupère tous les résultats de tests
   */
  getAllTestResults(): Record<string, TestResult[]> {
    return this.testResults;
  }
  
  /**
   * Sauvegarde les résultats du test dans un fichier JSON
   */
  saveTestResults(testId: string, outputPath: string): boolean {
    const results = this.getTestResults(testId);
    if (!results) return false;
    
    try {
      fs.writeFileSync(
        outputPath,
        JSON.stringify(results, null, 2)
      );
      return true;
    } catch (error) {
      console.error("Erreur lors de la sauvegarde des résultats:", error);
      return false;
    }
  }
  
  /**
   * Compare les résultats des trois modèles
   */
  private compareThreeResults(
    openaiResult: any, 
    geminiResult: any,
    visionResult: any,
    openaiTime: number,
    geminiTime: number,
    visionTime: number
  ) {
    // Extraire les scores
    const openaiScore = openaiResult?.score || 0;
    const geminiScore = geminiResult?.score || 0;
    const visionScore = visionResult?.score || 0;
    
    // Calculer les différences de score
    const scoreDifference = {
      openaiGemini: Math.abs(openaiScore - geminiScore),
      openaiVision: Math.abs(openaiScore - visionScore),
      geminiVision: Math.abs(geminiScore - visionScore)
    };
    
    // Comparer les grades
    const gradeDifference = {
      openaiGemini: openaiResult?.grade !== geminiResult?.grade,
      openaiVision: openaiResult?.grade !== visionResult?.grade,
      geminiVision: geminiResult?.grade !== visionResult?.grade
    };
    
    // Extraire les défauts détectés
    const openaiDefects = openaiResult?.defects || [];
    const geminiDefects = geminiResult?.defects || [];
    const visionDefects = visionResult?.defects || [];
    
    // Identifier les défauts uniques à chaque modèle
    const uniqueOpenAIDefects = openaiDefects.filter(
      (defect: string) => !geminiDefects.includes(defect) && !visionDefects.includes(defect)
    );
    
    const uniqueGeminiDefects = geminiDefects.filter(
      (defect: string) => !openaiDefects.includes(defect) && !visionDefects.includes(defect)
    );
    
    const uniqueVisionDefects = visionDefects.filter(
      (defect: string) => !openaiDefects.includes(defect) && !geminiDefects.includes(defect)
    );
    
    // Défauts communs à au moins deux modèles (plus susceptibles d'être corrects)
    const openaiGeminiDefects = openaiDefects.filter(
      (defect: string) => geminiDefects.includes(defect) && !visionDefects.includes(defect)
    );
    
    const openaiVisionDefects = openaiDefects.filter(
      (defect: string) => visionDefects.includes(defect) && !geminiDefects.includes(defect)
    );
    
    const geminiVisionDefects = geminiDefects.filter(
      (defect: string) => visionDefects.includes(defect) && !openaiDefects.includes(defect)
    );
    
    // Défauts détectés par tous les modèles (très susceptibles d'être corrects)
    const commonDefects = openaiDefects.filter(
      (defect: string) => geminiDefects.includes(defect) && visionDefects.includes(defect)
    );
    
    // Regrouper toutes les différences
    const defectsDifference = [
      ...uniqueOpenAIDefects.map((defect: string) => `OpenAI uniquement: ${defect}`),
      ...uniqueGeminiDefects.map((defect: string) => `Gemini uniquement: ${defect}`),
      ...uniqueVisionDefects.map((defect: string) => `Vision uniquement: ${defect}`),
      ...openaiGeminiDefects.map((defect: string) => `OpenAI+Gemini: ${defect}`),
      ...openaiVisionDefects.map((defect: string) => `OpenAI+Vision: ${defect}`),
      ...geminiVisionDefects.map((defect: string) => `Gemini+Vision: ${defect}`),
      ...commonDefects.map((defect: string) => `Tous les modèles: ${defect}`)
    ];
    
    return {
      scoreDifference,
      gradeDifference,
      defectsDifference,
      executionTimes: {
        openai: openaiTime,
        gemini: geminiTime,
        vision: visionTime
      }
    };
  }
  
  /**
   * Détermine le modèle recommandé parmi les trois options
   */
  private determineRecommendedModelThree(
    comparison: any,
    openaiError?: string,
    geminiError?: string,
    visionError?: string
  ): AIProvider {
    // Compter le nombre de modèles fonctionnels
    const functionalModels: AIProvider[] = [];
    if (!openaiError) functionalModels.push('openai');
    if (!geminiError) functionalModels.push('gemini');
    if (!visionError) functionalModels.push('vision');
    
    // Si un seul modèle fonctionne, le recommander
    if (functionalModels.length === 1) {
      return functionalModels[0];
    }
    
    // Si tous les modèles ont échoué, recommander Vision (qui est le plus spécialisé)
    if (functionalModels.length === 0) {
      return 'vision';
    }
    
    // Si tous fonctionnent, considérer la vitesse d'exécution et la spécialisation
    const times = comparison.executionTimes;
    
    // Pour l'analyse d'image, favoriser Vision qui est spécialisé dans cette tâche
    if (functionalModels.includes('vision')) {
      if (times.vision < times.openai * 1.5 && times.vision < times.gemini * 1.5) {
        return 'vision';
      }
    }
    
    // Sinon, comparer OpenAI et Gemini par vitesse d'exécution
    if (functionalModels.includes('openai') && functionalModels.includes('gemini')) {
      return times.openai < times.gemini ? 'openai' : 'gemini';
    }
    
    // Fallback (ne devrait pas être atteint mais nécessaire pour le compilateur)
    return functionalModels[0];
  }
}

export const abTestService = new ABTestService();