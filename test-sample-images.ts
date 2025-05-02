import fs from 'fs';
import path from 'path';
import { openAIAnalyzer } from './server/openai';
import { getVisionService } from './server/vision-service';

// Configuration de l'analyse - uniquement l'écran
const imagesToTest = [
  {
    file: 'u123_ecran_blanc.jpg',
    partType: 'screen'
  }
];

// Analyser une image spécifique avec les deux modèles
async function analyzeImage(imagePath: string, partType: string) {
  console.log(`\n=== Analyse de l'image ${path.basename(imagePath)} en tant que ${partType} ===`);
  
  const results: any = {
    openai: null,
    googleVision: null
  };
  
  try {
    // Analyse avec OpenAI
    console.log('Analyse avec OpenAI (gpt-4o)...');
    results.openai = await openAIAnalyzer.analyzeImage(imagePath, partType);
    console.log(`OpenAI Score: ${results.openai.score}, Grade: ${results.openai.grade}`);
    console.log(`Défauts: micro-rayures=${results.openai.microScratches}, rayures=${results.openai.normalScratches}, fissures=${results.openai.isCracked ? 'Oui' : 'Non'}`);
    
    // Analyse avec Google Cloud Vision
    console.log('Analyse avec Google Cloud Vision...');
    const visionService = getVisionService(process.env.GOOGLE_CLOUD_API_KEY);
    results.googleVision = await visionService.analyzePhoneImage(imagePath, partType);
    console.log(`Google Vision Score: ${results.googleVision.score}, Grade: ${results.googleVision.grade}`);
    console.log(`Défauts: micro-rayures=${results.googleVision.microScratches}, rayures=${results.googleVision.normalScratches}, fissures=${results.googleVision.isCracked ? 'Oui' : 'Non'}`);
    
    return results;
  } catch (error) {
    console.error(`Erreur lors de l'analyse de l'image ${path.basename(imagePath)}:`, error);
    return { error: error.message };
  }
}

// Fonction principale
async function main() {
  const testImagesDir = path.join(process.cwd(), 'test_images');
  console.log('Début de l\'analyse des images test...');
  
  const allResults: Record<string, any> = {};
  
  for (const imageConfig of imagesToTest) {
    const imagePath = path.join(testImagesDir, imageConfig.file);
    
    if (!fs.existsSync(imagePath)) {
      console.error(`L'image ${imageConfig.file} n'existe pas dans le dossier test_images.`);
      continue;
    }
    
    const results = await analyzeImage(imagePath, imageConfig.partType);
    allResults[imageConfig.file] = {
      partType: imageConfig.partType,
      ...results
    };
  }
  
  // Afficher les résultats et les différences
  console.log('\n### Résumé des analyses ###');
  
  for (const [fileName, result] of Object.entries(allResults)) {
    if (result.error) {
      console.log(`${fileName}: Erreur - ${result.error}`);
      continue;
    }
    
    console.log(`\n${fileName} (${result.partType}):`);
    
    if (result.openai && result.googleVision) {
      const scoreDiff = Math.abs(result.openai.score - result.googleVision.score);
      const gradeSame = result.openai.grade === result.googleVision.grade;
      
      console.log(`- OpenAI: Score ${result.openai.score}, Grade ${result.openai.grade}`);
      console.log(`- Google Vision: Score ${result.googleVision.score}, Grade ${result.googleVision.grade}`);
      console.log(`- Différence de score: ${scoreDiff} points`);
      console.log(`- Même grade: ${gradeSame ? 'Oui' : 'Non'}`);
      
      // Comparaison des défauts détectés
      const microScratchDiff = Math.abs(result.openai.microScratches - result.googleVision.microScratches);
      const normalScratchDiff = Math.abs(result.openai.normalScratches - result.googleVision.normalScratches);
      
      console.log('- Différences dans les défauts détectés:');
      console.log(`  * Micro-rayures: ${microScratchDiff} (OpenAI: ${result.openai.microScratches}, Vision: ${result.googleVision.microScratches})`);
      console.log(`  * Rayures normales: ${normalScratchDiff} (OpenAI: ${result.openai.normalScratches}, Vision: ${result.googleVision.normalScratches})`);
      console.log(`  * Fissures: ${result.openai.isCracked === result.googleVision.isCracked ? 'Même résultat' : 'Résultats différents'}`);
    }
  }
  
  console.log('\nAnalyse terminée.');
}

// Exécuter la fonction principale
main().catch(error => {
  console.error('Erreur lors de l\'exécution du script:', error);
});