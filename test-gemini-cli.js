// Script pour tester l'API Gemini avec une clé saisie par l'utilisateur
import { GoogleGenerativeAI } from '@google/generative-ai';
import readline from 'readline';
import fs from 'fs';

// Créer une interface de lecture
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: true
});

// Fonction pour masquer l'entrée (pour la clé API)
function askHidden(query) {
  const stdin = process.openStdin();
  process.stdin.on('data', char => {
    char = char + '';
    switch (char) {
      case '\n': case '\r': case '\u0004':
        stdin.pause();
        break;
      default:
        process.stdout.write('*');
        break;
    }
  });

  return new Promise(resolve => {
    rl.question(query, value => {
      process.stdin.removeAllListeners('data');
      resolve(value);
    });
  });
}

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

async function testGeminiAPI() {
  console.log("=== Test de l'API Gemini ===");
  console.log("Ce script va vous permettre de tester une clé API Gemini sans modifier les variables d'environnement");
  console.log("==========================");
  
  const apiKey = await askHidden("Veuillez saisir votre clé API Gemini: ");
  console.log("\n");
  
  if (!apiKey || apiKey.trim() === "") {
    console.log("Aucune clé n'a été saisie. Test annulé.");
    rl.close();
    return;
  }
  
  try {
    console.log("Test de la clé API...");
    
    // Initialiser l'API Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Test avec le modèle de texte simplement
    console.log("1. Test du modèle de texte gemini-pro...");
    const textModel = genAI.getGenerativeModel({ model: "gemini-pro" });
    const prompt = "Bonjour, comment ça va?";
    
    const result = await textModel.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    console.log("✅ Le modèle de texte fonctionne!");
    console.log("Réponse:", text.substring(0, 50) + "...");
    
    // Test avec le modèle de vision
    console.log("\n2. Test du modèle de vision gemini-pro-vision...");
    const visionModel = genAI.getGenerativeModel({ model: "gemini-pro-vision" });
    
    // Chemin vers une image de test
    const imagePath = './test_images/u123_ecran_blanc.jpg';
    if (!fs.existsSync(imagePath)) {
      console.error(`Image de test non trouvée: ${imagePath}`);
      return;
    }
    
    // Créer la partie de l'image
    const imageParts = [fileToGenerativePart(imagePath)];
    const visionPrompt = "Décris cette image d'un téléphone en détail.";
    
    const visionResult = await visionModel.generateContent([visionPrompt, ...imageParts]);
    const visionResponse = await visionResult.response;
    const visionText = visionResponse.text();
    
    console.log("✅ Le modèle de vision fonctionne!");
    console.log("Réponse:", visionText.substring(0, 100) + "...");
    
    console.log("\n=== Résultats du test ===");
    console.log("✅ Votre clé API Gemini est valide et fonctionne correctement!");
    console.log("✅ Tous les modèles requis (gemini-pro et gemini-pro-vision) sont accessibles.");
    
    console.log("\nSi vous souhaitez utiliser cette clé dans l'application :");
    console.log("1. Utilisez l'interface Secrets de Replit pour définir GEMINI_API_KEY");
    console.log("2. Supprimez la valeur actuelle dans le champ et collez votre nouvelle clé");
  } catch (error) {
    console.error("❌ Erreur lors du test de l'API Gemini:");
    console.error(error.message);
    
    if (error.message.includes("API key not valid")) {
      console.log("\n❌ La clé API saisie n'est pas valide. Vérifiez que :");
      console.log("  - Vous avez correctement copié la clé depuis Google AI Studio");
      console.log("  - La clé a bien les permissions pour les modèles gemini-pro et gemini-pro-vision");
      console.log("  - Il n'y a pas d'espaces ou de caractères invisibles autour de la clé");
    }
  } finally {
    rl.close();
  }
}

// Exécuter le test
testGeminiAPI();