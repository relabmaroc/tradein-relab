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
  CircleCheck,
  CircleX,
  Circle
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
  onContinue: (checklist: Record<string, boolean>) => void;
  deviceInfo?: any;
}

// Liste de tests disponibles - flux séquentiel prédéfini
const SEQUENTIAL_TESTS: PhotoTest[] = [
  {
    test_id: "screen_white_analysis",
    test_name: "Analyse de l'écran blanc",
    description: "Prendre une photo de l'écran affichant un fond totalement blanc pour vérifier l'homogénéité, la teinte, et les défauts visibles.",
    ai_prompt: "Analyze the photo of the white screen. Detect yellow/blue tint, uneven lighting, pixel defects, and any visible burn-in. Provide a clear status: ✅ Functional / ⚠️ Minor issue / ❌ Defect.",
    status: "pending"
  },
  {
    test_id: "camera_test",
    test_name: "Test de la caméra arrière",
    description: "Prendre une photo prise avec la caméra arrière, sur un objet net à distance moyenne.",
    ai_prompt: "Analyze the camera photo for focus quality, sharpness, color balance, and any signs of dust or blur. Classify the camera as functional or defective.",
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

export default function SequentialFeatureTest({ onBack, onContinue, deviceInfo }: SequentialFeatureTestProps) {
  const { toast } = useToast();
  const [tests, setTests] = useState<PhotoTest[]>(SEQUENTIAL_TESTS);
  const [currentTestIndex, setCurrentTestIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('guide');
  const [progress, setProgress] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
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
      stopCamera();
    };
  }, []);
  
  // Démarrer la caméra
  const startCamera = async () => {
    try {
      // Arrêter la caméra si elle est déjà active
      stopCamera();
      
      // Passer à l'onglet de la caméra
      setActiveTab('camera');
      
      // Définir les contraintes pour obtenir une bonne qualité d'image
      const constraints = {
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: 'environment'
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCapturing(true);
      }
    } catch (error) {
      console.error('Erreur d\'accès à la caméra:', error);
      toast({
        title: "Erreur d'accès à la caméra",
        description: "Veuillez vérifier les permissions de la caméra et réessayer.",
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
    console.log('[CHROME-CAMERA-FIX] All media tracks and streams have been stopped and reset');
    console.log('[CHROME-CAMERA-FIX] GC trigger attempted');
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
        
        // Passer à l'onglet de résultats
        setActiveTab('results');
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
    
    // Passer à l'onglet de résultats
    setActiveTab('results');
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
      
      // Envoyer à l'API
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
    if (currentTestIndex < tests.length - 1) {
      setCurrentTestIndex(currentTestIndex + 1);
      setActiveTab('guide');
      stopCamera();
    } else {
      // Tous les tests sont terminés, préparer les résultats
      const checklist = tests.reduce((acc, test) => {
        acc[test.test_id] = test.status === 'completed' && test.result?.status === 'functional';
        return acc;
      }, {} as Record<string, boolean>);
      
      onContinue(checklist);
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
    <div className="space-y-6">
      {/* Barre de progression */}
      <div className="bg-white rounded-lg border shadow-sm p-4 mb-6">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-medium">Progression des tests fonctionnels</h3>
          <span className="text-sm text-muted-foreground">Test {currentTestIndex + 1} sur {tests.length}</span>
        </div>
        <div className="mb-4">
          <Progress value={progress} className="h-2" />
        </div>
        <div className="flex items-center">
          {tests.map((test, index) => (
            <div key={test.test_id} className="flex-1 flex flex-col items-center">
              <div 
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center
                  ${index === currentTestIndex 
                    ? 'bg-primary text-primary-foreground' 
                    : index < currentTestIndex 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-muted text-muted-foreground'}
                `}
              >
                {test.status === 'completed' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  index + 1
                )}
              </div>
              <span className="text-xs mt-1 font-medium text-center">{test.test_name.split(' ')[0]}</span>
              {index < tests.length - 1 && (
                <div className="hidden sm:block w-full h-[2px] bg-muted mt-5" />
              )}
            </div>
          ))}
        </div>
      </div>
      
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
        
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="px-4 border-b">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="guide">Guide</TabsTrigger>
              <TabsTrigger value="camera" disabled={!isCapturing}>Caméra</TabsTrigger>
              <TabsTrigger value="results" disabled={currentTest.status !== 'completed'}>Résultats</TabsTrigger>
            </TabsList>
          </div>
          
          {/* Onglet Guide */}
          <TabsContent value="guide" className="p-0">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border-t">
              {/* Colonne gauche: Instructions */}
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
                      variant="outline"
                      onClick={startCamera}
                      disabled={isAnalyzing}
                      className="flex items-center gap-2"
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
            <div className="relative bg-black aspect-video">
              <video 
                ref={videoRef} 
                autoPlay
                playsInline
                muted
                className="w-full h-full object-contain"
              />
              <div className="absolute bottom-0 left-0 w-full p-4 flex justify-center">
                <Button
                  size="lg"
                  onClick={captureImage}
                  className="rounded-full h-14 w-14 flex items-center justify-center"
                  disabled={isAnalyzing}
                >
                  {isAnalyzing ? (
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <div className="h-10 w-10 rounded-full border-2 border-white" />
                  )}
                </Button>
              </div>
            </div>
          </TabsContent>
          
          {/* Onglet Résultats */}
          <TabsContent value="results" className="p-0">
            {currentTest.status === 'completed' && currentTest.result && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border-t">
                {/* Colonne gauche: Image capturée */}
                <div className="bg-black aspect-video md:aspect-auto md:h-full relative overflow-hidden">
                  {currentTest.imageUrl && (
                    <img 
                      src={currentTest.imageUrl} 
                      alt={currentTest.test_name}
                      className="w-full h-full object-contain"
                    />
                  )}
                  {!currentTest.imageUrl && (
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
                    <ResultStatusBadge status={currentTest.result.status} />
                  </div>
                  
                  <Separator />
                  
                  {/* Description générale */}
                  <div>
                    <p className="text-sm">{currentTest.result.details}</p>
                  </div>
                  
                  {/* Détails des composants */}
                  {currentTest.result.components && (
                    <div className="space-y-4 mt-4">
                      <h4 className="font-medium text-sm">Détails des composants</h4>
                      <div className="space-y-2">
                        {Object.entries(currentTest.result.components).map(([key, value]) => (
                          <div key={key} className="flex items-center px-2 py-1.5 rounded-md hover:bg-muted/50">
                            <div className="mr-3">
                              <ComponentStatusIcon status={value.status} />
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between items-center">
                                <p className="font-medium capitalize">{key}</p>
                                <ResultStatusBadge status={value.status} />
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
                  <div className="flex justify-between items-center space-x-2 pt-4">
                    <Button 
                      variant="outline"
                      onClick={startCamera}
                      className="flex items-center gap-2"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Refaire le test
                    </Button>
                    
                    {currentTestIndex < tests.length - 1 ? (
                      <Button 
                        onClick={goToNextTest}
                        className="flex items-center gap-2"
                      >
                        Test suivant
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button 
                        onClick={goToNextTest}
                        className="flex items-center gap-2"
                      >
                        Terminer
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
            
            {currentTest.status !== 'completed' && (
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
        
        {/* Navigation inférieure */}
        <CardFooter className="flex justify-between border-t p-4">
          <Button
            variant="outline"
            onClick={onBack}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Button>
          
          {currentTest.status === 'completed' && (
            currentTestIndex < tests.length - 1 ? (
              <Button 
                onClick={goToNextTest}
                className="flex items-center gap-2"
              >
                Test suivant
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button 
                onClick={goToNextTest}
                className="flex items-center gap-2"
              >
                Terminer
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            )
          )}
        </CardFooter>
      </Card>
      
      {/* Canvas caché pour capture d'image */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}