import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { 
  Camera,
  CheckCircle2,
  XCircle,
  Monitor,
  Volume2,
  Smartphone,
  Wifi,
  Bluetooth,
  Vibrate,
  RotateCcw
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type TestResult = {
  name: string;
  status: "pending" | "success" | "failure";
  timestamp?: string;
  details?: string;
};

type DiagnosticData = {
  deviceId?: string;
  results: TestResult[];
  videoBlob?: Blob;
  completedAt?: string;
};

export default function DeviceTestCapture() {
  const [activeTab, setActiveTab] = useState("camera");
  const [isRecording, setIsRecording] = useState(false);
  const [cameraAspectRatio, setCameraAspectRatio] = useState<string>('4/3');
  const [testInProgress, setTestInProgress] = useState(false);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [deviceConnectionCode, setDeviceConnectionCode] = useState("");
  const [connectedDevice, setConnectedDevice] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  
  const { toast } = useToast();

  // Tests disponibles
  const availableTests = [
    { id: "screen", name: "Écran", icon: Monitor },
    { id: "audio", name: "Audio", icon: Volume2 },
    { id: "touchscreen", name: "Tactile", icon: Smartphone },
    { id: "wifi", name: "WiFi", icon: Wifi },
    { id: "bluetooth", name: "Bluetooth", icon: Bluetooth },
    { id: "vibration", name: "Vibration", icon: Vibrate }
  ];

  // Initialisation des résultats de tests
  useEffect(() => {
    setTestResults(
      availableTests.map(test => ({
        name: test.name,
        status: "pending"
      }))
    );
  }, []);

  // Gestion de la connexion au dispositif DeviceDiagnostics
  const connectToDevice = () => {
    if (!deviceConnectionCode) {
      toast({
        title: "Erreur de connexion",
        description: "Veuillez entrer un code de connexion valide",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Connexion en cours...",
      description: "Tentative de connexion à l'appareil"
    });

    // Simulation de connexion (à remplacer par une vraie API)
    setTimeout(() => {
      setConnectedDevice(`Appareil #${deviceConnectionCode}`);
      toast({
        title: "Connexion réussie",
        description: `Connecté à l'appareil #${deviceConnectionCode}`,
        variant: "default"
      });
    }, 1500);
  };

  // Démarrage de la caméra
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "environment" }, 
        audio: true 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      
      // Configuration du MediaRecorder pour l'enregistrement
      const mediaRecorder = new MediaRecorder(stream);
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: "video/webm"
        });
        
        // Envoyer les données de diagnostic au serveur
        const diagnosticData: DiagnosticData = {
          deviceId: connectedDevice || undefined,
          results: testResults,
          videoBlob: blob,
          completedAt: new Date().toISOString()
        };
        
        sendDiagnosticData(diagnosticData);
        recordedChunksRef.current = [];
      };
      
      mediaRecorderRef.current = mediaRecorder;
      
    } catch (error) {
      console.error("Erreur d'accès à la caméra:", error);
      toast({
        title: "Erreur d'accès à la caméra",
        description: "Impossible d'accéder à la caméra. Vérifiez les permissions.",
        variant: "destructive"
      });
    }
  };

  // Lance l'enregistrement vidéo et les tests
  const startRecordingAndTests = () => {
    if (!connectedDevice) {
      toast({
        title: "Appareil non connecté",
        description: "Veuillez d'abord connecter un appareil",
        variant: "destructive"
      });
      return;
    }
    
    // Réinitialiser les résultats
    setTestResults(availableTests.map(test => ({
      name: test.name,
      status: "pending"
    })));
    
    // Démarrer l'enregistrement
    if (mediaRecorderRef.current) {
      recordedChunksRef.current = [];
      mediaRecorderRef.current.start();
      setIsRecording(true);
      setTestInProgress(true);
      
      toast({
        title: "Tests démarrés",
        description: "Capture vidéo et tests en cours..."
      });
      
      // Simuler les résultats des tests (à remplacer par l'intégration réelle)
      simulateTestResults();
    }
  };

  // Arrête l'enregistrement et finalise les tests
  const stopRecordingAndTests = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setTestInProgress(false);
      
      toast({
        title: "Tests terminés",
        description: "Résultats enregistrés avec succès"
      });
    }
  };

  // Simulation des résultats de test (à remplacer par l'API réelle)
  const simulateTestResults = () => {
    const testTimeout = 12000; // 12 secondes de test
    const intervalTime = testTimeout / availableTests.length;
    
    availableTests.forEach((test, index) => {
      setTimeout(() => {
        setTestResults(prev => {
          const newResults = [...prev];
          newResults[index] = {
            ...newResults[index],
            status: Math.random() > 0.2 ? "success" : "failure",
            timestamp: new Date().toISOString(),
            details: Math.random() > 0.2 ? 
              "Test passé avec succès" : 
              "Problème détecté. Vérification requise."
          };
          return newResults;
        });
        
        // Si c'est le dernier test, arrêter l'enregistrement
        if (index === availableTests.length - 1) {
          setTimeout(() => {
            stopRecordingAndTests();
          }, 1000);
        }
      }, intervalTime * (index + 1));
    });
  };

  // Envoi des données de diagnostic au serveur
  const sendDiagnosticData = async (data: DiagnosticData) => {
    try {
      const formData = new FormData();
      
      // Ajouter la vidéo si disponible
      if (data.videoBlob) {
        formData.append("video", data.videoBlob, "diagnostic-video.webm");
      }
      
      // Ajouter les résultats de test
      formData.append("results", JSON.stringify(data.results));
      formData.append("deviceId", data.deviceId || "unknown");
      formData.append("timestamp", data.completedAt || new Date().toISOString());
      
      // Envoyer au serveur (API à implémenter)
      // const response = await fetch("/api/trade-ins/device-diagnostics", {
      //   method: "POST",
      //   body: formData,
      // });
      
      // if (!response.ok) {
      //   throw new Error("Échec de l'envoi des données de diagnostic");
      // }
      
      // const result = await response.json();
      
      // Simuler une réponse réussie
      toast({
        title: "Vérification terminée",
        description: "Les résultats de diagnostic ont été enregistrés",
      });
      
    } catch (error) {
      console.error("Erreur lors de l'envoi des données:", error);
      toast({
        title: "Erreur de transmission",
        description: "Impossible d'envoyer les données de diagnostic",
        variant: "destructive"
      });
    }
  };

  // Initialisation de la caméra au chargement du composant
  useEffect(() => {
    startCamera();
    
    // Nettoyage lors du démontage
    return () => {
      if (mediaRecorderRef.current && isRecording) {
        mediaRecorderRef.current.stop();
      }
      
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Vérification des fonctionnalités</span>
          {connectedDevice && (
            <span className="text-sm font-normal text-green-600 flex items-center">
              <CheckCircle2 className="w-4 h-4 mr-1" />
              {connectedDevice}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      
      <CardContent>
        <Tabs defaultValue="camera" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-2 mb-4">
            <TabsTrigger value="camera" disabled={isRecording}>
              <Camera className="w-4 h-4 mr-2" />
              Capture
            </TabsTrigger>
            <TabsTrigger value="results" disabled={isRecording}>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Résultats
            </TabsTrigger>
          </TabsList>
          
          {/* Tab de capture vidéo */}
          <TabsContent value="camera" className="space-y-4">
            {!connectedDevice ? (
              <div className="space-y-4">
                <div className="text-center p-4 border rounded-md bg-gray-50">
                  <p className="text-sm text-gray-600 mb-2">
                    Connectez votre appareil à tester en saisissant le code affiché sur DeviceDiagnostics
                  </p>
                  <div className="flex space-x-2">
                    <Input 
                      placeholder="Code de connexion" 
                      value={deviceConnectionCode} 
                      onChange={(e) => setDeviceConnectionCode(e.target.value)} 
                    />
                    <Button onClick={connectToDevice}>Connecter</Button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="relative bg-black rounded-md overflow-hidden w-full" style={{ aspectRatio: cameraAspectRatio }}>
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted 
                    className="w-full h-full"
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (v.videoWidth && v.videoHeight) setCameraAspectRatio(`${v.videoWidth}/${v.videoHeight}`);
                    }}
                  />
                  
                  {isRecording && (
                    <div className="absolute top-2 right-2 bg-red-600 text-white px-2 py-1 rounded-md text-xs flex items-center">
                      <span className="animate-pulse mr-1">●</span>
                      REC
                    </div>
                  )}
                </div>
                
                <div className="flex justify-center">
                  {!isRecording ? (
                    <Button onClick={startRecordingAndTests} disabled={testInProgress}>
                      <Camera className="w-4 h-4 mr-2" />
                      Démarrer la vérification
                    </Button>
                  ) : (
                    <Button 
                      variant="destructive" 
                      onClick={stopRecordingAndTests}
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Arrêter la capture
                    </Button>
                  )}
                </div>
                
                {isRecording && (
                  <div className="border rounded-md p-3 bg-gray-50">
                    <h3 className="text-sm font-medium mb-2">Tests en cours:</h3>
                    <div className="grid grid-cols-3 gap-2">
                      {testResults.map((result, index) => (
                        <div 
                          key={index}
                          className={`p-2 rounded-md flex flex-col items-center justify-center text-center
                            ${result.status === "pending" ? "bg-gray-100" : 
                              result.status === "success" ? "bg-green-50" : "bg-red-50"}`}
                        >
                          {(() => {
                            const TestIcon = availableTests[index].icon;
                            return <TestIcon className={`w-6 h-6 mb-1 
                              ${result.status === "pending" ? "text-gray-400" : 
                                result.status === "success" ? "text-green-600" : "text-red-600"}`} />;
                          })()}
                          <span className="text-xs">{result.name}</span>
                          {result.status !== "pending" && (
                            <span>
                              {result.status === "success" ? (
                                <CheckCircle2 className="w-4 h-4 text-green-600" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-600" />
                              )}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </TabsContent>
          
          {/* Tab de résultats */}
          <TabsContent value="results">
            <div className="space-y-4">
              <div className="border rounded-md p-4">
                <h3 className="font-medium mb-3">Résultats des vérifications</h3>
                
                {testResults.some(test => test.status !== "pending") ? (
                  <div className="space-y-3">
                    {testResults.map((result, index) => (
                      <div 
                        key={index}
                        className={`p-3 rounded-md flex items-center justify-between
                          ${result.status === "pending" ? "bg-gray-100" : 
                            result.status === "success" ? "bg-green-50" : "bg-red-50"}`}
                      >
                        <div className="flex items-center">
                          {(() => {
                            const TestIcon = availableTests[index].icon;
                            return <TestIcon className="w-5 h-5 mr-2" />;
                          })()}
                          <div>
                            <span className="font-medium">{result.name}</span>
                            {result.details && (
                              <p className="text-xs text-gray-600 mt-1">{result.details}</p>
                            )}
                          </div>
                        </div>
                        
                        <span>
                          {result.status === "pending" ? (
                            <span className="text-sm text-gray-500">En attente</span>
                          ) : result.status === "success" ? (
                            <CheckCircle2 className="w-5 h-5 text-green-600" />
                          ) : (
                            <XCircle className="w-5 h-5 text-red-600" />
                          )}
                        </span>
                      </div>
                    ))}
                    
                    <div className="flex justify-between mt-4">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setActiveTab("camera");
                          setIsRecording(false);
                          setTestInProgress(false);
                        }}
                      >
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Nouveau test
                      </Button>
                      
                      <Button>
                        Ajouter aux résultats d'évaluation
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>Aucun test n'a encore été effectué</p>
                    <Button 
                      variant="outline" 
                      className="mt-2"
                      onClick={() => setActiveTab("camera")}
                    >
                      Démarrer un test
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}