/**
 * Script de test pour vérifier que le modèle OpenAI fonctionne correctement
 * avec les paramètres de température et de seed que nous avons ajoutés
 */

import path from 'path';
import { openAIAnalyzer } from './server/openai';

// Fonction principale de test
async function testOpenAIModel() {
  console.log('=== TEST DU MODÈLE OPENAI AVEC PARAMÈTRES DE STABILITÉ ===');
  
  // Image de test
  const TEST_IMAGE = './test_images/u123_ecran_blanc.jpg';
  const PART_TYPE = 'screen';
  
  console.log(`Analyse de l'image ${TEST_IMAGE} (type: ${PART_TYPE})...`);
  
  try {
    const startTime = Date.now();
    const result = await openAIAnalyzer.analyzeImage(TEST_IMAGE, PART_TYPE);
    const endTime = Date.now();
    
    console.log(`Analyse complétée en ${endTime - startTime}ms`);
    console.log('\n=== RÉSULTATS DE L\'ANALYSE ===');
    console.log(`Score: ${result.score}`);
    console.log(`Grade: ${result.grade}`);
    console.log(`Micro-rayures: ${result.microScratches}`);
    console.log(`Rayures normales: ${result.normalScratches}`);
    console.log(`Saleté détectée: ${result.hasDirt ? 'Oui' : 'Non'}`);
    console.log(`Écran fissuré: ${result.isCracked ? 'Oui' : 'Non'}`);
    console.log(`Film protecteur: ${result.hasProtector ? 'Oui' : 'Non'}`);
    console.log(`Écran allumé: ${result.isScreenOn ? 'Oui' : 'Non'}`);
    console.log('\nDéfauts détectés:');
    
    if (result.defects && result.defects.length > 0) {
      result.defects.forEach((defect: string, index: number) => {
        console.log(`  ${index + 1}. ${defect}`);
      });
    } else {
      console.log('  Aucun défaut détecté');
    }
    
    console.log('\nDescription détaillée:');
    console.log(result.details);
    
  } catch (error) {
    console.error('Erreur lors du test:', error);
  }
}

// Exécuter le test
testOpenAIModel()
  .then(() => console.log('\nTest terminé.'))
  .catch(err => console.error('Erreur globale:', err));