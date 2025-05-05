import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { UploadCloud, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface UploadResponse {
  success: boolean;
  filePath: string;
  fileName: string;
  message: string;
}

interface GradeDetail {
  label: string;
  score: number;
  color: string;
}

const gradeColors: Record<string, string> = {
  'A+': 'bg-green-500',
  'A': 'bg-green-400',
  'B': 'bg-yellow-400',
  'C': 'bg-orange-400',
  'D': 'bg-red-500',
};

const gradeDetails: Record<string, GradeDetail> = {
  'A+': { label: 'Parfait', score: 100, color: 'text-green-500' },
  'A': { label: 'Très Bon', score: 85, color: 'text-green-400' },
  'B': { label: 'Bon', score: 70, color: 'text-yellow-500' },
  'C': { label: 'Passable', score: 40, color: 'text-orange-500' },
  'D': { label: 'Mauvais', score: 10, color: 'text-red-500' },
};

const BackAnalyzer: React.FC = () => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const { toast } = useToast();

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setImageFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setUploadResult(null);
      setAnalysisResult(null);
    }
  };

  const handleUpload = async () => {
    if (!imageFile) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);
      formData.append('partType', 'back');

      console.log('Envoi du formulaire avec image:', formData);
      
      const response = await fetch('/api/upload-image', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      console.log('Réponse d\'upload reçue:', data);
      
      if (data.success) {
        setUploadResult(data);
        toast({
          title: "Téléchargement réussi",
          description: "L'image a été téléchargée avec succès.",
          variant: "default",
        });
      } else {
        toast({
          title: "Échec du téléchargement",
          description: data.message || "Une erreur s'est produite lors du téléchargement de l'image.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Erreur lors du téléchargement:', error);
      toast({
        title: "Erreur de téléchargement",
        description: "Une erreur s'est produite lors du téléchargement de l'image.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const analyzeImage = async () => {
    if (!uploadResult) return;

    setIsAnalyzing(true);
    try {
      const response = await apiRequest("POST", "/api/analyze-back", {
        filePath: uploadResult.filePath
      });

      const data = await response.json();
      console.log('Réponse d\'analyse reçue:', data);
      
      if (data.success) {
        setAnalysisResult(data.result);
        toast({
          title: "Analyse terminée",
          description: "L'analyse de la coque arrière a été réalisée avec succès.",
          variant: "default",
        });
      } else {
        toast({
          title: "Échec de l'analyse",
          description: data.message || "Une erreur s'est produite lors de l'analyse.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'analyse:', error);
      toast({
        title: "Erreur d'analyse",
        description: "Une erreur s'est produite lors de l'analyse de l'image.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6 text-center">Analyse de Coque Arrière</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Télécharger une image</CardTitle>
            <CardDescription>
              Téléchargez une photo claire de la coque arrière du téléphone
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-6 mb-4 bg-gray-50">
              {previewUrl ? (
                <div className="relative w-full max-w-sm">
                  <img 
                    src={previewUrl} 
                    alt="Aperçu" 
                    className="w-full h-auto rounded-lg shadow-md" 
                  />
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    className="absolute top-2 right-2" 
                    onClick={() => {
                      setPreviewUrl(null);
                      setImageFile(null);
                      setUploadResult(null);
                      setAnalysisResult(null);
                    }}
                  >
                    ✕
                  </Button>
                </div>
              ) : (
                <>
                  <UploadCloud className="w-12 h-12 text-gray-400 mb-4" />
                  <p className="text-sm text-gray-500 mb-4">
                    Glissez-déposez une image ici ou cliquez pour parcourir
                  </p>
                </>
              )}
              
              <input
                type="file"
                accept="image/*"
                id="imageUpload"
                className="hidden"
                onChange={handleImageChange}
              />
              <label
                htmlFor="imageUpload"
                className={cn(
                  "inline-flex items-center px-4 py-2 rounded-md text-sm font-medium cursor-pointer",
                  previewUrl ? "bg-gray-200 text-gray-800" : "bg-primary text-white"
                )}
              >
                {previewUrl ? "Changer d'image" : "Sélectionner une image"}
              </label>
            </div>
            
            <Button 
              onClick={handleUpload} 
              className="w-full" 
              disabled={!imageFile || isUploading}
            >
              {isUploading ? (
                <>
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  Téléchargement...
                </>
              ) : uploadResult ? (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Téléchargé avec succès
                </>
              ) : (
                'Télécharger l\'image'
              )}
            </Button>
          </CardContent>
          <CardFooter className="flex justify-center">
            <Button 
              onClick={analyzeImage} 
              variant="secondary"
              className="w-full"
              disabled={!uploadResult || isAnalyzing}
            >
              {isAnalyzing ? (
                <>
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  Analyse en cours...
                </>
              ) : 'Analyser la coque arrière'}
            </Button>
          </CardFooter>
        </Card>

        <Card className="w-full">
          <CardHeader>
            <CardTitle>Résultats de l'analyse</CardTitle>
            <CardDescription>
              Note de qualité et défauts détectés sur la coque arrière
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analysisResult ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Note globale</p>
                    <h2 className={`text-4xl font-bold ${gradeDetails[analysisResult.overall_grade]?.color || 'text-gray-800'}`}>
                      {analysisResult.overall_grade || '?'}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">Score</p>
                    <p className="text-xl font-bold">{analysisResult.score || '?'}/100</p>
                  </div>
                </div>

                <div className="h-2.5 w-full bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className={`h-full ${gradeColors[analysisResult.overall_grade] || 'bg-gray-400'} rounded-full`}
                    style={{ width: `${analysisResult.score || 0}%` }}
                  />
                </div>

                <div className="space-y-4 mt-6">
                  <div>
                    <h3 className="font-medium text-gray-800">Justification</h3>
                    <p className="text-gray-600 mt-1">{analysisResult.grade_justification || 'Non disponible'}</p>
                  </div>

                  <div>
                    <h3 className="font-medium text-gray-800">Détails des dommages</h3>
                    <div className="mt-2 space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Fissures présentes:</span>
                        <span className={analysisResult.cracks_present ? 'text-red-500 font-medium' : 'text-green-500 font-medium'}>
                          {analysisResult.cracks_present ? 'Oui' : 'Non'}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Nombre de rayures:</span>
                        <span className="font-medium">{analysisResult.scratch_count || 0}</span>
                      </div>
                    </div>
                  </div>

                  {analysisResult.prominent_damage && analysisResult.prominent_damage.length > 0 && (
                    <div>
                      <h3 className="font-medium text-gray-800">Dommages principaux</h3>
                      <ul className="list-disc pl-5 mt-1 text-sm text-gray-600 space-y-1">
                        {analysisResult.prominent_damage.map((damage: any, idx: number) => (
                          <li key={idx}>
                            <span className="font-medium">{damage.location}:</span> {damage.description}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <h3 className="font-medium text-gray-800">Notes d'évaluation</h3>
                    <p className="text-gray-600 text-sm mt-1">{analysisResult.assessment_notes || 'Aucune note supplémentaire'}</p>
                  </div>
                </div>

                <div className="text-xs text-gray-400 mt-4">
                  Temps d'analyse: {analysisResult.executionTime ? `${(analysisResult.executionTime / 1000).toFixed(2)}s` : 'N/A'}
                </div>
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <AlertCircle className="w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-700">Pas encore d'analyse</h3>
                <p className="text-gray-500 mt-2">
                  Téléchargez une image de la coque arrière et lancez l'analyse pour voir les résultats ici
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BackAnalyzer;