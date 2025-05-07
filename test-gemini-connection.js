/**
 * Script de test pour vérifier la connexion à l'API Gemini
 */
import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Get directory name in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Fonction pour convertir une image en base64
function imageToBase64(filePath) {
  try {
    // Lire le fichier image
    const fileContent = fs.readFileSync(filePath);
    // Convertir en base64
    return fileContent.toString('base64');
  } catch (error) {
    console.error(`Erreur lors de la conversion de l'image en base64: ${error.message}`);
    throw error;
  }
}

async function testGeminiConnection() {
  try {
    console.log("Test de connexion à l'API Gemini...");
    
    // Récupérer la clé API
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    
    if (!apiKey) {
      console.error('Aucune clé API Gemini ou Google trouvée dans les variables d\'environnement');
      return;
    }
    
    console.log(`Clé API trouvée: ${apiKey.substring(0, 5)}...`);
    
    // Initialiser l'API
    const genAI = new GoogleGenerativeAI(apiKey);
    console.log("API Gemini initialisée");
    
    // Vérifier si un fichier image de test existe
    const testImagePath = path.join(__dirname, 'test_images', 'test_screen.jpg');
    const fallbackImagePath = path.join(__dirname, 'public', 'placeholder-image.png');
    
    // Choisir le chemin de l'image selon disponibilité
    let imagePath;
    if (fs.existsSync(testImagePath)) {
      imagePath = testImagePath;
    } else if (fs.existsSync(fallbackImagePath)) {
      imagePath = fallbackImagePath;
    } else {
      console.error('Aucune image de test disponible');
      return;
    }
    
    console.log(`Utilisation de l'image de test: ${imagePath}`);
    
    // Sélectionner le modèle et configurer
    const modelName = 'gemini-1.5-pro';
    const model = genAI.getGenerativeModel({ model: modelName });
    
    // Convertir l'image en base64
    const imageData = imageToBase64(imagePath);
    const mimeType = path.extname(imagePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
    
    // Prompt de test simple
    const testPrompt = "Décris ce qui est visible sur cette image en quelques phrases.";
    
    console.log(`Envoi d'une requête au modèle ${modelName}...`);
    
    // Faire la requête à l'API
    const result = await model.generateContent([
      testPrompt,
      {
        inlineData: {
          mimeType: mimeType,
          data: imageData
        }
      }
    ]);
    
    console.log("Réponse reçue de l'API Gemini:");
    const response = await result.response;
    const responseText = response.text();
    
    console.log("------- RÉSULTAT -------");
    console.log(responseText);
    console.log("------------------------");
    
    console.log("Test terminé avec succès!");
  } catch (error) {
    console.error("Erreur lors du test de connexion à l'API Gemini:");
    console.error(error);
  }
}

// Exécuter le test
testGeminiConnection();