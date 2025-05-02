/**
 * Script de test pour vérifier la cohérence des analyses d'images
 * Ce script analyse la même image plusieurs fois pour s'assurer 
 * que les résultats sont cohérents avec les paramètres temperature et seed
 */

import fs from 'fs';
import path from 'path';
import { openAIAnalyzer } from './server/openai';

// Configuration du test
const TEST_IMAGE = './test_images/u123_ecran_blanc.jpg'; // Utiliser une image existante
const NUM_ITERATIONS = 2;
const PART_TYPE = 'screen';

// Interface pour stocker les résultats d'analyse
interface AnalysisResult {
  partType: string;
  score: number;
  grade: string;
  details: string;
  microScratches: number;
  normalScratches: number;
  hasDirt: boolean;
  isCracked: boolean;
  hasProtector?: boolean;
  isScreenOn?: boolean;
  defects: string[];
  executionTime?: number;
}

async function testConsistency() {
  console.log('=== TEST DE COHÉRENCE POUR L\'ANALYSE D\'IMAGES ===');
  console.log(`Image testée: ${TEST_IMAGE}`);
  console.log(`Type de partie: ${PART_TYPE}`);
  console.log(`Nombre d'itérations: ${NUM_ITERATIONS}`);
  console.log('=================================================');

  // Vérifier si l'image existe
  if (!fs.existsSync(TEST_IMAGE)) {
    console.error(`Erreur: L'image ${TEST_IMAGE} n'existe pas.`);
    console.log('Veuillez créer le dossier test_images et y placer une image nommée screen.jpg');
    process.exit(1);
  }

  // Tableau pour stocker les résultats
  const results: AnalysisResult[] = [];

  // Effectuer plusieurs analyses de la même image
  for (let i = 0; i < NUM_ITERATIONS; i++) {
    console.log(`\nItération ${i + 1}/${NUM_ITERATIONS}...`);
    
    try {
      const startTime = Date.now();
      const result = await openAIAnalyzer.analyzeImage(TEST_IMAGE, PART_TYPE) as AnalysisResult;
      const endTime = Date.now();
      
      // Ajouter le temps d'exécution au résultat
      result.executionTime = endTime - startTime;
      
      results.push(result);
      
      console.log(`Analyse complétée en ${result.executionTime}ms`);
      console.log(`Score: ${result.score}, Grade: ${result.grade}`);
      console.log(`Micro-rayures: ${result.microScratches}, Rayures normales: ${result.normalScratches}`);
    } catch (error) {
      console.error(`Erreur lors de l'itération ${i + 1}:`, error);
    }
  }

  // Comparer les résultats
  console.log('\n=== RÉSULTATS DE LA COMPARAISON ===');
  
  if (results.length < 2) {
    console.log('Pas assez de résultats pour faire une comparaison');
    return;
  }

  // Vérifier la cohérence des scores
  const scores = results.map(r => r.score);
  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const scoreVariation = maxScore - minScore;
  
  console.log(`Scores: ${scores.join(', ')}`);
  console.log(`Variation de score: ${scoreVariation} points`);
  
  // Vérifier la cohérence des grades
  const grades = results.map(r => r.grade);
  const uniqueGrades = [...new Set(grades)];
  
  console.log(`Grades: ${grades.join(', ')}`);
  console.log(`Grades uniques: ${uniqueGrades.join(', ')}`);
  
  // Vérifier la cohérence des comptages de rayures
  const microScratches = results.map(r => r.microScratches);
  const normalScratches = results.map(r => r.normalScratches);
  
  console.log(`Micro-rayures: ${microScratches.join(', ')}`);
  console.log(`Rayures normales: ${normalScratches.join(', ')}`);
  
  // Afficher une conclusion
  console.log('\n=== CONCLUSION ===');
  if (scoreVariation === 0 && uniqueGrades.length === 1) {
    console.log('SUCCÈS: Les résultats sont parfaitement cohérents.');
  } else if (scoreVariation <= 5 && uniqueGrades.length <= 2) {
    console.log('ACCEPTABLE: Les résultats montrent une faible variation mais restent globalement cohérents.');
  } else {
    console.log('ÉCHEC: Les résultats montrent une variation significative malgré les paramètres de stabilité.');
  }
}

// Exécuter le test
testConsistency()
  .then(() => console.log('\nTest terminé.'))
  .catch(err => console.error('Erreur:', err));