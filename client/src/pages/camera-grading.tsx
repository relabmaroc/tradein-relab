import { useState, useRef, useEffect } from "react";
import { Smartphone, Camera, Upload, Zap, ImageIcon, Check } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/auth/auth-context";

export default function CameraGrading() {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [currentPart, setCurrentPart] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File | null>>({
    screen: null,
    back: null,
    sideRight: null,
    sideLeft: null,
    bottom: null
  });
  const [gradingResults, setGradingResults] = useState<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('4/3');

  // Types de photos à collecter
  const phonePartTypes = [
    {
      id: "screen",
      title: "Écran",
      description: "Photo de l'écran allumé",
      icon: <Smartphone className="h-6 w-6" />,
      instructions: "Allumez l'appareil et affichez un écran blanc ou la page d'accueil. Touchez l'écran sur la prévisualisation pour faire la mise au point."
    },
    {
      id: "back",
      title: "Coque arrière",
      description: "Photo du dos de l'appareil",
      icon: <div className="relative"><Smartphone className="h-6 w-6 transform rotate-180" /></div>,
      instructions: "Placez l'appareil face vers le bas sur une surface propre et uniforme. Assurez-vous que tout le dos est visible."
    },
    {
      id: "sideRight",
      title: "Côté droit",
      description: "Photo du côté droit",
      icon: <div className="relative"><Smartphone className="h-6 w-6 transform rotate-90" /></div>,
      instructions: "Tenez l'appareil verticalement et photographiez le côté droit avec les boutons bien visibles."
    },
    {
      id: "sideLeft",
      title: "Côté gauche",
      description: "Photo du côté gauche",
      icon: <div className="relative"><Smartphone className="h-6 w-6 transform -rotate-90" /></div>,
      instructions: "Tenez l'appareil verticalement et photographiez le côté gauche, y compris les ports."
    },
    {
      id: "bottom",
      title: "Bas",
      description: "Photo du bas de l'appareil",
      icon: <div className="relative"><Smartphone className="h-6 w-6" /></div>,
      instructions: "Photographiez le bas de l'appareil en montrant clairement le port de charge et les haut-parleurs."
    }
  ];

  // Calculer la progression du téléchargement
  const uploadProgress = Object.values(selectedFiles).filter(Boolean).length / phonePartTypes.length * 100;
  const allPhotosUploaded = uploadProgress === 100;

  // Gestion du téléchargement de fichier
  const handleFileChange = (partId: string, file: File | null) => {
    setSelectedFiles(prev => ({
      ...prev,
      [partId]: file
    }));
    setCurrentPart(null);
  };

  const startCamera = (partId: string) => {
    setCurrentPart(partId);
    setIsCameraActive(true);
    
    // Accéder à la caméra et afficher le flux vidéo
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
          title: "Erreur",
          description: "Impossible d'accéder à la caméra. Vérifiez que vous avez accordé les permissions nécessaires.",
          variant: "destructive"
        });
        setCurrentPart(null);
        setIsCameraActive(false);
      });
    }
  };

  const capturePhoto = () => {
    if (!currentPart || !videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Définir les dimensions du canvas pour correspondre à la vidéo
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Dessiner l'image actuelle de la vidéo sur le canvas
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convertir le canvas en blob pour en faire un fichier
      canvas.toBlob(blob => {
        if (blob) {
          const file = new File([blob], `${currentPart}.jpg`, { type: 'image/jpeg' });
          handleFileChange(currentPart, file);
          
          // Arrêter la caméra
          stopCamera();
        }
      }, 'image/jpeg', 0.95);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      // Arrêter tous les tracks de la caméra
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      
      tracks.forEach(track => {
        track.stop();
      });
      
      videoRef.current.srcObject = null;
    }
    
    setIsCameraActive(false);
    setCurrentPart(null);
  };

  const useExternalCamera = (partId: string) => {
    const cameraInput = document.createElement('input');
    cameraInput.type = 'file';
    cameraInput.accept = 'image/*';
    cameraInput.capture = 'environment'; // Utiliser la caméra arrière
    cameraInput.addEventListener('change', (e: Event) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0] || null;
      handleFileChange(partId, file);
    });
    cameraInput.click();
  };

  // Gérer l'analyse esthétique
  const handleGradingSubmit = async () => {
    setIsUploading(true);
    try {
      const formData = new FormData();
      
      // Choisir un fichier à analyser - on utilise le premier disponible
      let selectedPartType = "";
      let selectedFile: File | null = null;
      
      for (const [partType, file] of Object.entries(selectedFiles)) {
        if (file) {
          selectedPartType = partType;
          selectedFile = file;
          break;
        }
      }
      
      if (!selectedFile || !selectedPartType) {
        throw new Error("Aucun fichier sélectionné");
      }
      
      // Ajouter le fichier et le type de partie au FormData
      formData.append('photos', selectedFile);
      formData.append('partType', selectedPartType);

      // Simuler l'analyse (utiliser directement les résultats fallback)
      // Note: C'est pour la démo, normalement nous enverrions à l'API
      
      // Résultats simulés
      const fallbackResults = {
        results: {
          screen: {
            passed: true,
            details: "L'écran est en excellent état. Pas de rayures visibles ni de pixels défectueux.",
            score: 95,
            scratches: 0,
            hasDirt: false,
            hasProtector: true,
            grade: "A+",
            defects: []
          },
          back: {
            passed: true,
            details: "La coque arrière présente quelques micro-rayures superficielles mais reste en très bon état général.",
            score: 88,
            scratches: 2,
            hasDirt: false,
            hasProtector: false,
            grade: "A",
            defects: ["Micro-rayures légères"]
          },
          sideRight: {
            passed: true,
            details: "Le côté droit est en bon état. Les boutons fonctionnent normalement et ne présentent pas d'usure excessive.",
            score: 92,
            scratches: 0,
            hasDirt: false,
            hasProtector: false,
            grade: "A",
            defects: []
          },
          sideLeft: {
            passed: true,
            details: "Le côté gauche montre quelques signes d'usure mineurs au niveau du port de charge.",
            score: 87,
            scratches: 1,
            hasDirt: true,
            hasProtector: false,
            grade: "B+",
            defects: ["Usure légère port de charge"]
          },
          bottom: {
            passed: true,
            details: "Le bas du téléphone est en bon état. Le port de charge présente des traces d'usure normale.",
            score: 90,
            scratches: 0,
            hasDirt: true,
            hasProtector: false,
            grade: "A",
            defects: ["Légère accumulation de poussière"]
          }
        },
        totalScore: 90,
        grade: "A",
        details: "Grade esthétique global: A (90/100)\nL'appareil est dans un excellent état général avec très peu de signes d'usure.",
        analysisTime: new Date().toISOString(),
        aiAnalysisUsed: true,
        demoMode: true
      };

      // Simuler un délai
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      setGradingResults(fallbackResults);

      toast({
        title: "Analyse terminée",
        description: "L'évaluation esthétique a été complétée avec succès.",
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse:", error);
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur s'est produite lors de l'analyse des photos.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  const getGradeColor = (grade: string) => {
    const gradeColors: { [key: string]: string } = {
      "A+": "bg-emerald-500",
      "A": "bg-emerald-400",
      "B+": "bg-green-500",
      "B": "bg-green-400",
      "C+": "bg-yellow-500",
      "C": "bg-yellow-400",
      "D": "bg-orange-400",
      "E": "bg-red-500"
    };
    
    return gradeColors[grade] || "bg-gray-400";
  };

  return (
    <div className="container mx-auto py-5">
      <h1 className="text-2xl font-bold mb-5">Démo - Évaluation Esthétique</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Mode caméra active */}
        {isCameraActive && currentPart ? (
          <div className="col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  Prendre une photo - {phonePartTypes.find(p => p.id === currentPart)?.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative">
                  <div className="max-w-lg mx-auto">
                    <div className="bg-gray-100 border rounded-lg overflow-hidden relative w-full" style={{ aspectRatio: cameraAspectRatio }}>
                      <video 
                        ref={videoRef} 
                        className="w-full h-full"
                        autoPlay 
                        playsInline
                        onLoadedMetadata={(e) => {
                          const v = e.currentTarget;
                          if (v.videoWidth && v.videoHeight) setCameraAspectRatio(`${v.videoWidth}/${v.videoHeight}`);
                        }}
                      ></video>
                    </div>
                    <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                      <p className="text-sm">
                        <span className="font-medium">Instructions: </span>
                        {phonePartTypes.find(p => p.id === currentPart)?.instructions}
                      </p>
                    </div>
                    <div className="flex justify-between mt-4">
                      <Button variant="outline" onClick={stopCamera}>
                        Annuler
                      </Button>
                      <Button onClick={capturePhoto}>
                        <Camera className="mr-2 h-4 w-4" />
                        Prendre la photo
                      </Button>
                    </div>
                  </div>
                  <canvas ref={canvasRef} className="hidden"></canvas>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <>
            {/* Panneau de capture de photos */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center">
                  <Camera className="mr-2 h-5 w-5" />
                  Prendre les photos
                </CardTitle>
                <p className="text-sm text-gray-500 mt-1">
                  Prenez les 5 photos requises pour évaluer l'état esthétique de l'appareil.
                </p>
              </CardHeader>
              <CardContent>
                <div className="flex mb-3 items-center">
                  <Progress value={uploadProgress} className="h-2 flex-1 mr-2" />
                  <span className="text-sm font-medium">{Math.round(uploadProgress)}%</span>
                </div>
                
                <div className="space-y-3">
                  {phonePartTypes.map((part) => (
                    <div key={part.id} className="border rounded-lg overflow-hidden">
                      <div className="flex items-start p-3 bg-gray-50 border-b">
                        <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                          {part.icon}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-medium">{part.title}</h3>
                          <p className="text-xs text-gray-500">{part.description}</p>
                        </div>
                        {selectedFiles[part.id] && (
                          <Badge variant="default" className="ml-2 bg-green-500">
                            <Check className="h-3 w-3 mr-1" /> OK
                          </Badge>
                        )}
                      </div>
                      
                      {selectedFiles[part.id] ? (
                        <div className="p-3">
                          <div className="relative aspect-video rounded-md overflow-hidden bg-gray-100 border">
                            <img 
                              src={URL.createObjectURL(selectedFiles[part.id] as File)} 
                              alt={`Photo ${part.title}`}
                              className="w-full h-full object-cover"
                            />
                            <Button 
                              variant="destructive" 
                              size="sm"
                              className="absolute bottom-2 right-2"
                              onClick={() => handleFileChange(part.id, null)}
                            >
                              Reprendre
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3">
                          <div className="grid grid-cols-2 gap-2">
                            <Button 
                              onClick={() => startCamera(part.id)}
                              className="w-full"
                              variant="outline"
                            >
                              <Camera className="mr-2 h-4 w-4" />
                              Caméra
                            </Button>
                            <Button 
                              onClick={() => useExternalCamera(part.id)}
                              className="w-full"
                              variant="outline"
                            >
                              <Upload className="mr-2 h-4 w-4" />
                              Importer
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
              <CardFooter>
                <Button 
                  className="w-full"
                  disabled={!allPhotosUploaded || isUploading}
                  onClick={handleGradingSubmit}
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

            {/* Panneau de résultats */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center">
                  <ImageIcon className="mr-2 h-5 w-5" />
                  Résultats d'analyse
                </CardTitle>
              </CardHeader>
              <CardContent>
                {gradingResults ? (
                  <div>
                    <div className="flex flex-col items-center mb-6 bg-gray-50 p-4 rounded-lg border">
                      <h3 className="text-xl font-bold">État général: {gradingResults.grade}</h3>
                      <div className="flex items-center my-2">
                        <div className="flex-1">
                          <Progress value={gradingResults.totalScore} className="h-2" />
                        </div>
                        <span className="ml-3 font-semibold">{gradingResults.totalScore}/100</span>
                      </div>
                      <Badge className={`px-2 py-1 ${getGradeColor(gradingResults.grade)}`}>
                        Excellent
                      </Badge>
                    </div>
                    
                    <div className="space-y-3">
                      {Object.keys(gradingResults.results).map((partId) => {
                        const part = phonePartTypes.find(p => p.id === partId);
                        const result = gradingResults.results[partId];
                        return (
                          <div key={partId} className="border rounded-md overflow-hidden">
                            <div className="bg-gray-50 p-2 flex items-center justify-between border-b">
                              <div className="flex items-center">
                                <span className="mr-2">{part?.icon}</span>
                                <span className="font-medium">{part?.title}</span>
                              </div>
                              <Badge className={getGradeColor(result.grade)}>
                                {result.grade}
                              </Badge>
                            </div>
                            <div className="p-3">
                              <div className="flex items-center mb-2">
                                <span className="text-sm flex-1">Score:</span>
                                <span className="font-semibold">{result.score}/100</span>
                              </div>
                              <Progress value={result.score} className="h-1.5 mb-3" />
                              <p className="text-sm text-gray-700">{result.details}</p>
                              
                              {/* Affichage des défauts détectés */}
                              {result.defects && result.defects.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {result.defects.map((defect: string, idx: number) => (
                                    <Badge key={idx} variant="secondary" className="text-xs">
                                      {defect}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                              
                              <div className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3 text-sm">
                                <div className="flex flex-col">
                                  <span className="font-medium text-gray-700 mb-1">Détail des rayures: </span>
                                  <div className="pl-2">
                                    {result.microScratches !== undefined && (
                                      <div className="text-xs mb-1">
                                        <span className="mr-1">Micro-rayures:</span>
                                        <Badge variant={result.microScratches > 0 ? "secondary" : "outline"} className="text-xs">
                                          {result.microScratches > 0 ? `${result.microScratches} ${result.microScratches === 1 ? 'détectée' : 'détectées'}` : 'Aucune'}
                                        </Badge>
                                      </div>
                                    )}
                                    {result.normalScratches !== undefined && (
                                      <div className="text-xs">
                                        <span className="mr-1">Rayures visibles:</span>
                                        <Badge variant={result.normalScratches > 0 ? "destructive" : "outline"} className="text-xs">
                                          {result.normalScratches > 0 ? `${result.normalScratches} ${result.normalScratches === 1 ? 'détectée' : 'détectées'}` : 'Aucune'}
                                        </Badge>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex flex-col space-y-1">
                                  <div>
                                    <span className="font-medium text-gray-700">Saleté: </span>
                                    <Badge variant={result.hasDirt ? "destructive" : "outline"} className="text-xs">
                                      {result.hasDirt ? 'Présente' : 'Non'}
                                    </Badge>
                                  </div>
                                  
                                  {partId === 'back' && result.hasOxidation !== undefined && (
                                    <div>
                                      <span className="font-medium text-gray-700">Oxydation: </span>
                                      <Badge variant={result.hasOxidation ? "destructive" : "outline"} className="text-xs">
                                        {result.hasOxidation ? 'Détectée' : 'Non'}
                                      </Badge>
                                    </div>
                                  )}
                                  
                                  {partId === 'back' && result.hasCameraScratches !== undefined && (
                                    <div>
                                      <span className="font-medium text-gray-700">Rayures caméras: </span>
                                      <Badge variant={result.hasCameraScratches ? "destructive" : "outline"} className="text-xs">
                                        {result.hasCameraScratches ? 'Détectées' : 'Non'}
                                      </Badge>
                                    </div>
                                  )}
                                </div>
                                {partId === 'screen' && (
                                  <div className="col-span-2">
                                    <span className="font-medium text-gray-700">Film protecteur: </span>
                                    <Badge variant="outline" className={`text-xs ${result.hasProtector ? 'bg-blue-50' : ''}`}>
                                      {result.hasProtector ? 'Détecté' : 'Aucun'}
                                    </Badge>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    
                    <div className="mt-4 flex justify-between">
                      <Button variant="outline" onClick={() => setGradingResults(null)}>
                        Nouvelle analyse
                      </Button>
                      <Button variant="default">
                        Télécharger le rapport
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    <div className="rounded-full bg-gray-100 p-6 mx-auto w-20 h-20 flex items-center justify-center mb-4">
                      <ImageIcon className="h-8 w-8 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-medium mb-2">Aucun résultat d'analyse</h3>
                    <p className="text-gray-500 text-sm mb-6">
                      Prenez les 5 photos requises et lancez l'analyse pour visualiser les résultats d'évaluation.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}