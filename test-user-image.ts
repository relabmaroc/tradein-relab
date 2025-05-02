import fs from 'fs';
import path from 'path';
import { openAIAnalyzer } from './server/openai';
import { getVisionService } from './server/vision-service';
import { abTestService } from './server/ab-test-service';

// Vérifier si l'API key OpenAI est disponible
const hasOpenAIKey = !!process.env.OPENAI_API_KEY;
// Vérifier si l'API key Google Cloud est disponible
const hasGoogleCloudKey = !!process.env.GOOGLE_CLOUD_API_KEY;
// Vérifier si l'API key Gemini est disponible
const hasGeminiKey = !!process.env.GEMINI_API_KEY;

// Analyser une image spécifique
async function analyzeImage(imagePath: string, partType: string) {
  console.log(`\n=== Analyse de l'image ${path.basename(imagePath)} en tant que ${partType} ===`);
  
  // Résultats pour chaque modèle
  const results: any = {
    openai: null,
    gemini: null,
    googleVision: null
  };
  
  try {
    // Si OpenAI API est disponible
    if (hasOpenAIKey) {
      console.log('Analyse avec OpenAI (gpt-4o)...');
      results.openai = await openAIAnalyzer.analyzeImage(imagePath, partType);
      console.log(`OpenAI Score: ${results.openai.score}, Grade: ${results.openai.grade}`);
      console.log(`Défauts: micro-rayures=${results.openai.microScratches}, rayures=${results.openai.normalScratches}, fissures=${results.openai.isCracked ? 'Oui' : 'Non'}`);
      console.log(`Description détaillée: ${results.openai.details}`);
    } else {
      console.log('OpenAI API key non disponible. Analyse OpenAI impossible.');
    }
    
    // Si Google Cloud Vision API est disponible
    if (hasGoogleCloudKey) {
      console.log('Analyse avec Google Cloud Vision...');
      const visionService = getVisionService(process.env.GOOGLE_CLOUD_API_KEY);
      results.googleVision = await visionService.analyzePhoneImage(imagePath, partType);
      console.log(`Google Vision Score: ${results.googleVision.score}, Grade: ${results.googleVision.grade}`);
      console.log(`Défauts: micro-rayures=${results.googleVision.microScratches}, rayures=${results.googleVision.normalScratches}, fissures=${results.googleVision.isCracked ? 'Oui' : 'Non'}`);
      console.log(`Description détaillée: ${results.googleVision.details}`);
    } else {
      console.log('Google Cloud API key non disponible. Analyse Vision impossible.');
    }
    
    return results;
  } catch (error) {
    console.error(`Erreur lors de l'analyse de l'image ${path.basename(imagePath)}:`, error);
    return { error: error.message };
  }
}

// Chemin vers l'image à analyser
const imagePath = './phone_analyzer/input/u123_ecran_blanc.jpg';
const partType = 'screen';

// Analyser l'image
(async () => {
  console.log(`Analyse de l'image à l'emplacement: ${imagePath}`);
  try {
    const results = await analyzeImage(imagePath, partType);
    console.log('\nRésultats détaillés:');
    console.log(JSON.stringify(results, null, 2));
  } catch (error) {
    console.error('Erreur lors de l\'analyse:', error);
  }
})();