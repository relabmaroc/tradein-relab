import OpenAI from "openai";

// Check if the API key is available
const hasApiKey = !!process.env.OPENAI_API_KEY;

// Initialize OpenAI only if API key is available
let openai: OpenAI | null = null;
try {
  if (hasApiKey) {
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  } else {
    console.warn("OpenAI API key is not provided. AI features will be disabled.");
  }
} catch (error) {
  console.error("Error initializing OpenAI client:", error);
  openai = null;
}

// Types for diagnostic test analysis
export interface FunctionalTestResult {
  status: 'success' | 'failure' | 'pending';
  confidence: number;
  details: string;
}

/**
 * Analyse une image de test fonctionnel avec GPT-4 Vision
 * @param base64Image Image encodée en base64
 * @param testType Type de test fonctionnel (écran, boutons, etc.)
 * @returns Résultat de l'analyse
 */
export async function analyzeFunctionalTest(base64Image: string, testType: string): Promise<FunctionalTestResult> {
  // Si l'API OpenAI n'est pas disponible, retourner des valeurs par défaut
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for functional test analysis");
    return {
      status: 'pending',
      confidence: 0,
      details: "Analyse IA indisponible. Inspection manuelle requise."
    };
  }

  try {
    // Obtenir le prompt adapté au type de test
    const promptData = getPromptForTestType(testType);
    
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `Vous êtes un expert en analyse de tests fonctionnels pour appareils mobiles. 
          Analysez l'image et déterminez si le test est réussi ou échoué.
          Votre réponse doit être un objet JSON structuré avec les champs suivants:
          {
            "passed": boolean,
            "confidence": nombre entre 0 et 1,
            "details": string décrivant les résultats,
            "checkpoints": {
              "${promptData.checkpoints[0]}": boolean,
              "${promptData.checkpoints[1]}": boolean,
              "${promptData.checkpoints[2]}": boolean,
              // ...autres points de vérification
            }
          }`
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: promptData.prompt
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ],
        },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Récupérer les détails des checkpoints spécifiques validés ou non
    const checkpointDetails = result.checkpoints 
      ? Object.entries(result.checkpoints)
        .map(([key, value]) => `${value ? '✓' : '✗'} ${key}`)
        .join('\n')
      : '';
    
    const detailsWithCheckpoints = checkpointDetails 
      ? `${result.details || ''}\n\nDétails des vérifications:\n${checkpointDetails}`
      : result.details || '';
    
    return {
      status: result.passed ? 'success' : 'failure',
      confidence: result.confidence || 0.7,
      details: detailsWithCheckpoints
    };
  } catch (error) {
    console.error("Erreur lors de l'analyse du test fonctionnel:", error);
    return {
      status: 'pending',
      confidence: 0,
      details: "Erreur d'analyse. Veuillez réessayer."
    };
  }
}

interface PromptData {
  prompt: string;
  checkpoints: string[];
}

/**
 * Renvoie le prompt adapté au type de test fonctionnel
 * @param testType Type de test fonctionnel
 * @returns Données de prompt pour l'analyse GPT-4 Vision
 */
function getPromptForTestType(testType: string): PromptData {
  const testPrompts: Record<string, PromptData> = {
    'Écran': {
      prompt: "Analysez cette image d'un test d'écran de téléphone. Examinez attentivement la qualité d'affichage, les couleurs, la luminosité et détectez tout défaut visuel potentiel.",
      checkpoints: [
        "Absence de lignes ou pixels morts",
        "Affichage des couleurs correct",
        "Luminosité uniforme",
        "Pas de distorsions visibles"
      ]
    },
    
    'Boutons': {
      prompt: "Analysez cette image d'un test des boutons du téléphone. Déterminez si les boutons physiques répondent correctement aux interactions.",
      checkpoints: [
        "Boutons correctement éclairés/mis en évidence",
        "Position des boutons normale",
        "Interface indiquant une réponse aux pressions",
        "Pas de boutons manquants ou endommagés"
      ]
    },
    
    'Touch': {
      prompt: "Analysez cette image d'un test tactile d'un téléphone. Évaluez si l'écran répond correctement aux interactions tactiles.",
      checkpoints: [
        "Points de toucher correctement détectés",
        "Réponse tactile sur toute la surface",
        "Précision du suivi tactile",
        "Pas de zones mortes/non réactives"
      ]
    },
    
    'Caméra': {
      prompt: "Analysez cette image d'un test de caméra de téléphone. Évaluez la qualité de l'image capturée par la caméra.",
      checkpoints: [
        "Image nette et claire",
        "Couleurs précises",
        "Pas de déformations/artefacts",
        "Exposition correcte"
      ]
    },
    
    'Haut-parleur': {
      prompt: "Analysez cette image d'un test de haut-parleur de téléphone. Examinez la visualisation sonore qui indique si le haut-parleur fonctionne.",
      checkpoints: [
        "Visualisation d'ondes sonores visible",
        "Indicateurs de volume actifs",
        "Interface montrant une réponse au son",
        "Pas d'erreurs ou dysfonctionnements affichés"
      ]
    },
    
    'Microphone': {
      prompt: "Analysez cette image d'un test de microphone de téléphone. Examinez la visualisation qui montre si le microphone capte correctement le son.",
      checkpoints: [
        "Visualisation de la captation audio visible",
        "Niveaux d'entrée audio détectables",
        "Interface montrant une réponse à la voix/au son",
        "Pas d'erreurs ou dysfonctionnements affichés"
      ]
    },
    
    'Batterie': {
      prompt: "Analysez cette image d'un test de batterie de téléphone. Évaluez l'état de santé de la batterie.",
      checkpoints: [
        "Niveau de charge visible",
        "Santé de la batterie indiquée",
        "Pas d'avertissements de batterie",
        "Information de charge/décharge normale"
      ]
    },
    
    'Wifi': {
      prompt: "Analysez cette image d'un test Wi-Fi de téléphone. Déterminez si la connectivité Wi-Fi fonctionne correctement.",
      checkpoints: [
        "Symbole Wi-Fi actif/connecté",
        "Force du signal suffisante",
        "Absence de messages d'erreur",
        "Connexion établie"
      ]
    },
    
    'Bluetooth': {
      prompt: "Analysez cette image d'un test Bluetooth de téléphone. Déterminez si la connectivité Bluetooth fonctionne correctement.",
      checkpoints: [
        "Bluetooth activé",
        "Appareil(s) détecté(s)",
        "Absence de messages d'erreur",
        "Interface montrant une connexion possible"
      ]
    },
    
    'GPS': {
      prompt: "Analysez cette image d'un test GPS de téléphone. Déterminez si le GPS fonctionne correctement.",
      checkpoints: [
        "Localisation affichée",
        "Précision acceptable",
        "Satellites détectés",
        "Pas d'erreurs de positionnement"
      ]
    },
    
    'Capteurs': {
      prompt: "Analysez cette image d'un test des capteurs de téléphone. Évaluez si les capteurs (accéléromètre, gyroscope, etc.) fonctionnent correctement.",
      checkpoints: [
        "Données des capteurs visibles",
        "Réponse aux mouvements/rotations",
        "Calibration correcte",
        "Pas d'erreurs de capteurs affichées"
      ]
    }
  };
  
  // Si le type de test est inconnu, retourner un prompt par défaut
  return testPrompts[testType] || {
    prompt: "Analysez cette image de test d'un téléphone et déterminez si le test est réussi.",
    checkpoints: [
      "Fonctionnalité correcte",
      "Absence d'erreurs",
      "Interface réactive",
      "Valeurs normales affichées"
    ]
  };
}

// Generate device description from OCR results
export async function generateDeviceDescription(ocrText: string): Promise<string> {
  // If OpenAI is not available, return a basic description
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for device description");
    // Extract basic info from OCR text
    const modelMatch = ocrText.match(/model:?\s*([a-z0-9\s-]+)/i);
    const deviceModel = modelMatch ? modelMatch[1].trim() : "Unknown device";
    return `${deviceModel} submitted for trade-in evaluation. Further details will be provided during in-person assessment.`;
  }

  try {
    const prompt = `
      Please analyze the following text extracted from a device trade-in document and provide a concise,
      professional summary of the device, highlighting key specifications and condition.
      
      Extracted text:
      "${ocrText}"
      
      Please format your response as a brief, 2-3 sentence summary.
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
    });

    return response.choices[0].message.content || "No summary available";
  } catch (error) {
    console.error("Error generating device description:", error);
    return "Unable to generate device description at this time.";
  }
}

// Analyze device condition from image
export async function analyzeDeviceCondition(base64Image: string): Promise<{
  condition: string;
  issues: string[];
  score: number;
}> {
  // If OpenAI is not available, return default values
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for device condition analysis");
    return {
      condition: "Good",
      issues: ["Manual inspection required"],
      score: 7
    };
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content:
            "You are an expert in evaluating device conditions for trade-ins. Analyze the image and provide a detailed assessment of the device's physical condition. Respond with JSON in this format: { 'condition': 'Excellent|Good|Fair|Poor', 'issues': ['issue1', 'issue2', ...], 'score': number from 0-10 }"
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Please analyze this device image and assess its condition for trade-in evaluation."
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ],
        },
      ],
      response_format: { type: "json_object" },
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    return {
      condition: result.condition || "Good",
      issues: result.issues || [],
      score: result.score || 7,
    };
  } catch (error) {
    console.error("Error analyzing device condition:", error);
    return {
      condition: "Good",
      issues: ["Error analyzing image, manual inspection required"],
      score: 7,
    };
  }
}

/**
 * Détecte automatiquement le type de test à partir d'une image
 * @param base64Image Image encodée en base64
 * @returns Type de test détecté, correspondant à une clé dans l'objet testPrompts (ou null si échec)
 */
export async function detectTestType(base64Image: string): Promise<string | null> {
  // Si l'API OpenAI n'est pas disponible, retourner null
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, cannot detect test type");
    return null;
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `Vous êtes un expert en analyse d'images de tests fonctionnels pour appareils mobiles.
          Analysez l'image et déterminez de quel type de test il s'agit parmi les options suivantes :
          - Écran (test d'affichage ou de couleurs)
          - Boutons (test des boutons physiques)
          - Touch (test de l'écran tactile)
          - Caméra (test de la caméra avant ou arrière)
          - Haut-parleur (test du son)
          - Microphone (test de la captation audio)
          - Batterie (test de l'état de la batterie)
          - Wifi (test de la connectivité wifi)
          - Bluetooth (test de la connectivité bluetooth)
          - GPS (test de géolocalisation)
          - Capteurs (test d'accéléromètre, gyroscope, etc.)
          
          Répondez avec uniquement le nom du test, sans explications supplémentaires.`
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Quel type de test montre cette image ?"
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ],
        },
      ]
    });

    // Récupérer uniquement le type de test mentionné dans la réponse
    const detectedType = response.choices[0].message.content?.trim() || "";
    
    // Vérifier que le type détecté correspond à un des types connus
    const knownTypes = Object.keys(getTestTypePrompts());
    for (const type of knownTypes) {
      if (detectedType.includes(type)) {
        return type;
      }
    }
    
    // Si le type n'est pas reconnu mais qu'on a une réponse
    if (detectedType) {
      console.log(`Type de test non reconnu: ${detectedType}`);
      return detectedType;
    }
    
    return null;
  } catch (error) {
    console.error("Erreur lors de la détection du type de test:", error);
    return null;
  }
}

/**
 * Renvoie l'objet contenant tous les types de tests et leurs prompts
 */
function getTestTypePrompts(): Record<string, PromptData> {
  return {
    'Écran': {
      prompt: "Analysez cette image d'un test d'écran de téléphone. Examinez attentivement la qualité d'affichage, les couleurs, la luminosité et détectez tout défaut visuel potentiel.",
      checkpoints: [
        "Absence de lignes ou pixels morts",
        "Affichage des couleurs correct",
        "Luminosité uniforme",
        "Pas de distorsions visibles"
      ]
    },
    
    'Boutons': {
      prompt: "Analysez cette image d'un test des boutons du téléphone. Déterminez si les boutons physiques répondent correctement aux interactions.",
      checkpoints: [
        "Boutons correctement éclairés/mis en évidence",
        "Position des boutons normale",
        "Interface indiquant une réponse aux pressions",
        "Pas de boutons manquants ou endommagés"
      ]
    },
    
    'Touch': {
      prompt: "Analysez cette image d'un test tactile d'un téléphone. Évaluez si l'écran répond correctement aux interactions tactiles.",
      checkpoints: [
        "Points de toucher correctement détectés",
        "Réponse tactile sur toute la surface",
        "Précision du suivi tactile",
        "Pas de zones mortes/non réactives"
      ]
    },
    
    'Caméra': {
      prompt: "Analysez cette image d'un test de caméra de téléphone. Évaluez la qualité de l'image capturée par la caméra.",
      checkpoints: [
        "Image nette et claire",
        "Couleurs précises",
        "Pas de déformations/artefacts",
        "Exposition correcte"
      ]
    },
    
    'Haut-parleur': {
      prompt: "Analysez cette image d'un test de haut-parleur de téléphone. Examinez la visualisation sonore qui indique si le haut-parleur fonctionne.",
      checkpoints: [
        "Visualisation d'ondes sonores visible",
        "Indicateurs de volume actifs",
        "Interface montrant une réponse au son",
        "Pas d'erreurs ou dysfonctionnements affichés"
      ]
    },
    
    'Microphone': {
      prompt: "Analysez cette image d'un test de microphone de téléphone. Examinez la visualisation qui montre si le microphone capte correctement le son.",
      checkpoints: [
        "Visualisation de la captation audio visible",
        "Niveaux d'entrée audio détectables",
        "Interface montrant une réponse à la voix/au son",
        "Pas d'erreurs ou dysfonctionnements affichés"
      ]
    },
    
    'Batterie': {
      prompt: "Analysez cette image d'un test de batterie de téléphone. Évaluez l'état de santé de la batterie.",
      checkpoints: [
        "Niveau de charge visible",
        "Santé de la batterie indiquée",
        "Pas d'avertissements de batterie",
        "Information de charge/décharge normale"
      ]
    },
    
    'Wifi': {
      prompt: "Analysez cette image d'un test Wi-Fi de téléphone. Déterminez si la connectivité Wi-Fi fonctionne correctement.",
      checkpoints: [
        "Symbole Wi-Fi actif/connecté",
        "Force du signal suffisante",
        "Absence de messages d'erreur",
        "Connexion établie"
      ]
    },
    
    'Bluetooth': {
      prompt: "Analysez cette image d'un test Bluetooth de téléphone. Déterminez si la connectivité Bluetooth fonctionne correctement.",
      checkpoints: [
        "Bluetooth activé",
        "Appareil(s) détecté(s)",
        "Absence de messages d'erreur",
        "Interface montrant une connexion possible"
      ]
    },
    
    'GPS': {
      prompt: "Analysez cette image d'un test GPS de téléphone. Déterminez si le GPS fonctionne correctement.",
      checkpoints: [
        "Localisation affichée",
        "Précision acceptable",
        "Satellites détectés",
        "Pas d'erreurs de positionnement"
      ]
    },
    
    'Capteurs': {
      prompt: "Analysez cette image d'un test des capteurs de téléphone. Évaluez si les capteurs (accéléromètre, gyroscope, etc.) fonctionnent correctement.",
      checkpoints: [
        "Données des capteurs visibles",
        "Réponse aux mouvements/rotations",
        "Calibration correcte",
        "Pas d'erreurs de capteurs affichées"
      ]
    }
  };
}

// Calculate trade-in value using AI or fallback to estimation
export async function calculateTradeInValue(deviceInfo: any, conditionScore: number): Promise<number> {
  // If OpenAI is not available, use a simple estimation formula
  if (!hasApiKey || !openai) {
    console.log("OpenAI API not available, using fallback for trade-in value calculation");
    
    // Simple valuation based on device type and condition
    let baseValue = 0;
    const deviceType = (deviceInfo.deviceType || "").toLowerCase();
    const deviceModel = (deviceInfo.deviceModel || "").toLowerCase();
    
    if (deviceType.includes("phone") || deviceModel.includes("phone") || deviceModel.includes("iphone")) {
      baseValue = 300;
    } else if (deviceType.includes("laptop") || deviceModel.includes("macbook") || deviceModel.includes("thinkpad")) {
      baseValue = 500;
    } else if (deviceType.includes("tablet") || deviceModel.includes("ipad") || deviceModel.includes("galaxy tab")) {
      baseValue = 200;
    } else {
      baseValue = 150;
    }
    
    // Adjust for condition (0-10 scale)
    const conditionMultiplier = 0.5 + (conditionScore / 20); // Range 0.5 to 1.0
    
    return Math.round(baseValue * conditionMultiplier);
  }

  try {
    const prompt = `
      As an expert in device valuation for trade-ins, please calculate a fair trade-in value for the following device:
      
      Device Type: ${deviceInfo.deviceType}
      Device Model: ${deviceInfo.deviceModel}
      Condition Score (0-10): ${conditionScore}
      Specifications: ${JSON.stringify(deviceInfo.specifications)}
      
      Please respond only with a numeric value in USD without any formatting (e.g., 850).
    `;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
    });

    // Extract numeric value from response
    const valueText = response.choices[0].message.content?.trim() || "0";
    const numericValue = parseFloat(valueText.replace(/[^0-9.]/g, ""));
    
    return isNaN(numericValue) ? 0 : numericValue;
  } catch (error) {
    console.error("Error calculating trade-in value:", error);
    return 0;
  }
}
