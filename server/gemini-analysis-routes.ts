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
import { LEFT_ANALYSIS_PROMPT } from './prompts/left-analysis-prompt';
import { RIGHT_ANALYSIS_PROMPT } from './prompts/right-analysis-prompt';
import { TOP_ANALYSIS_PROMPT } from './prompts/top-analysis-prompt';
import { SAMSUNG_SCREEN_ANALYSIS_PROMPT } from './prompts/samsung-screen-analysis-prompt';
import { SAMSUNG_BACK_ANALYSIS_PROMPT } from './prompts/samsung-back-analysis-prompt';
import { SAMSUNG_LEFT_ANALYSIS_PROMPT } from './prompts/samsung-left-analysis-prompt';
import { SAMSUNG_RIGHT_ANALYSIS_PROMPT } from './prompts/samsung-right-analysis-prompt';
import { SAMSUNG_TOP_ANALYSIS_PROMPT } from './prompts/samsung-top-analysis-prompt';
import { SAMSUNG_BOTTOM_ANALYSIS_PROMPT } from './prompts/samsung-bottom-analysis-prompt';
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

// Prompts d'identification Apple (Photo1 à Photo4)
const APPLE_IDENTIFICATION_PROMPTS = {
  'apple-about': `You are an expert at reading Apple device information screens. The user has photographed their iPhone/iPad Settings > General > About screen.

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "device_model": "Full device model name (e.g. iPhone 14 Pro Max)",
  "storage_capacity": "Storage capacity as shown (e.g. 256 GB)",
  "serial_number": "Serial number exactly as shown",
  "software_version": "iOS version if visible, otherwise null",
  "model_number": "Model number if visible (e.g. MQ9Y3ZD/A), otherwise null",
  "has_repair_history_section": true or false — set to true if the text 'Historique des pièces et services', 'Pièces et service', 'Parts & Service History', or any similar repair history menu entry is visible anywhere on screen; false otherwise,
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen"
}

If a field is not visible or cannot be read, use null. Be precise and extract text exactly as shown on screen.`,

  'apple-imei': `You are an expert at reading Apple device IMEI screens. The user has photographed their iPhone IMEI screen (Settings > General > About, scrolled to IMEI section, or the *#06# dialer screen).

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "imei_number": "Primary IMEI number (15 digits)",
  "imei2": "Secondary IMEI if present (dual SIM), otherwise null",
  "meid": "MEID if visible, otherwise null",
  "iccid": "ICCID if visible, otherwise null",
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen"
}

If a field is not visible, use null. Extract the IMEI number exactly as shown, digits only (no spaces or dashes).`,

  'apple-parts-history': `You are an expert at reading Apple Parts & Service History screens. The user has photographed their iPhone Settings > General > About > Parts and Service History screen.

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "repair_history_status": "overall status: 'Original' if all parts are genuine Apple, 'Changed' if any part has been replaced, 'Unknown' if cannot determine",
  "screen_status": "'Original', 'Changed', or null if not visible",
  "battery_status": "'Original', 'Changed', or null if not visible",
  "camera_status": "'Original', 'Changed', or null if not visible",
  "biometric_status": "'Original', 'Changed', or null if not visible (Face ID/Touch ID)",
  "parts_list": ["list of all parts shown and their status as strings"],
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen"
}

If the screen shows 'All components are genuine Apple components' or similar, set repair_history_status to 'Original'. If any component shows as replaced or non-genuine, set it to 'Changed'.`,

  'apple-battery': `You are an expert at reading Apple battery health information screens. The user has photographed their iPhone Settings > Battery > Battery Health & Charging screen.

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "battery_health_percentage": numeric value only (e.g. 87 for 87%), or null if not visible,
  "battery_condition": "Normal|Service Recommended|Unknown Peak Performance|null",
  "optimized_charging": true or false or null,
  "maximum_capacity": "percentage string as shown e.g. '87%', or null",
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen"
}

Extract the Maximum Capacity percentage as a number. If it shows '87%', return 87 as battery_health_percentage.`
};

// Prompts d'identification Samsung (Photo1 à Photo4)
const SAMSUNG_IDENTIFICATION_PROMPTS = {
  'samsung-about': `You are an expert at reading Samsung device information screens. The user has photographed their Android Settings > About phone screen.

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "device_model": "Full device model name (e.g. Samsung Galaxy S23 Ultra)",
  "model_number": "Model number if visible (e.g. SM-S918B), otherwise null",
  "serial_number": "Serial number exactly as shown, otherwise null",
  "android_version": "Android version number (e.g. 14), otherwise null",
  "one_ui_version": "One UI version if visible, otherwise null",
  "build_number": "Build number if visible, otherwise null",
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen"
}

If a field is not visible or cannot be read, use null. Be precise and extract text exactly as shown on screen.`,

  'samsung-storage': `You are an expert at reading Samsung device storage information screens. The user has photographed their Android Settings > Device care > Storage or Settings > Battery and device care > Storage screen.

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "storage_capacity": "Total storage capacity (e.g. '256 GB', '512 GB'), or null if not visible",
  "storage_used": "Used storage amount if visible, otherwise null",
  "storage_available": "Available storage amount if visible, otherwise null",
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen"
}

Extract the total storage capacity exactly as shown. If the screen shows '256 GB total', return '256 GB'.`,

  'samsung-device-status': `You are an expert at reading Samsung device security and status screens. The user has photographed their Samsung device status screen (Settings > About phone > Status, or Knox information screen, or Device security screen).

Analyze the image and extract the following security information. Return ONLY valid JSON, no extra text.

{
  "knox_status": "Normal|Triggered|Not Available|null - Knox warranty bit status",
  "root_status": "Not Rooted|Rooted|Unknown|null",
  "official_status": "Official|Modified|Unknown|null - whether firmware is official Samsung",
  "warranty_status": "Valid|Voided|Unknown|null",
  "abnormal_flags": ["list any abnormal system flags detected, empty array if none"],
  "device_status": "Normal|Abnormal|Unknown",
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes or issues with reading the screen. Note if Knox is triggered (irreversible modification flag)."
}`,

  'samsung-battery': `You are an expert at reading Samsung battery information screens. The user has photographed their Android Settings > Battery or Settings > Device care > Battery screen.

Extract the following fields from the image. Return ONLY valid JSON, no extra text.

{
  "battery_health_percentage": numeric value only (e.g. 85 for 85%), or null if not shown as percentage,
  "battery_status": "Good|Fair|Poor|null",
  "battery_capacity_mah": numeric mAh value if visible, otherwise null,
  "current_level": numeric percentage of current charge level (e.g. 73), or null,
  "charging_status": "Charging|Not Charging|null",
  "extraction_confidence": "high|medium|low",
  "notes": "Any relevant notes. Note: Samsung may not always show health as a percentage - describe what is visible."
}`
};

// Prompts cosmétiques spécifiques Samsung (par partType)
const SAMSUNG_ANALYSIS_PROMPTS: Record<string, string> = {
  screen: SAMSUNG_SCREEN_ANALYSIS_PROMPT,
  'screen-off': SAMSUNG_SCREEN_ANALYSIS_PROMPT,
  back: SAMSUNG_BACK_ANALYSIS_PROMPT,
  bottom: SAMSUNG_BOTTOM_ANALYSIS_PROMPT,
  left: SAMSUNG_LEFT_ANALYSIS_PROMPT,
  right: SAMSUNG_RIGHT_ANALYSIS_PROMPT,
  top: SAMSUNG_TOP_ANALYSIS_PROMPT,
};

// Prompts spécifiques pour chaque type d'analyse (Apple / générique par défaut)
const ANALYSIS_PROMPTS: Record<string, string> = {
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
  
  // Prompts d'identification Apple
  ...APPLE_IDENTIFICATION_PROMPTS,

  // Prompts d'identification Samsung
  ...SAMSUNG_IDENTIFICATION_PROMPTS,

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

export function createGeminiAnalysisRoutes(authenticateMiddleware: (req: Request, res: Response, next: () => void) => void): Router {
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
  // Prompt pour analyser une photo d'un rapport de diagnostic fonctionnel (app tierce)
  const DIAGNOSTIC_REPORT_PROMPT = `You are an expert at reading mobile device diagnostic app screenshots. The user has photographed the results screen of a diagnostic app (like Phone Diagnostics, TestM, or similar) showing which tests passed or failed.

Analyze the image and identify the test results. Tests are typically displayed as colored tiles or list items:
- GREEN tiles/items = PASSED
- RED tiles/items = FAILED
- ORANGE/YELLOW tiles/items = WARNING or PARTIAL FAILURE
- GREY tiles/items = NOT TESTED (skip these)

Return ONLY valid JSON, no extra text:
{
  "passed_tests": ["list of test names that are GREEN/passed"],
  "failed_tests": ["list of test names that are RED/failed"],
  "warning_tests": ["list of test names that are ORANGE/yellow/warning"],
  "total_tests_detected": number,
  "app_name": "name of the diagnostic app if visible, otherwise null",
  "analysis_confidence": "high|medium|low",
  "notes": "Any relevant observations"
}

Common test names you might see (translate/normalize them to standard names):
- Screen/Écran, Touch/Tactile, Display/Affichage, Pixel mort/Dead pixel
- Speaker/Haut-parleur, Microphone/Micro, Headphone/Écouteurs/Casque
- WiFi/Wi-Fi, Bluetooth, NFC, GPS
- Camera/Caméra, Flash, Autofocus, TrueDepth Camera/Caméra frontale
- Battery/Batterie, Charge/Charging
- Vibration/Vibreur, Gyroscope, Capteur de proximité/Proximity
- Boutons matériels/Hardware buttons, Volume

Extract ALL test names EXACTLY as displayed in the app. Do not skip any colored tile.`;

  // Endpoint: Analyser la photo d'un rapport de diagnostic fonctionnel
  router.post('/api/gemini/analyze-diagnostic-report', authenticateMiddleware as any, geminiUpload.single('photo'), async (req: Request, res: Response) => {
    console.log(`🔍 [Diagnostic Report] Nouvelle demande d'analyse de rapport reçue`);
    const startTime = Date.now();

    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: 'Aucun fichier fourni' });
      }

      if (!geminiService.isAvailable()) {
        return res.status(503).json({ success: false, error: 'Service Gemini non disponible' });
      }

      const uploadedFilePath = req.file.path;
      console.log(`📂 [Diagnostic Report] Fichier: ${req.file.originalname} (${req.file.size} octets)`);

      const result = await geminiService.analyzeImageWithJSON(uploadedFilePath, DIAGNOSTIC_REPORT_PROMPT, 'diagnostic-report');

      const executionTime = Date.now() - startTime;
      console.log(`✅ [Diagnostic Report] Analyse terminée en ${executionTime}ms`);
      console.log(`📊 [Diagnostic Report] Résultats:`, JSON.stringify(result).substring(0, 300));

      return res.status(200).json({
        success: true,
        data: result,
        executionTime,
        imageUrl: `/uploads/gemini-analysis/${req.file.filename}`
      });
    } catch (error) {
      console.error(`❌ [Diagnostic Report] Erreur:`, error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
        executionTime: Date.now() - startTime
      });
    }
  });

  router.post('/api/gemini-analyze', authenticateMiddleware as any, geminiUpload.single('photo'), async (req: Request, res: Response) => {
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
      
      // Récupérer la marque de l'appareil pour sélectionner le bon prompt cosmétique
      const deviceBrand = (req.body.brand || req.body.deviceBrand || '').toLowerCase();
      const isSamsung = deviceBrand === 'samsung';
      
      // Récupérer les informations de l'appareil pour la vérification d'identité
      const deviceModel = req.body.deviceModel;
      const deviceColor = req.body.deviceColor;
      const deviceInfo = (deviceModel || deviceColor) ? { model: deviceModel, color: deviceColor } : undefined;
      
      console.log(`📱 [Gemini Analysis] Analyse requise pour: ${partType} | Marque: ${deviceBrand || 'non spécifiée'}`);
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
        // Sélectionner le prompt approprié en fonction du type d'analyse et de la marque
        let customPrompt;
        const cosmeticPartTypes = ['screen', 'screen-off', 'back', 'bottom', 'left', 'right', 'top'];
        const isCosmeticPart = cosmeticPartTypes.includes(partType);

        if (isSamsung && isCosmeticPart) {
          // Utiliser les prompts Samsung spécifiques pour les analyses cosmétiques
          const lookupKey = partType === 'screen-off' ? 'screen' : partType;
          customPrompt = SAMSUNG_ANALYSIS_PROMPTS[lookupKey];
          console.log(`🔍 [Gemini Analysis] Samsung détecté → prompt Samsung pour "${partType}"`);
        } else if (partType === 'screen-off') {
          console.log(`🔍 [Gemini Analysis] Détecté type "screen-off", utilisation du prompt Apple/générique pour "screen"`);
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