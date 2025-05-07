import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { uploadService } from './upload-service';
import { screenAnalysisService } from './screen-analysis-service';
import { otherPartsAnalysisService } from './other-parts-analysis-service';
import { flexibleAnalysisService } from './flexible-analysis-service';
import { simplifiedScreenService } from './simplified-screen-service';
import { DETAILED_ANALYSIS_PROMPT } from './gemini-service';

import fs from 'fs';

// Configuration de Multer
// Option 1: Utilisation du stockage en mémoire pour éviter les problèmes d'accès au disque
const memoryStorage = multer.memoryStorage();
const upload = multer({ 
  storage: memoryStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limite à 10 Mo
  }
});

// Fonction pour configurer les routes API
export function configureApiRoutes(app: express.Express): void {
  // Endpoint pour télécharger une image
  app.post('/api/upload-image', upload.single('image'), async (req: Request, res: Response) => {
    try {
      console.log('Réception d\'une requête d\'upload d\'image');
      
      // Vérifier si un fichier a été uploadé
      if (!req.file) {
        console.error('Aucun fichier n\'a été téléversé dans la requête');
        return res.status(400).json({
          success: false,
          message: 'Aucun fichier n\'a été téléversé',
          error: 'Fichier manquant'
        });
      }
      
      console.log(`Fichier reçu: ${req.file.originalname}, taille: ${req.file.size} octets, mimetype: ${req.file.mimetype}, chemin temporaire: ${req.file.path}`);

      // Obtenir le type de partie (écran par défaut)
      const partType = req.body.partType || 'screen';
      console.log(`Type de partie: ${partType}`);

      // Avec memoryStorage, req.file.path n'existe pas, mais nous avons req.file.buffer
      if (!req.file.buffer) {
        console.error(`Le buffer du fichier est vide ou inexistant`);
        return res.status(500).json({
          success: false,
          message: 'Erreur lors du traitement de l\'image',
          error: 'Le contenu du fichier n\'a pas été reçu correctement'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      console.log('Tentative de sauvegarde du fichier depuis le buffer mémoire...');
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, partType);
      console.log(`Fichier sauvegardé avec succès à ${filePath}`);

      // Retourner les informations sur le fichier sauvegardé
      return res.status(200).json({
        success: true,
        partType,
        filePath,
        fileName,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        originalName: req.file.originalname,
        uploadTime: new Date().toISOString(),
        message: 'Image téléchargée avec succès'
      });
    } catch (error) {
      console.error('Erreur lors de l\'upload d\'image:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors du traitement de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  // Endpoint pour lister les images téléchargées
  app.get('/api/uploads/list/:partType?', async (req: Request, res: Response) => {
    try {
      const partType = req.params.partType;
      const files = await uploadService.listFiles(partType);

      return res.status(200).json({
        success: true,
        partType: partType || 'all',
        files,
        count: files.length
      });
    } catch (error) {
      console.error('Erreur lors de la récupération de la liste des images:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération de la liste des images',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  // Endpoint pour analyser un écran
  app.post('/api/analyze-screen', async (req: Request, res: Response) => {
    try {
      const { filePath } = req.body;

      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }

      // Convertir le chemin relatif en chemin absolu
      const absoluteFilePath = path.join(process.cwd(), filePath);

      console.log(`Demande d'analyse d'écran pour l'image: ${absoluteFilePath}`);

      // Vérifier si le service d'analyse est disponible
      if (!screenAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image d'écran
      const analysisResult = await screenAnalysisService.analyzeScreenImage(absoluteFilePath);

      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse terminée avec succès',
        result: analysisResult,
        executionTime: analysisResult.executionTime
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse d\'écran:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Endpoint pour analyser la coque arrière
  app.post('/api/analyze-back', async (req: Request, res: Response) => {
    try {
      const { filePath } = req.body;

      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }

      // Convertir le chemin relatif en chemin absolu
      const absoluteFilePath = path.join(process.cwd(), filePath);

      console.log(`Demande d'analyse de coque arrière pour l'image: ${absoluteFilePath}`);

      // Vérifier si le service d'analyse est disponible
      if (!otherPartsAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image de la coque arrière
      const analysisResult = await otherPartsAnalysisService.analyzeBackImage(absoluteFilePath);

      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse de coque arrière terminée avec succès',
        result: analysisResult,
        executionTime: analysisResult.executionTime
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse de la coque arrière:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Endpoint pour analyser les ports inférieurs
  app.post('/api/analyze-ports', async (req: Request, res: Response) => {
    try {
      const { filePath } = req.body;

      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }

      // Convertir le chemin relatif en chemin absolu
      const absoluteFilePath = path.join(process.cwd(), filePath);

      console.log(`Demande d'analyse des ports pour l'image: ${absoluteFilePath}`);

      // Vérifier si le service d'analyse est disponible
      if (!otherPartsAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image des ports
      const analysisResult = await otherPartsAnalysisService.analyzeBottomPortsImage(absoluteFilePath);

      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse des ports terminée avec succès',
        result: analysisResult,
        executionTime: analysisResult.executionTime
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse des ports:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Endpoint pour analyse flexible avec prompt personnalisé
  app.post('/api/analyze-custom', async (req: Request, res: Response) => {
    try {
      const { filePath, prompt, outputFormat } = req.body;

      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }

      if (!prompt) {
        return res.status(400).json({
          success: false,
          message: 'Prompt d\'analyse requis',
          error: 'prompt est requis'
        });
      }

      // Convertir le chemin relatif en chemin absolu
      const absoluteFilePath = path.join(process.cwd(), filePath);

      console.log(`Demande d'analyse personnalisée pour l'image: ${absoluteFilePath}`);
      console.log(`Prompt utilisé: ${prompt.substring(0, 100)}...`);

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt personnalisé
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath, 
        prompt,
        outputFormat
      );

      // Si le résultat contient une note, calculer le score
      if (analysisResult.overall_grade) {
        analysisResult.score = flexibleAnalysisService.calculateScoreFromGrade(analysisResult.overall_grade);
      }

      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse personnalisée terminée avec succès',
        result: analysisResult,
        executionTime: analysisResult.executionTime
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse personnalisée:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // Endpoint pour analyse d'écran simplifiée (retourne uniquement la note)
  app.post('/api/screen-grade', async (req: Request, res: Response) => {
    try {
      const { filePath } = req.body;

      if (!filePath) {
        return res.status(400).json({
          success: false,
          message: 'Chemin de fichier requis',
          error: 'filePath est requis'
        });
      }

      // Convertir le chemin relatif en chemin absolu
      const absoluteFilePath = path.join(process.cwd(), filePath);

      console.log(`Demande d'analyse simplifiée d'écran pour l'image: ${absoluteFilePath}`);

      // Vérifier si le service d'analyse est disponible
      if (!simplifiedScreenService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Obtenir simplement la note de l'écran
      const startTime = Date.now();
      const grade = await simplifiedScreenService.getScreenGrade(absoluteFilePath);
      const executionTime = Date.now() - startTime;
      
      // Calculer le score basé sur la note
      const score = simplifiedScreenService.calculateScoreFromGrade(grade);

      // Retourner la note et le score
      return res.status(200).json({
        success: true,
        message: 'Analyse de la note d\'écran terminée avec succès',
        result: {
          grade,
          score
        },
        executionTime
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse simplifiée d\'écran:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  // ROUTES DE TESTS SÉQUENTIELS - Chaque test a sa route dédiée
  
  // 1. Test d'écran éteint
  app.post('/api/analyze/screen-off', upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Aucune photo téléchargée',
          error: 'Photo manquante'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, 'screen-off');
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse d'écran éteint pour l'image: ${fileName}`);

      // Prompt spécifique pour l'écran éteint
      const screenOffPrompt = `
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
  "partType": "screen-off",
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
}`;

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt spécifique à l'écran éteint
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        screenOffPrompt,
        'JSON'
      );
      
      // Nettoyer le fichier temporaire après l'analyse
      // Note: Nous gardons le fichier dans le répertoire uploads plutôt que de le supprimer
      // fs.unlinkSync(absoluteFilePath);

      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse d\'écran éteint terminée avec succès',
        partType: 'screen-off',
        result: analysisResult,
        fileName,
        filePath
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse d\'écran éteint:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // 2. Test de la coque arrière
  app.post('/api/analyze/back', upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Aucune photo téléchargée',
          error: 'Photo manquante'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, 'back');
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse de la coque arrière pour l'image: ${fileName}`);

      // Prompt spécifique pour la coque arrière
      const backPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image de la coque arrière d'un téléphone mobile et évalue son état selon les critères suivants:

1. Recherche de rayures sur la coque
2. État des objectifs de caméra
3. Présence de bosses ou déformations
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "back",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDirt": (true/false),
  "isCracked": (true/false),
  "cameraLensScratched": (true/false),
  "hasDents": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Porte une attention particulière à l'état des capteurs de caméra et vérifie si des rayures sont présentes sur les objectifs, ce qui est un défaut majeur.`;

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt spécifique à la coque arrière
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        backPrompt,
        'JSON'
      );
      
      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse de la coque arrière terminée avec succès',
        partType: 'back',
        result: analysisResult,
        fileName,
        filePath
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse de la coque arrière:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // 3. Test du côté supérieur
  app.post('/api/analyze/top', upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Aucune photo téléchargée',
          error: 'Photo manquante'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, 'top');
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse du côté supérieur pour l'image: ${fileName}`);

      // Prompt spécifique pour le côté supérieur
      const topPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté supérieur d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. Présence de déformations ou bosses
3. État des éléments présents (microphone, port IR, etc.)
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "top",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement si le cadre présente des signes d'impact ou de chute et si les joints semblent intacts, ce qui pourrait affecter l'étanchéité.`;

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt spécifique au côté supérieur
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        topPrompt,
        'JSON'
      );
      
      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse du côté supérieur terminée avec succès',
        partType: 'top',
        result: analysisResult,
        fileName,
        filePath
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse du côté supérieur:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // 4. Test du côté droit
  app.post('/api/analyze/right', upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Aucune photo téléchargée',
          error: 'Photo manquante'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, 'right');
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse du côté droit pour l'image: ${fileName}`);

      // Prompt spécifique pour le côté droit
      const rightPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté droit d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État des boutons (alimentation/volume)
3. Présence de déformations ou bosses
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "right",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "buttonWear": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état des boutons et s'ils présentent des signes d'usure excessive, ce qui pourrait indiquer des problèmes fonctionnels.`;

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt spécifique au côté droit
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        rightPrompt,
        'JSON'
      );
      
      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse du côté droit terminée avec succès',
        partType: 'right',
        result: analysisResult,
        fileName,
        filePath
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse du côté droit:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // 5. Test du côté gauche
  app.post('/api/analyze/left', upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Aucune photo téléchargée',
          error: 'Photo manquante'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, 'left');
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse du côté gauche pour l'image: ${fileName}`);

      // Prompt spécifique pour le côté gauche
      const leftPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté gauche d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État des boutons (volume/silencieux)
3. État du tiroir SIM si visible
4. Présence de déformations ou bosses

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "left",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "buttonWear": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état des boutons de volume et s'ils présentent des signes d'usure excessive, ainsi que l'état du tiroir SIM qui peut présenter des rayures dues aux insertions répétées.`;

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt spécifique au côté gauche
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        leftPrompt,
        'JSON'
      );
      
      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse du côté gauche terminée avec succès',
        partType: 'left',
        result: analysisResult,
        fileName,
        filePath
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse du côté gauche:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  // 6. Test du côté inférieur
  app.post('/api/analyze/bottom', upload.single('photo'), async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: 'Aucune photo téléchargée',
          error: 'Photo manquante'
        });
      }

      // Sauvegarder le fichier dans le répertoire approprié
      const { filePath, fileName } = await uploadService.saveFileFromBuffer(req.file, 'bottom');
      const absoluteFilePath = path.join(process.cwd(), filePath);
      
      console.log(`Demande d'analyse du côté inférieur pour l'image: ${fileName}`);

      // Prompt spécifique pour le côté inférieur
      const bottomPrompt = `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté inférieur d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État du port de charge
3. État des haut-parleurs et microphones
4. Présence de saleté ou de débris

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "bottom",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "portDamage": (true/false),
  "hasDirt": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état du port de charge qui est souvent endommagé ou encrassé par l'usage quotidien, ce qui pourrait indiquer des problèmes de chargement.`;

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec le prompt spécifique au côté inférieur
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        bottomPrompt,
        'JSON'
      );
      
      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse du côté inférieur terminée avec succès',
        partType: 'bottom',
        result: analysisResult,
        fileName,
        filePath
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse du côté inférieur:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
}