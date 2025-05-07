/**
 * Routes API pour l'analyse d'images avec Gemini
 * Optimisées pour les différents types d'images (écran, dos, côtés, etc.)
 */

import express, { Request, Response, Router } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { geminiService, DETAILED_ANALYSIS_PROMPT } from './gemini-service';

// Configurer le stockage pour les fichiers uploadés (dans un dossier temporaire)
const geminiStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Utiliser le dossier temporaire du système qui est garanti d'exister
    const uploadDir = path.join(process.cwd(), 'uploads', 'gemini-analysis');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    console.log(`[Gemini Upload] Dossier de destination: ${uploadDir}`);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = `analyse-${uniqueSuffix}${path.extname(file.originalname)}`;
    console.log(`[Gemini Upload] Nom de fichier généré: ${filename}`);
    cb(null, filename);
  }
});

// Configuration de l'upload
const geminiUpload = multer({
  storage: geminiStorage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB max
  },
  fileFilter: (req, file, cb) => {
    // Accepter seulement les images
    if (file.mimetype.startsWith('image/')) {
      console.log(`[Gemini Upload] Fichier accepté: ${file.originalname} (${file.mimetype})`);
      cb(null, true);
    } else {
      console.log(`[Gemini Upload] Fichier rejeté: ${file.originalname} (${file.mimetype})`);
      cb(new Error('Seules les images sont acceptées'));
    }
  }
});

// Prompts spécifiques pour chaque type d'analyse
const ANALYSIS_PROMPTS = {
  // Analyse d'écran - utilise directement le prompt détaillé importé
  screen: DETAILED_ANALYSIS_PROMPT,
  
  // Analyse du dos du téléphone
  back: `
  Agissez en tant qu'évaluateur expert de l'état du dos (coque arrière) des smartphones. Analysez l'image fournie.
  
  ## ÉCHELLE DE NOTATION :
  * **A+ :** État parfait. Aucune rayure, choc ou défaut visible.
  * **A :** Présence uniquement de micro-rayures très fines, visibles uniquement sous certains angles. Aucun choc ou dommage visible.
  * **B :** Présence de quelques rayures visibles et/ou de légers signes d'usure, mais sans chocs ou enfoncements.
  * **C :** Rayures multiples clairement visibles et/ou signes d'usure prononcés, et/ou présence de 1-2 petits chocs/enfoncements.
  * **D :** Dommages importants: multiples chocs/enfoncements, fissures, ou parties manquantes.
  
  ## TÂCHES D'ANALYSE :
  1. **Grade de la coque arrière :** Attribuez une note parmi A+, A, B, C ou D.
  2. **Justification :** Expliquez brièvement pourquoi vous avez attribué cette note.
  3. **Évaluation détaillée :**
     * **Rayures :** Indiquez le nombre approximatif et la visibilité des rayures.
     * **Chocs/enfoncements :** Précisez leur nombre, emplacement et taille approximative.
     * **Autres dommages :** Décrivez tout autre dommage visible (décoloration, parties manquantes, etc.)
  
  Formatez votre réponse en JSON avec la structure suivante:
  {
    "overall_grade": "A+|A|B|C|D",
    "grade_justification": "Brève explication",
    "scratch_count": number,
    "scratch_locations": "Description de l'emplacement des rayures principales",
    "dents_present": boolean,
    "dent_count": number,
    "dent_description": "Description de l'emplacement et taille des chocs",
    "other_damage": "Description d'autres dommages si présents",
    "limitations": "Limitations de cette analyse basée sur l'image fournie"
  }
  `,
  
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
  
  // Route optimisée pour l'analyse d'image avec Gemini API
  router.post('/api/gemini-analyze', geminiUpload.single('photo'), async (req: Request, res: Response) => {
    try {
      // Vérifier si req.file existe (défini par multer)
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Fichier image requis',
          error: 'Aucun fichier n\'a été téléchargé'
        });
      }
      
      const partType = req.body.partType || 'screen';
      const absoluteFilePath = req.file.path;
      
      console.log(`[Gemini Analysis] Analyse d'image pour partie: ${partType}, fichier: ${req.file.originalname}`);
      
      // Vérifier si le fichier existe
      if (!fs.existsSync(absoluteFilePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier image non trouvé',
          error: `Le fichier téléchargé n'existe pas ou a été supprimé`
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
        // Sélectionner le prompt approprié en fonction du type d'analyse
        // Si undefined ou non trouvé, laissez geminiService utiliser son prompt par défaut
        const customPrompt = ANALYSIS_PROMPTS[partType as keyof typeof ANALYSIS_PROMPTS];
        
        // Analyser l'image avec Gemini (utiliser la méthode JSON pour assurer un format cohérent)
        console.log(`[Gemini Analysis] Utilisation de analyzeImageWithJSON pour ${partType}`);
        const analysisResult = await geminiService.analyzeImageWithJSON(absoluteFilePath, customPrompt);
        
        // Enregistrer les résultats pour debug si nécessaire
        const tempAnalysisDir = path.join(process.cwd(), 'temp', 'analysis');
        if (!fs.existsSync(tempAnalysisDir)) {
          fs.mkdirSync(tempAnalysisDir, { recursive: true });
        }
        
        const debugFilePath = path.join(
          tempAnalysisDir, 
          `gemini-${partType}-analysis-${Date.now()}.json`
        );
        
        fs.writeFileSync(debugFilePath, JSON.stringify(analysisResult, null, 2));
        console.log(`[Gemini Analysis] Résultat d'analyse enregistré: ${debugFilePath}`);
        
        // Calculer le temps d'exécution
        const executionTime = Date.now() - startTime;
        
        // Retourner le résultat avec le temps d'exécution
        return res.status(200).json({
          success: true,
          result: {
            ...analysisResult,
            executionTime
          }
        });
      } catch (analysisError) {
        console.error('[Gemini Analysis] Erreur lors de l\'analyse avec Gemini:', analysisError);
        return res.status(500).json({
          success: false,
          message: 'Erreur lors de l\'analyse avec Gemini',
          error: analysisError instanceof Error ? analysisError.message : 'Erreur inconnue',
          executionTime: Date.now() - startTime
        });
      }
    } catch (error) {
      console.error('[Gemini Analysis] Erreur dans la route d\'analyse:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de l\'analyse d\'image',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });
  
  return router;
}