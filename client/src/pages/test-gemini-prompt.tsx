import React, { useState, useRef } from 'react';
import MainLayout from '@/components/layout/main-layout';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { GeminiAnalysisButton } from '@/components/evaluation/gemini-analysis-button';
import { Loader2, Upload, Camera, ImageIcon } from 'lucide-react';

export default function TestGeminiPromptPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedFilePath, setUploadedFilePath] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      setSelectedFile(files[0]);
    }
  };

  const uploadFile = async () => {
    if (!selectedFile) {
      toast({
        title: 'Erreur',
        description: 'Veuillez sélectionner un fichier',
        variant: 'destructive'
      });
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('photo', selectedFile);
      formData.append('partType', 'screen'); // Spécifier qu'il s'agit d'un écran

      const response = await fetch('/api/upload-only', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        setUploadedFilePath(data.filePath);
        toast({
          title: 'Succès',
          description: 'Image téléchargée avec succès'
        });
      } else {
        toast({
          title: 'Erreur',
          description: data.message || 'Erreur lors du téléchargement',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors du téléchargement:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de télécharger l\'image',
        variant: 'destructive'
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleAnalysisComplete = (result: any) => {
    setAnalysisResult(result);
    console.log('Résultat complet de l\'analyse:', result);
  };

  // Formatter l'affichage du JSON
  const formatJSON = (json: any) => {
    return JSON.stringify(json, null, 2);
  };

  return (
    <MainLayout>
      <div className="container mx-auto py-6">
        <h1 className="text-2xl font-bold mb-6">Test du Prompt Gemini pour l'Analyse d'Écran</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Upload et Analyse */}
          <Card>
            <CardHeader>
              <CardTitle>Téléchargement et Analyse</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="flex-1"
                  />
                  <Button 
                    onClick={uploadFile} 
                    disabled={isUploading || !selectedFile}
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Envoi...
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        Envoyer
                      </>
                    )}
                  </Button>
                </div>
                
                {uploadedFilePath && (
                  <div className="mt-4">
                    <p className="text-sm font-medium mb-2">Image téléchargée:</p>
                    <div className="bg-gray-100 p-4 rounded-md">
                      <div className="flex items-center space-x-2">
                        <ImageIcon className="h-5 w-5 text-gray-500" />
                        <code className="text-xs truncate">{uploadedFilePath}</code>
                      </div>
                      {uploadedFilePath && (
                        <img 
                          src={`/uploads/${uploadedFilePath.split('/').pop()}`} 
                          alt="Aperçu de l'image" 
                          className="mt-4 max-h-48 rounded-md border border-gray-200"
                        />
                      )}
                    </div>
                    
                    <div className="mt-4">
                      <p className="text-sm font-medium mb-2">Analyser l'image:</p>
                      <GeminiAnalysisButton 
                        filePath={uploadedFilePath}
                        partType="screen"
                        onAnalysisComplete={handleAnalysisComplete}
                        buttonText="Analyser l'Écran avec Gemini (Prompt Détaillé)"
                      />
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
          
          {/* Résultats */}
          <Card>
            <CardHeader>
              <CardTitle>Résultats d'Analyse</CardTitle>
            </CardHeader>
            <CardContent>
              {analysisResult ? (
                <Tabs defaultValue="formatted">
                  <TabsList className="mb-4">
                    <TabsTrigger value="formatted">Vue Formatée</TabsTrigger>
                    <TabsTrigger value="raw">JSON Brut</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="formatted">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <h3 className="text-lg font-semibold">Grade</h3>
                        <Badge className={`${
                          analysisResult.overall_grade === 'A+' ? 'bg-emerald-500' :
                          analysisResult.overall_grade === 'A' ? 'bg-green-500' :
                          analysisResult.overall_grade === 'B' ? 'bg-yellow-500' :
                          analysisResult.overall_grade === 'C' ? 'bg-orange-500' :
                          'bg-red-500'
                        } text-white`}>
                          {analysisResult.overall_grade || analysisResult.grade || '?'}
                        </Badge>
                      </div>
                      
                      <div>
                        <h3 className="text-sm font-semibold mb-1">Justification</h3>
                        <p className="text-sm bg-gray-50 p-3 rounded">
                          {analysisResult.grade_justification || 'Non spécifié'}
                        </p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <h3 className="text-sm font-semibold mb-1">Fissures présentes</h3>
                          <p>{analysisResult.screen_cracks_present ? 'Oui' : 'Non'}</p>
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold mb-1">Nombre de rayures</h3>
                          <p>{analysisResult.screen_scratch_count || 0}</p>
                        </div>
                      </div>
                      
                      {analysisResult.prominent_scratches && analysisResult.prominent_scratches.length > 0 && (
                        <div>
                          <h3 className="text-sm font-semibold mb-1">Rayures importantes</h3>
                          <ul className="list-disc pl-5 text-sm">
                            {analysisResult.prominent_scratches.map((scratch: any, idx: number) => (
                              <li key={idx}>
                                <strong>{scratch.location}:</strong> {scratch.description}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {analysisResult.assessment_notes && (
                        <div>
                          <h3 className="text-sm font-semibold mb-1">Notes d'évaluation</h3>
                          <p className="text-sm">{analysisResult.assessment_notes}</p>
                        </div>
                      )}
                      
                      {analysisResult.executionTime && (
                        <div className="text-right text-xs text-gray-500">
                          Temps d'exécution: {(analysisResult.executionTime / 1000).toFixed(2)}s
                        </div>
                      )}
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="raw">
                    <pre className="bg-gray-100 p-4 rounded-md overflow-auto text-xs font-mono max-h-96">
                      {formatJSON(analysisResult)}
                    </pre>
                  </TabsContent>
                </Tabs>
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <Camera className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                  <p>Envoyez une image et lancez l'analyse pour voir les résultats</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}