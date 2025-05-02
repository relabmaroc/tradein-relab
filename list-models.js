import { GoogleGenerativeAI } from '@google/generative-ai';

async function listModels(apiKey) {
  try {
    console.log("=== Liste des modèles disponibles pour l'API Gemini ===");
    
    // Initialiser l'API Gemini
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Obtenir la liste des modèles
    const models = await genAI.getModels();
    
    console.log("Modèles disponibles:");
    models.models.forEach(model => {
      console.log(`- ${model.name} [${model.supportedGenerationMethods.join(', ')}]`);
    });
    
    console.log("\n✅ Récupération des modèles réussie!");
    
  } catch (error) {
    console.error("❌ Erreur lors de la récupération des modèles:");
    console.error(error.message);
    
    if (error.message.includes("API key not valid")) {
      console.log("\n❌ La clé API n'est pas valide. Vérifiez que :");
      console.log("  - Vous avez correctement copié la clé depuis Google AI Studio");
      console.log("  - Il n'y a pas d'espaces ou de caractères invisibles autour de la clé");
    }
  }
}

// Obtenir la clé API depuis la ligne de commande
const apiKey = process.argv[2];
listModels(apiKey);