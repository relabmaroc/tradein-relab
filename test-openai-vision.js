import OpenAI from "openai";
import fs from "fs";
import path from "path";

// Test des capacités de vision du modèle gpt-4-turbo
async function testVisionCapabilities() {
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    
    // Charger une image test
    const testImagePath = path.join(process.cwd(), "test_images/u123_ecran_blanc.jpg");
    let base64Image;
    
    try {
      // Essayer de lire l'image de test
      const imageBuffer = fs.readFileSync(testImagePath);
      base64Image = imageBuffer.toString('base64');
      console.log(`Image chargée: ${testImagePath}`);
    } catch (error) {
      // Si l'image n'existe pas, signaler une erreur
      console.error(`Image non trouvée: ${testImagePath}`, error);
      throw new Error("Image de test introuvable");
    }
    
    console.log('Test des modèles vision avec GPT-4-Turbo...');
    
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4-turbo",
        messages: [
          {
            role: "system",
            content: "Vous êtes un expert en analyse d'écrans de téléphones. Décrivez cette image en détail et analysez l'état de l'écran du téléphone."
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyser l'état de cet écran de téléphone. Y a-t-il des rayures, des fissures ou d'autres défauts visibles?"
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
        max_tokens: 300,
      });
      
      console.log("GPT-4-Turbo peut analyser les images:");
      console.log(response.choices[0].message.content);
      console.log("\nLe modèle peut être utilisé pour l'analyse d'images!");
      
    } catch (error) {
      console.error("Erreur avec GPT-4-Turbo:", error);
      console.log("Essayons un autre modèle...");
      
      // Test avec gpt-4-1106-vision-preview
      try {
        const responseVision = await openai.chat.completions.create({
          model: "gpt-4-1106-vision-preview",
          messages: [
            {
              role: "system",
              content: "Vous êtes un expert en analyse d'écrans de téléphones. Décrivez cette image en détail et analysez l'état de l'écran du téléphone."
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Analyser l'état de cet écran de téléphone. Y a-t-il des rayures, des fissures ou d'autres défauts visibles?"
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
          max_tokens: 300,
        });
        
        console.log("GPT-4-1106-Vision-Preview peut analyser les images:");
        console.log(responseVision.choices[0].message.content);
        console.log("\nCe modèle alternative peut être utilisé pour l'analyse d'images!");
        
      } catch (visionError) {
        console.error("Erreur avec le modèle alternatif:", visionError);
        
        // Dernière tentative avec GPT-4o
        try {
          const responseO = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              {
                role: "system",
                content: "Vous êtes un expert en analyse d'écrans de téléphones. Décrivez cette image en détail et analysez l'état de l'écran du téléphone."
              },
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "Analyser l'état de cet écran de téléphone. Y a-t-il des rayures, des fissures ou d'autres défauts visibles?"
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
            max_tokens: 300,
          });
          
          console.log("GPT-4o peut analyser les images:");
          console.log(responseO.choices[0].message.content);
          
        } catch (oError) {
          console.error("Erreur avec GPT-4o:", oError);
          console.log("Tous les modèles testés ont échoué pour l'analyse d'images.");
        }
      }
    }
    
  } catch (error) {
    console.error('Erreur générale:', error);
  }
}

// Exécuter le test
testVisionCapabilities();