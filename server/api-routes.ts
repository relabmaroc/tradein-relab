import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { uploadService } from './upload-service';
import { screenAnalysisService } from './screen-analysis-service';
import { otherPartsAnalysisService } from './other-parts-analysis-service';
import { flexibleAnalysisService } from './flexible-analysis-service';
import { simplifiedScreenService } from './simplified-screen-service';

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
}