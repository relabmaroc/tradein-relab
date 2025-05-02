/**
 * Utilitaire de détection d'objets pour la reconnaissance des appareils
 * 
 * Ce module fournit des fonctions pour détecter automatiquement un écran
 * et d'autres parties d'un téléphone mobile dans une image.
 */

// Types de détection
export type DetectionType = 'screen' | 'back' | 'side' | 'bottom' | 'unknown';
export type DetectionResult = {
  detected: boolean;
  type: DetectionType;
  confidence: number;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  feedback?: string;
};

/**
 * Simuler la détection de téléphone dans une image
 * Note: Dans une version de production, ceci utiliserait un modèle d'IA
 * comme TensorFlow.js ou une API d'IA comme OpenAI Vision
 */
export async function detectDeviceInImage(
  imageData: string | HTMLCanvasElement,
  expectedType: DetectionType
): Promise<DetectionResult> {
  return new Promise((resolve) => {
    // Simuler un délai de traitement
    setTimeout(() => {
      // Dans une application réelle, nous enverrions l'image à un modèle ou une API
      // et recevions les résultats de détection
      
      // Obtenir un canvas si nous avons reçu une chaîne base64
      let canvas: HTMLCanvasElement;
      if (typeof imageData === 'string') {
        // Créer un canvas temporaire pour l'analyse
        canvas = document.createElement('canvas');
        const img = new Image();
        img.onload = () => {
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
          }
        };
        // Convertir une chaîne base64 en image
        img.src = imageData.startsWith('data:') ? imageData : `data:image/jpeg;base64,${imageData}`;
      } else {
        canvas = imageData;
      }
      
      // Pour la démo, on simule une vraie détection (dans un vrai cas, on utiliserait TensorFlow.js ou une API vision)
      // En mode démo, on ne fait aucune détection automatique en fait
      const deviceDetected = false;
      
      // Pour cette démonstration, nous désactivons complètement la détection automatique
      // et exigeons que l'utilisateur prenne des photos manuellement
      const isDetected = false;
      
      // Calculer une position aléatoire pour la boîte englobante
      const boundingBox = {
        x: Math.random() * 0.3 + 0.2, // Entre 20% et 50% de la largeur
        y: Math.random() * 0.3 + 0.2, // Entre 20% et 50% de la hauteur
        width: Math.random() * 0.3 + 0.4, // Entre 40% et 70% de la largeur
        height: Math.random() * 0.3 + 0.4 // Entre 40% et 70% de la hauteur
      };
      
      // Feedback basé sur l'attendu vs détecté
      let feedback = '';
      if (!isDetected) {
        feedback = getFeedbackForMissedDetection(expectedType);
      }
      
      // Le niveau de confiance est beaucoup plus bas si aucun appareil n'est détecté
      const confidence = isDetected ? 
                        Math.random() * 0.15 + 0.85 :  // 85-100% si détecté
                        Math.random() * 0.2;           // 0-20% sinon
      
      resolve({
        detected: isDetected,
        type: isDetected ? expectedType : 'unknown',
        confidence: confidence, 
        boundingBox: isDetected ? boundingBox : undefined,
        feedback
      });
    }, 500); // Simuler un délai de 500ms
  });
}

/**
 * Obtenir un message de feedback adapté quand la détection échoue
 */
function getFeedbackForMissedDetection(expectedType: DetectionType): string {
  switch (expectedType) {
    case 'screen':
      return "L'écran du téléphone n'est pas clairement visible. IMPORTANT: Assurez-vous que l'écran est ÉTEINT pour que les rayures soient visibles et que la photo est prise avec un bon éclairage ambiant, sans reflets directs.";
    case 'back':
      return "La coque arrière n'est pas bien visible. Assurez-vous que tout le dos est dans le cadre et bien éclairé.";
    case 'side':
      return "Le côté du téléphone n'est pas bien visible. Assurez-vous que les boutons sont clairement visibles.";
    case 'bottom':
      return "Le bas du téléphone n'est pas bien visible. Assurez-vous que le port de charge est visible et bien centré.";
    default:
      return "L'objet attendu n'est pas détecté. Veuillez reprendre la photo en suivant les instructions.";
  }
}

/**
 * Détecter si un élément est dans un cadre spécifique
 * Utilise des heuristiques basiques de couleur et de forme
 */
export function isDeviceInFrame(
  canvas: HTMLCanvasElement,
  expectedType: DetectionType
): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  
  // Obtenir les données de l'image du canvas
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  let brightPixels = 0;
  let darkPixels = 0;
  let totalPixels = canvas.width * canvas.height;
  
  // Parcourir les pixels pour compter les pixels clairs et sombres
  for (let i = 0; i < data.length; i += 4) {
    // Calculer la luminosité (0-255)
    const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
    
    if (brightness > 180) brightPixels++;
    if (brightness < 50) darkPixels++;
  }
  
  // Calculer les ratios
  const brightRatio = brightPixels / totalPixels;
  const darkRatio = darkPixels / totalPixels;
  
  // Appliquer différentes heuristiques selon le type attendu
  switch (expectedType) {
    case 'screen':
      // Un écran éteint devrait être plus sombre et pourrait avoir des reflets
      // Nous recherchons un mélange de pixels sombres avec une petite quantité de reflets brillants
      return darkRatio > 0.3 && brightRatio < 0.3;
    case 'back':
      // La coque arrière a généralement un contraste modéré
      return brightRatio > 0.1 && darkRatio < 0.4;
    case 'side':
    case 'bottom':
      // Les côtés et le bas ont généralement plus de zones sombres
      return darkRatio > 0.1;
    default:
      return false;
  }
}

/**
 * Fonction pour analyser une image et déterminer si elle est de bonne qualité
 */
export function analyzeImageQuality(canvas: HTMLCanvasElement): {
  isGoodQuality: boolean;
  brightness: number;
  sharpness: number;
  feedback?: string;
} {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { 
      isGoodQuality: false, 
      brightness: 0, 
      sharpness: 0,
      feedback: "Impossible d'analyser l'image"
    };
  }
  
  // Obtenir les données de l'image
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  // Calculer la luminosité moyenne
  let totalBrightness = 0;
  for (let i = 0; i < data.length; i += 4) {
    totalBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
  }
  const brightness = totalBrightness / (data.length / 4);
  const normalizedBrightness = brightness / 255; // 0-1
  
  // Simuler une mesure de netteté
  // Normalement, nous calculerions des métriques comme la variance de Laplacien
  const sharpness = Math.random() * 0.4 + 0.6; // Entre 0.6 et 1.0 pour la démo
  
  // Evaluer la qualité globale
  const isGoodQuality = normalizedBrightness > 0.3 && normalizedBrightness < 0.8 && sharpness > 0.7;
  
  // Générer un feedback
  let feedback = undefined;
  if (!isGoodQuality) {
    if (normalizedBrightness <= 0.3) {
      feedback = "Image trop sombre. Améliorez l'éclairage.";
    } else if (normalizedBrightness >= 0.8) {
      feedback = "Image trop claire. Évitez les reflets et la surexposition.";
    } else if (sharpness <= 0.7) {
      feedback = "Image floue. Stabilisez votre appareil et assurez-vous que l'objet est net.";
    }
  }
  
  return {
    isGoodQuality,
    brightness: normalizedBrightness,
    sharpness,
    feedback
  };
}