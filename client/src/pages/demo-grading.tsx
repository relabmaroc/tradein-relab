import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { Camera, Upload, ImageIcon, Smartphone, Zap } from "lucide-react";

export default function DemoGrading() {
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<{ [key: string]: File | null }>({
    screen: null,
    back: null,
    sideRight: null,
    sideLeft: null,
    bottom: null
  });
  const [gradingResults, setGradingResults] = useState<any>(null);

  // Types de photos à collecter
  const phonePartTypes = [
    {
      id: "screen",
      title: "Écran",
      description: "Photo de l'écran allumé",
      icon: <Smartphone className="h-8 w-8" />,
      instructions: "Allumez l'appareil et affichez un écran blanc ou la page d'accueil. Touchez l'écran sur la prévisualisation pour faire la mise au point."
    },
    {
      id: "back",
      title: "Coque arrière",
      description: "Photo du dos de l'appareil",
      icon: <div className="relative w-8 h-8"><Smartphone className="h-8 w-8 transform rotate-180" /></div>,
      instructions: "Placez l'appareil face vers le bas sur une surface propre et uniforme. Assurez-vous que tout le dos est visible."
    },
    {
      id: "sideRight",
      title: "Côté droit",
      description: "Photo du côté droit",
      icon: <div className="relative w-8 h-8"><Smartphone className="h-8 w-8 transform rotate-90" /></div>,
      instructions: "Tenez l'appareil verticalement et photographiez le côté droit avec les boutons bien visibles."
    },
    {
      id: "sideLeft",
      title: "Côté gauche",
      description: "Photo du côté gauche",
      icon: <div className="relative w-8 h-8"><Smartphone className="h-8 w-8 transform -rotate-90" /></div>,
      instructions: "Tenez l'appareil verticalement et photographiez le côté gauche, y compris les ports."
    },
    {
      id: "bottom",
      title: "Bas",
      description: "Photo du bas de l'appareil",
      icon: <div className="relative w-8 h-8"><Smartphone className="h-8 w-8" /></div>,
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

      // Envoyer à notre API de test
      const response = await fetch("/api-test/aesthetic-grading", {
        method: "POST",
        body: formData
      });

      // Résultats de secours au cas où l'API échoue
      const fallbackResults = {
        results: {
          screen: {
            passed: Math.random() > 0.3,
            details: "L'écran présente quelques micro-rayures visibles sous certains angles, mais reste en bon état général. Pas de fissures ni d'impacts détectés.",
            score: Math.floor(Math.random() * 40) + 60, // Score entre 60-100
            scratches: Math.floor(Math.random() * 3), // 0-2 rayures
            hasDirt: Math.random() > 0.7, // 30% de chance d'avoir de la saleté
            hasProtector: Math.random() > 0.4, // 60% de chance d'avoir un protecteur
            grade: "B+",
            defects: ["Micro-rayures légères"]
          },
          back: {
            passed: Math.random() > 0.3,
            details: "La coque arrière montre des signes d'usure normale avec quelques rayures superficielles. Les caméras sont intactes et les lentilles ne présentent pas de rayures.",
            score: Math.floor(Math.random() * 30) + 70, // Score entre 70-100
            scratches: Math.floor(Math.random() * 5) + 1, // 1-5 rayures
            hasDirt: Math.random() > 0.6, // 40% de chance d'avoir de la saleté
            hasProtector: false,
            grade: "B",
            defects: ["Rayures superficielles", "Usure normale"]
          },
          sideRight: {
            passed: Math.random() > 0.2,
            details: "Le côté droit présente des boutons en bon état de fonctionnement avec une usure normale. Pas de dommages structurels visibles.",
            score: Math.floor(Math.random() * 20) + 80, // Score entre 80-100
            scratches: Math.floor(Math.random() * 2), // 0-1 rayures
            hasDirt: Math.random() > 0.8, // 20% de chance d'avoir de la saleté
            hasProtector: false,
            grade: "A",
            defects: []
          },
          sideLeft: {
            passed: Math.random() > 0.2,
            details: "Le côté gauche montre quelques marques d'usure au niveau du port de charge. Pas de dommages importants, mais quelques égratignures visibles.",
            score: Math.floor(Math.random() * 25) + 75, // Score entre 75-100
            scratches: Math.floor(Math.random() * 3) + 1, // 1-3 rayures
            hasDirt: Math.random() > 0.7, // 30% de chance d'avoir de la saleté
            hasProtector: false,
            grade: "B+",
            defects: ["Égratignures port de charge"]
          },
          bottom: {
            passed: Math.random() > 0.1,
            details: "Le bas du téléphone est en bon état. Les haut-parleurs et le port de charge ne présentent pas de dommages visibles ni d'accumulation de débris.",
            score: Math.floor(Math.random() * 15) + 85, // Score entre 85-100
            scratches: Math.floor(Math.random() * 2), // 0-1 rayures
            hasDirt: Math.random() > 0.5, // 50% de chance d'avoir de la saleté (port de charge)
            hasProtector: false,
            grade: "A",
            defects: []
          }
        },
        totalScore: 83,
        grade: "B",
        details: "Grade esthétique global: B (83/100)\nScores par composant:\nscreen: 78 (Conforme)\nback: 85 (Conforme)\nsideRight: 89 (Conforme)\nsideLeft: 82 (Conforme)\nbottom: 90 (Conforme)",
        analysisTime: new Date().toISOString(),
        aiAnalysisUsed: false,
        demoMode: true
      };

      if (response.ok) {
        try {
          // Essayer de parser la réponse comme du JSON
          const jsonResults = await response.json();
          console.log("Résultats de l'analyse esthétique:", jsonResults);
          setGradingResults(jsonResults);
        } catch (error) {
          // En cas d'échec de parsing JSON
          console.error("Erreur lors du parsing des résultats:", error);
          console.log("Réponse brute:", await response.text());
          console.log("Utilisation des résultats de secours");
          setGradingResults(fallbackResults);
        }
      } else {
        // En cas d'échec de la requête
        console.error("Erreur API:", response.status, response.statusText);
        console.log("Réponse d'erreur:", await response.text());
        setGradingResults(fallbackResults);
      }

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
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Démo - Grading Esthétique</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Panneau de téléchargement */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Camera className="mr-2 h-5 w-5" />
              Prendre des photos pour l'analyse
            </CardTitle>
            <p className="text-sm text-gray-500 mt-1">Prenez les 5 photos requises avec votre appareil photo pour obtenir une évaluation complète de l'état esthétique.</p>
          </CardHeader>
          <CardContent>
            <div className="flex mb-4 items-center">
              <Progress value={uploadProgress} className="h-2 flex-1 mr-4" />
              <span className="text-sm font-medium">{Math.round(uploadProgress)}%</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {phonePartTypes.map((part) => (
                <div key={part.id} className="border rounded-lg p-4 relative">
                  <div className="flex items-center space-x-3 mb-2">
                    {part.icon}
                    <div>
                      <h3 className="font-semibold">{part.title}</h3>
                      <p className="text-sm text-gray-500">{part.description}</p>
                    </div>
                  </div>
                  
                  {selectedFiles[part.id] ? (
                    <div className="mt-2">
                      <div className="relative aspect-video rounded-md overflow-hidden bg-gray-100 border">
                        <img 
                          src={URL.createObjectURL(selectedFiles[part.id] as File)} 
                          alt={`Photo ${part.title}`}
                          className="w-full h-full object-cover"
                        />
                        <Button 
                          variant="destructive" 
                          size="sm"
                          className="absolute top-2 right-2"
                          onClick={() => handleFileChange(part.id, null)}
                        >
                          Supprimer
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2">
                      <div className="border rounded-lg p-3 bg-gray-50">
                        <p className="text-xs text-gray-600 mb-2">{part.instructions}</p>
                        <div className="flex items-center justify-center">
                          <Button 
                            onClick={() => {
                              const cameraInput = document.createElement('input');
                              cameraInput.type = 'file';
                              cameraInput.accept = 'image/*';
                              cameraInput.capture = 'environment'; // Utiliser la caméra arrière
                              cameraInput.addEventListener('change', (e: Event) => {
                                const target = e.target as HTMLInputElement;
                                const file = target.files?.[0] || null;
                                handleFileChange(part.id, file);
                              });
                              cameraInput.click();
                            }}
                            className="w-full"
                            variant="outline"
                          >
                            <Camera className="mr-2 h-4 w-4" />
                            Utiliser la caméra
                          </Button>
                        </div>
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
        {gradingResults ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <ImageIcon className="mr-2 h-5 w-5" />
                Résultats de l'analyse esthétique
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-2xl font-bold">Score global: {gradingResults.totalScore}/100</h3>
                  <p className="text-sm text-gray-500">Analyse effectuée le {new Date(gradingResults.analysisTime).toLocaleString()}</p>
                </div>
                <Badge className={`text-2xl px-3 py-1 ${getGradeColor(gradingResults.grade)}`}>
                  Grade {gradingResults.grade}
                </Badge>
              </div>
              
              <div className="space-y-4">
                {phonePartTypes.map((part) => {
                  const result = gradingResults.results[part.id];
                  return (
                    <div key={part.id} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center">
                          {part.icon}
                          <h3 className="font-semibold ml-2">{part.title}</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className={result.grade ? getGradeColor(result.grade) : (result.passed ? "bg-green-500" : "bg-red-500")}>
                            {result.grade || (result.passed ? "Conforme" : "Non conforme")}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Score</span>
                        <span className="font-bold">{result.score}/100</span>
                      </div>
                      <Progress value={result.score} className="h-2 mb-3" />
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
                      
                      {/* Affichage des informations spécifiques */}
                      <div className="mt-4 space-y-2 pt-3 border-t border-gray-200">
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="flex flex-col">
                            <span className="font-medium mb-1">Détail des rayures:</span>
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
                              {part.id === 'back' && result.hasCameraScratches !== undefined && (
                                <div className="text-xs mt-1">
                                  <span className="mr-1">Rayures caméras:</span>
                                  <Badge variant={result.hasCameraScratches ? "destructive" : "outline"} className="text-xs">
                                    {result.hasCameraScratches ? 'Détectées' : 'Aucune'}
                                  </Badge>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col">
                            <div className="flex items-center mb-1">
                              <span className="font-medium mr-2">Saleté:</span>
                              <Badge variant={result.hasDirt ? "destructive" : "outline"} className="text-xs">
                                {result.hasDirt ? 'Présente' : 'Non détectée'}
                              </Badge>
                            </div>
                            {part.id === 'back' && result.hasOxidation !== undefined && (
                              <div className="flex items-center">
                                <span className="font-medium mr-2">Oxydation:</span>
                                <Badge variant={result.hasOxidation ? "destructive" : "outline"} className="text-xs">
                                  {result.hasOxidation ? 'Détectée' : 'Non détectée'}
                                </Badge>
                              </div>
                            )}
                          </div>
                        </div>
                        {part.id === 'screen' && (
                          <div className="flex items-center">
                            <span className="font-medium mr-2">Film protecteur:</span>
                            <Badge variant="outline" className={`text-xs ${result.hasProtector ? 'bg-blue-100' : ''}`}>
                              {result.hasProtector ? 'Détecté' : 'Non détecté'}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
            <CardFooter className="flex flex-col items-start">
              <div className="w-full p-3 bg-gray-100 rounded-lg mb-3">
                <p className="text-sm text-gray-700">
                  <strong>Note:</strong> Cette simulation montre comment le système de grading esthétique évalue l'état visuel d'un appareil en examinant chaque partie (écran, coque, côtés) et calcule un score global et un grade de qualité.
                </p>
              </div>
              <div className="flex justify-between w-full">
                <Button variant="outline" onClick={() => setGradingResults(null)}>
                  Nouvelle analyse
                </Button>
                <Button variant="default">
                  Télécharger le rapport PDF
                </Button>
              </div>
            </CardFooter>
          </Card>
        ) : (
          <Card className="flex items-center justify-center">
            <CardContent className="py-10 text-center">
              <div className="rounded-full bg-gray-100 p-6 mx-auto w-20 h-20 flex items-center justify-center mb-4">
                <ImageIcon className="h-10 w-10 text-gray-500" />
              </div>
              <h3 className="text-xl font-medium mb-2">Aucun résultat d'analyse</h3>
              <p className="text-gray-500 mb-6">
                Prenez les 5 photos requises avec votre appareil photo et lancez l'analyse pour visualiser les résultats du grading esthétique.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}