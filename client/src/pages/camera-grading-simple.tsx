import { useState, useRef } from "react";
import { Smartphone, Camera, Upload, Zap, ImageIcon, Check } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Route } from "wouter";

export default function CameraGradingSimple() {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [currentPhotoType, setCurrentPhotoType] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string | null>>({
    screen: null,
    back: null,
    side: null
  });
  const [results, setResults] = useState<any>(null);
  
  // Types de photos à collecter
  const photoTypes = [
    {
      id: "screen",
      title: "Écran",
      instructions: "Allumez l'appareil et affichez un écran blanc ou la page d'accueil."
    },
    {
      id: "back",
      title: "Coque arrière",
      instructions: "Placez l'appareil face vers le bas sur une surface propre et uniforme."
    },
    {
      id: "side",
      title: "Côté",
      instructions: "Photographiez le côté de l'appareil montrant les boutons principaux."
    }
  ];
  
  const uploadProgress = Object.values(photos).filter(Boolean).length / photoTypes.length * 100;
  const allPhotosUploaded = uploadProgress === 100;
  
  const takePhoto = (photoType: string) => {
    // Simuler la prise de photo
    const fakeCapturedImageUrl = "https://via.placeholder.com/400x600?text=Photo+Simulée";
    setPhotos(prev => ({
      ...prev,
      [photoType]: fakeCapturedImageUrl
    }));
    toast({
      title: "Photo prise",
      description: `La photo ${photoTypes.find(t => t.id === photoType)?.title} a été capturée.`
    });
  };
  
  const removePhoto = (photoType: string) => {
    setPhotos(prev => ({
      ...prev,
      [photoType]: null
    }));
  };
  
  const analyzePhotos = () => {
    setIsUploading(true);
    
    // Simuler l'analyse
    setTimeout(() => {
      const simulatedResults = {
        overallGrade: "A",
        overallScore: 92,
        details: [
          { 
            part: "screen", 
            grade: "A+", 
            score: 98, 
            scratches: 0, 
            hasDirt: false, 
            hasProtector: true,
            microScratches: 0,
            normalScratches: 0,
            defects: []
          },
          { 
            part: "back", 
            grade: "A", 
            score: 90, 
            scratches: 1, 
            hasDirt: false, 
            hasProtector: false,
            microScratches: 1,
            normalScratches: 0,
            defects: ["Micro-rayures légères"]
          },
          { 
            part: "side", 
            grade: "B+", 
            score: 88, 
            scratches: 2, 
            hasDirt: true, 
            hasProtector: false,
            microScratches: 1,
            normalScratches: 1,
            defects: ["Usure normale", "Trace de saleté"]
          }
        ]
      };
      
      setResults(simulatedResults);
      setIsUploading(false);
      
      toast({
        title: "Analyse terminée",
        description: "L'évaluation esthétique a été complétée."
      });
    }, 1500);
  };
  
  const getGradeColor = (grade: string) => {
    const colors: Record<string, string> = {
      "A+": "bg-emerald-500",
      "A": "bg-emerald-400",
      "B+": "bg-green-500",
      "B": "bg-green-400",
      "C+": "bg-yellow-500",
      "C": "bg-yellow-400"
    };
    return colors[grade] || "bg-gray-400";
  };
  
  return (
    <div className="container mx-auto py-6 px-4">
      <h1 className="text-2xl font-bold mb-6">Évaluation Esthétique</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel de capture photo */}
        <Card>
          <CardHeader>
            <CardTitle>Prendre les photos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center mb-4">
              <Progress value={uploadProgress} className="h-2 flex-1 mr-2" />
              <span className="text-sm font-medium">{Math.round(uploadProgress)}%</span>
            </div>
            
            <div className="space-y-4">
              {photoTypes.map(type => (
                <div key={type.id} className="border rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between p-3 bg-gray-50 border-b">
                    <div>
                      <h3 className="font-medium">{type.title}</h3>
                      <p className="text-xs text-gray-500">{type.instructions}</p>
                    </div>
                    {photos[type.id] && (
                      <Badge className="bg-green-500">
                        <Check className="h-3 w-3 mr-1" /> OK
                      </Badge>
                    )}
                  </div>
                  
                  {photos[type.id] ? (
                    <div className="p-3">
                      <div className="relative aspect-video bg-gray-100 rounded overflow-hidden">
                        <img 
                          src={photos[type.id] || ""} 
                          alt={`Photo ${type.title}`}
                          className="w-full h-full object-cover"
                        />
                        <Button
                          variant="destructive"
                          size="sm"
                          className="absolute bottom-2 right-2"
                          onClick={() => removePhoto(type.id)}
                        >
                          Reprendre
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3">
                      <Button
                        onClick={() => takePhoto(type.id)}
                        className="w-full"
                        variant="outline"
                      >
                        <Camera className="mr-2 h-4 w-4" />
                        Prendre la photo
                      </Button>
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
        
        {/* Panel de résultats */}
        <Card>
          <CardHeader>
            <CardTitle>Résultats d'analyse</CardTitle>
          </CardHeader>
          <CardContent>
            {results ? (
              <div>
                <div className="flex flex-col items-center mb-6 bg-gray-50 p-4 rounded-lg border">
                  <h3 className="text-xl font-bold">Note globale: {results.overallGrade}</h3>
                  <div className="flex items-center my-2 w-full">
                    <div className="flex-1">
                      <Progress value={results.overallScore} className="h-2" />
                    </div>
                    <span className="ml-3 font-semibold">{results.overallScore}/100</span>
                  </div>
                  <Badge className={`px-2 py-1 ${getGradeColor(results.overallGrade)}`}>
                    {results.overallScore >= 90 ? "Excellent" : "Bon état"}
                  </Badge>
                </div>
                
                <div className="space-y-3">
                  {results.details.map((detail: any) => (
                    <div key={detail.part} className="border rounded-md overflow-hidden">
                      <div className="bg-gray-50 p-2 flex items-center justify-between border-b">
                        <div className="flex items-center">
                          <span className="font-medium">
                            {photoTypes.find(t => t.id === detail.part)?.title}
                          </span>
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
                        
                        {/* Affichage des défauts détectés */}
                        {detail.defects && detail.defects.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2 mb-3">
                            {detail.defects.map((defect: string, idx: number) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {defect}
                              </Badge>
                            ))}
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
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center">
                <div className="rounded-full bg-gray-100 p-6 mx-auto w-20 h-20 flex items-center justify-center mb-4">
                  <ImageIcon className="h-8 w-8 text-gray-400" />
                </div>
                <h3 className="text-lg font-medium mb-2">Aucun résultat d'analyse</h3>
                <p className="text-gray-500 text-sm mb-6">
                  Prenez les photos requises et lancez l'analyse pour visualiser les résultats.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}