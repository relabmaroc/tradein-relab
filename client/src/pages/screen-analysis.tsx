import { useState, useRef, useEffect, ChangeEvent, FormEvent } from 'react';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, CheckCircle, AlertCircle, Image as ImageIcon, BarChart3, Search, 
        CheckCircle2, XCircle, ScrollText, Sparkles } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// Types pour les fichiers téléversés
interface UploadResponse {
  success: boolean;
  partType: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
  originalName?: string;
  uploadTime?: string;
  message?: string;
  error?: string;
}

interface UploadedFile {
  fileName: string;
  filePath: string;
  partType: string;
  fileSize: number;
  uploadTime: string;
}

// Types pour les résultats d'analyse
interface ProminentScratchDetail {
  location: string;
  description: string;
}

interface ScreenAnalysisResult {
  analysis_target: string;
  screen_condition_grade: string; // "A+", "A", "B", "C", "D"
  screen_cracks_present: boolean;
  screen_crack_description: string;
  prominent_scratch_count: number;
  minor_scratch_count: number;
  total_distinct_scratch_count: number;
  prominent_scratch_details: ProminentScratchDetail[];
  minor_scratch_locations: string[];
  dirt_smudges_observed: string;
  uncertain_marks_observed: string;
  assessment_notes: string;
  executionTime?: number;
  score?: number;
}

export default function ScreenAnalysis() {
  // États pour la gestion des fichiers et de l'interface
  const [selectedPartType, setSelectedPartType] = useState<string>('screen');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedFileForAnalysis, setSelectedFileForAnalysis] = useState<UploadedFile | null>(null);
  const [activeTab, setActiveTab] = useState<string>("upload");
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [screenAnalysis, setScreenAnalysis] = useState<ScreenAnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Liste des types de parties du téléphone
  const partTypes = [
    { id: 'screen', label: 'Écran' },
    { id: 'back', label: 'Coque arrière' },
    { id: 'sideLeft', label: 'Côté gauche' },
    { id: 'sideRight', label: 'Côté droit' },
    { id: 'bottom', label: 'Bas' }
  ];

  // Charger la liste des fichiers uploadés au chargement de la page
  useEffect(() => {
    loadUploadedFiles();
  }, []);

  // Charger la liste des fichiers uploadés
  const loadUploadedFiles = async (partType: string = '') => {
    try {
      setIsLoading(true);
      const url = partType ? `/api/uploads/list/${partType}` : `/api/uploads/list`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        }
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setUploadedFiles(data.files || []);
      } else {
        toast({
          title: 'Erreur',
          description: data.message || 'Impossible de charger la liste des fichiers',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors du chargement des fichiers:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de charger la liste des fichiers',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Gestion du changement de fichier
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    
    if (file) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setSelectedFile(null);
      setPreviewUrl(null);
    }
  };

  // Gestion du changement de type de partie
  const handlePartTypeChange = (value: string) => {
    setSelectedPartType(value);
  };

  // Gestion de l'upload
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile) {
      toast({
        title: 'Erreur',
        description: 'Veuillez sélectionner une image',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      setIsUploading(true);
      
      const formData = new FormData();
      formData.append('image', selectedFile);
      formData.append('partType', selectedPartType);
      
      const response = await fetch('/api/uploads', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
        },
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data: UploadResponse = await response.json();
      
      if (data.success) {
        toast({
          title: 'Succès',
          description: data.message || 'Image téléchargée avec succès',
        });
        
        await loadUploadedFiles(selectedPartType);
        
        setSelectedFile(null);
        setPreviewUrl(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'Impossible de télécharger l\'image',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'upload:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de télécharger l\'image',
        variant: 'destructive'
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Visualiser une image et la préparer pour l'analyse
  const viewImage = async (file: UploadedFile) => {
    setSelectedFileForAnalysis(file);
    setScreenAnalysis(null); // Réinitialiser les résultats d'analyse
    setActiveTab("analysis"); // Basculer vers l'onglet d'analyse
  };
  
  // Analyser l'image avec l'API Gemini
  const analyzeScreenCondition = async () => {
    if (!selectedFileForAnalysis) return;
    
    try {
      setIsAnalyzing(true);
      
      // Appel à notre nouvelle API d'analyse d'écran
      const response = await fetch('/api/analyze-screen', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          filePath: selectedFileForAnalysis.filePath
        })
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success && data.result) {
        // Extraire les données d'analyse et calculer le score
        const analysisResult = data.result;
        
        // Construire l'objet d'analyse final
        const screenAnalysisResult: ScreenAnalysisResult = {
          ...analysisResult,
          score: calculateScoreFromGrade(analysisResult.screen_condition_grade),
          executionTime: data.executionTime || 0
        };
        
        // Mettre à jour l'état avec les résultats
        setScreenAnalysis(screenAnalysisResult);
        
        toast({
          title: 'Analyse terminée',
          description: `Grade d'écran: ${screenAnalysisResult.screen_condition_grade}`,
        });
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'L\'analyse a échoué',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'analyser l\'image',
        variant: 'destructive'
      });
    } finally {
      setIsAnalyzing(false);
    }
  };
  
  // Convertir le grade en score numérique
  const calculateScoreFromGrade = (grade: string): number => {
    switch (grade) {
      case 'A+': return 100;
      case 'A': return 90;
      case 'B': return 75;
      case 'C': return 50;
      case 'D': return 25;
      default: return 0;
    }
  };
  
  // Déterminer la variante de badge selon le grade
  const getGradeBadgeVariant = (grade: string) => {
    switch (grade) {
      case 'A+': return 'secondary' as const;
      case 'A': return 'secondary' as const;
      case 'B': return 'secondary' as const;
      case 'C': return 'outline' as const;
      case 'D': return 'destructive' as const;
      default: return 'default' as const;
    }
  };

  return (
    <div className="container max-w-6xl py-6 space-y-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Analyse Détaillée d'Écran</h1>
        <p className="text-muted-foreground">
          Identifiez et quantifiez précisément les rayures, fissures et défauts visibles sur l'écran
        </p>
      </div>
      
      <div className="w-full">
        <Tabs defaultValue="upload" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="upload">Téléverser une image</TabsTrigger>
            <TabsTrigger value="analysis">Analyse détaillée</TabsTrigger>
          </TabsList>
          
          <TabsContent value="upload">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Formulaire d'upload */}
              <Card>
                <CardHeader>
                  <CardTitle>Téléversement d'image</CardTitle>
                  <CardDescription>
                    Sélectionnez le type de partie et téléversez une image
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
                          <SelectValue placeholder="Sélectionnez un type" />
                        </SelectTrigger>
                        <SelectContent>
                          {partTypes.map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="image">Image</Label>
                      <Input
                        id="image"
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        className="cursor-pointer"
                      />
                    </div>
                    
                    {previewUrl && (
                      <div className="mt-4">
                        <p className="text-sm font-medium mb-2">Aperçu</p>
                        <div className="relative border rounded overflow-hidden aspect-video flex items-center justify-center">
                          <img 
                            src={previewUrl} 
                            alt="Aperçu" 
                            className="max-h-[300px] max-w-full object-contain"
                          />
                        </div>
                      </div>
                    )}
                    
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isUploading || !selectedFile}
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          <span>Téléversement...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="mr-2 h-4 w-4" />
                          <span>Téléverser</span>
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
              
              {/* Liste des fichiers uploadés */}
              <Card>
                <CardHeader>
                  <CardTitle>Images téléversées</CardTitle>
                  <CardDescription>
                    Sélectionnez une image pour l'analyser
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-6">
                  {isLoading ? (
                    <div className="flex flex-col items-center justify-center h-[200px]">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                      <p className="mt-2 text-sm text-muted-foreground">Chargement des images...</p>
                    </div>
                  ) : uploadedFiles.length > 0 ? (
                    <div className="space-y-3">
                      {uploadedFiles.map((file) => (
                        <Card key={file.fileName} className="overflow-hidden">
                          <div className="p-1">
                            <div className="grid grid-cols-3 items-center gap-2">
                              <div className="col-span-1 aspect-video overflow-hidden rounded-sm">
                                <img 
                                  src={`/${file.filePath}`} 
                                  alt={file.fileName}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <div className="col-span-2 flex flex-col text-sm">
                                <div className="flex items-center space-x-2">
                                  <Badge variant="outline">{file.partType}</Badge>
                                </div>
                                <p className="truncate text-xs text-muted-foreground">
                                  {file.fileName}
                                </p>
                                <div className="flex-1" />
                                <Button 
                                  variant="secondary" 
                                  size="sm" 
                                  className="mt-1"
                                  onClick={() => viewImage(file)}
                                >
                                  <Search className="mr-1 h-3 w-3" />
                                  Analyser
                                </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-[200px] text-center">
                      <ImageIcon className="h-8 w-8 text-muted-foreground mb-2" />
                      <p className="text-muted-foreground">Aucune image téléversée</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Téléversez des images à l'aide du formulaire
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="analysis">
            {selectedFileForAnalysis ? (
              <Card>
                <CardHeader>
                  <CardTitle>Analyse détaillée - {partTypes.find(p => p.id === selectedFileForAnalysis.partType)?.label}</CardTitle>
                  <CardDescription>
                    Analyse précise de l'état de l'écran avec identification des rayures
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-6">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="border rounded-lg overflow-hidden bg-background">
                      <div className="aspect-video flex items-center justify-center p-2">
                        <img 
                          src={`/${selectedFileForAnalysis.filePath}`}
                          alt="Image à analyser"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    </div>
                    
                    <div>
                      {screenAnalysis ? (
                        <div className="space-y-6">
                          <div className="bg-muted rounded-lg p-4">
                            <h3 className="text-lg font-semibold mb-2">Condition de l'écran</h3>
                            <div className="flex items-center gap-2 mb-3">
                              <span className="text-3xl font-bold">Grade:</span>
                              <Badge 
                                className="text-xl py-1 px-3" 
                                variant={getGradeBadgeVariant(screenAnalysis.screen_condition_grade)}
                              >
                                {screenAnalysis.screen_condition_grade}
                              </Badge>
                            </div>
                            <div className="mt-2 h-3 w-full bg-secondary relative rounded-full overflow-hidden">
                              <div 
                                className={`h-full transition-all ${
                                  screenAnalysis.score && screenAnalysis.score >= 90 ? 'bg-green-500' : 
                                  screenAnalysis.score && screenAnalysis.score >= 75 ? 'bg-blue-500' :
                                  screenAnalysis.score && screenAnalysis.score >= 50 ? 'bg-yellow-500' :
                                  'bg-red-500'
                                }`}
                                style={{ width: `${screenAnalysis.score || 0}%` }}
                              />
                            </div>
                            <p className="text-sm text-muted-foreground mt-2">
                              Score: {screenAnalysis.score}/100
                            </p>
                          </div>
                          
                          <div className="space-y-4">
                            <div>
                              <h4 className="font-medium">État des fissures</h4>
                              <p className={`${screenAnalysis.screen_cracks_present ? 'text-destructive' : 'text-muted-foreground'}`}>
                                {screenAnalysis.screen_cracks_present ? (
                                  <span className="flex items-center">
                                    <AlertCircle className="h-4 w-4 mr-1" />
                                    {screenAnalysis.screen_crack_description}
                                  </span>
                                ) : (
                                  <span className="flex items-center">
                                    <CheckCircle className="h-4 w-4 mr-1" />
                                    Aucune fissure détectée
                                  </span>
                                )}
                              </p>
                            </div>
                            
                            <Separator />
                            
                            <div>
                              <h4 className="font-medium">Rayures</h4>
                              <div className="flex items-center space-x-3 mt-1">
                                <div className="text-center">
                                  <span className="block font-bold text-lg">{screenAnalysis.prominent_scratch_count}</span>
                                  <span className="text-xs text-muted-foreground">Importantes</span>
                                </div>
                                <div className="text-center">
                                  <span className="block font-bold text-lg">{screenAnalysis.minor_scratch_count}</span>
                                  <span className="text-xs text-muted-foreground">Mineures</span>
                                </div>
                                <div className="text-center">
                                  <span className="block font-bold text-lg">{screenAnalysis.total_distinct_scratch_count}</span>
                                  <span className="text-xs text-muted-foreground">Total</span>
                                </div>
                              </div>
                              
                              {screenAnalysis.prominent_scratch_count > 0 && (
                                <div className="mt-3">
                                  <h5 className="text-sm font-medium">Rayures importantes</h5>
                                  <ul className="list-disc pl-5 text-sm">
                                    {screenAnalysis.prominent_scratch_details.map((scratch, index) => (
                                      <li key={index}>
                                        <span className="font-medium">{scratch.location}:</span> {scratch.description}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              {screenAnalysis.minor_scratch_count > 0 && (
                                <div className="mt-3">
                                  <h5 className="text-sm font-medium">Rayures mineures</h5>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {screenAnalysis.minor_scratch_locations.map((location, index) => (
                                      <Badge key={index} variant="outline" className="text-xs">
                                        {location}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                            
                            <Separator />
                            
                            <div>
                              <h4 className="font-medium">Observations supplémentaires</h4>
                              <p className="text-sm mt-1">{screenAnalysis.dirt_smudges_observed}</p>
                              
                              {screenAnalysis.uncertain_marks_observed !== "None observed" && (
                                <Alert className="mt-2">
                                  <AlertCircle className="h-4 w-4" />
                                  <AlertTitle>Marques incertaines</AlertTitle>
                                  <AlertDescription>
                                    {screenAnalysis.uncertain_marks_observed}
                                  </AlertDescription>
                                </Alert>
                              )}
                              
                              <p className="text-xs text-muted-foreground mt-3">
                                Temps d'analyse: {(screenAnalysis.executionTime || 0) / 1000} secondes
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center space-y-4 py-8">
                          <div className="text-center space-y-2">
                            <h3 className="text-lg font-medium">Prêt pour l'analyse</h3>
                            <p className="text-sm text-muted-foreground">
                              L'analyse détaillée permet d'identifier précisément les rayures, fissures
                              et d'autres défauts visibles sur l'écran.
                            </p>
                          </div>
                          
                          <Button
                            className="mt-4"
                            onClick={analyzeScreenCondition}
                            disabled={isAnalyzing}
                          >
                            {isAnalyzing ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                <span>Analyse en cours...</span>
                              </>
                            ) : (
                              <>
                                <BarChart3 className="mr-2 h-4 w-4" />
                                <span>Lancer l'analyse détaillée</span>
                              </>
                            )}
                          </Button>
                          
                          <p className="text-xs text-muted-foreground">
                            L'analyse peut prendre jusqu'à 15 secondes.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="outline"
                    onClick={() => setActiveTab("upload")}
                    className="mr-2"
                  >
                    Retour à la liste
                  </Button>
                  {screenAnalysis && (
                    <Button
                      onClick={analyzeScreenCondition}
                      disabled={isAnalyzing}
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          <span>Réanalyse en cours...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-4 w-4" />
                          <span>Réanalyser</span>
                        </>
                      )}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-8">
                  <div className="flex flex-col items-center justify-center text-center space-y-3">
                    <ImageIcon className="h-8 w-8 text-muted-foreground" />
                    <div>
                      <h3 className="font-medium">Aucune image sélectionnée</h3>
                      <p className="text-sm text-muted-foreground">
                        Veuillez sélectionner une image d'écran dans l'onglet "Téléverser une image"
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={() => setActiveTab("upload")}
                    >
                      Aller à l'onglet d'upload
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}