import { useState, useRef, useEffect, ChangeEvent, FormEvent } from 'react';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, CheckCircle, AlertCircle, Image as ImageIcon, BarChart3, Search, 
        CheckCircle2, XCircle, ScrollText } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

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

// Types pour les données d'analyse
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

export default function UploadOnly() {
  const [selectedPartType, setSelectedPartType] = useState<string>('screen');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [selectedFileForAnalysis, setSelectedFileForAnalysis] = useState<UploadedFile | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<string>("upload");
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
      const response = await apiRequest('GET', `/api/upload-only/list/${partType}`);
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
      
      // Envoyer la requête
      const response = await fetch('/api/upload-only', {
        method: 'POST',
        body: formData
      });
      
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

  // Analyser une image
  const analyzeImage = async (file: UploadedFile) => {
    try {
      setIsAnalyzing(true);
      setSelectedFileForAnalysis(file);
      setActiveTab("analysis"); // Basculer vers l'onglet d'analyse
      
      // Appeler l'API d'analyse
      const response = await apiRequest('POST', '/api/analyze-image', {
        filePath: file.filePath,
        partType: file.partType
      });
      
      const data = await response.json();
      
      if (data.success) {
        // S'assurer que les pénalités sont correctement appliquées
        const result = data.result;
        
        // Debug du score
        console.log('Score reçu du serveur:', result.score);
        console.log('Micro-rayures:', result.micro_scratch_count, 'x -3 =', result.micro_scratch_count * -3);
        console.log('Rayures profondes:', result.deep_scratch_count, 'x -15 =', result.deep_scratch_count * -15);
        
        // Recalculer le score selon les critères de Relab
        let expectedScore = 100; // Score initial pour un appareil parfait
        
        // Pénalités pour micro-rayures : -3 points par micro-rayure
        const microCount = (result.micro_scratch_count || result.microScratches || 0);
        expectedScore -= microCount * 3;
        
        // Pénalités pour rayures profondes : -15 points par rayure profonde
        const deepCount = (result.deep_scratch_count || result.normalScratches || 0);
        expectedScore -= deepCount * 15;
        
        // Pénalités pour les fissures : -45 points
        if (result.cracks_detected || result.isCracked) {
          expectedScore -= 45;
        }
        
        // Pénalités pour la saleté : -8 points
        if (result.dirt_or_smudges || result.hasDirt) {
          expectedScore -= 8;
        }
        
        // S'assurer que le score reste dans les limites 0-100
        expectedScore = Math.max(0, Math.min(100, expectedScore));
        
        // Si le score est différent de celui attendu, corriger localement
        if (Math.abs(result.score - expectedScore) > 1) {
          console.log(`Correction du score: ${result.score} → ${expectedScore}`);
          result.score = expectedScore;
          
          // Mise à jour du grade en fonction du score
          if (result.score >= 95) result.grade = "A+";
          else if (result.score >= 88) result.grade = "A";
          else if (result.score >= 80) result.grade = "B+";
          else if (result.score >= 75) result.grade = "B";
          else if (result.score >= 70) result.grade = "C+";
          else if (result.score >= 60) result.grade = "C";
          else if (result.score >= 50) result.grade = "D";
          else result.grade = "E";
        }
        
        setAnalysisResult(result);
        toast({
          title: 'Analyse terminée',
          description: 'L\'image a été analysée avec succès',
        });
      } else {
        setAnalysisResult(null);
        toast({
          title: 'Erreur d\'analyse',
          description: data.error || 'Impossible d\'analyser l\'image',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse:', error);
      toast({
        title: 'Erreur d\'analyse',
        description: 'Impossible d\'analyser l\'image',
        variant: 'destructive'
      });
      setAnalysisResult(null);
    } finally {
      setIsAnalyzing(false);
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
          <h1 className="text-3xl font-bold tracking-tight mb-1">Évaluation de téléphone</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            Téléchargez et analysez des images pour différentes parties du téléphone.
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
              Analyse d'images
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
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : uploadedFiles.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {uploadedFiles.map((file, index) => (
                      <Card key={index} className="overflow-hidden">
                        <div className="relative aspect-video bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          {/* Essayer d'afficher l'image si le chemin est disponible */}
                          <img 
                            src={`/${file.filePath}`} 
                            alt={file.fileName}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              // Si l'image ne charge pas, afficher l'icône par défaut
                              const imgElement = e.currentTarget as HTMLImageElement;
                              imgElement.style.display = 'none';
                              const nextElement = imgElement.nextElementSibling as HTMLElement;
                              if (nextElement) nextElement.style.display = 'block';
                            }}
                          />
                          <ImageIcon className="h-12 w-12 text-gray-400" style={{display: 'none'}} />
                        </div>
                        <CardContent className="p-3">
                          <p className="font-medium text-sm truncate">{file.fileName}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Type: {file.partType}
                          </p>
                        </CardContent>
                        <CardFooter className="p-3 pt-0 flex justify-end">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => analyzeImage(file)}
                          >
                            <Search className="mr-1 h-3 w-3" />
                            Analyser
                          </Button>
                        </CardFooter>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 text-gray-500 dark:text-gray-400">
                    <ImageIcon className="h-10 w-10 mx-auto mb-2 text-gray-400" />
                    <p>Aucune image téléchargée</p>
                  </div>
                )}
              </CardContent>
              <CardFooter>
                <Button 
                  variant="outline" 
                  onClick={() => loadUploadedFiles(selectedPartType)}
                  disabled={isLoading}
                  className="w-full"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <></>
                  )}
                  Rafraîchir la liste
                </Button>
              </CardFooter>
            </Card>
          </TabsContent>
          
          <TabsContent value="analysis" className="space-y-6">
            {/* Résultats d'analyse */}
            <Card>
              <CardHeader>
                <CardTitle>Analyse d'image</CardTitle>
                <CardDescription>
                  Résultats de l'analyse pour l'évaluation de qualité
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isAnalyzing ? (
                  <div className="flex flex-col items-center justify-center py-10 space-y-4">
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                    <p className="text-muted-foreground">Analyse en cours...</p>
                  </div>
                ) : selectedFileForAnalysis ? (
                  <div className="space-y-6">
                    <div className="flex flex-col md:flex-row gap-6">
                      {/* Image analysée */}
                      <div className="flex-1">
                        <div className="border rounded-md overflow-hidden bg-gray-100 dark:bg-gray-800">
                          <img 
                            src={`/${selectedFileForAnalysis.filePath}`} 
                            alt={selectedFileForAnalysis.fileName}
                            className="w-full h-auto object-contain"
                          />
                        </div>
                        <div className="mt-2">
                          <p className="text-sm font-medium">{selectedFileForAnalysis.fileName}</p>
                          <p className="text-xs text-muted-foreground">
                            Type: {getPartTypeLabel(selectedFileForAnalysis.partType)}
                          </p>
                        </div>
                      </div>

                      {/* Résultats */}
                      <div className="flex-1">
                        {analysisResult ? (
                          <div className="space-y-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h3 className="text-lg font-semibold">Note globale</h3>
                                <p className="text-sm text-muted-foreground">
                                  Score: {analysisResult.score}/100
                                </p>
                              </div>
                              <Badge variant={getGradeBadgeVariant(analysisResult.grade)} className="text-xl px-3 py-1">
                                {analysisResult.grade}
                              </Badge>
                            </div>

                            <div className="space-y-2">
                              <Label>Score de qualité</Label>
                              <Progress value={analysisResult.score} className="h-2" />
                            </div>

                            <div>
                              <h4 className="font-medium mb-2">Défauts détectés</h4>
                              <div className="space-y-2">
                                <div className="flex items-center text-sm">
                                  {/* Utiliser micro_scratch_count en priorité s'il existe, sinon microScratches */}
                                  {(analysisResult.micro_scratch_count !== undefined 
                                    ? analysisResult.micro_scratch_count 
                                    : analysisResult.microScratches) > 0 ? (
                                    <XCircle className="h-4 w-4 text-amber-500 mr-2" />
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                                  )}
                                  <span>Micro-rayures: {analysisResult.micro_scratch_count !== undefined 
                                    ? analysisResult.micro_scratch_count 
                                    : analysisResult.microScratches}</span>
                                </div>
                                <div className="flex items-center text-sm">
                                  {/* Utiliser deep_scratch_count en priorité s'il existe, sinon normalScratches */}
                                  {(analysisResult.deep_scratch_count !== undefined 
                                    ? analysisResult.deep_scratch_count 
                                    : analysisResult.normalScratches) > 0 ? (
                                    <XCircle className="h-4 w-4 text-amber-500 mr-2" />
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                                  )}
                                  <span>Rayures normales: {analysisResult.deep_scratch_count !== undefined 
                                    ? analysisResult.deep_scratch_count 
                                    : analysisResult.normalScratches}</span>
                                </div>
                                <div className="flex items-center text-sm">
                                  {/* Utiliser dirt_or_smudges en priorité s'il existe, sinon hasDirt */}
                                  {(analysisResult.dirt_or_smudges !== undefined 
                                    ? analysisResult.dirt_or_smudges 
                                    : analysisResult.hasDirt) ? (
                                    <XCircle className="h-4 w-4 text-amber-500 mr-2" />
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                                  )}
                                  <span>Saleté: {(analysisResult.dirt_or_smudges !== undefined 
                                    ? analysisResult.dirt_or_smudges 
                                    : analysisResult.hasDirt) ? 'Oui' : 'Non'}</span>
                                </div>
                                <div className="flex items-center text-sm">
                                  {/* Utiliser cracks_detected en priorité s'il existe, sinon isCracked */}
                                  {(analysisResult.cracks_detected !== undefined 
                                    ? analysisResult.cracks_detected 
                                    : analysisResult.isCracked) ? (
                                    <XCircle className="h-4 w-4 text-red-500 mr-2" />
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                                  )}
                                  <span>Fissures: {(analysisResult.cracks_detected !== undefined 
                                    ? analysisResult.cracks_detected 
                                    : analysisResult.isCracked) ? 'Oui' : 'Non'}</span>
                                </div>
                                {/* Utiliser screen_protector_detected en priorité s'il existe, sinon hasProtector */}
                                {(analysisResult.screen_protector_detected !== undefined || analysisResult.hasProtector !== undefined) && (
                                  <div className="flex items-center text-sm">
                                    {(analysisResult.screen_protector_detected !== undefined 
                                      ? analysisResult.screen_protector_detected 
                                      : analysisResult.hasProtector) ? (
                                      <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                                    ) : (
                                      <AlertCircle className="h-4 w-4 text-amber-500 mr-2" />
                                    )}
                                    <span>Film protecteur: {(analysisResult.screen_protector_detected !== undefined 
                                      ? analysisResult.screen_protector_detected 
                                      : analysisResult.hasProtector) ? 'Oui' : 'Non'}</span>
                                  </div>
                                )}
                                {/* Utiliser screen_status pour vérifier si l'écran est allumé */}
                                {(analysisResult.screen_status !== undefined || analysisResult.isScreenOn !== undefined) && (
                                  <div className="flex items-center text-sm">
                                    {((analysisResult.screen_status === 'on' || analysisResult.isScreenOn === true)) ? (
                                      <AlertCircle className="h-4 w-4 text-red-500 mr-2" />
                                    ) : (
                                      <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                                    )}
                                    <span>Écran allumé: {((analysisResult.screen_status === 'on' || analysisResult.isScreenOn === true)) ? 'Oui' : 'Non'}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {analysisResult.defects.length > 0 && (
                              <div>
                                <h4 className="font-medium mb-2">Liste des défauts</h4>
                                <ul className="list-disc pl-5 space-y-1 text-sm">
                                  {analysisResult.defects.map((defect, idx) => (
                                    <li key={idx}>{defect}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {analysisResult.executionTime && (
                              <p className="text-xs text-muted-foreground mt-4">
                                Temps d'analyse: {analysisResult.executionTime.toFixed(2)}s
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="text-center py-10">
                            <ScrollText className="h-10 w-10 mx-auto mb-2 text-muted-foreground" />
                            <p>Aucun résultat d'analyse disponible</p>
                            <p className="text-sm text-muted-foreground mt-2">
                              Cliquez sur le bouton ci-dessous pour analyser cette image
                            </p>
                            <Button
                              variant="outline"
                              className="mt-4"
                              onClick={() => analyzeImage(selectedFileForAnalysis)}
                            >
                              <Search className="mr-2 h-4 w-4" />
                              Analyser maintenant
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Affichage de l'analyse détaillée */}
                    {analysisResult && (
                      <>
                        <div className="mt-6 border-t pt-6">
                          <h3 className="text-lg font-semibold mb-2">Détails de l'analyse</h3>
                          <p className="text-sm whitespace-pre-line">{analysisResult.details}</p>
                        </div>
                        
                        {/* Affichage de la grille d'analyse si disponible */}
                        {analysisResult.grid_analysis && (
                          <div className="mt-6 border-t pt-6">
                            <h3 className="text-lg font-semibold mb-4">Analyse par grille</h3>
                            
                            {/* Utiliser des tableaux est plus fiable pour l'affichage des grilles */}
                            <div className="overflow-x-auto">
                              <table className="w-full border-collapse">
                                <thead>
                                  <tr>
                                    <th className="border p-2 bg-gray-100 dark:bg-gray-700">Position</th>
                                    <th className="border p-2 bg-gray-100 dark:bg-gray-700">Micro-rayures</th>
                                    <th className="border p-2 bg-gray-100 dark:bg-gray-700">Rayures profondes</th>
                                    <th className="border p-2 bg-gray-100 dark:bg-gray-700">Autres défauts</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {/* Première ligne (haut) */}
                                  <tr>
                                    <td className="border p-2 font-medium">Haut gauche</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_left.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_left.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_left.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border p-2 font-medium">Haut centre</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_center.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_center.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_center.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border p-2 font-medium">Haut droite</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_right.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_right.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.top_right.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  
                                  {/* Deuxième ligne (milieu) */}
                                  <tr>
                                    <td className="border p-2 font-medium">Milieu gauche</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_left.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_left.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_left.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border p-2 font-medium">Centre</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_center.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_center.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_center.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border p-2 font-medium">Milieu droite</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_right.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_right.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.middle_right.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  
                                  {/* Troisième ligne (bas) */}
                                  <tr>
                                    <td className="border p-2 font-medium">Bas gauche</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_left.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_left.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_left.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border p-2 font-medium">Bas centre</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_center.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_center.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_center.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td className="border p-2 font-medium">Bas droite</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_right.micro_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_right.deep_scratches}</td>
                                    <td className="border p-2">{analysisResult.grid_analysis.bottom_right.other_defects.join(', ') || '-'}</td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                            
                            {/* Représentation visuelle de la grille */}
                            <div className="mt-4">
                              <h4 className="text-sm font-medium mb-2">Représentation visuelle</h4>
                              <div className="grid grid-cols-3 gap-1 border p-1 bg-gray-100 dark:bg-gray-800 rounded">
                                {/* Première ligne (haut) */}
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.top_left.micro_scratches > 0 || analysisResult.grid_analysis.top_left.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.top_left.micro_scratches + analysisResult.grid_analysis.top_left.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.top_center.micro_scratches > 0 || analysisResult.grid_analysis.top_center.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.top_center.micro_scratches + analysisResult.grid_analysis.top_center.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.top_right.micro_scratches > 0 || analysisResult.grid_analysis.top_right.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.top_right.micro_scratches + analysisResult.grid_analysis.top_right.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                
                                {/* Deuxième ligne (milieu) */}
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.middle_left.micro_scratches > 0 || analysisResult.grid_analysis.middle_left.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.middle_left.micro_scratches + analysisResult.grid_analysis.middle_left.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.middle_center.micro_scratches > 0 || analysisResult.grid_analysis.middle_center.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.middle_center.micro_scratches + analysisResult.grid_analysis.middle_center.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.middle_right.micro_scratches > 0 || analysisResult.grid_analysis.middle_right.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.middle_right.micro_scratches + analysisResult.grid_analysis.middle_right.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                
                                {/* Troisième ligne (bas) */}
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.bottom_left.micro_scratches > 0 || analysisResult.grid_analysis.bottom_left.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.bottom_left.micro_scratches + analysisResult.grid_analysis.bottom_left.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.bottom_center.micro_scratches > 0 || analysisResult.grid_analysis.bottom_center.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.bottom_center.micro_scratches + analysisResult.grid_analysis.bottom_center.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                                <div className={`p-2 text-center border rounded ${analysisResult.grid_analysis.bottom_right.micro_scratches > 0 || analysisResult.grid_analysis.bottom_right.deep_scratches > 0 ? 'bg-amber-100 dark:bg-amber-900' : 'bg-green-100 dark:bg-green-900'}`}>
                                  {analysisResult.grid_analysis.bottom_right.micro_scratches + analysisResult.grid_analysis.bottom_right.deep_scratches > 0 ? '⚠️' : '✓'}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                        
                        {/* Affichage de la carte des défauts si disponible */}
                        {analysisResult.defects_map && analysisResult.defects_map.length > 0 && (
                          <div className="mt-6 border-t pt-6">
                            <h3 className="text-lg font-semibold mb-4">Carte détaillée des défauts</h3>
                            <div className="space-y-2">
                              {analysisResult.defects_map.map((defect, idx) => (
                                <div key={idx} className="border rounded p-3 bg-gray-50 dark:bg-gray-800">
                                  <h4 className="text-sm font-semibold mb-1">{defect.type} - {defect.location}</h4>
                                  <p className="text-xs mb-1">Position: {
                                    typeof defect.position === 'string' 
                                      ? defect.position 
                                      : `x: ${defect.position.x}, y: ${defect.position.y}`
                                  }</p>
                                  {defect.length_mm && <p className="text-xs mb-1">Longueur: ~{defect.length_mm}mm</p>}
                                  {defect.orientation && <p className="text-xs mb-1">Orientation: {defect.orientation}</p>}
                                  <p className="text-xs">{defect.description}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-10 text-gray-500 dark:text-gray-400">
                    <Search className="h-10 w-10 mx-auto mb-2 text-gray-400" />
                    <p>Aucune image sélectionnée pour analyse</p>
                    <p className="text-sm mt-2">
                      Allez dans l'onglet "Upload d'images" et sélectionnez une image à analyser
                    </p>
                    <Button 
                      variant="outline" 
                      className="mt-4" 
                      onClick={() => setActiveTab("upload")}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Voir les images
                    </Button>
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