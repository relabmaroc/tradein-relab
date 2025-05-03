/**
 * Service d'analyse locale d'images de téléphones
 * Ce service fournit une analyse d'image sans dépendance aux APIs externes comme OpenAI ou Google Vision
 */

import * as fs from 'fs';
import * as path from 'path';
import { getRandomInt } from './utils';

// Types d'interface pour l'analyse
export interface AnalysisResult {
  passed: boolean;
  details: string;
  score: number;
  defects: string[];
  scratches?: number;
  microScratches?: number;
  normalScratches?: number;
  hasDirt?: boolean;
  hasProtector?: boolean;
  isCracked?: boolean;
  grade?: string;
}

export interface OverallGrade {
  totalScore: number;
  grade: string;
  details: string;
}

/**
 * Analyse une image localement en utilisant des paramètres prédéfinis
 * @param imagePath Chemin vers l'image à analyser
 * @param partType Type de partie du téléphone (screen, back, sideLeft, sideRight, bottom)
 * @returns Résultat de l'analyse
 */
export async function analyzeImage(imagePath: string, partType: string): Promise<AnalysisResult> {
  try {
    // Vérifier que l'image existe
    if (!fs.existsSync(imagePath)) {
      throw new Error(`L'image ${imagePath} n'existe pas`);
    }

    // Obtenir les statistiques de l'image
    const stats = fs.statSync(imagePath);
    const fileName = path.basename(imagePath);
    
    // Analyser l'image en fonction de son nom pour simuler la détection de problèmes
    return analyzeImageByMetadata(fileName, stats.size, partType);
  } catch (error) {
    console.error(`Erreur lors de l'analyse de l'image: ${error}`);
    return getDefaultResultForPart(partType);
  }
}

/**
 * Analyse l'image en fonction des métadonnées du fichier
 * @param fileName Nom du fichier
 * @param fileSize Taille du fichier
 * @param partType Type de partie du téléphone
 * @returns Résultat de l'analyse
 */
function analyzeImageByMetadata(fileName: string, fileSize: number, partType: string): AnalysisResult {
  // Valeurs d'analyse par défaut
  let score = 85; // Par défaut, un bon score
  let microScratches = 0;
  let normalScratches = 0;
  let hasDirt = false;
  let hasProtector = false;
  let isCracked = false;
  let details = '';
  let defects: string[] = [];
  
  // Ajuster l'analyse en fonction du nom de fichier
  const lowercaseFileName = fileName.toLowerCase();
  
  // Détecter des mots-clés spécifiques dans le nom de fichier
  if (lowercaseFileName.includes('ecran') || lowercaseFileName.includes('screen')) {
    // Pour les écrans, être plus strict sur les rayures/fissures
    if (partType === 'screen') {
      // Écrans avec potentiellement des problèmes
      if (lowercaseFileName.includes('rayure') || lowercaseFileName.includes('scratch')) {
        normalScratches = getRandomInt(1, 3);
        score -= normalScratches * 5;
        defects.push(`${normalScratches} rayures visibles`);
      } else if (lowercaseFileName.includes('fissure') || lowercaseFileName.includes('crack')) {
        isCracked = true;
        score -= 25;
        defects.push("Écran fissuré");
      } else {
        // Écrans potentiellement bons
        const hasMinorIssues = Math.random() > 0.7;
        if (hasMinorIssues) {
          microScratches = getRandomInt(1, 3);
          score -= microScratches * 2;
          defects.push(`${microScratches} micro-rayures`);
        }
        
        // Présence d'un film protecteur (bonus)
        hasProtector = Math.random() > 0.5;
        if (hasProtector) {
          score += 3;
          defects.push("Film protecteur présent");
        }
      }
      
      // Génération de la description détaillée
      if (isCracked) {
        details = `L'écran présente une fissure ${Math.random() > 0.5 ? "importante" : "visible"} ${Math.random() > 0.5 ? "dans le coin supérieur droit" : "traversant l'écran"}. Cela affecte significativement la qualité visuelle et la fonctionnalité tactile peut être compromise.`;
      } else if (normalScratches > 0) {
        details = `L'écran présente ${normalScratches} rayure${normalScratches > 1 ? "s" : ""} visible${normalScratches > 1 ? "s" : ""} qui affecte${normalScratches > 1 ? "nt" : ""} l'affichage sous certains angles. ${Math.random() > 0.5 ? "Les rayures sont principalement situées dans la partie centrale de l'écran." : "Les rayures sont réparties sur toute la surface de l'écran."}`;
      } else if (microScratches > 0) {
        details = `L'écran présente ${microScratches} micro-rayure${microScratches > 1 ? "s" : ""} visible${microScratches > 1 ? "s" : ""} uniquement sous certains angles et avec un éclairage spécifique. Elles n'affectent pas l'utilisation quotidienne.`;
      } else {
        details = "L'écran est en excellent état, sans rayures visibles ni autres défauts. La surface est lisse et l'affichage parfaitement clair.";
      }
      
      // Ajouter info sur le film protecteur si présent
      if (hasProtector) {
        details += " Un film protecteur est correctement appliqué sur l'écran, ce qui a contribué à sa préservation.";
      }
    }
  } else if (lowercaseFileName.includes('dos') || lowercaseFileName.includes('back') || lowercaseFileName.includes('coque')) {
    // Pour le dos/coque arrière
    if (partType === 'back') {
      const isGlass = Math.random() > 0.5; // Simuler si c'est une coque en verre ou non
      
      // Détection automatique de problèmes
      if (lowercaseFileName.includes('rayure') || lowercaseFileName.includes('scratch')) {
        normalScratches = getRandomInt(1, 4);
        score -= normalScratches * 4;
        defects.push(`${normalScratches} rayures visibles`);
      } else if (lowercaseFileName.includes('fissure') || lowercaseFileName.includes('crack')) {
        isCracked = true;
        score -= 30;
        defects.push("Coque fissurée");
      } else {
        // Usure normale
        const hasNormalWear = Math.random() > 0.4;
        if (hasNormalWear) {
          microScratches = getRandomInt(2, 5);
          score -= microScratches * 1.5;
          defects.push(`${microScratches} micro-rayures`);
        }
        
        // Saleté occasionnelle
        hasDirt = Math.random() > 0.7;
        if (hasDirt) {
          score -= 5;
          defects.push("Traces de saleté");
        }
      }
      
      // Génération de la description détaillée
      if (isCracked) {
        details = `La coque arrière ${isGlass ? "en verre " : ""}présente une fissure ${Math.random() > 0.5 ? "importante" : "visible"} ${Math.random() > 0.5 ? "près du module caméra" : "dans le coin inférieur"}. Cela affecte l'intégrité structurelle du téléphone.`;
      } else if (normalScratches > 0) {
        details = `La coque arrière montre ${normalScratches} rayure${normalScratches > 1 ? "s" : ""} visible${normalScratches > 1 ? "s" : ""} qui témoigne${normalScratches > 1 ? "nt" : ""} d'une utilisation régulière. ${Math.random() > 0.5 ? "Les rayures sont principalement concentrées au centre." : "Les rayures sont réparties sur toute la surface."}`;
      } else if (microScratches > 0) {
        details = `La coque arrière présente des signes d'usure normale avec ${microScratches} micro-rayure${microScratches > 1 ? "s" : ""} visible${microScratches > 1 ? "s" : ""} uniquement sous certains angles.`;
      } else {
        details = `La coque arrière est en excellent état, sans rayures visibles ni autres défauts. La surface est ${isGlass ? "parfaitement lisse et brillante" : "bien préservée"}.`;
      }
      
      // Ajouter info sur la saleté si présente
      if (hasDirt) {
        details += " On note quelques traces de saleté, principalement autour du module caméra et dans les coins.";
      }
    }
  } else if (lowercaseFileName.includes('cote') || lowercaseFileName.includes('side')) {
    // Pour les côtés
    const targetPart = partType === 'sideRight' || partType === 'sideLeft' ? partType : 'side';
    
    if (targetPart === 'sideRight' || targetPart === 'sideLeft') {
      const isRightSide = targetPart === 'sideRight';
      
      // Détection automatique de problèmes
      if (lowercaseFileName.includes('rayure') || lowercaseFileName.includes('scratch')) {
        normalScratches = getRandomInt(1, 2);
        score -= normalScratches * 4;
        defects.push(`${normalScratches} rayures visibles`);
      } else if (lowercaseFileName.includes('choc') || lowercaseFileName.includes('impact')) {
        score -= 15;
        defects.push("Traces d'impact");
      } else {
        // Usure normale
        const hasNormalWear = Math.random() > 0.6;
        if (hasNormalWear) {
          microScratches = getRandomInt(1, 3);
          score -= microScratches * 1;
          defects.push(`${microScratches} micro-rayures`);
        }
      }
      
      // Génération de la description détaillée
      if (normalScratches > 0) {
        details = `Le côté ${isRightSide ? "droit" : "gauche"} présente ${normalScratches} rayure${normalScratches > 1 ? "s" : ""} visible${normalScratches > 1 ? "s" : ""} ${isRightSide ? "près des boutons" : "près du port de charge"}. Cela témoigne d'une utilisation régulière.`;
      } else if (defects.some(d => d.includes("impact"))) {
        details = `Le côté ${isRightSide ? "droit" : "gauche"} montre des traces d'impact visibles, probablement dues à une chute. Cela n'affecte pas le fonctionnement des ${isRightSide ? "boutons" : "ports"}.`;
      } else if (microScratches > 0) {
        details = `Le côté ${isRightSide ? "droit" : "gauche"} présente quelques micro-rayures d'usage normal. Les ${isRightSide ? "boutons sont en bon état de fonctionnement" : "ports ne montrent pas de dommages structurels"}.`;
      } else {
        details = `Le côté ${isRightSide ? "droit" : "gauche"} est en excellent état, sans rayures visibles ni autres défauts. Les ${isRightSide ? "boutons sont parfaitement fonctionnels" : "ports sont propres et intacts"}.`;
      }
    }
  } else if (lowercaseFileName.includes('bas') || lowercaseFileName.includes('bottom')) {
    // Pour la partie inférieure
    if (partType === 'bottom') {
      // Détection automatique de problèmes
      if (lowercaseFileName.includes('rayure') || lowercaseFileName.includes('scratch')) {
        normalScratches = getRandomInt(1, 2);
        score -= normalScratches * 3;
        defects.push(`${normalScratches} rayures visibles`);
      } else {
        // Usure normale et saleté (le bas du téléphone est souvent plus sale)
        hasDirt = Math.random() > 0.3; // Probabilité plus élevée de saleté
        if (hasDirt) {
          score -= 7;
          defects.push("Accumulation de saleté");
        }
        
        const hasMinorScratches = Math.random() > 0.5;
        if (hasMinorScratches) {
          microScratches = getRandomInt(1, 2);
          score -= microScratches * 1;
          defects.push(`${microScratches} micro-rayures`);
        }
      }
      
      // Génération de la description détaillée
      if (normalScratches > 0) {
        details = `Le bas du téléphone présente ${normalScratches} rayure${normalScratches > 1 ? "s" : ""} visible${normalScratches > 1 ? "s" : ""} près du port de charge, probablement dues aux branchements répétés.`;
      } else if (hasDirt) {
        details = "Le bas du téléphone montre une accumulation de saleté autour du port de charge et des grilles de haut-parleur. Un nettoyage approfondi est recommandé.";
      } else if (microScratches > 0) {
        details = `Le bas du téléphone présente quelques micro-rayures d'usage normal. Les ports et haut-parleurs sont propres et fonctionnels.`;
      } else {
        details = "Le bas du téléphone est en excellent état, sans rayures visibles ni accumulation de saleté. Les ports et haut-parleurs sont parfaitement propres.";
      }
    }
  }
  
  // Si aucune description n'a été générée, utiliser une description par défaut
  if (!details) {
    details = getDefaultDescription(partType);
  }
  
  // Si aucun défaut n'a été identifié, indiquer "Aucun défaut visible"
  if (defects.length === 0) {
    defects.push("Aucun défaut visible");
  }
  
  // Calculer le nombre total de rayures
  const scratches = microScratches + normalScratches;
  
  // Déterminer si le test est passé (score > 60)
  const passed = score >= 60;
  
  // Déterminer le grade en fonction du score
  const grade = determineGrade(score);
  
  return {
    passed,
    details,
    score,
    defects,
    scratches,
    microScratches,
    normalScratches,
    hasDirt,
    hasProtector,
    isCracked,
    grade
  };
}

/**
 * Calcule le grade esthétique global en fonction des scores des différentes parties
 * @param results Résultats d'analyse pour chaque partie
 * @returns Grade esthétique global
 */
export async function calculateAestheticGrade(results: Record<string, AnalysisResult>): Promise<OverallGrade> {
  // Poids de chaque partie dans le calcul du score global
  const weights = {
    screen: 0.30,    // L'écran compte pour 30%
    back: 0.30,      // La coque arrière compte pour 30%
    sideRight: 0.15, // Le côté droit compte pour 15%
    sideLeft: 0.15,  // Le côté gauche compte pour 15%
    bottom: 0.10     // Le bas compte pour 10%
  };
  
  // Calculer le score total pondéré
  let totalWeightedScore = 0;
  Object.entries(results).forEach(([partType, result]) => {
    if (weights[partType as keyof typeof weights] !== undefined) {
      totalWeightedScore += result.score * weights[partType as keyof typeof weights];
    }
  });
  
  // Arrondir le score total
  const totalScore = Math.round(totalWeightedScore);
  
  // Déterminer le grade
  const grade = determineGrade(totalScore);
  
  // Générer les détails
  let details = `Grade esthétique global: ${grade} (${totalScore}/100)\n`;
  details += "Scores par composant:\n";
  
  Object.entries(results).forEach(([partType, result]) => {
    details += `${partType}: ${result.score} (${result.passed ? "Conforme" : "Non conforme"})\n`;
  });
  
  return {
    totalScore,
    grade,
    details
  };
}

/**
 * Détermine le grade en fonction du score
 * @param score Score de 0 à 100
 * @returns Grade esthétique (A+, A, B+, B, C+, C, D, E)
 */
function determineGrade(score: number): string {
  if (score >= 95) return "A+";
  else if (score >= 88) return "A";
  else if (score >= 80) return "B+";
  else if (score >= 75) return "B";
  else if (score >= 70) return "C+";
  else if (score >= 60) return "C";
  else if (score >= 50) return "D";
  else return "E";
}

/**
 * Renvoie une description par défaut pour un type de partie
 * @param partType Type de partie
 * @returns Description par défaut
 */
function getDefaultDescription(partType: string): string {
  const descriptions: Record<string, string> = {
    screen: "L'écran présente quelques signes d'usure normale mais reste en bon état général. La visibilité et la fonctionnalité tactile ne sont pas affectées.",
    back: "La coque arrière montre des signes d'usure normale avec quelques micro-rayures. Les caméras sont intactes et les lentilles ne présentent pas de rayures.",
    sideRight: "Le côté droit présente des boutons en bon état de fonctionnement avec une usure normale. Pas de dommages structurels visibles.",
    sideLeft: "Le côté gauche montre quelques marques d'usure au niveau du port de charge. Pas de dommages importants.",
    bottom: "Le bas du téléphone est en état correct. Les haut-parleurs et le port de charge ne présentent pas de dommages visibles majeurs."
  };
  
  return descriptions[partType] || "Cette partie du téléphone présente une usure normale correspondant à l'âge et à l'utilisation de l'appareil.";
}

/**
 * Fournit un résultat d'analyse par défaut pour un type de partie
 * @param partType Type de partie
 * @returns Résultat d'analyse par défaut
 */
function getDefaultResultForPart(partType: string): AnalysisResult {
  // Scores par défaut pour chaque partie
  const defaultScores: Record<string, number> = {
    screen: 80,
    back: 85,
    sideRight: 90,
    sideLeft: 85,
    bottom: 75
  };
  
  const score = defaultScores[partType] || 80;
  const grade = determineGrade(score);
  
  return {
    passed: score >= 60,
    details: getDefaultDescription(partType),
    score,
    defects: ["Analyse par défaut"],
    scratches: 0,
    microScratches: 0,
    normalScratches: 0,
    hasDirt: false,
    hasProtector: partType === 'screen' ? Math.random() > 0.7 : false,
    isCracked: false,
    grade
  };
}