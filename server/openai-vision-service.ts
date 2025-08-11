import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export class OpenAIVisionService {
  /**
   * Analyse une image avec GPT-4 Vision et retourne un JSON structuré
   */
  async analyzeImageWithJSON(imagePath: string, prompt: string): Promise<any> {
    try {
      // Lire l'image et la convertir en base64
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      const mimeType = this.getMimeType(imagePath);

      console.log(`[OpenAI Vision] Analyse de l'image: ${imagePath}`);
      console.log(`[OpenAI Vision] Prompt length: ${prompt.length} caractères`);

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o"
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: prompt
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Image}`
                }
              }
            ],
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 2000,
        temperature: 0.1, // Faible température pour des résultats cohérents
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error('Aucune réponse reçue de OpenAI');
      }

      // Parser le JSON retourné
      try {
        const result = JSON.parse(content);
        console.log(`[OpenAI Vision] Analyse terminée avec succès`);
        return result;
      } catch (parseError) {
        console.error('[OpenAI Vision] Erreur de parsing JSON:', parseError);
        console.error('[OpenAI Vision] Contenu reçu:', content);
        throw new Error('La réponse n\'est pas un JSON valide');
      }

    } catch (error) {
      console.error('[OpenAI Vision] Erreur lors de l\'analyse:', error);
      throw error;
    }
  }

  /**
   * Détermine le type MIME basé sur l'extension du fichier
   */
  private getMimeType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    switch (ext) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      case '.gif':
        return 'image/gif';
      case '.webp':
        return 'image/webp';
      default:
        return 'image/jpeg'; // Par défaut
    }
  }
}

export const openaiVisionService = new OpenAIVisionService();