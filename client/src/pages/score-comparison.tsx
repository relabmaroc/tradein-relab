import React, { useState, useEffect } from 'react';
import { apiRequest } from '@/lib/queryClient';
import { Loader2, Upload, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { toast } from '@/hooks/use-toast';

interface AnalysisResult {
  provider: string;
  result: {
    partType: string;
    score: number;
    grade: string;
    details: string;
    microScratches?: number;
    normalScratches?: number;
    scratches?: number;
    defects: string[];
    hasDirt?: boolean;
    hasProtector?: boolean;
    isCracked?: boolean;
  };
  executionTime: number;
  error?: string;
}

export default function ScoreComparison() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [selectedPart, setSelectedPart] = useState<string>('screen');

  // Gestion de la sélection de fichier
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const fileUrl = URL.createObjectURL(file);
      setPreviewUrl(fileUrl);
      setResults([]); // Réinitialiser les résultats lors du changement d'image
    }
  };

  // Fonction pour soumettre l'image à l'analyse
  const handleAnalyzeClick = async () => {
    if (!selectedFile) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner une image",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsLoading(true);
      
      // Créer un FormData pour l'envoi de fichier
      const formData = new FormData();
      formData.append('image', selectedFile);
      formData.append('partType', selectedPart);
      
      // Appel API pour comparer les scores entre les modèles
      const response = await fetch('/api/compare-scores', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error('Erreur lors de l\'analyse de l\'image');
      }
      
      const data = await response.json();
      setResults(data.results);
      
      if (data.results.length === 0) {
        toast({
          title: "Aucun résultat",
          description: "Aucun résultat d'analyse n'a été retourné",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast({
        title: "Erreur d'analyse",
        description: error instanceof Error ? error.message : "Une erreur est survenue",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Fonction pour obtenir la couleur en fonction du score
  const getScoreColor = (score: number) => {
    if (score >= 95) return 'text-emerald-500';
    if (score >= 88) return 'text-green-500';
    if (score >= 80) return 'text-lime-500';
    if (score >= 75) return 'text-yellow-500';
    if (score >= 70) return 'text-amber-500';
    if (score >= 60) return 'text-orange-500';
    if (score >= 50) return 'text-red-500';
    return 'text-rose-500';
  };

  // Fonction pour obtenir la couleur en fonction du grade
  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A+': return 'text-emerald-500';
      case 'A': return 'text-green-500';
      case 'B+': return 'text-lime-500';
      case 'B': return 'text-yellow-500';
      case 'C+': return 'text-amber-500';
      case 'C': return 'text-orange-500';
      case 'D': return 'text-red-500';
      case 'E': return 'text-rose-500';
      default: return 'text-gray-500';
    }
  };

  // Nettoyage des URL lors du démontage du composant
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return (
    <div className="container mx-auto py-8 max-w-6xl">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold mb-2">Comparaison des Scores d'Analyse</h1>
        <p className="text-muted-foreground">
          Comparez les résultats d'analyse entre différents modèles d'IA pour évaluer la précision de détection des défauts
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 mb-8">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Image à analyser</CardTitle>
              <CardDescription>
                Sélectionnez une image d'écran de téléphone pour l'analyse comparative
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center space-y-4">
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-lg p-4 w-full aspect-[3/4] flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors"
                  onClick={() => document.getElementById('image-upload')?.click()}
                >
                  {previewUrl ? (
                    <img 
                      src={previewUrl} 
                      alt="Aperçu" 
                      className="max-h-[400px] max-w-full object-contain" 
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                      <Upload className="h-12 w-12 mb-2" />
                      <p>Cliquez pour sélectionner une image</p>
                    </div>
                  )}
                  <input
                    id="image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-4">
              <div className="w-full">
                <p className="mb-2 text-sm font-medium">Partie à analyser</p>
                <ToggleGroup type="single" value={selectedPart} onValueChange={(value) => value && setSelectedPart(value)}>
                  <ToggleGroupItem value="screen" className="flex-1">Écran</ToggleGroupItem>
                  <ToggleGroupItem value="back" className="flex-1">Dos</ToggleGroupItem>
                  <ToggleGroupItem value="sideRight" className="flex-1">Côté D</ToggleGroupItem>
                  <ToggleGroupItem value="sideLeft" className="flex-1">Côté G</ToggleGroupItem>
                  <ToggleGroupItem value="bottom" className="flex-1">Bas</ToggleGroupItem>
                </ToggleGroup>
              </div>
              <Button 
                className="w-full" 
                onClick={handleAnalyzeClick} 
                disabled={!selectedFile || isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyse en cours...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Analyser l'image
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Résultats de l'analyse comparative</CardTitle>
              <CardDescription>
                Comparaison des scores et détails d'analyse entre différents modèles d'IA
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex flex-col items-center justify-center h-[400px]">
                  <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                  <p className="text-muted-foreground">Analyse en cours, veuillez patienter...</p>
                </div>
              ) : results.length > 0 ? (
                <Tabs defaultValue={results[0].provider}>
                  <TabsList className="grid grid-cols-3 mb-4">
                    {results.map((result) => (
                      <TabsTrigger key={result.provider} value={result.provider}>
                        {result.provider === 'openai' ? 'OpenAI GPT-4-Vision' : 
                         result.provider === 'gemini' ? 'Google Gemini' : 
                         result.provider === 'vision' ? 'Google Vision API' : result.provider}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  
                  {results.map((result) => (
                    <TabsContent key={result.provider} value={result.provider} className="space-y-4">
                      {result.error ? (
                        <div className="p-4 bg-red-50 text-red-800 rounded-md">
                          <p className="font-medium">Erreur d'analyse</p>
                          <p>{result.error}</p>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <div className="flex items-end justify-between">
                                <h3 className="text-lg font-semibold">Score global</h3>
                                <span className={`text-3xl font-bold ${getScoreColor(result.result.score)}`}>
                                  {result.result.score}/100
                                </span>
                              </div>
                              <Progress value={result.result.score} className="h-2" />
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-end justify-between">
                                <h3 className="text-lg font-semibold">Grade Relab</h3>
                                <span className={`text-3xl font-bold ${getGradeColor(result.result.grade)}`}>
                                  {result.result.grade}
                                </span>
                              </div>
                              <div className="flex justify-between text-xs text-muted-foreground">
                                <span>E</span>
                                <span>D</span>
                                <span>C</span>
                                <span>C+</span>
                                <span>B</span>
                                <span>B+</span>
                                <span>A</span>
                                <span>A+</span>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <h3 className="text-sm font-medium mb-1">Rayures détectées</h3>
                              <div className="flex flex-col gap-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">Micro-rayures:</span>
                                  <span className="font-semibold">{result.result.microScratches || 0}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">Rayures visibles:</span>
                                  <span className="font-semibold">{result.result.normalScratches || 0}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">Total rayures:</span>
                                  <span className="font-semibold">{result.result.scratches || 0}</span>
                                </div>
                              </div>
                            </div>
                            <div>
                              <h3 className="text-sm font-medium mb-1">Autres caractéristiques</h3>
                              <div className="flex flex-col gap-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">Présence de saleté:</span>
                                  <span className={result.result.hasDirt ? 'text-amber-500 font-semibold' : 'text-green-500 font-semibold'}>
                                    {result.result.hasDirt ? 'Oui' : 'Non'}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">Film protecteur:</span>
                                  <span className="font-semibold">
                                    {result.result.hasProtector ? 'Présent' : 'Absent'}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">Fissures/Cracks:</span>
                                  <span className={result.result.isCracked ? 'text-red-500 font-semibold' : 'text-green-500 font-semibold'}>
                                    {result.result.isCracked ? 'Oui' : 'Non'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4">
                            <Separator className="my-4" />
                            <h3 className="text-sm font-medium mb-1">Description détaillée</h3>
                            <p className="text-sm whitespace-pre-line p-3 bg-muted rounded-md">
                              {result.result.details}
                            </p>
                          </div>

                          <div className="mt-4">
                            <h3 className="text-sm font-medium mb-1">Défauts identifiés</h3>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {result.result.defects && result.result.defects.length > 0 ? (
                                result.result.defects.map((defect, index) => (
                                  <span key={index} className="px-2 py-1 bg-muted rounded-full text-xs">
                                    {defect}
                                  </span>
                                ))
                              ) : (
                                <span className="text-green-500 text-sm">Aucun défaut détecté</span>
                              )}
                            </div>
                          </div>

                          <div className="text-xs text-right text-muted-foreground mt-4">
                            Temps d'exécution: {result.executionTime.toFixed(2)} ms
                          </div>
                        </>
                      )}
                    </TabsContent>
                  ))}
                </Tabs>
              ) : (
                <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
                  <p>Aucun résultat d'analyse disponible</p>
                  <p className="text-sm">Veuillez sélectionner et analyser une image</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}