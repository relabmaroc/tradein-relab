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
  Loader2 as Loader
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface PhotoTest {
  test_id: string;
  test_name: string;
  description: string;
  ai_prompt: string;
  status?: 'pending' | 'processing' | 'completed' | 'failed';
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
  },
  {
    test_id: "final_diagnostic_summary",
    test_name: "Résumé global du diagnostic",
    description: "Prendre une photo du rapport affiché par l'application de diagnostic interne. Elle contient tous les résultats fonctionnels (écran, batterie, caméra, Face ID…).",
    ai_prompt: "Extract and interpret the complete diagnostic report shown in the image. Summarize all component statuses clearly, and flag any critical issues. Format the output as a component checklist (✅ / ❌ / ⚠️).",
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
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [captureMode, setCaptureMode] = useState<'camera' | 'upload'>('camera');
  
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
    if (cameraStream && isCapturing) {
      // Utiliser un timeout pour s'assurer que l'élément vidéo est monté
      const attachStream = () => {
        if (videoRef.current) {
          console.log('[Camera] Attaching stream to video element');
          videoRef.current.srcObject = cameraStream;
          videoRef.current.play().catch(err => {
            console.error('[Camera] Error playing video:', err);
          });
        } else {
          console.log('[Camera] Video element not ready, retrying...');
          setTimeout(attachStream, 100);
        }
      };
      
      // Petit délai pour laisser le DOM se mettre à jour
      setTimeout(attachStream, 50);
    }
  }, [cameraStream, isCapturing]);
  
  // Démarrer la caméra
  const startCamera = async () => {
    console.log('[Camera] startCamera called');
    try {
      // Arrêter la caméra si elle est déjà active
      stopCamera();
      
      console.log('[Camera] Requesting camera access...');
      // Utiliser des contraintes simples pour une meilleure compatibilité
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true 
      });
      console.log('[Camera] Camera access granted, stream obtained');
      
      // Le useEffect s'occupera d'attacher le stream à l'élément video
      // une fois que le composant sera re-rendu avec isCapturing=true
      setCameraStream(stream);
      
      toast({
        title: "Caméra activée",
        description: "Prenez une photo claire du test requis."
      });
    } catch (error) {
      console.error('[Camera] Erreur d\'accès à la caméra:', error);
      
      let errorMsg = "Veuillez vérifier les permissions de la caméra et réessayer.";
      if (error instanceof Error) {
        errorMsg = `${error.name}: ${error.message}`;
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
    
    // Logs pour débogage
    console.log('[CHROME-CAMERA-FIX] forceStopAllMediaTracks called, stopping streams');
  };
  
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
        
        // Mettre à jour l'état du test
        setTests(prev => 
          prev.map((test, index) => 
            index === currentTestIndex 
              ? { ...test, status: 'processing', imageUrl } 
              : test
          )
        );
        
        // Analyser l'image
        await analyzeImage(file, currentTest.test_id);
      }, 'image/jpeg', 0.95);
    }
  };
  
  // Gérer l'upload de fichier
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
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
    
    // Mettre à jour l'état
    setTests(prev => 
      prev.map((test, index) => 
        index === currentTestIndex
          ? { ...test, status: 'processing', imageUrl } 
          : test
      )
    );
    
    // Analyser l'image
    analyzeImage(file, currentTest.test_id);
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
  
  // Analyser l'image
  const analyzeImage = async (file: File, testId: string) => {
    setIsAnalyzing(true);
    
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
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`);
      }
      
      const result = await response.json();
      
      // Mettre à jour l'état
      setTests(prev => 
        prev.map((test, index) => 
          index === currentTestIndex
            ? { ...test, status: 'completed', result } 
            : test
        )
      );
      
    } catch (error) {
      console.error('Erreur d\'analyse:', error);
      
      // Mettre à jour l'état en cas d'erreur
      setTests(prev => 
        prev.map((test, index) => 
          index === currentTestIndex
            ? { ...test, status: 'failed' } 
            : test
        )
      );
      
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur est survenue lors de l'analyse de l'image. Veuillez réessayer.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
      stopCamera();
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
              {/* COLONNE GAUCHE - Instructions et détails */}
              <div className="md:border-r p-6 space-y-6 order-2 md:order-1">
                {/* Affichage des instructions si on n'est pas en mode capture */}
                {!isCapturing && currentTest.status !== 'completed' && (
                  <>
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
                      
                      <div className="w-full space-y-4">
                        <Button 
                          className="w-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center"
                          onClick={() => {
                            setCaptureMode('camera');
                            setIsCapturing(true);
                            startCamera();
                          }}
                        >
                          <Camera className="h-5 w-5 mr-2" />
                          Utiliser la caméra
                        </Button>
                        
                        <p className="text-center text-xs text-muted-foreground">ou</p>
                        
                        <input
                          type="file"
                          ref={fileInputRef}
                          accept="image/*"
                          className="hidden"
                          onChange={handleFileUpload}
                        />
                        <Button 
                          variant="outline"
                          className="w-full"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-5 w-5 mr-2" />
                          Importer une image
                        </Button>
                        
                      </div>
                    </div>
                  </>
                )}

                {/* Affichage de la caméra en mode capture */}
                {isCapturing && (
                  <div className="mb-4">
                    <h3 className="font-medium text-lg mb-2">Capture d'image</h3>
                    <p className="text-sm text-muted-foreground mb-4">Assurez-vous que l'appareil est bien visible et que l'éclairage est approprié.</p>
                    
                    <div className="relative rounded-md overflow-hidden bg-black border min-h-[300px]">
                      <video 
                        ref={videoRef} 
                        className="w-full h-full min-h-[300px] object-cover" 
                        autoPlay 
                        playsInline
                        muted
                      />
                      
                      <canvas ref={canvasRef} className="hidden" />
                      
                      {/* Overlay pendant l'analyse */}
                      {isAnalyzing && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-70">
                          <div className="text-center text-white px-4 py-2">
                            <Loader className="h-8 w-8 mx-auto mb-2 animate-spin" />
                            <p>Analyse en cours...</p>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <div className="flex mt-4 space-x-2">
                      <Button
                        variant="outline"
                        className="flex-1 flex items-center justify-center"
                        onClick={() => {
                          setIsCapturing(false);
                          stopCamera();
                        }}
                      >
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Annuler
                      </Button>
                      
                      <Button
                        className="flex-1 bg-blue-600 hover:bg-blue-700 flex items-center justify-center"
                        onClick={captureImage}
                        disabled={isAnalyzing}
                      >
                        <Camera className="h-4 w-4 mr-2" />
                        Capturer
                      </Button>
                    </div>
                  </div>
                )}

                {/* Affichage de l'image après capture si test complété */}
                {currentTest.status === 'completed' && (
                  <>
                    <h3 className="font-medium text-lg mb-2">Image analysée</h3>
                    
                    {currentTest.imageUrl && (
                      <div className="rounded-md overflow-hidden border mb-4">
                        <img 
                          src={currentTest.imageUrl} 
                          alt="Photo du test" 
                          className="w-full h-auto"
                        />
                      </div>
                    )}
                    
                    <Button 
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setCaptureMode('camera');
                        setIsCapturing(true);
                        startCamera();
                      }}
                    >
                      <Camera className="h-4 w-4 mr-2" />
                      Reprendre la photo
                    </Button>
                  </>
                )}
              </div>
              
              {/* COLONNE DROITE - Aperçu caméra ou résultats */}
              <div className="bg-gray-50 p-6 order-1 md:order-2">
                {/* Si pas encore terminé et pas en mode capture: aperçu de préparation */}
                {!isCapturing && currentTest.status !== 'completed' && (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center max-w-xs">
                      <div className="w-32 h-32 bg-white rounded-full mx-auto flex items-center justify-center shadow-sm border mb-4">
                        <Smartphone className="h-16 w-16 text-muted-foreground" />
                      </div>
                      <h3 className="font-medium">Test {currentTestIndex + 1} sur {activeTests.length}</h3>
                      <p className="text-sm text-muted-foreground mt-2">Préparez votre appareil et suivez les instructions pour effectuer ce test.</p>
                    </div>
                  </div>
                )}

                {/* Si en mode capture: instructions détaillées */}
                {isCapturing && (
                  <div className="space-y-4">
                    <h3 className="font-medium text-lg mb-2">Instructions pour ce test</h3>
                    
                    {currentTest.test_id === 'screen_white_analysis' && (
                      <div className="space-y-4">
                        <p className="text-sm">Pour capturer l'écran blanc:</p>
                        <ol className="list-decimal text-sm pl-5 space-y-2">
                          <li>Assurez-vous que l'écran affiche une image entièrement blanche</li>
                          <li>Évitez les reflets directs</li>
                          <li>Positionnez l'appareil perpendiculairement à la caméra</li>
                          <li>L'écran doit être visible en entier</li>
                        </ol>
                      </div>
                    )}
                    
                    {currentTest.test_id === 'camera_test' && (
                      <div className="space-y-4">
                        <p className="text-sm">Pour tester la caméra:</p>
                        <ol className="list-decimal text-sm pl-5 space-y-2">
                          <li>Utilisez la caméra arrière de l'appareil</li>
                          <li>Prenez une photo d'un objet bien éclairé</li>
                          <li>Assurez-vous que l'image est nette</li>
                          <li>Importez la photo prise</li>
                        </ol>
                      </div>
                    )}
                    
                    {currentTest.test_id === 'final_diagnostic_summary' && (
                      <div className="space-y-4">
                        <p className="text-sm">Pour le rapport de diagnostic:</p>
                        <ol className="list-decimal text-sm pl-5 space-y-2">
                          <li>Ouvrez l'application de diagnostic sur l'appareil</li>
                          <li>Allez à la page de résumé ou de rapport</li>
                          <li>Assurez-vous que tous les résultats sont visibles</li>
                          <li>Prenez une photo claire de l'écran</li>
                        </ol>
                      </div>
                    )}
                  </div>
                )}

                {/* Si test complété: résultats */}
                {currentTest.status === 'completed' && currentTest.result && (
                  <div className="space-y-4">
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
                {currentTest.status === 'failed' && (
                  <div className="text-center py-8 space-y-4">
                    <XCircle className="h-8 w-8 mx-auto text-red-600" />
                    <p>Une erreur est survenue lors de l'analyse</p>
                    <Button 
                      variant="outline"
                      onClick={() => {
                        setCaptureMode('camera');
                        setIsCapturing(true);
                        startCamera();
                      }}
                    >
                      Réessayer
                    </Button>
                  </div>
                )}

                {/* En cas de traitement en cours */}
                {currentTest.status === 'processing' && (
                  <div className="text-center py-8">
                    <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
                    <p>Analyse en cours, veuillez patienter...</p>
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