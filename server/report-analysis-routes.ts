import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { reportAnalysisService } from './report-analysis-service';
import { appleSerialService } from './apple-serial-service';

// Configuration de Multer pour le téléchargement des rapports
const memoryStorage = multer.memoryStorage();
const upload = multer({ 
  storage: memoryStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limite à 10 Mo
  }
});

// Création du routeur dédié aux analyses de rapports
export const reportRouter = express.Router();

// Route pour l'analyse de rapports de diagnostic avec OCR
reportRouter.post('/analyze', upload.single('reportImage'), async (req: Request, res: Response) => {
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
    const startTime = Date.now();
    const analysis = await reportAnalysisService.analyzeReportImage(filePath);
    const executionTime = Date.now() - startTime;

    if (!analysis.success) {
      return res.status(500).json({
        success: false,
        message: 'Échec de l\'analyse du rapport',
        error: analysis.error
      });
    }

    let reportData = analysis.data!;

    // Si nous avons un numéro de série, essayons de récupérer les informations Apple
    if (reportData.serial && reportData.serial !== 'Unknown') {
      console.log(`[ReportAnalysis] Récupération des informations Apple pour le numéro de série: ${reportData.serial}`);
      
      try {
        const appleInfo = await appleSerialService.getDeviceInfo(reportData.serial);
        
        if (appleInfo.success && appleInfo.data) {
          console.log(`[ReportAnalysis] Informations Apple récupérées:`, appleInfo.data);
          
          // Compléter les données avec les informations Apple
          if (appleInfo.data.activationDate && !reportData.activationDate) {
            reportData.activationDate = appleInfo.data.activationDate;
          }
          
          if (appleInfo.data.color && !reportData.color) {
            reportData.color = appleInfo.data.color;
          }
        } else {
          console.log(`[ReportAnalysis] Impossible de récupérer les informations Apple: ${appleInfo.error}`);
        }
      } catch (error) {
        console.error(`[ReportAnalysis] Erreur lors de la récupération des informations Apple:`, error);
      }
    }

    // Renvoyer le résultat
    return res.status(200).json({
      success: true,
      message: 'Analyse du rapport terminée avec succès',
      result: reportData,
      imageUrl: `/uploads/report-analysis/${newFilename}`,
      executionTime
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

// Route pour analyser une image de rapport depuis un chemin de fichier existant
reportRouter.post('/analyze-path', async (req: Request, res: Response) => {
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
    console.log(`[ReportAnalysis] Analyse d'un rapport existant: ${absoluteFilePath}`);

    // Vérifier que le fichier existe
    if (!fs.existsSync(absoluteFilePath)) {
      return res.status(404).json({
        success: false,
        message: 'Fichier non trouvé',
        error: `Le fichier ${filePath} n'existe pas`
      });
    }

    // Analyser le rapport
    const startTime = Date.now();
    const analysis = await reportAnalysisService.analyzeReportImage(absoluteFilePath);
    const executionTime = Date.now() - startTime;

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
      executionTime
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

// Route de test pour le service Apple
reportRouter.get('/test-apple-serial/:serialNumber', async (req: Request, res: Response) => {
  try {
    const { serialNumber } = req.params;
    console.log(`[ReportAnalysis] Test Apple Serial pour: ${serialNumber}`);
    
    const appleInfo = await appleSerialService.getDeviceInfo(serialNumber);
    
    return res.status(200).json({
      success: true,
      message: `Test du service Apple pour le numéro de série: ${serialNumber}`,
      result: appleInfo
    });
  } catch (error) {
    console.error('[ReportAnalysis] Erreur lors du test Apple Serial:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur lors du test du service Apple',
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    });
  }
});

// Fonction pour enregistrer les routes
export function registerReportAnalysisRoutes(app: express.Express) {
  app.use('/api/report', reportRouter);
  console.log('Routes d\'analyse de rapports enregistrées');
  return app;
}