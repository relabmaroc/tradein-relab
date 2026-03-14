import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Play,
  Square as Stop,
  Video as VideoIcon,
  CheckCircle,
  XCircle,
  RefreshCw,
  Smartphone,
  AlertTriangle,
  Loader2,
  X,
  Upload
} from "lucide-react";

interface DiagnosticVideoCaptureProps {
  tradeInId: number;
  onComplete: (diagnosticData: any) => void;
}

export default function DiagnosticVideoCapture({ tradeInId, onComplete }: DiagnosticVideoCaptureProps) {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [diagnosticCode, setDiagnosticCode] = useState<string>("");
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedChunks, setRecordedChunks] = useState<BlobPart[]>([]);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('4/3');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>("");
  const [processingProgress, setProcessingProgress] = useState(0);
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [externalAppUrl, setExternalAppUrl] = useState<string>("");
  const [qrCode, setQrCode] = useState<string>("");

  // Générer un nouveau code pour l'application externe
  const generateNewCode = async () => {
    setIsGeneratingCode(true);
    try {
      const response = await apiRequest("POST", `/api/trade-ins/${tradeInId}/generate-diagnostic-code`);
      const data = await response.json();
      
      // Mise à jour avec la nouvelle structure API
      setDiagnosticCode(data.diagnosticCode);
      
      // Définir l'URL de l'app externe (dans un environnement réel, cela serait configuré)
      setExternalAppUrl("https://diagnostic-app.tradein-example.com/download");
      
      // Dans un environnement réel, le QR code serait généré par l'API
      // Pour l'instant, nous utilisons une URL fictive
      // En production, utiliser une bibliothèque comme qrcode.js pour générer un QR code
      // en utilisant l'URL avec le code de diagnostic
      // setQrCode(data.qrCode);
      
      // Démarrer le polling pour vérifier les résultats toutes les 3 secondes
      // Cette fonction récupère périodiquement les résultats de diagnostic
      if (data.diagnosticCode) {
        startPollingResults(data.diagnosticCode);
      }
      
      toast({
        title: "Code généré avec succès",
        description: "Utilisez ce code dans l'application de diagnostic externe. Il expire dans 10 minutes.",
      });
    } catch (error) {
      console.error("Erreur lors de la génération du code:", error);
      toast({
        title: "Erreur",
        description: "Impossible de générer un code de diagnostic.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingCode(false);
    }
  };

  // Démarrer le polling pour les résultats
  const startPollingResults = (code: string) => {
    const interval = setInterval(async () => {
      try {
        // Utiliser notre nouvel endpoint pour récupérer les résultats de diagnostic
        const response = await apiRequest("GET", `/api/trade-ins/${tradeInId}/diagnostics`);
        const data = await response.json();
        
        if (data && data.testResults && data.testResults.length > 0) {
          setTestResults(data.testResults);
          setProcessingProgress(calculateProgress(data.testResults));
          
          // Si tous les tests sont terminés (plus aucun en "pending")
          const pending = data.testResults.filter((test: any) => test.status === "pending");
          if (pending.length === 0) {
            clearInterval(interval);
            setProcessingStatus("completed");
            
            // Mettre à jour le score de diagnostic sur le trade-in
            if (data.score !== undefined) {
              try {
                await apiRequest("PATCH", `/api/trade-ins/${tradeInId}`, {
                  diagnosticScore: data.score
                });
              } catch (updateError) {
                console.error("Erreur lors de la mise à jour du score de diagnostic:", updateError);
              }
            }
            
            // Appeler le callback avec les résultats
            onComplete(data);
          }
        }
      } catch (error) {
        console.error("Erreur lors de la récupération des résultats du diagnostic:", error);
      }
    }, 3000);

    // Nettoyer l'intervalle lors du démontage du composant
    return () => clearInterval(interval);
  };

  // Calculer le pourcentage de progression des tests
  const calculateProgress = (tests: any[]) => {
    if (!tests || tests.length === 0) return 0;
    
    const completed = tests.filter(test => test.status === "success" || test.status === "failure").length;
    return Math.round((completed / tests.length) * 100);
  };

  // Option alternative: Enregistrer la vidéo directement depuis l'application
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: true,
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      
      const options = { mimeType: "video/webm;codecs=vp9,opus" };
      mediaRecorderRef.current = new MediaRecorder(stream, options);
      
      const chunks: BlobPart[] = [];
      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.push(e.data);
        }
      };
      
      mediaRecorderRef.current.onstop = () => {
        setRecordedChunks(chunks);
        setIsRecording(false);
        setCountdown(null);
        
        if (videoRef.current) {
          const tracks = (videoRef.current.srcObject as MediaStream)?.getTracks();
          tracks?.forEach(track => track.stop());
          videoRef.current.srcObject = null;
        }
      };
      
      // Démarrer avec un compte à rebours de 3 secondes
      setCountdown(3);
      const countdownInterval = setInterval(() => {
        setCountdown((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            clearInterval(countdownInterval);
            mediaRecorderRef.current?.start();
            setIsRecording(true);
            return null;
          }
          return prev - 1;
        });
      }, 1000);
      
    } catch (error) {
      console.error("Erreur d'accès à la caméra:", error);
      toast({
        title: "Erreur caméra",
        description: "Impossible d'accéder à la caméra. Vérifiez les permissions.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  };

  const uploadRecording = async () => {
    if (recordedChunks.length === 0) return;
    
    setIsUploading(true);
    setProcessingStatus("uploading");
    setProcessingProgress(0);
    
    try {
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      const formData = new FormData();
      formData.append("video", blob, `diagnostic-${tradeInId}.webm`);
      
      // Ajouter le code de diagnostic si disponible
      if (diagnosticCode) {
        formData.append("diagnosticCode", diagnosticCode);
      }
      
      // Simuler la progression pendant l'upload
      const uploadInterval = setInterval(() => {
        setProcessingProgress((prev) => {
          if (prev >= 95) {
            clearInterval(uploadInterval);
            return 95;
          }
          return prev + 5;
        });
      }, 500);
      
      // Utiliser le nouvel endpoint d'analyse vidéo
      const response = await apiRequest("POST", `/api/trade-ins/${tradeInId}/analyze-video`, formData, true);
      clearInterval(uploadInterval);
      
      const data = await response.json();
      setProcessingProgress(100);
      setProcessingStatus("processing");
      setTestResults(data.testResults || []);
      
      // Si l'analyse est déjà terminée (simulation en mode démo)
      if (data.testResults && data.testResults.length > 0) {
        const pendingTests = data.testResults.filter((test: any) => test.status === "pending");
        if (pendingTests.length === 0) {
          setProcessingStatus("completed");
          onComplete(data);
        } else {
          // Sinon, démarrer le polling des résultats pour suivre la progression
          startPollingResults(diagnosticCode);
        }
      }
      
      toast({
        title: "Vidéo envoyée",
        description: "Votre vidéo a été téléchargée et est en cours d'analyse.",
      });
    } catch (error) {
      console.error("Erreur lors de l'envoi de la vidéo:", error);
      toast({
        title: "Erreur lors de l'envoi",
        description: "Impossible d'envoyer la vidéo. Veuillez réessayer.",
        variant: "destructive",
      });
      setProcessingStatus("");
    } finally {
      setIsUploading(false);
    }
  };

  // Annuler l'enregistrement actuel
  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
    
    setRecordedChunks([]);
    
    if (videoRef.current) {
      const tracks = (videoRef.current.srcObject as MediaStream)?.getTracks();
      tracks?.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Smartphone className="mr-2 h-5 w-5" />
            Diagnostic de l'appareil
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div className="bg-muted/50 rounded-lg p-4">
              <h3 className="font-medium text-lg mb-2">Connexion avec l'application externe</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Utilisez notre application de diagnostic pour évaluer automatiquement l'état de votre appareil.
              </p>
              
              {!diagnosticCode ? (
                <Button onClick={generateNewCode} disabled={isGeneratingCode}>
                  {isGeneratingCode ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Génération du code...
                    </>
                  ) : (
                    <>
                      <Smartphone className="mr-2 h-4 w-4" />
                      Générer un code de diagnostic
                    </>
                  )}
                </Button>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-col items-center">
                    {qrCode && (
                      <div className="mb-4">
                        <img 
                          src={`data:image/png;base64,${qrCode}`} 
                          alt="QR Code pour l'application" 
                          className="w-32 h-32"
                        />
                      </div>
                    )}
                    <div className="text-center mb-4">
                      <Label className="block mb-1 text-center">Code de diagnostic</Label>
                      <div className="text-2xl font-bold tracking-widest">{diagnosticCode}</div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Ce code expirera dans 10 minutes
                      </p>
                    </div>
                    <div className="text-center space-y-2">
                      <p className="text-sm">
                        Scannez le QR code ou entrez le code manuellement dans 
                        l'application de diagnostic.
                      </p>
                      {externalAppUrl && (
                        <Button variant="outline" size="sm" className="mt-2" onClick={() => window.open(externalAppUrl, '_blank')}>
                          Télécharger l'application
                        </Button>
                      )}
                    </div>
                  </div>
                  
                  {(processingStatus === "processing" || testResults.length > 0) && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between mb-2">
                        <Label>Progression du diagnostic</Label>
                        <span className="text-sm">{processingProgress}%</span>
                      </div>
                      <Progress value={processingProgress} className="h-2" />
                      
                      <div className="mt-4 space-y-2">
                        {testResults.map((test, index) => (
                          <div key={index} className="flex items-center justify-between text-sm">
                            <span>{test.name}</span>
                            <Badge variant={
                              test.status === "success" ? "outline" : 
                              test.status === "failure" ? "destructive" : 
                              "outline"
                            } className={test.status === "success" ? "bg-green-100 text-green-800 hover:bg-green-200" : ""}>
                              {test.status === "pending" && <RefreshCw className="mr-1 h-3 w-3 animate-spin" />}
                              {test.status === "success" && <CheckCircle className="mr-1 h-3 w-3" />}
                              {test.status === "failure" && <XCircle className="mr-1 h-3 w-3" />}
                              {test.status === "pending" ? "En cours" : 
                               test.status === "success" ? "Réussi" : "Échec"}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <Button 
                    variant="outline" 
                    onClick={generateNewCode} 
                    className="w-full mt-4"
                    disabled={isGeneratingCode}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Générer un nouveau code
                  </Button>
                </div>
              )}
            </div>
            
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-muted" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Ou</span>
              </div>
            </div>
            
            <div className="bg-muted/50 rounded-lg p-4">
              <h3 className="font-medium text-lg mb-2">Capture vidéo manuelle</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Enregistrez directement une vidéo de test de votre appareil.
              </p>
              
              <div className="space-y-4">
                {recordedChunks.length === 0 ? (
                  <div className="relative border rounded-lg overflow-hidden bg-muted flex items-center justify-center w-full" style={{ aspectRatio: cameraAspectRatio }}>
                    {countdown !== null ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
                        <div className="text-6xl font-bold">{countdown}</div>
                      </div>
                    ) : null}
                    
                    <video 
                      ref={videoRef} 
                      autoPlay playsInline muted 
                      className="absolute inset-0 w-full h-full"
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        if (v.videoWidth && v.videoHeight) setCameraAspectRatio(`${v.videoWidth}/${v.videoHeight}`);
                      }}
                    />
                    
                    {!videoRef.current?.srcObject && !isRecording && (
                      <div className="text-center p-4">
                        <VideoIcon className="mx-auto h-12 w-12 text-muted-foreground" />
                        <p className="mt-2 text-sm text-muted-foreground">
                          Cliquez sur "Démarrer l'enregistrement" pour commencer
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="border rounded-lg overflow-hidden aspect-video bg-muted">
                    <video 
                      src={URL.createObjectURL(new Blob(recordedChunks, { type: "video/webm" }))} 
                      controls 
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                
                <div className="flex flex-wrap gap-2">
                  {!isRecording && recordedChunks.length === 0 ? (
                    <Button onClick={startRecording} className="flex-1">
                      <Play className="mr-2 h-4 w-4" />
                      Démarrer l'enregistrement
                    </Button>
                  ) : isRecording ? (
                    <div className="flex gap-2 w-full">
                      <Button variant="destructive" onClick={stopRecording} className="flex-1">
                        <Stop className="mr-2 h-4 w-4" />
                        Arrêter
                      </Button>
                      <Button variant="outline" onClick={cancelRecording}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2 w-full">
                      <Button onClick={uploadRecording} className="flex-1" disabled={isUploading}>
                        {isUploading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Envoi en cours...
                          </>
                        ) : (
                          <>
                            <Upload className="mr-2 h-4 w-4" />
                            Envoyer pour analyse
                          </>
                        )}
                      </Button>
                      <Button variant="outline" onClick={() => setRecordedChunks([])}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Recommencer
                      </Button>
                    </div>
                  )}
                </div>
                
                {processingStatus === "uploading" && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label>Progrès de l'envoi</Label>
                      <span className="text-sm">{processingProgress}%</span>
                    </div>
                    <Progress value={processingProgress} className="h-2" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="bg-muted/30 border-t">
          <div className="text-sm text-muted-foreground flex items-start">
            <AlertTriangle className="h-4 w-4 mr-2 flex-shrink-0 mt-0.5" />
            <span>
              Le diagnostic ne remplace pas l'inspection physique de l'appareil. Certains défauts peuvent 
              ne pas être détectés par l'application.
            </span>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}