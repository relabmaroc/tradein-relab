import { useState, useRef, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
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
  CircleCheck,
  CircleX,
  Circle,
  CheckCircle,
  Loader2 as Loader,
  Sun,
  Focus,
  Check
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { analyzeImageQuality } from '@/lib/image-analyzer';

interface PhotoTest {
  test_id: string;
  test_name: string;
  description: string;
  ai_prompt: string;
  status?: 'pending' | 'processing' | 'completed' | 'failed' | 'analyzing';
  imageUrl?: string;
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

interface SequentialFeatureTestProps {
  onBack: () => void;
  onContinue: (checklist: Record<string, boolean>, skippedTests?: string[]) => void;
  deviceInfo?: any;
  onSkippedTestsChange?: (skippedTests: string[]) => void;
  testsToRetake?: string[]; // Si défini, ne montre que ces tests (mode revalidation)
}

// Liste de tests disponibles - flux séquentiel prédéfini
const SEQUENTIAL_TESTS: PhotoTest[] = [
  {
    test_id: "screen_white_analysis",
    test_name: "Analyse de l'écran blanc",
    description: "Prendre une photo de l'écran affichant un fond totalement blanc pour vérifier l'homogénéité, la teinte, et les défauts visibles.",
    ai_prompt: "Tu vois une photo d'un iPhone affichant un fond totalement blanc à l'écran. Ta tâche est d'évaluer : - L'uniformité de la luminosité - La présence de teinte jaune, bleue ou verdâtre - Des ombres ou halos visibles - Des pixels morts ou anormaux - Des traces de brûlures d'image (burn-in OLED). Résultat attendu : - État global : ✅ / ⚠️ / ❌ - Défauts détectés : [liste courte] - Recommandation (si nécessaire)",
    status: "pending"
  },
  {
    test_id: "camera_test_ultra_wide",
    test_name: "Test caméra ultra grand-angle (0.5X)",
    description: "Prendre une photo avec le niveau de zoom 0.5X pour tester l'objectif ultra grand-angle.",
    ai_prompt: "Analyser la photo prise avec l'objectif ultra grand-angle (0.5X) pour vérifier la netteté, la mise au point, et détecter tout défaut potentiel.",
    status: "pending"
  },
  {
    test_id: "camera_test_wide",
    test_name: "Test caméra grand-angle (1X)",
    description: "Prendre une photo avec le niveau de zoom 1X pour tester l'objectif principal grand-angle.",
    ai_prompt: "Analyser la photo prise avec l'objectif grand-angle principal (1X) pour vérifier la netteté, la mise au point, et détecter tout défaut potentiel.",
    status: "pending"
  },
  {
    test_id: "camera_test_telephoto",
    test_name: "Test caméra téléobjectif (2X/3X)",
    description: "Prendre une photo avec le niveau de zoom 2X ou 3X pour tester l'objectif téléobjectif.",
    ai_prompt: "Analyser la photo prise avec le téléobjectif (2X/3X) pour vérifier la netteté, la mise au point, et détecter tout défaut potentiel.",
    status: "pending"
  }
];

export default function SequentialFeatureTest({ onBack, onContinue, deviceInfo, onSkippedTestsChange, testsToRetake }: SequentialFeatureTestProps) {
  const { toast } = useToast();
  const [tests, setTests] = useState<PhotoTest[]>(SEQUENTIAL_TESTS);
  const [skippedTests, setSkippedTests] = useState<Set<string>>(new Set());
  const [currentTestIndex, setCurrentTestIndex] = useState(0);
  const isInitialLoadRef = useRef(true); // Flag pour tracker la première charge
  
  // Filtrer les tests si testsToRetake est défini (mode revalidation)
  const activeTests = useMemo(() => {
    if (testsToRetake && testsToRetake.length > 0) {
      return tests.filter(test => testsToRetake.includes(test.test_id));
    }
    return tests;
  }, [testsToRetake, tests]);
  const [progress, setProgress] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('4/3');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [captureMode, setCaptureMode] = useState<'camera' | 'upload'>('camera');
  const analyzeIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [imageQuality, setImageQuality] = useState<{
    isGoodQuality: boolean;
    brightness: number;
    blurriness: number;
    brightnessFeedback: string;
    blurrinessFeedback: string;
  } | null>(null);
  
  const currentTest = activeTests[currentTestIndex];
  
  // Charger les configurations de tests sauvegardées SEULEMENT en mode revalidation
  // En mode normal (nouvelle évaluation), on commence avec un état frais
  useEffect(() => {
    const loadTestConfigs = async () => {
      // Si on n'est pas en mode revalidation, on commence frais
      if (!testsToRetake || testsToRetake.length === 0) {
        console.log('[Test Configs] Mode nouvelle évaluation - démarrage avec état frais');
        isInitialLoadRef.current = false;
        return;
      }
      
      // En mode revalidation, charger les configs sauvegardées
      try {
        console.log('[Test Configs] Mode revalidation - chargement des configs sauvegardées');
        const response = await fetch('/api/user/test-configs');
        if (response.ok) {
          const { testConfigs } = await response.json();
          if (testConfigs && testConfigs.tests) {
            setTests(testConfigs.tests);
            if (testConfigs.skippedTests) {
              setSkippedTests(new Set(testConfigs.skippedTests));
            }
            if (testConfigs.currentTestIndex !== undefined) {
              setCurrentTestIndex(testConfigs.currentTestIndex);
            }
            isInitialLoadRef.current = false;
          }
        }
      } catch (error) {
        console.log('[Test Configs] Could not load saved configs, using defaults');
        isInitialLoadRef.current = false;
      }
    };
    loadTestConfigs();
  }, [testsToRetake]);
  
  // Sauvegarder les configurations de tests
  const saveTestConfigs = async () => {
    try {
      await fetch('/api/user/test-configs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tests: tests,
          skippedTests: Array.from(skippedTests),
          currentTestIndex: currentTestIndex
        })
      });
    } catch (error) {
      console.error('[Test Configs] Error saving configs:', error);
    }
  };
  
  // Sauvegarder configs quand tests changent (mais pas au montage initial)
  useEffect(() => {
    if (!isInitialLoadRef.current) {
      saveTestConfigs();
    }
  }, [tests, skippedTests, currentTestIndex]);
  
  // Calculer la progression
  useEffect(() => {
    const completedCount = tests.filter(t => t.status === 'completed').length;
    const totalCount = tests.length;
    setProgress(Math.round((completedCount / totalCount) * 100));
  }, [tests]);
  
  // Nettoyer les ressources de la caméra lors du démontage
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Attacher le stream à l'élément video quand il devient disponible
  useEffect(() => {
    if (cameraStream && videoRef.current && isCapturing) {
      console.log('[Camera] Attaching stream to video element');
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(err => {
        console.error('[Camera] Error playing video:', err);
      });
      
      // Démarrer l'analyse de qualité en temps réel
      if (analyzeIntervalRef.current) {
        clearInterval(analyzeIntervalRef.current);
      }
      analyzeIntervalRef.current = setInterval(() => {
        analyzeCurrentFrame();
      }, 500);
    }
    
    return () => {
      if (analyzeIntervalRef.current) {
        clearInterval(analyzeIntervalRef.current);
        analyzeIntervalRef.current = null;
      }
    };
  }, [cameraStream, isCapturing]);
  
  // Analyser la qualité de l'image en temps réel
  const analyzeCurrentFrame = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    if (!video.videoWidth || !video.videoHeight) return;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const context = canvas.getContext('2d');
    if (!context) return;
    
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    
    const quality = analyzeImageQuality(imageData);
    setImageQuality(quality);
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
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true
      });
      console.log('[Camera] Camera access granted, stream obtained');
      
      // D'abord changer l'état pour que l'élément video soit rendu
      setIsCapturing(true);
      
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
  
  // Arrêter la caméra
  const stopCamera = () => {
    // Arrêter tous les flux vidéo
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    
    setIsCapturing(false);
    
    console.log('[CHROME-CAMERA-FIX] forceStopAllMediaTracks called, stopping streams');
  };

  // Auto-démarrer la caméra quand on arrive sur un nouveau test
  useEffect(() => {
    if (currentTest && currentTest.status !== 'completed' && !isCapturing) {
      startCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTestIndex]);
  
  // Capturer une image
  const captureImage = () => {
    if (!videoRef.current || !canvasRef.current || !isCapturing) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Adapter le canvas à la taille de la vidéo
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Dessiner l'image sur le canvas
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convertir en base64
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        
        const file = new File([blob], `test-${currentTest.test_id}.jpg`, { type: 'image/jpeg' });
        const imageUrl = URL.createObjectURL(blob);
        const testIndex = currentTestIndex;
        const testId = currentTest.test_id;
        
        // Mettre à jour l'état du test avec l'image et statut "analyzing"
        setTests(prev => 
          prev.map((test, index) => 
            index === testIndex 
              ? { ...test, status: 'analyzing', imageUrl } 
              : test
          )
        );
        
        // Arrêter la caméra
        stopCamera();
        
        // Toast de confirmation
        toast({
          title: "Photo capturée",
          description: "Analyse en arrière-plan...",
        });
        
        // Lancer l'analyse en arrière-plan (sans bloquer)
        setTimeout(() => {
          analyzeImageInBackground(file, testId, testIndex);
        }, 100);
        
        // Passer au test suivant immédiatement si pas le dernier
        if (currentTestIndex < activeTests.length - 1) {
          setCurrentTestIndex(prev => prev + 1);
        }
      }, 'image/jpeg', 0.95);
    }
  };
  
  // Gérer l'upload de fichier
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    if (isCapturing) stopCamera();

    // Vérifier le type de fichier
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Format invalide",
        description: "Veuillez sélectionner une image (JPEG ou PNG).",
        variant: "destructive"
      });
      return;
    }
    
    // Créer une URL pour l'aperçu
    const imageUrl = URL.createObjectURL(file);
    const testIndex = currentTestIndex;
    const testId = currentTest.test_id;
    
    // Mettre à jour l'état
    setTests(prev => 
      prev.map((test, index) => 
        index === testIndex
          ? { ...test, status: 'analyzing' as any, imageUrl } 
          : test
      )
    );
    
    // Toast de confirmation
    toast({
      title: "Photo uploadée",
      description: "Analyse en arrière-plan...",
    });
    
    // Lancer l'analyse en arrière-plan
    setTimeout(() => {
      analyzeImageInBackground(file, testId, testIndex);
    }, 100);
    
    // Passer au test suivant immédiatement si pas le dernier
    if (currentTestIndex < activeTests.length - 1) {
      setCurrentTestIndex(prev => prev + 1);
    }
  };
  
  // Ignorer le test actuel
  const handleSkipTest = () => {
    const defaultResult: TestResult = {
      status: 'functional',
      details: '⚠️ Test ignoré - Considéré comme fonctionnel par défaut. Ce test n\'a pas été réalisé et l\'appareil est présumé en bon état de fonctionnement pour cette fonctionnalité.',
      components: {}
    };
    
    // Marquer le test comme ignoré
    setSkippedTests(prev => {
      const newSet = new Set(prev).add(currentTest.test_id);
      // Notifier le parent des tests ignorés
      if (onSkippedTestsChange) {
        onSkippedTestsChange(Array.from(newSet));
      }
      return newSet;
    });
    
    // Mettre à jour l'état du test
    setTests(prev => 
      prev.map((test, index) => 
        index === currentTestIndex
          ? { 
              ...test, 
              status: 'completed', 
              result: defaultResult,
              imageUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2Y1ZjVmNSIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM5OTkiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGR5PSIuM2VtIj5UZXN0IGlnbm9yw6k8L3RleHQ+PC9zdmc+'
            } 
          : test
      )
    );
    
    toast({
      title: "Test ignoré",
      description: `${currentTest.test_name} sera considéré comme fonctionnel`,
      variant: "default"
    });
  };
  
  // Analyser l'image en arrière-plan (sans bloquer l'interface)
  const analyzeImageInBackground = async (file: File, testId: string, testIndex: number) => {
    console.log(`[Background Analysis] Démarrage analyse pour test ${testId} (index ${testIndex})`);
    
    try {
      // Convertir le fichier en FormData
      const formData = new FormData();
      formData.append('image', file);
      formData.append('testType', testId);
      
      if (deviceInfo?.serialNumber) {
        formData.append('serialNumber', deviceInfo.serialNumber);
      }
      
      // Envoyer à l'API (nouvelle route optimisée pour les tests fonctionnels)
      const response = await fetch('/api/analyze-feature-test', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`);
      }
      
      const result = await response.json();
      
      console.log(`[Background Analysis] Analyse terminée pour test ${testId}:`, result.status);
      
      // Mettre à jour l'état du test spécifique (par index)
      setTests(prev => 
        prev.map((test, index) => 
          index === testIndex
            ? { ...test, status: 'completed', result } 
            : test
        )
      );
      
      // Toast de succès
      toast({
        title: "Analyse terminée",
        description: `${activeTests[testIndex]?.test_name || 'Test'}: ${result.status === 'functional' ? 'Fonctionnel' : result.status === 'defect' ? 'Défectueux' : 'Problème mineur'}`,
      });
      
    } catch (error) {
      console.error(`[Background Analysis] Erreur pour test ${testId}:`, error);
      
      // Mettre à jour l'état en cas d'erreur
      setTests(prev => 
        prev.map((test, index) => 
          index === testIndex
            ? { ...test, status: 'failed' } 
            : test
        )
      );
      
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur est survenue. Vous pouvez reprendre ce test.",
        variant: "destructive"
      });
    }
  };
  
  // Passer au test suivant
  const goToNextTest = () => {
    if (currentTestIndex < activeTests.length - 1) {
      setCurrentTestIndex(currentTestIndex + 1);
      setIsCapturing(false);
      stopCamera();
    } else {
      // Tous les tests sont terminés, préparer les résultats
      const checklist = activeTests.reduce((acc, test) => {
        acc[test.test_id] = test.status === 'completed' && test.result?.status === 'functional';
        return acc;
      }, {} as Record<string, boolean>);
      
      onContinue(checklist, Array.from(skippedTests));
    }
  };
  
  // Afficher le badge de statut
  const TestStatusBadge = ({ status }: { status?: string }) => {
    if (status === 'completed') {
      return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Complété</Badge>;
    } else if (status === 'analyzing') {
      return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 animate-pulse">Analyse...</Badge>;
    } else if (status === 'processing') {
      return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">En cours</Badge>;
    } else if (status === 'failed') {
      return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Échec</Badge>;
    } else {
      return <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200">En attente</Badge>;
    }
  };
  
  // Afficher le badge de résultat
  const ResultStatusBadge = ({ status }: { status?: string }) => {
    if (status === 'functional') {
      return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Fonctionnel</Badge>;
    } else if (status === 'minor_issue') {
      return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Problème mineur</Badge>;
    } else if (status === 'defect') {
      return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Défectueux</Badge>;
    } else {
      return <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200">Non vérifié</Badge>;
    }
  };
  
  // Afficher l'icône de statut
  const ComponentStatusIcon = ({ status }: { status?: string }) => {
    if (status === 'functional') {
      return <CircleCheck className="h-5 w-5 text-green-500" />;
    } else if (status === 'minor_issue') {
      return <Circle className="h-5 w-5 text-yellow-500" />;
    } else if (status === 'defect') {
      return <CircleX className="h-5 w-5 text-red-500" />;
    } else {
      return <Circle className="h-5 w-5 text-gray-400" />;
    }
  };

  return (
    <div className="space-y-6">{/* Composant simplifié, barre de progression supprimée */}
      
      {/* Zone de test */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>{currentTest.test_name}</CardTitle>
              <CardDescription className="mt-1">
                {currentTest.status === 'completed' 
                  ? 'Test complété'
                  : currentTest.status === 'processing'
                  ? 'Analyse en cours...'
                  : 'Suivez les instructions pour effectuer ce test'}
              </CardDescription>
            </div>
            <TestStatusBadge status={currentTest.status} />
          </div>
        </CardHeader>
        
        {/* Contenu sans onglets - affichage basé sur l'état */}
        <CardContent className="p-0">
          <div className="border-t">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
              {/* COLONNE GAUCHE - Instructions et boutons */}
              <div className="md:border-r p-6 space-y-6">
                <div className="flex items-start space-x-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                    {currentTest.test_id === 'screen_white_analysis' ? (
                      <Smartphone className="h-5 w-5 text-primary" />
                    ) : currentTest.test_id === 'camera_test' ? (
                      <Camera className="h-5 w-5 text-primary" />
                    ) : (
                      <ClipboardList className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-medium text-lg">Instructions</h3>
                    <p className="text-sm mt-1 text-muted-foreground">{currentTest.description}</p>
                  </div>
                </div>
                
                {/* Instructions détaillées selon le test */}
                {currentTest.test_id === 'screen_white_analysis' && (
                  <div className="space-y-2">
                    <ol className="list-decimal text-sm pl-5 space-y-1 text-muted-foreground">
                      <li>Assurez-vous que l'écran affiche une image entièrement blanche</li>
                      <li>Évitez les reflets directs</li>
                      <li>Positionnez l'appareil perpendiculairement à la caméra</li>
                    </ol>
                  </div>
                )}
                
                {currentTest.test_id === 'camera_test' && (
                  <div className="space-y-2">
                    <ol className="list-decimal text-sm pl-5 space-y-1 text-muted-foreground">
                      <li>Utilisez la caméra arrière de l'appareil</li>
                      <li>Prenez une photo d'un objet bien éclairé</li>
                      <li>Assurez-vous que l'image est nette</li>
                    </ol>
                  </div>
                )}
                
                {currentTest.test_id === 'final_diagnostic_summary' && (
                  <div className="space-y-2">
                    <ol className="list-decimal text-sm pl-5 space-y-1 text-muted-foreground">
                      <li>Ouvrez l'application de diagnostic sur l'appareil</li>
                      <li>Allez à la page de résumé ou de rapport</li>
                      <li>Prenez une photo claire de l'écran</li>
                    </ol>
                  </div>
                )}
                
                <div className="rounded-md bg-amber-50 border border-amber-100 p-4">
                  <p className="text-sm text-amber-800">
                    <span className="font-medium">Conseil: </span>
                    Assurez-vous que l'éclairage est bon et que l'appareil est bien visible sur la photo.
                  </p>
                </div>
                
                {/* Boutons d'action */}
                {!isCapturing && currentTest.status !== 'completed' && (
                  <div className="space-y-3">
                    <Button 
                      className="w-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center"
                      onClick={() => {
                        setCaptureMode('camera');
                        startCamera();
                      }}
                    >
                      <Camera className="h-5 w-5 mr-2" />
                      Utiliser la caméra
                    </Button>
                    
                    <div className="relative">
                      <Button 
                        variant="outline"
                        className="w-full"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-5 w-5 mr-2" />
                        Importer une image
                      </Button>
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </div>
                  </div>
                )}
                
                {/* Boutons en mode capture */}
                {isCapturing && (
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      className="flex items-center justify-center px-3"
                      onClick={() => {
                        setIsCapturing(false);
                        stopCamera();
                      }}
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="outline"
                      className="flex items-center justify-center px-3"
                      onClick={() => fileInputRef.current?.click()}
                      title="Importer une image"
                    >
                      <Upload className="h-4 w-4" />
                    </Button>
                    
                    <Button
                      className="flex-1 bg-blue-600 hover:bg-blue-700 flex items-center justify-center"
                      onClick={captureImage}
                      disabled={currentTest.status === 'analyzing'}
                    >
                      <Camera className="h-4 w-4 mr-2" />
                      Capturer
                    </Button>
                  </div>
                )}

                {/* Bouton reprendre si test complété */}
                {currentTest.status === 'completed' && (
                  <div className="flex gap-2">
                    <Button 
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setCaptureMode('camera');
                        startCamera();
                      }}
                    >
                      <Camera className="h-4 w-4 mr-2" />
                      Reprendre la photo
                    </Button>
                    <Button
                      variant="outline"
                      className="px-3"
                      onClick={() => fileInputRef.current?.click()}
                      title="Importer une image"
                    >
                      <Upload className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
              
              {/* COLONNE DROITE - Caméra / Image / Résultats */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 min-h-[350px] flex flex-col">
                <canvas ref={canvasRef} className="hidden" />
                
                {/* Affichage de la caméra */}
                {isCapturing && (
                  <div className="relative bg-black rounded overflow-hidden w-full" style={{ aspectRatio: cameraAspectRatio }}>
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
                    
                    {/* Indicateurs de qualité en overlay */}
                    {imageQuality && (
                      <div className="absolute top-2 right-2 left-2 flex flex-wrap gap-1">
                        <Badge variant={imageQuality.brightness > 0.4 && imageQuality.brightness < 0.8 ? 'default' : 'destructive'} className="text-xs">
                          <Sun className="h-3 w-3 mr-1" />
                          {imageQuality.brightness > 0.4 && imageQuality.brightness < 0.8 ? 'Luminosité OK' : 'Ajuster luminosité'}
                        </Badge>
                        <Badge variant={imageQuality.blurriness < 0.6 ? 'default' : 'destructive'} className="text-xs">
                          <Focus className="h-3 w-3 mr-1" />
                          {imageQuality.blurriness < 0.6 ? 'Netteté OK' : 'Améliorer netteté'}
                        </Badge>
                      </div>
                    )}
                    
                    {/* Guide de cadrage */}
                    <div className="absolute inset-0 border-2 border-dashed border-white opacity-50 m-6 pointer-events-none"></div>
                    
                    {/* Message instructif */}
                    <div className="absolute bottom-2 left-2 right-2 bg-black bg-opacity-50 text-white p-2 rounded text-sm">
                      <span>Positionnez l'appareil au centre du cadre</span>
                    </div>
                  </div>
                )}
                
                {/* Affichage de l'image capturée */}
                {!isCapturing && currentTest.imageUrl && (
                  <div className="relative flex-1">
                    <img 
                      src={currentTest.imageUrl} 
                      alt="Photo du test" 
                      className="max-w-full max-h-80 mx-auto object-contain"
                    />
                    {currentTest.status === 'analyzing' && (
                      <div className="absolute top-2 right-2 bg-blue-600 text-white px-3 py-2 rounded-lg shadow-lg flex items-center">
                        <Loader className="h-4 w-4 mr-2 animate-spin" />
                        <span className="text-sm">Analyse en cours...</span>
                      </div>
                    )}
                    {currentTest.status === 'completed' && (
                      <div className="absolute top-2 right-2 bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                        <Check className="h-3 w-3 inline mr-1" /> Photo analysée
                      </div>
                    )}
                  </div>
                )}
                
                {/* Placeholder si pas de caméra ni d'image */}
                {!isCapturing && !currentTest.imageUrl && (
                  <div className="flex items-center justify-center flex-1 bg-gray-100 rounded">
                    <div className="text-center px-8 py-12">
                      <div className="bg-gray-200 w-32 h-32 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Camera className="h-12 w-12 text-gray-400" />
                      </div>
                      <p className="text-gray-500">Démarrez la caméra pour commencer</p>
                    </div>
                  </div>
                )}
                
                {/* Alertes de qualité d'image */}
                {isCapturing && imageQuality && !imageQuality.isGoodQuality && (
                  <Alert variant="default" className="mt-2">
                    <AlertTitle>Conseils pour la photo</AlertTitle>
                    <AlertDescription className="text-xs">
                      {imageQuality.brightness < 0.4 && "Vous pouvez améliorer l'éclairage pour une meilleure qualité. "}
                      {imageQuality.brightness > 0.8 && "Évitez la lumière directe pour réduire les reflets. "}
                      {imageQuality.blurriness >= 0.6 && "Tenez l'appareil stable pour améliorer la netteté. "}
                    </AlertDescription>
                  </Alert>
                )}
                
                {isCapturing && imageQuality && imageQuality.isGoodQuality && (
                  <Alert variant="default" className="mt-2 bg-green-50 border-green-200">
                    <AlertTitle className="text-green-800 flex items-center">
                      <Check className="h-4 w-4 mr-1" /> Qualité optimale
                    </AlertTitle>
                    <AlertDescription className="text-xs text-green-700">
                      La photo est prête à être capturée. Cliquez sur "Capturer" quand vous êtes prêt.
                    </AlertDescription>
                  </Alert>
                )}

                {/* Si test complété: résultats (affiché sous l'image) */}
                {currentTest.status === 'completed' && currentTest.result && !isCapturing && (
                  <div className="mt-4 border-t border-gray-200 pt-4 space-y-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-medium text-lg">Résultats</h3>
                      {skippedTests.has(currentTest.test_id) && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                          Test ignoré
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center">
                      {currentTest.result.status === 'functional' && (
                        <div className="flex items-center text-green-600">
                          <CheckCircle2 className="h-5 w-5 mr-2" />
                          <span className="font-medium">Fonctionnel</span>
                        </div>
                      )}
                      
                      {currentTest.result.status === 'minor_issue' && (
                        <div className="flex items-center text-amber-600">
                          <AlertTriangle className="h-5 w-5 mr-2" />
                          <span className="font-medium">Problème mineur</span>
                        </div>
                      )}
                      
                      {currentTest.result.status === 'defect' && (
                        <div className="flex items-center text-red-600">
                          <XCircle className="h-5 w-5 mr-2" />
                          <span className="font-medium">Défectueux</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="rounded-md border p-4">
                      <p className="text-sm">{currentTest.result.details}</p>
                    </div>
                    
                    {/* Vérification pour Doute écran remplacé */}
                    {currentTest.test_id === "screen_white_analysis" && 
                     currentTest.result.details && 
                     (currentTest.result.details.toLowerCase().includes('doute écran remplacé') || 
                      (currentTest.result.details.toLowerCase().includes('doute') && 
                       currentTest.result.details.toLowerCase().includes('remplacé'))) && (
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
                    {currentTest.result.components && 
                     Object.keys(currentTest.result.components).length > 0 && 
                     currentTest.test_id !== "screen_white_analysis" && (
                      <div className="rounded-md border p-4">
                        <h4 className="font-medium text-sm mb-2">Détail des composants</h4>
                        <ul className="space-y-2">
                          {Object.entries(currentTest.result.components).map(([name, info]) => (
                            <li key={name} className="flex items-center">
                              <ComponentStatusIcon status={info.status} />
                              <span className="ml-2 text-sm">{name}</span>
                              {info.details && (
                                <span className="ml-2 text-xs text-muted-foreground">({info.details})</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    <div className="pt-4 mt-4 border-t flex justify-end">
                      {currentTestIndex < activeTests.length - 1 ? (
                        <Button 
                          className="bg-blue-600 hover:bg-blue-700 flex items-center justify-center"
                          onClick={() => {
                            setCurrentTestIndex(prev => prev + 1);
                            setIsCapturing(false);
                            stopCamera();
                          }}
                        >
                          Test suivant
                          <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                      ) : (
                        <Button 
                          className="bg-green-600 hover:bg-green-700 flex items-center justify-center"
                          onClick={() => {
                            // Générer la liste de contrôle finale
                            const checklist: Record<string, boolean> = {};
                            activeTests.forEach(test => {
                              checklist[test.test_id] = test.result?.status === 'functional';
                            });
                            onContinue(checklist, Array.from(skippedTests));
                          }}
                        >
                          Terminer les tests
                          <CheckCircle2 className="ml-2 h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {/* En cas d'erreur de traitement */}
                {currentTest.status === 'failed' && !isCapturing && (
                  <div className="mt-4 flex items-center justify-center py-8">
                    <div className="text-center space-y-4">
                      <XCircle className="h-8 w-8 mx-auto text-red-600" />
                      <p>Une erreur est survenue lors de l'analyse</p>
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setCaptureMode('camera');
                          startCamera();
                        }}
                      >
                        Réessayer
                      </Button>
                    </div>
                  </div>
                )}

                {/* En cas de traitement en cours (legacy) */}
                {currentTest.status === 'processing' && !isCapturing && (
                  <div className="mt-4 flex items-center justify-center py-8">
                    <div className="text-center">
                      <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
                      <p>Analyse en cours, veuillez patienter...</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Barre de progression en bas */}
            <div className="border-t p-4">
              <div className="flex justify-between items-center text-sm text-gray-600">
                <div>Test {currentTestIndex + 1} sur {activeTests.length}</div>
                <div>{currentTest.test_name}</div>
              </div>
            </div>
          </div>
        </CardContent>
        
        {/* Footer avec boutons de navigation */}
        <CardFooter className="bg-gray-50 border-t p-4">
          <div className="w-full flex justify-between">
            <Button
              variant="outline"
              onClick={onBack}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour
            </Button>
            
            {currentTest.status === 'completed' && currentTestIndex === activeTests.length - 1 && (
              <Button 
                className="bg-green-600 hover:bg-green-700"
                onClick={() => {
                  // Générer la liste de contrôle finale
                  const checklist: Record<string, boolean> = {};
                  activeTests.forEach(test => {
                    checklist[test.test_id] = test.result?.status === 'functional';
                  });
                  onContinue(checklist, Array.from(skippedTests));
                }}
              >
                Terminer l'évaluation
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}