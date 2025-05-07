import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Sparkles, ImageIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { GeminiAnalysisButton } from '@/components/evaluation/gemini-analysis-button';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { SelectTrigger, SelectValue, SelectContent, SelectItem, Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

interface UploadedFile {
  fileName: string;
  filePath: string;
  partType: string;
  fileSize: number;
  uploadTime: string;
}

export default function TestGemini() {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null);
  const [selectedPartType, setSelectedPartType] = useState<'screen' | 'back' | 'sides' | 'screen_on'>('screen');
  const { toast } = useToast();

  // Charger la liste des fichiers dès le chargement de la page
  useEffect(() => {
    loadUploadedFiles();
  }, []);

  // Charger la liste des fichiers
  const loadUploadedFiles = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/upload-only2/list/', {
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

  // Formater l'affichage du type de partie
  const getPartTypeLabel = (partType: string) => {
    const labels: Record<string, string> = {
      'screen': 'Écran',
      'back': 'Coque arrière',
      'sides': 'Côtés et boutons',
      'screen_on': 'Écran allumé',
      'sideLeft': 'Côté gauche',
      'sideRight': 'Côté droit',
      'bottom': 'Bas',
      'all': 'Tous les types'
    };
    
    return labels[partType] || partType;
  };

  // Sélectionner une image pour l'analyse
  const selectImageForAnalysis = (file: UploadedFile) => {
    setSelectedFile(file);
  };

  // Gérer le résultat de l'analyse
  const handleAnalysisComplete = (result: any) => {
    console.log("Analyse Gemini complétée:", result);
    toast({
      title: "Analyse terminée",
      description: `Grade: ${result.overall_grade || 'Non disponible'}`
    });
  };

  return (
    <div className="container py-10">
      <h1 className="text-3xl font-bold mb-8">Test de l'API Gemini</h1>
      
      <div className="flex flex-col md:flex-row gap-6">
        {/* Liste des images disponibles */}
        <div className="w-full md:w-1/3">
          <Card>
            <CardHeader>
              <CardTitle>Images disponibles</CardTitle>
              <CardDescription>Sélectionnez une image à analyser</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center items-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : uploadedFiles.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <ImageIcon className="h-10 w-10 mx-auto mb-2" />
                  <p>Aucune image disponible</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {uploadedFiles.map((file, index) => (
                    <div 
                      key={index} 
                      className={`border rounded-md p-3 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors cursor-pointer ${
                        selectedFile?.filePath === file.filePath ? 'border-primary bg-primary/5' : ''
                      }`}
                      onClick={() => selectImageForAnalysis(file)}
                    >
                      <div className="relative aspect-video mb-2 bg-gray-100 dark:bg-gray-800 rounded-md overflow-hidden">
                        <img 
                          src={`/${file.filePath}`} 
                          alt={file.fileName}
                          className="w-full h-full object-contain"
                          loading="lazy"
                        />
                      </div>
                      <div>
                        <p className="font-medium truncate" title={file.fileName}>{file.fileName}</p>
                        <p className="text-xs text-muted-foreground">Type: {getPartTypeLabel(file.partType)}</p>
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
                onClick={loadUploadedFiles}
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
        </div>
        
        {/* Zone d'analyse */}
        <div className="w-full md:w-2/3">
          <Card>
            <CardHeader>
              <CardTitle>Analyse d'image avec Gemini</CardTitle>
              <CardDescription>
                {selectedFile 
                  ? `Analyse de ${getPartTypeLabel(selectedFile.partType)}: ${selectedFile.fileName}` 
                  : "Sélectionnez une image pour l'analyser"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!selectedFile ? (
                <Alert>
                  <Sparkles className="h-4 w-4" />
                  <AlertTitle>Aucune image sélectionnée</AlertTitle>
                  <AlertDescription>
                    Sélectionnez une image dans la liste pour l'analyser avec l'API Gemini.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-6">
                  {/* Affichage de l'image sélectionnée */}
                  <div className="border rounded-md overflow-hidden bg-gray-100 dark:bg-gray-800">
                    <img 
                      src={`/${selectedFile.filePath}`} 
                      alt={selectedFile.fileName}
                      className="w-full h-auto object-contain"
                    />
                  </div>
                  
                  {/* Sélecteur de type de partie à analyser */}
                  <div className="space-y-2">
                    <Label htmlFor="partType">Type d'analyse</Label>
                    <Select 
                      value={selectedPartType} 
                      onValueChange={(value) => setSelectedPartType(value as any)}
                    >
                      <SelectTrigger id="partType">
                        <SelectValue placeholder="Sélectionner le type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="screen">Écran (éteint)</SelectItem>
                        <SelectItem value="back">Coque arrière</SelectItem>
                        <SelectItem value="sides">Côtés et boutons</SelectItem>
                        <SelectItem value="screen_on">Écran allumé</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Bouton d'analyse avec notre nouveau composant */}
                  <GeminiAnalysisButton 
                    filePath={selectedFile.filePath}
                    partType={selectedPartType}
                    onAnalysisComplete={handleAnalysisComplete}
                    buttonText={`Analyser comme ${getPartTypeLabel(selectedPartType)}`}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}