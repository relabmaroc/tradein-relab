import OpenAI from "openai";

// Vérifie les modèles OpenAI disponibles
async function checkOpenAIModels() {
  try {
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    
    console.log('Tentative de récupération des modèles disponibles...');
    const models = await openai.models.list();
    
    console.log('Modèles disponibles:');
    
    // Filtrer pour les modèles de vision
    const visionModels = models.data.filter(model => 
      model.id.includes('vision') || 
      model.id.includes('gpt-4o') || 
      model.id.includes('gpt-4-turbo')
    );
    
    console.log('Modèles avec capacités vision:');
    visionModels.forEach(model => {
      console.log(`- ${model.id} (Créé: ${new Date(model.created * 1000).toISOString()})`);
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des modèles:', error);
  }
}

// Exécuter la fonction
checkOpenAIModels();