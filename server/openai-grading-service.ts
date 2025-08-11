import fs from 'fs';
import path from 'path';
import { openaiVisionService } from './openai-vision-service';

/**
 * Service d'analyse et notation des appareils utilisant OpenAI GPT-4o
 * Remplace le système Gemini pour éviter les limitations de quota
 */

// Prompt d'analyse d'écran avec barème officiel et instructions d'objectivité
const SCREEN_ANALYSIS_PROMPT = `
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

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication de la note attribuée",
  "cracks_present": true/false,
  "cracks_description": "Description des fissures ou 'Aucune fissure observée'",
  "scratch_count": nombre_de_rayures_distinctes,
  "prominent_damage": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires incluant les limites de l'analyse"
}
`;

// Prompt d'analyse pour les coques (dos) de téléphone
const BACK_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des coques arrière de smartphone. Analysez l'image fournie montrant l'arrière d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de la COQUE ARRIÈRE, conformément à l'échelle de notation suivante:

## ÉCHELLE DE NOTATION DE LA COQUE ARRIÈRE :

* **A+ :** État parfait. Aucune rayure, éraflure ou défaut visible.
* **A :** Présence uniquement de micro-rayures très fines, à peine visibles.
* **B :** Présence de quelques rayures distinctes mais non profondes et/ou signes d'usure légers.
* **C :** Présence de rayures distinctes, bosses légères ou usure modérée.
* **D :** Présence de dommages importants, bosses profondes, fissures ou bris.

## RÈGLES IMPORTANTES :

1. Toute fissure ou bris entraîne automatiquement la note 'D', ignorant les autres défauts.
2. Concentrez-vous EXCLUSIVEMENT sur l'état du dos et des bords du téléphone.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

## INSTRUCTIONS POUR UNE ÉVALUATION OBJECTIVE :

* Ne faites pas d'hypothèses ou d'interprétations subjectives sur l'état du téléphone.
* Basez votre note uniquement sur des preuves visuelles claires et non ambiguës.
* Distinguez les dommages réels des reflets, ombres ou artefacts de l'image.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "cracks_present": true/false,
  "cracks_description": "Description ou 'Aucun observé'",
  "scratch_count": nombre,
  "prominent_damage": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`;

// Prompt d'analyse pour le bas du téléphone
const BOTTOM_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état du bas des smartphones. Analysez l'image fournie montrant le bas d'un smartphone (port de charge, haut-parleurs, microphones). Votre tâche est d'attribuer une note basée sur l'état cosmétique et fonctionnel du BAS du téléphone.

## ÉCHELLE DE NOTATION DU BAS :

* **A+ :** État parfait. Ports propres, aucune rayure, aucun débris.
* **A :** Quelques micro-rayures très fines, ports légèrement poussiéreux.
* **B :** Rayures visibles, débris légers dans les ports, usure modérée.
* **C :** Rayures importantes, débris dans les ports, usure claire.
* **D :** Dommages aux ports, corrosion, débris importants ou ports bloqués.

## ÉLÉMENTS À ANALYSER :

1. **Port de charge** : propreté, absence de débris, état des connecteurs
2. **Haut-parleurs** : grilles intactes, absence de débris
3. **Microphones** : ouvertures dégagées
4. **Vis et connecteurs** : état général, absence de corrosion
5. **Cadre/châssis** : rayures, bosses, intégrité

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "port_condition": "état du port de charge",
  "speaker_condition": "état des haut-parleurs",
  "debris_present": true/false,
  "debris_description": "Description des débris ou 'Aucun observé'",
  "scratch_count": nombre,
  "prominent_damage": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires"
}
`;

// Prompt d'analyse pour les côtés du téléphone
const SIDE_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des côtés de smartphone. Analysez l'image fournie montrant le côté d'un smartphone (boutons, cadre, antennes). Votre tâche est d'attribuer une note basée sur l'état cosmétique du CÔTÉ du téléphone.

## ÉCHELLE DE NOTATION DES CÔTÉS :

* **A+ :** État parfait. Aucune rayure, boutons intacts, cadre parfait.
* **A :** Quelques micro-rayures très fines, boutons fonctionnels.
* **B :** Rayures visibles, légers impacts sur le cadre.
* **C :** Rayures importantes, impacts visibles, usure du cadre.
* **D :** Dommages importants, boutons endommagés, déformations.

## ÉLÉMENTS À ANALYSER :

1. **Boutons** : volume, alimentation, autres contrôles
2. **Cadre métallique/plastique** : rayures, bosses, intégrité
3. **Antennes** : bandes visibles, état général
4. **Connecteurs** : SIM, autres ports latéraux
5. **Jointures** : assemblage, espaces, alignement

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "button_condition": "état des boutons",
  "frame_condition": "état du cadre",
  "scratch_count": nombre,
  "prominent_damage": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires"
}
`;

// Mapping des prompts par type de partie
const ANALYSIS_PROMPTS = {
  'screen': SCREEN_ANALYSIS_PROMPT,
  'screen-off': SCREEN_ANALYSIS_PROMPT,
  'back': BACK_ANALYSIS_PROMPT,
  'bottom': BOTTOM_ANALYSIS_PROMPT,
  'left': SIDE_ANALYSIS_PROMPT,
  'right': SIDE_ANALYSIS_PROMPT,
  'top': SIDE_ANALYSIS_PROMPT
};

/**
 * Service pour l'analyse et la notation des appareils avec OpenAI
 */
export class OpenAIGradingService {
  /**
   * Vérifie si le service est disponible
   */
  isAvailable(): boolean {
    return openaiVisionService.isAvailable();
  }

  /**
   * Analyse une image de partie d'appareil et retourne une note
   * @param filePath Chemin vers l'image à analyser
   * @param partType Type de partie (screen, back, bottom, left, right, top)
   * @returns Résultat de l'analyse avec note
   */
  async analyzeDevicePart(filePath: string, partType: string): Promise<any> {
    try {
      console.log(`[OpenAI Grading] Analyse de la partie "${partType}" : ${filePath}`);

      // Vérifier si le fichier existe
      if (!fs.existsSync(filePath)) {
        throw new Error(`Le fichier ${filePath} n'existe pas`);
      }

      // Sélectionner le prompt approprié
      const prompt = ANALYSIS_PROMPTS[partType as keyof typeof ANALYSIS_PROMPTS];
      if (!prompt) {
        console.warn(`[OpenAI Grading] Aucun prompt trouvé pour "${partType}", utilisation du prompt écran par défaut`);
        // Utiliser le prompt d'écran par défaut
        const defaultPrompt = ANALYSIS_PROMPTS['screen'];
        const result = await openaiVisionService.analyzeImageWithJSON(filePath, defaultPrompt);
        return { ...result, partType, usedDefaultPrompt: true };
      }

      // Analyser l'image avec OpenAI
      const result = await openaiVisionService.analyzeImageWithJSON(filePath, prompt);
      
      console.log(`[OpenAI Grading] Analyse terminée pour "${partType}"`);
      
      return {
        ...result,
        partType,
        usedDefaultPrompt: false
      };
    } catch (error) {
      console.error(`[OpenAI Grading] Erreur lors de l'analyse de "${partType}":`, error);
      throw error;
    }
  }

  /**
   * Analyse spécifique pour l'écran
   */
  async analyzeScreen(filePath: string): Promise<any> {
    return this.analyzeDevicePart(filePath, 'screen');
  }

  /**
   * Analyse spécifique pour la coque arrière
   */
  async analyzeBack(filePath: string): Promise<any> {
    return this.analyzeDevicePart(filePath, 'back');
  }

  /**
   * Analyse spécifique pour le bas de l'appareil
   */
  async analyzeBottom(filePath: string): Promise<any> {
    return this.analyzeDevicePart(filePath, 'bottom');
  }

  /**
   * Analyse spécifique pour les côtés de l'appareil
   */
  async analyzeSide(filePath: string, side: 'left' | 'right' | 'top'): Promise<any> {
    return this.analyzeDevicePart(filePath, side);
  }

  /**
   * Convertit une note en score numérique
   */
  gradeToScore(grade: string): number {
    switch (grade?.toUpperCase()) {
      case 'A+': return 100;
      case 'A': return 85;
      case 'B+': return 80;
      case 'B': return 70;
      case 'C+': return 60;
      case 'C': return 50;
      case 'D+': return 40;
      case 'D': return 30;
      case 'F': return 10;
      default: return 0;
    }
  }

  /**
   * Sauvegarde les résultats d'analyse pour debug
   */
  private saveAnalysisResult(partType: string, result: any, filename: string): void {
    try {
      const resultsDir = path.join(process.cwd(), 'temp', 'analysis');
      if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
      }
      
      const resultPath = path.join(resultsDir, filename);
      fs.writeFileSync(resultPath, JSON.stringify(result, null, 2), 'utf-8');
      console.log(`[OpenAI Grading] Résultat sauvegardé: ${resultPath}`);
    } catch (error) {
      console.error('[OpenAI Grading] Erreur lors de la sauvegarde:', error);
    }
  }
}

// Exporter une instance unique du service
export const openaiGradingService = new OpenAIGradingService();