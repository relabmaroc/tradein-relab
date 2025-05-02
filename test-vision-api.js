const fs = require('fs');
const path = require('path');

/**
 * Script de test pour l'API Google Cloud Vision
 * Ce script analyse une image de téléphone avec l'API Vision
 */
async function testVisionAPI() {
  console.log("=== Test de l'API Google Cloud Vision ===");
  
  try {
    // Vérifier si des identifiants sont fournis dans les variables d'environnement
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      console.log("⚠️ Variable d'environnement GOOGLE_APPLICATION_CREDENTIALS non définie.");
      console.log("Vous pouvez définir cette variable pour pointer vers votre fichier de clé JSON Google Cloud.");
    }
    
    // Initialiser le service Vision
    console.log("Initialisation du service Google Cloud Vision...");
    const visionService = new VisionService();
    
    // Chemin vers une image de test
    const testDir = './test_images';
    const imagePath = path.join(testDir, 'u123_ecran_blanc.jpg');
    
    // Vérifier si l'image de test existe
    if (!fs.existsSync(imagePath)) {
      console.log(`❌ Image de test non trouvée: ${imagePath}`);
      console.log("Création du répertoire test_images...");
      fs.mkdirSync(testDir, { recursive: true });
      
      console.log("Veuillez placer une image de test dans le répertoire 'test_images'");
      return;
    }
    
    // Analyser l'image
    console.log(`Analyse de l'image: ${imagePath}`);
    console.log("Type de partie: écran");
    
    const result = await visionService.analyzePhoneImage(imagePath, 'screen');
    
    console.log("\n=== Résultats de l'analyse ===");
    console.log(`Score: ${result.score}/100`);
    console.log(`Grade: ${result.grade}`);
    console.log(`Détails: ${result.details}`);
    console.log(`Micro-rayures: ${result.microScratches}`);
    console.log(`Rayures normales: ${result.normalScratches}`);
    console.log(`Présence de saleté: ${result.hasDirt ? 'Oui' : 'Non'}`);
    console.log(`Fissures détectées: ${result.isCracked ? 'Oui' : 'Non'}`);
    console.log(`Film protecteur: ${result.hasProtector ? 'Oui' : 'Non'}`);
    console.log(`Défauts détectés: ${result.defects.length > 0 ? result.defects.join(', ') : 'Aucun'}`);
    
    console.log("\n✅ Test de l'API Google Cloud Vision terminé avec succès!");
  } catch (error) {
    console.error("❌ Erreur lors du test de l'API Vision:", error);
    
    if (error.message.includes('Unable to detect credential provider')) {
      console.log("\n⚠️ Problème d'authentification Google Cloud:");
      console.log("  1. Assurez-vous d'avoir un compte Google Cloud Platform avec l'API Vision activée");
      console.log("  2. Créez une clé de compte de service avec accès à l'API Vision");
      console.log("  3. Téléchargez le fichier JSON de clé");
      console.log("  4. Définissez la variable d'environnement GOOGLE_APPLICATION_CREDENTIALS");
      console.log("     pointant vers ce fichier JSON de clé");
    }
  }
}

// Exécuter le test
testVisionAPI();