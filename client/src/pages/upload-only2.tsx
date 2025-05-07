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
import { GeminiAnalysisButton } from '@/components/evaluation/gemini-analysis-button';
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

// Types pour les données d'analyse de grille
interface GridZoneAnalysis {
  micro_scratches: number;
  deep_scratches: number;
  other_defects: string[];
  defect_details?: string[];
}

interface GridAnalysis {
  top_left: GridZoneAnalysis;
  top_center: GridZoneAnalysis;
  top_right: GridZoneAnalysis;
  middle_left: GridZoneAnalysis;
  middle_center: GridZoneAnalysis;
  middle_right: GridZoneAnalysis;
  bottom_left: GridZoneAnalysis;
  bottom_center: GridZoneAnalysis;
  bottom_right: GridZoneAnalysis;
  [key: string]: GridZoneAnalysis;
}

interface DefectDetail {
  type: string;
  location: string;
  position: { x: number; y: number } | string;
  length_mm?: number;
  width_mm?: number;
  orientation?: string;
  description: string;
}

// Types pour les données d'analyse OpenAI
interface AnalysisResult {
  partType: string;
  score: number;
  grade: string;
  details: string;
  microScratches: number;
  normalScratches: number;
  hasDirt: boolean;
  isCracked: boolean;
  hasProtector?: boolean;
  isScreenOn?: boolean;
  defects: string[];
  executionTime?: number;
  
  // Nouveaux champs pour l'analyse par grille
  micro_scratch_count?: number;
  deep_scratch_count?: number;
  cracks_detected?: boolean;
  dirt_or_smudges?: boolean;
  screen_status?: string;
  screen_protector_detected?: boolean;
  explanation?: string;
  detailed_analysis?: string;
  grid_analysis?: GridAnalysis;
  defects_map?: DefectDetail[];
  analysisMessage?: string;
  analysisError?: boolean;
}

// Nouveaux types pour l'analyse Gemini
interface GeminiAnalysisResult {
  overall_grade: string;
  grade_justification: string;
  screen_cracks: string;
  scratch_count: number;
  scratch_locations: string;
  frame_damage: string;
  other_damage: string;
  limitations: string;
  score: number;
  executionTime?: number;
  rawResponse?: string;
  
  // Champs supplémentaires possibles
  analysisText?: string;
  error?: string;
}

export default function UploadOnly2() {
  const [selectedPartType, setSelectedPartType] = useState<string>('screen');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedFileForAnalysis, setSelectedFileForAnalysis] = useState<UploadedFile | null>(null);
  const [activeTab, setActiveTab] = useState<string>("upload");
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [geminiResult, setGeminiResult] = useState<GeminiAnalysisResult | null>(null);
  const [analyzeProvider, setAnalyzeProvider] = useState<'gemini'|'openai'>('gemini');
  const [screenScore, setScreenScore] = useState<any>(null);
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

  // Charger la liste des fichiers uploadés
  const loadUploadedFiles = async (partType: string = '') => {
    try {
      setIsLoading(true);
      // Modification: utiliser fetch directement avec les en-têtes Accept pour forcer JSON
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
        // Pour la réponse de l'API: si le fichier contient déjà le type, l'extraire
        setUploadedFiles(data.files.map((fileName: string) => {
          // Vérifier si le nom du fichier contient déjà le type (format: "type/nom")
          const hasTypeInName = fileName.includes('/');
          
          let extractedFileName = fileName;
          let extractedType = data.partType;
          
          // Si le nom contient le type, les extraire
          if (hasTypeInName) {
            const parts = fileName.split('/');
            extractedType = parts[0];
            extractedFileName = parts[1];
          }
          
          return {
            fileName: extractedFileName,
            filePath: hasTypeInName ? `uploads/${fileName}` : `uploads/${data.partType}/${fileName}`,
            partType: extractedType,
            fileSize: 0, // Taille non connue depuis l'API
            uploadTime: new Date().toISOString() // Date non connue depuis l'API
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
      // Créer une URL pour la prévisualisation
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
      
      // Créer un FormData pour l'upload
      const formData = new FormData();
      formData.append('image', selectedFile);
      formData.append('partType', selectedPartType);
      
      // Envoyer la requête avec les en-têtes Accept et X-Requested-With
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
        
        // Recharger la liste complète des fichiers depuis le serveur car 
        // les anciens fichiers ont été supprimés
        await loadUploadedFiles(selectedPartType);
        
        // Réinitialiser le formulaire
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
    setGeminiResult(null); // Réinitialiser les résultats d'analyse
    setActiveTab("analysis"); // Basculer vers l'onglet de visualisation
  };
  
  // Analyser l'image avec Gemini
  const analyzeWithGemini = async () => {
    if (!selectedFileForAnalysis) return;
    
    try {
      // Réinitialiser les états
      setIsAnalyzing(true);
      setScreenScore(null);
      
      // Appeler l'API d'analyse Gemini
      const response = await fetch('/api/analyze-with-gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          filePath: selectedFileForAnalysis.filePath,
          partType: selectedFileForAnalysis.partType
        })
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        // Enregistrer le résultat de l'analyse
        setGeminiResult(data.result);
        toast({
          title: 'Analyse terminée',
          description: 'L\'analyse d\'image avec Gemini est terminée',
        });
        
        // Pour les écrans, calculer automatiquement le score
        if (selectedFileForAnalysis.partType === 'screen') {
          try {
            await getScreenScore(selectedFileForAnalysis.filePath, data.result);
          } catch (scoreError) {
            console.error("Erreur lors du calcul automatique du score:", scoreError);
          }
        }
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'L\'analyse a échoué',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse avec Gemini:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible d\'analyser l\'image avec Gemini',
        variant: 'destructive'
      });
    } finally {
      setIsAnalyzing(false);
    }
  };
  
  // Obtenir le score d'écran basé sur une analyse Gemini
  const getScreenScore = async (filePath: string, geminiAnalysisResult: GeminiAnalysisResult) => {
    try {
      setIsScoring(true);
      
      const response = await fetch('/api/screen-scoring', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          filePath: filePath,
          geminiAnalysis: geminiAnalysisResult,
          // Ajout du nouveau prompt d'évaluation d'écran
          newPrompt: `Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre unique tâche est d'attribuer UNE SEULE note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation spécifique suivante :
Échelle de Notation de l'Écran :
A+ : État parfait. Aucune micro-rayure, rayure ou défaut visible.
A : Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
B : Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures distinctes mais non profondes.
C : Présence de nombreuses rayures distinctes et visibles, potentiellement certaines plus profondes, OU présence d'au moins une rayure individuelle dont la longueur dépasse 20% de la plus grande dimension de l'écran. Usure claire. Pas de fissures.
D : Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.
Règles importantes :
Priorité à la note D : Toute fissure ou éclat entraîne automatiquement la note 'D', annulant toute autre considération (y compris la règle de la grande rayure pour la note C).
Focus exclusif : Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
Base visuelle : Basez la note uniquement sur les preuves clairement visibles dans l'image.
Format de la Réponse :
Votre réponse doit consister UNIQUEMENT en la note attribuée (par exemple : 'A+', 'C', 'D'). N'ajoutez aucune explication, justification ou texte supplémentaire.`
        })
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setScreenScore(data.result);
        console.log('Score d\'écran calculé avec le nouveau prompt:', data.result);
      } else {
        console.error('Erreur lors du scoring automatique:', data.error);
      }
    } catch (error) {
      console.error('Erreur lors du calcul du score d\'écran:', error);
    } finally {
      setIsScoring(false);
    }
  };
  
  // Notation manuelle de l'écran avec l'échelle A+,A,B,C,D basée sur l'analyse Gemini
  const scoreScreen = async () => {
    if (!selectedFileForAnalysis) return;
    
    // Vérifier que l'image est bien une image d'écran
    if (selectedFileForAnalysis.partType !== 'screen') {
      toast({
        title: 'Type d\'image incorrect',
        description: 'Le scoring précis d\'écran ne fonctionne qu\'avec les images d\'écran',
        variant: 'destructive'
      });
      return;
    }
    
    // Vérifier que l'analyse Gemini a déjà été effectuée
    if (!geminiResult) {
      toast({
        title: 'Analyse requise',
        description: 'Veuillez d\'abord analyser l\'image avec Gemini pour obtenir un scoring précis',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      setIsScoring(true);
      setScreenScore(null); // Réinitialiser les résultats précédents
      
      // Appel avec le nouveau prompt d'analyse
      const response = await fetch('/api/screen-scoring', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          filePath: selectedFileForAnalysis.filePath,
          geminiAnalysis: geminiResult,
          newPrompt: `Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant l'écran d'un smartphone. Votre unique tâche est d'attribuer UNE SEULE note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation spécifique suivante :
Échelle de Notation de l'Écran :
A+ : État parfait. Aucune micro-rayure, rayure ou défaut visible.
A : Présence uniquement de quelques micro-rayures très fines, à peine visibles. Aucune rayure distincte.
B : Présence de micro-rayures ET d'un petit nombre (environ 1-4) de rayures distinctes mais non profondes.
C : Présence de nombreuses rayures distinctes et visibles, potentiellement certaines plus profondes, OU présence d'au moins une rayure individuelle dont la longueur dépasse 20% de la plus grande dimension de l'écran. Usure claire. Pas de fissures.
D : Présence d'au moins une fissure ou un éclat visible sur le verre de l'écran.
Règles importantes :
Priorité à la note D : Toute fissure ou éclat entraîne automatiquement la note 'D', annulant toute autre considération (y compris la règle de la grande rayure pour la note C).
Focus exclusif : Concentrez-vous EXCLUSIVEMENT sur la surface vitrée de l'écran. Ignorez l'état du cadre, de la caméra ou d'autres parties du téléphone pour cette notation.
Base visuelle : Basez la note uniquement sur les preuves clairement visibles dans l'image.
Format de la Réponse :
Votre réponse doit consister UNIQUEMENT en la note attribuée (par exemple : 'A+', 'C', 'D'). N'ajoutez aucune explication, justification ou texte supplémentaire.`
        })
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setScreenScore(data.result);
        toast({
          title: 'Scoring terminé',
          description: `Écran noté: ${data.result.grade}`,
        });
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'Le scoring a échoué',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors du scoring d\'écran:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de scorer l\'écran',
        variant: 'destructive'
      });
    } finally {
      setIsScoring(false);
    }
  };

  // Obtenir le libellé du type de partie
  const getPartTypeLabel = (typeId: string): string => {
    const partType = partTypes.find(type => type.id === typeId);
    return partType ? partType.label : typeId;
  };

  // Format pour l'affichage de la note/grade
  const getGradeBadgeVariant = (grade: string): "outline" | "secondary" | "destructive" | "default" => {
    switch (grade) {
      case 'A+':
      case 'A':
        return 'default'; // vert
      case 'B+':
      case 'B':
        return 'secondary'; // bleu
      case 'C+':
      case 'C':
        return 'outline'; // gris
      case 'D':
      case 'E':
      default:
        return 'destructive'; // rouge
    }
  };

  // Charger la liste des fichiers au premier rendu
  useEffect(() => {
    loadUploadedFiles();
  }, []);

  return (
    <div className="container max-w-4xl mx-auto py-10">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-1">Gestion d'images et analyse Gemini</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            Téléchargez, visualisez et analysez des images de téléphone avec l'IA Gemini.
          </p>
        </div>
        
        <Tabs defaultValue="upload" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="upload">
              <Upload className="mr-2 h-4 w-4" />
              Upload d'images
            </TabsTrigger>
            <TabsTrigger value="analysis">
              <Search className="mr-2 h-4 w-4" />
              Visualisation d'images
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="upload" className="space-y-6">
            {/* Formulaire d'upload */}
            <Card>
              <CardHeader>
                <CardTitle>Télécharger une nouvelle image</CardTitle>
                <CardDescription>Sélectionnez une image pour une partie spécifique du téléphone</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="partType">Type de partie</Label>
                    <Select value={selectedPartType} onValueChange={handlePartTypeChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionnez un type..." />
                      </SelectTrigger>
                      <SelectContent>
                        {partTypes.map(type => (
                          <SelectItem key={type.id} value={type.id}>{type.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="image">Image</Label>
                    <Input
                      id="image"
                      type="file"
                      ref={fileInputRef}
                      accept="image/jpeg, image/png, image/gif, image/webp"
                      onChange={handleFileChange}
                      className="cursor-pointer"
                    />
                  </div>
                  
                  {previewUrl && (
                    <div className="my-4 border rounded-md overflow-hidden">
                      <img 
                        src={previewUrl} 
                        alt="Prévisualisation" 
                        className="w-full h-auto max-h-96 object-contain"
                      />
                    </div>
                  )}
                  
                  <Button type="submit" disabled={isUploading || !selectedFile} className="w-full">
                    {isUploading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        <span>Téléchargement...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        <span>Télécharger</span>
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
            
            {/* Liste des images téléchargées */}
            <Card>
              <CardHeader>
                <CardTitle>Images téléchargées</CardTitle>
                <CardDescription>Liste des images téléchargées récemment</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center items-center py-10">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : uploadedFiles.length === 0 ? (
                  <div className="text-center py-10 text-muted-foreground">
                    <ImageIcon className="h-10 w-10 mx-auto mb-2" />
                    <p>Aucune image téléchargée</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {uploadedFiles.map((file, index) => (
                      <div key={index} className="border rounded-md p-3 flex flex-col hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                        <div className="relative aspect-video mb-2 bg-gray-100 dark:bg-gray-800 rounded-md overflow-hidden">
                          <img 
                            src={`/${file.filePath}`} 
                            alt={file.fileName}
                            className="w-full h-full object-contain"
                            loading="lazy"
                          />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium truncate" title={file.fileName}>{file.fileName}</p>
                          <p className="text-xs text-muted-foreground">Type: {getPartTypeLabel(file.partType)}</p>
                        </div>
                        <div className="flex justify-end mt-2 gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => viewImage(file)}
                          >
                            <Search className="h-4 w-4 mr-1" />
                            Visualiser
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
              <CardFooter>
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => loadUploadedFiles(selectedPartType)}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Actualiser la liste</span>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
          
          <TabsContent value="analysis" className="space-y-6">
            {!selectedFileForAnalysis ? (
              <Card>
                <CardContent className="text-center py-10">
                  <ImageIcon className="h-10 w-10 mx-auto mb-2 text-muted-foreground" />
                  <p className="font-medium">Aucune image sélectionnée</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Sélectionnez une image dans l'onglet "Upload d'images" pour la visualiser
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Analyse d'image avec Gemini</span>
                    {geminiResult && (
                      <Badge 
                        className="ml-2" 
                        variant={
                          geminiResult.overall_grade === "Excellent" || geminiResult.overall_grade === "Good" 
                            ? "default" 
                            : geminiResult.overall_grade === "Fair" 
                              ? "secondary" 
                              : "destructive"
                        }
                      >
                        {geminiResult.overall_grade} - {geminiResult.score}/100
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    {getPartTypeLabel(selectedFileForAnalysis.partType)} - {selectedFileForAnalysis.fileName}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-col gap-6">
                    <div className="border rounded-md overflow-hidden bg-gray-100 dark:bg-gray-800">
                      <img 
                        src={`/${selectedFileForAnalysis.filePath}`} 
                        alt={selectedFileForAnalysis.fileName}
                        className="w-full h-auto object-contain"
                      />
                    </div>

                    {/* Informations sur l'image */}
                    <div className="mt-4">
                      <h3 className="text-lg font-semibold mb-2">Informations sur l'image</h3>
                      <div className="space-y-1">
                        <p className="text-sm"><span className="font-medium">Nom du fichier:</span> {selectedFileForAnalysis.fileName}</p>
                        <p className="text-sm"><span className="font-medium">Type:</span> {getPartTypeLabel(selectedFileForAnalysis.partType)}</p>
                        <p className="text-sm"><span className="font-medium">Chemin:</span> {selectedFileForAnalysis.filePath}</p>
                      </div>
                    </div>

                    {/* Résultats de l'analyse Gemini */}
                    {geminiResult ? (
                      <div className="mt-4 p-4 border rounded-md">
                        <h3 className="text-lg font-semibold mb-4">Résultat d'analyse avec Gemini</h3>
                        
                        <div className="space-y-4">
                          <div>
                            <h4 className="font-medium mb-2">État général</h4>
                            <p className="text-sm">{geminiResult.grade_justification}</p>
                          </div>
                          
                          <Separator />
                          
                          {/* Note écran standardisée (générée automatiquement) */}
                          {selectedFileForAnalysis?.partType === 'screen' && (
                            <div className="mb-4">
                              {isScoring ? (
                                <div className="flex items-center justify-center py-4">
                                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                  <span className="ml-2">Calcul de la note écran...</span>
                                </div>
                              ) : screenScore ? (
                                <div className="p-4 border rounded-xl bg-gray-50 dark:bg-gray-900">
                                  <div className="text-center mb-2">
                                    <span className="text-base font-semibold">Note écran standardisée: </span>
                                    <Badge 
                                      className="text-xl py-1 px-3 ml-2" 
                                      variant={getGradeBadgeVariant(screenScore.grade)}
                                    >
                                      {screenScore.grade}
                                    </Badge>
                                  </div>
                                  <div className="mt-2 h-3 w-full bg-secondary relative rounded-full overflow-hidden">
                                    <div 
                                      className={`h-full transition-all ${
                                        screenScore.score >= 90 ? "bg-green-500" :
                                        screenScore.score >= 75 ? "bg-blue-500" :
                                        screenScore.score >= 60 ? "bg-yellow-500" :
                                        "bg-red-500"
                                      }`}
                                      style={{ width: `${screenScore.score}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-between text-xs mt-1">
                                    <span>0</span>
                                    <span>Score: {screenScore.score}</span>
                                    <span>100</span>
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-3">
                                    {screenScore.details}
                                  </p>
                                </div>
                              ) : null}
                            </div>
                          )}
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <h4 className="font-medium mb-2">Fissures d'écran</h4>
                              <p className="text-sm">{geminiResult.screen_cracks}</p>
                            </div>
                            
                            <div>
                              <h4 className="font-medium mb-2">Rayures ({geminiResult.scratch_count})</h4>
                              <p className="text-sm">{geminiResult.scratch_locations}</p>
                            </div>
                          </div>
                          
                          <Separator />
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <h4 className="font-medium mb-2">Dommages sur le cadre</h4>
                              <p className="text-sm">{geminiResult.frame_damage}</p>
                            </div>
                            
                            <div>
                              <h4 className="font-medium mb-2">Autres dommages</h4>
                              <p className="text-sm">{geminiResult.other_damage}</p>
                            </div>
                          </div>
                          
                          <Separator />
                          
                          <div>
                            <h4 className="font-medium mb-2">Limites de l'analyse</h4>
                            <p className="text-sm text-muted-foreground">{geminiResult.limitations}</p>
                          </div>
                          
                          {geminiResult.executionTime && (
                            <div className="text-right text-xs text-muted-foreground">
                              Temps d'analyse: {(geminiResult.executionTime / 1000).toFixed(2)}s
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <Alert className="mt-4">
                        <Sparkles className="h-4 w-4 mr-2" />
                        <AlertTitle>Analyse d'image disponible</AlertTitle>
                        <AlertDescription>
                          Utilisez l'analyse avec Gemini pour obtenir une évaluation détaillée de l'état du téléphone.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="flex flex-col gap-2">
                  {/* Zone d'affichage du résultat de scoring */}
                  {screenScore && (
                    <div className="mb-4 p-4 border rounded-xl bg-gray-50 dark:bg-gray-900">
                      <div className="text-center mb-2">
                        <span className="text-3xl font-bold">Grade: </span>
                        <Badge 
                          className="text-xl py-1 px-3 ml-2" 
                          variant={getGradeBadgeVariant(screenScore.grade)}
                        >
                          {screenScore.grade}
                        </Badge>
                      </div>
                      <div className="mt-2 h-3 w-full bg-secondary relative rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all ${
                            screenScore.score >= 90 ? "bg-green-500" :
                            screenScore.score >= 75 ? "bg-blue-500" :
                            screenScore.score >= 60 ? "bg-yellow-500" :
                            "bg-red-500"
                          }`}
                          style={{ width: `${screenScore.score}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs mt-1">
                        <span>0</span>
                        <span>Score: {screenScore.score}</span>
                        <span>100</span>
                      </div>
                      
                      <div className="text-xs text-right text-muted-foreground mt-2">
                        {screenScore.executionTime && (
                          <span>Temps d'analyse: {(screenScore.executionTime / 1000).toFixed(2)}s</span>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {/* Boutons d'analyse */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* Bouton d'analyse Gemini */}
                    {!geminiResult ? (
                      <Button 
                        className="w-full"
                        onClick={analyzeWithGemini}
                        disabled={isAnalyzing || isScoring}
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            <span>Analyse en cours...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="mr-2 h-4 w-4" />
                            <span>Analyser avec Gemini</span>
                          </>
                        )}
                      </Button>
                    ) : (
                      <Button 
                        variant="outline"
                        className="w-full"
                        onClick={() => setGeminiResult(null)}
                      >
                        <ScrollText className="mr-2 h-4 w-4" />
                        <span>Réinitialiser l'analyse</span>
                      </Button>
                    )}
                    
                    {/* Bouton de scoring d'écran */}
                    {selectedFileForAnalysis?.partType === 'screen' && (
                      !screenScore ? (
                        <Button 
                          className="w-full" 
                          variant="secondary"
                          onClick={scoreScreen}
                          disabled={isScoring || isAnalyzing}
                        >
                          {isScoring ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              <span>Evaluation...</span>
                            </>
                          ) : (
                            <>
                              <BarChart3 className="mr-2 h-4 w-4" />
                              <span>Noter l'écran (A+,A,B,C,D)</span>
                            </>
                          )}
                        </Button>
                      ) : (
                        <Button 
                          variant="outline"
                          className="w-full"
                          onClick={() => setScreenScore(null)}
                        >
                          <ScrollText className="mr-2 h-4 w-4" />
                          <span>Réinitialiser le scoring</span>
                        </Button>
                      )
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
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}