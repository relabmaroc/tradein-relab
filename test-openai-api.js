// Script de test pour vérifier l'API OpenAI
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Créer une instance de l'API OpenAI avec la clé d'API
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function testOpenAIVision() {
  try {
    console.log('Démarrage du test API OpenAI Vision...');

    // Utiliser une image de test
    let testImagePath = '/tmp/tradein-uploads/606145d3-eaab-4885-bb36-0930e54e7d0d.jpeg';
    
    if (!fs.existsSync(testImagePath)) {
      // Si l'image de test n'existe pas, utiliser n'importe quelle image disponible
      const possibleImages = [
        '/tmp/tradein-uploads/831a9bcb-1aa7-44f1-9907-533129eff1a2.jpeg',
        '/tmp/tradein-uploads/7593f30d-59d5-4547-a39b-ab917289e213.jpeg',
        '/tmp/tradein-uploads/17a055f6-fb94-4b1a-aa48-68d4381fb8a9.jpeg',
        path.join(__dirname, 'attached_assets', 'WhatsApp Image 2025-05-02 at 22.03.05.jpeg'),
        path.join(__dirname, 'node_modules', 'exif-parser', 'test', 'test.jpg'),
      ];
      
      let imageFound = false;
      for (const img of possibleImages) {
        if (fs.existsSync(img)) {
          console.log(`Image trouvée: ${img}`);
          imageFound = true;
          testImagePath = img;
          break;
        }
      }
      
      if (!imageFound) {
        throw new Error('Aucune image disponible pour le test');
      }
    }
    
    console.log(`Utilisation de l'image: ${testImagePath}`);
    const imageBuffer = fs.readFileSync(testImagePath);
    const base64Image = imageBuffer.toString('base64');
    
    console.log('Envoi de la requête à l\'API OpenAI...');
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: 'Tu es un expert en évaluation de téléphones mobiles. ' +
                   'Ton rôle est d\'évaluer l\'état esthétique des téléphones d\'après des photos. ' +
                   'Fournis une note de 0 à 100 et un grade de A+ à E, avec une explication technique détaillée.'
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analyse cette image de téléphone. Détaille:\n' +
                    '- Rayures (micro et normales)\n' +
                    '- Fissures\n' +
                    '- Bosses ou déformations\n' +
                    '- État général\n\n' +
                    'Donne ton évaluation au format JSON avec:\n' +
                    '- Un score de 0 à 100\n' +
                    '- Un grade (A+, A, B+, B, C+, C, D, E)\n' +
                    '- Une description détaillée\n' +
                    '- Le nombre de micro-rayures\n' +
                    '- Le nombre de rayures normales\n' +
                    '- Présence de saleté (true/false)\n' +
                    '- Présence de fissures (true/false)'
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ]
        }
      ],
      response_format: { type: 'json_object' },
      temperature: 0,
      max_tokens: 1000
    });
    
    console.log('Réponse reçue de l\'API OpenAI:');
    console.log(JSON.stringify(response, null, 2));
    
    // Examiner le contenu de la réponse
    const content = response.choices[0].message.content;
    console.log('Contenu de la réponse:');
    console.log(content);
    
    try {
      const result = JSON.parse(content);
      console.log('Analyse de l\'image en JSON:');
      console.log(JSON.stringify(result, null, 2));
      
      // Vérifier si les champs importants sont présents
      if (result.score !== undefined) {
        console.log(`Score: ${result.score}`);
      } else {
        console.log('ERREUR: Score manquant dans la réponse');
      }
      
      if (result.grade) {
        console.log(`Grade: ${result.grade}`);
      } else {
        console.log('ERREUR: Grade manquant dans la réponse');
      }
      
    } catch (parseError) {
      console.error('Erreur lors de l\'analyse JSON:', parseError);
      console.log('Contenu brut non parsable:', content);
    }
    
    console.log('Test terminé avec succès');
    
  } catch (error) {
    console.error('Erreur lors du test de l\'API OpenAI:', error);
    if (error.response) {
      console.error('Réponse d\'erreur de l\'API:', error.response.data);
    }
  }
}

testOpenAIVision().catch(console.error);