import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from "@google/generative-ai";
import fs from "fs";
import path from "path";

// Fonction pour initialiser l'API Google Generative AI avec une clé
function initializeGeminiAPI(apiKey: string) {
  if (!apiKey) {
    throw new Error("Clé API Gemini non fournie");
  }
  return new GoogleGenerativeAI(apiKey);
}

// Configuration de sécurité pour Gemini
const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH,
  },
];

/**
 * Convertit une image en base64 pour l'API Gemini
 */
function convertImageToBase64(imagePath: string): string {
  try {
    const imageFile = fs.readFileSync(imagePath);
    return imageFile.toString("base64");
  } catch (error) {
    console.error("Erreur lors de la conversion de l'image en base64:", error);
    throw new Error("Impossible de lire le fichier image");
  }
}

/**
 * Analyse une image de téléphone avec Gemini et retourne les résultats d'analyse
 */
export async function analyzePhoneImageWithGemini(
  imagePath: string,
  partType: string,
  apiKey?: string
): Promise<any> {
  // Vérifier si une clé API est fournie
  if (!apiKey) {
    return {
      partType,
      success: false,
      error: "Clé API Gemini non fournie"
    };
  }

  try {
    // Initialiser l'API Gemini avec la clé fournie
    const genAI = initializeGeminiAPI(apiKey);
    
    // Convertir l'image en format base64
    const base64Image = convertImageToBase64(imagePath);
    
    // Sélectionner le modèle approprié pour l'analyse d'image
    const model = genAI.getGenerativeModel({
      model: "gemini-pro-vision",
      safetySettings,
    });

    // Créer un prompt spécifique au type de partie de téléphone
    const prompt = createPromptForPhonePart(partType);
    
    // Préparer les données de l'image pour l'API
    const imageData = {
      inlineData: {
        data: base64Image,
        mimeType: "image/jpeg", // ou "image/png" selon le format
      },
    };

    // Générer la réponse de Gemini
    const result = await model.generateContent([prompt, imageData]);
    const response = await result.response;
    const text = response.text();
    
    // Essayer de parser la réponse en JSON
    try {
      // Chercher du texte JSON dans la réponse
      const jsonMatch = text.match(/```json([\s\S]*?)```/) || 
                        text.match(/{[\s\S]*?}/);
      
      if (jsonMatch) {
        const jsonText = jsonMatch[1] ? jsonMatch[1].trim() : jsonMatch[0].trim();
        return JSON.parse(jsonText);
      } else {
        // Si le format n'est pas correct, créer une structure de base
        return {
          partType,
          success: false,
          error: "Réponse non structurée en JSON",
          rawText: text
        };
      }
    } catch (parseError) {
      console.error("Erreur de parsing JSON:", parseError);
      return {
        partType,
        success: false,
        error: "Impossible de parser la réponse JSON",
        rawText: text
      };
    }
  } catch (error) {
    console.error("Erreur lors de l'analyse avec Gemini:", error);
    return {
      partType,
      success: false,
      error: `Erreur lors de l'analyse: ${error.message}`
    };
  }
}

/**
 * Crée un prompt spécifique selon le type de partie du téléphone
 */
function createPromptForPhonePart(partType: string): string {
  const basePrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image d'un ${getPartTypeDescription(partType)} de téléphone mobile et évalue son état selon les critères suivants:

1. Recherche de rayures (micros et normales)
2. Présence de saleté ou poussière
3. Présence de fissures ou impacts
4. État général et apparence

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "${partType}",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDirt": (true/false),
  "isCracked": (true/false),
  "hasProtector": (true/false, uniquement pour l'écran),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Assure-toi de fournir uniquement une réponse JSON valide, sans texte supplémentaire.`;

  // Ajouter des instructions spécifiques selon le type de partie
  switch (partType) {
    case "screen":
      return basePrompt + `\n\nAttention particulière: Vérifie si l'écran présente des rayures dans les coins, notamment le coin inférieur droit. Indique si un film protecteur est présent, et si l'écran est allumé ou éteint dans la photo.`;
    
    case "back":
      return basePrompt + `\n\nAttention particulière: Examine l'état des caméras et vérifie la présence d'oxydation. Si des rayures sont présentes sur les objectifs des caméras, ajoute "hasCameraScratches": true au JSON et inclus "Rayures sur caméras" dans la liste des défauts.`;
    
    case "sideRight":
    case "sideLeft":
      return basePrompt + `\n\nAttention particulière: Vérifie l'état des boutons et des ports. Si les boutons présentent une usure excessive, ajoute "buttonWear": true au JSON et inclus "Usure des boutons" dans la liste des défauts.`;
    
    case "bottom":
      return basePrompt + `\n\nAttention particulière: Examine l'état du port de charge et des haut-parleurs. Si le port est encrassé, précise-le et ajoute "portDamage": true si le port semble endommagé.`;
    
    default:
      return basePrompt;
  }
}

/**
 * Obtient une description du type de partie
 */
function getPartTypeDescription(partType: string): string {
  switch (partType) {
    case "screen": return "écran";
    case "back": return "dos/coque arrière";
    case "sideRight": return "côté droit";
    case "sideLeft": return "côté gauche";
    case "bottom": return "bas";
    default: return partType;
  }
}