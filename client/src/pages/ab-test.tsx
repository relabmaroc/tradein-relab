import { useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2Icon, UploadIcon, ImageIcon, GitCompareIcon, BrainCircuitIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";

// Types des parties de téléphone pour l'analyse esthétique
const phonePartTypes = [
  { id: "screen", title: "Écran", icon: <ImageIcon className="h-4 w-4 mr-2" /> },
  { id: "back", title: "Dos / Coque arrière", icon: <ImageIcon className="h-4 w-4 mr-2" /> },
  { id: "sideRight", title: "Côté droit", icon: <ImageIcon className="h-4 w-4 mr-2" /> },
  { id: "sideLeft", title: "Côté gauche", icon: <ImageIcon className="h-4 w-4 mr-2" /> },
  { id: "bottom", title: "Bas", icon: <ImageIcon className="h-4 w-4 mr-2" /> },
];

// Fonction pour obtenir la couleur en fonction du grade esthétique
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

// Configurations OpenAI à comparer
const configurations = [
  { id: "standard", name: "Standard", description: "GPT-4o avec paramètres standards" },
  { id: "optimized", name: "Optimisé", description: "GPT-4o avec paramètres température=0, seed=42" }
];

// Composant pour l'affichage des résultats d'analyse
const AnalysisResults = ({ result }: { result: any }) => {
  if (!result) return null;

  // Extraire les résultats de chaque configuration
  const standardResult = result.testResults.results.standard;
  const optimizedResult = result.testResults.results.optimized;
  const comparison = result.testResults.comparison;
  const recommended = result.testResults.recommended;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Résultats de l'analyse comparative</h2>
        <Badge variant="outline" className="text-sm px-3 py-1 border-2 border-primary">
          Partie analysée: {result.partType}
        </Badge>
      </div>

      <div className="bg-muted/50 p-4 rounded-lg">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium">Configuration recommandée:</h3>
            <div className="flex items-center mt-1">
              <BrainCircuitIcon className="h-5 w-5 mr-2 text-primary" />
              <span className="font-bold text-xl">{recommended === 'optimized' ? 'OpenAI Optimisé' : 'OpenAI Standard'}</span>
            </div>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Analyse effectuée le {new Date(result.analysisTime).toLocaleString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h4 className="font-medium">Différences de score</h4>
            <p className="text-sm">Écart de score: <span className="font-bold">{comparison.scoreDifference} points</span></p>
            <p className="text-sm">Différence de grade: <span className="font-bold">{comparison.gradeDifference ? 'Oui' : 'Non'}</span></p>
          </div>
          <div className="space-y-2">
            <h4 className="font-medium">Temps d'exécution</h4>
            <p className="text-sm">Standard: <span className="font-bold">{comparison.executionTimes.standard} ms</span></p>
            <p className="text-sm">Optimisé: <span className="font-bold">{comparison.executionTimes.optimized} ms</span></p>
            <p className="text-sm">Différence: <span className="font-bold">{Math.abs(comparison.executionTimes.standard - comparison.executionTimes.optimized)} ms</span></p>
          </div>
        </div>

        {comparison.defectsDifference.length > 0 && (
          <div className="mt-4">
            <h4 className="font-medium mb-2">Différences dans les défauts détectés</h4>
            <ul className="list-disc pl-5 space-y-1">
              {comparison.defectsDifference.map((diff, i) => (
                <li key={i} className="text-sm">{diff}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <Tabs defaultValue="comparison">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="comparison">Comparaison</TabsTrigger>
          <TabsTrigger value="standard">Résultats Standard</TabsTrigger>
          <TabsTrigger value="optimized">Résultats Optimisés</TabsTrigger>
        </TabsList>

        <TabsContent value="comparison" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">OpenAI Standard</CardTitle>
                <CardDescription>Score et grade attribués</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-3xl font-bold">{standardResult.score}/100</p>
                    <p className="text-sm text-muted-foreground">Score esthétique</p>
                  </div>
                  <Badge className={`text-2xl px-3 py-1 ${getGradeColor(standardResult.grade)}`}>
                    {standardResult.grade}
                  </Badge>
                </div>
                <Progress value={standardResult.score} className="mt-2" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">OpenAI Optimisé</CardTitle>
                <CardDescription>Score et grade attribués</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-3xl font-bold">{optimizedResult.score}/100</p>
                    <p className="text-sm text-muted-foreground">Score esthétique</p>
                  </div>
                  <Badge className={`text-2xl px-3 py-1 ${getGradeColor(optimizedResult.grade)}`}>
                    {optimizedResult.grade}
                  </Badge>
                </div>
                <Progress value={optimizedResult.score} className="mt-2" />
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Défauts détectés (Standard)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {standardResult.defects?.map((defect: string, i: number) => (
                    <Badge key={i} variant="secondary">{defect}</Badge>
                  )) || <p className="text-sm text-muted-foreground">Aucun défaut détecté</p>}
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm">Micro-rayures</span>
                    <span className="text-sm font-medium">{standardResult.microScratches || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Rayures visibles</span>
                    <span className="text-sm font-medium">{standardResult.normalScratches || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Fissuré</span>
                    <span className="text-sm font-medium">{standardResult.isCracked ? 'Oui' : 'Non'}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Défauts détectés (Optimisé)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {optimizedResult.defects?.map((defect: string, i: number) => (
                    <Badge key={i} variant="secondary">{defect}</Badge>
                  )) || <p className="text-sm text-muted-foreground">Aucun défaut détecté</p>}
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm">Micro-rayures</span>
                    <span className="text-sm font-medium">{optimizedResult.microScratches || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Rayures visibles</span>
                    <span className="text-sm font-medium">{optimizedResult.normalScratches || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Fissuré</span>
                    <span className="text-sm font-medium">{optimizedResult.isCracked ? 'Oui' : 'Non'}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="standard" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Détails de l'analyse standard</CardTitle>
              <CardDescription>
                Analyse complète générée par GPT-4o Vision (paramètres standard)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium">Description détaillée</h3>
                  <p className="text-sm mt-1">{standardResult.details}</p>
                </div>
                
                <Separator />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-medium">Statistiques</h3>
                    <div className="mt-2 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm">Score</span>
                        <span className="text-sm font-medium">{standardResult.score}/100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Grade</span>
                        <Badge className={getGradeColor(standardResult.grade)}>{standardResult.grade}</Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Micro-rayures</span>
                        <span className="text-sm font-medium">{standardResult.microScratches || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Rayures visibles</span>
                        <span className="text-sm font-medium">{standardResult.normalScratches || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Présence de saleté</span>
                        <span className="text-sm font-medium">{standardResult.hasDirt ? 'Oui' : 'Non'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Fissuré</span>
                        <span className="text-sm font-medium">{standardResult.isCracked ? 'Oui' : 'Non'}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h3 className="font-medium">Défauts détectés</h3>
                    <div className="mt-2">
                      <div className="flex flex-wrap gap-2">
                        {standardResult.defects?.map((defect: string, i: number) => (
                          <Badge key={i} variant="secondary">{defect}</Badge>
                        )) || <p className="text-sm text-muted-foreground">Aucun défaut détecté</p>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="optimized" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Détails de l'analyse optimisée</CardTitle>
              <CardDescription>
                Analyse complète générée par GPT-4o Vision (température=0, seed=42)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium">Description détaillée</h3>
                  <p className="text-sm mt-1">{optimizedResult.details}</p>
                </div>
                
                <Separator />
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-medium">Statistiques</h3>
                    <div className="mt-2 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm">Score</span>
                        <span className="text-sm font-medium">{optimizedResult.score}/100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Grade</span>
                        <Badge className={getGradeColor(optimizedResult.grade)}>{optimizedResult.grade}</Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Micro-rayures</span>
                        <span className="text-sm font-medium">{optimizedResult.microScratches || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Rayures visibles</span>
                        <span className="text-sm font-medium">{optimizedResult.normalScratches || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Présence de saleté</span>
                        <span className="text-sm font-medium">{optimizedResult.hasDirt ? 'Oui' : 'Non'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Fissuré</span>
                        <span className="text-sm font-medium">{optimizedResult.isCracked ? 'Oui' : 'Non'}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h3 className="font-medium">Défauts détectés</h3>
                    <div className="mt-2">
                      <div className="flex flex-wrap gap-2">
                        {optimizedResult.defects?.map((defect: string, i: number) => (
                          <Badge key={i} variant="secondary">{defect}</Badge>
                        )) || <p className="text-sm text-muted-foreground">Aucun défaut détecté</p>}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default function ABTestPage() {
  const { toast } = useToast();
  
  // États pour gérer les fichiers téléchargés et les résultats
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPartType, setSelectedPartType] = useState("screen");
  const [isUploading, setIsUploading] = useState(false);
  const [abTestResults, setAbTestResults] = useState<any>(null);
  
  // Gérer le changement de fichier
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };
  
  // Gérer le changement de type de partie
  const handlePartTypeChange = (value: string) => {
    setSelectedPartType(value);
  };
  
  // Gérer l'envoi du formulaire pour le test comparatif
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner une image à analyser",
        variant: "destructive",
      });
      return;
    }
    
    setIsUploading(true);
    setAbTestResults(null);
    
    try {
      const formData = new FormData();
      formData.append('photos', selectedFile);
      formData.append('partType', selectedPartType);
      
      // Envoyer à notre API de test comparatif
      const response = await fetch("/api/compare-analysis", {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error(`Erreur ${response.status}: ${response.statusText}`);
      }
      
      const results = await response.json();
      setAbTestResults(results);
      
      toast({
        title: "Analyse terminée",
        description: `L'analyse comparative des configurations OpenAI a été effectuée avec succès pour la partie "${selectedPartType}"`,
      });
    } catch (error) {
      console.error("Erreur lors de l'analyse comparative:", error);
      toast({
        title: "Erreur",
        description: `Une erreur est survenue: ${error instanceof Error ? error.message : "Erreur inconnue"}`,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };
  
  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-6 flex items-center">
        <GitCompareIcon className="mr-2 h-7 w-7" />
        Analyse comparative OpenAI
      </h1>
      <p className="text-muted-foreground mb-8">
        Comparez les performances et la précision entre différentes configurations d'OpenAI GPT-4o pour l'analyse esthétique des appareils.
      </p>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>Sélection de l'image</CardTitle>
            <CardDescription>
              Choisissez une image de téléphone et la partie à analyser
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="partType">Type de partie</Label>
                <Select 
                  value={selectedPartType} 
                  onValueChange={handlePartTypeChange}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une partie" />
                  </SelectTrigger>
                  <SelectContent>
                    {phonePartTypes.map((part) => (
                      <SelectItem key={part.id} value={part.id}>
                        <div className="flex items-center">
                          {part.icon}
                          {part.title}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="file">Image du téléphone</Label>
                <div className="grid w-full max-w-sm items-center gap-1.5">
                  <Input
                    id="file"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="cursor-pointer"
                  />
                </div>
              </div>
              
              <div className="pt-4">
                <Button type="submit" className="w-full" disabled={isUploading || !selectedFile}>
                  {isUploading ? (
                    <>
                      <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                      Analyse en cours...
                    </>
                  ) : (
                    <>
                      <GitCompareIcon className="mr-2 h-4 w-4" />
                      Lancer l'analyse comparative
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
          <CardFooter className="flex flex-col items-start">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">Note:</span> Cette analyse compare la précision et les performances des différentes configurations d'OpenAI GPT-4o pour l'évaluation esthétique de téléphones.
            </p>
          </CardFooter>
        </Card>
        
        <div className="md:col-span-2">
          {isUploading ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10">
                <Loader2Icon className="h-12 w-12 animate-spin text-primary mb-4" />
                <h3 className="text-xl font-medium mb-2">Analyse en cours...</h3>
                <p className="text-sm text-center text-muted-foreground max-w-md">
                  Comparaison des analyses avec différentes configurations d'OpenAI GPT-4o. Cette opération peut prendre jusqu'à 30 secondes selon la complexité de l'image.
                </p>
              </CardContent>
            </Card>
          ) : abTestResults ? (
            <AnalysisResults result={abTestResults} />
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10">
                <GitCompareIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-xl font-medium mb-2">Analyse comparative</h3>
                <p className="text-sm text-center text-muted-foreground max-w-md">
                  Téléchargez une image et lancez l'analyse pour comparer les résultats entre différentes configurations d'OpenAI GPT-4o.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}