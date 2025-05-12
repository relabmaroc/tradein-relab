import { useState, useRef, useEffect } from "react";
import { Smartphone, Camera, Zap, ImageIcon, Check, ChevronLeft, ChevronRight, AlertCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { detectDeviceInImage, isDeviceInFrame, analyzeImageQuality, type DetectionType } from "@/lib/device-detection";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Liste des types de photos à prendre
const PHOTO_TYPES = [
  {
    id: "screen",
    title: "Écran",
    description: "Photo de l'écran éteint",
    instructions: "IMPORTANT: Éteignez l'écran pour que les rayures et défauts soient visibles. Prenez la photo dans un lieu bien éclairé mais évitez les reflets directs.",
    overlayGuide: "screen-guide",
    detectionType: "screen" as DetectionType,
    icon: <Smartphone className="h-5 w-5" />
  },
  {
    id: "back",
    title: "Coque arrière",
    description: "Photo du dos de l'appareil",
    instructions: "Placez l'appareil sur une surface uniforme et prenez une photo du dos complet.",
    overlayGuide: "back-guide",
    detectionType: "back" as DetectionType,
    icon: <div className="relative"><Smartphone className="h-5 w-5 transform rotate-180" /></div>
  },
  {
    id: "sideRight",
    title: "Côté droit",
    description: "Photo du côté avec boutons",
    instructions: "Tenez l'appareil verticalement et photographiez le côté droit avec tous les boutons visibles.",
    overlayGuide: "side-guide",
    detectionType: "side" as DetectionType,
    icon: <div className="relative"><Smartphone className="h-5 w-5 transform rotate-90" /></div>
  },
  {
    id: "sideLeft",
    title: "Côté gauche",
    description: "Photo du côté avec ports",
    instructions: "Tenez l'appareil verticalement et photographiez le côté gauche avec tous les ports visibles.",
    overlayGuide: "side-guide",
    detectionType: "side" as DetectionType,
    icon: <div className="relative"><Smartphone className="h-5 w-5 transform -rotate-90" /></div>
  },
  {
    id: "bottom",
    title: "Bas",
    description: "Photo du bas de l'appareil",
    instructions: "Photographiez le bas de l'appareil pour montrer le port de charge et les haut-parleurs.",
    overlayGuide: "bottom-guide",
    detectionType: "bottom" as DetectionType,
    icon: <div className="relative"><Smartphone className="h-5 w-5" /></div>
  }
];

export default function CameraSmart() {
  const { toast } = useToast();
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [capturedPhotos, setCapturedPhotos] = useState<Record<string, string | null>>({
    screen: null,
    back: null,
    sideRight: null,
    sideLeft: null,
    bottom: null
  });
  const [detectionResults, setDetectionResults] = useState<Record<string, any>>({});
  const [results, setResults] = useState<any>(null);
  const [showResults, setShowResults] = useState(false);
  const [detectionFeedback, setDetectionFeedback] = useState<string | null>(null);
  const [autoDetectionMode, setAutoDetectionMode] = useState(false);
  const [lastDetectionTime, setLastDetectionTime] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const detectionCanvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  const currentPhotoType = PHOTO_TYPES[currentPhotoIndex];
  const photosTaken = Object.values(capturedPhotos).filter(Boolean).length;
  const allPhotosTaken = photosTaken === PHOTO_TYPES.length;
  
  // Démarrer la caméra quand le composant est monté
  useEffect(() => {
    startCamera();
    
    return () => {
      stopCamera();
      // Nettoyer l'animation frame si nécessaire
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);
  
  // Démarrer la détection automatique si elle est activée
  useEffect(() => {
    if (autoDetectionMode && isCameraActive) {
      startAutoDetection();
    } else if (!autoDetectionMode && animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [autoDetectionMode, isCameraActive, currentPhotoIndex]);
  
  const startCamera = () => {
    setIsCameraActive(true);
    
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      })
      .then(stream => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      })
      .catch(err => {
        console.error("Erreur d'accès à la caméra:", err);
        toast({
          title: "Erreur d'accès à la caméra",
          description: "Veuillez vérifier que vous avez accordé les permissions d'accès à la caméra.",
          variant: "destructive"
        });
        setIsCameraActive(false);
      });
    }
  };
  
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      
      tracks.forEach(track => {
        track.stop();
      });
      
      videoRef.current.srcObject = null;
    }
    
    setIsCameraActive(false);
  };
  
  const startAutoDetection = () => {
    // Arrêter toute détection précédente
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    
    const detectFrame = async () => {
      if (!videoRef.current || !detectionCanvasRef.current) {
        animationFrameRef.current = requestAnimationFrame(detectFrame);
        return;
      }
      
      const now = Date.now();
      // Limiter la détection à une fois toutes les 1.5 secondes pour éviter les captures trop rapides
      if (now - lastDetectionTime > 1500) {
        const video = videoRef.current;
        const canvas = detectionCanvasRef.current;
        
        // Définir les dimensions du canvas pour correspondre à la vidéo
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        // Dessiner l'image de la vidéo sur le canvas
        const context = canvas.getContext('2d');
        if (context) {
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          try {
            // Vérifier si l'appareil est bien dans le cadre
            const inFrame = isDeviceInFrame(canvas, currentPhotoType.detectionType);
            
            // Si l'appareil est détecté dans le cadre, continuez avec une détection plus précise
            if (inFrame) {
              // Exécuter la détection d'image
              const imageUrl = canvas.toDataURL('image/jpeg');
              const detection = await detectDeviceInImage(imageUrl, currentPhotoType.detectionType);
              
              // Mettre à jour le dernier temps de détection
              setLastDetectionTime(now);
              
              // Si nous avons une détection positive avec une confiance suffisante
              // Exiger un niveau de confiance plus élevé (0.85) pour éviter les faux positifs
              if (detection.detected && detection.confidence > 0.85) {
                // Afficher un message de confirmation
                setDetectionFeedback("Appareil détecté ! Capture dans 1 seconde...");
                
                // Retarder la capture de 1 seconde pour donner à l'utilisateur le temps de se préparer
                setTimeout(() => {
                  capturePhoto(true);
                  setDetectionFeedback(null);
                }, 1000);
                
                // Mettre à jour le temps de détection pour éviter les captures multiples
                setLastDetectionTime(now + 2500);
              } else if (detection.feedback) {
                setDetectionFeedback(detection.feedback);
              }
            } else {
              setDetectionFeedback("Placez l'appareil correctement dans le cadre");
            }
          } catch (error) {
            console.error("Erreur lors de la détection:", error);
          }
        }
      }
      
      // Continuer la boucle de détection
      animationFrameRef.current = requestAnimationFrame(detectFrame);
    };
    
    // Lancer la boucle de détection
    animationFrameRef.current = requestAnimationFrame(detectFrame);
  };
  
  const capturePhoto = async (isAutoCapture = false) => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Définir les dimensions du canvas pour correspondre à la vidéo
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Dessiner l'image de la vidéo sur le canvas
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Obtenir l'image en base64
      const imageUrl = canvas.toDataURL('image/jpeg');
      
      if (!isAutoCapture) {
        // Si c'est une capture manuelle, analyser l'image
        setIsDetecting(true);
        
        try {
          // Analyser la qualité de l'image
          const qualityAnalysis = analyzeImageQuality(canvas);
          
          // Détecter si l'appareil est dans l'image
          const detection = await detectDeviceInImage(canvas, currentPhotoType.detectionType);
          
          // Enregistrer les résultats de détection
          setDetectionResults(prev => ({
            ...prev,
            [currentPhotoType.id]: {
              ...detection,
              quality: qualityAnalysis
            }
          }));
          
          // Vérifier si l'image est adéquate
          if (!detection.detected || !qualityAnalysis.isGoodQuality) {
            // Afficher un message d'erreur
            const message = detection.feedback || qualityAnalysis.feedback || 
                            "L'image ne répond pas aux critères de qualité. Veuillez reprendre la photo.";
            
            toast({
              title: "Problème avec l'image",
              description: message,
              variant: "destructive"
            });
            
            setIsDetecting(false);
            return;
          }
        } catch (error) {
          console.error("Erreur lors de l'analyse:", error);
        } finally {
          setIsDetecting(false);
        }
      }
      
      // Enregistrer l'image
      setCapturedPhotos(prev => ({
        ...prev,
        [currentPhotoType.id]: imageUrl
      }));
      
      toast({
        title: "Photo prise",
        description: `Photo "${currentPhotoType.title}" capturée avec succès.`,
      });
      
      // Passer à la photo suivante s'il y en a une
      if (currentPhotoIndex < PHOTO_TYPES.length - 1) {
        setCurrentPhotoIndex(currentPhotoIndex + 1);
      }
      
      // Réinitialiser le feedback
      setDetectionFeedback(null);
    }
  };
  
  const retakePhoto = (photoId: string) => {
    setCapturedPhotos(prev => ({
      ...prev,
      [photoId]: null
    }));
    
    // Définir l'index courant sur le type de photo à reprendre
    const index = PHOTO_TYPES.findIndex(type => type.id === photoId);
    if (index !== -1) {
      setCurrentPhotoIndex(index);
    }
  };
  
  const goToPreviousPhoto = () => {
    if (currentPhotoIndex > 0) {
      setCurrentPhotoIndex(currentPhotoIndex - 1);
    }
  };
  
  const goToNextPhoto = () => {
    if (currentPhotoIndex < PHOTO_TYPES.length - 1) {
      setCurrentPhotoIndex(currentPhotoIndex + 1);
    }
  };
  
  // Fonction pour analyser une photo individuelle
  const analyzePhotoWithGemini = async (partType: string, photoUrl: string) => {
    try {
      const base64Image = photoUrl.split(',')[1];
      
      const response = await fetch('/api/gemini-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          base64Image,
          partType: mapPartTypeToGeminiType(partType)
        })
      });
      
      if (!response.ok) {
        throw new Error(`Erreur lors de l'analyse: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || "Erreur lors de l'analyse");
      }
      
      return {
        part: partType,
        grade: data.result.overall_grade || data.result.grade || "B",
        score: data.result.score || calculateScoreFromGrade(data.result.overall_grade || data.result.grade || "B"),
        scratches: data.result.scratches_count || data.result.normalScratches || 0,
        microScratches: data.result.micro_scratches_count || data.result.microScratches || 0,
        hasDirt: data.result.dirt_present || data.result.hasDirt || false,
        hasProtector: data.result.screen_protector_present || data.result.hasProtector || false,
        isCracked: data.result.cracks_present || data.result.isCracked || false,
        // Utiliser les différents champs de justification selon ce qui est disponible
        justification: data.result.grade_justification || 
                      data.result.assessment_notes || 
                      data.result.assessment_summary || 
                      `Analyse automatique de ${PHOTO_TYPES.find(type => type.id === partType)?.title || partType}`
      };
    } catch (error) {
      console.error(`Erreur lors de l'analyse de ${partType}:`, error);
      // Renvoyer l'erreur au lieu de produire des données fallback
      throw new Error(`Échec de l'analyse pour ${partType}. Veuillez réessayer.`);
    }
  };
  
  const mapPartTypeToGeminiType = (partType: string): string => {
    switch (partType) {
      case "screen": return "screen";
      case "back": return "back";
      case "sideRight": return "right";
      case "sideLeft": return "left";
      case "bottom": return "bottom";
      default: return partType;
    }
  };
  
  const calculateScoreFromGrade = (grade: string): number => {
    const scores: Record<string, number> = {
      "A+": 98, "A": 93, "A-": 90,
      "B+": 88, "B": 83, "B-": 80,
      "C+": 78, "C": 73, "C-": 70,
      "D+": 68, "D": 63, "D-": 60,
      "E": 50
    };
    return scores[grade] || 75;
  };

  const analyzePhotos = async () => {
    setIsUploading(true);
    
    try {
      // Tableau pour stocker tous les résultats d'analyse
      const analysisResults = [];
      
      // Analyser chaque photo capturée
      for (const [partType, photoUrl] of Object.entries(capturedPhotos)) {
        if (photoUrl) {
          try {
            toast({
              title: `Analyse en cours (${analysisResults.length + 1}/${Object.values(capturedPhotos).filter(Boolean).length})`,
              description: `Analyse de ${PHOTO_TYPES.find(type => type.id === partType)?.title || partType}...`,
            });
            
            // Appel à l'API Gemini pour chaque photo capturée
            const result = await analyzePhotoWithGemini(partType, photoUrl);
            analysisResults.push(result);
          } catch (analyzeError) {
            // Si une analyse échoue, arrêter le processus complet et afficher l'erreur
            toast({
              title: "Erreur d'analyse",
              description: `L'analyse de ${PHOTO_TYPES.find(type => type.id === partType)?.title || partType} a échoué. ${analyzeError.message}`,
              variant: "destructive"
            });
            setIsUploading(false);
            return; // Arrêter le processus d'analyse
          }
        }
      }
      
      // Calculer le score global et le grade à partir des résultats individuels
      const overallScore = Math.round(
        analysisResults.reduce((sum, result) => sum + result.score, 0) / analysisResults.length
      );
      
      // Déterminer le grade global basé sur le score
      let overallGrade = "C";
      if (overallScore >= 95) overallGrade = "A+";
      else if (overallScore >= 90) overallGrade = "A";
      else if (overallScore >= 87) overallGrade = "A-";
      else if (overallScore >= 83) overallGrade = "B+";
      else if (overallScore >= 80) overallGrade = "B";
      else if (overallScore >= 77) overallGrade = "B-";
      else if (overallScore >= 73) overallGrade = "C+";
      else if (overallScore >= 70) overallGrade = "C";
      else if (overallScore >= 60) overallGrade = "D";
      else overallGrade = "E";
      
      // Mettre à jour les résultats
      setResults({
        overallGrade,
        overallScore,
        details: analysisResults
      });
      
      setShowResults(true);
      
      toast({
        title: "Analyse terminée",
        description: "L'évaluation esthétique a été complétée avec succès.",
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse des photos:", error);
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur est survenue lors de l'analyse des photos.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };
  
  const newAnalysis = () => {
    setCapturedPhotos({
      screen: null,
      back: null,
      sideRight: null,
      sideLeft: null,
      bottom: null
    });
    setCurrentPhotoIndex(0);
    setResults(null);
    setShowResults(false);
    startCamera();
  };
  
  const getGradeColor = (grade: string) => {
    const colors: Record<string, string> = {
      "A+": "bg-emerald-500",
      "A": "bg-emerald-400",
      "A-": "bg-emerald-300",
      "B+": "bg-green-500",
      "B": "bg-green-400",
      "B-": "bg-green-300",
      "C+": "bg-yellow-500",
      "C": "bg-yellow-400",
      "C-": "bg-yellow-300",
      "D": "bg-orange-400",
      "E": "bg-red-500"
    };
    return colors[grade] || "bg-gray-400";
  };
  
  // Rendu de l'interface de résultats
  if (showResults) {
    return (
      <div className="container mx-auto py-6 px-4">
        <div className="flex items-center mb-6">
          <Button variant="ghost" onClick={newAnalysis} className="mr-2">
            <ChevronLeft className="h-5 w-5 mr-1" />
            Nouvelle analyse
          </Button>
          <h1 className="text-2xl font-bold">Résultats d'analyse</h1>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Résumé */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Évaluation globale</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center mb-4">
                <div className="flex items-center space-x-4 mb-2">
                  <Badge className={`text-3xl px-4 py-2 ${getGradeColor(results.overallGrade)}`}>
                    {results.overallGrade}
                  </Badge>
                  <div>
                    <div className="text-sm text-gray-500">Score global</div>
                    <div className="text-2xl font-bold">{results.overallScore}/100</div>
                  </div>
                </div>
                <Progress value={results.overallScore} className="w-full h-2" />
              </div>
              
              <div className="grid grid-cols-2 gap-4 mt-6">
                {Object.entries(capturedPhotos).map(([id, photoUrl]) => {
                  if (!photoUrl) return null;
                  const detail = results.details.find((d: any) => d.part === id);
                  const photoType = PHOTO_TYPES.find(type => type.id === id);
                  
                  return (
                    <div key={id} className="border rounded-lg overflow-hidden">
                      <div className="aspect-square overflow-hidden relative">
                        <img 
                          src={photoUrl} 
                          alt={`Photo ${photoType?.title}`}
                          className="w-full h-full object-cover"
                        />
                        <Badge className={`absolute top-2 right-2 ${getGradeColor(detail?.grade)}`}>
                          {detail?.grade}
                        </Badge>
                      </div>
                      <div className="p-2 bg-gray-50">
                        <div className="text-sm font-medium flex items-center">
                          {photoType?.icon}
                          <span className="ml-1">{photoType?.title}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          
          {/* Détails */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Détails par partie</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {results.details.map((detail: any) => {
                  const photoType = PHOTO_TYPES.find(type => type.id === detail.part);
                  
                  return (
                    <div key={detail.part} className="border rounded-md overflow-hidden">
                      <div className="bg-gray-50 p-2 flex items-center justify-between border-b">
                        <div className="flex items-center">
                          <span className="mr-2">{photoType?.icon}</span>
                          <span className="font-medium">{photoType?.title}</span>
                        </div>
                        <Badge className={getGradeColor(detail.grade)}>
                          {detail.grade}
                        </Badge>
                      </div>
                      <div className="p-3">
                        <div className="flex items-center mb-2">
                          <span className="text-sm flex-1">Score:</span>
                          <span className="font-semibold">{detail.score}/100</span>
                        </div>
                        <Progress value={detail.score} className="h-1.5 mb-3" />
                        
                        {/* Justification de l'analyse */}
                        {detail.justification && (
                          <div className="mb-3 pb-3 border-b border-gray-100">
                            <div className="text-sm font-medium text-gray-700 mb-1">Justification:</div>
                            <p className="text-sm text-gray-600">{detail.justification}</p>
                          </div>
                        )}
                        
                        <div className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3 text-sm">
                          <div>
                            <span className="font-medium text-gray-700">Rayures: </span>
                            <span>{detail.scratches}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Saleté: </span>
                            <Badge variant={detail.hasDirt ? "destructive" : "outline"} className="text-xs">
                              {detail.hasDirt ? 'Présente' : 'Non'}
                            </Badge>
                          </div>
                          {detail.part === 'screen' && (
                            <div className="col-span-2">
                              <span className="font-medium text-gray-700">Film protecteur: </span>
                              <Badge variant="outline" className={`text-xs ${detail.hasProtector ? 'bg-blue-50' : ''}`}>
                                {detail.hasProtector ? 'Détecté' : 'Aucun'}
                              </Badge>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <div className="mt-4">
                <Button className="w-full" onClick={newAnalysis}>Nouvelle analyse</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }
  
  // Rendu de l'interface de capture de photos
  return (
    <div className="container mx-auto py-4 px-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Évaluation Esthétique</h1>
        <div className="flex items-center">
          <span className="text-sm font-medium mr-2">{photosTaken}/{PHOTO_TYPES.length}</span>
          <Progress value={(photosTaken / PHOTO_TYPES.length) * 100} className="w-24 h-2" />
        </div>
      </div>
      
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center">
              {currentPhotoType.icon}
              <span className="ml-2">
                {currentPhotoType.title}
              </span>
            </CardTitle>
            <Badge variant="outline" className="text-xs">
              {currentPhotoIndex + 1}/{PHOTO_TYPES.length}
            </Badge>
          </div>
        </CardHeader>
        
        <CardContent className="pb-2">
          <div>
            <p className="text-sm text-gray-500 mb-3">{currentPhotoType.instructions}</p>
            
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden border border-gray-300 mb-3">
              {/* Guide visuel (overlay) */}
              <div className="absolute inset-0 z-10 pointer-events-none">
                {currentPhotoType.overlayGuide === 'screen-guide' && (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="border-2 border-dashed border-white rounded-lg w-4/5 h-4/5 opacity-70 flex items-center justify-center">
                      <div className="text-white text-xs font-semibold bg-black bg-opacity-50 px-2 py-1 rounded">
                        Centrez l'écran ici
                      </div>
                    </div>
                  </div>
                )}
                
                {currentPhotoType.overlayGuide === 'back-guide' && (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="border-2 border-dashed border-white rounded-lg w-4/5 h-4/5 opacity-70 flex items-center justify-center">
                      <div className="text-white text-xs font-semibold bg-black bg-opacity-50 px-2 py-1 rounded">
                        Centrez le dos ici
                      </div>
                    </div>
                  </div>
                )}
                
                {currentPhotoType.overlayGuide === 'side-guide' && (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="border-2 border-dashed border-white rounded-lg w-1/4 h-4/5 opacity-70 flex items-center justify-center">
                      <div className="text-white text-xs font-semibold bg-black bg-opacity-50 px-2 py-1 rounded text-center">
                        Alignez le côté ici
                      </div>
                    </div>
                  </div>
                )}
                
                {currentPhotoType.overlayGuide === 'bottom-guide' && (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="border-2 border-dashed border-white rounded-lg w-4/5 h-1/4 opacity-70 flex items-center justify-center">
                      <div className="text-white text-xs font-semibold bg-black bg-opacity-50 px-2 py-1 rounded">
                        Alignez le bas ici
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Prévisualisation de la caméra */}
              {isCameraActive ? (
                <video 
                  ref={videoRef} 
                  className="w-full h-full object-cover" 
                  autoPlay 
                  playsInline
                ></video>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gray-900">
                  <Button onClick={startCamera}>
                    <Camera className="mr-2 h-4 w-4" />
                    Activer la caméra
                  </Button>
                </div>
              )}
              
              {/* Canvas caché pour la capture d'image */}
              <canvas ref={canvasRef} className="hidden"></canvas>
              <canvas ref={detectionCanvasRef} className="hidden"></canvas>
            </div>
            
            {/* Feedback de détection */}
            {detectionFeedback && (
              <Alert variant="destructive" className="mb-3">
                <AlertCircle className="h-4 w-4 mr-2" />
                <AlertDescription>{detectionFeedback}</AlertDescription>
              </Alert>
            )}
            
            {/* Mode auto-détection */}
            <div className="flex flex-col gap-2 mb-3 border border-amber-200 bg-amber-50 p-2 rounded-md">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="autoMode"
                  checked={autoDetectionMode}
                  onChange={(e) => setAutoDetectionMode(e.target.checked)}
                  className="mr-2 h-4 w-4"
                />
                <label htmlFor="autoMode" className="text-sm font-medium">Détection automatique</label>
              </div>
              <div className="text-xs text-amber-700 mt-1">
                <AlertCircle className="h-3 w-3 inline-block mr-1" />
                <span>Mode démo : la détection automatique est désactivée. Dans un environnement de production, cette fonctionnalité utiliserait un modèle d'IA pour détecter l'écran et les composants du téléphone.</span>
              </div>
              {autoDetectionMode && (
                <span className="text-xs text-gray-600 bg-gray-100 p-1 rounded">
                  <b>Note :</b> Veuillez utiliser le bouton "Prendre la photo" manuellement.
                </span>
              )}
            </div>
          </div>
        </CardContent>
        
        <CardFooter className="flex justify-between pt-2">
          <Button 
            variant="outline" 
            onClick={goToPreviousPhoto}
            disabled={currentPhotoIndex === 0}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Précédent
          </Button>
          
          <Button 
            variant="default" 
            onClick={() => capturePhoto()}
            disabled={!isCameraActive || isDetecting}
          >
            {isDetecting ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                Analyse en cours...
              </>
            ) : (
              <>
                <Camera className="mr-2 h-4 w-4" />
                Prendre la photo
              </>
            )}
          </Button>
          
          <Button 
            variant="outline" 
            onClick={goToNextPhoto}
            disabled={currentPhotoIndex === PHOTO_TYPES.length - 1}
          >
            Suivant
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </CardFooter>
      </Card>
      
      {/* Liste des photos déjà prises */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Photos capturées</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {PHOTO_TYPES.map((type) => (
              <div key={type.id} className="border rounded-lg overflow-hidden">
                <div 
                  className="aspect-square bg-gray-100 relative"
                  onClick={() => {
                    if (capturedPhotos[type.id]) {
                      const index = PHOTO_TYPES.findIndex(t => t.id === type.id);
                      setCurrentPhotoIndex(index);
                    }
                  }}
                >
                  {capturedPhotos[type.id] ? (
                    <>
                      <img 
                        src={capturedPhotos[type.id] || ''} 
                        alt={`Photo ${type.title}`}
                        className="w-full h-full object-cover"
                      />
                      <Badge className="absolute bottom-2 right-2 bg-green-500">
                        <Check className="h-3 w-3" />
                      </Badge>
                      <Button 
                        variant="destructive" 
                        size="sm"
                        className="absolute top-2 right-2 h-6 w-6 p-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          retakePhoto(type.id);
                        }}
                      >
                        ×
                      </Button>
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4">
                      <div className="text-center">
                        <div className="mx-auto bg-gray-200 rounded-full p-2 w-10 h-10 flex items-center justify-center mb-1">
                          {type.icon}
                        </div>
                        <span className="text-xs text-gray-500 block">{type.title}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter>
          <Button 
            className="w-full" 
            disabled={!allPhotosTaken || isUploading}
            onClick={analyzePhotos}
          >
            {isUploading ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
                Analyse en cours...
              </>
            ) : (
              <>
                <Zap className="mr-2 h-4 w-4" />
                Analyser les photos
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}