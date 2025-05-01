/**
 * Utility pour analyser la qualité des images capturées
 */

/**
 * Analyse la luminosité d'une image
 * @param imageData Les données de l'image (typiquement d'un canvas)
 * @returns Un score de luminosité entre 0 et 1
 */
export function analyzeBrightness(imageData: ImageData): number {
  const data = imageData.data;
  let totalBrightness = 0;
  
  // Parcourir tous les pixels (4 valeurs par pixel: r, g, b, a)
  for (let i = 0; i < data.length; i += 4) {
    // Formule standard pour la luminosité perçue
    // 0.299*R + 0.587*G + 0.114*B
    const brightness = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    totalBrightness += brightness;
  }
  
  // Retourne la luminosité moyenne
  return totalBrightness / (data.length / 4);
}

/**
 * Analyse le flou d'une image en utilisant la détection de bords
 * @param imageData Les données de l'image
 * @returns Une estimation du flou entre 0 et 1 (0 = très net, 1 = très flou)
 */
export function analyzeBlurriness(imageData: ImageData): number {
  const width = imageData.width;
  const height = imageData.height;
  const data = imageData.data;
  let totalVariation = 0;
  
  // Parcourir l'image pixel par pixel (en sautant les bords)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      
      // Calculer l'indice des pixels adjacents
      const idxLeft = (y * width + (x - 1)) * 4;
      const idxRight = (y * width + (x + 1)) * 4;
      const idxUp = ((y - 1) * width + x) * 4;
      const idxDown = ((y + 1) * width + x) * 4;
      
      // Calculer les différences pour les 3 canaux (R, G, B)
      for (let c = 0; c < 3; c++) {
        const pixelVal = data[idx + c];
        const diffX = Math.abs(data[idxLeft + c] - data[idxRight + c]);
        const diffY = Math.abs(data[idxUp + c] - data[idxDown + c]);
        
        // Ajouter la variation de ce pixel
        totalVariation += diffX + diffY;
      }
    }
  }
  
  // Normaliser la variation (plus la variation est grande, moins l'image est floue)
  const maxVariation = (width - 2) * (height - 2) * 6 * 255; // Variation maximale théorique
  const sharpness = totalVariation / maxVariation;
  
  // Inversion: 0 = très net, 1 = très flou
  return 1 - Math.min(1, sharpness * 5); // Multiplier par 5 pour amplifier les différences
}

/**
 * Vérifie si l'image est de bonne qualité
 * @param imageData Les données de l'image
 * @returns Un objet avec les résultats de l'analyse et des conseils
 */
export function analyzeImageQuality(imageData: ImageData): {
  isGoodQuality: boolean;
  brightness: number;
  blurriness: number;
  brightnessFeedback: string;
  blurrinessFeedback: string;
} {
  const brightness = analyzeBrightness(imageData);
  const blurriness = analyzeBlurriness(imageData);
  
  // Déterminer les seuils
  const isBrightnessOK = brightness > 0.4 && brightness < 0.8;
  const isSharpnessOK = blurriness < 0.6;
  
  // Créer des feedbacks appropriés
  let brightnessFeedback = '';
  if (brightness < 0.4) {
    brightnessFeedback = 'Image trop sombre. Ajoutez plus de lumière.';
  } else if (brightness > 0.8) {
    brightnessFeedback = 'Image trop lumineuse. Évitez les reflets directs.';
  } else {
    brightnessFeedback = 'Luminosité optimale.';
  }
  
  let blurrinessFeedback = '';
  if (blurriness > 0.8) {
    blurrinessFeedback = 'Image très floue. Tenez l\'appareil stable.';
  } else if (blurriness > 0.6) {
    blurrinessFeedback = 'Image légèrement floue. Stabilisez votre prise.';
  } else {
    blurrinessFeedback = 'Netteté satisfaisante.';
  }
  
  return {
    isGoodQuality: isBrightnessOK && isSharpnessOK,
    brightness,
    blurriness,
    brightnessFeedback,
    blurrinessFeedback
  };
}