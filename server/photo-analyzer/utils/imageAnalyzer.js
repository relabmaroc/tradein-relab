const Jimp = require('jimp');
const fs = require('fs-extra');

/**
 * Analyse une image pour déterminer si elle répond aux critères de qualité requis
 * @param {string} imagePath - Chemin vers le fichier image à analyser
 * @returns {Promise<object>} - Résultat détaillé de l'analyse
 */
async function analyserImage(imagePath) {
  try {
    // Charger l'image avec Jimp
    const image = await Jimp.read(imagePath);
    
    // Extraction des dimensions
    const width = image.getWidth();
    const height = image.getHeight();
    const isValidResolution = width >= 1080 && height >= 1920;

    // Analyse de la netteté (variance Laplacien)
    const sharpnessValue = calculateLaplacianVariance(image);
    const isSharpEnough = sharpnessValue >= 100;
    
    // Analyse de la luminosité
    const brightnessData = analyzeBrightness(image);
    const averageBrightness = brightnessData.average;
    const isValidBrightness = averageBrightness >= 100 && averageBrightness <= 200;
    
    // Analyse des reflets
    const reflectionsData = analyzeReflections(image);
    const hasAcceptableReflections = reflectionsData.percentage <= 10;
    
    // Estimation de la surface occupée par le téléphone
    const coverageData = estimateSubjectCoverage(image);
    const hasGoodCoverage = coverageData.percentage >= 60;
    
    // Détection de flou de mouvement
    const motionBlurData = detectMotionBlur(image);
    
    // Détection de zoom numérique
    const digitalZoomData = detectDigitalZoom(image);
    
    // Analyse de la clarté de l'arrière-plan
    const backgroundData = analyzeBackgroundClarity(image);
    
    // Compilation des résultats
    const resultat = {
      isValid: isValidResolution && isSharpEnough && isValidBrightness && 
               hasAcceptableReflections && hasGoodCoverage && 
               !motionBlurData.detected && !digitalZoomData.detected && 
               backgroundData.valid,
      resolution: {
        width,
        height,
        valid: isValidResolution
      },
      sharpness: {
        value: sharpnessValue,
        valid: isSharpEnough
      },
      brightness: {
        value: averageBrightness,
        valid: isValidBrightness
      },
      reflections: {
        percentage: reflectionsData.percentage,
        valid: hasAcceptableReflections
      },
      subjectCoverage: {
        percentage: coverageData.percentage,
        valid: hasGoodCoverage
      },
      backgroundClarity: {
        valid: backgroundData.valid
      },
      motionBlur: {
        detected: motionBlurData.detected,
        valid: !motionBlurData.detected
      },
      digitalZoom: {
        detected: digitalZoomData.detected,
        valid: !digitalZoomData.detected
      },
      feedback: generateFeedback({
        isValidResolution,
        isSharpEnough,
        isValidBrightness,
        hasAcceptableReflections,
        hasGoodCoverage,
        motionBlurDetected: motionBlurData.detected,
        digitalZoomDetected: digitalZoomData.detected,
        backgroundIsValid: backgroundData.valid
      })
    };
    
    return resultat;
  } catch (error) {
    console.error('Erreur lors de l\'analyse de l\'image:', error);
    throw new Error(`Erreur d'analyse d'image: ${error.message}`);
  }
}

/**
 * Calcule la netteté d'une image en utilisant la variance de Laplacien
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {number} - Score de netteté (plus élevé = plus net)
 */
function calculateLaplacianVariance(image) {
  // Clone de l'image pour ne pas modifier l'original
  const imgGray = image.clone().greyscale();
  
  const width = imgGray.getWidth();
  const height = imgGray.getHeight();
  
  // Masque du filtre de Laplacian
  const laplacianKernel = [
    [0, 1, 0],
    [1, -4, 1],
    [0, 1, 0]
  ];
  
  let sum = 0;
  let count = 0;
  let values = [];
  
  // Parcourt l'image en évitant les bords
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let pixelValue = 0;
      
      // Applique le filtre de Laplacian
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const pixel = Jimp.intToRGBA(imgGray.getPixelColor(x + kx, y + ky));
          pixelValue += pixel.r * laplacianKernel[ky + 1][kx + 1];
        }
      }
      
      values.push(pixelValue * pixelValue);
      sum += pixelValue * pixelValue;
      count++;
    }
  }
  
  // Calcul de la variance (écart-type au carré)
  const mean = sum / count;
  let variance = 0;
  
  for (let val of values) {
    variance += Math.pow(val - mean, 2);
  }
  
  variance /= count;
  
  // Retourne la racine carrée de la variance comme mesure de netteté
  return Math.sqrt(variance);
}

/**
 * Analyse la luminosité d'une image
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {object} - Données de luminosité (min, max, average)
 */
function analyzeBrightness(image) {
  let totalBrightness = 0;
  let minBrightness = 255;
  let maxBrightness = 0;
  let pixelCount = 0;
  
  const width = image.getWidth();
  const height = image.getHeight();
  
  // Échantillonnage pour optimiser les performances sur les grandes images
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 100));
  
  for (let y = 0; y < height; y += sampleStep) {
    for (let x = 0; x < width; x += sampleStep) {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      
      // Calcul de la luminosité en RGB (formule standard)
      const brightness = 0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b;
      
      totalBrightness += brightness;
      minBrightness = Math.min(minBrightness, brightness);
      maxBrightness = Math.max(maxBrightness, brightness);
      pixelCount++;
    }
  }
  
  return {
    min: minBrightness,
    max: maxBrightness,
    average: totalBrightness / pixelCount
  };
}

/**
 * Analyse les reflets dans l'image (pixels très lumineux)
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {object} - Pourcentage de pixels avec reflets
 */
function analyzeReflections(image) {
  let reflectionPixels = 0;
  let totalPixels = 0;
  
  const width = image.getWidth();
  const height = image.getHeight();
  
  // Seuil de luminosité pour considérer un pixel comme réfléchissant
  const threshold = 240;
  
  // Échantillonnage pour optimiser les performances
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 100));
  
  for (let y = 0; y < height; y += sampleStep) {
    for (let x = 0; x < width; x += sampleStep) {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      
      // Un pixel est considéré réfléchissant si R, G et B sont tous élevés
      if (pixel.r > threshold && pixel.g > threshold && pixel.b > threshold) {
        reflectionPixels++;
      }
      
      totalPixels++;
    }
  }
  
  return {
    percentage: (reflectionPixels / totalPixels) * 100
  };
}

/**
 * Estime le pourcentage de l'image occupé par le sujet principal (téléphone)
 * Utilise une détection basique basée sur le contraste des bords
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {object} - Pourcentage estimé occupé par le sujet
 */
function estimateSubjectCoverage(image) {
  // Clone et conversion en niveaux de gris
  const imgGray = image.clone().greyscale();
  
  const width = imgGray.getWidth();
  const height = imgGray.getHeight();
  
  let edgePixels = 0;
  let totalPixels = 0;
  
  // Seuil pour considérer un changement comme un bord
  const edgeThreshold = 30;
  
  // Échantillonnage pour optimiser les performances
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 200));
  
  for (let y = sampleStep; y < height - sampleStep; y += sampleStep) {
    for (let x = sampleStep; x < width - sampleStep; x += sampleStep) {
      const pixelCenter = Jimp.intToRGBA(imgGray.getPixelColor(x, y)).r;
      const pixelLeft = Jimp.intToRGBA(imgGray.getPixelColor(x - sampleStep, y)).r;
      const pixelRight = Jimp.intToRGBA(imgGray.getPixelColor(x + sampleStep, y)).r;
      const pixelTop = Jimp.intToRGBA(imgGray.getPixelColor(x, y - sampleStep)).r;
      const pixelBottom = Jimp.intToRGBA(imgGray.getPixelColor(x, y + sampleStep)).r;
      
      // Calcul du gradient (changement de couleur) dans les 4 directions
      const diffHorizontal = Math.abs(pixelLeft - pixelRight);
      const diffVertical = Math.abs(pixelTop - pixelBottom);
      
      // Si le gradient dépasse le seuil, c'est probablement un bord
      if (diffHorizontal > edgeThreshold || diffVertical > edgeThreshold) {
        edgePixels++;
      }
      
      totalPixels++;
    }
  }
  
  // Estimation simplifiée: plus il y a de bords détectés, plus le téléphone occupe l'image
  // Cette méthode est approximative - une vraie segmentation serait plus précise
  const normalizedEdgeRatio = Math.min(100, Math.max(0, edgePixels / totalPixels * 400));
  
  return {
    percentage: normalizedEdgeRatio
  };
}

/**
 * Détecte la présence de flou de mouvement
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {object} - Indique si un flou de mouvement est détecté
 */
function detectMotionBlur(image) {
  // Analyse des gradients directionnels pour détecter le flou de mouvement
  const blurThreshold = 0.4;
  
  // Clone de l'image pour ne pas modifier l'original
  const imgGray = image.clone().greyscale();
  
  const width = imgGray.getWidth();
  const height = imgGray.getHeight();
  
  let horizontalBlurScore = 0;
  let verticalBlurScore = 0;
  let diagonalBlurScore = 0;
  let sampleCount = 0;
  
  // Échantillonnage pour optimiser les performances
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 100));
  
  for (let y = sampleStep; y < height - sampleStep; y += sampleStep) {
    for (let x = sampleStep; x < width - sampleStep; x += sampleStep) {
      const pixelCenter = Jimp.intToRGBA(imgGray.getPixelColor(x, y)).r;
      
      // Échantillonnage dans différentes directions
      const pixelLeft = Jimp.intToRGBA(imgGray.getPixelColor(x - sampleStep, y)).r;
      const pixelRight = Jimp.intToRGBA(imgGray.getPixelColor(x + sampleStep, y)).r;
      const pixelTop = Jimp.intToRGBA(imgGray.getPixelColor(x, y - sampleStep)).r;
      const pixelBottom = Jimp.intToRGBA(imgGray.getPixelColor(x, y + sampleStep)).r;
      
      // Diagonales
      const pixelTopLeft = Jimp.intToRGBA(imgGray.getPixelColor(x - sampleStep, y - sampleStep)).r;
      const pixelBottomRight = Jimp.intToRGBA(imgGray.getPixelColor(x + sampleStep, y + sampleStep)).r;
      
      // Calcul des différences dans les différentes directions
      const diffHorizontal = Math.abs(pixelLeft - pixelRight);
      const diffVertical = Math.abs(pixelTop - pixelBottom);
      const diffDiagonal = Math.abs(pixelTopLeft - pixelBottomRight);
      
      horizontalBlurScore += diffHorizontal;
      verticalBlurScore += diffVertical;
      diagonalBlurScore += diffDiagonal;
      sampleCount++;
    }
  }
  
  // Normalisation des scores
  horizontalBlurScore /= sampleCount;
  verticalBlurScore /= sampleCount;
  diagonalBlurScore /= sampleCount;
  
  // Calcul du ratio entre les directions (un ratio très faible indique un flou directionnel)
  const hVRatio = horizontalBlurScore / (verticalBlurScore + 0.001);
  const vHRatio = verticalBlurScore / (horizontalBlurScore + 0.001);
  const dHRatio = diagonalBlurScore / (horizontalBlurScore + 0.001);
  const dVRatio = diagonalBlurScore / (verticalBlurScore + 0.001);
  
  // Si un ratio est très petit, cela indique un flou dans une direction spécifique
  const isMotionBlurred = (hVRatio < blurThreshold || vHRatio < blurThreshold || 
                          dHRatio < blurThreshold || dVRatio < blurThreshold);
  
  return {
    detected: isMotionBlurred,
    horizontalBlurScore,
    verticalBlurScore,
    diagonalBlurScore
  };
}

/**
 * Détecte la présence de zoom numérique excessif
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {object} - Indique si un zoom numérique excessif est détecté
 */
function detectDigitalZoom(image) {
  // Recherche de signes de zoom numérique comme le bruit, pixelisation ou lissage excessif
  
  // Clone de l'image pour ne pas modifier l'original
  const imgGray = image.clone().greyscale();
  
  const width = imgGray.getWidth();
  const height = imgGray.getHeight();
  
  let noiseLevel = 0;
  let blockiness = 0;
  let sampleCount = 0;
  
  // Échantillonnage pour optimiser les performances
  const sampleStep = Math.max(1, Math.floor(Math.min(width, height) / 100));
  
  // Seuils pour la détection de zoom numérique
  const noiseLevelThreshold = 2.5;
  const blockinessThreshold = 5;
  
  for (let y = sampleStep; y < height - sampleStep; y += sampleStep) {
    for (let x = sampleStep; x < width - sampleStep; x += sampleStep) {
      // Analyse du bruit local (variation par rapport aux pixels voisins)
      const pixelCenter = Jimp.intToRGBA(imgGray.getPixelColor(x, y)).r;
      
      // Échantillonnage dans la zone voisine
      const pixelLeft = Jimp.intToRGBA(imgGray.getPixelColor(x - sampleStep, y)).r;
      const pixelRight = Jimp.intToRGBA(imgGray.getPixelColor(x + sampleStep, y)).r;
      const pixelTop = Jimp.intToRGBA(imgGray.getPixelColor(x, y - sampleStep)).r;
      const pixelBottom = Jimp.intToRGBA(imgGray.getPixelColor(x, y + sampleStep)).r;
      
      // Calcul des différences locales pour détecter le bruit
      const localNoise = Math.abs(4 * pixelCenter - pixelLeft - pixelRight - pixelTop - pixelBottom);
      noiseLevel += localNoise;
      
      // Détection de blocs (typique du zoom numérique)
      if (x % (sampleStep * 2) === 0 && y % (sampleStep * 2) === 0) {
        const pixelTopLeft = Jimp.intToRGBA(imgGray.getPixelColor(x - sampleStep, y - sampleStep)).r;
        const pixelTopRight = Jimp.intToRGBA(imgGray.getPixelColor(x + sampleStep, y - sampleStep)).r;
        const pixelBottomLeft = Jimp.intToRGBA(imgGray.getPixelColor(x - sampleStep, y + sampleStep)).r;
        const pixelBottomRight = Jimp.intToRGBA(imgGray.getPixelColor(x + sampleStep, y + sampleStep)).r;
        
        // Calcul de l'uniformité dans un bloc 3x3 (trop uniforme = lissage artificiel)
        const blockValues = [pixelCenter, pixelLeft, pixelRight, pixelTop, pixelBottom, 
                           pixelTopLeft, pixelTopRight, pixelBottomLeft, pixelBottomRight];
        
        let maxDiff = 0;
        for (let i = 0; i < blockValues.length; i++) {
          for (let j = i + 1; j < blockValues.length; j++) {
            maxDiff = Math.max(maxDiff, Math.abs(blockValues[i] - blockValues[j]));
          }
        }
        
        // Si le bloc est très uniforme ou trop bruité, cela suggère un zoom numérique
        blockiness += maxDiff < 5 ? 1 : 0;  // Blocs trop lisses (interpolation)
      }
      
      sampleCount++;
    }
  }
  
  // Normalisation des scores
  noiseLevel = noiseLevel / sampleCount;
  blockiness = (blockiness * 100) / (sampleCount / 4);  // Approximation du nombre de blocs analysés
  
  // Détection basée sur les seuils définis
  const isDigitalZoomed = (noiseLevel > noiseLevelThreshold || blockiness > blockinessThreshold);
  
  return {
    detected: isDigitalZoomed,
    noiseLevel,
    blockiness
  };
}

/**
 * Analyse la clarté de l'arrière-plan
 * @param {Jimp} image - Image Jimp à analyser
 * @returns {object} - Indique si l'arrière-plan est clair et neutre
 */
function analyzeBackgroundClarity(image) {
  // Cette fonction est simplifiée et se base sur la variance des couleurs aux bords de l'image
  // Idéalement, l'arrière-plan devrait être uniforme et neutre
  
  const width = image.getWidth();
  const height = image.getHeight();
  
  let colorVariance = 0;
  let sampleCount = 0;
  
  // Échantillonnage aux bords de l'image (où l'arrière-plan est généralement visible)
  const borderWidth = Math.floor(Math.min(width, height) * 0.1);  // 10% des bords
  
  // Collecte des échantillons de couleur aux bords
  let colorSamples = [];
  
  // Bord supérieur
  for (let x = 0; x < width; x += 10) {
    for (let y = 0; y < borderWidth; y += 10) {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      colorSamples.push([pixel.r, pixel.g, pixel.b]);
      sampleCount++;
    }
  }
  
  // Bord inférieur
  for (let x = 0; x < width; x += 10) {
    for (let y = height - borderWidth; y < height; y += 10) {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      colorSamples.push([pixel.r, pixel.g, pixel.b]);
      sampleCount++;
    }
  }
  
  // Bords latéraux (éviter de compter deux fois les coins)
  for (let y = borderWidth; y < height - borderWidth; y += 10) {
    for (let x = 0; x < borderWidth; x += 10) {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      colorSamples.push([pixel.r, pixel.g, pixel.b]);
      sampleCount++;
    }
    
    for (let x = width - borderWidth; x < width; x += 10) {
      const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
      colorSamples.push([pixel.r, pixel.g, pixel.b]);
      sampleCount++;
    }
  }
  
  // Calcul de la couleur moyenne
  let avgR = 0, avgG = 0, avgB = 0;
  
  for (const sample of colorSamples) {
    avgR += sample[0];
    avgG += sample[1];
    avgB += sample[2];
  }
  
  avgR /= sampleCount;
  avgG /= sampleCount;
  avgB /= sampleCount;
  
  // Calcul de la variance (écart des couleurs par rapport à la moyenne)
  let variance = 0;
  
  for (const sample of colorSamples) {
    const rDiff = sample[0] - avgR;
    const gDiff = sample[1] - avgG;
    const bDiff = sample[2] - avgB;
    
    // Variance euclidienne des couleurs
    variance += (rDiff * rDiff + gDiff * gDiff + bDiff * bDiff);
  }
  
  variance /= sampleCount;
  
  // Un arrière-plan neutre devrait avoir une faible variance
  const isBackgroundClear = variance < 1000;  // Seuil empirique
  
  return {
    valid: isBackgroundClear,
    variance
  };
}

/**
 * Génère un message de feedback basé sur les résultats de l'analyse
 * @param {object} results - Résultats de l'analyse
 * @returns {string} - Message de feedback pour l'utilisateur
 */
function generateFeedback(results) {
  let feedback = '';
  
  if (!results.isValidResolution) {
    feedback += 'Résolution insuffisante. Utilisez une caméra avec au moins 1080x1920 pixels. ';
  }
  
  if (!results.isSharpEnough) {
    feedback += 'Image pas assez nette. Touchez l\'écran pour faire la mise au point et évitez de bouger. ';
  }
  
  if (!results.isValidBrightness) {
    feedback += 'Luminosité inadéquate. Assurez-vous d\'avoir un bon éclairage sans reflets excessifs. ';
  }
  
  if (!results.hasAcceptableReflections) {
    feedback += 'Trop de reflets sur l\'image. Évitez les sources de lumière directe. ';
  }
  
  if (!results.hasGoodCoverage) {
    feedback += 'Le téléphone n\'occupe pas assez d\'espace dans l\'image. Rapprochez-vous du sujet. ';
  }
  
  if (results.motionBlurDetected) {
    feedback += 'Flou de mouvement détecté. Stabilisez votre main ou utilisez un support. ';
  }
  
  if (results.digitalZoomDetected) {
    feedback += 'Zoom numérique détecté. Rapprochez-vous du sujet au lieu d\'utiliser le zoom. ';
  }
  
  if (!results.backgroundIsValid) {
    feedback += 'Arrière-plan trop complexe ou non uniforme. Utilisez un fond uni et neutre. ';
  }
  
  if (feedback === '') {
    feedback = 'Image de bonne qualité, conforme à toutes les exigences.';
  }
  
  return feedback;
}

module.exports = {
  analyserImage,
  calculateLaplacianVariance,
  analyzeBrightness,
  analyzeReflections,
  estimateSubjectCoverage,
  detectMotionBlur,
  detectDigitalZoom,
  analyzeBackgroundClarity
};