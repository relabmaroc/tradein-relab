/**
 * Routes API pour l'analyse d'images avec Gemini
 * Optimisées pour les différents types d'images (écran, dos, côtés, etc.)
 */

import express, { Request, Response, Router } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { geminiService, DETAILED_ANALYSIS_PROMPT } from './gemini-service';
import { BOTTOM_ANALYSIS_PROMPT } from './prompts/bottom-analysis-prompt';
import { BACK_ANALYSIS_PROMPT } from './prompts/back-analysis-prompt';
// Import du prompt bottom supprimé car non utilisé
import { LEFT_ANALYSIS_PROMPT } from './prompts/left-analysis-prompt';
import { RIGHT_ANALYSIS_PROMPT } from './prompts/right-analysis-prompt';
import { TOP_ANALYSIS_PROMPT } from './prompts/top-analysis-prompt';
import { getBottomForcedAnalysis } from './bottom-forced-analysis-service';

// Créer le dossier des uploads s'il n'existe pas
const createUploadDir = () => {
  const uploadDir = path.join(process.cwd(), 'uploads', 'gemini-analysis');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log(`Dossier d'upload créé: ${uploadDir}`);
  }
  return uploadDir;
};

// Configurer le stockage pour les fichiers uploadés
const geminiStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = createUploadDir();
    console.log(`📁 [Upload] Destination: ${uploadDir}`);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Générer un nom de fichier unique pour éviter les collisions
    const timestamp = Date.now();
    const random = Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname).toLowerCase();
    const partType = req.body.partType || 'screen';
    const filename = `${partType}-${timestamp}-${random}${extension}`;
    
    console.log(`📝 [Upload] Fichier: ${filename} (original: ${file.originalname})`);
    cb(null, filename);
  }
});

// Configuration de multer pour les uploads
const geminiUpload = multer({
  storage: geminiStorage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB max
  },
  fileFilter: (req, file, cb) => {
    // Accepter seulement les images
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    
    if (allowedTypes.includes(file.mimetype)) {
      console.log(`✅ [Upload] Fichier accepté: ${file.originalname} (${file.mimetype})`);
      cb(null, true);
    } else {
      console.log(`❌ [Upload] Fichier rejeté: ${file.originalname} (${file.mimetype})`);
      cb(new Error('Seuls les formats JPEG, PNG et WebP sont acceptés'));
    }
  }
});

// Prompts spécifiques pour chaque type d'analyse
const ANALYSIS_PROMPTS = {
  // Analyse d'écran - utilise directement le prompt détaillé importé
  screen: DETAILED_ANALYSIS_PROMPT,
  
  // Analyse du dos du téléphone - utilise le nouveau prompt détaillé pour la coque arrière
  back: BACK_ANALYSIS_PROMPT,
  
  // Analyse du bas du téléphone - utilise le nouveau prompt détaillé pour le côté bas
  bottom: BOTTOM_ANALYSIS_PROMPT,
  
  // Analyse du côté gauche du téléphone
  left: LEFT_ANALYSIS_PROMPT,
  
  // Analyse du côté droit du téléphone
  right: RIGHT_ANALYSIS_PROMPT,
  
  // Analyse du côté supérieur du téléphone
  top: TOP_ANALYSIS_PROMPT,
  
  // Analyse des côtés et boutons du téléphone
  sides: `
  Agissez en tant qu'évaluateur expert de l'état des côtés et boutons d'un smartphone. Analysez l'image fournie.
  
  ## ÉCHELLE DE NOTATION :
  * **A+ :** État parfait. Aucun défaut visible sur le cadre et les boutons.
  * **A :** Présence uniquement de micro-rayures très fines sur le cadre. Boutons en parfait état.
  * **B :** Quelques rayures visibles sur le cadre et/ou légère usure des boutons, mais sans dommages structurels.
  * **C :** Rayures multiples sur le cadre et/ou usure prononcée des boutons, et/ou légers chocs sur le cadre.
  * **D :** Dommages importants: déformations du cadre, boutons endommagés ou manquants, fissures.
  
  ## TÂCHES D'ANALYSE :
  1. **Grade global :** Attribuez une note parmi A+, A, B, C ou D.
  2. **Justification :** Expliquez brièvement pourquoi vous avez attribué cette note.
  3. **Évaluation détaillée :**
     * **Cadre :** État général, présence de rayures ou chocs.
     * **Boutons :** État des boutons visibles (volume, alimentation, etc.)
     * **Ports :** État des ports visibles (charge, haut-parleur, etc.)
  
  Formatez votre réponse en JSON avec la structure suivante:
  {
    "overall_grade": "A+|A|B|C|D",
    "grade_justification": "Brève explication",
    "frame_damage": "Description détaillée de l'état du cadre",
    "buttons_condition": "État des boutons",
    "ports_condition": "État des ports visibles",
    "other_damage": "Description d'autres dommages si présents",
    "limitations": "Limitations de cette analyse basée sur l'image fournie"
  }
  `,
  
  // Analyse des performances et fonctionnalités à travers l'écran allumé
  screen_on: `
  Agissez en tant qu'expert en évaluation de l'état fonctionnel des écrans de smartphone. Analysez l'image fournie d'un écran allumé.

  ## TÂCHES D'ANALYSE :
  1. **État de l'affichage :** Évaluez la qualité et l'uniformité de l'affichage.
  2. **Défauts d'écran :** Identifiez et décrivez tout défaut visible:
     * Pixels morts ou bloqués
     * Zones de décoloration
     * Problèmes de rétroéclairage
     * Brûlures d'écran (image fantôme)
     * Lignes ou bandes visibles
     * Tactile fonctionnel (si visible dans l'image)
  3. **Brillance et couleurs :** Évaluez si l'affichage semble normal en termes de luminosité et rendu des couleurs.
  
  Soyez précis dans votre analyse et indiquez clairement si l'écran présente des défauts fonctionnels ou si son état est normal.
  
  Formatez votre réponse en JSON avec la structure suivante:
  {
    "display_quality": "Excellente|Bonne|Moyenne|Mauvaise",
    "dead_pixels_present": boolean,
    "dead_pixels_description": "Description et emplacement des pixels morts si présents",
    "discoloration_present": boolean,
    "discoloration_description": "Description des zones de décoloration si présentes",
    "backlight_issues_present": boolean,
    "backlight_description": "Description des problèmes de rétroéclairage si présents",
    "screen_burn_present": boolean,
    "screen_burn_description": "Description des brûlures d'écran si présentes",
    "lines_bands_present": boolean,
    "lines_bands_description": "Description des lignes ou bandes si présentes",
    "assessment_summary": "Résumé de l'état fonctionnel de l'écran",
    "limitations": "Limitations de cette analyse basée sur l'image fournie"
  }
  `
};

export function createGeminiAnalysisRoutes(): Router {
  const router = express.Router();
  
  // Pour enregistrer un résultat d'analyse (utilisé pour la journalisation et le débogage)
  const saveAnalysisResult = (partType: string, result: any, filename?: string) => {
    try {
      // Créer le dossier temp/analysis s'il n'existe pas
      const tempAnalysisDir = path.join(process.cwd(), 'temp', 'analysis');
      if (!fs.existsSync(tempAnalysisDir)) {
        fs.mkdirSync(tempAnalysisDir, { recursive: true });
      }
      
      // Nom du fichier avec timestamp pour éviter les collisions
      const outputFilename = filename || `gemini-${partType}-${Date.now()}.json`;
      const filePath = path.join(tempAnalysisDir, outputFilename);
      
      // Écrire le résultat dans un fichier JSON
      fs.writeFileSync(filePath, JSON.stringify(result, null, 2));
      console.log(`📊 [Gemini Analysis] Résultat enregistré: ${filePath}`);
      
      return filePath;
    } catch (error) {
      console.error(`❌ [Gemini Analysis] Erreur lors de l'enregistrement du résultat:`, error);
      return null;
    }
  };
  
  // Route optimisée pour l'analyse d'image avec Gemini API
  router.post('/api/gemini-analyze', geminiUpload.single('photo'), async (req: Request, res: Response) => {
    console.log(`🔍 [Gemini Analysis] Nouvelle demande d'analyse reçue`);
    const startTime = Date.now();
    
    try {
      // Vérifier si req.file existe (défini par multer)
      if (!req.file) {
        console.error(`❌ [Gemini Analysis] Erreur: Aucun fichier n'a été téléchargé`);
        return res.status(400).json({
          success: false,
          message: 'Fichier image requis',
          error: 'Aucun fichier n\'a été téléchargé'
        });
      }
      
      // Récupérer le type de partie à analyser depuis le formulaire
      const partType = req.body.partType || 'screen';
      const uploadedFilePath = req.file.path;
      const uploadedFilename = req.file.filename;
      
      // Récupérer les informations de l'appareil pour la vérification d'identité
      const deviceModel = req.body.deviceModel;
      const deviceColor = req.body.deviceColor;
      const deviceInfo = (deviceModel || deviceColor) ? { model: deviceModel, color: deviceColor } : undefined;
      
      console.log(`📱 [Gemini Analysis] Analyse requise pour: ${partType}`);
      if (deviceInfo) {
        console.log(`🔐 [Gemini Analysis] Vérification appareil: modèle="${deviceModel}", couleur="${deviceColor}"`);
      }
      console.log(`📂 [Gemini Analysis] Fichier uploadé: ${req.file.originalname} (${req.file.size} octets)`);
      console.log(`🗄️ [Gemini Analysis] Chemin du fichier: ${uploadedFilePath}`);
      
      // Vérifier que le fichier a bien été uploadé et existe
      if (!fs.existsSync(uploadedFilePath)) {
        console.error(`❌ [Gemini Analysis] Erreur: Le fichier uploadé n'existe pas: ${uploadedFilePath}`);
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier téléchargé n'existe pas ou a été supprimé`
        });
      }
      
      // Vérifier si le service Gemini est disponible
      if (!geminiService.isAvailable()) {
        console.error(`❌ [Gemini Analysis] Erreur: Le service Gemini n'est pas disponible (clé API manquante?)`);
        return res.status(503).json({
          success: false,
          message: 'Le service Gemini n\'est pas disponible',
          error: 'Clé API Gemini non configurée'
        });
      }
      
      try {
        // Sélectionner le prompt approprié en fonction du type d'analyse
        // Gérer spécifiquement l'écran éteint qui doit utiliser le même prompt que l'écran normal
        let customPrompt;
        
        if (partType === 'screen-off') {
          console.log(`🔍 [Gemini Analysis] Détecté type "screen-off", utilisation du prompt pour "screen"`);
          customPrompt = ANALYSIS_PROMPTS['screen'];
        } else {
          customPrompt = ANALYSIS_PROMPTS[partType as keyof typeof ANALYSIS_PROMPTS];
        }
        
        if (!customPrompt) {
          console.warn(`⚠️ [Gemini Analysis] Aucun prompt trouvé pour le type "${partType}", utilisation du prompt par défaut pour "screen"`);
          customPrompt = ANALYSIS_PROMPTS['screen'];
        }
        
        console.log(`🤖 [Gemini Analysis] Début d'analyse avec le modèle gemini-1.5-pro...`);
        
        // Utiliser la même méthode d'analyse pour toutes les parties, y compris le bas
        console.log(`🔍 [Gemini Analysis] Utilisation de la méthode standard analyzeImageWithJSON pour toutes les parties`);
        
        // Toujours utiliser analyzeImageWithJSON avec le prompt approprié pour chaque partie
        // Passer le partType pour permettre un traitement spécial pour certaines parties comme le bas
        // Passer deviceInfo pour la vérification d'identité de l'appareil
        const analysisResult = await geminiService.analyzeImageWithJSON(uploadedFilePath, customPrompt, partType, deviceInfo);
        
        // Vérifier si l'image a été validée (étape 0 des prompts)
        if (analysisResult.valid === false) {
          console.warn(`⚠️ [Gemini Analysis] Image invalide pour ${partType}: ${analysisResult.error}`);
          const executionTime = Date.now() - startTime;
          return res.status(400).json({
            success: false,
            valid: false,
            message: analysisResult.error || `Image non valide pour l'analyse de ${partType}`,
            partType,
            executionTime,
            imageUrl: `/uploads/gemini-analysis/${uploadedFilename}`
          });
        }
        
        // Calculer le temps d'exécution
        const executionTime = Date.now() - startTime;
        
        // Ajouter le temps d'exécution aux résultats
        const resultWithTiming = {
          ...analysisResult,
          executionTime,
          partType,
          imageUrl: `/uploads/gemini-analysis/${uploadedFilename}`
        };
        
        // Générer un nom de fichier pour sauvegarder les résultats
        const debugFilename = `gemini-${partType}-${path.basename(uploadedFilename)}-${Date.now()}.json`;
        
        // Enregistrer les résultats pour debug et suivi
        saveAnalysisResult(partType, resultWithTiming, debugFilename);
        
        console.log(`✅ [Gemini Analysis] Analyse terminée en ${executionTime}ms`);
        
        // Retourner le résultat complet
        return res.status(200).json({
          success: true,
          result: resultWithTiming
        });
      } catch (analysisError) {
        console.error('❌ [Gemini Analysis] Erreur pendant l\'analyse:', analysisError);
        
        // Enregistrer l'erreur pour debug
        const errorResult = {
          error: analysisError instanceof Error ? analysisError.message : 'Erreur inconnue',
          executionTime: Date.now() - startTime,
          partType,
          rawText: analysisError instanceof Error ? analysisError.toString() : 'Erreur inconnue'
        };
        
        // Générer un nom de fichier pour l'erreur
        const errorFilename = `gemini-error-${partType}-${path.basename(req.file.filename)}-${Date.now()}.json`;
        saveAnalysisResult(`${partType}-error`, errorResult, errorFilename);
        
        return res.status(500).json({
          success: false,
          message: 'Erreur lors de l\'analyse avec Gemini',
          error: errorResult.error,
          executionTime: errorResult.executionTime
        });
      }
    } catch (error) {
      console.error('❌ [Gemini Analysis] Erreur générale:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse d\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  return router;
}