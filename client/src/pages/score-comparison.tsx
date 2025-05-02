import React, { useState } from 'react';
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Camera, Upload, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

export default function ScoreComparisonPage() {
  const [file, setFile] = useState<File | null>(null);
  const [partType, setPartType] = useState<string>("screen");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };
  
  const handlePartTypeChange = (value: string) => {
    setPartType(value);
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!file) {
      setError("Veuillez sélectionner une image");
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('partType', partType);
      
      const response = await fetch('/api/analyze-image', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Une erreur est survenue lors de l'analyse");
      }
      
      const data = await response.json();
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setIsLoading(false);
    }
  };
  
  const formatScore = (score: number) => {
    return score ? Math.round(score) : 'N/A';
  };
  
  const getExecutionTimeColor = (time: number) => {
    if (time < 2000) return "text-green-600";
    if (time < 5000) return "text-yellow-600";
    return "text-red-600";
  };
  
  // Couleurs pour les grades
  const getGradeColor = (grade: string) => {
    const grades: Record<string, string> = {
      "A+": "bg-emerald-500 text-white",
      "A": "bg-green-500 text-white",
      "B+": "bg-lime-500 text-white",
      "B": "bg-yellow-500 text-white",
      "C+": "bg-amber-500 text-white",
      "C": "bg-orange-500 text-white",
      "D": "bg-red-500 text-white",
      "E": "bg-red-700 text-white",
    };
  
    return grades[grade] || "bg-gray-500 text-white";
  };
  
  return (
    <div className="container max-w-5xl py-10">
      <h1 className="text-3xl font-bold mb-6">Analyse d'image avec OpenAI</h1>
      <p className="text-lg text-muted-foreground mb-8">
        Analysez la condition esthétique d'un appareil avec OpenAI GPT-4o
      </p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Card>
          <CardHeader>
            <CardTitle>Télécharger une Image</CardTitle>
            <CardDescription>
              Sélectionnez l'image d'un téléphone à analyser
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium">Type de pièce</label>
                <Select 
                  value={partType} 
                  onValueChange={handlePartTypeChange}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="screen">Écran</SelectItem>
                    <SelectItem value="back">Dos</SelectItem>
                    <SelectItem value="side_left">Côté gauche</SelectItem>
                    <SelectItem value="side_right">Côté droit</SelectItem>
                    <SelectItem value="bottom">Bas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  id="image-upload"
                />
                <label 
                  htmlFor="image-upload" 
                  className="cursor-pointer flex flex-col items-center justify-center"
                >
                  <Upload className="h-10 w-10 text-gray-400 mb-2" />
                  <span className="text-sm font-medium">
                    {file ? file.name : "Cliquez pour sélectionner une image"}
                  </span>
                  <span className="text-xs text-gray-500 mt-1">
                    JPG, PNG, WebP (max 10MB)
                  </span>
                </label>
              </div>
              
              {error && (
                <Alert variant="destructive" className="mt-2">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Erreur</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </form>
          </CardContent>
          <CardFooter>
            <Button 
              onClick={handleSubmit} 
              disabled={isLoading || !file} 
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyse en cours...
                </>
              ) : (
                "Analyser l'image"
              )}
            </Button>
          </CardFooter>
        </Card>
        
        {results && (
          <Card>
            <CardHeader>
              <CardTitle>Résultat d'Analyse</CardTitle>
              <CardDescription>
                Analyse du {new Date(results.timestamp).toLocaleString('fr-FR')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-3xl font-bold">{results.score}/100</p>
                    <p className="text-sm text-muted-foreground">Score esthétique</p>
                  </div>
                  <Badge className={`text-2xl px-3 py-1 ${getGradeColor(results.grade)}`}>
                    {results.grade}
                  </Badge>
                </div>
                <Progress value={results.score} className="mt-2" />
                
                <div className="bg-muted p-4 rounded-md mt-4">
                  <h3 className="font-medium mb-3">Détails de l'analyse :</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Micro-rayures:</span>
                      <span className="font-medium">{results.microScratches || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rayures normales:</span>
                      <span className="font-medium">{results.normalScratches || 0}</span>
                    </div>
                    {results.isCracked !== undefined && (
                      <div className="flex justify-between">
                        <span>Fissuré:</span>
                        <span className="font-medium">{results.isCracked ? "Oui" : "Non"}</span>
                      </div>
                    )}
                    {results.hasDirt !== undefined && (
                      <div className="flex justify-between">
                        <span>Saleté:</span>
                        <span className="font-medium">{results.hasDirt ? "Oui" : "Non"}</span>
                      </div>
                    )}
                    {results.hasProtector !== undefined && (
                      <div className="flex justify-between">
                        <span>Protecteur d'écran:</span>
                        <span className="font-medium">{results.hasProtector ? "Oui" : "Non"}</span>
                      </div>
                    )}
                    {results.hasNearCameraScratch !== undefined && (
                      <div className="flex justify-between">
                        <span>Rayures sur caméra:</span>
                        <span className="font-medium">{results.hasNearCameraScratch ? "Oui" : "Non"}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div>
                  <h3 className="font-medium mb-2">Défauts détectés :</h3>
                  <div className="flex flex-wrap gap-2">
                    {results.defects?.map((defect: string, i: number) => (
                      <Badge key={i} variant="secondary">{defect}</Badge>
                    )) || <p className="text-sm text-muted-foreground">Aucun défaut détecté</p>}
                  </div>
                </div>
                
                <div>
                  <h3 className="font-medium mb-2">Description détaillée :</h3>
                  <p className="text-sm whitespace-pre-wrap">{results.details}</p>
                </div>
                
                <div className="mt-4 text-xs text-muted-foreground">
                  <p>Analyse effectuée avec OpenAI GPT-4o (température=0, seed=42)</p>
                  <p>Temps d'exécution : {(results.executionTime / 1000).toFixed(2)}s</p>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Tabs defaultValue="details" className="w-full">
                <TabsList className="grid grid-cols-2 mb-2">
                  <TabsTrigger value="details">Détails</TabsTrigger>
                  <TabsTrigger value="json">JSON</TabsTrigger>
                </TabsList>
                <TabsContent value="details" className="border p-3 rounded-md">
                  <div className="text-sm">
                    <p><span className="font-medium">Type de partie :</span> {partType}</p>
                    <p><span className="font-medium">Score esthétique :</span> {results.score}/100</p>
                    <p><span className="font-medium">Grade :</span> {results.grade}</p>
                    <p><span className="font-medium">Modèle :</span> OpenAI GPT-4o</p>
                    <p><span className="font-medium">Paramètres :</span> température=0, seed=42</p>
                  </div>
                </TabsContent>
                <TabsContent value="json" className="border p-3 rounded-md">
                  <ScrollArea className="h-[150px]">
                    <div className="text-xs font-mono whitespace-pre-wrap">
                      {JSON.stringify(results, null, 2)}
                    </div>
                  </ScrollArea>
                </TabsContent>
              </Tabs>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}