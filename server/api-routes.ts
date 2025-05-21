import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { uploadService } from './upload-service';
import { screenAnalysisService } from './screen-analysis-service';
import { otherPartsAnalysisService } from './other-parts-analysis-service';
import { flexibleAnalysisService } from './flexible-analysis-service';
import { simplifiedScreenService } from './simplified-screen-service';
// Service d'analyse simplifiée du bas supprimé (plus utilisé)
import { analysisHistoryService } from './analysis-history-service';
import { reportAnalysisService } from './report-analysis-service';
import { DETAILED_ANALYSIS_PROMPT } from './gemini-service';
import fs from 'fs';

// Configuration de Multer
const memoryStorage = multer.memoryStorage();
const upload = multer({ 
  storage: memoryStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limite à 10 Mo
  }
});

export function registerApiRoutes(app: express.Express) {
  // Endpoint pour analyser un écran de téléphone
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
        message: 'Analyse d\'écran terminée avec succès',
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
  
  // Endpoint pour analyser une coque arrière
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

      // Vérifier si le service d'analyse est disponible
      if (!flexibleAnalysisService.isAvailable()) {
        return res.status(503).json({
          success: false,
          message: 'Le service d\'analyse n\'est pas disponible',
          error: 'Services IA non configurés'
        });
      }

      // Analyser l'image avec un prompt personnalisé
      const format = outputFormat || 'text';
      const analysisResult = await flexibleAnalysisService.analyzeImageWithCustomPrompt(
        absoluteFilePath,
        prompt,
        format
      );

      // Retourner les résultats de l'analyse
      return res.status(200).json({
        success: true,
        message: 'Analyse personnalisée terminée avec succès',
        result: analysisResult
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

  // NOTE: Les routes de tests séquentiels (/api/analyze/screen-off, /api/analyze/back, etc.)
  // ont été déplacées vers routes.ts et nécessitent une authentification pour être utilisées
  // Voir server/routes.ts pour les implémentations authentifiées

  // Endpoint pour l'analyse de rapports de diagnostic avec OCR
  app.post('/api/analyze-diagnostic-report', upload.single('reportImage'), async (req: Request, res: Response) => {
    try {
      console.log('[ReportAnalysis] Nouvelle demande d\'analyse de rapport reçue');

      // Vérifier si un fichier a été téléchargé
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Aucun fichier téléchargé',
          error: 'L\'image du rapport est requise'
        });
      }

      const uploadedFile = req.file;
      console.log(`[ReportAnalysis] Fichier uploadé: ${uploadedFile.originalname} (${uploadedFile.size} octets)`);

      // Créer le répertoire d'upload si nécessaire
      const uploadDir = path.join(process.cwd(), 'uploads', 'report-analysis');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      // Générer un nom de fichier unique
      const timestamp = Date.now();
      const fileExtension = path.extname(uploadedFile.originalname) || '.jpeg';
      const newFilename = `report-${timestamp}-${Math.floor(Math.random() * 1000000000)}${fileExtension}`;
      const filePath = path.join(uploadDir, newFilename);

      // Enregistrer le fichier
      fs.writeFileSync(filePath, uploadedFile.buffer);
      console.log(`[ReportAnalysis] Fichier enregistré: ${filePath}`);

      // Analyser le rapport
      const analysis = await reportAnalysisService.analyzeReportImage(filePath);

      if (!analysis.success) {
        return res.status(500).json({
          success: false,
          message: 'Échec de l\'analyse du rapport',
          error: analysis.error
        });
      }

      // Renvoyer le résultat
      return res.status(200).json({
        success: true,
        message: 'Analyse du rapport terminée avec succès',
        result: analysis.data,
        imageUrl: `/uploads/report-analysis/${newFilename}`
      });
    } catch (error) {
      console.error('[ReportAnalysis] Erreur:', error);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse du rapport',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  // Retourne le app pour permettre le chaînage
  return app;
}
