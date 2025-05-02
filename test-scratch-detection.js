import OpenAI from "openai";
import fs from "fs";
import path from "path";

/**
 * Script de test pour améliorer la détection des rayures sur les écrans
 * Ce script permet de tester différentes méthodes de détection et prompts
 */
async function testScratchDetection() {
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    
    // Charger une image d'écran qui a des rayures (on va utiliser un exemple qu'on a)
    const testImagePath = path.join(process.cwd(), "test_images/u123_ecran_blanc.jpg");
    let base64Image;
    
    try {
      const imageBuffer = fs.readFileSync(testImagePath);
      base64Image = imageBuffer.toString('base64');
      console.log(`Image chargée: ${testImagePath}`);
    } catch (error) {
      console.error(`Erreur de chargement d'image:`, error);
      return;
    }
    
    // Tester avec un prompt amélioré pour la détection de rayures
    const improvedPrompt = `
    Je suis un expert en évaluation esthétique d'écrans de téléphones mobiles et j'ai besoin de ton aide pour détecter toutes les rayures présentes.
    
    CRITIQUE - Instructions spécifiques pour la détection des rayures:
    1. Observe attentivement l'image en divisant virtuellement l'écran en 9 zones (3×3)
    2. Pour chaque zone, examine sous différents angles virtuels
    3. Identifie deux types de rayures:
       - Micro-rayures: très fines, visibles sous certains angles ou éclairages, souvent superficielles
       - Rayures normales: clairement visibles, se sentiraient au toucher, plus profondes
    
    IMPORTANT:
    - Sois particulièrement attentif au coin inférieur droit où les rayures sont souvent présentes
    - Si l'image montre un écran allumé, certaines rayures peuvent être masquées par la luminosité
    - Si tu vois des formes linéaires qui contrastent avec le reste de l'écran, ce sont probablement des rayures
    
    Après ton analyse, réponds UNIQUEMENT avec un objet JSON contenant:
    {
      "rayures": {
        "micro_rayures": {
          "nombre": nombre de micro-rayures détectées (0 si aucune),
          "positions": ["coin supérieur gauche", "centre", etc.]
        },
        "rayures_normales": {
          "nombre": nombre de rayures normales détectées (0 si aucune),
          "positions": ["coin inférieur droit", "bord gauche", etc.]
        }
      },
      "commentaire": "description détaillée de tes observations"
    }
    
    Sois très précis et méthodique dans ton analyse.`;
    
    console.log('Test de détection des rayures avec gpt-4o...');
    
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: improvedPrompt
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:image/jpeg;base64,${base64Image}`
                }
              }
            ]
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 500,
      });
      
      console.log("Résultat de la détection des rayures:");
      console.log(JSON.stringify(JSON.parse(response.choices[0].message.content), null, 2));
      
    } catch (error) {
      console.error("Erreur lors de l'analyse:", error);
    }
    
  } catch (error) {
    console.error('Erreur générale:', error);
  }
}

// Exécuter le test
testScratchDetection();