import { useState, useRef, useEffect, ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  CheckCircle,
  XCircle,
  RefreshCw,
  Smartphone,
  Sparkles,
  Award,
  Trophy,
  Star,
  Send,
  Loader2,
  Upload
} from "lucide-react";

// Types de tests fonctionnels disponibles avec instructions détaillées
const TEST_TYPES = [
  { 
    id: "Écran Couleur", 
    icon: <Star className="h-10 w-10" />, 
    title: "Test de couleur d'écran", 
    description: "Vérifiez si toutes les couleurs s'affichent correctement",
    instructions: [
      "Sur votre appareil, affichez un écran avec des couleurs RGB (rouge, vert, bleu)",
      "Assurez-vous que l'écran est bien éclairé et visible",
      "Cadrez l'écran entier dans la photo",
      "Prenez la photo quand toutes les couleurs sont visibles"
    ],
    expectedVisual: "Un écran montrant clairement différentes couleurs sans distorsion",
    tip: "Affichez une image test de couleurs ou ouvrez les paramètres d'affichage"
  },
  { 
    id: "Pixels Morts", 
    icon: <Smartphone className="h-10 w-10" />, 
    title: "Test de pixels morts", 
    description: "Vérifiez si l'écran présente des pixels morts ou bloqués",
    instructions: [
      "Sur votre appareil, affichez un fond blanc uni",
      "Regardez attentivement s'il y a des points noirs (pixels morts)",
      "Cadrez toute la surface de l'écran",
      "Prenez la photo avec un bon éclairage"
    ],
    expectedVisual: "Un écran blanc uniforme sans points noirs ou défauts visibles",
    tip: "Utilisez une application de test d'écran ou ouvrez une page web blanche"
  },
  { 
    id: "Tactile", 
    icon: <Send className="h-10 w-10" />, 
    title: "Test de l'écran tactile", 
    description: "Vérifiez si l'écran tactile répond correctement",
    instructions: [
      "Ouvrez une application de dessin ou de test tactile",
      "Faites plusieurs touchers ou gestes sur l'écran",
      "Assurez-vous que les points de contact s'affichent",
      "Prenez la photo pendant que vous touchez l'écran"
    ],
    expectedVisual: "Un écran montrant les points de contact tactile",
    tip: "Utilisez une application comme 'Test tactile' qui affiche les points de contact"
  },
  { 
    id: "Appareil Photo", 
    icon: <Camera className="h-10 w-10" />, 
    title: "Test d'appareil photo", 
    description: "Vérifiez si l'appareil photo fonctionne",
    instructions: [
      "Ouvrez l'application appareil photo sur le téléphone",
      "Assurez-vous qu'une image claire s'affiche à l'écran",
      "Cadrez de manière à montrer l'aperçu de la caméra",
      "Prenez la photo quand l'écran montre une image nette"
    ],
    expectedVisual: "L'écran du téléphone montrant un aperçu de caméra fonctionnel",
    tip: "Assurez-vous que l'image dans l'aperçu est nette et bien éclairée"
  },
  { 
    id: "Flash", 
    icon: <Award className="h-10 w-10" />, 
    title: "Test du flash", 
    description: "Vérifiez si le flash de l'appareil photo fonctionne",
    instructions: [
      "Ouvrez l'application appareil photo et activez le flash",
      "Pointez vers une surface qui reflétera le flash",
      "Déclenchez le flash ou prenez une photo avec flash",
      "Capturez le moment où le flash est allumé"
    ],
    expectedVisual: "Le flash de l'appareil allumé ou l'effet du flash sur une photo",
    tip: "Faites ce test dans un environnement peu éclairé pour mieux voir le flash"
  },
  { 
    id: "Haut-parleur", 
    icon: <Award className="h-10 w-10" />, 
    title: "Test du haut-parleur", 
    description: "Vérifiez si le haut-parleur fonctionne correctement",
    instructions: [
      "Ouvrez une application de test audio ou un lecteur de musique",
      "Mettez le volume à un niveau moyen-élevé",
      "Lancez un son ou une musique",
      "Prenez une photo de l'écran montrant l'application audio en fonctionnement"
    ],
    expectedVisual: "L'écran montrant que l'audio est en cours de lecture",
    tip: "Utilisez une application qui affiche visuellement les ondes sonores"
  },
  { 
    id: "Microphone", 
    icon: <Trophy className="h-10 w-10" />, 
    title: "Test du microphone", 
    description: "Vérifiez si le microphone capte correctement le son",
    instructions: [
      "Ouvrez une application d'enregistrement vocal ou test de micro",
      "Parlez clairement ou faites un bruit",
      "Observez si l'application montre une réaction au son",
      "Prenez une photo quand l'indicateur de niveau sonore est visible"
    ],
    expectedVisual: "L'écran montrant une réaction aux sons captés par le microphone",
    tip: "Les applications d'enregistrement vocal montrent souvent des ondes sonores"
  },
  { 
    id: "Connectivité", 
    icon: <Send className="h-10 w-10" />, 
    title: "Test de connectivité", 
    description: "Vérifiez si le Wi-Fi et le Bluetooth fonctionnent",
    instructions: [
      "Ouvrez les paramètres Wi-Fi et Bluetooth",
      "Activez les deux fonctionnalités",
      "Assurez-vous que l'appareil détecte des réseaux",
      "Prenez une photo montrant les réseaux détectés"
    ],
    expectedVisual: "L'écran des paramètres montrant le Wi-Fi et le Bluetooth actifs",
    tip: "Assurez-vous que l'icône Wi-Fi et Bluetooth sont bien visibles et actives"
  }
];

interface GamifiedTestCaptureProps {
  tradeInId: number;
  onComplete: (diagnosticData: any) => void;
}

export default function GamifiedTestCapture({ tradeInId, onComplete }: GamifiedTestCaptureProps) {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  
  const [currentTestIndex, setCurrentTestIndex] = useState<number>(0);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('4/3');
  const [completedTests, setCompletedTests] = useState<{[key: string]: {status: string, score: number, details?: string}>>({}); 
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [streak, setStreak] = useState<number>(0);
  const [points, setPoints] = useState<number>(0);
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [showNextTestPrompt, setShowNextTestPrompt] = useState<boolean>(false);
  const [completionPercentage, setCompletionPercentage] = useState<number>(0);
  const [showFinalResults, setShowFinalResults] = useState<boolean>(false);
  const [currentInstructionStep, setCurrentInstructionStep] = useState<number>(0);
  const [isAnalyzingTestType, setIsAnalyzingTestType] = useState<boolean>(false);
  const [detectedTestType, setDetectedTestType] = useState<string | null>(null);
  
  // Mise à jour du pourcentage de complétion
  useEffect(() => {
    const completed = Object.keys(completedTests).length;
    const total = TEST_TYPES.length;
    setCompletionPercentage(total > 0 ? Math.round((completed / total) * 100) : 0);
    
    // Vérifier si tous les tests sont terminés
    if (completed === total && total > 0) {
      setShowFinalResults(true);
    }
  }, [completedTests]);
  
  // Démarrer la caméra
  const startCamera = async () => {
    try {
      if (videoRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false
        });
        
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraActive(true);
        
        // Avancer à l'étape suivante des instructions
        if (currentInstructionStep < 1) {
          setCurrentInstructionStep(1);
        }
      }
    } catch (error) {
      console.error("Erreur d'accès à la caméra:", error);
      toast({
        title: "Erreur caméra",
        description: "Impossible d'accéder à la caméra. Vérifiez les permissions.",
        variant: "destructive",
      });
    }
  };
  
  // Arrêter la caméra
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsCameraActive(false);
    }
  };
  
  // Prendre une photo
  const takePhoto = () => {
    if (videoRef.current && photoCanvasRef.current) {
      const video = videoRef.current;
      const canvas = photoCanvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const photoURL = canvas.toDataURL('image/jpeg');
        setCapturedImage(photoURL);
        stopCamera();
        
        // Afficher l'animation de célébration pour chaque photo prise
        setShowCelebration(true);
        setTimeout(() => setShowCelebration(false), 1000);
        
        // Avancer à l'étape suivante des instructions
        if (currentInstructionStep < 2) {
          setCurrentInstructionStep(2);
        }
        
        // Si l'auto-détection est activée, analyser le type de test automatiquement
        if (detectedTestType === null) {
          detectTestType(photoURL);
        }
      }
    }
  };
  
  // Détecter automatiquement le type de test à partir de l'image
  const detectTestType = async (imageData: string) => {
    if (!imageData) return;
    
    setIsAnalyzingTestType(true);
    
    try {
      // Convertir data URL en blob
      const res = await fetch(imageData);
      const blob = await res.blob();
      
      // Créer le FormData pour l'envoi
      const formData = new FormData();
      formData.append('image', blob, `test-detection-${Date.now()}.jpg`);
      
      // Appel à l'API pour détecter le type de test
      const response = await apiRequest("POST", `/api/trade-ins/${tradeInId}/detect-test-type`, formData, true);
      const data = await response.json();
      
      if (data.detectedType) {
        // Afficher le type détecté
        toast({
          title: "Test détecté",
          description: `Type de test détecté: ${data.detectedType}`,
        });
        
        setDetectedTestType(data.detectedType);
        
        // Trouver l'index du test détecté
        const testTypeIndex = TEST_TYPES.findIndex(test => test.id === data.detectedType);
        if (testTypeIndex !== -1 && testTypeIndex !== currentTestIndex) {
          setCurrentTestIndex(testTypeIndex);
          toast({
            title: "Suggestion",
            description: `Nous avons automatiquement sélectionné le test "${TEST_TYPES[testTypeIndex].title}"`,
          });
        }
      }
    } catch (error) {
      console.error("Erreur de détection du type de test:", error);
    } finally {
      setIsAnalyzingTestType(false);
    }
  };
  
  // Analyser la photo capturée
  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setCapturedImage(dataUrl);
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const analyzePhoto = async () => {
    if (!capturedImage) return;
    
    const currentTest = TEST_TYPES[currentTestIndex];
    setIsProcessing(true);
    
    try {
      // Convertir data URL en blob
      const res = await fetch(capturedImage);
      const blob = await res.blob();
      
      // Créer le FormData pour l'envoi
      const formData = new FormData();
      formData.append('image', blob, `test-${currentTest.id}-${Date.now()}.jpg`);
      formData.append('testType', currentTest.id);
      
      // Appel à l'API
      const response = await apiRequest("POST", `/api/trade-ins/${tradeInId}/analyze-test`, formData, true);
      const data = await response.json();
      
      // Avancer à l'étape suivante des instructions (dernière étape)
      setCurrentInstructionStep(3);
      
      // Attribuer des points selon le résultat
      let testScore = 0;
      if (data.testResult.status === 'success') {
        testScore = 100 + (streak * 10); // Bonus pour les streaks
        setStreak(prev => prev + 1);
        setPoints(prev => prev + testScore);
      } else {
        setStreak(0);
        testScore = 10; // Points de participation
        setPoints(prev => prev + testScore);
      }
      
      // Mettre à jour les tests complétés
      setCompletedTests(prev => ({
        ...prev,
        [currentTest.id]: {
          status: data.testResult.status,
          score: testScore,
          details: data.testResult.details
        }
      }));
      
      toast({
        title: data.testResult.status === 'success' ? "Test réussi!" : "Test à améliorer",
        description: `${data.testResult.status === 'success' ? '+' + testScore : '+' + testScore} points! ${
          data.testResult.status === 'success' ? 'Parfait!' : 'Essayez à nouveau ou passez au test suivant.'
        }`,
        variant: data.testResult.status === 'success' ? "default" : "destructive",
      });
      
      // Montrer le prompt pour passer au test suivant
      setShowNextTestPrompt(true);
      
    } catch (error) {
      console.error("Erreur d'analyse de photo:", error);
      toast({
        title: "Erreur d'analyse",
        description: "Impossible d'analyser la photo. Veuillez réessayer.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };
  
  // Passer au test suivant
  const goToNextTest = () => {
    setCapturedImage(null);
    setShowNextTestPrompt(false);
    setDetectedTestType(null);
    setCurrentInstructionStep(0); // Réinitialiser les étapes d'instruction
    
    if (currentTestIndex < TEST_TYPES.length - 1) {
      setCurrentTestIndex(prev => prev + 1);
    } else {
      // Tous les tests sont terminés
      finishAllTests();
    }
  };
  
  // Retenter le même test
  const retryCurrentTest = () => {
    setCapturedImage(null);
    setShowNextTestPrompt(false);
    setCurrentInstructionStep(0); // Réinitialiser les étapes d'instruction
  };
  
  // Terminer tous les tests
  const finishAllTests = () => {
    // Créer un array de résultats pour l'API
    const testResults = Object.entries(completedTests).map(([name, data]) => ({
      name,
      status: data.status,
      details: data.details || "",
      timestamp: new Date().toISOString()
    }));
    
    // Appeler le callback onComplete avec les résultats
    onComplete({
      testResults,
      score: points,
      completedTests: completedTests
    });
  };
  
  // Obtenir le test actuel
  const currentTest = TEST_TYPES[currentTestIndex];
  
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">Tests de l'appareil</h2>
        <div className="flex space-x-4 items-center">
          <Badge variant="outline" className="text-yellow-600 bg-yellow-100 hover:bg-yellow-200">
            <Trophy className="mr-1 h-4 w-4" /> {points} pts
          </Badge>
          {streak > 1 && (
            <Badge variant="outline" className="text-purple-600 bg-purple-100 hover:bg-purple-200">
              <Sparkles className="mr-1 h-4 w-4" /> Streak x{streak}
            </Badge>
          )}
        </div>
      </div>
      
      <Progress value={completionPercentage} className="h-2 mb-6" />
      
      {!showFinalResults ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center">
              {currentTest.icon}
              <span className="ml-2">{currentTest.title}</span>
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">{currentTest.description}</p>
            
            {/* Guide d'instructions étape par étape */}
            <div className="p-4 bg-muted/30 rounded-lg">
              <h4 className="font-medium mb-3">Comment procéder :</h4>
              <ol className="space-y-2 ml-5 list-decimal">
                {currentTest.instructions.map((instruction, idx) => (
                  <li 
                    key={idx} 
                    className={`text-sm ${
                      idx === currentInstructionStep 
                        ? "text-primary font-medium" 
                        : idx < currentInstructionStep 
                          ? "text-muted-foreground line-through" 
                          : "text-muted-foreground"
                    }`}
                  >
                    {instruction}
                  </li>
                ))}
              </ol>
              
              <div className="mt-4 pt-3 border-t border-border/50">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <div>
                    <span className="font-medium">Visuel attendu:</span> {currentTest.expectedVisual}
                  </div>
                  <div className="flex items-center">
                    <span className="inline-flex items-center bg-yellow-100 text-yellow-800 text-xs font-medium px-2 py-0.5 rounded">
                      <Sparkles className="h-3 w-3 mr-1" />
                      Astuce
                    </span>
                  </div>
                </div>
                <p className="text-xs mt-1">{currentTest.tip}</p>
              </div>
              
              {isAnalyzingTestType && (
                <div className="mt-4 flex items-center justify-center text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Détection automatique du type de test...
                </div>
              )}
              
              {detectedTestType && (
                <div className="mt-4 p-2 bg-green-50 border border-green-200 rounded text-sm text-green-700">
                  <div className="flex items-center">
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Test détecté: <span className="font-medium ml-1">{detectedTestType}</span>
                  </div>
                </div>
              )}
            </div>
            
            <div className="relative mt-4">
              {!capturedImage ? (
                <>
                  <div className="relative border rounded-lg overflow-hidden bg-muted w-full" style={{ aspectRatio: cameraAspectRatio }}>
                    <video 
                      ref={videoRef} 
                      autoPlay playsInline 
                      className="absolute inset-0 w-full h-full"
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        if (v.videoWidth && v.videoHeight) setCameraAspectRatio(`${v.videoWidth}/${v.videoHeight}`);
                      }}
                    />
                    
                    {!isCameraActive && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted">
                        <Camera className="h-16 w-16 text-muted-foreground mb-4" />
                        <p className="text-center text-muted-foreground">
                          Activez la caméra pour capturer <br />l'image du test
                        </p>
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-4 flex justify-center">
                    {!isCameraActive ? (
                      <Button onClick={startCamera} size="lg">
                        <Camera className="mr-2 h-4 w-4" />
                        Activer la caméra
                      </Button>
                    ) : (
                      <Button 
                        onClick={takePhoto} 
                        className="rounded-full w-16 h-16 p-0"
                        variant="default"
                      >
                        <div className="absolute inset-2 rounded-full border-4 border-primary"></div>
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="relative border rounded-lg overflow-hidden aspect-video bg-muted">
                    <img 
                      src={capturedImage} 
                      alt="Capture du test" 
                      className="absolute inset-0 w-full h-full object-contain"
                    />
                    
                    <AnimatePresence>
                      {showCelebration && (
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="absolute inset-0 flex items-center justify-center pointer-events-none"
                        >
                          <motion.div
                            initial={{ scale: 0.5 }}
                            animate={{ scale: 1.5, opacity: 0 }}
                            transition={{ duration: 0.8 }}
                          >
                            <Sparkles className="h-24 w-24 text-yellow-500" />
                          </motion.div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <div className="mt-4 flex gap-2">
                    <Button 
                      onClick={retryCurrentTest} 
                      variant="outline"
                      className="flex-1"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Reprendre
                    </Button>
                    <Button
                      variant="outline"
                      className="px-3"
                      onClick={() => fileInputRef.current?.click()}
                      title="Importer une image"
                    >
                      <Upload className="h-4 w-4" />
                    </Button>
                    
                    <Button 
                      onClick={analyzePhoto} 
                      disabled={isProcessing}
                      className="flex-1"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Analyse...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-4 w-4" />
                          Analyser
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
              
              <canvas ref={photoCanvasRef} className="hidden" />
            </div>
            
            <AnimatePresence>
              {showNextTestPrompt && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="mt-6 p-4 border rounded-lg bg-muted/50"
                >
                  <h3 className="text-lg font-medium mb-2">
                    {completedTests[currentTest.id]?.status === 'success' ? (
                      <span className="flex items-center text-green-600">
                        <CheckCircle className="mr-2 h-5 w-5" />
                        Test réussi !
                      </span>
                    ) : (
                      <span className="flex items-center text-orange-600">
                        <XCircle className="mr-2 h-5 w-5" />
                        Test à améliorer
                      </span>
                    )}
                  </h3>
                  
                  <p className="text-sm mb-4">
                    {completedTests[currentTest.id]?.status === 'success'
                      ? `Excellent ! Vous avez gagné ${completedTests[currentTest.id]?.score} points.`
                      : `Vous avez gagné ${completedTests[currentTest.id]?.score} points. Vous pouvez réessayer ou passer au test suivant.`
                    }
                  </p>
                  
                  <div className="flex gap-2">
                    {completedTests[currentTest.id]?.status !== 'success' && (
                      <Button 
                        variant="outline" 
                        onClick={retryCurrentTest}
                        className="flex-1"
                      >
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Réessayer
                      </Button>
                    )}
                    
                    <Button 
                      onClick={goToNextTest}
                      className="flex-1"
                    >
                      {currentTestIndex < TEST_TYPES.length - 1 ? (
                        <>Test suivant</>
                      ) : (
                        <>Terminer tous les tests</>
                      )}
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            
            {/* Liste des tests complétés */}
            {Object.keys(completedTests).length > 0 && !showNextTestPrompt && (
              <div className="mt-6">
                <h3 className="text-sm font-medium mb-2">Tests complétés</h3>
                <div className="space-y-2">
                  {Object.entries(completedTests).map(([testId, data]) => (
                    <div key={testId} className="flex items-center justify-between p-2 rounded-md bg-muted/30">
                      <span className="text-sm">{testId}</span>
                      <div className="flex items-center">
                        <Badge variant={data.status === 'success' ? "default" : "outline"} className={data.status === 'success' ? "bg-green-100 text-green-800 hover:bg-green-200" : ""}>
                          {data.status === 'success' ? (
                            <CheckCircle className="mr-1 h-3 w-3" />
                          ) : (
                            <XCircle className="mr-1 h-3 w-3" />
                          )}
                          {data.status === 'success' ? "Réussi" : "À améliorer"}
                        </Badge>
                        <Badge variant="outline" className="ml-2 text-yellow-600">
                          +{data.score}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
          
          <CardFooter className="bg-muted/30 border-t">
            <div className="text-xs text-muted-foreground w-full">
              <div className="flex justify-between items-center w-full">
                <span>Test {currentTestIndex + 1} sur {TEST_TYPES.length}</span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={finishAllTests}
                >
                  Tout terminer
                </Button>
              </div>
            </div>
          </CardFooter>
        </Card>
      ) : (
        // Écran de résultats finaux
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-br from-blue-500 to-purple-600 p-6 text-white">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <Trophy className="h-16 w-16 mx-auto mb-4" />
              <h2 className="text-2xl font-bold mb-2">Tests terminés !</h2>
              <p className="text-lg font-medium">Score total: {points} points</p>
            </motion.div>
          </div>
          
          <CardContent className="pt-6">
            <h3 className="text-lg font-medium mb-4">Résumé des tests</h3>
            
            <div className="space-y-3">
              {TEST_TYPES.map(test => {
                const result = completedTests[test.id];
                return (
                  <div key={test.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center">
                      {test.icon}
                      <div className="ml-3">
                        <p className="font-medium">{test.title}</p>
                        <p className="text-xs text-muted-foreground">{test.id}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <Badge variant={result?.status === 'success' ? "default" : "outline"} className={result?.status === 'success' ? "bg-green-100 text-green-800 hover:bg-green-200" : ""}>
                        {result?.status === 'success' ? (
                          <CheckCircle className="mr-1 h-3 w-3" />
                        ) : (
                          <XCircle className="mr-1 h-3 w-3" />
                        )}
                        {result?.status === 'success' ? "Réussi" : "À améliorer"}
                      </Badge>
                      <span className="text-xs mt-1 font-medium text-yellow-600">+{result?.score || 0}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="mt-6">
              <Button onClick={finishAllTests} className="w-full">
                Enregistrer et continuer
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}