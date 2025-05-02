import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertCircle, Check, Upload, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { detectDeviceInImage, type DetectionType } from "@/lib/device-detection";

// Liste des types de photos à prendre
const PHOTO_TYPES = [
  {
    id: "screen",
    title: "Écran",
    description: "Photo de l'écran éteint",
    instructions: "IMPORTANT: Éteignez l'écran pour que les rayures et défauts soient visibles. Prenez la photo dans un lieu bien éclairé mais évitez les reflets directs.",
    detectionType: "screen" as DetectionType,
  },
  {
    id: "back",
    title: "Coque arrière",
    description: "Photo du dos de l'appareil",
    instructions: "Placez l'appareil sur une surface uniforme et prenez une photo du dos complet.",
    detectionType: "back" as DetectionType,
  },
  {
    id: "sideRight",
    title: "Côté droit",
    description: "Photo du côté avec boutons",
    instructions: "Photographiez le côté droit avec tous les boutons visibles.",
    detectionType: "side" as DetectionType,
  },
  {
    id: "sideLeft",
    title: "Côté gauche",
    description: "Photo du côté gauche",
    instructions: "Photographiez le côté gauche avec tous les ports visibles.",
    detectionType: "side" as DetectionType,
  },
  {
    id: "bottom",
    title: "Bas",
    description: "Photo du bas de l'appareil",
    instructions: "Photographiez le bas de l'appareil pour montrer le port de charge.",
    detectionType: "bottom" as DetectionType,
  }
];

export default function UploadTest() {
  const { toast } = useToast();
  const [currentPhotoType, setCurrentPhotoType] = useState(PHOTO_TYPES[0]);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [capturedPhotos, setCapturedPhotos] = useState<Record<string, string | null>>({
    screen: null,
    back: null,
    sideRight: null,
    sideLeft: null,
    bottom: null
  });
  const [results, setResults] = useState<any>(null);
  const [showResults, setShowResults] = useState(false);

  const photosTaken = Object.values(capturedPhotos).filter(Boolean).length;
  const allPhotosTaken = photosTaken === PHOTO_TYPES.length;

  // Gérer le changement de fichier
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    
    try {
      // Lire le fichier comme une URL de données
      const reader = new FileReader();
      reader.onload = async (e) => {
        const imageUrl = e.target?.result as string;
        
        // Analyser l'image avec notre système de détection
        if (imageUrl) {
          try {
            setIsAnalyzing(true);
            
            // Simuler une analyse de l'image
            const detection = await detectDeviceInImage(imageUrl, currentPhotoType.detectionType);
            
            // Afficher le résultat de l'analyse
            if (detection.detected) {
              toast({
                title: "Analyse réussie",
                description: `L'appareil a été détecté dans l'image avec une confiance de ${Math.round(detection.confidence * 100)}%.`,
              });
            } else {
              toast({
                title: "Analyse complétée",
                description: detection.feedback || "L'appareil n'a pas été détecté. La photo sera tout de même enregistrée pour l'évaluation.",
                variant: "destructive"
              });
            }
            
            // Enregistrer l'image
            setCapturedPhotos(prev => ({
              ...prev,
              [currentPhotoType.id]: imageUrl
            }));
            
            // Réinitialiser l'input de fichier
            event.target.value = '';
          } catch (error) {
            console.error("Erreur lors de l'analyse de l'image:", error);
            toast({
              title: "Erreur d'analyse",
              description: "Une erreur est survenue lors de l'analyse de l'image.",
              variant: "destructive"
            });
          } finally {
            setIsAnalyzing(false);
            setIsUploading(false);
          }
        }
      };
      
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Erreur lors de la lecture du fichier:", error);
      toast({
        title: "Erreur de fichier",
        description: "Impossible de lire le fichier sélectionné.",
        variant: "destructive"
      });
      setIsUploading(false);
    }
  };

  const analyzePhotos = async () => {
    setIsAnalyzing(true);
    
    try {
      // Tableau pour stocker les résultats de chaque partie
      const parts = Object.keys(capturedPhotos).filter(key => capturedPhotos[key]);
      const resultDetails = [];
      let overall = { totalScore: 0, grade: "?" };
      
      // Variables pour suivre la progression
      let completedParts = 0;
      const totalParts = parts.length;
      
      for (const partType of parts) {
        if (!capturedPhotos[partType]) continue;
        
        // Progression de l'analyse
        toast({
          title: "Analyse en cours",
          description: `Analyse de ${PHOTO_TYPES.find(t => t.id === partType)?.title} (${++completedParts}/${totalParts})`,
        });
        
        // Convertir l'URL de données en Blob
        const base64Data = capturedPhotos[partType]?.split(',')[1] || '';
        
        // Créer un FormData pour l'upload
        const formData = new FormData();
        const blob = await (await fetch(`data:image/jpeg;base64,${base64Data}`)).blob();
        formData.append('photos', blob, `${partType}.jpg`);
        formData.append('partType', partType);
        
        // Envoyer à l'API d'analyse esthétique
        const response = await fetch('/api-test/aesthetic-grading', {
          method: 'POST',
          body: formData
        });
        
        // Vérifier la réponse
        if (!response.ok) {
          const error = await response.text();
          throw new Error(`Erreur API: ${error}`);
        }
        
        // Analyser la réponse
        const data = await response.json();
        console.log('Réponse API pour', partType, data);
        
        // Obtenir les résultats pour cette partie
        const partResult = data.results[partType];
        
        // Analyser les défauts detectés pour générer une liste d'issues
        const issues = partResult.defects || [];
        if (partResult.scratches > 0) {
          issues.push(`${partResult.scratches} rayure${partResult.scratches > 1 ? 's' : ''} détectée${partResult.scratches > 1 ? 's' : ''}`);
        }
        if (partResult.hasDirt) {
          issues.push("Traces ou saleté détectées");
        }
        if (partType === "screen" && partResult.hasProtector) {
          issues.push("Film protecteur détecté");
        }
        
        // Ajouter les résultats au tableau
        resultDetails.push({
          part: partType,
          grade: partResult.grade,
          score: partResult.score,
          scratches: partResult.scratches,
          hasDirt: partResult.hasDirt,
          hasProtector: partResult.hasProtector || false,
          issues: issues.length > 0 ? issues : ["Aucun problème détecté"]
        });
        
        // Récupérer le score global
        if (data.totalScore && data.grade) {
          overall = {
            totalScore: data.totalScore,
            grade: data.grade
          };
        }
      }
      
      // Organiser les résultats finaux
      const finalResults = {
        overallGrade: overall.grade,
        overallScore: overall.totalScore,
        details: resultDetails
      };
      
      setResults(finalResults);
      setShowResults(true);
      
      toast({
        title: "Analyse terminée",
        description: `L'évaluation esthétique a été complétée avec succès. Grade global: ${overall.grade}`,
        variant: overall.totalScore > 80 ? "default" : "warning"
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse:", error);
      toast({
        title: "Erreur d'analyse",
        description: error.message || "Une erreur est survenue lors de l'analyse des photos",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetPhotos = () => {
    setCapturedPhotos({
      screen: null,
      back: null,
      sideRight: null,
      sideLeft: null,
      bottom: null
    });
    setResults(null);
    setShowResults(false);
  };

  const removePhoto = (photoId: string) => {
    setCapturedPhotos(prev => ({
      ...prev,
      [photoId]: null
    }));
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

  // Afficher les résultats d'analyse si disponibles
  if (showResults) {
    return (
      <div className="container mx-auto py-6 px-4">
        <Card>
          <CardHeader>
            <CardTitle>Résultats d'analyse</CardTitle>
            <CardDescription>Évaluation de l'état esthétique de l'appareil</CardDescription>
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
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              {results.details.map((detail: any) => {
                const photoType = PHOTO_TYPES.find(type => type.id === detail.part);
                const photoUrl = capturedPhotos[detail.part];
                
                return (
                  <div key={detail.part} className="border rounded-md overflow-hidden">
                    <div className="p-3 bg-gray-50 flex items-center justify-between border-b">
                      <div className="font-medium">{photoType?.title}</div>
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
                      
                      {photoUrl && (
                        <div className="aspect-video bg-gray-100 rounded-sm overflow-hidden mb-3">
                          <img 
                            src={photoUrl} 
                            alt={`Photo ${photoType?.title}`}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                      
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3 text-sm">
                        <div>
                          <span className="font-medium text-gray-700">Rayures: </span>
                          <Badge variant={detail.scratches > 0 ? "destructive" : "outline"} className="text-xs">
                            {detail.scratches > 0 ? `${detail.scratches} ${detail.scratches === 1 ? 'détectée' : 'détectées'}` : 'Aucune'}
                          </Badge>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">Saleté: </span>
                          <Badge variant={detail.hasDirt ? "destructive" : "outline"} className="text-xs">
                            {detail.hasDirt ? 'Présente' : 'Non'}
                          </Badge>
                        </div>
                      </div>
                      
                      {detail.issues && detail.issues.length > 0 && (
                        <div className="mt-3 pt-3 border-t">
                          <h4 className="text-sm font-medium mb-2">Problèmes détectés:</h4>
                          <ul className="text-xs text-red-600 space-y-1 pl-4 list-disc">
                            {detail.issues.map((issue: string, i: number) => (
                              <li key={i}>{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
          <CardFooter>
            <Button onClick={resetPhotos} className="w-full">
              Nouvelle analyse
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 px-4">
      <h1 className="text-2xl font-bold mb-4">Test d'upload de photos</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Uploader des photos pour analyse</CardTitle>
            <CardDescription>
              Sélectionnez chaque type de photo pour tester l'évaluation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs 
              defaultValue={PHOTO_TYPES[0].id}
              className="mb-4"
              onValueChange={(value) => {
                const photoType = PHOTO_TYPES.find(type => type.id === value);
                if (photoType) setCurrentPhotoType(photoType);
              }}
            >
              <TabsList className="grid grid-cols-5 w-full">
                {PHOTO_TYPES.map(type => (
                  <TabsTrigger 
                    key={type.id} 
                    value={type.id}
                    className="relative"
                  >
                    {type.title}
                    {capturedPhotos[type.id] && (
                      <span className="absolute -top-1 -right-1 h-3 w-3 bg-green-500 rounded-full border border-white"></span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
              
              {PHOTO_TYPES.map(type => (
                <TabsContent key={type.id} value={type.id} className="pt-4 px-1">
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium">{type.title}</h3>
                      <p className="text-sm text-gray-500 mb-2">{type.description}</p>
                      <div className="bg-amber-50 border border-amber-200 p-3 rounded-md text-sm mb-4">
                        <p><strong>Instructions:</strong> {type.instructions}</p>
                      </div>
                    </div>
                    
                    {capturedPhotos[type.id] ? (
                      <div>
                        <div className="aspect-video bg-gray-100 rounded-md overflow-hidden mb-2">
                          <img 
                            src={capturedPhotos[type.id] || ''} 
                            alt={`Photo ${type.title}`}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <Button 
                          variant="destructive"
                          onClick={() => removePhoto(type.id)}
                          className="w-full"
                        >
                          Supprimer cette photo
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-6">
                        <div className="text-center">
                          <div className="mb-2">
                            <Upload className="mx-auto h-8 w-8 text-gray-400" />
                          </div>
                          <Input
                            type="file"
                            accept="image/*"
                            id={`file-upload-${type.id}`}
                            disabled={isUploading}
                            onChange={handleFileChange}
                            className="mb-2"
                          />
                          <p className="text-xs text-gray-500">Formats acceptés: JPG, PNG, GIF</p>
                        </div>
                      </div>
                    )}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
            
            <div className="mt-4 p-3 bg-gray-50 rounded-md">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-sm font-medium">Photos prises: </span>
                  <span className="font-bold">{photosTaken}/{PHOTO_TYPES.length}</span>
                </div>
                <div className="flex items-center">
                  {allPhotosTaken ? (
                    <Badge className="bg-green-500">
                      <Check className="h-3 w-3 mr-1" />
                      Complet
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-amber-500 border-amber-500">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      Incomplet
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full" 
              disabled={!allPhotosTaken || isAnalyzing}
              onClick={analyzePhotos}
            >
              {isAnalyzing ? (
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
        
        <Card>
          <CardHeader>
            <CardTitle>Photos capturées</CardTitle>
            <CardDescription>
              Aperçu de toutes les photos que vous avez prises
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PHOTO_TYPES.map((type) => (
                <div key={type.id} className="border rounded-lg overflow-hidden">
                  <div 
                    className="aspect-square bg-gray-100 relative flex items-center justify-center"
                    onClick={() => {
                      const photoType = PHOTO_TYPES.find(t => t.id === type.id);
                      if (photoType) setCurrentPhotoType(photoType);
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
                            removePhoto(type.id);
                          }}
                        >
                          ×
                        </Button>
                      </>
                    ) : (
                      <div className="text-center p-4">
                        <Upload className="h-6 w-6 mx-auto text-gray-400 mb-2" />
                        <span className="text-xs text-gray-500 block">{type.title}</span>
                      </div>
                    )}
                  </div>
                  <div className="p-2 bg-gray-50">
                    <div className="text-xs font-medium">
                      {type.title}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              variant="outline" 
              onClick={resetPhotos}
              className="w-full"
            >
              Réinitialiser toutes les photos
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}