import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { 
  Smartphone, 
  Camera, 
  Battery, 
  HardDrive, 
  Shield, 
  Upload, 
  RefreshCw,
  Loader2
} from 'lucide-react';

interface DeviceInfo {
  model: string;
  serial: string;
  imei: string;
  ios: string;
  production?: string;
}

interface BatteryStatus {
  level: number;
  health: string;
  cycles: number;
  status: string;
}

interface StorageInfo {
  total: string;
  available: string;
  used: string;
  percentage: number;
}

interface SecurityStatus {
  icloudLock: string;
  findMyIphone: string;
  carrierLock: string;
}

interface ComponentAuthenticityType {
  display: string;
  frontCamera: string;
  rearCamera: string;
  battery: string;
}

interface TechnicalAnalysisResult {
  deviceInfo: DeviceInfo;
  batteryStatus: BatteryStatus;
  storageInfo: StorageInfo;
  securityStatus: SecurityStatus;
  componentAuthenticity: ComponentAuthenticityType;
}

export default function TechnicalAnalysis() {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<TechnicalAnalysisResult | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Fonction pour démarrer la caméra
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraActive(true);
      }
    } catch (error) {
      console.error('Erreur lors de l\'accès à la caméra:', error);
      toast({
        title: 'Accès refusé',
        description: 'Veuillez autoriser l\'accès à la caméra ou utiliser une image existante.',
        variant: 'destructive',
      });
    }
  };

  // Fonction pour arrêter la caméra
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsCameraActive(false);
    }
  };

  // Fonction pour prendre une photo
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setPhotoPreview(dataUrl);
        
        // Arrêter la caméra après la capture
        stopCamera();
        
        // Lancer l'analyse automatiquement
        analyzeDeviceInfo(dataUrl);
      }
    }
  };

  // Fonction pour gérer l'upload d'une image
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        setPhotoPreview(dataUrl);
        analyzeDeviceInfo(dataUrl);
      };
      reader.readAsDataURL(file);
    }
  };

  // Fonction pour analyser l'image et extraire les informations du téléphone
  const analyzeDeviceInfo = async (imageDataUrl: string) => {
    setIsAnalyzing(true);
    
    try {
      // Dans une version réelle, vous enverriez l'image à votre API pour analyse
      // Pour cette démo, nous simulons un résultat
      
      // Simuler un délai d'analyse
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Données simulées basées sur l'image d'exemple
      const mockResult: TechnicalAnalysisResult = {
        deviceInfo: {
          model: "iPhone14,2",
          serial: "J7X9V7N7TL",
          imei: "350060428843544",
          ios: "18.3.2"
        },
        batteryStatus: {
          level: 52,
          health: "Unknown",
          cycles: 0,
          status: "Charging"
        },
        storageInfo: {
          total: "128.0 GB",
          available: "102.4 GB",
          used: "25.6 GB",
          percentage: 20
        },
        securityStatus: {
          icloudLock: "Unlocked",
          findMyIphone: "Disabled",
          carrierLock: "Unlocked"
        },
        componentAuthenticity: {
          display: "Original",
          frontCamera: "Original",
          rearCamera: "Original",
          battery: "Non-Original"
        }
      };
      
      setAnalysisResult(mockResult);
      
      toast({
        title: "Analyse terminée",
        description: "Les informations de l'appareil ont été extraites avec succès.",
      });
      
    } catch (error) {
      console.error('Erreur lors de l\'analyse:', error);
      toast({
        title: "Erreur d'analyse",
        description: "Impossible d'extraire les informations de l'appareil.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setPhotoPreview(null);
    setAnalysisResult(null);
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Analyse Technique</h1>
        <p className="text-gray-500">Extrayez les informations techniques de l'appareil</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Colonne gauche: Capture photo */}
        <Card>
          <CardHeader>
            <CardTitle>Capture de l'écran</CardTitle>
            <CardDescription>
              Prenez une photo de l'écran de diagnostic du téléphone
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!photoPreview ? (
              <div>
                {isCameraActive ? (
                  <div className="relative">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full h-80 object-cover border rounded-md bg-black"
                    />
                    <div className="mt-4 flex justify-between">
                      <Button variant="outline" onClick={stopCamera}>
                        Annuler
                      </Button>
                      <Button onClick={capturePhoto}>
                        Capturer
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center flex flex-col items-center justify-center h-80 hover:bg-gray-50 transition-colors">
                    <Camera className="h-10 w-10 text-gray-400 mb-4" />
                    <p className="text-sm text-gray-500 mb-4">Prenez une photo de l'écran des informations techniques</p>
                    <div className="flex gap-4">
                      <Button variant="outline" onClick={startCamera}>
                        <Camera className="mr-2 h-4 w-4" />
                        Utiliser la caméra
                      </Button>
                      <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                        <Upload className="mr-2 h-4 w-4" />
                        Importer une image
                      </Button>
                      <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept="image/*"
                        onChange={handleFileChange}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="border rounded-md overflow-hidden">
                  <img 
                    src={photoPreview} 
                    alt="Phone diagnostic screen" 
                    className="w-full h-80 object-contain" 
                  />
                </div>
                <div className="mt-4 flex justify-between">
                  <Button variant="outline" onClick={handleReset}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Nouvelle photo
                  </Button>
                  <Button
                    onClick={() => analyzeDeviceInfo(photoPreview)}
                    disabled={isAnalyzing}
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 
                        Analyse en cours...
                      </>
                    ) : (
                      'Réanalyser'
                    )}
                  </Button>
                </div>
              </div>
            )}
            
            <canvas ref={canvasRef} className="hidden" />
          </CardContent>
        </Card>
        
        {/* Colonne droite: Résultats d'analyse */}
        <div className="space-y-6">
          {isAnalyzing ? (
            <Card>
              <CardContent className="py-10">
                <div className="flex flex-col items-center justify-center">
                  <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
                  <p className="text-center text-gray-500">Analyse en cours...</p>
                  <p className="text-center text-xs text-gray-400 mt-2">
                    Extraction des informations techniques de l'appareil
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : analysisResult ? (
            <>
              {/* Informations de l'appareil */}
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-lg flex items-center">
                      <Smartphone className="h-5 w-5 mr-2 text-blue-500" />
                      {analysisResult.deviceInfo.model}
                    </CardTitle>
                    <div className="text-sm text-gray-500">
                      iOS {analysisResult.deviceInfo.ios}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Modèle</span>
                      <span className="col-span-2 font-medium">{analysisResult.deviceInfo.model}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Numéro de série</span>
                      <span className="col-span-2 font-medium">{analysisResult.deviceInfo.serial}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">IMEI</span>
                      <span className="col-span-2 font-medium">{analysisResult.deviceInfo.imei}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Version iOS</span>
                      <span className="col-span-2 font-medium">{analysisResult.deviceInfo.ios}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* État de la batterie */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <Battery className="h-5 w-5 mr-2 text-green-500" />
                    État de la batterie
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-gray-500">Niveau</span>
                      <span className="font-medium">{analysisResult.batteryStatus.level}%</span>
                    </div>
                    <Progress value={analysisResult.batteryStatus.level} className="h-2" />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Santé</span>
                      <span className="col-span-2 font-medium">{analysisResult.batteryStatus.health}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Cycles</span>
                      <span className="col-span-2 font-medium">{analysisResult.batteryStatus.cycles}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Statut</span>
                      <span className="col-span-2 font-medium flex items-center">
                        {analysisResult.batteryStatus.status} 
                        {analysisResult.batteryStatus.status === "Charging" && (
                          <span className="ml-1 text-yellow-500">⚡</span>
                        )}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Stockage */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <HardDrive className="h-5 w-5 mr-2 text-purple-500" />
                    Stockage
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-gray-500">Espace utilisé</span>
                      <span className="font-medium">{analysisResult.storageInfo.percentage}%</span>
                    </div>
                    <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-purple-500 rounded-full" 
                        style={{ width: `${analysisResult.storageInfo.percentage}%` }}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Total</span>
                      <span className="col-span-2 font-medium">{analysisResult.storageInfo.total}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Disponible</span>
                      <span className="col-span-2 font-medium">{analysisResult.storageInfo.available}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <span className="text-gray-500">Utilisé</span>
                      <span className="col-span-2 font-medium">{analysisResult.storageInfo.used}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Statut de sécurité */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center">
                    <Shield className="h-5 w-5 mr-2 text-red-500" />
                    Statut de sécurité
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">iCloud Lock</span>
                      <Badge variant={analysisResult.securityStatus.icloudLock === "Unlocked" ? "outline" : "destructive"}>
                        {analysisResult.securityStatus.icloudLock}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Find My iPhone</span>
                      <Badge variant={analysisResult.securityStatus.findMyIphone === "Disabled" ? "outline" : "destructive"}>
                        {analysisResult.securityStatus.findMyIphone}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Carrier Lock</span>
                      <Badge variant={analysisResult.securityStatus.carrierLock === "Unlocked" ? "outline" : "destructive"}>
                        {analysisResult.securityStatus.carrierLock}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Authenticité des composants */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Authenticité des composants</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Écran</span>
                      <Badge variant={analysisResult.componentAuthenticity.display === "Original" ? "outline" : "destructive"} className={
                        analysisResult.componentAuthenticity.display === "Original" ? "bg-green-50 text-green-700" : ""
                      }>
                        {analysisResult.componentAuthenticity.display}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Caméra avant</span>
                      <Badge variant={analysisResult.componentAuthenticity.frontCamera === "Original" ? "outline" : "destructive"} className={
                        analysisResult.componentAuthenticity.frontCamera === "Original" ? "bg-green-50 text-green-700" : ""
                      }>
                        {analysisResult.componentAuthenticity.frontCamera}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Caméra arrière</span>
                      <Badge variant={analysisResult.componentAuthenticity.rearCamera === "Original" ? "outline" : "destructive"} className={
                        analysisResult.componentAuthenticity.rearCamera === "Original" ? "bg-green-50 text-green-700" : ""
                      }>
                        {analysisResult.componentAuthenticity.rearCamera}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Batterie</span>
                      <Badge variant={analysisResult.componentAuthenticity.battery === "Original" ? "outline" : "destructive"} className={
                        analysisResult.componentAuthenticity.battery === "Original" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
                      }>
                        {analysisResult.componentAuthenticity.battery}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="py-10">
                <div className="flex flex-col items-center justify-center text-center">
                  <Smartphone className="h-10 w-10 text-gray-300 mb-4" />
                  <p className="text-gray-500 mb-2">Prenez une photo de l'écran du téléphone</p>
                  <p className="text-xs text-gray-400 max-w-sm">
                    Capturez une photo de l'écran de diagnostic pour extraire les informations techniques de l'appareil
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}