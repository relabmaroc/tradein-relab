import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { extractTechnicalData } from './technical-analysis-service';

// Configurer le stockage pour multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Créer le dossier pour les uploads s'il n'existe pas
    const uploadDir = path.join(process.cwd(), 'uploads', 'technical-analysis');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Générer un nom de fichier unique
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const extension = path.extname(file.originalname);
    cb(null, `tech-screen-${uniqueSuffix}${extension}`);
  }
});

// Configurer l'upload
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Limite à 10 Mo
  },
  fileFilter: (req, file, cb) => {
    // Accepter seulement les images
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Seules les images sont acceptées'));
    }
  }
});

// Créer le router
const technicalAnalysisRouter = Router();

// Endpoint pour l'analyse technique
technicalAnalysisRouter.post('/analyze', upload.single('photo'), async (req, res) => {
  try {
    console.log('Réception d\'une demande d\'analyse technique');
    
    // Vérifier si un fichier a été uploadé
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Aucune image n\'a été fournie',
        error: 'Fichier requis'
      });
    }
    
    console.log(`Image reçue: ${req.file.filename} (${req.file.size} octets)`);
    
    // Chemin vers l'image uploadée
    const imagePath = req.file.path;
    
    // Extraire les données techniques
    const technicalData = await extractTechnicalData(imagePath);
    
    // Envoyer la réponse
    res.status(200).json({
      success: true,
      result: technicalData
    });
    
  } catch (error: any) {
    console.error('Erreur lors de l\'analyse technique:', error);
    res.status(500).json({
      success: false,
      message: 'Une erreur est survenue lors de l\'analyse',
      error: error.message || 'Erreur inconnue'
    });
  }
});

export default technicalAnalysisRouter;