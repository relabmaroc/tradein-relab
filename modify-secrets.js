// Script pour modifier directement le fichier .env
import fs from 'fs';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Fonction pour poser une question et attendre la réponse
function question(query) {
  return new Promise((resolve) => {
    rl.question(query, (answer) => {
      resolve(answer);
    });
  });
}

async function main() {
  console.log("=== Modification des secrets d'API ===");
  console.log("Ce script va vous permettre de mettre à jour votre clé API Gemini");
  console.log("Assurez-vous d'avoir votre clé prête depuis Google AI Studio");
  console.log("========================================");
  
  const apiKey = await question("Entrez votre clé API Gemini (elle ne sera pas affichée): ");
  
  if (!apiKey || apiKey.trim() === "") {
    console.log("Erreur: Vous n'avez pas fourni de clé API.");
    rl.close();
    return;
  }
  
  console.log("Clé saisie. Mise à jour des variables d'environnement...");
  
  // Définir la variable d'environnement
  process.env.GEMINI_API_KEY = apiKey;
  
  // Test avec la nouvelle clé
  console.log("Test de la nouvelle clé...");
  try {
    // Importer le module Gemini
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    
    // Test simple avec le modèle de texte
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });
    
    const result = await model.generateContent("Bonjour, comment ça va?");
    const response = await result.response;
    
    console.log("Réponse du test:", response.text().substring(0, 50) + "...");
    console.log("La clé API fonctionne correctement!");
    
    // Enregistrer la clé pour les sessions futures
    console.log("Souhaitez-vous utiliser cette clé pour toutes les prochaines sessions?");
    const saveChoice = await question("Répondez par 'oui' ou 'non': ");
    
    if (saveChoice.toLowerCase() === 'oui') {
      // Créer un fichier .env.local pour stocker la clé
      try {
        fs.writeFileSync('.env.local', `GEMINI_API_KEY=${apiKey}\n`, { flag: 'w' });
        console.log("Clé API enregistrée avec succès.");
      } catch (err) {
        console.error("Erreur lors de l'enregistrement de la clé:", err);
      }
    } else {
      console.log("La clé ne sera active que pour cette session.");
    }
    
  } catch (error) {
    console.error("Erreur lors du test de la clé API:");
    console.error(error.message);
    console.log("La clé API n'est pas valide ou n'a pas les permissions requises.");
  }
  
  rl.close();
}

main();