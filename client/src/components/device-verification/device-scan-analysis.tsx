import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Camera,
  CheckCircle,
  XCircle,
  RefreshCw,
  Smartphone,
  Info,
  Loader2,
  Upload,
  MoveRight,
  RotateCw,
  Cog
} from "lucide-react";

interface DeviceScanAnalysisProps {
  tradeInId: number;
  onComplete: (diagnosticData: any) => void;
}

// Données des différentes photos à scanner
const scanSteps = [
  {
    id: "front",
    title: "Face Avant",
    description: "Photographiez la face avant de l'appareil avec l'écran visible",
    instructions: [
      "Placez l'appareil sur une surface plane bien éclairée",
      "Assurez-vous que l'écran soit bien visible, propre et sans reflets",
      "Vérifiez que la photo est nette avec une résolution minimale de 1080x1920 px",
      "Le téléphone doit occuper au moins 60% de l'image"
    ],
    icon: <Smartphone className="h-full w-full" />,
    value: "écran"
  },
  {
    id: "back",
    title: "Face Arrière",
    description: "Photographiez l'arrière de l'appareil",
    instructions: [
      "Maintenir une bonne luminosité (100-200 sur échelle de luminosité)",
      "Assurez-vous que la photo est nette (seuil de netteté > 4%)",
      "Capturez clairement le logo et les informations",
      "Évitez les reflets qui pourraient masquer les dommages (< 10% de l'image)"
    ],
    icon: <div className="relative w-full h-full">
      <Smartphone className="h-full w-full transform rotate-180" />
    </div>,
    value: "dos"
  },
  {
    id: "side1",
    title: "Côté Droit",
    description: "Photographiez le côté droit de l'appareil",
    instructions: [
      "Maintenez une luminosité constante par rapport aux autres photos",
      "Montrez clairement les boutons latéraux sans flou",
      "Le téléphone doit occuper au moins 60% de l'image",
      "Maintenez l'appareil à la verticale"
    ],
    icon: <div className="relative w-full h-full">
      <Smartphone className="h-full w-full transform rotate-90" />
    </div>,
    value: "côté droit"
  },
  {
    id: "side2",
    title: "Côté Gauche",
    description: "Photographiez le côté gauche de l'appareil",
    instructions: [
      "Maintenez une luminosité constante et évitez les zones d'ombre",
      "Assurez-vous que la photo est nette avec les même conditions de qualité",
      "Montrez clairement les ports et connecteurs",
      "Évitez tout reflet qui pourrait masquer les détails"
    ],
    icon: <div className="relative w-full h-full">
      <Smartphone className="h-full w-full transform -rotate-90" />
    </div>,
    value: "côté gauche"
  }
];

export default function DeviceScanAnalysis({ tradeInId, onComplete }: DeviceScanAnalysisProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>("");
  const [processingProgress, setProcessingProgress] = useState(0);
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [diagnosticScore, setDiagnosticScore] = useState<number | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [isUsingCamera, setIsUsingCamera] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [collectedImages, setCollectedImages] = useState<Record<string, File>>({});
  const [allPhotosCollected, setAllPhotosCollected] = useState(false);

  // Démarrer la caméra
  const startCamera = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          }
        });
        
        setStream(videoStream);
        setIsUsingCamera(true);
        
        if (videoRef.current) {
          videoRef.current.srcObject = videoStream;
          videoRef.current.onloadedmetadata = () => {
            setIsCameraReady(true);
          };
        }
        
        toast({
          title: "Caméra activée",
          description: "Suivez les instructions à l'écran pour scanner votre appareil."
        });
      } else {
        toast({
          title: "Caméra non disponible",
          description: "Votre navigateur ne prend pas en charge l'accès à la caméra.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Erreur lors de l'accès à la caméra:", error);
      toast({
        title: "Impossible d'accéder à la caméra",
        description: "Vérifiez que vous avez accordé les permissions nécessaires.",
        variant: "destructive"
      });
    }
  };

  // Arrêter la caméra
  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsUsingCamera(false);
    setIsCameraReady(false);
  };

  // Prendre une photo avec la caméra
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current && isCameraReady) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Définir les dimensions du canvas pour correspondre à la vidéo
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Dessiner l'image sur le canvas
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convertir le canvas en blob
        canvas.toBlob((blob) => {
          if (blob) {
            // Créer un fichier à partir du blob
            const currentScanStep = scanSteps[currentStep];
            const currentStepId = currentScanStep.id;
            const file = new File([blob], `${currentStepId}-${tradeInId}.jpg`, { type: 'image/jpeg' });
            
            // Mettre à jour l'état
            setSelectedImage(file);
            const imageUrl = URL.createObjectURL(blob);
            setPreviewUrl(imageUrl);
            
            // Stocker l'image pour cette étape
            setCollectedImages(prev => ({
              ...prev,
              [currentStepId]: file
            }));
            
            // Ajouter cette étape à la liste des étapes complétées
            setCompletedSteps(prev => [...prev, currentStepId]);
          }
        }, 'image/jpeg', 0.95);
      }
    }
  };

  // Gérer le téléchargement de l'image (alternative à la caméra)
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const currentScanStep = scanSteps[currentStep];
      const currentStepId = currentScanStep.id;
      
      // Mettre à jour l'état
      setSelectedImage(file);
      const imageUrl = URL.createObjectURL(file);
      setPreviewUrl(imageUrl);
      
      // Stocker l'image pour cette étape
      setCollectedImages(prev => ({
        ...prev,
        [currentStepId]: file
      }));
      
      // Ajouter cette étape à la liste des étapes complétées
      setCompletedSteps(prev => [...prev, currentStepId]);
    }
  };

  // Ouvrir la boîte de dialogue de sélection de fichier
  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Passer à l'étape suivante
  const goToNextStep = () => {
    resetSelection();
    if (currentStep < scanSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      // Toutes les photos sont collectées
      setAllPhotosCollected(true);
    }
  };

  // Réinitialiser la sélection d'image pour l'étape actuelle
  const resetSelection = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedImage(null);
    setPreviewUrl(null);
    
    // Réinitialiser également l'input file
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Réinitialiser toute la séquence
  const resetScanSequence = () => {
    try {
      // Révoquer toutes les URLs d'objets
      Object.values(collectedImages).forEach(image => {
        if (image) {
          try {
            URL.revokeObjectURL(URL.createObjectURL(image));
          } catch (e) {
            console.warn("Erreur lors de la révocation d'URL:", e);
          }
        }
      });
    } catch (e) {
      console.warn("Erreur lors du nettoyage des images:", e);
    }
    
    setCurrentStep(0);
    setCompletedSteps([]);
    setCollectedImages({});
    setAllPhotosCollected(false);
    setDiagnosticScore(null);
    setTestResults([]);
    setProcessingStatus("");
    resetSelection();
    
    // Arrêter la caméra si elle est active
    if (stream) {
      stopCamera();
    }
  };

  // Analyser toutes les images collectées
  const analyzeAllImages = async () => {
    setIsUploading(true);
    setProcessingStatus("uploading");
    setProcessingProgress(0);
    
    try {
      // Créer un FormData avec toutes les images
      const formData = new FormData();
      
      // Ajouter chaque image au formData
      Object.entries(collectedImages).forEach(([stepId, file]) => {
        formData.append("images", file);
        formData.append("imageTypes", scanSteps.find(step => step.id === stepId)?.value || stepId);
      });
      
      // Ajouter l'ID du trade-in
      formData.append("tradeInId", tradeInId.toString());
      
      // Simuler la progression pendant l'upload
      const uploadInterval = setInterval(() => {
        setProcessingProgress((prev) => {
          if (prev >= 95) {
            clearInterval(uploadInterval);
            return 95;
          }
          return prev + 5;
        });
      }, 300);
      
      // Endpoint pour analyser les images
      const response = await apiRequest("POST", `/api/analyze-functional-test`, formData);
      clearInterval(uploadInterval);
      
      const data = await response.json();
      setProcessingProgress(100);
      setProcessingStatus("completed");
      
      // Construire les résultats de test basés sur l'analyse des images
      const scanResults = [
        {
          name: "Analyse de l'écran",
          status: data.screenPasses ? "success" : "failure",
          details: data.screenDetails || ""
        },
        {
          name: "Analyse des boutons",
          status: data.buttonsPasses ? "success" : "failure",
          details: data.buttonsDetails || ""
        },
        {
          name: "Analyse du boîtier",
          status: data.casingPasses ? "success" : "failure",
          details: data.casingDetails || ""
        }
      ];
      
      setTestResults(scanResults);
      
      // Calculer un score basé sur les résultats
      const passCount = scanResults.filter(result => result.status === "success").length;
      const calculatedScore = Math.round((passCount / scanResults.length) * 100);
      setDiagnosticScore(calculatedScore);
      
      // Mettre à jour le score de diagnostic sur le trade-in
      try {
        await apiRequest("PATCH", `/api/trade-ins/${tradeInId}`, {
          diagnosticScore: calculatedScore,
          photoAnalysisComplete: true
        });
      } catch (updateError) {
        console.error("Erreur lors de la mise à jour du score de diagnostic:", updateError);
      }
      
      // Appeler le callback avec les résultats
      onComplete({
        testResults: scanResults,
        score: calculatedScore,
        tradeInId
      });
      
      toast({
        title: "Analyse terminée",
        description: "L'appareil a été analysé avec succès.",
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse des images:", error);
      toast({
        title: "Erreur lors de l'analyse",
        description: "Impossible d'analyser les images. Veuillez réessayer.",
        variant: "destructive",
      });
      setProcessingStatus("");
    } finally {
      setIsUploading(false);
    }
  };

  // Nettoyer lors du démontage du composant
  useEffect(() => {
    return () => {
      // Arrêter la caméra si elle est active
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      
      // Révoquer toutes les URLs d'objets
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      
      Object.values(collectedImages).forEach(image => {
        URL.revokeObjectURL(URL.createObjectURL(image));
      });
    };
  }, [stream, previewUrl, collectedImages]);

  // Calculer la progression globale du scan
  const overallProgress = (completedSteps.length / scanSteps.length) * 100;

  // Si toutes les photos sont collectées, afficher l'écran d'analyse
  if (allPhotosCollected) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Cog className="mr-2 h-5 w-5" />
              Analyse des photos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg mb-6">
              <h3 className="text-lg font-semibold text-blue-800 mb-2">Photos collectées avec succès !</h3>
              <p className="text-sm text-blue-700 mb-4">Nous avons collecté toutes les images nécessaires pour analyser votre appareil. Cliquez sur le bouton ci-dessous pour lancer l'analyse.</p>
              
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                {scanSteps.map((step, idx) => (
                  <div key={step.id} className="relative aspect-[3/4] rounded-lg overflow-hidden border-2 border-blue-200">
                    {collectedImages[step.id] ? (
                      <img 
                        src={URL.createObjectURL(collectedImages[step.id])} 
                        alt={step.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-blue-100 flex items-center justify-center">
                        <Smartphone className="h-12 w-12 text-blue-400" />
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                      <span className="text-white text-xs font-medium">{step.title}</span>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="flex gap-2">
                <Button 
                  onClick={analyzeAllImages} 
                  className="flex-1" 
                  disabled={isUploading || processingStatus === "completed"}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyse en cours...
                    </>
                  ) : (
                    <>
                      <Cog className="mr-2 h-4 w-4" />
                      Analyser l'appareil
                    </>
                  )}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={resetScanSequence}
                  disabled={isUploading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Recommencer
                </Button>
              </div>
            </div>
            
            {processingStatus === "uploading" && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm">Traitement des images...</span>
                  <span className="text-sm">{processingProgress}%</span>
                </div>
                <Progress value={processingProgress} className="h-2" />
              </div>
            )}
            
            {processingStatus === "completed" && testResults.length > 0 && (
              <div className="p-4 border rounded-lg bg-green-50">
                <div className="flex items-center mb-3">
                  <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                  <h4 className="font-medium">Analyse terminée</h4>
                  {diagnosticScore !== null && (
                    <div className="ml-auto text-sm">
                      <span className="font-medium">Score: </span>
                      <span className={`font-bold ${diagnosticScore >= 80 ? 'text-green-600' : diagnosticScore >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                        {diagnosticScore}/100
                      </span>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {testResults.map((test, index) => (
                    <div key={index} className="flex items-center justify-between text-sm">
                      <span>{test.name}</span>
                      <Badge variant={
                        test.status === "success" ? "outline" : 
                        test.status === "failure" ? "destructive" : 
                        "outline"
                      } className={test.status === "success" ? "bg-green-100 text-green-800 hover:bg-green-200" : ""}>
                        {test.status === "success" && <CheckCircle className="mr-1 h-3 w-3" />}
                        {test.status === "failure" && <XCircle className="mr-1 h-3 w-3" />}
                        {test.status === "success" ? "Réussi" : "Échec"}
                      </Badge>
                    </div>
                  ))}
                </div>
                
                {testResults.some(test => test.status === "failure") && (
                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-100 rounded text-sm text-yellow-800">
                    <p className="font-medium">Recommandations:</p>
                    <ul className="list-disc pl-4 mt-1">
                      <li>Assurez-vous que l'appareil est bien éclairé</li>
                      <li>Nettoyez l'écran et le boîtier avant de prendre la photo</li>
                      <li>Placez l'appareil sur un fond contrasté pour une meilleure analyse</li>
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Interface principale de capture
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Camera className="mr-2 h-5 w-5" />
              Scan d'Appareil
            </div>
            <div className="text-sm font-normal text-muted-foreground">
              Étape {currentStep + 1}/{scanSteps.length}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Informations sur les tests qui seront effectués */}
          <div className="mb-6 p-4 bg-amber-50 border border-amber-100 rounded-lg">
            <h3 className="font-medium text-amber-800 mb-3 flex items-center">
              <Info className="mr-2 h-4 w-4" />
              Tests qui seront effectués
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🔌
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Charge et port USB</h4>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🔋
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">État batterie</h4>
                  <p className="text-xs text-amber-700">niveau, tenue, cycles si disponible</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📶
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Réseau mobile</h4>
                  <p className="text-xs text-amber-700">détection SIM et signal</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📡
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Wi-Fi et Bluetooth</h4>
                  <p className="text-xs text-amber-700">connexion OK</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🎤
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Microphone</h4>
                  <p className="text-xs text-amber-700">enregistrement clair</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🔊
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Haut-parleur</h4>
                  <p className="text-xs text-amber-700">son fort, sans grésillement</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📱
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Écran tactile</h4>
                  <p className="text-xs text-amber-700">test de toutes les zones</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🖼️
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Affichage</h4>
                  <p className="text-xs text-amber-700">pas de pixels morts ou taches</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📷
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Caméras avant/arrière</h4>
                  <p className="text-xs text-amber-700">image nette</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  💡
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Flash LED</h4>
                  <p className="text-xs text-amber-700">fonctionne ou pas</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🔄
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Rotation auto</h4>
                  <p className="text-xs text-amber-700">gyroscope</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  👁️
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Face ID/Empreinte</h4>
                  <p className="text-xs text-amber-700">détection OK</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📞
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Appel test</h4>
                  <p className="text-xs text-amber-700">voix claire des deux côtés</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📍
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">GPS actif</h4>
                  <p className="text-xs text-amber-700">position rapide et précise</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  🧲
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Capteur proximité</h4>
                  <p className="text-xs text-amber-700">écran s'éteint à l'oreille</p>
                </div>
              </div>
              
              <div className="flex items-start">
                <div className="w-8 h-8 flex items-center justify-center mr-2 flex-shrink-0 text-amber-800">
                  📲
                </div>
                <div>
                  <h4 className="font-medium text-amber-900">Vibration</h4>
                  <p className="text-xs text-amber-700">fonctionne bien à la réception</p>
                </div>
              </div>
            </div>
            
            <div className="mt-4 pt-3 border-t border-amber-200">
              <h4 className="text-sm font-medium text-amber-900 mb-1">Qualité des photos requise :</h4>
              <ul className="text-xs text-amber-700 space-y-1 list-disc pl-4">
                <li>Résolution minimale : 1080x1920 pixels</li>
                <li>Luminosité optimale : entre 100-200 (sur échelle standard)</li>
                <li>L'appareil doit occuper au moins 60% de l'image</li>
                <li>Limiter les reflets à moins de 10% de la surface</li>
                <li>Netteté : niveau supérieur à 4% (test de variance)</li>
              </ul>
            </div>
          </div>
          {/* Indicateur de progression */}
          <div className="mb-6">
            <div className="flex justify-between mb-2 text-xs text-muted-foreground">
              <span>Démarrage</span>
              <span>Analyse</span>
            </div>
            <div className="relative">
              <Progress value={overallProgress} className="h-2" />
              <div className="flex justify-between absolute w-full top-3">
                {scanSteps.map((step, idx) => (
                  <div 
                    key={step.id} 
                    className={`w-4 h-4 rounded-full border flex items-center justify-center -ml-2 ${
                      completedSteps.includes(step.id) 
                        ? 'bg-green-500 border-green-600 text-white' 
                        : idx === currentStep 
                          ? 'bg-blue-500 border-blue-600 text-white'
                          : 'bg-gray-200 border-gray-300'
                    }`}
                    style={{transform: 'translateX(-50%)'}}
                  >
                    {completedSteps.includes(step.id) && (
                      <CheckCircle className="w-3 h-3" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          {/* Étape actuelle */}
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 flex-shrink-0">
                {scanSteps[currentStep].icon}
              </div>
              <div>
                <h3 className="text-lg font-semibold">{scanSteps[currentStep].title}</h3>
                <p className="text-sm text-muted-foreground">{scanSteps[currentStep].description}</p>
              </div>
            </div>
            
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-lg mb-4">
              <p className="text-sm font-medium text-blue-800 mb-1">Instructions:</p>
              <ul className="list-disc pl-5 text-sm text-blue-700 space-y-1">
                {scanSteps[currentStep].instructions.map((instruction, idx) => (
                  <li key={idx}>{instruction}</li>
                ))}
              </ul>
            </div>
          </div>
          
          {/* Zone de capture */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-4">
            <input 
              type="file" 
              ref={fileInputRef}
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            
            {!isUsingCamera && !previewUrl ? (
              <div className="flex gap-3 mb-4">
                <Button 
                  onClick={startCamera} 
                  variant="default" 
                  className="flex-1"
                >
                  <Camera className="mr-2 h-4 w-4" />
                  Activer la caméra
                </Button>
              </div>
            ) : null}
            
            {/* Prévisualisation de la caméra */}
            {isUsingCamera && !previewUrl && (
              <div className="space-y-3">
                <div className="relative rounded-lg overflow-hidden aspect-video bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  
                  {/* Guide visuel pour le scan */}
                  <div className="absolute inset-0 pointer-events-none border-2 border-blue-400 border-dashed m-4 rounded-lg"></div>
                  
                  {/* Canvas caché pour la capture */}
                  <canvas ref={canvasRef} className="hidden" />
                </div>
                
                <div className="flex gap-2">
                  <Button 
                    onClick={capturePhoto} 
                    className="flex-1" 
                    disabled={!isCameraReady}
                  >
                    <Camera className="mr-2 h-4 w-4" />
                    Prendre la photo
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={stopCamera}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Arrêter la caméra
                  </Button>
                </div>
              </div>
            )}
            
            {/* Prévisualisation de l'image capturée */}
            {previewUrl && (
              <div className="space-y-3">
                <div className="border rounded-lg overflow-hidden aspect-video bg-muted relative">
                  <img 
                    src={previewUrl} 
                    alt="Aperçu de l'appareil" 
                    className="w-full h-full object-contain"
                  />
                  
                  {/* Badge indiquant le type de photo */}
                  <div className="absolute top-2 right-2">
                    <Badge className="bg-blue-500 hover:bg-blue-600">
                      {scanSteps[currentStep].title}
                    </Badge>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <Button 
                    onClick={goToNextStep} 
                    className="flex-1"
                  >
                    {currentStep < scanSteps.length - 1 ? (
                      <>
                        Continuer
                        <MoveRight className="ml-2 h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Terminer le scan
                        <CheckCircle className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={resetSelection}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Reprendre
                  </Button>
                </div>
              </div>
            )}
          </div>
          
          {/* Miniatures des photos déjà prises */}
          {completedSteps.length > 0 && !previewUrl && (
            <div className="mt-6">
              <h4 className="text-sm font-medium mb-2">Photos capturées:</h4>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {scanSteps.map((step, idx) => {
                  // Afficher uniquement les étapes déjà complétées
                  if (!completedSteps.includes(step.id)) return null;
                  
                  return (
                    <div 
                      key={step.id} 
                      className="relative min-w-[80px] w-20 h-20 rounded-md overflow-hidden border border-gray-200 flex-shrink-0"
                    >
                      <img 
                        src={URL.createObjectURL(collectedImages[step.id])} 
                        alt={step.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 py-1 px-2">
                        <span className="text-white text-xs truncate block">{step.title}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}