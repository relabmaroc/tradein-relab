/**
 * Fichier conservé pour référence future
 * Le service Gemini n'est plus utilisé dans l'application
 * Nous utilisons maintenant le service d'analyse statique (mock-analysis-service.ts)
 */

class GeminiService {
  isAvailable(): boolean {
    return false;
  }
  
  async analyzeImage(filePath: string, customPrompt: string = ''): Promise<any> {
    throw new Error('Le service Gemini a été désactivé dans cette version de l\'application');
  }
}

export const geminiService = new GeminiService();