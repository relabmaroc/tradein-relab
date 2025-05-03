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

// Types pour les données d'analyse détaillée d'écran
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

// Renommer pour éviter les conflits
export default function UploadOnly3() {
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
  const [isScoring, setIsScoring] = useState<boolean>(false);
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
      const response = await fetch(`/api/upload-only2/list/${partType}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setUploadedFiles(data.files.map((fileName: string) => {
          const hasTypeInName = fileName.includes('/');
          
          let extractedFileName = fileName;
          let extractedType = data.partType;
          
          if (hasTypeInName) {
            const parts = fileName.split('/');
            extractedType = parts[0];
            extractedFileName = parts[1];
          }
          
          return {
            fileName: extractedFileName,
            filePath: hasTypeInName ? `uploads/${fileName}` : `uploads/${data.partType}/${fileName}`,
            partType: extractedType,
            fileSize: 0,
            uploadTime: new Date().toISOString()
          };
        }));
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
      
      const response = await fetch('/api/upload-only2', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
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
    setActiveTab("analysis"); // Basculer vers l'onglet de visualisation
  };
  
  // Analyser l'image avec notre nouveau prompt détaillé
  const analyzeWithDetailedPrompt = async () => {
    if (!selectedFileForAnalysis) return;
    
    try {
      setIsAnalyzing(true);
      
      // Utilisons l'API screen-scoring avec le paramètre detailedPrompt pour notre nouvelle méthode JSON
      const response = await fetch('/api/screen-scoring', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          filePath: selectedFileForAnalysis.filePath,
          detailedPrompt: `Act as a highly meticulous smartphone screen condition assessor, specializing in identifying and quantifying defects **only on the screen surface**. You will be provided with an image showing the screen of a smartphone.

Your task is to analyze the screen glass for **cracks, scratches (differentiating between prominent and minor, and noting their locations), and significant dirt/smudges**, count the relevant defects, and then assign a specific **Screen Condition Grade** based *only* on the criteria below.

**Defect Definitions & Categorization:**
*   **Crack:** A fracture *through* the glass (line, jagged, spiderweb).
*   **Prominent Scratch:** A scratch that is **immediately noticeable** under normal viewing conditions. Stands out due to **length, depth, width, or contrast**.
*   **Minor Scratch:** A scratch that is **not immediately obvious**. Requires **closer inspection, specific lighting angles, or tilting** to be clearly seen. Includes hairline, fine, short, or faint scratches.
*   **Dirt/Smudge:** Surface contaminants (fingerprints, dust, residue). Note presence but **do not factor into the A+/A/B/C/D grade**.

**Location Descriptors:** Use simple terms like: top-left, top-center, top-right, middle-left, center, middle-right, bottom-left, bottom-center, bottom-right, near [specific] edge.

**Analysis & Counting:**
1.  **Screen Cracks:** Determine if any cracks are present (True/False). If True, describe location and pattern.
2.  **Screen Scratches:**
    *   Identify and count distinct **Prominent Scratches**. For each, record its location and a brief description (e.g., length, shape).
    *   Identify and count distinct **Minor Scratches**. For each, record its location.
3.  **Dirt/Smudges:** Note any significant observations.

**Screen Condition Grading Rules (Apply in this order):**
1.  **Grade D:** If \`screen_cracks_present\` is True.
2.  **Grade C:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 1 or more.
3.  **Grade B:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 5 or more (considered "numerous").
4.  **Grade A:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is between 2 and 4 (inclusive).
5.  **Grade A+:** If \`screen_cracks_present\` is False, AND \`prominent_scratch_count\` is 0, AND \`minor_scratch_count\` is 0 or 1.

**Handling Uncertainty:**
*   If a mark is ambiguous (dust vs. faint scratch), do *not* include it in scratch counts. Mention in \`uncertain_marks_observed\`.

**Output Format:**
*   Provide your analysis strictly in the following JSON format. The \`screen_condition_grade\` must be determined using the rules above based on your defect findings. Populate all location fields accurately.

**JSON Output Structure:**

{
  "analysis_target": "Screen Surface Defects & Grade (Cracks, Prominent/Minor Scratches with Locations, Dirt)",
  "screen_condition_grade": "string", // Must be one of: "A+", "A", "B", "C", "D"
  "screen_cracks_present": boolean,
  "screen_crack_description": "string", // Describe if present, or "None observed"
  "prominent_scratch_count": number,
  "minor_scratch_count": number,
  "total_distinct_scratch_count": number, // Sum of prominent and minor counts
  "prominent_scratch_details": [ // List of objects, one per prominent scratch
    {
      "location": "string", // e.g., "center", "top-left"
      "description": "string" // e.g., "~1.5cm distinct diagonal line", "deep short mark"
    }
    // Add more objects as needed, or leave empty [] if count is 0
  ],
  "minor_scratch_locations": [ // List of strings, one per minor scratch
    "string" // e.g., "top-right", "middle-left near edge", "bottom-center"
    // Add more strings as needed, or leave empty [] if count is 0
  ],
  "dirt_smudges_observed": "string", // Describe significant dirt/smudges, or "None significant observed"
  "uncertain_marks_observed": "string", // Describe ambiguous marks, or "None observed"
  "assessment_notes": "string" // Notes on image quality/factors affecting assessment
}`
        })
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success && data.result) {
        let analysisData: any;
        
        // Vérifier si les données viennent directement du résultat ou sont encapsulées dans raw_analysis
        if (data.result.raw_analysis) {
          analysisData = data.result.raw_analysis;
        } else if (data.result.screen_condition_grade || data.result._raw) {
          // Si les données sont directement dans result ou avec une clé _raw
          analysisData = data.result._raw ? JSON.parse(data.result._raw) : data.result;
        } else {
          throw new Error('Format de réponse inattendu');
        }
        
        // Nettoyer et normaliser les données
        const cleanedData = {
          ...analysisData,
          // Ajouter ou remplacer le score basé sur le grade
          score: calculateScoreFromGrade(analysisData.screen_condition_grade),
          // Utiliser le temps d'exécution fourni ou zéro par défaut
          executionTime: data.result.executionTime || analysisData.executionTime || 0
        };
        
        // Mettre à jour l'état
        setScreenAnalysis(cleanedData);
        
        toast({
          title: 'Analyse terminée',
          description: `Analyse détaillée de l'écran: Grade ${cleanedData.screen_condition_grade}`,
        });
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'L\'analyse détaillée a échoué',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse détaillée:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'analyser l\'image avec le prompt détaillé',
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
        <h1 className="text-3xl font-bold tracking-tight">Analyse détaillée d'écran</h1>
        <p className="text-muted-foreground">
          Téléversez une image d'écran pour une analyse détaillée avec comptage précis des rayures
        </p>
      </div>
      
      <div className="w-full">
        <Tabs defaultValue="upload" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="upload">Importer une image</TabsTrigger>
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
                    Analyse détaillée de l'écran avec le prompt amélioré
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
                                  screenAnalysis.score && screenAnalysis.score >= 90 ? "bg-green-500" :
                                  screenAnalysis.score && screenAnalysis.score >= 75 ? "bg-blue-500" :
                                  screenAnalysis.score && screenAnalysis.score >= 50 ? "bg-yellow-500" :
                                  "bg-red-500"
                                }`}
                                style={{ width: `${screenAnalysis.score}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-xs mt-1">
                              <span>0</span>
                              <span>Score: {screenAnalysis.score}</span>
                              <span>100</span>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <h4 className="font-medium">Évaluation des fissures</h4>
                            <div className="flex items-center space-x-2">
                              {screenAnalysis.screen_cracks_present ? (
                                <XCircle className="h-5 w-5 text-destructive" />
                              ) : (
                                <CheckCircle className="h-5 w-5 text-success" />
                              )}
                              <p className="text-sm">{screenAnalysis.screen_crack_description}</p>
                            </div>
                          </div>
                          
                          <div className="space-y-2">
                            <h4 className="font-medium">Évaluation des rayures</h4>
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-1">
                                <p className="text-sm font-medium">Rayures importantes: {screenAnalysis.prominent_scratch_count}</p>
                                {screenAnalysis.prominent_scratch_details.length > 0 ? (
                                  <ul className="text-sm space-y-1 list-disc list-inside">
                                    {screenAnalysis.prominent_scratch_details.map((scratch, index) => (
                                      <li key={index}><span className="font-medium">{scratch.location}:</span> {scratch.description}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-sm text-muted-foreground">Aucune rayure importante détectée</p>
                                )}
                              </div>
                              
                              <div className="space-y-1">
                                <p className="text-sm font-medium">Micro-rayures: {screenAnalysis.minor_scratch_count}</p>
                                {screenAnalysis.minor_scratch_locations.length > 0 ? (
                                  <ul className="text-sm space-y-1 list-disc list-inside">
                                    {screenAnalysis.minor_scratch_locations.map((location, index) => (
                                      <li key={index}>{location}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-sm text-muted-foreground">Aucune micro-rayure détectée</p>
                                )}
                              </div>
                            </div>
                          </div>
                          
                          <Separator />
                          
                          <div className="space-y-2">
                            <h4 className="font-medium">Autres observations</h4>
                            <div className="space-y-2">
                              <p className="text-sm"><span className="font-medium">Saleté/Traces:</span> {screenAnalysis.dirt_smudges_observed}</p>
                              {screenAnalysis.uncertain_marks_observed !== "None observed" && (
                                <p className="text-sm"><span className="font-medium">Marques ambiguës:</span> {screenAnalysis.uncertain_marks_observed}</p>
                              )}
                              <p className="text-sm"><span className="font-medium">Notes d'évaluation:</span> {screenAnalysis.assessment_notes}</p>
                            </div>
                          </div>
                          
                          {screenAnalysis.executionTime && (
                            <div className="text-right text-xs text-muted-foreground">
                              Temps d'analyse: {(screenAnalysis.executionTime / 1000).toFixed(2)}s
                            </div>
                          )}
                        </div>
                      ) : (
                        <Alert className="mt-4">
                          <Sparkles className="h-4 w-4 mr-2" />
                          <AlertTitle>Analyse détaillée disponible</AlertTitle>
                          <AlertDescription>
                            Utilisez le bouton ci-dessous pour lancer l'analyse détaillée de cette image d'écran.
                            Cette analyse identifiera précisément les rayures et autres défauts.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="flex flex-col space-y-2">
                  <div className="w-full space-y-2">
                    {/* Bouton d'analyse détaillée */}
                    {!screenAnalysis ? (
                      <Button 
                        className="w-full" 
                        onClick={analyzeWithDetailedPrompt}
                        disabled={isAnalyzing || !selectedFileForAnalysis}
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            <span>Analyse en cours...</span>
                          </>
                        ) : (
                          <>
                            <Search className="mr-2 h-4 w-4" />
                            <span>Analyser avec le prompt détaillé</span>
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button 
                        variant="outline"
                        className="w-full"
                        onClick={() => setScreenAnalysis(null)}
                      >
                        <ScrollText className="mr-2 h-4 w-4" />
                        <span>Réinitialiser l'analyse</span>
                      </Button>
                    )}
                  </div>
                  
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => setActiveTab("upload")}
                  >
                    Retourner à la liste des images
                  </Button>
                </CardFooter>
              </Card>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center h-[400px]">
                  <ImageIcon className="h-10 w-10 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium">Aucune image sélectionnée</h3>
                  <p className="text-muted-foreground text-center mt-2">
                    Veuillez téléverser une image et la sélectionner pour l'analyse
                  </p>
                  <Button 
                    variant="secondary" 
                    className="mt-4"
                    onClick={() => setActiveTab("upload")}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    <span>Aller à l'upload</span>
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}