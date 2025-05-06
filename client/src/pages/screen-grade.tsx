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

interface GradeResult {
  grade: string;
  score: number;
}

const gradeColors: Record<string, string> = {
  'A+': 'bg-green-500',
  'A': 'bg-green-400',
  'B': 'bg-yellow-400',
  'C': 'bg-orange-400',
  'D': 'bg-red-500',
};

const ScreenGrade: React.FC = () => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const { toast } = useToast();

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setImageFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setUploadResult(null);
      setGradeResult(null);
    }
  };

  const handleUpload = async () => {
    if (!imageFile) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);
      formData.append('partType', 'screen');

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
      const response = await apiRequest("POST", "/api/screen-grade", {
        filePath: uploadResult.filePath
      });

      const data = await response.json();
      console.log('Réponse d\'analyse reçue:', data);
      
      if (data.success) {
        setGradeResult(data.result);
        toast({
          title: "Analyse terminée",
          description: `L'écran a été noté: ${data.result.grade}`,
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
      <h1 className="text-3xl font-bold mb-6 text-center">Notation Rapide d'Écran</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Télécharger une image</CardTitle>
            <CardDescription>
              Téléchargez une photo claire de l'écran pour obtenir uniquement sa note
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
                      setGradeResult(null);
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
              ) : 'Obtenir la note de l\'écran'}
            </Button>
          </CardFooter>
        </Card>

        <Card className="w-full">
          <CardHeader>
            <CardTitle>Résultat de notation</CardTitle>
            <CardDescription>
              Note de qualité attribuée à l'écran du téléphone
            </CardDescription>
          </CardHeader>
          <CardContent>
            {gradeResult ? (
              <div className="flex flex-col items-center justify-center py-8 space-y-6">
                <div className="relative flex items-center justify-center w-40 h-40 rounded-full border-8 border-gray-100">
                  <div 
                    className={`absolute inset-2 rounded-full flex items-center justify-center ${gradeColors[gradeResult.grade] || 'bg-gray-400'}`}
                  >
                    <span className="text-6xl font-bold text-white">{gradeResult.grade || '?'}</span>
                  </div>
                </div>
                
                <div className="text-center">
                  <p className="text-gray-500 mb-1">Score équivalent</p>
                  <p className="text-2xl font-bold">{gradeResult.score}/100</p>
                </div>
                
                <div className="w-full pt-4">
                  <div className="flex justify-between text-sm text-gray-500 mb-1">
                    <span>0</span>
                    <span>100</span>
                  </div>
                  <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${gradeColors[gradeResult.grade] || 'bg-gray-400'}`}
                      style={{ width: `${gradeResult.score}%` }}
                    />
                  </div>
                </div>

                <div className="text-center text-sm text-gray-500 mt-4">
                  <p>Cette note est basée uniquement sur l'état cosmétique visible de l'écran.</p>
                </div>
              </div>
            ) : (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <AlertCircle className="w-12 h-12 text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-700">Pas encore d'analyse</h3>
                <p className="text-gray-500 mt-2">
                  Téléchargez une image d'écran et lancez l'analyse pour voir le résultat ici
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ScreenGrade;