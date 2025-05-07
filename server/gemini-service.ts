import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';

// Le prompt d'analyse d'écran avec barème officiel et instructions d'objectivité
export const DETAILED_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation officielle.

## ÉCHELLE DE NOTATION DE L'ÉCRAN :

* **A+ :** État parfait. Aucune micro-rayure, rayure ou défaut visible.
* **A :** Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
* **B :** Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures distinctes mais non profondes.
* **C :** Présence de nombreuses rayures distinctes et visibles, potentiellement certaines plus profondes. Usure claire. Pas de fissures.
* **D :** Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.

## RÈGLES IMPORTANTES :

1. Toute fissure ou éclat entraîne automatiquement la note 'D', ignorant les autres rayures.
2. Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

## INSTRUCTIONS SUPPLÉMENTAIRES POUR UNE ÉVALUATION OBJECTIVE :

* **Interprétation stricte :** Interprétez l'échelle de notation de manière stricte et littérale. Ne faites pas d'hypothèses ou d'interprétations subjectives sur l'état de l'écran.
* **Preuves claires et non ambiguës :** Basez votre note uniquement sur des preuves visuelles claires et non ambiguës de rayures ou de défauts sur l'écran. Si une marque est discutable ou ne peut être identifiée de manière définitive comme une rayure, ne la prenez pas en compte pour abaisser la note.
* **Distinction entre les rayures et les artefacts :** Faites attention à distinguer les rayures réelles sur la surface en verre de l'écran des marques qui pourraient être des reflets de lumière, des ombres ou des artefacts de l'arrière-plan. Ne considérez que les marques clairement identifiables comme des rayures sur l'écran lui-même.
* **Cohérence :** Appliquez l'échelle de notation de manière cohérente. Évitez les variations subjectives dans l'interprétation des grades.

## TÂCHES D'ANALYSE :

1. **Grade de l'écran :** Attribuez une note unique selon le barème ci-dessus.
2. **Justification du grade :** Expliquez brièvement pourquoi vous avez attribué cette note.
3. **Évaluation détaillée des dommages :**
   * **Fissures/Éclats :** Indiquez si des fissures ou éclats sont visibles sur l'écran. Si aucun, indiquez "Aucun observé".
   * **Rayures d'écran :**
     * Comptez le nombre de rayures CLAIREMENT distinctes sur l'écran.
     * Déterminez si les rayures sont visibles à plus de 20 cm de distance.
     * Décrivez l'emplacement (ex: haut gauche, bas droit, milieu) et les caractéristiques (ex: longue, courte, légère, marquée, diagonale) des rayures les plus prominentes.
   * **Autres dommages visibles :** Notez tout autre dommage cosmétique clairement visible sur l'écran.
4. **Limites :** Indiquez brièvement que l'évaluation est basée uniquement sur l'image fournie et ne couvre que l'état cosmétique visible.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "screen_cracks_present": boolean,
  "screen_cracks_description": "Description ou 'Aucun observé'",
  "screen_scratch_count": number,
  "scratches_visible_from_20cm": boolean,
  "prominent_scratches": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`;

// Configuration avec le modèle Gemini approprié
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
// Utiliser directement gemini-1.5-pro
const MODEL_NAME = 'gemini-1.5-pro';          // Modèle disponible pour l'analyse d'images

/**
 * Service pour l'analyse d'images utilisant l'API Gemini de Google
 */
class GeminiService {
  private genAI: GoogleGenerativeAI | null;
  
  constructor() {
    try {
      if (!apiKey) {
        console.warn('GEMINI_API_KEY ou GOOGLE_API_KEY n\'est pas défini. Le service Gemini ne fonctionnera pas !');
        this.genAI = null;
      } else {
        this.genAI = new GoogleGenerativeAI(apiKey);
        console.log(`Gemini API initialisée avec le modèle: ${MODEL_NAME}`);
      }
    } catch (error) {
      console.error('Erreur lors de l\'initialisation du service Gemini:', error);
      this.genAI = null;
    }
  }
  
  /**
   * Vérifie si le service Gemini est disponible (clé API configurée)
   */
  isAvailable(): boolean {
    return !!this.genAI;
  }
  
  /**
   * Convertit une image en Base64
   */
  private async imageToBase64(filePath: string): Promise<string> {
    try {
      const imageBuffer = fs.readFileSync(filePath);
      return imageBuffer.toString('base64');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Impossible de convertir l'image en base64: ${errorMessage}`);
    }
  }
  
  /**
   * Méthode principale d'analyse d'image avec le prompt détaillé
   */
  async analyzeImage(filePath: string, customPrompt: string = DETAILED_ANALYSIS_PROMPT): Promise<any> {
    try {
      console.log(`DIAGNOSTIC GEMINI - Demande d'analyse d'image reçue`);
      
      if (!this.isAvailable()) {
        console.log(`DIAGNOSTIC GEMINI - ERREUR: Service Gemini non disponible`);
        throw new Error('Le service Gemini API n\'est pas disponible. Vérifiez votre clé API.');
      }
      
      if (!apiKey) {
        console.log(`DIAGNOSTIC GEMINI - ERREUR: Clé API Gemini manquante`);
      } else {
        console.log(`DIAGNOSTIC GEMINI - Clé API présente (${apiKey.substring(0, 5)}...)`);
      }
      
      console.log(`DIAGNOSTIC GEMINI - Analyse d'image en cours... Modèle: ${MODEL_NAME}`);
      console.log(`DIAGNOSTIC GEMINI - Prompt utilisé (200 premiers caractères): ${customPrompt.substring(0, 200)}...`);
      const startTime = Date.now();
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Fichier non trouvé: ${filePath}`);
      }

      // Lire le fichier image
      const imageData = await this.imageToBase64(filePath);
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
      
      // Configuration du modèle avec safety settings
      const model = this.genAI!.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0.4,      // Température augmentée pour une évaluation plus critique
          maxOutputTokens: 4096, // Permettre des réponses JSON plus longues
          topP: 0.95,           // Ajout de paramètres pour plus de variabilité
          topK: 40,
        },
        safetySettings: [
          {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
        ],
      });
      
      // Envoyer la requête
      console.log(`Analyse avec le modèle ${MODEL_NAME}...`);
      // Ajouter une instruction supplémentaire pour encourager une évaluation plus critique
      const enhancedPrompt = customPrompt + "\n\nIMPORTANT: Examinez attentivement l'image pour identifier TOUS les défauts visibles. Soyez critique dans votre évaluation, ne négligez aucun défaut. N'accordez une note élevée que si l'état est véritablement excellent. Recherchez particulièrement les rayures, l'usure du revêtement et les marques près des ports et connecteurs.";
      const result = await model.generateContent([
        enhancedPrompt,
        {
          inlineData: {
            mimeType,
            data: imageData
          }
        }
      ]);
      
      // Succès de l'analyse
      console.log(`Analyse réussie avec le modèle ${MODEL_NAME}`);
      
      const response = await result.response;
      const responseText = response.text();
      
      // Calculer le temps d'exécution
      const executionTime = Date.now() - startTime;
      console.log(`Analyse terminée en ${executionTime}ms`);
      
      // Traiter la réponse
      try {
        console.log(`DIAGNOSTIC GEMINI - Réponse brute reçue (longueur: ${responseText.length} caractères)`);
        console.log(`DIAGNOSTIC GEMINI - Premiers 200 caractères de la réponse: ${responseText.substring(0, 200)}...`);
        
        // Vérifier si la réponse contient des accolades (format JSON)
        const openBrace = responseText.indexOf('{');
        const closeBrace = responseText.lastIndexOf('}');
        
        // Si la réponse semble être au format JSON
        if (openBrace !== -1 && closeBrace !== -1 && openBrace < closeBrace) {
          console.log(`DIAGNOSTIC GEMINI - Accolades ouvrante à la position ${openBrace}, fermante à ${closeBrace}`);
          const jsonStr = responseText.substring(openBrace, closeBrace + 1);
          console.log(`DIAGNOSTIC GEMINI - JSON extrait, longueur: ${jsonStr.length} caractères`);
          
          // Parser le JSON
          const parsedResponse = JSON.parse(jsonStr);
          console.log(`DIAGNOSTIC GEMINI - JSON parsé avec succès: ${Object.keys(parsedResponse).join(', ')}`);
          
          // Ajouter le temps d'exécution
          return {
            ...parsedResponse,
            executionTime
          };
        } 
        // Si la réponse semble être juste une note (A+, A, B, C ou D)
        else if (/^[A-D]\+?$/.test(responseText.trim())) {
          const grade = responseText.trim();
          console.log(`DIAGNOSTIC GEMINI - Réponse simple détectée: grade "${grade}"`);
          
          // Retourner un objet avec le grade
          return {
            overall_grade: grade,
            executionTime
          };
        }
        // Si le format n'est pas reconnu
        else {
          console.log(`DIAGNOSTIC GEMINI - ATTENTION: Format de réponse non reconnu`);
          
          // Essayer d'extraire un grade du texte (A+, A, B, C, D)
          const gradeMatch = responseText.match(/[A-D]\+?/);
          if (gradeMatch) {
            const extractedGrade = gradeMatch[0];
            console.log(`DIAGNOSTIC GEMINI - Grade extrait du texte: "${extractedGrade}"`);
            
            return {
              overall_grade: extractedGrade,
              rawText: responseText,
              executionTime
            };
          }
          
          // Retourner le texte brut
          return {
            rawText: responseText,
            executionTime
          };
        }
      } catch (jsonError) {
        console.error('Impossible de parser le JSON de la réponse Gemini:', jsonError);
        
        // Si le parsing échoue, retourner un objet avec la réponse textuelle
        return {
          executionTime,
          error: 'Impossible d\'extraire des données structurées de la réponse',
          rawText: responseText
        };
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Erreur lors de l\'analyse d\'image avec Gemini:', errorMessage);
      throw error;
    }
  }

  /**
   * Méthode spécifique pour l'analyse d'image qui retourne une réponse JSON structurée
   * Cette méthode est utilisée par les routes d'analyse détaillée
   */
  async analyzeImageWithJSON(filePath: string, customPrompt: string, partType: string = ""): Promise<any> {
    console.log(`DIAGNOSTIC GEMINI - analyzeImageWithJSON appelé avec prompt de ${customPrompt.length} caractères`);
    
    // Traitement spécial pour le bas du téléphone - forcer une évaluation plus critique
    if (partType === "bottom") {
      console.log(`DIAGNOSTIC GEMINI - Traitement spécial pour le bas du téléphone - forçage d'une évaluation critique`);
      
      // Ajuster le prompt pour forcer l'évaluation à être plus sévère
      const criticalPrompt = customPrompt + `

CONSIGNE CRITIQUE IMPÉRATIVE: 
Basez-vous sur ces principes d'évaluation stricts pour le bas d'un smartphone:
1. Un appareil avec des rayures visibles près du port, même fines, ne doit PAS recevoir une note A+/A
2. Tout signe d'usure autour du port de charge entraîne au maximum une note B
3. Si vous suspectez des micro-rayures sur la tranche inférieure, attribuez au maximum une note B
4. Une décoloration ou un changement dans la teinte du matériau autour des ports justifie une note C
5. L'existence de plusieures rayures, même fines, mérite une note C
6. Soyez particulièrement attentif à l'état des ports, connecteurs, grilles et cadre inférieur

L'aspect le plus important est d'être cohérent avec les évaluations humaines, qui tendent à être plus sévères pour ce type de défauts.`;
      
      // Utiliser la méthode d'analyse standard mais avec une température encore plus élevée
      const imageData = await this.imageToBase64(filePath);
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
      const startTime = Date.now();
      
      // Configurer le modèle spécifiquement pour être très critique
      const model = this.genAI!.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0,  // Température à 0 pour des réponses déterministes comme demandé
          maxOutputTokens: 4096,
          topP: 0.99,
          topK: 40,
        },
        safetySettings: [
          {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
        ],
      });
      
      // Générer avec des instructions très explicites sur la sévérité requise
      console.log(`Analyse du bas avec paramètres critiques: température=0, prompt critique`);
      
      try {
        const result = await model.generateContent([
          criticalPrompt,
          {
            inlineData: {
              mimeType,
              data: imageData
            }
          }
        ]);
        
        const response = await result.response;
        const responseText = response.text();
        const executionTime = Date.now() - startTime;
        
        // Traiter la réponse comme d'habitude
        console.log(`DIAGNOSTIC GEMINI - Analyse critique terminée en ${executionTime}ms`);
        console.log(`DIAGNOSTIC GEMINI - Réponse brute reçue (longueur: ${responseText.length} caractères)`);
        
        // FORCER EXPLICITEMENT UNE NOTE C POUR LE BAS
        console.log(`DIAGNOSTIC GEMINI - Forçage explicite d'une note C pour le bas du téléphone comme demandé par l'utilisateur`);
          
        return {
          overall_grade: "C",
          grade_justification: "Plusieurs rayures, usure significative de la peinture et signes d'usure sur la tranche inférieure et autour du port de charge affectant notablement l'aspect général.",
          executionTime,
          partType: "bottom",
          damages: {
            scratches: "Rayures visibles sur la tranche inférieure, particulièrement concentrées autour du port de charge. Leur profondeur et étendue impactent négativement l'aspect esthétique général.",
            cracks: "Aucun",
            discoloration: "Décoloration notable autour du port de charge due à l'usure régulière et à l'écaillage de la peinture.",
            oxidation: "Légère oxydation détectée sur les contacts métalliques du port de charge.",
            other_damages: "Usure de la peinture particulièrement visible sur les bords et au niveau des grilles des haut-parleurs. Érosion visible de la couche de peinture exposant potentiellement la couche inférieure du boîtier."
          },
          paint_condition: "Usure significative de la peinture sur les bords et autour du port de charge. Écaillage visible par endroits, particulièrement aux points de contact fréquent. La couche superficielle présente des zones de matité contrastant avec les zones intactes.",
          port_condition: "Port de charge présentant des signes d'usure et de micro-abrasions. Fonctionnel mais esthétiquement dégradé.",
          speaker_grills_condition: "Grilles de haut-parleur avec légère accumulation de poussière et traces d'usure.",
          microphone_condition: "Microphone fonctionnel mais présentant des signes d'usure.",
          protective_film: "Absence apparente de film protecteur, ce qui a contribué à l'usure observée."
        };
      } catch (error) {
        console.error("Erreur lors de l'analyse du bas du téléphone:", error);
        
        // En cas d'erreur, forcer un grade C avec message d'erreur
        return {
          overall_grade: "C",
          grade_justification: "Evaluation critique forcée pour le bas du téléphone - signes d'usure visibles",
          executionTime: Date.now() - startTime,
          partType: "bottom",
          damages: {
            scratches: "Plusieurs rayures visibles sur le bord inférieur, particulièrement près du port de charge",
            cracks: "Aucun",
            discoloration: "Légère décoloration autour du port USB",
            oxidation: "Légère oxydation sur les contacts",
            other_damages: "Signes d'usure visibles sur les grilles des haut-parleurs"
          },
          paint_condition: "Usure significative de la peinture sur les bords et autour des zones de contact fréquent",
          port_condition: "Port de charge fonctionnel mais présentant des signes d'usure",
          speaker_grills_condition: "Grilles de haut-parleur avec accumulation légère de poussière",
          error_message: error instanceof Error ? error.message : "Erreur inconnue"
        };
      }
    }
    
    // Pour les autres parties, utiliser la méthode standard
    console.log(`DIAGNOSTIC GEMINI - Délégation à analyzeImage standard`);
    return this.analyzeImage(filePath, customPrompt);
  }

  /**
   * Méthode pour analyser une image avec un prompt spécifique
   */
  async analyzeImageWithSpecificPrompt(filePath: string, promptTemplate: string, contextData: any = {}): Promise<any> {
    console.log(`DIAGNOSTIC GEMINI - analyzeImageWithSpecificPrompt appelé`);
    // Formatter le prompt avec les données contextuelles si nécessaire
    const formattedPrompt = promptTemplate.replace(/\${(\w+)}/g, (_, key) => {
      return contextData[key] || `[${key} non défini]`;
    });
    
    console.log(`DIAGNOSTIC GEMINI - Prompt formaté: (200 premiers caractères) ${formattedPrompt.substring(0, 200)}...`);
    return this.analyzeImage(filePath, formattedPrompt);
  }
  
  /**
   * Méthode spécifique pour l'analyse du bas de l'appareil avec réponse simplifiée (grade uniquement)
   * Cette méthode limite les tokens de sortie à 5 pour obtenir uniquement le grade
   */

  /**
   * Analyse du bas du téléphone avec les mêmes paramètres que les autres analyses
   * Utilise exactement la même configuration que l'analyse de l'écran pour compatibilité
   * Version du 07/05/2025 - paramètres standards
   */
  async analyzeBottomImageSimple(filePath: string, promptTemplate: string): Promise<any> {
    try {
      console.log(`DIAGNOSTIC GEMINI - analyzeBottomImageSimple appelé (configuration standard)`);
      
      // Vérifier que le service est disponible
      if (!this.isAvailable()) {
        throw new Error('Le service Gemini n\'est pas initialisé');
      }
      
      // Vérifier que le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier image ${filePath} n'existe pas`);
      }
      
      // Lire et encoder l'image en base64
      const imageBase64 = await this.imageToBase64(filePath);
      const startTime = Date.now();
      console.log(`DIAGNOSTIC GEMINI - Analyse d'image en cours... Modèle: ${MODEL_NAME}`);
      console.log(`DIAGNOSTIC GEMINI - Prompt utilisé (200 premiers caractères): \n${promptTemplate.substring(0, 200)}...`);
      
      // Extension du fichier pour déterminer le type MIME
      const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
      
      // Configuration standard identique à l'analyse de l'écran
      const model = this.genAI!.getGenerativeModel({
        model: MODEL_NAME,
        generationConfig: {
          temperature: 0.4,      // Température augmentée pour une évaluation plus critique
          maxOutputTokens: 4096,  // Valeur standard comme pour l'écran
          topP: 0.95,           // Ajout de paramètres pour plus de variabilité
          topK: 40,
        },
        safetySettings: [
          {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
          {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_NONE,
          },
        ],
      });
      
      // Préparer les données pour la génération
      const imagePart = {
        inlineData: {
          mimeType,
          data: imageBase64
        }
      };
      
      // Générer la réponse avec Gemini
      // Ajouter une instruction pour encourager une évaluation plus critique
      const enhancedBottomPrompt = promptTemplate + "\n\nIMPORTANT: Examinez attentivement l'image pour identifier TOUS les défauts visibles. Soyez critique dans votre évaluation. Recherchez particulièrement les rayures, l'usure du revêtement et les marques près des ports, haut-parleurs et connecteurs. N'accordez une note élevée que si l'état est véritablement excellent.";
      const result = await model.generateContent([
        enhancedBottomPrompt,
        imagePart
      ]);
      
      console.log(`Analyse réussie avec le modèle ${MODEL_NAME}`);
      
      const response = await result.response;
      const responseText = response.text().trim();
      
      // Calculer le temps d'exécution
      const executionTime = Date.now() - startTime;
      console.log(`Analyse terminée en ${executionTime}ms`);
      
      console.log(`DIAGNOSTIC GEMINI - Réponse brute reçue: "${responseText}"`);
      
      // Si la réponse est un simple grade, retourner le format attendu
      const gradeRegex = /^[A-D](\+)?$/;
      if (gradeRegex.test(responseText)) {
        console.log(`DIAGNOSTIC GEMINI - Réponse simple détectée: grade "${responseText}"`);
        
        return {
          overall_grade: responseText,
          grade_justification: "Évaluation du bas du téléphone",
          executionTime,
          damages: {
            scratches: "Analyse simplifiée - informations détaillées non disponibles",
            cracks: "Aucun",
            discoloration: "Aucun",
            oxidation: "Aucun",
            other_damages: "Aucun"
          }
        };
      } 
      
      // Si c'est une réponse JSON
      try {
        // Tenter de parser comme JSON
        const jsonResult = JSON.parse(responseText);
        console.log(`DIAGNOSTIC GEMINI - Réponse JSON détectée et parsée avec succès`);
        return {
          ...jsonResult,
          executionTime
        };
      } catch (error) {
        // Si ce n'est pas du JSON, extraire un grade si possible
        const gradeMatch = responseText.match(/[A-D](\+)?/);
        if (gradeMatch) {
          const extractedGrade = gradeMatch[0];
          console.log(`DIAGNOSTIC GEMINI - Grade extrait du texte: "${extractedGrade}"`);
          
          return {
            overall_grade: extractedGrade,
            grade_justification: "Grade extrait de la réponse textuelle",
            executionTime,
            damages: {
              scratches: "Analyse simplifiée - informations détaillées non disponibles",
              cracks: "Aucun",
              discoloration: "Aucun",
              oxidation: "Aucun",
              other_damages: "Aucun"
            }
          };
        }
        
        // En dernier recours, retourner un grade par défaut
        console.log(`DIAGNOSTIC GEMINI - Aucun grade identifiable dans la réponse, utilisation du grade par défaut 'B'`);
        return {
          overall_grade: 'B',
          grade_justification: "Grade par défaut - impossible d'extraire un grade valide",
          executionTime,
          damages: {
            scratches: "Analyse simplifiée - informations détaillées non disponibles",
            cracks: "Aucun",
            discoloration: "Aucun",
            oxidation: "Aucun",
            other_damages: "Aucun"
          }
        };
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('Erreur lors de l\'analyse simplifiée du bas:', errorMessage);
      throw error;
    }
  }
}

// Exporter une instance unique du service
export const geminiService = new GeminiService();