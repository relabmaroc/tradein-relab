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

/**
 * Renvoie le prompt adapté au type de test fonctionnel
 * @param testType Type de test fonctionnel
 * @returns Prompt pour l'analyse GPT-4 Vision
 */
function getPromptForTestType(testType: string): string {
  const prompts: Record<string, string> = {
    'Écran': "Analysez cette image d'un test d'écran de téléphone. L'écran affiche-t-il correctement du contenu sans lignes, pixels morts ou distorsions ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Boutons': "Analysez cette image d'un test des boutons d'un téléphone. Les boutons semblent-ils fonctionner correctement (pressés, allumés, réactifs) ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Touch': "Analysez cette image d'un test tactile d'un téléphone. L'écran tactile répond-il correctement aux interactions ? Voyez-vous des points tactiles qui s'affichent correctement ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Caméra': "Analysez cette image d'un test de caméra de téléphone. La caméra fonctionne-t-elle correctement ? L'image est-elle claire et non déformée ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Haut-parleur': "Analysez cette image d'un test de haut-parleur de téléphone. Pouvez-vous voir une visualisation sonore qui indique que le haut-parleur fonctionne ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Microphone': "Analysez cette image d'un test de microphone de téléphone. Pouvez-vous voir une visualisation qui montre que le microphone capte du son ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Batterie': "Analysez cette image d'un test de batterie de téléphone. L'état de la batterie semble-t-il bon (niveau de charge, santé) ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Wifi': "Analysez cette image d'un test Wi-Fi de téléphone. Le Wi-Fi semble-t-il fonctionner correctement (connecté, bonne force de signal) ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Bluetooth': "Analysez cette image d'un test Bluetooth de téléphone. Le Bluetooth semble-t-il fonctionner correctement (activé, appareil détecté) ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'GPS': "Analysez cette image d'un test GPS de téléphone. Le GPS semble-t-il fonctionner correctement (localisation affichée, précision) ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}",
    
    'Capteurs': "Analysez cette image d'un test des capteurs de téléphone. Les capteurs (accéléromètre, gyroscope, etc.) semblent-ils fonctionner correctement ? Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}"
  };
  
  return prompts[testType] || "Analysez cette image de test d'un téléphone et déterminez si le test est réussi. Répondez avec un JSON contenant {passed: boolean, confidence: number entre 0 et 1, details: string}";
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
