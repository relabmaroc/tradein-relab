// Script pour tester directement une clé API Gemini saisie manuellement
import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';

// Fonction pour convertir une image en base64
function fileToGenerativePart(path) {
  const fileBuffer = fs.readFileSync(path);
  return {
    inlineData: {
      data: fileBuffer.toString('base64'),
      mimeType: 'image/jpeg',
    },
  };
}

async function testGeminiAPIWithKey(apiKey) {
  console.log("Test de la clé API Gemini saisie manuellement...");
  
  try {
    // Initialiser l'API Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Utiliser le modèle de texte d'abord (plus simple pour le test)
    console.log("Test du modèle gemini-pro (texte)...");
    const textModel = genAI.getGenerativeModel({ model: "gemini-pro" });
    const textResult = await textModel.generateContent("Bonjour, comment ça va?");
    const textResponse = await textResult.response;
    console.log("Réponse du modèle de texte:", textResponse.text());
    
    // Si le test de texte réussit, essayer le modèle multimodal avec une image
    console.log("Test du modèle gemini-pro-vision (image)...");
    const visionModel = genAI.getGenerativeModel({ model: "gemini-pro-vision" });
    const imagePath = './test_images/u123_ecran_blanc.jpg';
    if (!fs.existsSync(imagePath)) {
      console.error(`Image de test non trouvée: ${imagePath}`);
      return false;
    }
    
    // Créer la partie de l'image
    const imageParts = [fileToGenerativePart(imagePath)];
    
    // Créer le prompt
    const prompt = "Décris cette image d'un téléphone en détail.";
    
    // Faire la requête à l'API
    const result = await visionModel.generateContent([prompt, ...imageParts]);
    const response = await result.response;
    const text = response.text();
    
    console.log("Réponse de Gemini Vision:");
    console.log(text);
    
    console.log("Tests réussis! La clé API Gemini fonctionne correctement.");
    return true;
  } catch (error) {
    console.error("Erreur lors du test de l'API Gemini:");
    console.error(error.message);
    return false;
  }
}

// Vous pouvez utiliser ce script en le lançant avec Node.js et en passant la clé API en argument
// Par exemple: node test-gemini-direct.js VOTRE_CLE_API
const apiKey = process.argv[2];
if (!apiKey) {
  console.error("Erreur: Veuillez fournir une clé API en argument.");
  console.error("Exemple: node test-gemini-direct.js VOTRE_CLE_API");
  process.exit(1);
}

// Exécuter le test
testGeminiAPIWithKey(apiKey);