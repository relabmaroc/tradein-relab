import { GoogleGenerativeAI, HarmBlockThreshold, HarmCategory } from '@google/generative-ai';
import fs from 'fs';
import path from 'path';
import { storage } from './storage';

// Le prompt d'analyse d'écran avec barème officiel et instructions d'objectivité
export const DETAILED_ANALYSIS_PROMPT = `
-----------------------
⚠️ ÉTAPE 0 : VALIDATION DE L'IMAGE
-----------------------

Avant toute analyse, vérifiez que l'image montre bien un ÉCRAN DE SMARTPHONE vu de face.

CRITÈRES DE VALIDATION - L'image doit montrer:
- Un écran de téléphone (surface vitrée rectangulaire)
- Vue de face permettant d'évaluer l'état de la surface

Si l'image N'EST PAS un écran de smartphone (photo de personne, paysage, dos du téléphone, côté du téléphone, objet quelconque, image floue illisible), retournez IMMÉDIATEMENT ce JSON et ARRÊTEZ l'analyse:
{
  "valid": false,
  "error": "Image non valide - Veuillez fournir une photo de l'écran du smartphone vu de face"
}

Si l'image EST valide, continuez avec l'analyse ci-dessous.

-----------------------

Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation officielle.

## ÉCHELLE DE NOTATION DE L'ÉCRAN :

* **A+ :** État parfait. Aucune micro-rayure, rayure ou défaut visible.
* **A :** Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
* **B :** Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures profondes et distinctes.
* **C :** Présence de nombreuses rayures profondes et distinctes clairement visibles. Usure claire. Pas de fissures.
* **D :** Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.

## RÈGLES IMPORTANTES :

1. Toute fissure ou éclat entraîne automatiquement la note 'D', ignorant les autres rayures.
2. Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

## INSTRUCTIONS SUPPLÉMENTAIRES POUR UNE ÉVALUATION OBJECTIVE :

* **Interprétation stricte :** Interprétez l'échelle de notation de manière stricte et littérale. Ne faites pas d'hypothèses ou d'interprétations subjectives sur l'état de l'écran.
* **Preuves claires et non ambiguës :** Basez votre note uniquement sur des preuves visuelles claires et non ambiguës de rayures ou de défauts sur l'écran. Si une marque est discutable ou ne peut être identifiée de manière définitive comme une rayure, ne la prenez pas en compte pour abaisser la note.
* **Distinction entre les rayures et les artefacts :** Faites attention à distinguer les rayures réelles sur la surface en verre de l'écran des marques qui pourraient être des reflets de lumière, des ombres ou des artefacts de l'arrière-plan. Ne considérez que les marques clairement identifiables comme des rayures sur l'écran lui-même. 
* **Attention particulière aux bords :** Les bords de l'écran présentent souvent des réflexions de lumière qui peuvent ressembler à des rayures. Soyez particulièrement vigilant dans ces zones et ne comptabilisez que les défauts dont vous êtes absolument certain qu'il s'agit de rayures physiques et non de simples effets lumineux.
* **Profondeur et longueur des rayures :** Pour qu'une rayure soit comptabilisée comme "distincte", elle doit obligatoirement être suffisamment profonde pour créer une démarcation claire et permanente sur la surface de l'écran, ET avoir une longueur significative d'au moins 5-7 mm (soit environ 5% de la largeur d'un écran standard). Les marques superficielles, les rayures courtes (moins de 5 mm), ou celles qui n'affectent que le revêtement oléophobe, doivent être classées comme micro-rayures et non comme rayures distinctes, quelle que soit leur visibilité. La longueur est un critère déterminant : même si une rayure est visible, si elle mesure moins de 5 mm, elle doit être considérée comme une micro-rayure.

* **Cohérence :** Appliquez l'échelle de notation de manière cohérente. Évitez les variations subjectives dans l'interprétation des grades.

## TÂCHES D'ANALYSE :

1. **Grade de l'écran :** Attribuez une note unique selon le barème ci-dessus.
2. **Justification du grade :** Expliquez brièvement pourquoi vous avez attribué cette note.
3. **Évaluation détaillée des dommages :**
   * **Fissures/Éclats :** Indiquez si des fissures ou éclats sont visibles sur l'écran. Si aucun, indiquez "Aucun observé".
   * **Rayures d'écran :**
     * Comptez le nombre de rayures CLAIREMENT distinctes et profondes sur l'écran.
     * Pour être considérée comme distincte, une rayure doit être : 1) profonde, 2) clairement visible, 3) suffisamment longue (au moins 5-7 mm, ou approximativement 5% de la largeur de l'écran).
     * IMPORTANT : Les rayures petites, courtes ou légères doivent toujours être classées comme micro-rayures, même si elles sont visibles.
     * Décrivez l'emplacement (ex: haut gauche, bas droit, milieu) et les caractéristiques UNIQUEMENT des rayures longues, profondes et distinctes.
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
  "prominent_scratches": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`;

// Section de vérification d'identité de l'appareil à injecter dans les prompts
export const DEVICE_VERIFICATION_SECTION = `
## VÉRIFICATION D'IDENTITÉ DE L'APPAREIL

IMPORTANT: Avant d'analyser l'état cosmétique, vous DEVEZ vérifier que l'appareil photographié correspond aux informations attendues.

**Appareil attendu:**
- Modèle: {{EXPECTED_MODEL}}
- Couleur: {{EXPECTED_COLOR}}

**GUIDE D'IDENTIFICATION DES IPHONES PAR GÉNÉRATION:**

📱 **iPhone 15 Pro / 15 Pro Max (2023):**
- Cadre en TITANE brossé (finition mate, pas brillante)
- Dynamic Island (pilule + cercle fusionnés en haut de l'écran)
- Module caméra: 3 objectifs avec bords arrondis et plus grands
- Bouton Action à gauche (remplace le bouton silencieux)
- Bords plus arrondis et confortables
- Couleurs: Titane naturel, Titane bleu, Titane blanc, Titane noir

📱 **iPhone 15 / 15 Plus (2023):**
- Cadre en ALUMINIUM anodisé mat
- Dynamic Island (pilule + cercle fusionnés)
- Module caméra: 2 objectifs diagonaux
- Bouton silencieux classique (interrupteur)
- Couleurs: Rose, Jaune, Vert, Bleu, Noir

📱 **iPhone 14 Pro / 14 Pro Max (2022):**
- Cadre en ACIER INOXYDABLE brillant (très réfléchissant)
- Dynamic Island (première génération)
- Module caméra: 3 objectifs, lentilles plus grandes que iPhone 13 Pro
- Bouton silencieux classique
- Couleurs: Violet intense, Or, Argent, Noir sidéral

📱 **iPhone 13 Pro / 13 Pro Max (2021):**
- Cadre en ACIER INOXYDABLE brillant
- ENCOCHE (notch) en haut de l'écran - PAS de Dynamic Island
- Module caméra: 3 objectifs, taille moyenne
- Couleurs: Bleu alpin, Or, Argent, Graphite, Vert alpin

📱 **iPhone 12 Pro / 12 Pro Max (2020):**
- Cadre en ACIER INOXYDABLE brillant (très réfléchissant comme un miroir)
- ENCOCHE (notch) classique - PAS de Dynamic Island
- Module caméra: 3 objectifs avec capteur LiDAR (carré noir)
- Bords PLATS et anguleux (design distinctif)
- Taille du module caméra plus petite que iPhone 13 Pro
- Couleurs: Or (champagne doré), Argent, Graphite, Bleu Pacifique

📱 **iPhone 11 Pro / 11 Pro Max (2019):**
- Cadre en ACIER INOXYDABLE brillant
- ENCOCHE classique
- Module caméra: 3 objectifs dans un carré, dos en verre mat texturé
- Bords ARRONDIS (contrairement au 12 Pro)
- Couleurs: Or, Argent, Gris sidéral, Vert nuit

**CRITÈRES CLÉ DE DIFFÉRENCIATION:**

1. **Dynamic Island vs Encoche (Notch):**
   - Dynamic Island = iPhone 14 Pro+ ou iPhone 15 (toutes versions)
   - Encoche = iPhone 13 Pro et versions antérieures

2. **Matériau du cadre (TRÈS IMPORTANT):**
   - Titane brossé MAT = iPhone 15 Pro uniquement
   - Acier inoxydable BRILLANT (miroir) = iPhone 12/13/14 Pro
   - Aluminium mat = iPhone non-Pro

3. **Forme des bords:**
   - Bords plats anguleux = iPhone 12 et versions ultérieures
   - Bords arrondis = iPhone 11 et versions antérieures

4. **Module caméra arrière:**
   - 2 objectifs = modèles non-Pro
   - 3 objectifs = modèles Pro
   - Taille des lentilles augmente avec chaque génération

**Instructions de vérification:**
1. Identifiez le type d'écran (Dynamic Island ou Encoche)
2. Analysez le matériau et la finition du cadre
3. Comptez les objectifs caméra et observez leur disposition
4. Observez la forme générale (bords plats ou arrondis)
5. Déterminez le modèle EXACT basé sur ces critères
6. Comparez avec le modèle attendu

**Ajoutez obligatoirement ces champs dans votre réponse JSON:**
"device_verification": {
  "detected_model": "Modèle EXACT identifié (ex: iPhone 12 Pro Max)",
  "detected_color": "Couleur identifiée dans l'image",
  "identification_details": "Critères utilisés pour l'identification (ex: cadre acier brillant, encoche, 3 caméras, bords plats = iPhone 12 Pro)",
  "model_match": true/false,
  "color_match": true/false,
  "confidence": "high|medium|low",
  "mismatch_warning": "Message d'alerte détaillé si non-correspondance, sinon null"
}

ATTENTION: Ne confondez pas les générations! Un iPhone 12 Pro Max Gold a un cadre ACIER BRILLANT et une ENCOCHE, tandis qu'un iPhone 15 Pro a un cadre TITANE MAT et un DYNAMIC ISLAND.

Si vous ne pouvez pas identifier clairement le modèle ou la couleur (angle de photo insuffisant, partie non visible), indiquez "non_identifiable" pour ce champ avec confidence "low".

---

`;

/**
 * Génère le prompt avec la section de vérification d'appareil
 */
export function injectDeviceVerification(prompt: string, deviceModel?: string, deviceColor?: string): string {
  if (!deviceModel && !deviceColor) {
    return prompt;
  }
  
  const verificationSection = DEVICE_VERIFICATION_SECTION
    .replace('{{EXPECTED_MODEL}}', deviceModel || 'Non spécifié')
    .replace('{{EXPECTED_COLOR}}', deviceColor || 'Non spécifiée');
  
  // Injecter la section après l'étape 0 (validation d'image) si elle existe, sinon au début
  const step0Index = prompt.indexOf('⚠️ ÉTAPE 0');
  if (step0Index !== -1) {
    // Trouver la fin de l'étape 0 (après le bloc de validation)
    const afterStep0 = prompt.indexOf('-----------------------', step0Index + 50);
    if (afterStep0 !== -1) {
      const endOfStep0 = prompt.indexOf('-----------------------', afterStep0 + 5);
      if (endOfStep0 !== -1) {
        return prompt.slice(0, endOfStep0 + 25) + '\n' + verificationSection + prompt.slice(endOfStep0 + 25);
      }
    }
  }
  
  // Sinon, ajouter au début du prompt
  return verificationSection + prompt;
}

// Configuration avec le modèle Gemini approprié
const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
// Utiliser gemini-2.5-flash (modèle stable et disponible)
const MODEL_NAME = 'gemini-2.5-flash';          // Modèle stable pour l'analyse d'images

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
   * Récupère la configuration de prompt active
   */
  private async getActivePromptConfig(): Promise<string> {
    try {
      const activeConfig = await storage.getActivePromptConfig();
      if (activeConfig && activeConfig.prompt) {
        console.log(`🎯 Utilisation du prompt configuré: ${activeConfig.name}`);
        return activeConfig.prompt;
      }
      console.log(`⚠️ Aucune configuration active trouvée, utilisation du prompt par défaut`);
      return DETAILED_ANALYSIS_PROMPT;
    } catch (error) {
      console.error('Erreur lors de la récupération de la configuration prompt:', error);
      return DETAILED_ANALYSIS_PROMPT;
    }
  }

  /**
   * Méthode principale d'analyse d'image avec le prompt configuré
   * @param filePath - Chemin vers le fichier image
   * @param customPrompt - Prompt personnalisé (optionnel)
   * @param deviceInfo - Informations sur l'appareil pour vérification (optionnel)
   */
  async analyzeImage(filePath: string, customPrompt?: string, deviceInfo?: { model?: string; color?: string }): Promise<any> {
    try {
      console.log(`DIAGNOSTIC GEMINI - Demande d'analyse d'image reçue`);
      if (deviceInfo) {
        console.log(`DIAGNOSTIC GEMINI - Vérification appareil: modèle="${deviceInfo.model}", couleur="${deviceInfo.color}"`);
      }
      
      if (!this.isAvailable()) {
        console.log(`DIAGNOSTIC GEMINI - ERREUR: Service Gemini non disponible`);
        throw new Error('Le service Gemini API n\'est pas disponible. Vérifiez votre clé API.');
      }
      
      if (!apiKey) {
        console.log(`DIAGNOSTIC GEMINI - ERREUR: Clé API Gemini manquante`);
      } else {
        console.log(`DIAGNOSTIC GEMINI - Clé API présente (${apiKey.substring(0, 5)}...)`);
      }
      
      // Récupérer le prompt à utiliser (configuré ou personnalisé)
      let promptToUse = customPrompt || await this.getActivePromptConfig();
      
      // Injecter la vérification d'appareil si les infos sont fournies
      if (deviceInfo && (deviceInfo.model || deviceInfo.color)) {
        promptToUse = injectDeviceVerification(promptToUse, deviceInfo.model, deviceInfo.color);
        console.log(`DIAGNOSTIC GEMINI - Section vérification appareil injectée dans le prompt`);
      }
      
      console.log(`DIAGNOSTIC GEMINI - Analyse d'image en cours... Modèle: ${MODEL_NAME}`);
      console.log(`DIAGNOSTIC GEMINI - Prompt utilisé (200 premiers caractères): ${promptToUse.substring(0, 200)}...`);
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
          temperature: 0.1,      // Température très basse pour des réponses concises et formatées correctement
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
      const enhancedPrompt = promptToUse + "\n\nIMPORTANT: Examinez attentivement l'image pour identifier TOUS les défauts visibles. Soyez critique dans votre évaluation, ne négligez aucun défaut. N'accordez une note élevée que si l'état est véritablement excellent. Recherchez particulièrement les rayures, l'usure du revêtement et les marques près des ports et connecteurs.";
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
  /**
   * Méthode pour analyser une image avec des instructions spécifiques fournies
   * Utilisée par les tests fonctionnels séquentiels
   */
  async analyzeImageWithInstructions(imageBase64: string, instructions: string): Promise<string> {
    console.log(`DIAGNOSTIC GEMINI - analyzeImageWithInstructions appelé avec ${instructions.substring(0, 50)}...`);
    
    if (!this.isAvailable()) {
      throw new Error('Le service Gemini API n\'est pas disponible. Vérifiez votre clé API.');
    }
    
    const startTime = Date.now();
    const mimeType = 'image/jpeg'; // Par défaut
    
    // Configuration du modèle optimisée pour l'analyse fonctionnelle
    const model = this.genAI!.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig: {
        temperature: 0.1,      // Température basse pour une évaluation plus cohérente
        maxOutputTokens: 4096, // Permettre des réponses détaillées
        topP: 0.95,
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
    
    try {
      // Envoyer la requête avec les instructions spécifiques
      const result = await model.generateContent([
        instructions,
        {
          inlineData: {
            mimeType,
            data: imageBase64
          }
        }
      ]);
      
      const response = await result.response;
      const responseText = response.text();
      const executionTime = Date.now() - startTime;
      
      console.log(`DIAGNOSTIC GEMINI - Analyse terminée en ${executionTime}ms`);
      console.log(`DIAGNOSTIC GEMINI - Réponse (premiers 100 caractères): ${responseText.substring(0, 100)}...`);
      
      return responseText;
    } catch (error) {
      console.error('Erreur lors de l\'analyse d\'image avec instructions:', error);
      throw error;
    }
  }

  async analyzeImageWithJSON(filePath: string, customPrompt: string, partType: string = "", deviceInfo?: { model?: string; color?: string }): Promise<any> {
    console.log(`DIAGNOSTIC GEMINI - analyzeImageWithJSON appelé avec prompt de ${customPrompt.length} caractères et partType="${partType}"`);
    if (deviceInfo) {
      console.log(`DIAGNOSTIC GEMINI - Vérification appareil: modèle="${deviceInfo.model}", couleur="${deviceInfo.color}"`);
    }
    
    // Injecter la vérification d'appareil si les infos sont fournies
    let promptToUse = customPrompt;
    if (deviceInfo && (deviceInfo.model || deviceInfo.color)) {
      promptToUse = injectDeviceVerification(customPrompt, deviceInfo.model, deviceInfo.color);
      console.log(`DIAGNOSTIC GEMINI - Section vérification appareil injectée dans le prompt`);
    }
    
    // Utiliser la même méthode pour toutes les parties, y compris le bas du téléphone
    // Appliquer le prompt tel quel, sans modification ou instructions supplémentaires
    const imageData = await this.imageToBase64(filePath);
    const mimeType = path.extname(filePath).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg';
    const startTime = Date.now();
    
    // Configuration standard du modèle pour toutes les analyses
    const model = this.genAI!.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig: {
        temperature: 0,   // Température à 0 pour des réponses déterministes
        maxOutputTokens: 4096,
        topP: 0.95,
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
    
    console.log(`Analyse de la partie "${partType}" avec température=0, prompt standard`);
    
    try {
      const result = await model.generateContent([
        promptToUse,  // Utilisation du prompt (avec vérification appareil si applicable)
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
      
      // Traiter la réponse naturelle de l'API
      console.log(`DIAGNOSTIC GEMINI - Analyse terminée en ${executionTime}ms`);
      console.log(`DIAGNOSTIC GEMINI - Réponse brute reçue (longueur: ${responseText.length} caractères)`);
      
      // Extraire et parser le JSON de la réponse
      try {
        const openBrace = responseText.indexOf('{');
        const closeBrace = responseText.lastIndexOf('}');
        
        if (openBrace !== -1 && closeBrace !== -1 && openBrace < closeBrace) {
          let jsonStr = responseText.substring(openBrace, closeBrace + 1);
          
          // Correction pour gérer les plages comme "2-3" dans les comptages
          jsonStr = jsonStr.replace(/"count":\s*(\d+)-(\d+)/g, (match, num1, num2) => {
            // Utilise la valeur maximale de la plage
            return `"count": ${num2}`;
          });
          
          const parsedResponse = JSON.parse(jsonStr);
          
          return {
            ...parsedResponse,
            executionTime,
            partType
          };
        } else {
          throw new Error("Format JSON non détecté dans la réponse");
        }
      } catch (jsonError) {
        console.error("Erreur lors du parsing de la réponse JSON:", jsonError);
        
        // Si le parsing échoue, retourner un objet avec la réponse textuelle
        return {
          executionTime,
          partType,
          error: "Impossible d'extraire des données structurées de la réponse",
          rawText: responseText
        };
      }
      
    } catch (error) {
      console.error("Erreur lors de l'analyse de l'image:", error);
      
      return {
        error: "Erreur lors de l'analyse de l'image",
        executionTime: Date.now() - startTime,
        partType,
        errorMessage: error instanceof Error ? error.message : "Erreur inconnue"
      };
    }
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
          temperature: 0,      // Température à 0 pour des réponses déterministes comme demandé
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
      
      // Générer la réponse avec Gemini - utiliser le prompt tel quel sans ajout d'instructions
      console.log(`Analyse du bas avec paramètres standards: température=0, prompt standard`);
      const result = await model.generateContent([
        promptTemplate,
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
        
        // En dernier recours, retourner un objet avec la réponse textuelle brute
        console.log(`DIAGNOSTIC GEMINI - Aucun grade identifiable dans la réponse, retour de la réponse brute`);
        return {
          executionTime,
          rawText: responseText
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