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
      
      const response = await fetch('/api/compare-scores', {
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
  
  const getModelBadgeColor = (model: string) => {
    if (model === 'openai') return "bg-green-100 text-green-800";
    if (model === 'gemini') return "bg-blue-100 text-blue-800";
    return "bg-purple-100 text-purple-800";
  };
  
  const getModelDisplayName = (model: string) => {
    if (model === 'openai') return "OpenAI (GPT-4-turbo-vision)";
    if (model === 'gemini') return "Google Gemini";
    return "Google Cloud Vision";
  };
  
  return (
    <div className="container max-w-5xl py-10">
      <h1 className="text-3xl font-bold mb-6">Comparaison des Scores d'IA</h1>
      <p className="text-lg text-muted-foreground mb-8">
        Comparez les résultats d'analyse entre OpenAI, Google Gemini et Google Cloud Vision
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
                "Comparer les modèles"
              )}
            </Button>
          </CardFooter>
        </Card>
        
        {results && (
          <Card>
            <CardHeader>
              <CardTitle>Résultats Comparatifs</CardTitle>
              <CardDescription>
                Analyse du {new Date(results.timestamp).toLocaleString('fr-FR')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="bg-muted p-2 rounded-md">
                  <h3 className="font-medium mb-1">🏆 Modèle recommandé :</h3>
                  <span className={`px-2 py-1 rounded text-sm font-medium ${getModelBadgeColor(results.recommended)}`}>
                    {getModelDisplayName(results.recommended)}
                  </span>
                </div>
                
                <div>
                  <h3 className="font-medium mb-2">Résultats par modèle :</h3>
                  <div className="space-y-3">
                    {results.results.map((result: any, index: number) => (
                      <div key={index} className="bg-muted p-3 rounded-md">
                        <div className="flex justify-between mb-2">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${getModelBadgeColor(result.provider)}`}>
                            {getModelDisplayName(result.provider)}
                          </span>
                          <span className={`text-xs ${getExecutionTimeColor(result.executionTime)}`}>
                            Temps: {(result.executionTime / 1000).toFixed(2)}s
                          </span>
                        </div>
                        
                        {result.error ? (
                          <div className="text-red-500 text-sm">{result.error}</div>
                        ) : (
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span>Score:</span>
                              <span className="font-medium">{formatScore(result.result?.score)}/100</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Micro-rayures:</span>
                              <span className="font-medium">{result.result?.microScratches || 0}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Rayures normales:</span>
                              <span className="font-medium">{result.result?.normalScratches || 0}</span>
                            </div>
                            {result.result?.isCracked !== undefined && (
                              <div className="flex justify-between">
                                <span>Fissuré:</span>
                                <span className="font-medium">{result.result.isCracked ? "Oui" : "Non"}</span>
                              </div>
                            )}
                            {result.result?.hasDirt !== undefined && (
                              <div className="flex justify-between">
                                <span>Saleté:</span>
                                <span className="font-medium">{result.result.hasDirt ? "Oui" : "Non"}</span>
                              </div>
                            )}
                            {result.result?.hasProtector !== undefined && (
                              <div className="flex justify-between">
                                <span>Protecteur d'écran:</span>
                                <span className="font-medium">{result.result.hasProtector ? "Oui" : "Non"}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Tabs defaultValue="openai" className="w-full">
                <TabsList className="grid grid-cols-3 mb-2">
                  <TabsTrigger value="openai">OpenAI</TabsTrigger>
                  <TabsTrigger value="gemini">Gemini</TabsTrigger>
                  <TabsTrigger value="vision">Vision</TabsTrigger>
                </TabsList>
                {results.results.map((result: any) => (
                  <TabsContent key={result.provider} value={result.provider} className="border p-3 rounded-md">
                    <ScrollArea className="h-[150px]">
                      <div className="text-xs font-mono whitespace-pre-wrap">
                        {result.error ? (
                          <span className="text-red-500">{result.error}</span>
                        ) : (
                          JSON.stringify(result.result, null, 2)
                        )}
                      </div>
                    </ScrollArea>
                  </TabsContent>
                ))}
              </Tabs>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
}