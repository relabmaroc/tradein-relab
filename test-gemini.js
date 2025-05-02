// Script de test pour l'API Gemini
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

async function testGeminiAPI() {
  console.log("Clé API Gemini:", process.env.GEMINI_API_KEY ? "Définie" : "Non définie");
  
  try {
    // Initialiser l'API Gemini
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    
    // Utiliser le modèle multimodal
    const model = genAI.getGenerativeModel({ model: "gemini-pro-vision" });
    
    // Chemin vers une image de test (utilisons une image existante)
    const imagePath = './test_images/u123_ecran_blanc.jpg';
    if (!fs.existsSync(imagePath)) {
      console.error(`Image de test non trouvée: ${imagePath}`);
      console.log("Dossiers disponibles:");
      console.log(fs.readdirSync('./'));
      return;
    }
    
    // Créer la partie de l'image
    const imageParts = [fileToGenerativePart(imagePath)];
    
    // Créer le prompt
    const prompt = "Décris cette image d'un téléphone en détail.";
    
    // Faire la requête à l'API
    console.log("Envoi de la requête à l'API Gemini...");
    const result = await model.generateContent([prompt, ...imageParts]);
    const response = await result.response;
    const text = response.text();
    
    console.log("Réponse de Gemini:");
    console.log(text);
    
    console.log("Test réussi! L'API Gemini fonctionne correctement.");
    return true;
  } catch (error) {
    console.error("Erreur lors du test de l'API Gemini:");
    console.error(error.message);
    console.error(error.stack);
    return false;
  }
}

// Exécuter le test
testGeminiAPI();