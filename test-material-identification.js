/**
 * Script de test pour vérifier la précision de l'identification des matériaux
 * Ce script permet de tester différentes images connues pour voir si le modèle
 * identifie correctement les matériaux
 */

const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const sharp = require('sharp');

// Configuration
const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('GEMINI_API_KEY est requis');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(API_KEY);
const MODEL_NAME = 'gemini-1.5-pro';
const TEMPERATURE = 0.1; // Very low temperature for more deterministic outputs
const TEST_DIR = './test_images';

// Vérifier si le dossier de test existe
if (!fs.existsSync(TEST_DIR)) {
  console.error(`Le dossier de test ${TEST_DIR} n'existe pas. Créez-le et ajoutez-y des images de test.`);
  process.exit(1);
}

// Charger le prompt pour le bas du téléphone
const bottomPromptPath = './server/prompts/bottom-analysis-prompt.ts';
let bottomPrompt = '';

try {
  const fileContent = fs.readFileSync(bottomPromptPath, 'utf8');
  const match = fileContent.match(/export const BOTTOM_ANALYSIS_PROMPT = `([\s\S]*?)`;/);
  if (match && match[1]) {
    bottomPrompt = match[1];
  } else {
    console.error('Impossible d\'extraire le prompt d\'analyse du bas du téléphone');
    process.exit(1);
  }
} catch (error) {
  console.error(`Erreur lors de la lecture du fichier de prompt: ${error.message}`);
  process.exit(1);
}

/**
 * Convertit une image en base64
 */
async function imageToBase64(imagePath) {
  try {
    // Redimensionner l'image pour s'assurer qu'elle est dans les limites de l'API
    const resizedImageBuffer = await sharp(imagePath)
      .resize({ width: 1600, height: 1600, fit: 'inside' })
      .toBuffer();
    
    return resizedImageBuffer.toString('base64');
  } catch (error) {
    console.error(`Erreur lors de la conversion de l'image en base64: ${error.message}`);
    throw error;
  }
}

/**
 * Analyse une image avec Gemini
 */
async function analyzeImage(imagePath, expectedMaterial) {
  try {
    console.log(`Analyse de l'image: ${path.basename(imagePath)}`);
    console.log(`Matériau attendu: ${expectedMaterial}`);
    
    // Convertir l'image en base64
    const imageBase64 = await imageToBase64(imagePath);
    
    // Configurer le modèle
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig: {
        temperature: TEMPERATURE
      }
    });

    // Préparer la demande
    const imagePart = {
      inlineData: {
        data: imageBase64,
        mimeType: 'image/jpeg'
      }
    };

    // Analyser l'image
    const result = await model.generateContent([
      bottomPrompt,
      imagePart
    ]);

    const response = await result.response;
    const text = response.text();
    
    // Extraire le matériau identifié
    let identifiedMaterial = 'non identifié';
    try {
      const match = text.match(/"material":\s*"([^"]+)"/);
      if (match && match[1]) {
        identifiedMaterial = match[1];
      }
    } catch (e) {
      console.error('Erreur lors de l\'extraction du matériau:', e);
    }
    
    // Vérifier si l'identification est correcte
    const isCorrect = identifiedMaterial.toLowerCase().includes(expectedMaterial.toLowerCase());
    
    console.log(`Matériau identifié: ${identifiedMaterial}`);
    console.log(`Résultat: ${isCorrect ? '✅ CORRECT' : '❌ INCORRECT'}`);
    
    // Enregistrer le résultat complet dans un fichier
    const resultPath = path.join('./temp', `${path.basename(imagePath)}-result.json`);
    fs.writeFileSync(resultPath, JSON.stringify({
      imagePath,
      expectedMaterial,
      identifiedMaterial,
      isCorrect,
      fullResponse: text
    }, null, 2));
    
    console.log(`Résultat complet enregistré dans: ${resultPath}`);
    console.log('-----------------------------------');
    
    return { isCorrect, identifiedMaterial, expectedMaterial };
  } catch (error) {
    console.error(`Erreur lors de l'analyse de l'image: ${error.message}`);
    return { isCorrect: false, identifiedMaterial: 'erreur', expectedMaterial };
  }
}

/**
 * Fonction principale qui teste toutes les images
 */
async function testMaterialIdentification() {
  // Créer le dossier de résultats s'il n'existe pas
  if (!fs.existsSync('./temp')) {
    fs.mkdirSync('./temp');
  }
  
  // Obtenir la liste des images de test avec leur matériau attendu
  // Format du nom de fichier: nom_materiau.jpg
  // Exemple: iphone15_titanium.jpg, iphone14_aluminum.jpg
  const testImages = fs.readdirSync(TEST_DIR)
    .filter(file => file.endsWith('.jpg') || file.endsWith('.jpeg') || file.endsWith('.png'))
    .map(file => {
      const nameParts = path.basename(file, path.extname(file)).split('_');
      const expectedMaterial = nameParts[nameParts.length - 1] || 'inconnu';
      return {
        path: path.join(TEST_DIR, file),
        expectedMaterial
      };
    });
  
  if (testImages.length === 0) {
    console.error('Aucune image de test trouvée. Ajoutez des images au format nom_materiau.jpg');
    process.exit(1);
  }
  
  console.log(`Nombre d'images à tester: ${testImages.length}`);
  
  // Tester chaque image
  const results = [];
  for (const testImage of testImages) {
    const result = await analyzeImage(testImage.path, testImage.expectedMaterial);
    results.push(result);
  }
  
  // Afficher le résumé
  const correctCount = results.filter(r => r.isCorrect).length;
  const accuracy = (correctCount / results.length) * 100;
  
  console.log('\n===== RÉSUMÉ =====');
  console.log(`Images testées: ${results.length}`);
  console.log(`Identifications correctes: ${correctCount}`);
  console.log(`Précision: ${accuracy.toFixed(2)}%`);
  
  // Enregistrer le résumé dans un fichier
  const summaryPath = './temp/test-summary.json';
  fs.writeFileSync(summaryPath, JSON.stringify({
    totalImages: results.length,
    correctIdentifications: correctCount,
    accuracy: accuracy,
    results: results
  }, null, 2));
  
  console.log(`Résumé enregistré dans: ${summaryPath}`);
}

// Exécuter le test
testMaterialIdentification().catch(error => {
  console.error('Erreur lors de l\'exécution des tests:', error);
});