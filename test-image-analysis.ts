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

// Configuration des types de parties pour les tests
const partTypes = ['screen', 'back', 'sideRight', 'sideLeft', 'bottom'];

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
    } else {
      console.log('Google Cloud API key non disponible. Analyse Vision impossible.');
    }
    
    // Si les deux APIs sont disponibles, exécuter un test A/B
    if (hasOpenAIKey && hasGeminiKey) {
      console.log('Exécution du test A/B entre OpenAI et Gemini...');
      const abResult = await abTestService.runABTest(imagePath, partType);
      results.abTest = abResult;
      console.log(`Modèle recommandé: ${abResult.recommended}`);
      console.log(`Différence de score: ${abResult.comparison.scoreDifference.openaiGemini}`);
      console.log(`Temps d'exécution: OpenAI=${abResult.comparison.executionTimes.openai}ms, Gemini=${abResult.comparison.executionTimes.gemini}ms`);
    }
    
    return results;
  } catch (error) {
    console.error(`Erreur lors de l'analyse de l'image ${path.basename(imagePath)}:`, error);
    return { error: error.message };
  }
}

// Analyser toutes les images de test
async function analyzeTestImages() {
  const testImagesDir = path.join(process.cwd(), 'test_images');
  const images = fs.readdirSync(testImagesDir)
    .filter(file => file.endsWith('.jpg') || file.endsWith('.jpeg') || file.endsWith('.png'));
  
  console.log(`\n### Début de l'analyse de ${images.length} images ###\n`);
  
  // Créer un dossier pour les résultats
  const resultsDir = path.join(process.cwd(), 'analysis_results');
  if (!fs.existsSync(resultsDir)) {
    fs.mkdirSync(resultsDir);
  }
  
  // Collecter les résultats de toutes les analyses
  const allResults: Record<string, any> = {};
  
  for (const image of images) {
    const imagePath = path.join(testImagesDir, image);
    const baseFileName = path.basename(image, path.extname(image));
    
    // Déterminer le type de partie en fonction du nom de fichier
    let partType = 'screen'; // Par défaut
    
    if (baseFileName.includes('ecran')) {
      partType = 'screen';
    } else if (baseFileName.includes('coque') || baseFileName.includes('dos')) {
      partType = 'back';
    } else if (baseFileName.includes('cote_droit')) {
      partType = 'sideRight';
    } else if (baseFileName.includes('cote_gauche')) {
      partType = 'sideLeft';
    } else if (baseFileName.includes('cote_bas')) {
      partType = 'bottom';
    }
    
    const results = await analyzeImage(imagePath, partType);
    allResults[image] = {
      partType,
      ...results
    };
  }
  
  // Enregistrer les résultats
  const resultsFile = path.join(resultsDir, `analysis_results_${Date.now()}.json`);
  fs.writeFileSync(resultsFile, JSON.stringify(allResults, null, 2));
  
  console.log(`\n### Fin de l'analyse ###`);
  console.log(`Résultats enregistrés dans: ${resultsFile}`);
  
  return allResults;
}

// Exécuter l'analyse
analyzeTestImages().catch(error => {
  console.error('Erreur lors de l\'analyse des images:', error);
});