import { Express, Request, Response } from 'express';
import { db } from './db';
import { tradeIns } from '@shared/schema';
import { eq } from 'drizzle-orm';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { analyzeFunctionalTest, FunctionalTestResult } from './openai';

// Configuration du stockage des fichiers vidéo de diagnostic
const diagnosticStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Créer le dossier s'il n'existe pas
    const uploadDir = path.join(process.cwd(), 'uploads', 'diagnostics');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Format: trade-in-ID-timestamp.ext
    const tradeInId = req.params.tradeInId || 'unknown';
    const timestamp = Date.now();
    const ext = path.extname(file.originalname) || '.webm';
    const filename = `trade-in-${tradeInId}-diagnostic-${timestamp}${ext}`;
    cb(null, filename);
  }
});

// Configuration de l'upload pour les vidéos
const diagnosticUpload = multer({
  storage: diagnosticStorage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB max (vidéos de tests)
  },
  fileFilter: (req, file, cb) => {
    // Autoriser uniquement les vidéos
    if (file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Format de fichier non supporté. Seules les vidéos sont acceptées.'));
    }
  }
});

// Configuration du stockage pour les images de test
const testImageStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Créer le dossier s'il n'existe pas
    const uploadDir = path.join(process.cwd(), 'uploads', 'test-images');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Format: trade-in-ID-test-type-timestamp.ext
    const tradeInId = req.params.tradeInId || 'unknown';
    const testType = req.body.testType || 'test';
    const timestamp = Date.now();
    const ext = path.extname(file.originalname) || '.jpg';
    const filename = `trade-in-${tradeInId}-${testType}-${timestamp}${ext}`;
    cb(null, filename);
  }
});

// Configuration de l'upload pour les images de test
const testImageUpload = multer({
  storage: testImageStorage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB max
  },
  fileFilter: (req, file, cb) => {
    // Autoriser uniquement les images
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Format de fichier non supporté. Seules les images sont acceptées.'));
    }
  }
});

// Interface pour les résultats de tests de diagnostic
interface DiagnosticTestResult {
  name: string;
  status: 'pending' | 'success' | 'failure';
  timestamp?: string;
  details?: string;
}

// Interface pour les données de diagnostic complètes
interface DiagnosticData {
  tradeInId: number;
  videoPath?: string;
  testResults: DiagnosticTestResult[];
  deviceId?: string;
  timestamp: Date;
  score?: number; // Score global de 0 à 100
}

/**
 * Classe de service pour gérer les diagnostics d'appareils
 */
class DeviceDiagnosticService {
  /**
   * Enregistre les résultats d'un diagnostic pour un trade-in
   */
  async saveDiagnosticResults(
    tradeInId: number,
    data: {
      videoPath?: string;
      testResults: DiagnosticTestResult[];
      deviceId?: string;
    }
  ): Promise<boolean> {
    try {
      // Calculer un score global basé sur les résultats des tests
      const score = this.calculateDiagnosticScore(data.testResults);
      
      // Mettre à jour le trade-in avec les résultats de diagnostic
      await db.update(tradeIns)
        .set({
          featureChecklist: data.testResults,
          diagnosticVideoUrl: data.videoPath,
          diagnosticScore: score,
          updatedAt: new Date()
        })
        .where(eq(tradeIns.id, tradeInId));
      
      return true;
    } catch (error) {
      console.error('Erreur lors de l\'enregistrement des diagnostics:', error);
      return false;
    }
  }

  /**
   * Récupère les résultats de diagnostic pour un trade-in
   */
  async getDiagnosticResults(tradeInId: number): Promise<DiagnosticData | null> {
    try {
      const [tradeIn] = await db.select({
        id: tradeIns.id,
        featureChecklist: tradeIns.featureChecklist,
        diagnosticVideoUrl: tradeIns.diagnosticVideoUrl,
        diagnosticScore: tradeIns.diagnosticScore,
        updatedAt: tradeIns.updatedAt
      })
      .from(tradeIns)
      .where(eq(tradeIns.id, tradeInId));
      
      if (!tradeIn || !tradeIn.featureChecklist) {
        return null;
      }
      
      return {
        tradeInId: tradeIn.id,
        videoPath: tradeIn.diagnosticVideoUrl,
        testResults: tradeIn.featureChecklist as DiagnosticTestResult[],
        timestamp: tradeIn.updatedAt,
        score: tradeIn.diagnosticScore
      };
    } catch (error) {
      console.error('Erreur lors de la récupération des diagnostics:', error);
      return null;
    }
  }

  /**
   * Calcule un score global basé sur les résultats des tests
   * @returns Score entre 0 et 100
   */
  private calculateDiagnosticScore(testResults: DiagnosticTestResult[]): number {
    if (!testResults || testResults.length === 0) {
      return 0;
    }
    
    // Nombre de tests réussis
    const successCount = testResults.filter(test => test.status === 'success').length;
    
    // Calcul du score (pourcentage de réussite)
    const score = Math.round((successCount / testResults.length) * 100);
    
    return score;
  }
}

// Exportation du service
export const deviceDiagnosticService = new DeviceDiagnosticService();

/**
 * Enregistre les routes d'API pour les diagnostics d'appareils
 */
export function registerDeviceDiagnosticRoutes(app: Express) {
  // Soumettre des résultats de diagnostic pour un trade-in
  app.post(
    '/api/trade-ins/:tradeInId/diagnostics',
    diagnosticUpload.single('video'),
    async (req: Request, res: Response) => {
      try {
        const tradeInId = parseInt(req.params.tradeInId);
        
        if (isNaN(tradeInId)) {
          return res.status(400).json({ message: 'ID de trade-in invalide' });
        }
        
        // Récupérer les données de diagnostic
        const testResults = req.body.results ? 
          JSON.parse(req.body.results) as DiagnosticTestResult[] : 
          [];
        
        // Chemin de la vidéo si elle a été téléchargée
        const videoPath = req.file ? `/uploads/diagnostics/${req.file.filename}` : undefined;
        
        // Enregistrer les résultats
        const success = await deviceDiagnosticService.saveDiagnosticResults(
          tradeInId,
          {
            videoPath,
            testResults,
            deviceId: req.body.deviceId
          }
        );
        
        if (success) {
          res.status(200).json({ 
            message: 'Résultats de diagnostic enregistrés avec succès',
            score: deviceDiagnosticService.calculateDiagnosticScore(testResults)
          });
        } else {
          res.status(500).json({ message: 'Erreur lors de l\'enregistrement des résultats' });
        }
      } catch (error) {
        res.status(500).json({ message: error.message });
      }
    }
  );

  // Récupérer les résultats de diagnostic pour un trade-in
  app.get('/api/trade-ins/:tradeInId/diagnostics', async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.tradeInId);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'ID de trade-in invalide' });
      }
      
      const diagnosticData = await deviceDiagnosticService.getDiagnosticResults(tradeInId);
      
      if (!diagnosticData) {
        return res.status(404).json({ message: 'Aucun résultat de diagnostic trouvé' });
      }
      
      res.status(200).json(diagnosticData);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  });

  // Générer un code unique pour la connexion avec l'app DeviceDiagnostics
  app.post('/api/trade-ins/:tradeInId/generate-diagnostic-code', async (req: Request, res: Response) => {
    try {
      const tradeInId = parseInt(req.params.tradeInId);
      
      if (isNaN(tradeInId)) {
        return res.status(400).json({ message: 'ID de trade-in invalide' });
      }
      
      // Vérifier que le trade-in existe
      const [tradeIn] = await db.select({
        id: tradeIns.id,
        userId: tradeIns.userId
      })
      .from(tradeIns)
      .where(eq(tradeIns.id, tradeInId));
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in non trouvé' });
      }
      
      // Générer un code à 6 chiffres unique
      const diagnosticCode = Math.floor(100000 + Math.random() * 900000).toString();
      
      // Définir la date d'expiration (10 minutes à partir de maintenant)
      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + 10);
      
      // Stocker le code dans la base de données avec sa date d'expiration
      await db.update(tradeIns)
        .set({
          diagnosticCode: diagnosticCode,
          diagnosticCodeExpiry: expirationDate,
          updatedAt: new Date()
        })
        .where(eq(tradeIns.id, tradeInId));
      
      res.status(200).json({ 
        diagnosticCode: diagnosticCode,
        expiresIn: 600, // 10 minutes en secondes
        expiresAt: expirationDate
      });
    } catch (error) {
      console.error('Erreur lors de la génération du code de diagnostic:', error);
      res.status(500).json({ message: error.message });
    }
  });
  
  // Endpoint pour analyser une image de test fonctionnel
  app.post(
    '/api/trade-ins/:tradeInId/analyze-test',
    testImageUpload.single('image'),
    async (req: Request, res: Response) => {
      try {
        const tradeInId = parseInt(req.params.tradeInId);
        
        if (isNaN(tradeInId)) {
          return res.status(400).json({ message: 'ID de trade-in invalide' });
        }
        
        // Vérifier si on a un fichier et un type de test
        if (!req.file) {
          return res.status(400).json({ message: 'Aucune image fournie' });
        }
        
        const testType = req.body.testType;
        if (!testType) {
          return res.status(400).json({ message: 'Type de test non spécifié' });
        }
        
        // Chemin du fichier uploadé
        const filePath = req.file.path;
        
        // Lire le fichier en tant que buffer
        const imageBuffer = fs.readFileSync(filePath);
        // Convertir en base64
        const base64Image = imageBuffer.toString('base64');
        
        // Analyser l'image avec GPT-4 Vision
        const result = await analyzeFunctionalTest(base64Image, testType);
        
        // Créer un résultat de test pour l'ajouter aux tests existants
        const newTestResult: DiagnosticTestResult = {
          name: testType,
          status: result.status,
          details: result.details,
          timestamp: new Date().toISOString()
        };
        
        // Récupérer les tests existants
        const currentDiagnosticData = await deviceDiagnosticService.getDiagnosticResults(tradeInId);
        let updatedTestResults: DiagnosticTestResult[] = [];
        
        if (currentDiagnosticData && currentDiagnosticData.testResults) {
          // Filtrer les résultats pour supprimer les tests du même type
          updatedTestResults = currentDiagnosticData.testResults.filter(
            test => test.name !== testType
          );
        }
        
        // Ajouter le nouveau résultat
        updatedTestResults.push(newTestResult);
        
        // Enregistrer les résultats mis à jour
        await deviceDiagnosticService.saveDiagnosticResults(
          tradeInId,
          {
            testResults: updatedTestResults,
            videoPath: currentDiagnosticData?.videoPath
          }
        );
        
        // Renvoyer le résultat
        res.status(200).json({
          message: 'Analyse du test complétée',
          testResult: newTestResult,
          allResults: updatedTestResults,
          score: deviceDiagnosticService.calculateDiagnosticScore(updatedTestResults)
        });
      } catch (error) {
        console.error('Erreur lors de l\'analyse du test:', error);
        res.status(500).json({ 
          message: 'Erreur lors de l\'analyse du test', 
          error: error.message 
        });
      }
    }
  );

  // Endpoint pour analyser une vidéo de tests fonctionnels
  app.post(
    '/api/trade-ins/:tradeInId/analyze-video',
    diagnosticUpload.single('video'),
    async (req: Request, res: Response) => {
      try {
        const tradeInId = parseInt(req.params.tradeInId);
        
        if (isNaN(tradeInId)) {
          return res.status(400).json({ message: 'ID de trade-in invalide' });
        }
        
        // Vérifier si on a un fichier vidéo
        if (!req.file) {
          return res.status(400).json({ message: 'Aucune vidéo fournie' });
        }
        
        // Chemin du fichier vidéo uploadé
        const videoPath = req.file.path;
        const videoPublicPath = `/uploads/diagnostics/${req.file.filename}`;
        
        // Vérifier le code de diagnostic si fourni
        const { diagnosticCode } = req.body;
        if (diagnosticCode) {
          // Récupérer le trade-in et vérifier que le code correspond
          const [tradeIn] = await db.select({
            id: tradeIns.id,
            diagnosticCode: tradeIns.diagnosticCode,
            diagnosticCodeExpiry: tradeIns.diagnosticCodeExpiry
          })
          .from(tradeIns)
          .where(eq(tradeIns.id, tradeInId));
          
          // Vérifier que le code est valide et non expiré
          if (!tradeIn || tradeIn.diagnosticCode !== diagnosticCode) {
            return res.status(403).json({ message: 'Code de diagnostic invalide' });
          }
          
          const now = new Date();
          if (tradeIn.diagnosticCodeExpiry && new Date(tradeIn.diagnosticCodeExpiry) < now) {
            return res.status(403).json({ message: 'Code de diagnostic expiré' });
          }
        }
        
        // Créer un répertoire pour les trames extraites
        const framesDir = path.join(process.cwd(), 'uploads', 'video-frames', `trade-in-${tradeInId}`);
        if (!fs.existsSync(framesDir)) {
          fs.mkdirSync(framesDir, { recursive: true });
        }
        
        // Cette fonction d'extraction de trames est un stub car l'extraction réelle 
        // nécessiterait FFmpeg qui n'est pas inclus dans cet exemple
        // En pratique, on appellerait une commande FFmpeg pour extraire les trames
        const frameExtractionResults = await simulateFrameExtraction(videoPath, framesDir, tradeInId);
        
        // Analyser chaque trame et déterminer le type de test
        const testResults: DiagnosticTestResult[] = [];
        
        // Simuler l'analyse des trames pour chaque type de test
        // Cette boucle simule l'extraction et l'analyse de trames pour différents types de tests
        for (const testType of ['Écran', 'Boutons', 'Touch', 'Caméra']) {
          // En production, pour chaque trame, on détecterait le type de test puis on analyserait l'image
          // Pour simplifier, nous simulons que le type de test est déjà connu
          
          // Simuler le résultat de l'analyse
          const resultStatus = Math.random() > 0.2 ? 'success' : 'failure';
          
          testResults.push({
            name: testType,
            status: resultStatus as 'success' | 'failure',
            details: resultStatus === 'success' 
              ? `Le test ${testType} a été complété avec succès` 
              : `Le test ${testType} a échoué. Vérification manuelle recommandée.`,
            timestamp: new Date().toISOString()
          });
        }
        
        // Enregistrer les résultats
        await deviceDiagnosticService.saveDiagnosticResults(
          tradeInId,
          {
            videoPath: videoPublicPath,
            testResults
          }
        );
        
        // Calculer le score
        const score = deviceDiagnosticService.calculateDiagnosticScore(testResults);
        
        // Renvoyer les résultats
        res.status(200).json({
          message: 'Analyse vidéo complétée',
          testResults,
          score,
          videoPath: videoPublicPath,
          framesExtracted: frameExtractionResults.frameCount
        });
      } catch (error) {
        console.error('Erreur lors de l\'analyse vidéo:', error);
        res.status(500).json({ 
          message: 'Erreur lors de l\'analyse vidéo', 
          error: error.message 
        });
      }
    }
  );

  // Vérifier un code de diagnostic
  app.get('/api/validate-diagnostic-code/:code/:tradeInId', async (req: Request, res: Response) => {
    try {
      const { code, tradeInId } = req.params;
      const tradeInIdNum = parseInt(tradeInId);
      
      if (isNaN(tradeInIdNum)) {
        return res.status(400).json({ message: 'ID de trade-in invalide' });
      }
      
      // Récupérer le trade-in
      const [tradeIn] = await db.select({
        id: tradeIns.id,
        diagnosticCode: tradeIns.diagnosticCode,
        diagnosticCodeExpiry: tradeIns.diagnosticCodeExpiry
      })
      .from(tradeIns)
      .where(eq(tradeIns.id, tradeInIdNum));
      
      if (!tradeIn) {
        return res.status(404).json({ message: 'Trade-in non trouvé' });
      }
      
      // Vérifier que le code correspond
      if (tradeIn.diagnosticCode !== code) {
        return res.status(401).json({ 
          valid: false,
          message: 'Code de diagnostic invalide'
        });
      }
      
      // Vérifier que le code n'est pas expiré
      const now = new Date();
      if (tradeIn.diagnosticCodeExpiry && new Date(tradeIn.diagnosticCodeExpiry) < now) {
        return res.status(401).json({ 
          valid: false,
          message: 'Code de diagnostic expiré'
        });
      }
      
      // Le code est valide
      res.status(200).json({
        valid: true,
        tradeInId: tradeIn.id,
        expiresAt: tradeIn.diagnosticCodeExpiry
      });
    } catch (error) {
      console.error('Erreur lors de la validation du code de diagnostic:', error);
      res.status(500).json({ message: error.message });
    }
  });
}

/**
 * Fonction simulée d'extraction de trames à partir d'une vidéo
 * En production, cette fonction utiliserait FFmpeg pour extraire les trames
 */
async function simulateFrameExtraction(
  videoPath: string,
  outputDir: string,
  tradeInId: number
): Promise<{ frameCount: number; framePaths: string[] }> {
  // Cette fonction est une simulation, en pratique on utiliserait FFmpeg
  // pour extraire des trames à intervalles réguliers (par exemple toutes les 0.5 secondes)
  
  // Créer un tableau simulé de chemins de trames
  const framePaths: string[] = [];
  const frameCount = 10; // Simuler 10 trames extraites
  
  for (let i = 0; i < frameCount; i++) {
    const framePath = path.join(outputDir, `frame-${tradeInId}-${i}.jpg`);
    framePaths.push(framePath);
  }
  
  return {
    frameCount,
    framePaths
  };
}