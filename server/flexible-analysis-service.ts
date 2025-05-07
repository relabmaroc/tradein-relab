import fs from 'fs';
import { geminiService } from './gemini-service';

/**
 * Service pour l'analyse d'images avec des prompts personnalisés
 */
class FlexibleAnalysisService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return geminiService.isAvailable();
  }

  /**
   * Analyse une image avec un prompt spécifique fourni par l'utilisateur
   * 
   * @param filePath Chemin vers l'image à analyser
   * @param customPrompt Prompt personnalisé pour l'analyse
   * @param outputFormat Format attendu pour la sortie (optionnel)
   * @returns Résultat de l'analyse
   */
  async analyzeImageWithCustomPrompt(
    filePath: string, 
    customPrompt: string,
    outputFormat: string = 'JSON'
  ): Promise<any> {
    try {
      console.log('DIAGNOSTIC FLEXIBLE - Début d\'analyse avec prompt personnalisé');
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        console.log(`DIAGNOSTIC FLEXIBLE - ERREUR: Le fichier ${filePath} n'existe pas`);
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      console.log(`DIAGNOSTIC FLEXIBLE - Demande d'analyse pour l'image: ${filePath}`);

      // Construire le prompt complet avec le format de sortie demandé
      let fullPrompt = customPrompt;
      
      if (outputFormat.toUpperCase() === 'JSON') {
        // Ajouter des instructions pour le format JSON si demandé
        fullPrompt += `\n\nVeuillez formater votre réponse en JSON valide. Ne pas ajouter de texte supplémentaire avant ou après le JSON.`;
      }

      // Analyser l'image avec Gemini
      const result = await geminiService.analyzeImage(filePath, fullPrompt);
      console.log('Résultat brut de l\'analyse custom:', typeof result === 'object' ? JSON.stringify(result, null, 2) : result);
      
      return result;
    } catch (error) {
      console.error('Erreur lors de l\'analyse avec prompt personnalisé:', error);
      throw error;
    }
  }

  /**
   * Convertit le grade en score numérique (utilitaire)
   */
  calculateScoreFromGrade(grade: string): number {
    switch (grade) {
      case 'A+': return 100;
      case 'A': return 85;
      case 'B+': return 80;
      case 'B': return 70;
      case 'C+': return 60;
      case 'C': return 50;
      case 'D+': return 40;
      case 'D': return 30;
      case 'F': return 10;
      default: return 0;
    }
  }
}

// Exporter une instance unique du service
export const flexibleAnalysisService = new FlexibleAnalysisService();