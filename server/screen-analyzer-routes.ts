import { Request, Response, Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { geminiService } from './gemini-service';

// Variable pour stocker le dernier résultat d'analyse
let lastAnalysisResult: any = null;

// Configuration de Multer pour le stockage des fichiers
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Utiliser le répertoire uploads/screen (sans 's' à la fin)
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const screenDir = path.join(uploadsDir, 'screen');
    
    // S'assurer que les deux répertoires existent
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    if (!fs.existsSync(screenDir)) {
      fs.mkdirSync(screenDir, { recursive: true });
    }
    
    cb(null, screenDir);
  },
  filename: (req, file, cb) => {
    // Générer un nom de fichier unique avec timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `screen-${uniqueSuffix}${ext}`);
  }
});

// Filtre pour accepter uniquement les images
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Accepter uniquement les types MIME image
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(null, false);
  }
};

// Configuration de l'upload
const upload = multer({ 
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
  }
});

// Prompt détaillé pour l'analyse d'écran
const SCREEN_ANALYSIS_PROMPT = `
Act as a highly meticulous smartphone screen condition assessor, specializing in identifying and quantifying defects **only on the screen surface**. You will be provided with an image showing the screen of a smartphone.

Your task is to analyze the screen glass for **cracks, scratches (differentiating between prominent and minor, and noting their locations), and significant dirt/smudges**, count the relevant defects, and then assign a specific **Screen Condition Grade** based *only* on the criteria below.

**Defect Definitions & Categorization:**
*   **Crack:** A fracture *through* the glass (line, jagged, spiderweb).
*   **Prominent Scratch:** A scratch that is **immediately noticeable** under normal viewing conditions. Stands out due to **length, depth, width, or contrast**.
*   **Minor Scratch:** A scratch that is **not immediately obvious**. Requires **closer inspection, specific lighting angles, or tilting** to be clearly seen. Includes hairline, fine, short, or faint scratches.
*   **Dirt/Smudge:** Surface contaminants (fingerprints, dust, residue). Note presence but **do not factor into the A+/A/B/C/D grade**.

**Location Descriptors:** Use simple terms like: top-left, top-center, top-right, middle-left, center, middle-right, bottom-left, bottom-center, bottom-right, near [specific] edge.

**Analysis & Counting:**
1.  **Screen Cracks:** Determine if any cracks are present (True/False). If True, describe location and pattern.
2.  **Screen Scratches:**
    *   Identify and count distinct **Prominent Scratches**. For each, record its location and a brief description (e.g., length, shape).
    *   Identify and count distinct **Minor Scratches**. For each, record its location.
3.  **Dirt/Smudges:** Note any significant observations.

**Screen Condition Grading Rules (Apply in this order):**
1.  **Grade D:** If \`screen_cracks_present\` is True.
2.  **Grade C:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 1 or more.
3.  **Grade B:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 5 or more (considered "numerous").
4.  **Grade A:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is between 2 and 4 (inclusive).
5.  **Grade A+:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 0 or 1.

**Handling Uncertainty:**
*   If a mark is ambiguous (dust vs. faint scratch), do *not* include it in scratch counts. Mention in \`uncertain_marks_observed\`.

**Output Format:**
*   Provide your analysis strictly in the following JSON format. The \`screen_condition_grade\` must be determined using the rules above based on your defect findings. Populate all location fields accurately.

**JSON Output Structure:**

{
  "analysis_target": "Screen Surface Defects & Grade (Cracks, Prominent/Minor Scratches with Locations, Dirt)",
  "screen_condition_grade": "string", // Must be one of: "A+", "A", "B", "C", "D"
  "screen_cracks_present": boolean,
  "screen_crack_description": "string", // Describe if present, or "None observed"
  "prominent_scratch_count": number,
  "minor_scratch_count": number,
  "total_distinct_scratch_count": number, // Sum of prominent and minor counts
  "prominent_scratch_details": [ // List of objects, one per prominent scratch
    {
      "location": "string", // e.g., "center", "top-left"
      "description": "string" // e.g., "~1.5cm distinct diagonal line", "deep short mark"
    }
    // Add more objects as needed, or leave empty [] if count is 0
  ],
  "minor_scratch_locations": [ // List of strings, one per minor scratch
    "string" // e.g., "top-right", "middle-left near edge", "bottom-center"
    // Add more strings as needed, or leave empty [] if count is 0
  ],
  "dirt_smudges_observed": "string", // Describe significant dirt/smudges, or "None significant observed"
  "uncertain_marks_observed": "string", // Describe ambiguous marks, or "None observed"
  "assessment_notes": "string" // Notes on image quality/factors affecting assessment
}

---

Now, analyze the provided image based *only* on these instructions, determine the counts, locations, and descriptions, apply the grading rules, and output the resulting JSON object.
`;

// Fonction pour calculer le score à partir du grade
function calculateScoreFromGrade(grade: string): number {
  switch (grade) {
    case 'A+': return 100;
    case 'A': return 90;
    case 'B': return 75;
    case 'C': return 50;
    case 'D': return 25;
    default: return 0;
  }
}

export function registerScreenAnalyzerRoutes(router: Router) {
  // Route pour récupérer le dernier résultat d'analyse (pour débogage)
  router.get('/api/last-analysis-result', (req: Request, res: Response) => {
    if (lastAnalysisResult) {
      // Pour le débogage, enregistrons plus d'informations sur le résultat
      console.log('Dernier résultat d\'analyse disponible à /api/last-analysis-result:');
      console.log(JSON.stringify(lastAnalysisResult, null, 2));
      
      // Essayons d'écrire à nouveau dans le dossier temp
      try {
        const tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        const debugFilePath = path.join(tempDir, 'last-analysis-result.json');
        fs.writeFileSync(debugFilePath, JSON.stringify(lastAnalysisResult, null, 2));
        console.log(`Résultat d'analyse écrit dans: ${debugFilePath}`);
      } catch (error) {
        console.error('Erreur lors de l\'écriture du fichier JSON:', error);
      }
      
      res.status(200).json({
        success: true,
        result: lastAnalysisResult
      });
    } else {
      res.status(404).json({
        success: false,
        message: 'Aucun résultat d\'analyse disponible'
      });
    }
  });
  // Route pour télécharger une image
  router.post('/api/upload-image', upload.single('image'), async (req: Request, res: Response) => {
    try {
      // Vérifier si un fichier a été téléchargé
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Aucune image n\'a été fournie',
          error: 'Fichier requis'
        });
      }
      
      console.log('==== NETTOYAGE DES RÉSULTATS PRÉCÉDENTS ====');
      
      // Réinitialiser la variable qui stocke le dernier résultat
      lastAnalysisResult = null;
      console.log('Variable lastAnalysisResult réinitialisée.');
      
      // Nettoyer les analyses précédentes lors d'un nouvel upload
      const tempDir = path.join(process.cwd(), 'temp');
      if (fs.existsSync(tempDir)) {
        const tempFiles = fs.readdirSync(tempDir);
        console.log(`Contenu du répertoire temp avant nettoyage: ${tempFiles.join(', ')}`);
        
        let filesDeleted = 0;
        // Supprimer les fichiers JSON qui contiennent "analysis" ou "result" dans leur nom
        for (const file of tempFiles) {
          if (file.includes('analysis') || file.includes('result') || file.includes('gemini') || file.includes('.json')) {
            try {
              fs.unlinkSync(path.join(tempDir, file));
              console.log(`✓ Fichier supprimé: ${file}`);
              filesDeleted++;
            } catch (deleteError) {
              console.warn(`✗ Impossible de supprimer le fichier ${file}:`, deleteError);
            }
          }
        }
        console.log(`Nettoyage terminé: ${filesDeleted} fichiers supprimés.`);
        
        // Vérifier le contenu du répertoire après nettoyage
        const remainingFiles = fs.readdirSync(tempDir).filter(f => f.includes('.json'));
        console.log(`Fichiers JSON restants après nettoyage: ${remainingFiles.length > 0 ? remainingFiles.join(', ') : 'aucun'}`);
      } else {
        console.log('Le répertoire temp n\'existe pas encore.');
      }
      console.log('==== FIN DU NETTOYAGE ====');
      
      // Construire le chemin relatif pour le frontend
      const relativePath = path.join('uploads', 'screen', req.file.filename);
      console.log(`Nouvelle image téléchargée: ${relativePath}`);
      
      // Succès
      res.status(200).json({
        success: true,
        filePath: relativePath,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        message: 'Image téléchargée avec succès et analyses précédentes supprimées',
      });
    } catch (error) {
      console.error('Erreur lors de l\'upload d\'image:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors du traitement de l\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  // Route pour analyser l'image avec Gemini
  router.post('/api/analyze-screen', async (req: Request, res: Response) => {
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
      
      console.log(`Analyse d'écran pour: ${absoluteFilePath}`);
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(absoluteFilePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier ${filePath} n'existe pas`
        });
      }
      
      // Vérifier si le service Gemini est disponible
      if (!geminiService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service Gemini n\'est pas disponible',
          error: 'Clé API Gemini non configurée'
        });
      }
      
      // Démarrer le chronomètre pour mesurer le temps d'exécution
      const startTime = Date.now();
      
      try {
        // Nettoyer les analyses précédentes
        // 1. Supprimer les fichiers JSON d'analyse précédents
        let tempAnalysisDir = path.join(process.cwd(), 'temp');
        if (fs.existsSync(tempAnalysisDir)) {
          const tempFiles = fs.readdirSync(tempAnalysisDir);
          
          // Supprimer les fichiers JSON qui contiennent "analysis" dans leur nom
          for (const file of tempFiles) {
            if (file.includes('analysis') || file.includes('gemini-json-result')) {
              try {
                fs.unlinkSync(path.join(tempAnalysisDir, file));
                console.log(`Fichier d'analyse précédent supprimé: ${file}`);
              } catch (deleteError) {
                console.warn(`Impossible de supprimer le fichier ${file}:`, deleteError);
              }
            }
          }
        }
        
        // Analyser l'image avec Gemini (utiliser le prompt par défaut dans geminiService)
        const analysisResult = await geminiService.analyzeImageWithJSON(
          absoluteFilePath
        );
        
        const executionTime = Date.now() - startTime;
        console.log(`Analyse terminée en ${executionTime}ms`);
        
        // Log détaillé pour déboguer le format JSON directement en console
        console.log(`\n\n==== DÉBUT RÉSULTAT ANALYSE JSON DÉTAILLÉ ====`);
        console.log(JSON.stringify(analysisResult, null, 2));
        console.log(`==== FIN RÉSULTAT ANALYSE JSON DÉTAILLÉ ====\n\n`);
        
        // Écrire le résultat dans un fichier pour débogage dans le répertoire temp
        if (!fs.existsSync(tempAnalysisDir)) {
          fs.mkdirSync(tempAnalysisDir, { recursive: true });
        }
        const debugFilePath = path.join(tempAnalysisDir, 'debug-analysis-result.json');
        fs.writeFileSync(debugFilePath, JSON.stringify(analysisResult, null, 2));
        console.log(`Résultat d'analyse écrit dans: ${debugFilePath}`);
        
        // Sauvegarder le dernier résultat pour l'API de débogage
        lastAnalysisResult = analysisResult;
        
        // Calculer le score basé sur le grade
        const score = calculateScoreFromGrade(analysisResult.screen_condition_grade);
        
        // Retourner le résultat avec le score et le temps d'exécution
        return res.status(200).json({
          success: true,
          result: {
            ...analysisResult,
            score,
            executionTime
          }
        });
      } catch (error) {
        console.error('Erreur lors de l\'analyse avec Gemini:', error);
        return res.status(500).json({
          success: false,
          message: 'Erreur lors de l\'analyse avec Gemini',
          error: error instanceof Error ? error.message : 'Erreur inconnue',
          executionTime: Date.now() - startTime
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse d\'écran:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse d\'écran',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
}