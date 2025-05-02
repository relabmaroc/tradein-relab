import { useState, useRef } from "react";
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
  Upload
} from "lucide-react";

interface DeviceScanAnalysisProps {
  tradeInId: number;
  onComplete: (diagnosticData: any) => void;
}

export default function DeviceScanAnalysis({ tradeInId, onComplete }: DeviceScanAnalysisProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>("");
  const [processingProgress, setProcessingProgress] = useState(0);
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [diagnosticScore, setDiagnosticScore] = useState<number | null>(null);

  // Gérer la sélection de l'image
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImage(file);
      
      // Créer un URL pour la prévisualisation
      const imageUrl = URL.createObjectURL(file);
      setPreviewUrl(imageUrl);
    }
  };

  // Ouvrir la boîte de dialogue de sélection de fichier
  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Calculer le pourcentage de progression des tests
  const calculateProgress = (tests: any[]) => {
    if (!tests || tests.length === 0) return 0;
    
    const completed = tests.filter(test => test.status === "success" || test.status === "failure").length;
    return Math.round((completed / tests.length) * 100);
  };

  // Envoyer l'image pour analyse
  const uploadImage = async () => {
    if (!selectedImage) return;
    
    setIsUploading(true);
    setProcessingStatus("uploading");
    setProcessingProgress(0);
    
    try {
      const formData = new FormData();
      formData.append("image", selectedImage, `scan-${tradeInId}.jpg`);
      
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
      
      // Endpoint pour analyser l'image de test
      const response = await apiRequest("POST", `/api/analyze-functional-test`, formData);
      clearInterval(uploadInterval);
      
      const data = await response.json();
      setProcessingProgress(100);
      setProcessingStatus("completed");
      
      // Construire les résultats de test basés sur l'analyse de l'image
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
          diagnosticScore: calculatedScore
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
      console.error("Erreur lors de l'analyse de l'image:", error);
      toast({
        title: "Erreur lors de l'analyse",
        description: "Impossible d'analyser l'image. Veuillez réessayer.",
        variant: "destructive",
      });
      setProcessingStatus("");
    } finally {
      setIsUploading(false);
    }
  };

  // Réinitialiser la sélection d'image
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

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Smartphone className="mr-2 h-5 w-5" />
            Analyse par Scan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg mb-6 flex items-start">
            <Info className="h-5 w-5 text-blue-500 mr-2 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-blue-700">
              <p className="font-medium mb-1">Instructions</p>
              <p>Prenez une photo claire de votre appareil pour analyser son état:</p>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>Placez l'appareil sur une surface plane et bien éclairée</li>
                <li>Assurez-vous que l'écran et tous les côtés soient visibles</li>
                <li>Évitez les reflets et les ombres</li>
              </ul>
            </div>
          </div>
          
          <div className="bg-muted/50 rounded-lg p-4">
            <h3 className="font-medium text-lg mb-2">Capture d'image</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Prenez une photo de votre appareil pour analyse automatique.
            </p>
            
            <div className="space-y-4">
              <input 
                type="file" 
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              
              {!previewUrl ? (
                <div 
                  className="border-2 border-dashed border-muted-foreground/25 rounded-lg aspect-video flex flex-col items-center justify-center p-4 cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={triggerFileSelect}
                >
                  <Camera className="h-10 w-10 text-muted-foreground/70 mb-3" />
                  <p className="text-sm text-muted-foreground text-center">
                    Cliquez pour sélectionner une image<br/>
                    <span className="text-xs">(ou prenez une photo avec votre appareil)</span>
                  </p>
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden aspect-video bg-muted relative">
                  <img 
                    src={previewUrl} 
                    alt="Aperçu de l'appareil" 
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              
              <div className="flex flex-wrap gap-2">
                {previewUrl ? (
                  <div className="flex gap-2 w-full">
                    <Button onClick={uploadImage} className="flex-1" disabled={isUploading}>
                      {isUploading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Analyse en cours...
                        </>
                      ) : (
                        <>
                          <Upload className="mr-2 h-4 w-4" />
                          Analyser l'image
                        </>
                      )}
                    </Button>
                    <Button variant="outline" onClick={resetSelection}>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Nouvelle photo
                    </Button>
                  </div>
                ) : (
                  <Button onClick={triggerFileSelect} className="flex-1">
                    <Camera className="mr-2 h-4 w-4" />
                    Sélectionner une image
                  </Button>
                )}
              </div>
              
              {processingStatus === "uploading" && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm">Envoi de l'image...</span>
                    <span className="text-sm">{processingProgress}%</span>
                  </div>
                  <Progress value={processingProgress} className="h-2" />
                </div>
              )}
              
              {processingStatus === "completed" && testResults.length > 0 && (
                <div className="mt-4 p-4 border rounded-lg bg-green-50">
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
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}