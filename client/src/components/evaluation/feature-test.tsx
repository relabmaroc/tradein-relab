import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  ArrowLeft, 
  ArrowRight, 
  Camera,
  Smartphone,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Image as ImageIcon,
  Upload,
  RefreshCw,
  ClipboardList,
  ChevronRight
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface PhotoTest {
  test_id: string;
  test_name: string;
  image_path: string;
  description: string;
  ai_prompt: string;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
  imageUrls?: string[]; // Tableau d'URLs d'images pour supporter plusieurs photos
  imageUrl?: string; // Compatibilité avec l'ancien système
  uploadedImages?: number; // Nombre d'images téléchargées
  result?: TestResult;
}

interface TestResult {
  status: 'functional' | 'minor_issue' | 'defect' | 'unknown';
  details: string;
  components?: Record<string, {
    status: 'functional' | 'minor_issue' | 'defect' | 'unknown';
    details?: string;
  }>;
}

interface FeatureTestProps {
  onBack: () => void;
  onContinue: (checklist: Record<string, boolean>) => void;
  deviceInfo?: any;
}

// Liste de tests disponibles
const PHOTO_TESTS: PhotoTest[] = [
  {
    test_id: "screen_white_analysis",
    test_name: "Analyse de l'écran blanc",
    image_path: "/uploads/screen_white.jpg",
    description: "Prendre une photo de l'écran affichant un fond totalement blanc pour vérifier l'homogénéité, la teinte, et les défauts visibles.",
    ai_prompt: "Analyze the photo of the white screen. Detect yellow/blue tint, uneven lighting, pixel defects, and any visible burn-in. Provide a clear status: ✅ Functional / ⚠️ Minor issue / ❌ Defect.",
    status: "pending"
  },
  {
    test_id: "camera_test",
    test_name: "Test des caméras arrière",
    image_path: "/uploads/camera_test.jpg",
    description: "Prendre une photo avec chaque niveau de zoom (0.5X, 1X et 2X/3X) pour tester tous les objectifs de la caméra arrière.",
    ai_prompt: "Analyser les photos prises avec les différents objectifs (ultra grand-angle 0.5X, grand-angle 1X, téléobjectif 2X/3X) pour vérifier la netteté, la mise au point, et détecter tout défaut potentiel.",
    status: "pending",
    uploadedImages: 0,
    imageUrls: []
  }
];

export default function FeatureTest({ onBack, onContinue, deviceInfo }: FeatureTestProps) {
  const { toast } = useToast();
  const [tests, setTests] = useState<PhotoTest[]>(PHOTO_TESTS);
  // Utiliser l'index actuel pour le test en cours (approche séquentielle)
  const [currentTestIndex, setCurrentTestIndex] = useState(0);
  // Pretéger contre le fait que setSelectedTest puisse être appelé sur un composant non monté
  const [selectedTest, setSelectedTest] = useState<PhotoTest | null>(PHOTO_TESTS[0]);

  // Initialiser selectedTest si ce n'est pas fait
  useEffect(() => {
    if (!selectedTest && tests.length > 0) {
      setSelectedTest(tests[currentTestIndex]);
    }
  }, [tests, currentTestIndex]);
  const [activeTab, setActiveTab] = useState('guide');
  const [progress, setProgress] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('4/3');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Référence au test actuel
  const currentTest = tests[currentTestIndex];

  // Calculer la progression
  useEffect(() => {
    const completedCount = tests.filter(t => t.status === 'completed').length;
    const totalCount = tests.length;
    setProgress(Math.round((completedCount / totalCount) * 100));
  }, [tests]);

  // Nettoyer les ressources de la caméra lors du démontage
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  // Attacher le stream à l'élément video quand il devient disponible
  useEffect(() => {
    if (cameraStream && videoRef.current && activeTab === 'camera') {
      console.log('[Camera] Attaching stream to video element');
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(err => {
        console.error('[Camera] Error playing video:', err);
      });
    }
  }, [cameraStream, activeTab]);

  // Sélectionner un test
  const handleSelectTest = (test: PhotoTest) => {
    setSelectedTest(test);
    const index = tests.findIndex(t => t.test_id === test.test_id);
    if (index !== -1) {
      setCurrentTestIndex(index);
    }
    setActiveTab('guide');
    
    // Arrêter le flux caméra si on change de test
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
  };

  // Démarrer la caméra
  const startCamera = async () => {
    console.log('[Camera] startCamera called');
    try {
      if (cameraStream) {
        // Arrêter le flux existant
        console.log('[Camera] Stopping existing stream');
        cameraStream.getTracks().forEach(track => track.stop());
      }
      
      console.log('[Camera] Requesting camera access...');
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      const videoConstraints = isMobile
        ? { facingMode: 'environment', width: { ideal: 1080 }, height: { ideal: 1920 } }
        : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: videoConstraints
      });
      console.log('[Camera] Camera access granted, stream obtained');
      
      // D'abord changer d'onglet pour que l'élément video soit rendu
      setIsCapturing(true);
      setActiveTab('camera');
      
      // Ensuite définir le stream (le useEffect l'attachera à l'élément video)
      setCameraStream(stream);
      
      toast({
        title: "Caméra activée",
        description: "Veuillez prendre une photo claire du test requis."
      });
    } catch (error) {
      console.error("[Camera] Erreur d'accès à la caméra:", error);
      
      let errorMsg = "Impossible d'accéder à votre caméra. Vérifiez les permissions.";
      if (error instanceof Error) {
        errorMsg += ` Détails: ${error.name} - ${error.message}`;
      }

      toast({
        title: "Erreur d'accès à la caméra",
        description: errorMsg,
        variant: "destructive"
      });
    }
  };

  // Prendre une photo
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current || !selectedTest) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Configurer le canvas pour correspondre à la taille de la vidéo
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Dessiner l'image de la vidéo sur le canvas
    const context = canvas.getContext('2d');
    if (!context) return;
    
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Convertir le canvas en blob
    canvas.toBlob(async (blob) => {
      if (!blob || !selectedTest) return;
      
      // Pour le test de caméra, on veut prendre plusieurs photos (une par niveau de zoom)
      const isCameraTest = selectedTest.test_id === 'camera_test';
      const currentImageCount = selectedTest.uploadedImages || 0;
      const requiredImagesForCameraTest = 3; // 0.5X, 1X, 2X/3X
      
      // Créer un fichier à partir du blob
      const fileName = isCameraTest 
        ? `${selectedTest.test_id}_zoom${currentImageCount + 1}.jpg` 
        : `${selectedTest.test_id}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      
      // Créer une URL pour prévisualiser l'image
      const imageUrl = URL.createObjectURL(blob);
      
      // Mettre à jour l'état du test
      if (isCameraTest) {
        // Pour le test de caméra, on ajoute l'image au tableau d'images
        const newImageUrls = [...(selectedTest.imageUrls || []), imageUrl];
        const newUploadedImages = currentImageCount + 1;
        const isComplete = newUploadedImages >= requiredImagesForCameraTest;
        
        setTests(prev => 
          prev.map(t => 
            t.test_id === selectedTest.test_id 
              ? { 
                  ...t, 
                  status: isComplete ? 'processing' : 'pending',
                  imageUrls: newImageUrls,
                  uploadedImages: newUploadedImages,
                  imageUrl: newImageUrls[0] // Pour compatibilité
                } 
              : t
          )
        );
        
        setSelectedTest(prev => 
          prev ? { 
            ...prev, 
            status: isComplete ? 'processing' : 'pending',
            imageUrls: newImageUrls,
            uploadedImages: newUploadedImages,
            imageUrl: newImageUrls[0] // Pour compatibilité
          } : null
        );
        
        // Afficher un message pour indiquer le zoom suivant à capturer
        let nextZoomMessage = '';
        if (newUploadedImages === 1) {
          nextZoomMessage = 'Photo 0.5X capturée. Veuillez maintenant prendre une photo avec le zoom 1X (normal).';
        } else if (newUploadedImages === 2) {
          nextZoomMessage = 'Photo 1X capturée. Veuillez maintenant prendre une photo avec le zoom 2X/3X (téléobjectif).';
        } else {
          nextZoomMessage = 'Toutes les photos ont été capturées. Analyse en cours...';
        }
        
        toast({
          title: `Photo ${newUploadedImages}/${requiredImagesForCameraTest} capturée`,
          description: nextZoomMessage
        });
        
        // Si toutes les photos sont prises, analyser les images
        if (isComplete) {
          // Arrêter la caméra seulement quand toutes les photos sont prises
          if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            setCameraStream(null);
          }
          
          setIsCapturing(false);
          
          // Créer un FormData avec toutes les images
          const formData = new FormData();
          
          // Ajouter toutes les images capturées
          selectedTest.imageUrls?.forEach((url, index) => {
            fetch(url)
              .then(res => res.blob())
              .then(blob => {
                const file = new File([blob], `camera_test_zoom${index + 1}.jpg`, { type: 'image/jpeg' });
                formData.append('images', file);
              });
          });
          
          // Analyser les images après un court délai pour s'assurer que toutes les images sont ajoutées
          setTimeout(async () => {
            await analyzeMultipleImages(formData, selectedTest.test_id);
            setActiveTab('results');
          }, 1000);
        }
      } else {
        // Pour les autres tests, on garde le comportement actuel
        // Arrêter la caméra
        if (cameraStream) {
          cameraStream.getTracks().forEach(track => track.stop());
          setCameraStream(null);
        }
        
        setIsCapturing(false);
        
        setTests(prev => 
          prev.map(t => 
            t.test_id === selectedTest.test_id 
              ? { ...t, status: 'processing', imageUrl } 
              : t
          )
        );
        
        setSelectedTest(prev => 
          prev ? { ...prev, status: 'processing', imageUrl } : null
        );
        
        // Analyser l'image
        await analyzeImage(file, selectedTest.test_id);
        
        setActiveTab('results');
      }
    }, 'image/jpeg', 0.95);
  };

  // Télécharger une image
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Vérifier que c'est une image
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Format invalide",
        description: "Veuillez sélectionner une image (JPEG ou PNG).",
        variant: "destructive"
      });
      return;
    }
    
    // Créer une URL pour prévisualiser l'image
    const imageUrl = URL.createObjectURL(file);
    
    // Mettre à jour l'état du test actuel
    setTests(prev => 
      prev.map((t, index) => 
        index === currentTestIndex
          ? { ...t, status: 'processing', imageUrl } 
          : t
      )
    );
    
    // Analyser l'image
    analyzeImage(file, currentTest.test_id);
    setActiveTab('results');
  };

  // Analyser plusieurs images avec l'IA (pour le test de caméra avec différents zooms)
  const analyzeMultipleImages = async (formData: FormData, testId: string) => {
    try {
      setIsAnalyzing(true);
      
      // Ajouter l'ID du test au FormData
      formData.append('test_id', testId);
      
      // Envoyer à l'API (en production, ce serait un vrai appel API)
      // const response = await fetch('/api/analyze-multiple-images', {
      //   method: 'POST',
      //   body: formData
      // });
      
      // Simuler l'analyse - plus longue car analyse de plusieurs images
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      // Résultat simulé pour le test de caméra avec analyse des trois objectifs
      const simulatedResult: TestResult = {
        status: Math.random() > 0.9 ? 'minor_issue' : 'functional',
        details: "Analyse complète des 3 objectifs de la caméra arrière.",
        components: {
          "ultra-grand-angle-0.5x": {
            status: Math.random() > 0.9 ? 'minor_issue' : 'functional',
            details: Math.random() > 0.9 
              ? "Légère perte de netteté sur les bords de l'image, mais fonctionnel."
              : "Ultra grand-angle avec bonne netteté et clarté."
          },
          "grand-angle-1x": {
            status: 'functional',
            details: "Objectif principal avec excellente mise au point et rendu des couleurs."
          },
          "téléobjectif-2-3x": {
            status: Math.random() > 0.8 ? 'minor_issue' : 'functional',
            details: Math.random() > 0.8 
              ? "Légère traces de poussière détectées, nettoyage recommandé."
              : "Téléobjectif avec bonne qualité d'image, sans défauts visibles."
          }
        }
      };
      
      // Mise à jour de l'état des tests
      setTests(prev => 
        prev.map(t => 
          t.test_id === testId 
            ? { ...t, status: 'completed', result: simulatedResult } 
            : t
        )
      );
      
      // Mettre à jour le test sélectionné
      setSelectedTest(prev => 
        prev && prev.test_id === testId 
          ? { ...prev, status: 'completed', result: simulatedResult } 
          : prev
      );
      
      toast({
        title: "Analyse multi-caméras complétée",
        description: "L'évaluation des trois objectifs de la caméra a été effectuée avec succès."
      });
      
    } catch (error) {
      console.error("Erreur lors de l'analyse des images :", error);
      
      // Mise à jour de l'état des tests
      setTests(prev => 
        prev.map(t => 
          t.test_id === testId 
            ? { ...t, status: 'failed' } 
            : t
        )
      );
      
      // Mettre à jour le test sélectionné
      setSelectedTest(prev => 
        prev && prev.test_id === testId 
          ? { ...prev, status: 'failed' } 
          : prev
      );
      
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur est survenue lors de l'analyse des images.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Analyser l'image avec l'IA
  const analyzeImage = async (file: File, testId: string) => {
    try {
      setIsAnalyzing(true);
      
      // Créer un FormData pour l'upload
      const formData = new FormData();
      formData.append('image', file);
      formData.append('test_id', testId);
      
      // Simuler l'envoi à l'API (en production, ce serait un vrai appel API)
      // const response = await fetch('/api/analyze-feature-test', {
      //   method: 'POST',
      //   body: formData
      // });
      
      // Simuler l'analyse
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Résultat simulé selon le type de test
      let simulatedResult: TestResult;
      
      if (testId === 'screen_white_analysis') {
        // Générer un défaut aléatoire pour tester
        const hasUniformityIssue = Math.random() > 0.8;
        const hasColorTint = Math.random() > 0.8;
        const hasBurnIn = Math.random() > 0.9;
        
        // Construire la liste des défauts
        const defects = [];
        if (hasUniformityIssue) defects.push("Manque d'uniformité de la luminosité");
        if (hasColorTint) defects.push("Légère teinte jaunâtre");
        if (hasBurnIn) defects.push("Traces de brûlures d'image (burn-in OLED)");
        
        // Déterminer le statut global en fonction des défauts
        let status: 'functional' | 'minor_issue' | 'defect' | 'unknown' = 'functional';
        if (hasBurnIn) {
          status = 'defect';
        } else if (hasUniformityIssue || hasColorTint) {
          status = 'minor_issue';
        }
        
        // Message de détails en fonction des défauts détectés
        let details = "";
        if (defects.length === 0) {
          details = "Écran homogène sans défauts visibles. Aucun pixel mort ou tache détectée.";
        } else {
          details = `Défauts détectés: ${defects.join(", ")}.`;
        }
        
        simulatedResult = {
          status,
          details,
          components: {
            "uniformité": {
              status: hasUniformityIssue ? 'minor_issue' : 'functional',
              details: hasUniformityIssue ? "Non-uniformité de l'éclairage détectée" : "Bonne uniformité de l'éclairage"
            },
            "pixels": {
              status: 'functional',
              details: "Aucun pixel mort détecté"
            },
            "coloration": {
              status: hasColorTint ? 'minor_issue' : 'functional',
              details: hasColorTint ? "Légère teinte jaunâtre" : "Blanc neutre"
            },
            "brûlure d'écran": {
              status: hasBurnIn ? 'defect' : 'functional',
              details: hasBurnIn ? "Traces de burn-in OLED détectées" : "Aucune trace de burn-in"
            }
          }
        };
      } else if (testId === 'camera_test_ultra_wide') {
        // Générer des défauts aléatoires pour tester
        const hasEdgeDistortion = Math.random() > 0.8;
        const hasColorIssue = Math.random() > 0.9;
        
        // Construire la liste des défauts
        const defects = [];
        if (hasEdgeDistortion) defects.push("Distorsion sur les bords");
        if (hasColorIssue) defects.push("Légère teinte froide");
        
        // Déterminer le statut global en fonction des défauts
        let status: 'functional' | 'minor_issue' | 'defect' | 'unknown' = 'functional';
        if (defects.length > 0) {
          status = 'minor_issue';
        }
        
        // Message de détails en fonction des défauts détectés
        let details = "";
        if (defects.length === 0) {
          details = "Ultra grand-angle (0.5X): bonne netteté globale avec excellente couverture de champ. Aucun défaut visible.";
        } else {
          details = `Défauts détectés sur l'ultra grand-angle (0.5X): ${defects.join(", ")}.`;
        }
        
        simulatedResult = {
          status,
          details,
          components: {
            "netteté": {
              status: hasEdgeDistortion ? 'minor_issue' : 'functional',
              details: hasEdgeDistortion ? "Netteté réduite sur les bords" : "Bonne netteté"
            },
            "couleurs": {
              status: hasColorIssue ? 'minor_issue' : 'functional',
              details: hasColorIssue ? "Légère teinte froide" : "Bonne reproduction des couleurs"
            },
            "lentille": {
              status: 'functional',
              details: "Aucun problème visible sur la lentille"
            }
          }
        };
      } else if (testId === 'camera_test_wide') {
        // Générer des défauts aléatoires pour tester
        const hasFocusIssue = Math.random() > 0.9;
        const hasDustSpec = Math.random() > 0.9;
        
        // Construire la liste des défauts
        const defects = [];
        if (hasFocusIssue) defects.push("Mise au point légèrement imprécise");
        if (hasDustSpec) defects.push("Petite trace de poussière visible");
        
        // Déterminer le statut global en fonction des défauts
        let status: 'functional' | 'minor_issue' | 'defect' | 'unknown' = 'functional';
        if (defects.length > 0) {
          status = 'minor_issue';
        }
        
        // Message de détails en fonction des défauts détectés
        let details = "";
        if (defects.length === 0) {
          details = "Grand-angle principal (1X): excellente netteté et précision des couleurs. Aucun défaut visible.";
        } else {
          details = `Défauts détectés sur le grand-angle principal (1X): ${defects.join(", ")}.`;
        }
        
        simulatedResult = {
          status,
          details,
          components: {
            "netteté": {
              status: hasFocusIssue ? 'minor_issue' : 'functional',
              details: hasFocusIssue ? "Mise au point légèrement imprécise" : "Très bonne mise au point et détails fins"
            },
            "couleurs": {
              status: 'functional',
              details: "Reproduction fidèle des couleurs"
            },
            "lentille": {
              status: hasDustSpec ? 'minor_issue' : 'functional',
              details: hasDustSpec ? "Petite trace de poussière visible" : "Lentille propre sans défauts"
            }
          }
        };
      } else if (testId === 'camera_test_telephoto') {
        // Générer des défauts aléatoires pour tester
        const hasFocusDefect = Math.random() > 0.9;
        const hasDustDefect = Math.random() > 0.85;
        const hasStrongBlur = Math.random() > 0.95;
        
        // Construire la liste des défauts
        const defects = [];
        if (hasFocusDefect) defects.push("Problèmes de mise au point");
        if (hasDustDefect) defects.push("Traces de poussière visibles");
        if (hasStrongBlur) defects.push("Flou important sur toute l'image");
        
        // Déterminer le statut global en fonction des défauts
        let status: 'functional' | 'minor_issue' | 'defect' | 'unknown' = 'functional';
        if (hasStrongBlur) {
          status = 'defect';
        } else if (hasFocusDefect || hasDustDefect) {
          status = 'minor_issue';
        }
        
        // Message de détails en fonction des défauts détectés
        let details = "";
        if (defects.length === 0) {
          details = "Téléobjectif (2X/3X): bonne netteté et détails préservés même en zoom. Aucun défaut visible.";
        } else {
          details = `Défauts détectés sur le téléobjectif (2X/3X): ${defects.join(", ")}.`;
        }
        
        simulatedResult = {
          status,
          details,
          components: {
            "netteté": {
              status: (hasStrongBlur || hasFocusDefect) ? (hasStrongBlur ? 'defect' : 'minor_issue') : 'functional',
              details: hasStrongBlur ? "Flou important sur toute l'image" : 
                      (hasFocusDefect ? "Problèmes de mise au point" : "Mise au point précise")
            },
            "couleurs": {
              status: 'functional',
              details: "Bonne reproduction des couleurs"
            },
            "lentille": {
              status: hasDustDefect ? 'minor_issue' : 'functional',
              details: hasDustDefect ? "Traces de poussière visibles" : "Lentille propre"
            }
          }
        };
      } else {
        // final_diagnostic_summary
        simulatedResult = {
          status: 'functional',
          details: "Rapport de diagnostic complet analysé. La plupart des composants sont fonctionnels.",
          components: {
            "batterie": {
              status: Math.random() > 0.7 ? 'minor_issue' : 'functional',
              details: Math.random() > 0.7 ? "85% de capacité - État acceptable" : "98% de capacité - Excellent état"
            },
            "écran": {
              status: 'functional',
              details: "Écran en parfait état"
            },
            "caméra": {
              status: Math.random() > 0.9 ? 'minor_issue' : 'functional',
              details: "Caméra fonctionnelle"
            },
            "wifi": {
              status: 'functional',
              details: "Connectivité sans problème"
            },
            "bluetooth": {
              status: 'functional',
              details: "Fonctionnel"
            },
            "face_id": {
              status: Math.random() > 0.95 ? 'defect' : 'functional',
              details: Math.random() > 0.95 ? "Face ID défectueux" : "Face ID fonctionnel"
            },
            "haut-parleurs": {
              status: 'functional',
              details: "Audio fonctionnel"
            },
            "vibration": {
              status: 'functional',
              details: "Moteur haptique opérationnel"
            }
          }
        };
      }
      
      // Mettre à jour l'état du test
      setTests(prev => 
        prev.map(t => 
          t.test_id === testId 
            ? { ...t, status: 'completed', result: simulatedResult } 
            : t
        )
      );
      
      setSelectedTest(prev => 
        prev ? { ...prev, status: 'completed', result: simulatedResult } : null
      );
      
      // Retarder le re-render pour éviter la réinitialisation de la caméra
      setTimeout(() => {
        // Force un petit re-render sans changer le state critique
      }, 500);
      
    } catch (error) {
      console.error("Erreur lors de l'analyse:", error);
      
      // Mettre à jour l'état du test en cas d'erreur
      setTests(prev => 
        prev.map(t => 
          t.test_id === testId 
            ? { ...t, status: 'failed' } 
            : t
        )
      );
      
      setSelectedTest(prev => 
        prev ? { ...prev, status: 'failed' } : null
      );
      
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur est survenue lors de l'analyse de l'image.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Gérer la continuation
  const handleContinue = () => {
    // Convertir les résultats des tests en checklist pour continuer
    const checklist: Record<string, boolean> = {
      'screen-working': true,
      'camera-working': true,
      'battery-working': true,
      'powers-on': true
    };
    
    // Examiner les résultats des tests pour mettre à jour la checklist
    tests.forEach(test => {
      if (test.test_id === 'screen_white_analysis' && test.result) {
        checklist['screen-working'] = test.result.status !== 'defect';
      } else if (test.test_id === 'camera_test' && test.result) {
        checklist['camera-working'] = test.result.status !== 'defect';
      } else if (test.test_id === 'final_diagnostic_summary' && test.result?.components) {
        // Traiter les composants du rapport de diagnostic
        const components = test.result.components;
        
        if (components.batterie) {
          checklist['holds-charge'] = components.batterie.status !== 'defect';
        }
        
        if (components.écran) {
          checklist['screen-working'] = components.écran.status !== 'defect';
        }
        
        if (components.wifi) {
          checklist['wifi-working'] = components.wifi.status !== 'defect';
        }
        
        if (components.bluetooth) {
          checklist['bluetooth-working'] = components.bluetooth.status !== 'defect';
        }
        
        if (components["haut-parleurs"]) {
          checklist['audio-working'] = components["haut-parleurs"].status !== 'defect';
        }
      }
    });
    
    // Vérifier si au moins un test a été effectué
    const anyTestCompleted = tests.some(t => t.status === 'completed');
    
    if (!anyTestCompleted) {
      toast({
        title: "Tests incomplets",
        description: "Veuillez effectuer au moins un test avant de continuer.",
        variant: "destructive"
      });
      return;
    }
    
    onContinue(checklist);
  };

  // Composant pour afficher le statut d'un test
  const TestStatusBadge = ({ status }: { status?: PhotoTest['status'] }) => {
    if (!status || status === 'pending') {
      return <Badge variant="outline">En attente</Badge>;
    } else if (status === 'processing') {
      return <Badge variant="secondary">En cours</Badge>;
    } else if (status === 'completed') {
      return <Badge variant="default" className="bg-green-100 text-green-800">Terminé</Badge>;
    } else {
      return <Badge variant="destructive">Échec</Badge>;
    }
  };

  // Composant pour afficher le statut d'un résultat
  const ResultStatusBadge = ({ status }: { status: TestResult['status'] }) => {
    switch (status) {
      case 'functional':
        return <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" /> Fonctionnel
        </Badge>;
      case 'minor_issue':
        return <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-200 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> Problème mineur
        </Badge>;
      case 'defect':
        return <Badge variant="destructive" className="flex items-center gap-1">
          <XCircle className="h-3 w-3" /> Défectueux
        </Badge>;
      default:
        return <Badge variant="outline">Inconnu</Badge>;
    }
  };

  // Composant pour afficher le statut d'un composant
  const ComponentStatusIcon = ({ status }: { status: TestResult['status'] }) => {
    switch (status) {
      case 'functional':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'minor_issue':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'defect':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <span className="h-4 w-4 rounded-full bg-gray-200"></span>;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Vérification photographique</h2>
        <p className="text-muted-foreground mt-2">
          Prenez des photos spécifiques pour évaluer les fonctionnalités de l'appareil
        </p>
      </div>
      
      <div className="flex justify-between items-center">
        <div className="flex-1 max-w-md">
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <p className="text-sm font-medium">Progression des tests</p>
              <p className="text-sm font-medium">{progress}%</p>
            </div>
            <Progress value={progress} className="w-full" />
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Liste des tests */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Tests photographiques</CardTitle>
              <CardDescription>
                Sélectionnez un test à effectuer
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {tests.map((test) => (
                  <div 
                    key={test.test_id}
                    className={`flex items-center justify-between p-4 cursor-pointer hover:bg-muted transition-colors ${selectedTest?.test_id === test.test_id ? 'bg-muted/50' : ''}`}
                    onClick={() => handleSelectTest(test)}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="flex-shrink-0 p-2 rounded-full bg-primary/10">
                        {test.test_id === 'screen_white_analysis' ? (
                          <Smartphone className="h-5 w-5 text-primary" />
                        ) : test.test_id === 'camera_test' ? (
                          <Camera className="h-5 w-5 text-primary" />
                        ) : (
                          <ClipboardList className="h-5 w-5 text-primary" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{test.test_name}</p>
                        <p className="text-xs text-muted-foreground truncate max-w-[180px]">
                          {test.status === 'completed' 
                            ? "Test complété" 
                            : test.status === 'processing' 
                            ? "Analyse en cours..."
                            : "En attente"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <TestStatusBadge status={test.status} />
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* Détails du test sélectionné */}
        <div className="lg:col-span-2">
          {selectedTest ? (
            <Card className="overflow-hidden">
              <CardHeader className="border-b">
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>{selectedTest.test_name}</CardTitle>
                    <CardDescription>{selectedTest.description}</CardDescription>
                  </div>
                  <TestStatusBadge status={selectedTest.status} />
                </div>
              </CardHeader>
              
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <div className="px-6 pt-2">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="guide">Guide</TabsTrigger>
                    <TabsTrigger value="camera" disabled={isAnalyzing}>Capture</TabsTrigger>
                    <TabsTrigger value="results" disabled={selectedTest.status !== 'completed'}>Résultats</TabsTrigger>
                  </TabsList>
                </div>
                
                {/* Onglet Guide */}
                <TabsContent value="guide" className="p-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border-t">
                    {/* Colonne gauche: Instructions */}
                    <div className="md:border-r p-6 space-y-6">
                      <div className="flex items-start space-x-4">
                        <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                          {selectedTest.test_id === 'screen_white_analysis' ? (
                            <Smartphone className="h-5 w-5 text-primary" />
                          ) : selectedTest.test_id === 'camera_test' ? (
                            <Camera className="h-5 w-5 text-primary" />
                          ) : (
                            <ClipboardList className="h-5 w-5 text-primary" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-medium text-lg">Instructions</h3>
                          <p className="text-sm mt-1 text-muted-foreground">{selectedTest.description}</p>
                        </div>
                      </div>
                      
                      <div className="rounded-md bg-amber-50 border border-amber-100 p-4">
                        <p className="text-sm text-amber-800">
                          <span className="font-medium">Conseil: </span>
                          Assurez-vous que l'éclairage est bon et que l'appareil est bien visible sur la photo.
                        </p>
                      </div>
                      
                      <div className="border border-dashed rounded-md p-6 flex flex-col items-center justify-center">
                        <Camera className="h-12 w-12 text-muted-foreground mb-4" />
                        <p className="text-center text-sm font-medium mb-6">Comment souhaitez-vous procéder ?</p>
                        <p className="text-center text-xs text-muted-foreground mb-4">Choisissez une option pour prendre une photo</p>
                        
                        <div className="grid grid-cols-2 gap-2 w-full">
                          <Button
                            variant="default"
                            onClick={startCamera}
                            disabled={isAnalyzing}
                            className="flex items-center gap-2"
                            data-testid="button-start-camera"
                          >
                            <Camera className="h-4 w-4" />
                            Utiliser la caméra
                          </Button>
                          
                          <div className="relative">
                            <Button
                              variant="outline"
                              className="w-full flex items-center gap-2"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={isAnalyzing}
                            >
                              <Upload className="h-4 w-4" />
                              Choisir un fichier
                            </Button>
                            <input
                              type="file"
                              ref={fileInputRef}
                              className="hidden"
                              accept="image/*"
                              onChange={handleFileUpload}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Colonne droite: Aperçu/Résultats */}
                    <div className="hidden md:flex flex-col items-center justify-center bg-muted/20 min-h-[300px]">
                      <div className="rounded-full bg-muted w-20 h-20 mb-4 flex items-center justify-center">
                        <Camera className="h-10 w-10 text-muted-foreground/50" />
                      </div>
                      <p className="text-muted-foreground text-sm mb-1">Démarrez le scanner photo pour commencer</p>
                      <p className="text-xs text-muted-foreground">Les résultats d'analyse apparaîtront ici</p>
                    </div>
                  </div>
                </TabsContent>
                
                {/* Onglet Caméra */}
                <TabsContent value="camera" className="p-0">
                  <div className="relative bg-black w-full" style={{ aspectRatio: cameraAspectRatio }}>
                    <video 
                      ref={videoRef}
                      className="w-full h-full"
                      autoPlay 
                      playsInline
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        if (v.videoWidth && v.videoHeight) setCameraAspectRatio(`${v.videoWidth}/${v.videoHeight}`);
                      }}
                    />
                    
                    <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-center">
                      <Button 
                        onClick={capturePhoto}
                        disabled={!isCapturing}
                        className="rounded-full w-16 h-16 flex items-center justify-center"
                      >
                        {isCapturing ? (
                          <div className="w-12 h-12 rounded-full border-4 border-white"></div>
                        ) : (
                          <RefreshCw className="h-6 w-6 animate-spin" />
                        )}
                      </Button>
                    </div>
                  </div>
                </TabsContent>
                
                {/* Onglet Résultats */}
                <TabsContent value="results" className="p-0">
                  {selectedTest.status === 'completed' && selectedTest.result && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border-t">
                      {/* Colonne gauche: Image capturée */}
                      <div className="bg-black aspect-video md:aspect-auto md:h-full relative overflow-hidden">
                        {selectedTest.test_id === 'camera_test' && selectedTest.imageUrls && selectedTest.imageUrls.length > 0 ? (
                          <div className="grid grid-cols-1 gap-2 p-4 bg-black">
                            <h3 className="text-white text-center mb-2 font-medium">Photos des 3 objectifs</h3>
                            <div className="grid grid-cols-3 gap-2">
                              {selectedTest.imageUrls.map((url, index) => (
                                <div key={index} className="flex flex-col items-center">
                                  <div className="bg-gray-800 rounded-md overflow-hidden">
                                    <img 
                                      src={url} 
                                      alt={`Zoom ${index === 0 ? '0.5X' : index === 1 ? '1X' : '2X/3X'}`}
                                      className="w-full aspect-square object-cover"
                                    />
                                  </div>
                                  <span className="text-xs text-white mt-1">
                                    {index === 0 ? 'Ultra grand-angle (0.5X)' : 
                                     index === 1 ? 'Grand-angle (1X)' : 
                                     'Téléobjectif (2X/3X)'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : selectedTest.imageUrl ? (
                          <img 
                            src={selectedTest.imageUrl} 
                            alt={selectedTest.test_name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <ImageIcon className="h-16 w-16 text-muted-foreground/50" />
                          </div>
                        )}
                      </div>
                      
                      {/* Colonne droite: Résultats de l'analyse */}
                      <div className="p-6 space-y-6 border-l">
                        {/* En-tête avec statut */}
                        <div className="flex items-center justify-between">
                          <h3 className="font-medium text-lg">Résultats de l'analyse</h3>
                          <ResultStatusBadge status={selectedTest.result.status} />
                        </div>
                        
                        <Separator />
                        
                        {/* Description générale */}
                        <div>
                          <p className="text-sm">{selectedTest.result.details}</p>
                        </div>
                        
                        {/* Vérification pour Doute écran remplacé */}
                        {selectedTest.test_id === "screen_white_analysis" && 
                         selectedTest.result.details && 
                         selectedTest.result.details.toLowerCase().includes("doute écran remplacé") && (
                          <div className="mt-4">
                            <Alert variant="destructive">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertTitle>Écran potentiellement non original</AlertTitle>
                              <AlertDescription>
                                L'analyse suggère que l'écran pourrait avoir été remplacé par un écran non original.
                              </AlertDescription>
                            </Alert>
                          </div>
                        )}
                        
                        {/* Détails des composants - seulement pour les tests autres que l'écran blanc */}
                        {selectedTest.result.components && selectedTest.test_id !== "screen_white_analysis" && (
                          <div className="space-y-4 mt-4">
                            <h4 className="font-medium text-sm">Détails des composants</h4>
                            <div className="space-y-2">
                              {Object.entries(selectedTest.result.components).map(([key, value]) => (
                                <div key={key} className="flex items-center px-2 py-1.5 rounded-md hover:bg-muted/50">
                                  <div className="mr-3">
                                    <ComponentStatusIcon status={(value as any).status} />
                                  </div>
                                  <div className="flex-1">
                                    <div className="flex justify-between items-center">
                                      <p className="font-medium capitalize">{key}</p>
                                      <ResultStatusBadge status={(value as any).status} />
                                    </div>
                                    {value.details && (
                                      <p className="text-xs text-muted-foreground mt-0.5">
                                        {value.details}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Actions */}
                        <div className="flex justify-end space-x-2 pt-4">
                          <Button 
                            variant="outline"
                            onClick={startCamera}
                            className="flex items-center gap-2"
                          >
                            <RefreshCw className="h-4 w-4" />
                            Refaire le test
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {selectedTest.status !== 'completed' && (
                    <div className="flex flex-col items-center justify-center py-10">
                      <div className="rounded-full bg-muted w-16 h-16 flex items-center justify-center mb-4">
                        <ImageIcon className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-medium mb-2">Aucun résultat</h3>
                      <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                        Ce test n'a pas encore été effectué ou est en cours d'analyse.
                      </p>
                      <Button 
                        onClick={() => setActiveTab('guide')}
                        variant="outline"
                      >
                        Retour au guide
                      </Button>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
              
              {/* Canvas caché pour capture d'image */}
              <canvas ref={canvasRef} className="hidden" />
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="rounded-full bg-muted w-16 h-16 flex items-center justify-center mb-4">
                    <Camera className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-medium mb-2">Sélectionnez un test</h3>
                  <p className="text-sm text-muted-foreground text-center max-w-md">
                    Choisissez un des tests photographiques dans la liste pour commencer l'évaluation des fonctionnalités de l'appareil.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Rapport sommaire des tests */}
          <div className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Résumé des tests</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {tests.map(test => (
                    <div key={test.test_id} className="flex items-center justify-between py-1">
                      <div className="flex items-center space-x-2">
                        {test.test_id === 'screen_white_analysis' ? (
                          <Smartphone className="h-4 w-4 text-muted-foreground" />
                        ) : test.test_id === 'camera_test' ? (
                          <Camera className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ClipboardList className="h-4 w-4 text-muted-foreground" />
                        )}
                        <span className="text-sm">{test.test_name}</span>
                      </div>
                      
                      {test.status === 'completed' && test.result ? (
                        <ResultStatusBadge status={test.result.status} />
                      ) : (
                        <TestStatusBadge status={test.status} />
                      )}
                    </div>
                  ))}
                  
                  {tests.every(t => t.status === 'pending') && (
                    <div className="py-2 text-center">
                      <p className="text-sm text-muted-foreground">Aucun test n'a encore été effectué</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      
      <div className="flex justify-between pt-4">
        <Button 
          variant="outline" 
          onClick={onBack}
          className="flex items-center gap-2"
          disabled={isAnalyzing}
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
        
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              // Assume all tests are functional
              const checklist: Record<string, boolean> = {
                'battery-working': true,
                'touchscreen-working': true,
                'camera-rear-working': true,
                'camera-front-working': true,
                'speakers-working': true,
                'microphone-working': true,
                'wifi-working': true,
                'bluetooth-working': true,
                'screen-working': true,
                'button-volume-up': true,
                'button-volume-down': true,
                'button-power': true,
                'button-home': true,
                'gps-working': true,
                'proximity-sensor': true,
                'light-sensor': true,
                'accelerometer': true,
                'gyroscope': true
              };
              onContinue(checklist);
            }}
            className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
            disabled={isAnalyzing}
          >
            Ignorer (tout fonctionnel)
          </Button>
          
          <Button
            onClick={handleContinue}
            className="flex items-center gap-2"
            disabled={isAnalyzing}
          >
            Continuer
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
