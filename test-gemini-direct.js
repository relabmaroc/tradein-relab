// Script pour tester l'API Gemini directement avec une clé API fournie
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
  if (!apiKey) {
    console.error("❌ Aucune clé API fournie. Utilisez : node test-gemini-direct.js VOTRE_CLE_API");
    process.exit(1);
  }
  
  try {
    console.log("=== Test de l'API Gemini ===");
    console.log("Test de la clé API...");
    
    // Initialiser l'API Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Test avec le modèle de texte - Essai avec le modèle actualisé "gemini-1.0-pro"
    console.log("1. Test du modèle de texte gemini-1.0-pro...");
    const textModel = genAI.getGenerativeModel({ model: "gemini-1.0-pro" });
    const prompt = "Décris les caractéristiques d'un iPhone 14 Pro en 3 points.";
    
    const result = await textModel.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    console.log("✅ Le modèle de texte fonctionne!");
    console.log("Réponse:");
    console.log(text);
    
    // Test avec le modèle de vision - Essai avec le modèle actualisé "gemini-1.0-pro-vision"
    console.log("\n2. Test du modèle de vision gemini-1.0-pro-vision...");
    const visionModel = genAI.getGenerativeModel({ model: "gemini-1.0-pro-vision" });
    
    // Chemin vers une image de test
    const imagePath = './test_images/u123_ecran_blanc.jpg';
    if (!fs.existsSync(imagePath)) {
      console.error(`❌ Image de test non trouvée: ${imagePath}`);
      console.log("Création du répertoire test_images...");
      fs.mkdirSync('./test_images', { recursive: true });
      return;
    }
    
    // Créer la partie de l'image
    const imageParts = [fileToGenerativePart(imagePath)];
    const visionPrompt = "Décris cette image d'un téléphone en détail.";
    
    const visionResult = await visionModel.generateContent([visionPrompt, ...imageParts]);
    const visionResponse = await visionResult.response;
    const visionText = visionResponse.text();
    
    console.log("✅ Le modèle de vision fonctionne!");
    console.log("Réponse (extrait):");
    console.log(visionText.substring(0, 300) + "...");
    
    console.log("\n=== Résultats du test ===");
    console.log("✅ Votre clé API Gemini est valide et fonctionne correctement!");
    console.log("✅ Tous les modèles requis (gemini-1.0-pro et gemini-1.0-pro-vision) sont accessibles.");
    console.log("\nVous pouvez utiliser cette clé comme valeur pour GEMINI_API_KEY dans les secrets Replit.");
    
  } catch (error) {
    console.error("❌ Erreur lors du test de l'API Gemini:");
    console.error(error.message);
    
    if (error.message.includes("API key not valid")) {
      console.log("\n❌ La clé API n'est pas valide. Vérifiez que :");
      console.log("  - Vous avez correctement copié la clé depuis Google AI Studio");
      console.log("  - La clé a bien les permissions pour les modèles gemini-1.0-pro et gemini-1.0-pro-vision");
      console.log("  - Il n'y a pas d'espaces ou de caractères invisibles autour de la clé");
    }
  }
}

// Obtenir la clé API depuis la ligne de commande
const apiKey = process.argv[2];
testGeminiAPIWithKey(apiKey);