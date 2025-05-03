import { useState, useRef, ChangeEvent, FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, CheckCircle, AlertCircle, Image as ImageIcon, BarChart3, Search, 
        CheckCircle2, XCircle, ScrollText, Sparkles } from 'lucide-react';

// Définitions des types
interface UploadResponse {
  success: boolean;
  filePath?: string;
  fileName?: string;
  message?: string;
  error?: string;
}

interface AnalysisResult {
  screen_condition_grade: string; // "A+", "A", "B", "C", "D"
  screen_cracks_present: boolean;
  screen_crack_description: string;
  prominent_scratch_count: number;
  minor_scratch_count: number;
  total_distinct_scratch_count: number;
  prominent_scratch_details: Array<{
    location: string;
    description: string;
  }>;
  minor_scratch_locations: string[];
  dirt_smudges_observed: string;
  uncertain_marks_observed: string;
  assessment_notes: string;
  executionTime?: number;
  score?: number;
}

export default function ScreenAnalyzer() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadedFilePath, setUploadedFilePath] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("upload");
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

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

  // Gestion de l'upload
  const handleUpload = async (e: FormEvent) => {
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
      formData.append('partType', 'screen'); // Pour les écrans uniquement
      
      console.log('Envoi du formulaire avec image:', formData.get('image'));
      const response = await fetch('/api/upload-image', {
        method: 'POST',
        body: formData
      });
      
      // Pour les erreurs HTTP
      if (!response.ok) {
        console.error(`Erreur HTTP lors de l'upload: ${response.status} ${response.statusText}`);
        const errorText = await response.text();
        console.error('Détails de l\'erreur:', errorText);
        throw new Error(`Erreur serveur: ${response.status} ${response.statusText}`);
      }
      
      const data: UploadResponse = await response.json();
      
      console.log('Réponse d\'upload reçue:', data);
      
      if (data.success) {
        toast({
          title: 'Succès',
          description: data.message || 'Image téléchargée avec succès',
        });
        
        // Stocker le chemin du fichier téléchargé pour l'analyse
        setUploadedFilePath(data.filePath || null);
        setUploadedFileName(data.fileName || null);
        
        // Réinitialiser le formulaire
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        
        // Basculer vers l'onglet d'analyse
        setActiveTab("analyze");
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'Impossible de télécharger l\'image',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'upload:', error);
      
      let errorMessage = 'Impossible de télécharger l\'image';
      
      // Tenter d'extraire plus de détails sur l'erreur
      if (error instanceof Error) {
        errorMessage = `${errorMessage}: ${error.message}`;
      } else if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = `${errorMessage}: ${error.message}`;
      }
      
      toast({
        title: 'Erreur',
        description: errorMessage,
        variant: 'destructive'
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Analyser l'image téléchargée
  const analyzeImage = async () => {
    if (!uploadedFilePath) {
      toast({
        title: 'Erreur',
        description: 'Aucune image à analyser',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      setIsAnalyzing(true);
      
      const response = await fetch('/api/analyze-screen', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: uploadedFilePath
        })
      });
      
      // Meilleure gestion des erreurs HTTP
      if (!response.ok) {
        console.error(`Erreur HTTP lors de l'analyse: ${response.status} ${response.statusText}`);
        const errorText = await response.text();
        console.error('Détails de l\'erreur:', errorText);
        throw new Error(`Erreur serveur: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        // Traitez le résultat de l'analyse
        setAnalysisResult(data.result);
        
        toast({
          title: 'Analyse terminée',
          description: `Grade de l'écran: ${data.result.screen_condition_grade}`,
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
      
      let errorMessage = 'Impossible d\'analyser l\'image';
      
      // Tenter d'extraire plus de détails sur l'erreur
      if (error instanceof Error) {
        errorMessage = `${errorMessage}: ${error.message}`;
      } else if (error && typeof error === 'object' && 'message' in error) {
        errorMessage = `${errorMessage}: ${error.message}`;
      }
      
      toast({
        title: 'Erreur',
        description: errorMessage,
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
      case 'B': return 'default' as const;
      case 'C': return 'outline' as const;
      case 'D': return 'destructive' as const;
      default: return 'default' as const;
    }
  };

  return (
    <div className="container max-w-6xl py-6 space-y-6">
      <div className="flex flex-col space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Analyse d'écran</h1>
        <p className="text-muted-foreground">
          Téléversez une image d'écran pour une analyse détaillée avec notre système d'IA
        </p>
      </div>
      
      <div className="w-full">
        <Tabs defaultValue="upload" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="upload">Importer une image</TabsTrigger>
            <TabsTrigger value="analyze" disabled={!uploadedFilePath}>Analyser</TabsTrigger>
          </TabsList>
          
          <TabsContent value="upload">
            <Card>
              <CardHeader>
                <CardTitle>Téléversement d'image</CardTitle>
                <CardDescription>
                  Sélectionnez une image d'écran de téléphone à analyser
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUpload} className="space-y-4">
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
          </TabsContent>
          
          <TabsContent value="analyze">
            <Card>
              <CardHeader>
                <CardTitle>Analyse de l'écran</CardTitle>
                <CardDescription>
                  Lancez l'analyse approfondie de l'écran
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-6">
                <div className="grid md:grid-cols-2 gap-4 mb-6">
                  <div className="border rounded-lg overflow-hidden bg-background">
                    <div className="aspect-video flex items-center justify-center p-2">
                      {uploadedFilePath && (
                        <img 
                          src={`/${uploadedFilePath}`}
                          alt="Image à analyser"
                          className="max-h-full max-w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="p-3 bg-muted/40 border-t">
                      <p className="text-sm font-medium">{uploadedFileName || 'Image téléchargée'}</p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col">
                    <div className="flex-1 border rounded-lg p-4 space-y-4">
                      <h3 className="text-lg font-semibold">Instructions d'analyse</h3>
                      <p className="text-sm text-muted-foreground">
                        Notre système d'IA va analyser l'écran de votre appareil et détecter :
                      </p>
                      <ul className="text-sm space-y-2 ml-6 list-disc">
                        <li>Fissures et éclats de verre</li>
                        <li>Rayures importantes (immédiatement visibles)</li>
                        <li>Micro-rayures (visibles uniquement sous certains angles)</li>
                        <li>État général de la surface</li>
                      </ul>
                      <p className="text-sm text-muted-foreground mt-2">
                        L'écran doit être éteint pour une meilleure détection des rayures.
                      </p>
                    </div>
                    
                    <Button
                      className="mt-4 w-full"
                      disabled={isAnalyzing || !uploadedFilePath}
                      onClick={analyzeImage}
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          <span>Analyse en cours...</span>
                        </>
                      ) : (
                        <>
                          <Search className="mr-2 h-4 w-4" />
                          <span>Analyser l'écran</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
                
                {/* Résultats de l'analyse */}
                {analysisResult && (
                  <div className="border rounded-lg p-4">
                    <h3 className="text-xl font-bold mb-4">Résultats de l'analyse</h3>
                    
                    <div className="bg-muted/40 rounded-lg p-4 mb-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg font-bold">Grade:</span>
                        <Badge 
                          className="text-lg py-1 px-3" 
                          variant={getGradeBadgeVariant(analysisResult.screen_condition_grade)}
                        >
                          {analysisResult.screen_condition_grade}
                        </Badge>
                      </div>
                      
                      <div className="mt-2 h-3 w-full bg-secondary/30 relative rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all ${
                            analysisResult.screen_condition_grade === 'A+' ? 'bg-green-500' :
                            analysisResult.screen_condition_grade === 'A' ? 'bg-green-400' :
                            analysisResult.screen_condition_grade === 'B' ? 'bg-yellow-400' :
                            analysisResult.screen_condition_grade === 'C' ? 'bg-orange-500' :
                            'bg-red-500'
                          }`}
                          style={{ width: `${calculateScoreFromGrade(analysisResult.screen_condition_grade)}%` }}
                        />
                      </div>
                      
                      <div className="flex justify-between text-xs mt-1">
                        <span>0</span>
                        <span>Score: {analysisResult.score || calculateScoreFromGrade(analysisResult.screen_condition_grade)}/100</span>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-medium mb-1">Fissures</h4>
                        <p>{analysisResult.screen_cracks_present ? 
                          '⚠️ ' + analysisResult.screen_crack_description : 
                          '✓ Aucune fissure détectée'}</p>
                      </div>
                      
                      <div>
                        <h4 className="font-medium mb-1">Rayures importantes 
                          <span className="text-muted-foreground text-sm ml-2">({analysisResult.prominent_scratch_count})</span>
                        </h4>
                        {analysisResult.prominent_scratch_count > 0 ? (
                          <ul className="ml-5 list-disc">
                            {analysisResult.prominent_scratch_details.map((scratch, index) => (
                              <li key={index}><strong>{scratch.location}</strong>: {scratch.description}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>✓ Aucune rayure importante détectée</p>
                        )}
                      </div>
                      
                      <div>
                        <h4 className="font-medium mb-1">Micro-rayures 
                          <span className="text-muted-foreground text-sm ml-2">({analysisResult.minor_scratch_count})</span>
                        </h4>
                        {analysisResult.minor_scratch_count > 0 ? (
                          <ul className="ml-5 list-disc">
                            {analysisResult.minor_scratch_locations.map((location, index) => (
                              <li key={index}>{location}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>✓ Aucune micro-rayure détectée</p>
                        )}
                      </div>
                      
                      <div>
                        <h4 className="font-medium mb-1">Saleté et traces</h4>
                        <p>{analysisResult.dirt_smudges_observed}</p>
                      </div>
                      
                      {analysisResult.uncertain_marks_observed !== 'None observed' && (
                        <div>
                          <h4 className="font-medium mb-1">Marques incertaines</h4>
                          <p>{analysisResult.uncertain_marks_observed}</p>
                        </div>
                      )}
                      
                      {analysisResult.assessment_notes && (
                        <div>
                          <h4 className="font-medium mb-1">Notes d'évaluation</h4>
                          <p className="text-sm text-muted-foreground">{analysisResult.assessment_notes}</p>
                        </div>
                      )}
                      
                      {analysisResult.executionTime && (
                        <div className="text-xs text-muted-foreground mt-6">
                          Temps d'analyse: {Math.round(analysisResult.executionTime / 100) / 10} secondes
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}