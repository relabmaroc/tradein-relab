import { Express, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { analyzeImageWithGemini } from '../gemini-service';
import { BOTTOM_ANALYSIS_PROMPT } from '../prompts/bottom-analysis-prompt';
import { LEFT_ANALYSIS_PROMPT } from '../prompts/left-analysis-prompt';
import { RIGHT_ANALYSIS_PROMPT } from '../prompts/right-analysis-prompt';
import { TOP_ANALYSIS_PROMPT } from '../prompts/top-analysis-prompt';
import BACK_ANALYSIS_PROMPT from '../prompts/back-analysis-prompt';

// Configuration de Multer pour le téléchargement de fichiers
const upload = multer({ 
  dest: 'uploads/debug/',
  limits: { fileSize: 10 * 1024 * 1024 } // 10 MB
});

if (!fs.existsSync('uploads/debug')) {
  fs.mkdirSync('uploads/debug', { recursive: true });
}

if (!fs.existsSync('uploads/debug/results')) {
  fs.mkdirSync('uploads/debug/results', { recursive: true });
}

// Type définitions
interface MaterialTestResult {
  imagePath: string;
  partType: string;
  identifiedMaterial: string;
  fullResponse: any;
  timestamp: string;
  executionTime: number;
}

/**
 * Configuration des routes de débogage pour tester l'identification des matériaux
 */
export function setupDebugRoutes(app: Express) {
  // Route pour tester l'identification des matériaux
  app.post('/api/debug/test-material', upload.single('image'), async (req: Request, res: Response) => {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Aucune image téléchargée' });
    }

    const partType = req.body.partType || 'bottom';
    let prompt = '';

    // Sélectionner le prompt approprié en fonction du type de partie
    switch (partType) {
      case 'bottom':
        prompt = BOTTOM_ANALYSIS_PROMPT;
        break;
      case 'left':
        prompt = LEFT_ANALYSIS_PROMPT;
        break;
      case 'right':
        prompt = RIGHT_ANALYSIS_PROMPT;
        break;
      case 'top':
        prompt = TOP_ANALYSIS_PROMPT;
        break;
      case 'back':
        prompt = BACK_ANALYSIS_PROMPT;
        break;
      default:
        prompt = BOTTOM_ANALYSIS_PROMPT;
    }

    try {
      const startTime = new Date().getTime();
      const result = await analyzeImageWithGemini(
        req.file.path,
        prompt,
        partType
      );
      const endTime = new Date().getTime();
      const executionTime = endTime - startTime;

      // Extraire le matériau identifié
      let identifiedMaterial = 'non identifié';
      try {
        if (typeof result === 'string') {
          const match = result.match(/"material":\s*"([^"]+)"/);
          if (match && match[1]) {
            identifiedMaterial = match[1];
          }
        } else if (result && result.material) {
          identifiedMaterial = result.material;
        }
      } catch (e) {
        console.error('Erreur lors de l\'extraction du matériau:', e);
      }

      // Enregistrer les résultats pour référence future
      const timestamp = new Date().toISOString().replace(/:/g, '-');
      const fileName = path.basename(req.file.path);
      const resultData: MaterialTestResult = {
        imagePath: req.file.path,
        partType,
        identifiedMaterial,
        fullResponse: result,
        timestamp,
        executionTime
      };

      // Enregistrer le résultat dans un fichier JSON
      const resultPath = path.join('uploads/debug/results', `${fileName}-${timestamp}.json`);
      fs.writeFileSync(resultPath, JSON.stringify(resultData, null, 2));

      // Créer une copie de l'image avec le matériau identifié dans le nom
      const originalImagePath = req.file.path;
      const materialImagePath = path.join(
        'uploads/debug',
        `${path.parse(fileName).name}_${identifiedMaterial}_${timestamp}${path.parse(fileName).ext}`
      );
      fs.copyFileSync(originalImagePath, materialImagePath);

      return res.json({
        success: true,
        identifiedMaterial,
        imagePath: req.file.path,
        materialImagePath,
        resultPath,
        executionTime,
        result
      });
    } catch (error) {
      console.error('Erreur lors de l\'analyse de l\'image:', error);
      return res.status(500).json({
        success: false,
        error: `Erreur lors de l'analyse: ${error.message || 'Erreur inconnue'}`
      });
    }
  });

  // Route pour obtenir la liste des résultats de test
  app.get('/api/debug/test-results', (req: Request, res: Response) => {
    try {
      const resultsDir = 'uploads/debug/results';
      
      if (!fs.existsSync(resultsDir)) {
        return res.json({ success: true, results: [] });
      }
      
      const files = fs.readdirSync(resultsDir)
        .filter(file => file.endsWith('.json'))
        .map(file => {
          const filePath = path.join(resultsDir, file);
          const stats = fs.statSync(filePath);
          try {
            const content = fs.readFileSync(filePath, 'utf8');
            const data = JSON.parse(content);
            return {
              fileName: file,
              path: filePath,
              timestamp: data.timestamp || stats.mtime.toISOString(),
              partType: data.partType || 'unknown',
              identifiedMaterial: data.identifiedMaterial || 'unknown'
            };
          } catch (e) {
            return {
              fileName: file,
              path: filePath,
              timestamp: stats.mtime.toISOString(),
              partType: 'error',
              identifiedMaterial: 'error parsing JSON'
            };
          }
        })
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      
      return res.json({ success: true, results: files });
    } catch (error) {
      console.error('Erreur lors de la récupération des résultats de test:', error);
      return res.status(500).json({
        success: false,
        error: `Erreur lors de la récupération des résultats: ${error.message || 'Erreur inconnue'}`
      });
    }
  });

  // Route pour obtenir un résultat de test spécifique
  app.get('/api/debug/test-result/:fileName', (req: Request, res: Response) => {
    try {
      const fileName = req.params.fileName;
      const filePath = path.join('uploads/debug/results', fileName);
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, error: 'Fichier non trouvé' });
      }
      
      const content = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(content);
      
      return res.json({ success: true, result: data });
    } catch (error) {
      console.error('Erreur lors de la récupération du résultat de test:', error);
      return res.status(500).json({
        success: false,
        error: `Erreur lors de la récupération du résultat: ${error.message || 'Erreur inconnue'}`
      });
    }
  });

  console.log('Routes de débogage d\'identification des matériaux configurées');
}