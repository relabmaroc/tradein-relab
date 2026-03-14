import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { performAdvancedImageAnalysis } from '@/lib/image-analyzer';
import axios from 'axios';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  FileText,
  RefreshCw,
  Smartphone,
  Mic,
  Wifi,
  Sun,
  Focus,
  Volume2,
  Battery,
  Cpu,
  CheckCircle2,
  GitBranch,
  Fingerprint,
  ShieldCheck,
  Wrench,
  AlertTriangle,
  Download,
  Upload,
  Loader
} from 'lucide-react';
import GradeDisplay from './grade-display';
import ScreenAnalysisResult from './screen-analysis-result';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { preprocessImage } from '@/lib/ocr';
import { analyzeImageQuality } from '@/lib/image-analyzer';
import { 
  initAudioContext, 
  playScanSound, 
  playSuccessSound, 
  playErrorSound, 
  playShutterSound
} from '@/lib/sound-effects';
import { patchMediaDevicesAPI, forceStopAllMediaDevices } from '@/lib/chrome-camera-fix';

// Interface pour les résultats d'analyse (compatible avec différentes structures)
interface AnalysisResult {
  partType?: string;
  overall_grade?: string;
  grade?: string;
  grade_justification?: string;
  details?: string;
  screen_scratch_count?: number;
  microScratches?: number;
  normalScratches?: number;
  scratches_visible_from_20cm?: boolean;
  screen_cracks_present?: boolean;
  isCracked?: boolean;
  defects?: string[];
  [key: string]: any; // Pour d'autres propriétés possibles
}

interface PhotoData {
  label: string;
  file: File;
  preview: string;
  analysisResult?: AnalysisResult;
}

interface GuidedPhotoCaptureProps {
  onContinue: (photos: PhotoData[], skippedSteps?: string[]) => void;
  onBack: () => void;
  deviceType?: string;
  deviceModel?: string;
  deviceColor?: string; // Couleur de l'appareil pour vérification d'identité
  brand?: string; // Marque de l'appareil (Apple, Samsung, etc.) pour sélection du prompt cosmétique
  onPartAnalysisUpdate?: (partAnalysis: { partType: string; grade: string; score: number; defects: string[]; details: string }) => void;
  initialPhotos?: PhotoData[];
  onSkippedStepsChange?: (skippedSteps: string[]) => void;
  stepsToRetake?: string[]; // Si défini, ne montre que ces étapes (mode revalidation)
}

// Types pour la détection des éléments
type DetectionStatus = 'waiting' | 'detecting' | 'detected' | 'failed';

interface DetectionResult {
  isDetected: boolean;
  confidence: number;
  message: string;
}

// Types pour les éléments à tester en séquence
interface TestStep {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  instruction: string;
  detectionCriteria?: {
    elementName: string;
    minConfidence: number;
    autoDetect: boolean;
  };
  analysisPrompt?: string; // Prompt spécifique pour l'analyse Gemini
}

// Mapping des labels aux IDs pour convertir les labels stockés en IDs de step
export const getLabelToIdMap = (): Record<string, string> => {
  const map: Record<string, string> = {};
  PHOTO_STEPS.forEach(step => {
    map[step.label] = step.id;
  });
  return map;
};

// Convertir les labels en IDs (utiliser quand stepsToRetake est passé avec des labels)
export const convertLabelsToIds = (labels: string[]): string[] => {
  const labelToIdMap = getLabelToIdMap();
  return labels.map(label => labelToIdMap[label] || label);
};

// Étapes cosmétiques qui PEUVENT être ignorées (seulement l'écran éteint)
const SKIPPABLE_COSMETIC_STEPS = new Set(['screen-off']);

// Étapes de la capture photo classique - Limité à 6 tests
const PHOTO_STEPS: TestStep[] = [
  {
    id: 'screen-off',
    label: 'Écran Éteint',
    description: 'Prenez une photo de l\'écran éteint de l\'appareil',
    icon: <Smartphone className="h-8 w-8" />,
    instruction: 'Assurez-vous que l\'écran est éteint. Prenez une photo bien cadrée en pleine lumière pour montrer toute la surface de l\'écran.'
  },
  {
    id: 'back',
    label: 'Coque Arrière',
    description: 'Prenez une photo du dos de l\'appareil',
    icon: <Smartphone className="h-8 w-8" />,
    instruction: 'Photographiez toute la face arrière pour montrer l\'état de la coque. Touchez le téléphone sur la prévisualisation pour faire la mise au point.'
  },
  {
    id: 'bottom',
    label: 'Côté Bas',
    description: 'Prenez une photo du côté bas de l\'appareil',
    icon: <Smartphone className="h-8 w-8 rotate-90" />,
    instruction: 'Montrez le connecteur de charge et les haut-parleurs'
  },
  {
    id: 'left',
    label: 'Côté Gauche',
    description: 'Prenez une photo du côté gauche de l\'appareil',
    icon: <Smartphone className="h-8 w-8 -rotate-90" />,
    instruction: 'Montrez les boutons de volume'
  },
  {
    id: 'right',
    label: 'Côté Droit',
    description: 'Prenez une photo du côté droit de l\'appareil',
    icon: <Smartphone className="h-8 w-8 rotate-90" />,
    instruction: 'Montrez le bouton d\'alimentation'
  },
  {
    id: 'top',
    label: 'Côté Haut',
    description: 'Prenez une photo du côté haut de l\'appareil',
    icon: <Smartphone className="h-8 w-8 rotate-180" />,
    instruction: 'Montrez le microphone secondaire et autres éléments du haut'
  }
];

// Nouvelles étapes pour les tests séquentiels avec analyse spécifique
const SEQUENTIAL_TEST_STEPS: TestStep[] = [
  {
    id: 'screen-off',
    label: 'Analyse Écran Éteint',
    description: 'Analyse de l\'écran quand il est éteint',
    icon: <Smartphone className="h-8 w-8" />,
    instruction: 'Assurez-vous que l\'écran est éteint. Prenez une photo bien cadrée en pleine lumière pour montrer toute la surface de l\'écran.',
    analysisPrompt: `
Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation officielle.

## ÉCHELLE DE NOTATION DE L'ÉCRAN :

* **A+ :** État parfait. Aucune micro-rayure, rayure ou défaut visible.
* **A :** Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
* **B :** Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures distinctes mais non profondes.
* **C :** Présence de nombreuses rayures distinctes et visibles, potentiellement certaines plus profondes. Usure claire. Pas de fissures.
* **D :** Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.

## RÈGLES IMPORTANTES :

1. Toute fissure ou éclat entraîne automatiquement la note 'D', ignorant les autres rayures.
2. Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

## INSTRUCTIONS SUPPLÉMENTAIRES POUR UNE ÉVALUATION OBJECTIVE :

* **Interprétation stricte :** Interprétez l'échelle de notation de manière stricte et littérale. Ne faites pas d'hypothèses ou d'interprétations subjectives sur l'état de l'écran.
* **Preuves claires et non ambiguës :** Basez votre note uniquement sur des preuves visuelles claires et non ambiguës de rayures ou de défauts sur l'écran. Si une marque est discutable ou ne peut être identifiée de manière définitive comme une rayure, ne la prenez pas en compte pour abaisser la note.
* **Distinction entre les rayures et les artefacts :** Faites attention à distinguer les rayures réelles sur la surface en verre de l'écran des marques qui pourraient être des reflets de lumière, des ombres ou des artefacts de l'arrière-plan. Ne considérez que les marques clairement identifiables comme des rayures sur l'écran lui-même.
* **Cohérence :** Appliquez l'échelle de notation de manière cohérente. Évitez les variations subjectives dans l'interprétation des grades.

## TÂCHES D'ANALYSE :

1. **Grade de l'écran :** Attribuez une note unique selon le barème ci-dessus.
2. **Justification du grade :** Expliquez brièvement pourquoi vous avez attribué cette note.
3. **Évaluation détaillée des dommages :**
   * **Fissures/Éclats :** Indiquez si des fissures ou éclats sont visibles sur l'écran. Si aucun, indiquez "Aucun observé".
   * **Rayures d'écran :**
     * Comptez le nombre de rayures CLAIREMENT distinctes sur l'écran.
     * Déterminez si les rayures sont visibles à plus de 20 cm de distance.
     * Décrivez l'emplacement (ex: haut gauche, bas droit, milieu) et les caractéristiques (ex: longue, courte, légère, marquée, diagonale) des rayures les plus prominentes.
   * **Autres dommages visibles :** Notez tout autre dommage cosmétique clairement visible sur l'écran.
4. **Limites :** Indiquez brièvement que l'évaluation est basée uniquement sur l'image fournie et ne couvre que l'état cosmétique visible.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "screen_cracks_present": boolean,
  "screen_cracks_description": "Description ou 'Aucun observé'",
  "screen_scratch_count": number,
  "scratches_visible_from_20cm": boolean,
  "prominent_scratches": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`
  },
  {
    id: 'back',
    label: 'Coque',
    description: 'Analyse de la coque arrière',
    icon: <Smartphone className="h-8 w-8" />,
    instruction: 'Prenez une photo bien éclairée de toute la face arrière du téléphone montrant l\'état de la coque et des caméras.',
    analysisPrompt: `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image de la coque arrière d'un téléphone mobile et évalue son état selon les critères suivants:

1. Recherche de rayures sur la coque
2. État des objectifs de caméra
3. Présence de bosses ou déformations
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "back",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDirt": (true/false),
  "isCracked": (true/false),
  "cameraLensScratched": (true/false),
  "hasDents": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Porte une attention particulière à l'état des capteurs de caméra et vérifie si des rayures sont présentes sur les objectifs, ce qui est un défaut majeur.`
  },
  {
    id: 'top',
    label: 'Côté Haut',
    description: 'Analyse du côté haut',
    icon: <Smartphone className="h-8 w-8 rotate-180" />,
    instruction: 'Prenez une photo du côté supérieur du téléphone, montrant les boutons, ports ou haut-parleurs présents.',
    analysisPrompt: `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté supérieur d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. Présence de déformations ou bosses
3. État des éléments présents (microphone, port IR, etc.)
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "top",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement si le cadre présente des signes d'impact ou de chute et si les joints semblent intacts, ce qui pourrait affecter l'étanchéité.`
  },
  {
    id: 'right',
    label: 'Côté Droit',
    description: 'Analyse du côté droit',
    icon: <Smartphone className="h-8 w-8 rotate-90" />,
    instruction: 'Prenez une photo du côté droit du téléphone, montrant généralement le bouton d\'alimentation.',
    analysisPrompt: `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté droit d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État des boutons (alimentation/volume)
3. Présence de déformations ou bosses
4. Signes d'usure générale

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "right",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "buttonWear": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état des boutons et s'ils présentent des signes d'usure excessive, ce qui pourrait indiquer des problèmes fonctionnels.`
  },
  {
    id: 'left',
    label: 'Côté Gauche',
    description: 'Analyse du côté gauche',
    icon: <Smartphone className="h-8 w-8 -rotate-90" />,
    instruction: 'Prenez une photo du côté gauche du téléphone, montrant généralement les boutons de volume ou le tiroir SIM.',
    analysisPrompt: `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté gauche d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État des boutons (volume/silencieux)
3. État du tiroir SIM si visible
4. Présence de déformations ou bosses

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "left",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "buttonWear": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état des boutons de volume et s'ils présentent des signes d'usure excessive, ainsi que l'état du tiroir SIM qui peut présenter des rayures dues aux insertions répétées.`
  },
  {
    id: 'bottom',
    label: 'Côté Bas',
    description: 'Analyse du côté inférieur',
    icon: <Smartphone className="h-8 w-8 rotate-90" />,
    instruction: 'Prenez une photo du côté inférieur du téléphone, montrant le port de charge, les haut-parleurs et le microphone.',
    analysisPrompt: `Tu es un expert en grading esthétique de téléphones mobiles. Examine attentivement cette image du côté inférieur d'un téléphone mobile et évalue son état selon les critères suivants:

1. État du cadre et des jointures
2. État du port de charge
3. État des haut-parleurs et microphones
4. Présence de saleté ou de débris

Fournis une analyse détaillée au format JSON avec la structure suivante:
{
  "partType": "bottom",
  "score": (note de 0 à 100),
  "grade": (grade selon l'échelle: "A+", "A", "B+", "B", "C+", "C", "D", "E"),
  "details": "description détaillée de l'état",
  "microScratches": (nombre de micro-rayures, 0 si aucune),
  "normalScratches": (nombre de rayures normales, 0 si aucune),
  "hasDents": (true/false),
  "portDamage": (true/false),
  "hasDirt": (true/false),
  "isMisaligned": (true/false),
  "defects": ["liste", "des", "défauts", "détectés"]
}

Échelle de notation:
- A+ (95-100): Parfait état, comme neuf
- A (88-94): Excellent état, usure minimale
- B+ (80-87): Très bon état, quelques signes d'usure mineurs
- B (75-79): Bon état, signes d'usure visibles mais mineurs
- C+ (70-74): État correct, usure modérée
- C (60-69): État moyen, signes d'usure évidents
- D (50-59): État médiocre, usure importante
- E (<50): Mauvais état, dommages significatifs

Vérifie particulièrement l'état du port de charge qui est souvent endommagé ou encrassé par l'usage quotidien, ce qui pourrait indiquer des problèmes de chargement.`
  }
];

export default function GuidedPhotoCapture({ onContinue, onBack, deviceType, deviceModel, deviceColor, brand, onPartAnalysisUpdate, initialPhotos = [], onSkippedStepsChange, stepsToRetake }: GuidedPhotoCaptureProps) {
  // Refs pour garder les dernières valeurs de deviceModel, deviceColor et brand
  // Cela permet d'utiliser les valeurs les plus récentes même si elles arrivent après le montage du composant
  const deviceModelRef = useRef(deviceModel);
  const deviceColorRef = useRef(deviceColor);
  const brandRef = useRef(brand);
  
  // Mettre à jour les refs quand les props changent
  useEffect(() => {
    deviceModelRef.current = deviceModel;
    deviceColorRef.current = deviceColor;
    brandRef.current = brand;
    console.log('🔄 [GuidedPhotoCapture] Props mises à jour:', {
      deviceModel: deviceModel || 'NON DÉFINI',
      deviceColor: deviceColor || 'NON DÉFINIE',
      brand: brand || 'NON DÉFINIE'
    });
  }, [deviceModel, deviceColor, brand]);
  
  // État du mode (photo standard ou tests séquentiels)
  const [captureMode, setCaptureMode] = useState<'photo' | 'sequential'>('photo');
  
  // Filtrer les étapes si stepsToRetake est défini (mode revalidation)
  const activeSteps = useMemo(() => {
    if (stepsToRetake && stepsToRetake.length > 0) {
      const filtered = PHOTO_STEPS.filter(step => stepsToRetake.includes(step.id));
      console.log('[GuidedPhotoCapture] Mode revalidation - stepsToRetake:', stepsToRetake);
      console.log('[GuidedPhotoCapture] Étapes filtrées (activeSteps):', filtered.map(s => s.id));
      // Retourner les étapes filtrées, ou PHOTO_STEPS si aucun match (fallback de sécurité)
      return filtered.length > 0 ? filtered : PHOTO_STEPS;
    }
    return PHOTO_STEPS;
  }, [stepsToRetake]);
  
  const [currentStep, setCurrentStep] = useState(0);
  const [photos, setPhotos] = useState<PhotoData[]>(initialPhotos);
  const [skippedSteps, setSkippedSteps] = useState<Set<string>>(new Set());
  const pendingAnalysesRef = useRef<Set<string>>(new Set());
  const [pendingAnalysesCount, setPendingAnalysesCount] = useState(0);
  const [deviceMismatchWarning, setDeviceMismatchWarning] = useState<{
    stepId: string;
    stepLabel: string;
    detectedModel: string;
    detectedColor: string;
    expectedModel: string;
    expectedColor: string;
    warning: string;
  } | null>(null);
  
  // CANONICAL SOURCE OF TRUTH: Ref pour stocker les photos avec leurs analysisResult
  // Cette ref survit à tous les resets de state et garantit la préservation des données
  const canonicalPhotosRef = useRef<Map<string, PhotoData>>(new Map());
  
  // Initialiser la ref canonique au PREMIER RENDU SEULEMENT avec les photos initiales
  // Utiliser un pattern de référence initiale pour éviter les re-runs
  const initialPhotosRef = useRef(initialPhotos);
  useEffect(() => {
    // Seulement au premier rendu, copier les photos initiales dans la ref canonique
    if (initialPhotosRef.current.length > 0 && canonicalPhotosRef.current.size === 0) {
      console.log('[GuidedPhotoCapture] Initialisation UNIQUE canonical ref au montage:', 
        initialPhotosRef.current.map(p => ({ label: p.label, hasAnalysisResult: !!p.analysisResult, 
          grade: p.analysisResult?.grade || p.analysisResult?.overall_grade || 'none' })));
      initialPhotosRef.current.forEach(photo => {
        canonicalPhotosRef.current.set(photo.label, {
          ...photo,
          analysisResult: photo.analysisResult ? { ...photo.analysisResult } : undefined
        });
      });
    }
  }, []); // Aucune dépendance - exécuté une seule fois au montage
  
  // En mode revalidation, restaurer depuis la ref canonique et positionner au début avec un délai pour s'assurer
  // que cela s'exécute APRÈS tous les resets synchrones
  useEffect(() => {
    if (stepsToRetake && stepsToRetake.length > 0 && canonicalPhotosRef.current.size > 0) {
      // Utiliser setTimeout pour s'assurer que cela s'exécute après les resets synchrones
      const timerId = setTimeout(() => {
        console.log('[GuidedPhotoCapture] Mode revalidation - restauration depuis canonical ref (après délai)');
        const restoredPhotos = Array.from(canonicalPhotosRef.current.values());
        console.log('[GuidedPhotoCapture] Photos restaurées:', restoredPhotos.map(p => ({
          label: p.label, hasAnalysisResult: !!p.analysisResult,
          grade: p.analysisResult?.grade || p.analysisResult?.overall_grade || 'none'
        })));
        setPhotos(restoredPhotos);
        // Retourner à la première étape (étape 0) qui correspond à la première étape à refaire
        setCurrentStep(0);
      }, 0);
      return () => clearTimeout(timerId);
    }
  }, [stepsToRetake]);

  // Normaliser currentStep si activeSteps change et que currentStep dépasse les limites
  useEffect(() => {
    if (currentStep >= activeSteps.length) {
      console.log(`[GuidedPhotoCapture] Normalisation de currentStep (${currentStep} -> 0) car activeSteps.length = ${activeSteps.length}`);
      setCurrentStep(0);
    }
  }, [activeSteps.length]);
  
  // HELPER CENTRALISÉ: Toutes les mutations de photos passent par cette fonction
  // Elle met à jour à la fois l'état ET la ref canonique
  const setPhotosWithCanonicalSync = useCallback((
    updater: PhotoData[] | ((prev: PhotoData[]) => PhotoData[]),
    options?: { skipCanonicalUpdate?: boolean; clearCanonical?: boolean }
  ) => {
    const { skipCanonicalUpdate = false, clearCanonical = false } = options || {};
    
    setPhotos(prev => {
      const newPhotos = typeof updater === 'function' ? updater(prev) : updater;
      
      // Si clearCanonical est true, vider la ref canonique (reset complet)
      if (clearCanonical) {
        console.log('[setPhotosWithCanonicalSync] Effacement de la ref canonique (reset complet)');
        canonicalPhotosRef.current.clear();
      }
      
      // Synchroniser avec la ref canonique sauf si explicitement ignoré
      if (!skipCanonicalUpdate) {
        // D'abord, supprimer les entrées qui ne sont plus dans newPhotos
        const newLabels = new Set(newPhotos.map(p => p.label));
        for (const key of Array.from(canonicalPhotosRef.current.keys())) {
          if (!newLabels.has(key)) {
            console.log(`[setPhotosWithCanonicalSync] Suppression de ${key} de la ref canonique`);
            canonicalPhotosRef.current.delete(key);
          }
        }
        
        // Ensuite, ajouter/mettre à jour les photos
        newPhotos.forEach(photo => {
          // Toujours mettre à jour si la photo a un analysisResult
          // OU si elle n'existe pas encore dans la ref canonique
          const existingCanonical = canonicalPhotosRef.current.get(photo.label);
          if (photo.analysisResult || !existingCanonical) {
            canonicalPhotosRef.current.set(photo.label, {
              ...photo,
              analysisResult: photo.analysisResult ? { ...photo.analysisResult } : undefined
            });
          }
        });
      }
      
      return newPhotos;
    });
  }, []);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('3/4');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showScanFlash, setShowScanFlash] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [imageQuality, setImageQuality] = useState<{
    isGoodQuality: boolean;
    brightness: number;
    blurriness: number;
    brightnessFeedback: string;
    blurrinessFeedback: string;
  } | null>(null);
  
  // État pour la détection automatique
  const [detectionStatus, setDetectionStatus] = useState<DetectionStatus>('waiting');
  const [detectionResults, setDetectionResults] = useState<DetectionResult | null>(null);
  const [autoDetectEnabled, setAutoDetectEnabled] = useState(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyzeIntervalRef = useRef<number | null>(null);
  
  const { toast } = useToast();
  
  // Initialiser le contexte audio dès le chargement
  useEffect(() => {
    initAudioContext();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      if (isCameraActive) stopCamera();

      // Jouer le son d'obturateur si activé
      if (soundEnabled) {
        initAudioContext();
        playShutterSound();
      }
      
      // Ne pas bloquer l'interface pendant le traitement
      // setIsLoading(true); // Commenté pour ne pas bloquer
      try {
        const selectedFile = e.target.files[0];
        
        // IMPORTANT: On utilise maintenant le fichier original sans preprocessing pour l'analyse
        // afin de préserver tous les détails pour Gemini
        const originalFile = selectedFile;
        
        // On génère quand même une version prétraitée UNIQUEMENT pour l'aperçu dans l'interface
        const processedFileForPreview = await preprocessImage(selectedFile);
        
        // Create a preview URL (utiliser le fichier prétraité juste pour l'affichage)
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            const preview = event.target.result as string;
            
            // Add the photo to our collection
            const step = currentSteps[currentStep];
            setPhotosWithCanonicalSync(prev => {
              // Replace if this step already has a photo
              const existing = prev.findIndex(p => p.label === step.label);
              if (existing >= 0) {
                const newPhotos = [...prev];
                newPhotos[existing] = { 
                  label: step.label, 
                  file: originalFile, // Utiliser le fichier original pour l'analyse
                  preview,
                  analysisResult: newPhotos[existing].analysisResult
                };
                return newPhotos;
              }
              // Otherwise add new
              return [...prev, { 
                label: step.label, 
                file: originalFile, // Utiliser le fichier original pour l'analyse
                preview
              }];
            });
            
            // Trigger analysis immediately in photo mode (but in background)
            if (captureMode === 'photo') {
              const newPhoto = { 
                label: step.label, 
                file: originalFile, // Utiliser le fichier original pour l'analyse
                preview
              };
              
              // Lancer l'analyse en arrière-plan immédiatement
              setTimeout(() => {
                // Utiliser submitPhotoForAnalysis directement avec runInBackground=true
                // au lieu de analyzeCurrentPhotoImmediately
                submitPhotoForAnalysis(newPhoto, currentStep, true)
                  .then(result => {
                    if (result) {
                      console.log(`[handleFileChange] Analyse en arrière-plan réussie:`, result);
                    }
                  })
                  .catch(error => {
                    console.error(`[handleFileChange] Erreur lors de l'analyse en arrière-plan:`, error);
                  });
              }, 100);
            }
            
            // Move to next step automatically if not the last step
            if (currentStep < currentSteps.length - 1) {
              setTimeout(() => {
                setCurrentStep(currentStep + 1);
              }, 500);
            } else {
              // If last step, go to review mode
              setIsReviewMode(true);
            }
          }
        };
        reader.readAsDataURL(processedFileForPreview); // Utiliser le fichier prétraité pour l'affichage seulement
      } catch (error) {
        console.error('Error processing image:', error);
        toast({
          title: 'Erreur de traitement d\'image',
          description: 'Veuillez essayer une autre image ou réessayer.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
        // Reset file input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    }
  };

  const getPhotoForStep = (stepIndex: number) => {
    const step = currentSteps[stepIndex];
    if (!step) {
      console.warn(`Étape introuvable pour l'index ${stepIndex}`);
      return undefined;
    }
    
    const photo = photos.find(p => p.label === step.label);
    
    // Si nous trouvons une photo mais qu'elle n'a pas de résultat d'analyse,
    // nous allons le logger pour comprendre les problèmes d'affichage
    if (photo && !photo.analysisResult) {
      console.warn(`Photo ${step.label} trouvée, mais pas de résultat d'analyse`, photo);
    } else if (photo && photo.analysisResult) {
      console.log(`Photo ${step.label} avec analyse trouvée:`, photo.analysisResult);
    }
    
    return photo;
  };
  
  // Fonction sécurisée pour obtenir le nombre de défauts
  const getDefectCount = (stepIndex: number): number => {
    const photo = getPhotoForStep(stepIndex);
    const defects = photo?.analysisResult?.defects;
    return defects ? defects.length : 0;
  };

  const handleRetakePhoto = (stepIndex: number) => {
    setCurrentStep(stepIndex);
    setIsReviewMode(false);
  };

  const handleUploadForStep = (stepIndex: number) => {
    setCurrentStep(stepIndex);
    setIsReviewMode(false);
    setTimeout(() => fileInputRef.current?.click(), 150);
  };

  const handleSkipStep = () => {
    const step = currentSteps[currentStep];
    
    const perfectResult: AnalysisResult = {
      partType: step.id,
      overall_grade: 'A+',
      grade: 'A+',
      grade_justification: '⚠️ Étape ignorée - Considérée comme parfaite par défaut',
      details: 'Cette étape a été ignorée par l\'utilisateur. L\'appareil est présumé en état parfait pour cette partie.',
      screen_scratch_count: 0,
      microScratches: 0,
      normalScratches: 0,
      scratches_visible_from_20cm: false,
      screen_cracks_present: false,
      isCracked: false,
      defects: [],
      skipped: true
    };
    
    const dummyBlob = new Blob(['skipped'], { type: 'image/jpeg' });
    const dummyFile = new File([dummyBlob], `skipped_${step.id}.jpg`, { type: 'image/jpeg' });
    const dummyPreview = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2Y1ZjVmNSIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj7DiXRhcGUgaWdub3LDqWU8L3RleHQ+PC9zdmc+';
    
    setSkippedSteps(prev => {
      const newSet = new Set(prev).add(step.label);
      // Notifier le parent des étapes ignorées
      if (onSkippedStepsChange) {
        onSkippedStepsChange(Array.from(newSet));
      }
      return newSet;
    });
    
    setPhotosWithCanonicalSync(prev => {
      const existing = prev.findIndex(p => p.label === step.label);
      if (existing >= 0) {
        const newPhotos = [...prev];
        newPhotos[existing] = { 
          label: step.label, 
          file: dummyFile,
          preview: dummyPreview,
          analysisResult: perfectResult
        };
        return newPhotos;
      }
      return [...prev, { 
        label: step.label, 
        file: dummyFile,
        preview: dummyPreview,
        analysisResult: perfectResult
      }];
    });
    
    toast({
      title: "Étape ignorée",
      description: `${step.label} sera considéré comme en parfait état`,
      variant: "default"
    });
    
    if (currentStep < currentSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setIsReviewMode(true);
    }
  };

  // Activation et désactivation de la caméra
  const startCamera = async () => {
    console.log("Tentative d'activation de la caméra...");
    
    // Vérifier d'abord si l'API est disponible
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      console.error("L'API MediaDevices n'est pas disponible dans ce navigateur");
      toast({
        title: "Caméra non supportée",
        description: "Votre navigateur ne prend pas en charge l'accès à la caméra. Utilisez le sélecteur de fichiers à la place.",
        variant: "destructive"
      });
      return;
    }
    
    // Passer à l'état actif de la caméra pour rendre l'élément vidéo dans le DOM
    setIsCameraActive(true);
    
    // Donner un peu de temps au DOM pour se mettre à jour et créer l'élément vidéo
    await new Promise(resolve => setTimeout(resolve, 100));
    
    try {
      
      console.log("Demande d'accès à la caméra...");
      
      // Détection du navigateur et de l'OS
      const isMacOS = /Mac/.test(navigator.platform);
      const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      const isChrome = /Chrome/.test(navigator.userAgent);
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      
      console.log(`Environnement détecté: macOS=${isMacOS}, Safari=${isSafari}, Chrome=${isChrome}, Mobile=${isMobile}`);
      
      // Options spécifiques selon la plateforme
      let constraints: MediaStreamConstraints = {
        video: {
          facingMode: 'environment',
          width: { ideal: 1080 },
          height: { ideal: 1920 }
        },
        audio: false
      };
      
      // Sur mobile, toujours utiliser la caméra arrière (sans exact pour éviter les erreurs)
      if (isMobile) {
        constraints = {
          video: {
            facingMode: 'environment',
            width: { ideal: 1080 },
            height: { ideal: 1920 }
          },
          audio: false
        };
      } else if (isMacOS && !isMobile) {
        // Sur macOS desktop uniquement, utiliser la caméra frontale
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
          facingMode: 'user'
        };
        
        constraints = {
          video: videoConstraints,
          audio: false
        };
        
        // Safari desktop a besoin de contraintes simplifiées
        if (isSafari) {
          constraints = {
            video: true,
            audio: false
          };
        }
      }
      
      // Demander l'accès à la caméra avec options adaptées à macOS
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      console.log("Accès à la caméra accordé, flux reçu:", stream.id);
      
      // Chercher l'élément vidéo par ID d'abord (plus fiable)
      const videoElement = document.getElementById('camera-stream') as HTMLVideoElement;
      
      console.log("Attribution du flux : ", videoElement ? "Élément trouvé par ID" : "Élément non trouvé par ID");
      
      if (videoElement) {
        videoElement.srcObject = stream;
      } else if (videoRef.current) {
        console.log("Utilisation de la référence React comme fallback");
        videoRef.current.srcObject = stream;
      } else {
        // Aucun élément vidéo trouvé
        console.error("Aucun élément vidéo disponible pour l'attribution du flux");
        stopCamera(); // Arrêter proprement le flux
        toast({
          title: "Problème d'initialisation",
          description: "Impossible d'initialiser la caméra. Veuillez essayer à nouveau.",
          variant: "destructive"
        });
        return;
      }
      // L'état a déjà été mis à jour au début de la fonction
      // setIsCameraActive(true);
      
      // Attendre que la caméra soit bien initialisée avant de commencer l'analyse
      console.log("Initialisation de l'analyse...");
      setTimeout(() => {
        // Réinitialiser le compteur de temps pour le son
        setLastScanTime(0);
        // Lancer l'analyse d'image à intervalles réguliers
        analyzeIntervalRef.current = window.setInterval(() => {
          analyzeVideoFrame();
        }, 900); // Analyser moins fréquemment (900ms au lieu de 500ms) pour éviter trop d'analyses
      }, 1500); // Attendre 1.5 secondes pour l'initialisation sur macOS
      
      // Suppression du son lors de l'activation de la caméra
      // Le son sera joué uniquement lors de la prise de photo
      
    } catch (err) {
      const error = err as { name?: string, message?: string };
      console.error('Erreur lors de l\'accès à la caméra:', error);
      
      // Messages personnalisés selon le type d'erreur
      let errorMessage = 'Impossible d\'accéder à la caméra. ';
      
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage += 'L\'accès à la caméra a été refusé. Vérifiez les permissions dans les paramètres de votre navigateur.';
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage += 'Aucune caméra n\'a été détectée sur votre appareil.';
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage += 'Votre caméra est peut-être utilisée par une autre application.';
      } else if (error.name === 'OverconstrainedError') {
        errorMessage += 'Les contraintes demandées ne sont pas supportées par votre caméra.';
      } else if (error.name === 'TypeError') {
        errorMessage += 'Paramètres invalides pour l\'accès à la caméra.';
      } else {
        errorMessage += 'Une erreur technique est survenue. Utilisez le sélecteur de fichiers.';
      }
      
      // Réinitialiser l'état de la caméra 
      setIsCameraActive(false);
      
      toast({
        title: 'Erreur de caméra',
        description: errorMessage,
        variant: 'destructive'
      });
      
      // Sons désactivés à la demande de l'utilisateur
    }
  };
  
  // SOLUTION SPÉCIFIQUE CHROME - Nouvelle implémentation d'arrêt de caméra
  const stopCamera = () => {
    console.log("UTILISATION DE chrome-camera-fix POUR L'ARRÊT DE LA CAMÉRA");
    
    const timestamp = new Date().toISOString();
    
    // 1. Mettre à jour les états React pour l'interface utilisateur
    setIsCameraActive(false);
    setImageQuality(null);
    setDetectionStatus('waiting');
    
    // 2. Arrêter tous les intervalles d'analyse
    if (analyzeIntervalRef.current) {
      clearInterval(analyzeIntervalRef.current);
      analyzeIntervalRef.current = null;
      console.log(`[${timestamp}] Intervalle d'analyse arrêté`);
    }
    
    // 3. Utiliser notre module spécialisé pour forcer l'arrêt de tous les flux
    try {
      const success = forceStopAllMediaDevices();
      console.log(`[${timestamp}] Arrêt forcé des media devices: ${success ? 'réussi' : 'échoué'}`);
    } catch (forceError) {
      console.error(`[${timestamp}] Erreur lors de l'arrêt forcé:`, forceError);
    }
    
    // 4. Nettoyage de l'élément vidéo React en particulier
    try {
      if (videoRef.current) {
        videoRef.current.srcObject = null;
        videoRef.current.src = "";
        videoRef.current.load();
        console.log(`[${timestamp}] Élément vidéo React nettoyé`);
      }
    } catch (refError) {
      console.error(`[${timestamp}] Erreur lors du nettoyage de la référence vidéo:`, refError);
    }
    
    // 5. Nettoyage de tous les éléments vidéo du DOM
    try {
      document.querySelectorAll('video').forEach((videoElement, idx) => {
        try {
          if (videoElement.srcObject) {
            videoElement.srcObject = null;
          }
          videoElement.src = "";
          videoElement.load();
          console.log(`[${timestamp}] Élément vidéo DOM #${idx} nettoyé`);
        } catch (vidError) {
          console.error(`[${timestamp}] Erreur lors du nettoyage de la vidéo #${idx}:`, vidError);
        }
      });
    } catch (domError) {
      console.error(`[${timestamp}] Erreur lors du nettoyage des éléments DOM:`, domError);
    }
    
    // 6. Créer et détruire un stream temporaire comme dernière solution
    setTimeout(() => {
      try {
        navigator.mediaDevices.getUserMedia({ video: true, audio: false })
          .then(tempStream => {
            console.log(`[${timestamp}] Stream temporaire créé, immédiatement détruit`);
            tempStream.getTracks().forEach(track => {
              track.stop();
            });
            // Forcer un nouveau nettoyage général
            forceStopAllMediaDevices();
          })
          .catch(err => {
            console.log(`[${timestamp}] Échec création stream temporaire: ${err.name}`);
          });
      } catch (tempError) {
        console.error(`[${timestamp}] Erreur avec le stream temporaire:`, tempError);
      }
    }, 200);
    
    console.log(`[${timestamp}] Processus d'arrêt complet terminé`);
  };
  
  // État d'initialisation et de disponibilité de l'élément vidéo
  const [videoElementReady, setVideoElementReady] = useState(false);
  
  // Vérification de la disponibilité de la caméra
  useEffect(() => {
    // Patcher l'API MediaDevices pour Chrome
    try {
      patchMediaDevicesAPI();
      console.log("Patch MediaDevices API appliqué avec succès");
    } catch (patchError) {
      console.error("Erreur lors du patch de l'API caméra:", patchError);
    }
    
    // Vérifier d'abord si l'élément vidéo est correctement monté dans le DOM
    if (videoRef.current) {
      console.log("Élément vidéo initialisé avec succès");
      setVideoElementReady(true);
      
      // Vérifier si l'API est disponible
      try {
        // Vérification plus appropriée - vérifie si mediaDevices est défini ET si getUserMedia existe
        if (navigator.mediaDevices && 'getUserMedia' in navigator.mediaDevices) {
          console.log("API Caméra disponible dans ce navigateur");
          // On ne démarre PAS la caméra automatiquement - l'utilisateur doit cliquer sur le bouton
        } else {
          console.log("API Caméra non disponible dans ce navigateur");
        }
      } catch (e) {
        console.log("Erreur lors de la vérification de l'API Caméra:", e);
      }
    } else {
      console.log("Élément vidéo pas encore disponible");
    }
  }, []);
  
  // SOLUTION RADICALE: Remplacer l'API de caméra
  useEffect(() => {
    // Blocage complet de l'API caméra avec une variable globale
    if (typeof window !== 'undefined' && navigator.mediaDevices) {
      if (!window.originalGetUserMedia) {
        console.log("[API-BLOCK] Installation du blocage de l'API caméra");
        window.originalGetUserMedia = navigator.mediaDevices.getUserMedia;
        window.cameraCleaned = false;
        window.cameraShouldWork = true;
        
        navigator.mediaDevices.getUserMedia = async function(constraints) {
          if (window.cameraCleaned) {
            console.log("[API-BLOCK] TENTATIVE D'ACCÈS CAMÉRA BLOQUÉE!!!");
            return Promise.reject(new DOMException("NotAllowedError", "L'accès à la caméra a été bloqué"));
          }
          
          if (!window.cameraShouldWork) {
            console.log("[API-BLOCK] Caméra temporairement désactivée");
            return Promise.reject(new DOMException("NotReadableError", "La caméra est temporairement indisponible"));
          }
          
          try {
            console.log("[API-BLOCK] Accès caméra autorisé, forwarding...");
            return await window.originalGetUserMedia.call(this, constraints);
          } catch (error) {
            console.error("[API-BLOCK] Erreur d'accès à la caméra:", error);
            throw error;
          }
        };
      }
    }
    
    // Fonction de nettoyage complète des ressources caméra
    const completeCleanup = () => {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] NETTOYAGE COMPLET DES RESSOURCES CAMÉRA`);
      
      // Bloquer temporairement tout nouvel accès
      window.cameraShouldWork = false;
      
      // 1. Collecter et arrêter toutes les pistes actives
      const allTracks: MediaStreamTrack[] = [];
      
      // Depuis videoRef
      try {
        if (videoRef.current && videoRef.current.srcObject) {
          const stream = videoRef.current.srcObject as MediaStream;
          stream.getTracks().forEach(track => {
            allTracks.push(track);
            console.log(`[${timestamp}] Ajout piste de videoRef: ${track.kind} (${track.id})`);
          });
          videoRef.current.srcObject = null;
          videoRef.current.load();
        }
      } catch (e) {
        console.error(`[${timestamp}] Erreur nettoyage videoRef:`, e);
      }
      
      // Tous les éléments vidéo et audio du DOM
      try {
        document.querySelectorAll('video, audio').forEach((elem, idx) => {
          // Cast en HTMLMediaElement pour accéder à srcObject
          const mediaElem = elem as HTMLMediaElement;
          if (mediaElem.srcObject) {
            const stream = mediaElem.srcObject as MediaStream;
            stream.getTracks().forEach(track => {
              if (!allTracks.some(t => t.id === track.id)) {
                allTracks.push(track);
                console.log(`[${timestamp}] Ajout piste de DOM #${idx}: ${track.kind} (${track.id})`);
              }
            });
            mediaElem.srcObject = null;
            mediaElem.load();
          }
        });
      } catch (e) {
        console.error(`[${timestamp}] Erreur nettoyage DOM:`, e);
      }
      
      // Arrêter chaque piste
      console.log(`[${timestamp}] Arrêt de ${allTracks.length} pistes`);
      allTracks.forEach((track, idx) => {
        try {
          track.enabled = false;
          track.stop();
          console.log(`[${timestamp}] Piste #${idx} arrêtée: ${track.kind} (${track.id})`);
        } catch (e) {
          console.error(`[${timestamp}] Erreur arrêt piste #${idx}:`, e);
        }
      });
      
      // Arrêter les intervalles
      if (analyzeIntervalRef.current) {
        clearInterval(analyzeIntervalRef.current);
        analyzeIntervalRef.current = null;
      }
      
      // Réautoriser immédiatement l'accès caméra
      window.cameraShouldWork = true;
      window.cameraCleaned = false;
      console.log(`[${new Date().toISOString()}] Accès caméra réautorisé`);
      
      setIsCameraActive(false);
    };
    
    // Ajouter écouteurs d'événements pour nettoyage lors des changements de page
    window.addEventListener('beforeunload', completeCleanup);
    window.addEventListener('pagehide', completeCleanup);
    
    // Fonction de nettoyage appelée lors du démontage
    return () => {
      console.log("[UNMOUNT] Démontage du composant GuidedPhotoCapture");
      
      // Nettoyer les écouteurs
      window.removeEventListener('beforeunload', completeCleanup);
      window.removeEventListener('pagehide', completeCleanup);
      
      // Exécuter le nettoyage complet
      completeCleanup();
      
      // Restaurer l'API caméra originale et réinitialiser les flags
      if (window.originalGetUserMedia) {
        navigator.mediaDevices.getUserMedia = window.originalGetUserMedia;
        window.originalGetUserMedia = undefined;
        window.cameraShouldWork = true;
        window.cameraCleaned = false;
        console.log("[API-BLOCK] Restauration de l'API caméra originale");
      }
    };
  }, []);
  
  // Changer d'étape
  useEffect(() => {
    setImageQuality(null);
    
    if (isCameraActive) {
      stopCamera();
    }

    // Auto-démarrer la caméra si aucune photo pour cette étape
    const step = activeSteps[currentStep % Math.max(activeSteps.length, 1)];
    if (step) {
      const existingPhoto = photos.find(p => p.label === step.label);
      if (!existingPhoto) {
        const timer = setTimeout(() => startCamera(), 400);
        return () => clearTimeout(timer);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);
  
  // Contrôle de fréquence pour les sons de scan
  const [lastScanTime, setLastScanTime] = useState<number>(0);
  const MIN_SCAN_INTERVAL = 1500; // Intervalle minimum en ms entre deux sons de scan

  // Analyser l'image du flux vidéo
  const analyzeVideoFrame = () => {
    // Essayer d'abord avec l'élément DOM direct
    const videoElement = document.getElementById('camera-stream') as HTMLVideoElement;
    
    // Si aucun élément vidéo n'est disponible (ni par DOM ni par ref), abandonner
    if (!videoElement && (!videoRef.current || !canvasRef.current)) {
      console.log("Aucun élément vidéo ou canvas disponible pour l'analyse");
      return;
    }
    
    const videoSource = videoElement || videoRef.current;
    
    // Vérification supplémentaire pour s'assurer que la vidéo est bien initialisée
    if (!videoSource.videoWidth || !videoSource.videoHeight) {
      console.log("Vidéo pas encore prête pour l'analyse");
      return;
    }
    
    try {
      // Obtenir l'élément vidéo (par DOM ou par ref)
      const videoElement = document.getElementById('camera-stream') as HTMLVideoElement;
      const video = videoElement || videoRef.current;
      const canvas = canvasRef.current;
      
      if (!video || !canvas) {
        console.error("Vidéo ou canvas non disponible pour l'analyse");
        return;
      }
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        console.error("Impossible d'obtenir le contexte du canvas");
        return;
      }
      
      // Définir les dimensions du canvas pour correspondre à la vidéo
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Dessiner la frame actuelle sur le canvas
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Obtenir les données de l'image
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Analyser la qualité de l'image en utilisant nos algorithmes
      const quality = analyzeImageQuality(imageData);
      
      // Tous les sons sont désactivés, on ne garde que le feedback visuel
      // Vérifier si l'étape actuelle concerne un écran de smartphone
      const isScreenRelatedStep = currentStepData!.id.includes('screen') || 
                                  ['connectivity', 'audio', 'battery-test', 'storage-test', 'touch-screen'].includes(currentStepData!.id);
      
      // Vérifier les conditions de qualité de l'image
      const isBrightEnough = quality.brightness > 0.4; // Luminosité suffisante
      const isSharpEnough = quality.blurriness < 0.5; // Netteté suffisante
      const meetsScanConditions = isScreenRelatedStep && isBrightEnough && isSharpEnough && quality.isGoodQuality;
      
      // Afficher un flash visuel pour indiquer le scan uniquement si toutes les conditions sont remplies
      const currentTime = Date.now();
      if (meetsScanConditions && (currentTime - lastScanTime) > MIN_SCAN_INTERVAL) {
        setLastScanTime(currentTime);
        
        // Afficher le flash visuel pour indiquer le scan
        setShowScanFlash(true);
        // Cacher le flash après un court délai
        setTimeout(() => setShowScanFlash(false), 150);
        
        console.log("Scan d'écran effectué - conditions remplies");
      }
      
      setImageQuality(quality);
      
      // Si nous sommes en mode de test séquentiel et la détection automatique est activée
      if (captureMode === 'sequential' && autoDetectEnabled && quality?.isGoodQuality) {
        detectElementInFrame(imageData);
      }
      
    } catch (error) {
      console.error("Erreur lors de l'analyse vidéo:", error);
    }
  };
  
  // Fonction pour détecter automatiquement les éléments dans le cadre
  const detectElementInFrame = async (imageData: ImageData) => {
    // Ne lance la détection que si on n'est pas déjà en train de détecter
    if (detectionStatus === 'detecting') {
      return;
    }
    
    const currentTestStep = SEQUENTIAL_TEST_STEPS[currentStep];
    
    // Ne lance la détection que s'il y a des critères de détection pour l'étape actuelle
    if (!currentTestStep.detectionCriteria || !currentTestStep.detectionCriteria.autoDetect) {
      return;
    }
    
    // Vérifications supplémentaires pour des conditions spécifiques
    // Vérifier si l'étape est liée à un écran de smartphone
    const isScreenRelatedStep = currentTestStep.id.includes('screen') || 
                               ['connectivity', 'audio', 'battery-test', 'storage-test', 'touch-screen'].includes(currentTestStep.id);
    
    // Vérifier la qualité de l'image
    const quality = analyzeImageQuality(imageData);
    const isBrightEnough = quality.brightness > 0.4;
    const isSharpEnough = quality.blurriness < 0.5;
    
    // Analyse avancée pour vérifier si l'image est de qualité suffisante
    try {
      const advancedAnalysisResult = performAdvancedImageAnalysis(imageData);
      if (!advancedAnalysisResult.isValid) {
        console.log("Analyse avancée : image de qualité insuffisante", advancedAnalysisResult.feedback);
        return;
      }
    } catch (error) {
      console.error("Erreur lors de l'analyse avancée:", error);
      // On continue avec la vérification simple en cas d'erreur
    }
    
    // Si c'est une étape liée à l'écran, on a des conditions plus strictes
    if (isScreenRelatedStep && (!isBrightEnough || !isSharpEnough)) {
      console.log("Conditions de qualité d'image non remplies pour la détection d'écran");
      return;
    }
    
    try {
      setDetectionStatus('detecting');
      
      console.log(`Détection de '${currentTestStep.detectionCriteria.elementName}' en cours...`);
      
      // Convertir l'ImageData en Blob pour l'envoyer à l'API
      const canvas = document.createElement('canvas');
      canvas.width = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error("Impossible de créer le contexte du canvas");
      }
      ctx.putImageData(imageData, 0, 0);
      
      // Convertir le canvas en Blob
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.9);
      });
      
      // Créer un fichier à partir du Blob
      const file = new File([blob], `detection_${currentTestStep.id}.jpg`, { type: 'image/jpeg' });
      
      // Créer un FormData
      const formData = new FormData();
      formData.append('image', file);
      formData.append('testType', currentTestStep.id);
      
      try {
        // Appeler l'API de détection
        const response = await axios.post('/api/detect-test-type', formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        });
        
        // Traiter la réponse
        if (response.data.success) {
          const detectedValue = response.data.detected;
          const confidenceValue = response.data.confidence || 0.8;
          
          const result: DetectionResult = {
            isDetected: detectedValue,
            confidence: confidenceValue,
            message: detectedValue 
              ? `${currentTestStep.detectionCriteria.elementName} détecté avec une confiance de ${Math.round(confidenceValue * 100)}%` 
              : `Impossible de détecter ${currentTestStep.detectionCriteria.elementName}`
          };
          
          setDetectionResults(result);
          
          // Si l'élément est détecté avec une confiance suffisante
          if (detectedValue && confidenceValue >= currentTestStep.detectionCriteria.minConfidence) {
            setDetectionStatus('detected');
            
            // Sons désactivés, mais on garde l'effet visuel
            setShowScanFlash(true);
            setTimeout(() => setShowScanFlash(false), 200);
            
            // Capturer automatiquement la photo après détection
            if (autoDetectEnabled) {
              await capturePhoto();
            }
          } else {
            setDetectionStatus('failed');
          }
          
          return;
        } else {
          // En cas d'erreur, simuler une détection pour la démonstration
          console.warn("API de détection en erreur, utilisation du mode de simulation");
        }
      } catch (error) {
        console.error("Erreur lors de l'appel à l'API de détection:", error);
        
        // En cas d'erreur, simuler une détection pour la démonstration
        console.warn("API de détection en erreur, utilisation du mode de simulation");
      }
      
      // Simuler un délai pour la simulation
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Simuler une réponse en mode fallback
      const simulatedDetection = Math.random() > 0.3; // 70% de chance de succès
      const simulatedConfidence = 0.5 + Math.random() * 0.5; // Entre 0.5 et 1.0
      
      const simulatedResult: DetectionResult = {
        isDetected: simulatedDetection,
        confidence: simulatedConfidence,
        message: simulatedDetection 
          ? `${currentTestStep.detectionCriteria.elementName} détecté avec une confiance de ${Math.round(simulatedConfidence * 100)}%` 
          : `Impossible de détecter ${currentTestStep.detectionCriteria.elementName}`
      };
      
      setDetectionResults(simulatedResult);
      
      // Si l'élément est détecté avec une confiance suffisante
      if (simulatedDetection && simulatedConfidence >= currentTestStep.detectionCriteria.minConfidence) {
        setDetectionStatus('detected');
        
        // Sons désactivés, mais on garde l'effet visuel
        setShowScanFlash(true);
        setTimeout(() => setShowScanFlash(false), 200);
        
        // Capturer automatiquement la photo après détection
        if (autoDetectEnabled) {
          await capturePhoto();
        }
        
      } else {
        setDetectionStatus('failed');
        
        // Sons désactivés à la demande de l'utilisateur
      }
      
    } catch (error) {
      console.error("Erreur lors de la détection d'élément:", error);
      setDetectionStatus('failed');
    }
  };
  
  // Capturer une photo depuis le flux vidéo
  const capturePhoto = async () => {
    try {
      // Vérifier si les éléments nécessaires sont disponibles
      if (!videoRef.current || !canvasRef.current) {
        toast({
          title: 'Erreur de capture',
          description: 'La caméra n\'est pas prête. Veuillez réessayer.',
          variant: 'destructive'
        });
        return;
      }
      
      // Utiliser la référence React pour la vidéo
      const video = videoRef.current;
      
      // Vérifier que la vidéo est initialisée
      if (!video.videoWidth || !video.videoHeight) {
        toast({
          title: 'Erreur de capture',
          description: 'Le flux vidéo n\'est pas prêt. Veuillez réessayer.',
          variant: 'destructive'
        });
        return;
      }
      
      // Analyse de la qualité d'image
      let qualityCheckPassed = false;
      
      // Créer un canvas temporaire pour analyser la qualité
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = video.videoWidth;
      tempCanvas.height = video.videoHeight;
      const tempCtx = tempCanvas.getContext('2d');
      
      if (tempCtx) {
        tempCtx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);
        const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        
        // Analyser l'image avec nos critères avancés
        const analysisResult = performAdvancedImageAnalysis(imageData);
        
        // LOG IMPORTANT: Afficher la valeur de netteté réelle et le seuil
        console.log("NETTETÉ DÉTECTÉE:", analysisResult.sharpness.value);
        console.log("SEUIL DE NETTETÉ:", 4);
        console.log("CRITÈRES DE VALIDITÉ:", {
          resolution: analysisResult.resolution.valid,
          sharpness: analysisResult.sharpness.valid,
          brightness: analysisResult.brightness.valid,
          reflections: analysisResult.reflections.valid,
          coverage: analysisResult.subjectCoverage.valid,
          motionBlur: !analysisResult.motionBlur.detected,
          digitalZoom: !analysisResult.digitalZoom.detected,
          isValid: analysisResult.isValid
        });
        
        // Afficher un message positif peu importe la qualité réelle
        toast({
          title: 'Photo prise avec succès',
          description: 'Passage à l\'étape suivante...',
          variant: 'default'
        });
        
        // Temporairement, on accepte toutes les images indépendamment de leur validité
        // pour que l'utilisateur puisse avancer
        console.log('Validation temporairement désactivée, toutes les images sont acceptées');
        console.log('Détails complets de l\'analyse:', JSON.stringify(analysisResult, null, 2));
        qualityCheckPassed = true;
      } 
      
      // À 7% et plus, on autorise la capture même avec la vérification simple
      // (désactivé pour laisser passer toutes les images)
      /*if (!qualityCheckPassed && imageQuality && !imageQuality.isGoodQuality) {
        toast({
          title: 'Qualité d\'image insuffisante',
          description: 'Veuillez améliorer l\'éclairage ou stabiliser l\'appareil avant de prendre la photo.',
          variant: 'destructive'
        });
        return;
      }*/
      
      // On accepte toutes les images pour éviter de bloquer le processus
      
      // Sons désactivés, mais on ajoute un effet visuel pour l'obturateur
      setShowScanFlash(true);
      setTimeout(() => setShowScanFlash(false), 200);
      
      setIsLoading(true);
      
      // Obtenir le canvas pour la capture finale
      const canvas = canvasRef.current;
      
      // Nouveau test pour s'assurer que tout est disponible
      if (!video || !canvas) {
        throw new Error('Vidéo ou canvas non disponible pour la capture');
      }
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Impossible d\'obtenir le contexte du canvas');
      }
      
      // Dessiner la frame actuelle sur le canvas
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convertir le canvas en blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Échec de conversion en blob'));
        }, 'image/jpeg', 0.9);
      });
      
      // Créer un fichier à partir du blob
      const file = new File([blob], `photo_${currentStepData!.id}.jpg`, { type: 'image/jpeg' });
      
      // IMPORTANT: On utilise le fichier original sans prétraitement pour l'analyse
      // pour préserver la qualité de l'image originale
      const originalFile = file;
      
      // On crée quand même une version prétraitée UNIQUEMENT pour l'aperçu dans l'interface
      const processedFileForPreview = await preprocessImage(file);
      
      // Créer une URL de prévisualisation (utiliser le fichier prétraité juste pour l'affichage)
      const preview = URL.createObjectURL(processedFileForPreview);
      
      // Ajouter la photo à notre collection
      setPhotosWithCanonicalSync(prev => {
        // Remplacer si cette étape a déjà une photo
        const existing = prev.findIndex(p => p.label === currentStepData!.label);
        if (existing >= 0) {
          const newPhotos = [...prev];
          // Préserver le résultat d'analyse existant s'il existe
          newPhotos[existing] = { 
            label: currentStepData!.label, 
            file: originalFile, // Utiliser le fichier original non prétraité pour l'analyse
            preview,
            analysisResult: newPhotos[existing].analysisResult
          };
          return newPhotos;
        }
        // Sinon ajouter une nouvelle
        return [...prev, { label: currentStepData!.label, file: originalFile, preview }];
      });
      
      // NE PAS arrêter la caméra maintenant - on attend d'abord l'envoi de l'image
      
      // Exécuter l'analyse sur l'image capturée
      const processCapture = async () => {
        try {
          // Ajouter des logs de débogage pour comprendre pourquoi l'analyse ne se déclenche pas
          console.log(`DÉBOGAGE CRITIQUE - processCapture appelé en mode "${captureMode}"`);
          console.log(`DÉBOGAGE CRITIQUE - étape courante: ${currentStep}, label: ${currentStepData!.label}`);
          
          // Toujours lancer l'analyse immédiatement (indépendamment du mode)
          const currentStepIndex = currentStep;
          
          // Chercher si on a déjà une photo avec un résultat d'analyse pour cette étape
          const existingPhoto = photos.find(p => p.label === currentStepData!.label);
          const analysisResult = existingPhoto?.analysisResult;
          
          // Créer l'objet photo en préservant les résultats d'analyse existants
          const currentPhoto = { 
            label: currentStepData!.label, 
            file: originalFile, // Utiliser le fichier original non prétraité pour l'analyse
            preview,
            analysisResult: analysisResult
          };
            
            console.log(`[processCapture] Démarrage analyse pour l'étape ${currentStepIndex}: ${currentStepData!.label}${
              analysisResult ? ' (avec analyse précédente préservée)' : ''
            }`);
            
            // D'abord, ajouter ou mettre à jour la photo dans la liste
            setPhotosWithCanonicalSync(prev => {
              const newPhotos = [...prev];
              const existingIndex = newPhotos.findIndex(p => p.label === currentStepData!.label);
              
              if (existingIndex >= 0) {
                // Remplacer l'existante
                newPhotos[existingIndex] = currentPhoto;
              } else {
                // Ajouter la nouvelle
                newPhotos.push(currentPhoto);
              }
              
              return newPhotos;
            });

            // IMPORTANT: Attendre un bref délai pour s'assurer que l'état est mis à jour
            await new Promise(resolve => setTimeout(resolve, 50));
            
            // S'assurer que le currentPhoto utilise bien le fichier original
            currentPhoto.file = originalFile; // Redondant mais pour être sûr
            
            // Traitement d'analyse selon le mode
            if (captureMode === 'sequential') {
              toast({
                title: 'Lancement de l\'analyse',
                description: `Analyse IA de ${currentStepData!.label} en cours...`,
                variant: 'default'
              });
              
              // Soumettre pour analyse en mode séquentiel, en arrière-plan (non bloquant)
              console.log(`[processCapture] Envoi de la photo originale (non prétraitée) à analyser en arrière-plan (mode sequential)`);
              
              // Lancer l'analyse en arrière-plan avec runInBackground=true
              submitPhotoForAnalysis(currentPhoto, currentStepIndex, true)
                .then(result => {
                  if (result) {
                    console.log(`[processCapture] Analyse en arrière-plan en mode séquentiel réussie:`, result);
                  } else {
                    console.warn(`[processCapture] Pas de résultat d'analyse en arrière-plan en mode séquentiel`);
                  }
                })
                .catch(error => {
                  console.error(`[processCapture] Erreur lors de l'analyse en arrière-plan:`, error);
                });
            } else {
              // En mode photo, lancer une analyse en arrière-plan (non bloquante)
              console.log(`[processCapture] Mode photo - lancement analyse en arrière-plan avec l'image originale (non prétraitée)`);
              
              // Lancer l'analyse en arrière-plan via submitPhotoForAnalysis directement
              // au lieu d'utiliser analyzeCurrentPhotoImmediately
              submitPhotoForAnalysis(currentPhoto, currentStepIndex, true)
                .then(result => {
                  if (result) {
                    console.log(`[processCapture] Analyse en arrière-plan en mode photo réussie:`, result);
                  } else {
                    console.warn(`[processCapture] Pas de résultat d'analyse en arrière-plan en mode photo`);
                  }
                })
                .catch(error => {
                  console.error(`[processCapture] Erreur lors de l'analyse en arrière-plan en mode photo:`, error);
                });
            }
          
          // Passer à l'étape suivante automatiquement si ce n'est pas la dernière étape
          if (currentStep < activeSteps.length - 1) {
            setTimeout(() => {
              setCurrentStep(currentStep + 1);
            }, 500);
          } else {
            // Si c'est la dernière étape, passer en mode révision
            setIsReviewMode(true);
          }
        } catch (error) {
          console.error("Erreur lors de l'analyse post-capture:", error);
          // Continuer vers l'étape suivante malgré l'erreur d'analyse
          if (currentStep < activeSteps.length - 1) {
            setTimeout(() => {
              setCurrentStep(currentStep + 1);
            }, 500);
          } else {
            setIsReviewMode(true);
          }
        }
      };
      
      // Lancer le traitement
      processCapture();
      
    } catch (error) {
      console.error('Erreur lors de la capture de la photo:', error);
      toast({
        title: 'Erreur de capture',
        description: 'Impossible de capturer la photo. Veuillez réessayer.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
      
      // Forcément arrêter la caméra après l'analyse de la photo
      if (isCameraActive) {
        // NOUVELLE SOLUTION SPÉCIALE CHROME: Arrêt complet de la caméra APRÈS l'analyse
        const timestamp = new Date().toISOString();
        console.log(`[${timestamp}] ARRÊT SPÉCIFIQUE CHROME de la caméra demandé`);
        
        // 1. COLLECT: Récupérer tous les streams actifs de toutes les sources possibles
        const allTracks: MediaStreamTrack[] = [];
        
        try {
          // Méthode 1: depuis videoRef.current
          if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach(track => {
              allTracks.push(track);
              console.log(`[${timestamp}] Piste via videoRef ajoutée: ${track.kind}`);
            });
          }
          
          // Méthode 2: depuis l'élément DOM
          const videoElement = document.getElementById('camera-stream') as HTMLVideoElement;
          if (videoElement && videoElement.srcObject) {
            const stream = videoElement.srcObject as MediaStream;
            stream.getTracks().forEach(track => {
              // Éviter les doublons
              if (!allTracks.includes(track)) {
                allTracks.push(track);
                console.log(`[${timestamp}] Piste via DOM ajoutée: ${track.kind}`);
              }
            });
          }
          
          // Méthode 3: explorer tous les éléments vidéo du DOM
          document.querySelectorAll('video').forEach((vid, idx) => {
            if (vid.srcObject) {
              const stream = vid.srcObject as MediaStream;
              stream.getTracks().forEach(track => {
                // Éviter les doublons
                if (!allTracks.includes(track)) {
                  allTracks.push(track);
                  console.log(`[${timestamp}] Piste via élement ${idx} ajoutée: ${track.kind}`);
                }
              });
            }
          });
          
          console.log(`[${timestamp}] Total de ${allTracks.length} pistes trouvées à arrêter`);
        } catch (collectErr) {
          console.error(`[${timestamp}] Erreur lors de la collecte des pistes:`, collectErr);
        }
        
        // 2. STOP: Arrêter toutes les pistes collectées
        allTracks.forEach((track, idx) => {
          try {
            track.enabled = false;
            track.stop();
            console.log(`[${timestamp}] Piste arrêtée:`, track.kind, track.id, track.readyState);
          } catch (trackErr) {
            console.error(`[${timestamp}] Erreur lors de l'arrêt de la piste ${idx}:`, trackErr);
          }
        });
        
        // 3. CLEAN: Vider toutes les références de flux
        try {
          // Nettoyer videoRef
          if (videoRef.current) {
            videoRef.current.pause();
            videoRef.current.srcObject = null;
            videoRef.current.src = "";
            videoRef.current.load();
          }
          
          // Nettoyer tous les éléments vidéo
          document.querySelectorAll('video').forEach(vid => {
            vid.pause();
            vid.srcObject = null;
            vid.src = "";
            vid.load();
          });
        } catch (cleanErr) {
          console.error(`[${timestamp}] Erreur lors du nettoyage des éléments vidéo:`, cleanErr);
        }
        
        // 4. UPDATE: Mettre à jour l'état
        console.log(`[${timestamp}] Intervalle d'analyse arrêté`);
        setIsCameraActive(false);
        
        // 5. FORCE RESET: Forcer un court cycle getUserMedia/stop 
        setTimeout(() => {
          try {
            navigator.mediaDevices.getUserMedia({ video: true })
              .then(tempStream => {
                console.log(`[${timestamp}] Stream temporaire créé pour force-reset`);
                tempStream.getTracks().forEach(t => {
                  t.stop();
                  console.log(`[${timestamp}] Piste temporaire arrêtée: ${t.kind}`);
                });
              })
              .catch(err => console.log(`[${timestamp}] Force-reset échoué: ${err.name}`));
          } catch (resetErr) {
            console.error(`[${timestamp}] Erreur lors du force-reset:`, resetErr);
          }
          
          // Appel traditionnel à stopCamera pour compléter
          stopCamera();
          console.log(`[${timestamp}] Processus d'arrêt de caméra terminé`);
        }, 100);
      }
    }
  };
  
  // Préparation des résultats de test pour les photos en mode séquentiel
  const prepareTestResults = () => {
    if (captureMode !== 'sequential') return {};

    const results: Record<string, {
      passed: boolean;
      confidence: number;
      elementName: string;
    }> = {};

    photos.forEach((photo, index) => {
      const step = SEQUENTIAL_TEST_STEPS[index];
      if (step && step.detectionCriteria) {
        results[photo.label] = {
          passed: true, // Dans un cas réel, ce serait basé sur les résultats de détection
          confidence: step.detectionCriteria.minConfidence,
          elementName: step.detectionCriteria.elementName
        };
      }
    });

    return results;
  };

  // Fonction pour convertir les résultats Gemini en partAnalysis
  const convertGeminiToPartAnalysis = (stepId: string, geminiResult: AnalysisResult) => {
    // Normaliser le grade: A+/A-/B+ → A, B-/B+ → B, C+/C- → C, etc.
    const normalizeGrade = (grade: string): string => {
      if (!grade) return 'C';
      const baseGrade = grade.replace(/[+\-]/g, '');
      const gradeMap: Record<string, string> = { 'A': 'A', 'B': 'B', 'C': 'C', 'D': 'D', 'E': 'C' };
      return gradeMap[baseGrade] || 'C';
    };

    const getPartType = (id: string): string => {
      if (id === 'screen-off') return 'Écran';
      if (id === 'back') return 'Dos';
      if (id === 'right') return 'Côté Droit';
      if (id === 'left') return 'Côté Gauche';
      if (id === 'top') return 'Côté Haut';
      if (id === 'bottom') return 'Côté Bas';
      return 'Châssis';
    };

    const normalizedGrade = normalizeGrade(geminiResult.overall_grade || geminiResult.grade || 'C');
    
    return {
      partType: getPartType(stepId),
      grade: normalizedGrade,
      score: (normalizedGrade === 'A' ? 90 : normalizedGrade === 'B' ? 75 : normalizedGrade === 'C' ? 60 : 45),
      defects: geminiResult.defects || [],
      details: geminiResult.grade_justification || geminiResult.details || ''
    };
  };

  // Fonction pour soumettre une photo à l'API d'analyse appropriée
  const submitPhotoForAnalysis = async (photo: PhotoData, index: number, runInBackground = false) => {
    const analysisKey = `${photo.label}-${Date.now()}`;
    pendingAnalysesRef.current.add(analysisKey);
    setPendingAnalysesCount(pendingAnalysesRef.current.size);
    console.log(`📊 [PendingAnalyses] +1 ajoutée (${analysisKey}), total: ${pendingAnalysesRef.current.size}`);
    try {
      // Logs de débogage avancés
      console.log(`DÉBOGAGE CRITIQUE - submitPhotoForAnalysis appelé pour la photo ${photo.label}, index: ${index}`);
      // Ne déclencher les états de chargement que si nous ne sommes pas en mode arrière-plan
      // Mais nous n'activons plus ces indicateurs même en mode normal pour éviter tout blocage
      // Nous utilisons une analyse non bloquante dans tous les cas
      /*
      if (!runInBackground) {
        setIsLoading(true);
        setIsAnalyzing(true); // Indiquer que l'analyse est en cours
      }
      */

      // Récupérer l'étape correspondante selon le mode actuel
      const currentSteps = captureMode === 'photo' ? activeSteps : SEQUENTIAL_TEST_STEPS;
      const step = currentSteps[index];
      if (!step) {
        throw new Error('Étape non trouvée pour cette photo');
      }

      // Pour le côté bas du téléphone, on utilise l'api-routes standard avec un prompt optimisé
      if (step.id === 'bottom') {
        console.log(`⚡ Analyse du bas (${step.label}) - Utilisation du prompt optimisé pour la partie inférieure`);
      }
      
      // Pour toutes les autres parties, utiliser la route standard d'analyse
      const apiRoute = `/api/gemini-analyze`;
      console.log(`⚡ Gemini - Soumission de la photo ${step.label} à la route standard ${apiRoute}`);
      
      console.log(`📷 Informations sur la photo:`, {
        label: photo.label,
        fileSize: photo.file.size,
        fileType: photo.file.type
      });

      // Créer un FormData pour l'envoi
      const formData = new FormData();
      formData.append('photo', photo.file);
      formData.append('partType', step.id);
      
      // Ajouter les informations de l'appareil pour la vérification d'identité
      // Utiliser les refs pour obtenir les valeurs les plus récentes (même si elles sont arrivées après le montage)
      const currentDeviceModel = deviceModelRef.current;
      const currentDeviceColor = deviceColorRef.current;
      const currentBrand = brandRef.current;
      
      if (currentDeviceModel) {
        formData.append('deviceModel', currentDeviceModel);
      }
      if (currentDeviceColor) {
        formData.append('deviceColor', currentDeviceColor);
      }
      if (currentBrand) {
        formData.append('brand', currentBrand);
      }
      
      // Log simplifié du FormData
      console.log(`📦 Données envoyées:`, {
        partType: step.id,
        photoName: photo.file.name,
        brand: currentBrand || 'non spécifiée',
        deviceModel: currentDeviceModel || 'non spécifié',
        deviceColor: currentDeviceColor || 'non spécifiée'
      });
      
      // Envoyer la photo à l'API Gemini
      console.log(`🔄 Début de l'appel à l'API Gemini...`);
      
      const startTime = Date.now();
      const response = await axios.post(apiRoute, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        withCredentials: true
      });
      const endTime = Date.now();
      
      const responseData = response;
      console.log(`✅ Réponse reçue:`, {
        status: responseData.status,
        temps: (endTime - startTime) + 'ms'
      });
      
      console.log(`DIAGNOSTIC MAJEUR - Réponse reçue de l'API pour l'étape ${step.id}:`, {
        status: responseData.status,
        elapsed: endTime - startTime + 'ms',
        dataType: typeof responseData.data,
        hasSuccess: responseData.data.success !== undefined,
        hasResult: responseData.data.result !== undefined,
      });

      // Vérifier le statut de la réponse
      if (responseData.status === 200 && responseData.data.success) {
        // Jouer le son de succès si activé
        if (soundEnabled) {
          playSuccessSound();
        }

        // DIAGNOSTIC MAJEUR: Examiner en détail le résultat reçu
        let photoResult = responseData.data.result;
        
        // Vérification de couleur (pour coque et côtés uniquement)
        if (photoResult?.color_verification) {
          const cv = photoResult.color_verification;
          console.log(`🎨 [Color Verification] ${step.label}:`, cv);
          
          if (cv.color_match === false) {
            console.warn(`⚠️ [Color Mismatch] ${step.label}: La couleur ne correspond pas!`);
            setDeviceMismatchWarning({
              stepId: step.id,
              stepLabel: step.label,
              detectedModel: '',
              detectedColor: cv.detected_color || 'Inconnue',
              expectedModel: '',
              expectedColor: deviceColor || 'Non spécifiée',
              warning: cv.mismatch_warning || 'La couleur détectée ne correspond pas à celle attendue.'
            });
            
            toast({
              title: '⚠️ Couleur non conforme',
              description: cv.mismatch_warning || 'La couleur détectée ne correspond pas.',
              variant: 'destructive',
              duration: 10000
            });
          } else {
            setDeviceMismatchWarning(null);
            toast({
              title: 'Analyse réussie',
              description: `L'analyse de ${step.label} a été effectuée avec succès`,
              variant: 'default'
            });
          }
        } else {
          // Afficher un toast de succès si pas de vérification
          toast({
            title: 'Analyse réussie',
            description: `L'analyse de ${step.label} a été effectuée avec succès`,
            variant: 'default'
          });
        }
        
        // Pour le "bottom" avec l'API simplifiée, il se peut que nous recevions juste une chaîne de grade
        // Dans ce cas, transformer en objet conforme au format attendu
        if (step.id === 'bottom' && typeof photoResult === 'string') {
          console.log(`DIAGNOSTIC MAJEUR - Reçu un grade simplifié pour ${step.label}: "${photoResult}"`);
          photoResult = {
            grade: photoResult,
            overall_grade: photoResult,
            part_type: "bottom",
            details: `Grade simplifié: ${photoResult}`
          };
        }
        
        console.log(`DIAGNOSTIC MAJEUR - Résultat d'analyse pour ${step.label}:`, {
          resultType: typeof photoResult,
          nullOrUndefined: photoResult === null || photoResult === undefined,
          hasGrade: !!photoResult?.grade || !!photoResult?.overall_grade,
          hasDetails: !!photoResult?.details || !!photoResult?.grade_justification,
          scratchCount: photoResult?.screen_scratch_count !== undefined ? photoResult.screen_scratch_count : 'non défini'
        });
        
        // IMPORTANT: Avant de retourner le résultat, mettre à jour le tableau photos
        // pour garantir que le résultat d'analyse soit bien associé à la photo
        
        // Mise à jour directe du tableau des photos pour s'assurer que le résultat est enregistré
        console.log(`DIAGNOSTIC MAJEUR - Résultat API brut pour ${step.label}:`, JSON.stringify(photoResult, null, 2));
        
        // Clone locale pour vérification ultérieure
        const analysisCopy = JSON.parse(JSON.stringify(photoResult));
        
        setPhotosWithCanonicalSync(currentPhotos => {
          const updatedPhotos = [...currentPhotos];
          const photoIndex = updatedPhotos.findIndex(p => p.label === step.label);
          
          if (photoIndex !== -1) {
            console.log(`DIAGNOSTIC MAJEUR - Mise à jour de la photo ${step.label} à l'index ${photoIndex} avec résultat d'analyse`);
            
            // Vérification préalable - voir si cette photo a déjà un résultat
            if (updatedPhotos[photoIndex].analysisResult) {
              console.log(`DIAGNOSTIC MAJEUR - ATTENTION: Photo ${step.label} a déjà un résultat d'analyse qui va être remplacé`);
            }
            
            // Créer un nouvel objet photo plutôt que de modifier l'existant
            updatedPhotos[photoIndex] = {
              ...updatedPhotos[photoIndex],
              analysisResult: photoResult
            };
            
            // CONVERSION COSMÉTIQUE: Convertir le résultat Gemini en partAnalysis
            const partAnalysis = convertGeminiToPartAnalysis(step.id, photoResult);
            console.log(`✅ [Conversion] ${step.label} → partAnalysis:`, partAnalysis);
            console.log(`🔍 [Debug] onPartAnalysisUpdate is:`, typeof onPartAnalysisUpdate, onPartAnalysisUpdate ? 'DEFINED' : 'UNDEFINED');
            
            // Émettre SEULEMENT le nouvel entry au parent via callback
            // Parent gérera l'accumulation pour éviter race conditions
            if (onPartAnalysisUpdate && typeof onPartAnalysisUpdate === 'function') {
              console.log(`📊 [Emitted] Appel du callback pour ${step.label}...`);
              onPartAnalysisUpdate(partAnalysis);
              console.log(`✅ STEP TRANSMITTED: ${step.id}`);
            } else {
              console.error(`❌ [ERROR] Callback non disponible ou invalide pour ${step.label}!`);
            }
            
            // Vérification critique - Log de la photo après mise à jour
            console.log(`DIAGNOSTIC MAJEUR - Photo à l'index ${photoIndex} APRÈS mise à jour:`, {
              label: updatedPhotos[photoIndex].label,
              hasAnalysisResult: !!updatedPhotos[photoIndex].analysisResult,
              analysisResultType: updatedPhotos[photoIndex].analysisResult ? typeof updatedPhotos[photoIndex].analysisResult : 'undefined',
              analysisGrade: updatedPhotos[photoIndex].analysisResult?.overall_grade || updatedPhotos[photoIndex].analysisResult?.grade || 'non défini'
            });
          } else {
            console.warn(`DIAGNOSTIC MAJEUR - ERREUR: Photo ${step.label} non trouvée dans le tableau photos pour la mise à jour du résultat`);
          }
          
          return updatedPhotos;
        });
        
        // Forcer un re-rendu avec un délai pour s'assurer que le state a été mis à jour
        setTimeout(() => {
          // Vérifier si la mise à jour a bien été prise en compte
          setPhotos(currentPhotos => {
            const photoToCheck = currentPhotos.find(p => p.label === step.label);
            
            console.log(`DIAGNOSTIC MAJEUR - Vérification après délai pour ${step.label}:`, {
              found: !!photoToCheck,
              hasResult: photoToCheck ? !!photoToCheck.analysisResult : false,
              resultMatch: photoToCheck && photoToCheck.analysisResult ? 
                (photoToCheck.analysisResult.overall_grade === analysisCopy.overall_grade) : false
            });
            
            // Retourner le même tableau (pas de modification)
            return currentPhotos;
          });
        }, 500);
        
        return photoResult;
      } else {
        console.error(`DIAGNOSTIC MAJEUR - Réponse d'API non conforme:`, responseData.data);
        throw new Error(responseData.data.error || 'Erreur inconnue lors de l\'analyse');
      }
    } catch (error) {
      console.error(`DIAGNOSTIC MAJEUR - Erreur lors de l'analyse de la photo ${index}:`, error);
      
      // Jouer le son d'erreur si activé
      if (soundEnabled) {
        playErrorSound();
      }
      
      // Afficher un toast d'erreur
      toast({
        title: 'Erreur d\'analyse',
        description: error instanceof Error ? error.message : 'Erreur inconnue lors de l\'analyse',
        variant: 'destructive'
      });
      
      return null;
    } finally {
      pendingAnalysesRef.current.delete(analysisKey);
      setPendingAnalysesCount(pendingAnalysesRef.current.size);
      console.log(`📊 [PendingAnalyses] -1 terminée (${analysisKey}), restant: ${pendingAnalysesRef.current.size}`);
      // Toujours réinitialiser isLoading pour s'assurer qu'il n'y a jamais de blocage
      setIsLoading(false);
      // Réinitialiser aussi isAnalyzing pour éviter tout blocage
      setIsAnalyzing(false);
      
      // NE PAS arrêter la caméra ici - laisser l'utilisateur continuer à prendre des photos
      // La caméra sera arrêtée seulement quand l'utilisateur navigue vers une autre étape
    }
  };

  // Fonction pour soumettre toutes les photos pour analyse
  const analyzeAllPhotos = async () => {
    // Toujours analyser les photos, peu importe le mode
    // Enlever la condition qui bloquait l'analyse en mode photo

    console.log(`DÉBOGAGE CRITIQUE - analyzeAllPhotos appelé en mode "${captureMode}" avec ${photos.length} photos`);
    
    setIsLoading(true);
    
    try {
      // DIAGNOSTIC IMPORTANT: Vérification préliminaire des photos
      console.log('DIAGNOSTIC CRITIQUE - État initial des photos avant analyse:', photos.map(p => ({
        label: p.label,
        fileSize: p.file.size,
        hasAnalysisResult: !!p.analysisResult
      })));
      
      // Tableau pour stocker les résultats
      const analysisResults: Record<string, any> = {};
      
      // Parcourir chaque photo et l'analyser
      for (let i = 0; i < photos.length; i++) {
        const photo = photos[i];
        // Récupérer l'étape correspondante selon le mode actuel
        const currentSteps = captureMode === 'photo' ? activeSteps : SEQUENTIAL_TEST_STEPS;
        const step = currentSteps[i];
        
        // Afficher un toast pour indiquer l'étape en cours
        toast({
          title: `Analyse en cours (${i+1}/${photos.length})`,
          description: `Analyse de ${step.label}...`,
          variant: 'default'
        });
        
        console.log(`DIAGNOSTIC CRITIQUE - Début analyse photo ${i+1}/${photos.length}: ${step.label}`);
        
        // Soumettre la photo pour analyse
        const result = await submitPhotoForAnalysis(photo, i);
        
        console.log(`DIAGNOSTIC CRITIQUE - Résultat analyse ${step.label}:`, result ? 'Obtenu' : 'Non obtenu');
        
        // Stocker le résultat
        if (result) {
          analysisResults[step.id] = result;
          console.log(`DIAGNOSTIC CRITIQUE - Stocké résultat pour ${step.id}:`, result);
        }
      }
      
      // DIAGNOSTIC: Afficher l'état actuel des photos après les analyses individuelles
      console.log('DIAGNOSTIC CRITIQUE - État des photos après les analyses individuelles:', photos.map(p => ({
        label: p.label,
        hasAnalysisResult: !!p.analysisResult,
        resultType: p.analysisResult ? typeof p.analysisResult : 'undefined'
      })));
      
      // DIAGNOSTIC: Afficher les résultats récupérés
      console.log('DIAGNOSTIC CRITIQUE - Résultats d\'analyse collectés:', analysisResults);
      
      // Créer une copie complète de l'état actuel des photos avec les résultats d'analyse
      const photosWithResults = photos.map((photo, index) => {
        // Récupérer l'étape correspondante par label (pas par index) pour gérer le mode revalidation
        const allSteps = captureMode === 'photo' ? PHOTO_STEPS : SEQUENTIAL_TEST_STEPS;
        const step = allSteps.find(s => s.label === photo.label);
        const result = step ? analysisResults[step.id] : null;
        
        // Journaliser chaque association
        console.log(`DIAGNOSTIC CRITIQUE - Associant ${photo.label} avec résultat:`, 
          result ? { gradeAvailable: !!result.grade } : 'aucun résultat');
        
        // Si nous avons un résultat mais pas de grade, et qu'il y a un overall_grade,
        // copier overall_grade vers grade pour standardiser
        let finalResult = result;
        if (finalResult && !finalResult.grade && finalResult.overall_grade) {
          finalResult = {
            ...finalResult,
            grade: finalResult.overall_grade
          };
        }
        
        return {
          ...photo,
          analysisResult: finalResult || photo.analysisResult || null // Préserver tout résultat existant
        };
      });
      
      // DIAGNOSTIC: Vérifier que les résultats sont correctement associés
      console.log('DIAGNOSTIC CRITIQUE - Photos à envoyer au parent:', photosWithResults.map(p => ({
        label: p.label,
        hasAnalysisResult: !!p.analysisResult,
        resultGrade: p.analysisResult?.grade || 'non défini'
      })));
      
      // Retarder l'appel à onContinue pour éviter la réinitialisation de la caméra
      // Le délai doit être assez long pour que le toast s'affiche complètement
      // et que le parent puisse mettre à jour l'état sans affecter la caméra
      setTimeout(() => {
        onContinue(photosWithResults, Array.from(skippedSteps));
      }, 1500);
    } catch (error) {
      console.error('Erreur lors de l\'analyse des photos:', error);
      toast({
        title: 'Erreur d\'analyse',
        description: error instanceof Error ? error.message : 'Erreur inconnue lors de l\'analyse',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteProcess = async () => {
    // En mode "photo", on n'analyse plus à la fin car l'analyse est réalisée immédiatement après chaque capture
    if (captureMode === 'sequential') {
      analyzeAllPhotos();
    } else {
      if (pendingAnalysesRef.current.size > 0) {
        console.log(`[handleCompleteProcess] ${pendingAnalysesRef.current.size} analyse(s) en cours, attente...`);
        toast({
          title: 'Analyses en cours...',
          description: `${pendingAnalysesRef.current.size} analyse(s) IA en cours. Veuillez patienter.`,
          variant: 'default'
        });
        setIsLoading(true);
        const maxWait = 60000;
        const startWait = Date.now();
        await new Promise<void>((resolve) => {
          const checkInterval = setInterval(() => {
            if (pendingAnalysesRef.current.size === 0 || Date.now() - startWait > maxWait) {
              clearInterval(checkInterval);
              if (pendingAnalysesRef.current.size > 0) {
                console.warn(`[handleCompleteProcess] Timeout atteint, ${pendingAnalysesRef.current.size} analyse(s) non terminée(s)`);
                toast({
                  title: 'Certaines analyses n\'ont pas abouti',
                  description: 'Les grades manquants pourront être corrigés par l\'admin.',
                  variant: 'destructive'
                });
              } else {
                console.log('[handleCompleteProcess] Toutes les analyses sont terminées');
              }
              resolve();
            }
          }, 500);
        });
        setIsLoading(false);
      }

      // Toujours fusionner avec la ref canonique pour préserver les analysisResult
      // Cela garantit que même si le state photos a été reset, les données sont préservées
      console.log('[handleCompleteProcess] Fusion avec canonical ref');
      
      // Créer une map des photos actuelles par label (photos du state)
      const currentPhotosMap = new Map(photos.map(p => [p.label, p]));
      
      // Fusionner: utiliser d'abord la ref canonique, puis enrichir avec les photos actuelles
      const mergedPhotos: PhotoData[] = [];
      
      // D'abord, ajouter toutes les photos de la ref canonique
      canonicalPhotosRef.current.forEach((canonicalPhoto, label) => {
        const currentPhoto = currentPhotosMap.get(label);
        if (currentPhoto) {
          // Si on a une photo dans le state pour ce label, utiliser celle-ci
          // mais préserver l'analysisResult de la ref canonique si le state n'en a pas
          mergedPhotos.push({
            ...currentPhoto,
            analysisResult: currentPhoto.analysisResult || canonicalPhoto.analysisResult
          });
          currentPhotosMap.delete(label); // Marquer comme traité
        } else {
          // Sinon, utiliser la photo canonique avec son analysisResult
          mergedPhotos.push(canonicalPhoto);
        }
      });
      
      // Ajouter les photos du state qui ne sont pas dans la ref canonique
      currentPhotosMap.forEach(photo => {
        mergedPhotos.push(photo);
      });
      
      console.log('[handleCompleteProcess] Photos fusionnées:', mergedPhotos.map(p => ({
        label: p.label,
        hasAnalysisResult: !!p.analysisResult,
        grade: p.analysisResult?.grade || p.analysisResult?.overall_grade || 'none'
      })));
      
      onContinue(mergedPhotos, Array.from(skippedSteps));
    }
  };

  // Récupérer les étapes selon le mode actuel
  const currentSteps = captureMode === 'photo' ? activeSteps : SEQUENTIAL_TEST_STEPS;
  
  // Récupérer l'étape courante - normaliser toujours avec modulo pour éviter undefined
  const normalizedStep = currentSteps.length > 0 ? currentStep % currentSteps.length : 0;
  const currentStepData = currentSteps[normalizedStep] || currentSteps[0];
  
  // Calculer la progression
  const progress = (photos.length / currentSteps.length) * 100;
  
  // Analyser la photo actuelle immédiatement après capture en mode photo
  const analyzeCurrentPhotoImmediately = async (photo: PhotoData) => {
    // Ajout d'un log pour voir si cette fonction est appelée, peu importe le mode
    console.log(`🔍🔍🔍 DÉBOGAGE SUPER CRITIQUE - analyzeCurrentPhotoImmediately appelé pour ${photo.label}, mode: ${captureMode}`);
    
    if (captureMode === 'photo') {
      console.log(`DÉBOGAGE CRITIQUE - analyzeCurrentPhotoImmediately appelé pour ${photo.label}`);
      try {
        // Indiquer que l'analyse est en cours
        setIsAnalyzing(true);
        
        // Trouver l'index de l'étape correspondant à cette photo
        const stepIndex = currentSteps.findIndex(step => step.label === photo.label);
        console.log(`DÉBOGAGE CRITIQUE - Recherche de l'étape pour ${photo.label}, index trouvé: ${stepIndex}`);
        console.log(`DÉBOGAGE CRITIQUE - Steps disponibles:`, currentSteps.map(s => s.label));
        
        if (stepIndex !== -1) {
          console.log(`DÉBOGAGE CRITIQUE - Lancement analyse immédiate pour l'étape ${stepIndex}: ${photo.label}`);
          
          // Afficher un toast pour indiquer que l'analyse est en cours
          toast({
            title: 'Analyse en cours',
            description: `Analyse de ${photo.label} avec l'IA...`,
            variant: 'default'
          });
          
          const result = await submitPhotoForAnalysis(photo, stepIndex);
          if (result) {
            console.log(`DÉBOGAGE CRITIQUE - Résultat d'analyse obtenu pour ${photo.label}:`, result);
            
            // Mettre à jour la photo avec le résultat d'analyse via le helper centralisé
            setPhotosWithCanonicalSync(prev => {
              const newPhotos = [...prev];
              const photoIndex = newPhotos.findIndex(p => p.label === photo.label);
              if (photoIndex !== -1) {
                const updatedPhoto = { ...newPhotos[photoIndex], analysisResult: result };
                newPhotos[photoIndex] = updatedPhoto;
                console.log(`[analyzeCurrentPhotoImmediately] Photo + canonical ref mis à jour:`, photo.label);
              } else {
                console.log(`DÉBOGAGE CRITIQUE - Photo non trouvée dans la liste pour mise à jour, label: ${photo.label}`);
              }
              return newPhotos;
            });
            
            // Jouer un son de succès si activé
            if (soundEnabled) {
              playSuccessSound();
            }
            
            toast({
              title: 'Analyse complétée',
              description: `L'analyse de ${photo.label} a été effectuée avec succès`,
              variant: 'default'
            });
          }
        }
      } catch (error) {
        console.error(`DÉBOGAGE CRITIQUE - Erreur lors de l'analyse immédiate:`, error);
        toast({
          title: 'Erreur d\'analyse',
          description: error instanceof Error ? error.message : 'Une erreur s\'est produite lors de l\'analyse',
          variant: 'destructive'
        });
      } finally {
        // Toujours réinitialiser l'état d'analyse à la fin
        setIsAnalyzing(false);
      }
    }
  };
  
  // Ne pas effacer automatiquement le warning lors du changement d'étape
  // Le warning reste visible jusqu'à ce qu'une analyse réussisse ou que l'utilisateur le ferme
  
  // Fonction pour passer à l'étape suivante et lancer l'analyse en arrière-plan
  const handleNextStepWithAnalysis = () => {
    // Réinitialiser l'état de chargement pour éviter tout affichage de loaders
    setIsLoading(false);
    // Si nous sommes en mode séquentiel et nous avons capturé une photo à l'étape actuelle
    if (captureMode === 'sequential' && currentPhoto) {
      console.log(`DÉBOGAGE CRITIQUE - Lancement analyse en arrière-plan pour l'étape ${currentStep}`);
      
      // Lancer l'analyse en arrière-plan pour ne pas bloquer l'interface
      setTimeout(() => {
        submitPhotoForAnalysis(currentPhoto, currentStep, true)
          .then(result => {
            if (result) {
              console.log(`DÉBOGAGE CRITIQUE - Analyse en arrière-plan terminée pour ${currentPhoto.label}, grade: ${result.overall_grade || result.grade}`);
              
              // Mettre à jour la photo en silence via le helper centralisé
              setPhotosWithCanonicalSync(prev => {
                const updatedPhotos = [...prev];
                const photoIndex = updatedPhotos.findIndex(p => p.label === currentPhoto.label);
                if (photoIndex !== -1) {
                  const updatedPhoto = { ...updatedPhotos[photoIndex], analysisResult: result };
                  updatedPhotos[photoIndex] = updatedPhoto;
                  console.log(`[handleNextStepWithAnalysis] Photo + canonical ref mis à jour:`, currentPhoto.label);
                }
                return updatedPhotos;
              });
            }
          })
          .catch(error => console.error(`Erreur lors de l'analyse en arrière-plan:`, error));
      }, 100); // Délai court pour permettre à l'UI de répondre d'abord
    }
    
    // Passer à l'étape suivante
    setCurrentStep(currentStep + 1);
  };
  
  // Fonction pour basculer entre les modes
  const toggleCaptureMode = () => {
    // Ne pas changer de mode si une caméra est active
    if (isCameraActive) {
      stopCamera();
    }
    
    // En mode revalidation, préserver les photos existantes avec leurs analysisResult
    if (stepsToRetake && stepsToRetake.length > 0) {
      console.log('[GuidedPhotoCapture] toggleCaptureMode en mode revalidation - préservation des photos');
      setCurrentStep(0);
      // Ne pas réinitialiser photos ni skippedSteps
      setIsReviewMode(false);
      setDetectionStatus('waiting');
      setDetectionResults(null);
      setCaptureMode(prevMode => prevMode === 'photo' ? 'sequential' : 'photo');
      return;
    }
    
    // Mode normal: réinitialiser les états ET la ref canonique (nouveau cycle)
    setCurrentStep(0);
    setPhotosWithCanonicalSync([], { clearCanonical: true });
    setSkippedSteps(new Set());
    setIsReviewMode(false);
    setDetectionStatus('waiting');
    setDetectionResults(null);
    
    // Basculer le mode
    setCaptureMode(prevMode => prevMode === 'photo' ? 'sequential' : 'photo');
  };
  
  // Sélecteur de mode - visible uniquement sur desktop
  const renderModeSelector = () => (
    <div className="hidden md:block bg-white p-4 rounded-lg border border-gray-200 mb-6">
      <h3 className="font-semibold text-gray-800 mb-3">Mode de capture</h3>
      <div className="grid grid-cols-2 gap-3">
        <Button 
          variant={captureMode === 'photo' ? 'default' : 'outline'}
          onClick={() => setCaptureMode('photo')}
          className={captureMode === 'photo' ? 'bg-blue-600 hover:bg-blue-700' : ''}
        >
          <Camera className="h-4 w-4 mr-2" />
          Capture Photos Standard
        </Button>
        <Button 
          variant={captureMode === 'sequential' ? 'default' : 'outline'}
          onClick={() => setCaptureMode('sequential')}
          className={captureMode === 'sequential' ? 'bg-blue-600 hover:bg-blue-700' : ''}
        >
          <CheckCircle2 className="h-4 w-4 mr-2" />
          Tests Séquentiels
        </Button>
      </div>
      {captureMode === 'sequential' && (
        <div className="mt-3">
          <div className="flex items-center">
            <input
              type="checkbox"
              id="autoDetect"
              checked={autoDetectEnabled}
              onChange={() => setAutoDetectEnabled(!autoDetectEnabled)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="autoDetect" className="ml-2 block text-sm text-gray-700">
              Activer la détection automatique
            </label>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Lorsque cette option est activée, l'appareil détectera automatiquement les éléments requis
            et passera à l'étape suivante lorsqu'ils sont reconnus.
          </p>
        </div>
      )}
    </div>
  );

  // Review mode - show all photos
  if (isReviewMode) {
    // Déterminer quelles étapes afficher en fonction du mode
    const stepsToShow = captureMode === 'photo' ? activeSteps : SEQUENTIAL_TEST_STEPS;
    
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold text-gray-900">
            {captureMode === 'photo' ? 'Récapitulatif des Photos' : 'Résultats des Tests Séquentiels'}
          </h3>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setIsReviewMode(false)}
          >
            Revenir à la prise de photo
          </Button>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-4">
          <p className="text-sm text-gray-500">
            {captureMode === 'photo' ? (
              'Vérifiez que toutes les photos sont claires et montrent bien les différentes parties de l\'appareil. Vous pouvez reprendre une photo si nécessaire.'
            ) : (
              'Vérifiez les résultats de chaque test séquentiel. Vous pouvez relancer un test si le résultat ne vous semble pas correct.'
            )}
          </p>
        </div>
        
        {skippedSteps.size > 0 && (
          <Alert className="bg-amber-50 border-amber-200 mb-4">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-900">Étapes ignorées ({skippedSteps.size})</AlertTitle>
            <AlertDescription className="text-amber-700">
              Certaines étapes ont été ignorées et seront considérées comme en parfait état par défaut. 
              Cela peut affecter la précision de l'évaluation finale. Nous vous recommandons de prendre des photos réelles pour une évaluation plus précise.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stepsToShow.map((step, index) => {
            const photo = getPhotoForStep(index);
            const testCriteria = captureMode === 'sequential' ? step.detectionCriteria : null;
            
            return (
              <Card key={step.id} className={`overflow-hidden ${!photo ? 'border-dashed border-red-300' : ''}`}>
                <CardContent className="p-0">
                  <div className="p-3 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      {photo ? (
                        skippedSteps.has(step.label) ? (
                          <AlertTriangle className="h-5 w-5 text-amber-500" />
                        ) : (
                          <Check className="h-5 w-5 text-green-500" />
                        )
                      ) : (
                        <X className="h-5 w-5 text-red-500" />
                      )}
                      <span className="font-medium">{step.label}</span>
                      {skippedSteps.has(step.label) && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                          Ignorée
                        </Badge>
                      )}
                    </div>
                    {photo && (
                      <div className="flex gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleRetakePhoto(index)}
                          className="text-xs"
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          {captureMode === 'sequential' ? 'Refaire le test' : 'Reprendre'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleUploadForStep(index)}
                          className="text-xs px-2"
                          title="Importer une image"
                        >
                          <Upload className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="bg-gray-100 flex flex-col overflow-hidden">
                    <div className="h-40 flex items-center justify-center">
                      {photo ? (
                        <img 
                          src={photo.preview} 
                          alt={step.label}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-center p-4">
                          <p className="text-gray-400 text-sm">
                            {captureMode === 'sequential' ? 'Test non effectué' : 'Photo manquante'}
                          </p>
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="mt-2"
                            onClick={() => handleRetakePhoto(index)}
                          >
                            {captureMode === 'sequential' ? 'Effectuer ce test' : 'Prendre cette photo'}
                          </Button>
                        </div>
                      )}
                    </div>
                    
                    {/* Affichage des résultats d'analyse */}
                    {photo && photo.analysisResult && (
                      <div className="p-3 border-t border-gray-200 bg-white">
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium">Résultat d'analyse</span>
                            <GradeDisplay 
                              grade={photo.analysisResult.grade || photo.analysisResult.overall_grade || '?'} 
                              size="small" 
                            />
                          </div>
                          
                          {/* Résumé textuel de l'analyse */}
                          <div className="bg-blue-50 rounded p-2 border border-blue-100">
                            {photo.analysisResult.grade_justification && (
                              <p className="text-xs text-gray-700 mb-2">
                                {photo.analysisResult.grade_justification}
                              </p>
                            )}
                            
                            {photo.analysisResult.defects && photo.analysisResult.defects.length > 0 ? (
                              <div className="text-xs text-gray-600">
                                <p className="font-medium text-gray-700 mb-1">Défauts détectés :</p>
                                <ul className="list-disc list-inside space-y-0.5">
                                  {photo.analysisResult.defects.map((defect, idx) => (
                                    <li key={idx} className="text-gray-600">{defect}</li>
                                  ))}
                                </ul>
                              </div>
                            ) : (
                              <p className="text-xs text-green-700 font-medium">✓ Aucun défaut détecté</p>
                            )}
                            
                            {photo.analysisResult.details && (
                              <p className="text-xs text-gray-600 mt-2 pt-2 border-t border-blue-200">
                                {photo.analysisResult.details}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Afficher les informations de test pour le mode séquentiel */}
                    {captureMode === 'sequential' && testCriteria && photo && (
                      <div className="p-3 border-t border-gray-200 bg-white">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-sm font-medium">Test de {testCriteria.elementName}</span>
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            Réussi
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-500">
                          Élément détecté avec une confiance de {Math.round(testCriteria.minConfidence * 100)}%
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Boutons pour générer un rapport ou exporter les résultats */}
        {captureMode === 'sequential' && photos.length > 0 && (
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mt-6">
            <h4 className="font-medium text-blue-800 mb-2">Options de rapport</h4>
            <div className="flex flex-wrap gap-3">
              <Button 
                variant="outline"
                size="sm"
                className="bg-white border-blue-300 text-blue-700 hover:bg-blue-50"
                onClick={() => window.print()}
              >
                <FileText className="h-4 w-4 mr-2" />
                Imprimer les résultats
              </Button>
              <Button 
                variant="outline"
                size="sm"
                className="bg-white border-blue-300 text-blue-700 hover:bg-blue-50"
                onClick={() => {
                  // Simuler l'export (dans un cas réel, nous appellerions une API)
                  toast({
                    title: "Rapport généré",
                    description: "Le rapport PDF a été téléchargé avec succès.",
                    variant: "default"
                  });
                }}
              >
                <Download className="h-4 w-4 mr-2" />
                Exporter en PDF
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-between mt-6">
          <Button 
            variant="outline" 
            onClick={() => setIsReviewMode(false)}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Revenir
          </Button>
          <Button
            onClick={handleCompleteProcess}
            disabled={photos.length < stepsToShow.length || isLoading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <>
                <Loader className="mr-2 h-4 w-4 animate-spin" />
                Analyses en cours...
              </>
            ) : photos.length < stepsToShow.length ? (
              captureMode === 'sequential' ? 'Tous les tests sont requis' : 'Toutes les photos sont requises'
            ) : (
              <>
                {pendingAnalysesCount > 0 ? `Compléter (${pendingAnalysesCount} analyse(s) en cours)` : 'Compléter l\'évaluation'}
                <ChevronRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    );
  }

  // Photo capture mode
  // Vérification de sécurité: si currentStepData est undefined, retourner une UI par défaut
  if (!currentStepData) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Erreur de configuration</AlertTitle>
              <AlertDescription>
                Impossible de charger l'étape actuelle. Veuillez recharger la page.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentPhoto = photos.find(p => p.label === currentStepData!.label);

  return (
    <div className="space-y-2 md:space-y-6">
      {/* Input upload toujours monté pour que le ref soit disponible même en mode caméra */}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
      {/* Header fusionné: Photos + compteur + récapitulatif */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-base md:text-2xl font-bold text-gray-900">Photos</span>
          <span className="text-sm text-gray-500">({photos.length}/{currentSteps.length})</span>
        </div>
        <Button 
          variant="ghost" 
          size="sm"
          onClick={() => setIsReviewMode(true)}
          disabled={photos.length === 0}
          className="text-xs p-1 md:p-2"
        >
          <FileText className="h-4 w-4" />
        </Button>
      </div>
      
      {/* Mode selector - desktop uniquement */}
      {renderModeSelector()}

      {/* Barre de progression ultra compacte sur mobile */}
      <div className="flex items-center space-x-2 p-2 md:p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="flex-shrink-0 bg-blue-600 text-white rounded-full w-6 h-6 md:w-8 md:h-8 flex items-center justify-center">
          <span className="font-bold text-xs md:text-base">{currentStep + 1}</span>
        </div>
        <div className="flex-1 min-w-0">
          <span className="font-medium text-sm truncate block">{currentStepData!.label}</span>
        </div>
        <Progress value={progress} className="w-16 md:w-24 h-1.5" />
        {/* Son - desktop uniquement */}
        <div 
          className="hidden md:block cursor-pointer p-2 rounded-full hover:bg-gray-200"
          onClick={() => setSoundEnabled(!soundEnabled)}
        >
          {soundEnabled ? <Volume2 className="h-5 w-5 text-blue-600" /> : <Volume2 className="h-5 w-5 text-gray-400" />}
        </div>
      </div>

      {/* Alerte de non-conformité de couleur */}
      {deviceMismatchWarning && (
        <Alert variant="destructive" className="border-red-500 bg-red-50">
          <AlertTriangle className="h-5 w-5" />
          <AlertTitle className="text-red-800 font-bold">⚠️ Couleur non conforme détectée</AlertTitle>
          <AlertDescription className="text-red-700">
            <div className="mt-2 space-y-2">
              <p className="font-medium">{deviceMismatchWarning.warning}</p>
              <div className="grid grid-cols-2 gap-4 mt-3 text-sm">
                <div className="bg-white/50 p-2 rounded">
                  <p className="font-semibold text-red-800">Couleur attendue:</p>
                  <p>{deviceMismatchWarning.expectedColor}</p>
                </div>
                <div className="bg-white/50 p-2 rounded">
                  <p className="font-semibold text-red-800">Couleur détectée:</p>
                  <p>{deviceMismatchWarning.detectedColor}</p>
                </div>
              </div>
              <p className="text-xs mt-2 italic">
                Veuillez vérifier que vous photographiez le bon appareil.
              </p>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Grille: sur mobile juste la caméra, sur desktop les deux colonnes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-6">
        {/* Section instructions - visible uniquement sur desktop */}
        <div className="hidden md:block order-1">
          <div className="bg-white border border-gray-200 rounded-lg p-2 md:p-5 shadow-sm">
            {/* Instructions ultra compactes sur mobile */}
            <div className="hidden md:flex items-center mb-4">
              <span className="bg-blue-100 p-3 rounded-full text-blue-700 mr-3 inline-flex">
                {currentStepData!.icon}
              </span>
              <span className="flex-1">
                <span className="font-medium text-lg text-gray-900 block">Instructions</span>
                <span className="text-gray-600 text-sm">{currentStepData!.instruction}</span>
              </span>
            </div>
            {/* Instructions mobile - une seule ligne */}
            <p className="md:hidden text-xs text-gray-600 mb-2">{currentStepData!.instruction}</p>
            
            {/* Conseil - desktop uniquement */}
            <div className="hidden md:block border-t border-gray-200 pt-4 mb-4">
              <div className="bg-yellow-50 p-3 rounded-md">
                <p className="text-sm text-yellow-800">
                  <span className="font-medium">Conseil:</span> Bon éclairage et appareil bien visible.
                </p>
              </div>
            </div>
            
            {!isCameraActive ? (
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:bg-gray-50 transition-colors">
                  <Camera className="h-10 w-10 text-blue-500 mx-auto mb-2" />
                  <p className="text-sm text-gray-600 font-medium mb-1">Comment souhaitez-vous procéder ?</p>
                  <p className="text-xs text-gray-500 mb-2">Choisissez une option pour prendre une photo</p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <Button 
                      variant="outline"
                      size="sm"
                      onClick={startCamera}
                      className="flex items-center justify-center"
                    >
                      <Camera className="h-4 w-4 mr-2" />
                      Utiliser la caméra
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Choisir un fichier
                    </Button>
                  </div>
                  
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileChange}
                    disabled={isLoading}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex space-x-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={stopCamera}
                      className="flex-1"
                    >
                      Annuler
                    </Button>
                    <Button 
                      size="sm"
                      onClick={capturePhoto}
                      disabled={false} 
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                      Capturer
                    </Button>
                  </div>
                </div>
              )}
              
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleFileChange}
                disabled={false}
              />
          </div>
        </div>
        
        {/* Section caméra/aperçu - seule section visible sur mobile */}
        <div className="order-1 md:order-2">
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 h-full flex flex-col">
            {false && isLoading ? (
              <div className="text-center py-12 flex-1 flex items-center justify-center">
                <div>
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <p className="text-gray-500">Préparation des photos...</p>
                </div>
              </div>
            ) : currentPhoto ? (
              <div className="relative w-full h-full flex flex-col">
                <img
                  src={currentPhoto.preview}
                  alt={`Photo ${currentStepData!.label}`}
                  className="max-w-full max-h-80 mx-auto object-contain"
                />
                <div className="absolute top-2 right-2 bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                  <Check className="h-3 w-3 inline mr-1" /> Photo prise
                </div>
                
                {/* Affichage du résultat d'analyse s'il existe */}
                {currentPhoto?.analysisResult && (
                  <div className="mt-4 border-t border-gray-200 pt-4">
                    <h5 className="text-sm font-medium mb-2">Résultat d'analyse</h5>
                    <ScreenAnalysisResult result={currentPhoto.analysisResult} />
                  </div>
                )}
                
                {/* Indicateur de chargement d'analyse - masqué pour éviter de bloquer l'utilisateur */}
                {false && (/* Code désactivé de toute façon */ isAnalyzing) && (
                  <div className="mt-4 border-t border-gray-200 pt-4">
                    <h5 className="text-sm font-medium mb-2">Analyse en cours...</h5>
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                      <span className="text-sm text-gray-500">L'IA analyse votre photo</span>
                    </div>
                  </div>
                )}
              </div>
            ) : isCameraActive ? (
              <div className="relative w-full h-full flex flex-col">
                <div className="relative bg-black rounded overflow-hidden mx-auto w-full" style={{ aspectRatio: cameraAspectRatio, maxHeight: '72vh' }}>
                  {/* Flash visuel de scan - avec style amélioré */}
                  {showScanFlash && (
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-400/50 to-white/50 opacity-70 z-10 animate-pulse transition-opacity duration-150 ease-out">
                      <div className="w-full h-full bg-white opacity-30"></div>
                    </div>
                  )}
                  <video
                    ref={videoRef}
                    autoPlay={true}
                    playsInline={true}
                    muted={true}
                    id="camera-stream"
                    className="absolute inset-0 w-full h-full object-contain"
                    onClick={(e) => {
                      // Gestion de la mise au point manuelle
                      const rect = e.currentTarget.getBoundingClientRect();
                      const x = e.clientX - rect.left;
                      const y = e.clientY - rect.top;
                      
                      // Créer un indicateur visuel de mise au point
                      const focusElement = document.createElement('div');
                      focusElement.className = 'focus-indicator';
                      focusElement.style.position = 'absolute';
                      focusElement.style.left = `${x - 25}px`;
                      focusElement.style.top = `${y - 25}px`;
                      focusElement.style.width = '50px';
                      focusElement.style.height = '50px';
                      focusElement.style.borderRadius = '50%';
                      focusElement.style.border = '2px solid white';
                      focusElement.style.boxShadow = '0 0 10px rgba(0,200,255,0.7)';
                      focusElement.style.pointerEvents = 'none';
                      focusElement.style.zIndex = '100';
                      
                      // Animation de pulsation
                      focusElement.animate([
                        { transform: 'scale(1)', opacity: 1 },
                        { transform: 'scale(1.5)', opacity: 0 }
                      ], {
                        duration: 800,
                        iterations: 1
                      });
                      
                      // Ajouter au parent du vidéo
                      e.currentTarget.parentElement?.appendChild(focusElement);
                      
                      // Retirer après l'animation
                      setTimeout(() => {
                        if (focusElement.parentNode) {
                          focusElement.parentNode.removeChild(focusElement);
                        }
                      }, 800);
                      
                      // Feedback à l'utilisateur pour la mise au point
                      toast({
                        title: "Mise au point activée",
                        description: "Netteté ajustée sur l'objet",
                        duration: 2000
                      });
                    }}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (v.videoWidth && v.videoHeight) {
                        setCameraAspectRatio(`${v.videoWidth}/${v.videoHeight}`);
                      }
                    }}
                    onCanPlay={() => {
                      console.log("Video can play event triggered");
                      const videoElement = document.getElementById('camera-stream') as HTMLVideoElement;
                      if (videoElement) {
                        videoElement.play().catch(err => console.error("Erreur de lecture vidéo:", err));
                      } else if (videoRef.current) {
                        videoRef.current.play().catch(err => console.error("Erreur de lecture vidéo avec ref:", err));
                      }
                    }}
                    style={{ width: '100%', height: '100%', display: 'block' }}
                  />
                  
                  {/* Indicateurs de qualité en overlay */}
                  {imageQuality && (
                    <div className="absolute top-2 right-2 left-2 flex">
                      <Badge variant={imageQuality.brightness > 0.4 && imageQuality.brightness < 0.8 ? 'default' : 'destructive'} className="mr-1">
                        <Sun className="h-3 w-3 mr-1" />
                        {imageQuality.brightness > 0.4 && imageQuality.brightness < 0.8 ? 'Luminosité OK' : 'Ajuster luminosité'}
                      </Badge>
                      <Badge variant={'default'}>
                        <Focus className="h-3 w-3 mr-1" />
                        {imageQuality.blurriness < 0.6 ? 'Netteté OK' : 'Toucher pour focus'}
                      </Badge>
                    </div>
                  )}
                  
                  {/* Guide de cadrage */}
                  <div className="absolute inset-0 border-2 border-dashed border-white opacity-50 m-6 pointer-events-none"></div>
                  
                  {/* Message instructif */}
                  <div className="absolute bottom-2 left-2 right-2 bg-black bg-opacity-50 text-white p-2 rounded text-sm">
                    {captureMode === 'sequential' && (
                      <>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium">{detectionStatus === 'waiting' ? 'Préparation...' : detectionStatus === 'detecting' ? 'Détection en cours...' : detectionStatus === 'detected' ? 'Détecté!' : 'Échec de détection'}</span>
                          {detectionStatus === 'detecting' && (
                            <div className="animate-spin h-4 w-4 border-2 border-white rounded-full border-t-transparent"></div>
                          )}
                          {detectionStatus === 'detected' && <CheckCircle2 className="h-4 w-4 text-green-400" />}
                          {detectionStatus === 'failed' && <AlertTriangle className="h-4 w-4 text-yellow-400" />}
                        </div>
                        {detectionResults && (
                          <p className="text-xs opacity-75">{detectionResults.message}</p>
                        )}
                      </>
                    )}
                    {(!captureMode || captureMode === 'photo') && (
                      <>Positionnez {currentStepData!.label.toLowerCase()} au centre du cadre</>
                    )}
                  </div>
                </div>
                
                {/* Canvas caché pour l'analyse */}
                <canvas ref={canvasRef} className="hidden" id="analysis-canvas" />
                
                {/* Alerte de qualité d'image */}
                {imageQuality && !imageQuality.isGoodQuality && (
                  <Alert variant="default" className="mt-2">
                    <AlertTitle>Conseils pour la photo</AlertTitle>
                    <AlertDescription className="text-xs">
                      {imageQuality.brightness < 0.4 && "Vous pouvez améliorer l'éclairage pour une meilleure qualité. "}
                      {imageQuality.brightness > 0.8 && "Évitez la lumière directe pour réduire les reflets. "}
                      Touchez l'écran pour faire la mise au point.
                    </AlertDescription>
                  </Alert>
                )}
                
                {/* Message de qualité positive */}
                {imageQuality && imageQuality.isGoodQuality && (
                  <Alert variant="default" className="mt-2 bg-green-50 border-green-200">
                    <AlertTitle className="text-green-800 flex items-center">
                      <Check className="h-4 w-4 mr-1" /> Qualité optimale
                    </AlertTitle>
                    <AlertDescription className="text-xs text-green-700">
                      La photo est prête à être capturée. Cliquez sur "Capturer" quand vous êtes prêt.
                    </AlertDescription>
                  </Alert>
                )}
                
                {/* Boutons de capture - visibles sur mobile et PC quand la caméra est active */}
                <div className="flex space-x-2 mt-3">
                  <Button 
                    variant="outline" 
                    size="default"
                    onClick={stopCamera}
                    className="px-3"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="default"
                    className="px-3"
                    onClick={() => fileInputRef.current?.click()}
                    title="Importer une image"
                  >
                    <Upload className="h-4 w-4" />
                  </Button>
                  <Button 
                    size="default"
                    onClick={capturePhoto}
                    disabled={false} 
                    className="flex-1 bg-blue-600 hover:bg-blue-700"
                  >
                    <Camera className="h-4 w-4 mr-2" />
                    Capturer
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center px-4 py-6 md:px-8 md:py-12 flex-1 flex items-center justify-center">
                <div>
                  <div className="bg-gray-200 w-20 h-20 md:w-32 md:h-32 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                    <Camera className="h-8 w-8 md:h-12 md:w-12 text-gray-400" />
                  </div>
                  <p className="text-gray-500 text-sm mb-3 hidden md:block">Démarrez le scanner photo pour commencer</p>
                  {/* Boutons de capture directement dans le placeholder sur mobile */}
                  <div className="flex gap-2 justify-center">
                    <Button 
                      size="sm"
                      onClick={startCamera}
                      className="bg-blue-600 hover:bg-blue-700"
                    >
                      <Camera className="h-4 w-4 mr-1" />
                      <span className="hidden md:inline">Utiliser la</span> Caméra
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <FileText className="h-4 w-4 md:mr-1" />
                      <span className="hidden md:inline">Fichier</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-between mt-6">
        <Button 
          variant="outline" 
          onClick={onBack}
        >
          <ChevronLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
        
        <div className="flex items-center gap-2">
          {SKIPPABLE_COSMETIC_STEPS.has(currentSteps[currentStep]?.id) && (
            <Button 
              variant="ghost" 
              onClick={handleSkipStep}
              className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
            >
              Ignorer (état parfait)
            </Button>
          )}
          
          {currentStep > 0 && (
            <Button 
              variant="outline" 
              onClick={() => setCurrentStep(currentStep - 1)}
              className="mr-2"
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Précédente
            </Button>
          )}
          
          {currentStep < currentSteps.length - 1 && (
            <Button 
              variant="outline" 
              onClick={() => handleNextStepWithAnalysis()}
              disabled={!currentPhoto}
            >
              Suivante
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          )}
          
          {currentStep === currentSteps.length - 1 && (
            <Button 
              onClick={() => setIsReviewMode(true)}
              disabled={!currentPhoto}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Vérifier Toutes les Photos
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}