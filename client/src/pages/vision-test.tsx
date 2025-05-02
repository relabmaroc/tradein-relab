import { useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Upload, Cpu, Check, X, Image, EyeIcon } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

export default function VisionTest() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPartType, setSelectedPartType] = useState("screen");
  const [results, setResults] = useState<any>(null);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      setSelectedFile(file);
      
      // Créer une URL pour prévisualiser l'image
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      
      // Réinitialiser les résultats et les états d'erreur
      setResults(null);
      setHasError(false);
      setErrorMessage("");
    }
  };

  const analyzeImage = async () => {
    if (!selectedFile) {
      toast({
        title: "Aucune image sélectionnée",
        description: "Veuillez sélectionner une image à analyser",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setHasError(false);
    setResults(null);
    
    try {
      const formData = new FormData();
      formData.append("photos", selectedFile);
      formData.append("partType", selectedPartType);
      
      console.log("Envoi de l'image:", selectedFile.name, "Type:", selectedPartType);

      // Appel à l'API Vision
      const response = await apiRequest("POST", "/api-test/vision-analysis", formData);
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || "Erreur lors de l'analyse de l'image");
      }
      
      setResults(data);
    } catch (error) {
      console.error("Erreur:", error);
      setHasError(true);
      setErrorMessage(error instanceof Error ? error.message : "Erreur inconnue lors de l'analyse");
      
      toast({
        title: "Échec de l'analyse",
        description: error instanceof Error ? error.message : "Erreur inconnue",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResults(null);
    setHasError(false);
    setErrorMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case "A+": return "bg-green-100 text-green-800 border-green-300";
      case "A": return "bg-green-100 text-green-800 border-green-300";
      case "B+": return "bg-blue-100 text-blue-800 border-blue-300";
      case "B": return "bg-blue-100 text-blue-800 border-blue-300";
      case "C+": return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case "C": return "bg-yellow-100 text-yellow-800 border-yellow-300";
      case "D": return "bg-orange-100 text-orange-800 border-orange-300";
      case "E": return "bg-red-100 text-red-800 border-red-300";
      default: return "bg-gray-100 text-gray-800 border-gray-300";
    }
  };

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-8 text-center">Test de Google Cloud Vision API</h1>
      
      <div className="grid md:grid-cols-2 gap-8">
        {/* Carte de sélection d'image et de configuration */}
        <Card>
          <CardHeader>
            <CardTitle>Sélection d'image</CardTitle>
            <CardDescription>
              Téléchargez une image de téléphone pour l'analyser avec Google Cloud Vision API
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label htmlFor="partType">Type de partie</Label>
                <Select 
                  value={selectedPartType} 
                  onValueChange={setSelectedPartType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez le type de partie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="screen">Écran</SelectItem>
                    <SelectItem value="back">Arrière (coque)</SelectItem>
                    <SelectItem value="sideRight">Côté droit</SelectItem>
                    <SelectItem value="sideLeft">Côté gauche</SelectItem>
                    <SelectItem value="bottom">Bas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid w-full max-w-sm items-center gap-1.5">
                <Label htmlFor="picture">Image</Label>
                <Input 
                  ref={fileInputRef}
                  id="picture" 
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="cursor-pointer"
                />
              </div>
              
              {previewUrl && (
                <div className="mt-4 relative">
                  <div className="overflow-hidden rounded-md border">
                    <img 
                      src={previewUrl} 
                      alt="Prévisualisation" 
                      className="h-60 w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex justify-between">
            <Button variant="outline" onClick={resetForm}>
              Réinitialiser
            </Button>
            <Button onClick={analyzeImage} disabled={isLoading || !selectedFile}>
              {isLoading ? (
                <>
                  <Cpu className="mr-2 h-4 w-4 animate-spin" />
                  Analyse en cours...
                </>
              ) : (
                <>
                  <EyeIcon className="mr-2 h-4 w-4" />
                  Analyser avec Vision API
                </>
              )}
            </Button>
          </CardFooter>
        </Card>
        
        {/* Carte des résultats */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Résultats d'analyse
              {results && (
                <Badge className={getGradeColor(results.result.grade)}>
                  Grade {results.result.grade}
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Résultats de l'analyse par Google Cloud Vision API
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                </div>
                
                <div className="space-y-1">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
                
                <Skeleton className="h-[150px] w-full" />
              </div>
            ) : hasError ? (
              <div className="rounded-md bg-red-50 p-4 text-red-800">
                <div className="flex items-center">
                  <X className="h-5 w-5 mr-2 text-red-500" />
                  <span className="font-medium">Erreur d'analyse</span>
                </div>
                <p className="mt-2">{errorMessage}</p>
              </div>
            ) : results ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Score</h3>
                  <div className="flex items-center gap-2">
                    <Progress value={results.result.score} className="h-2" />
                    <span className="text-sm font-medium">{results.result.score}/100</span>
                  </div>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Détails</h3>
                  <p className="text-sm">{results.result.details}</p>
                </div>
                
                {results.result.defects.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium text-gray-500 mb-1">Défauts détectés</h3>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      {results.result.defects.map((defect: string, index: number) => (
                        <li key={index}>{defect}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <h3 className="font-medium text-gray-500 mb-1">Micro-rayures</h3>
                    <span>{results.result.microScratches}</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-500 mb-1">Rayures</h3>
                    <span>{results.result.normalScratches}</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-500 mb-1">Fissures</h3>
                    <span>{results.result.isCracked ? "Oui" : "Non"}</span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-500 mb-1">Saleté</h3>
                    <span>{results.result.hasDirt ? "Oui" : "Non"}</span>
                  </div>
                  {results.result.hasProtector !== undefined && (
                    <div>
                      <h3 className="font-medium text-gray-500 mb-1">Film protecteur</h3>
                      <span>{results.result.hasProtector ? "Oui" : "Non"}</span>
                    </div>
                  )}
                </div>
                
                <div className="text-xs text-gray-500">
                  Analyse effectuée le {new Date(results.analysisTime).toLocaleString()}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-8 text-gray-500">
                <Image className="h-12 w-12 mb-2 opacity-20" />
                <p>Téléchargez une image et lancez l'analyse pour voir les résultats ici</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      
      {/* Si des résultats sont disponibles, montrer les données techniques */}
      {results && !isLoading && (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Données brutes de l'analyse</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="bg-slate-100 p-4 rounded-md overflow-x-auto text-xs">
              {JSON.stringify(results, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}