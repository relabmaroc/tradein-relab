import { analyzePhoneImageWithGemini } from './gemini';
import { openAIAnalyzer } from './openai';
import fs from 'fs';
import path from 'path';

type AIProvider = 'openai' | 'gemini';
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
   * Effectue un test A/B sur une image avec OpenAI et Gemini
   */
  async runABTest(imagePath: string, partType: string): Promise<{
    results: {
      openai: any;
      gemini: any;
    };
    comparison: {
      scoreDifference: number;
      gradeDifference: boolean;
      defectsDifference: string[];
      executionTimes: {
        openai: number;
        gemini: number;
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
      openaiResult = await openAIAnalyzer.analyzeImage(imagePath, partType);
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
      }
    ];
    
    // Comparer les résultats
    const comparison = this.compareResults(openaiResult, geminiResult, openaiExecutionTime, geminiExecutionTime);
    
    // Déterminer le modèle recommandé en fonction des performances
    const recommended = this.determineRecommendedModel(comparison, openaiError, geminiError);
    
    return {
      results: {
        openai: openaiResult,
        gemini: geminiResult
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
}

export const abTestService = new ABTestService();