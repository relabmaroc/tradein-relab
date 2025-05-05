import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

// Exemples de prompts par défaut pour différents types d'analyse
const EXAMPLE_PROMPTS = {
  screen: `Agissez en tant qu'évaluateur expert de l'état des écrans de smartphone. Analysez l'image fournie montrant un écran de smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de l'ÉCRAN, conformément à l'échelle de notation suivante:

A+ : État parfait. Aucune rayure, éraflure ou défaut visible.
A : Présence uniquement de micro-rayures très fines, à peine visibles.
B : Présence de quelques rayures distinctes mais non profondes et/ou signes d'usure légers.
C : Présence de rayures distinctes, usure modérée, mais aucune fissure.
D : Présence de fissures ou de dommages importants sur l'écran.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "scratches_present": boolean,
  "micro_scratches_count": number,
  "normal_scratches_count": number,
  "cracks_present": boolean,
  "assessment_notes": "Notes supplémentaires"
}`,
  back: `Agissez en tant qu'évaluateur expert de l'état des coques arrière de smartphone. Analysez l'image fournie montrant l'arrière d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de la COQUE ARRIÈRE, conformément à l'échelle de notation suivante:

A+ : État parfait. Aucune rayure, éraflure ou défaut visible.
A : Présence uniquement de micro-rayures très fines, à peine visibles.
B : Présence de quelques rayures distinctes mais non profondes et/ou signes d'usure légers.
C : Présence de rayures distinctes, bosses légères ou usure modérée.
D : Présence de dommages importants, bosses profondes, fissures ou bris.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "cracks_present": boolean,
  "cracks_description": "Description ou 'Aucun observé'",
  "scratch_count": number,
  "prominent_damage": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "assessment_notes": "Notes supplémentaires"
}`,
  ports: `Agissez en tant qu'évaluateur expert de l'état des parties inférieures de smartphone (port de charge, haut-parleur, microphone). Analysez l'image fournie montrant le bas d'un smartphone. Votre tâche est d'attribuer une note basée sur l'état fonctionnel et cosmétique, conformément à l'échelle suivante:

A+ : État parfait. Aucun défaut visible, ports parfaitement propres.
A : Très bon état. Ports légèrement utilisés mais parfaitement fonctionnels.
B : Bon état. Légère usure visible, peut contenir de la poussière minime.
C : État passable. Usure visible, accumulation de poussière/débris, signes d'oxydation légers.
D : État dégradé. Dommages visibles, ports potentiellement défectueux ou fortement encrassés.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "charging_port_condition": "Description de l'état",
  "speaker_condition": "Description de l'état",
  "damage_present": boolean,
  "oxidation_signs": boolean,
  "dust_debris_level": "None|Low|Medium|High",
  "assessment_notes": "Notes supplémentaires"
}`
};

const CustomAnalyzer: React.FC = () => {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [analysisPrompt, setAnalysisPrompt] = useState('');
  const [promptType, setPromptType] = useState('custom');
  const [partType, setPartType] = useState('custom');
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

  const handlePartTypeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const newPartType = event.target.value;
    setPartType(newPartType);
    
    // Si on change pour un type prédéfini, mettre à jour le prompt
    if (newPartType !== 'custom' && EXAMPLE_PROMPTS[newPartType as keyof typeof EXAMPLE_PROMPTS]) {
      setPromptType(newPartType);
      setAnalysisPrompt(EXAMPLE_PROMPTS[newPartType as keyof typeof EXAMPLE_PROMPTS]);
    }
  };

  const handlePromptTypeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const newPromptType = event.target.value;
    setPromptType(newPromptType);
    
    if (newPromptType !== 'custom' && EXAMPLE_PROMPTS[newPromptType as keyof typeof EXAMPLE_PROMPTS]) {
      setAnalysisPrompt(EXAMPLE_PROMPTS[newPromptType as keyof typeof EXAMPLE_PROMPTS]);
    }
  };

  const handleUpload = async () => {
    if (!imageFile) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);
      formData.append('partType', partType);

      console.log('Envoi du formulaire avec image:', imageFile.name);
      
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
    if (!uploadResult || !analysisPrompt) return;

    setIsAnalyzing(true);
    try {
      const response = await apiRequest("POST", "/api/analyze-custom", {
        filePath: uploadResult.filePath,
        prompt: analysisPrompt,
        outputFormat: 'JSON'
      });

      const data = await response.json();
      console.log('Réponse d\'analyse reçue:', data);
      
      if (data.success) {
        setAnalysisResult(data.result);
        toast({
          title: "Analyse terminée",
          description: "L'analyse a été réalisée avec succès.",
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
      <h1 className="text-3xl font-bold mb-6 text-center">Analyse Personnalisée</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <Card className="w-full">
            <CardHeader>
              <CardTitle>Télécharger une image</CardTitle>
              <CardDescription>
                Téléchargez une photo claire de la partie du téléphone à analyser
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="partType">Type de pièce</Label>
                  <select 
                    id="partType"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 mt-1 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={partType}
                    onChange={handlePartTypeChange}
                  >
                    <option value="screen">Écran</option>
                    <option value="back">Coque arrière</option>
                    <option value="ports">Ports inférieurs</option>
                    <option value="camera">Appareil photo</option>
                    <option value="buttons">Boutons</option>
                    <option value="custom">Autre / Personnalisé</option>
                  </select>
                </div>
                
                <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-6 bg-gray-50">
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
              </div>
            </CardContent>
          </Card>
          
          <Card className="w-full">
            <CardHeader>
              <CardTitle>Prompt d'analyse</CardTitle>
              <CardDescription>
                Choisissez ou personnalisez les instructions pour l'analyse
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="promptType">Type de prompt</Label>
                  <select 
                    id="promptType"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 mt-1 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={promptType}
                    onChange={handlePromptTypeChange}
                  >
                    <option value="screen">Écran</option>
                    <option value="back">Coque arrière</option>
                    <option value="ports">Ports inférieurs</option>
                    <option value="custom">Personnalisé</option>
                  </select>
                </div>
                
                <div>
                  <Label htmlFor="analysisPrompt">Instructions d'analyse</Label>
                  <Textarea
                    id="analysisPrompt"
                    placeholder="Entrez les instructions détaillées pour l'analyse..."
                    className="h-64 mt-1"
                    value={analysisPrompt}
                    onChange={(e) => {
                      setAnalysisPrompt(e.target.value);
                      // Si le prompt est modifié manuellement, passer en mode personnalisé
                      if (promptType !== 'custom') {
                        setPromptType('custom');
                      }
                    }}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Pour des résultats optimaux, demandez une sortie formatée en JSON avec un format spécifique.
                  </p>
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button 
                onClick={analyzeImage} 
                className="w-full"
                disabled={!uploadResult || !analysisPrompt || isAnalyzing}
              >
                {isAnalyzing ? (
                  <>
                    <Clock className="mr-2 h-4 w-4 animate-spin" />
                    Analyse en cours...
                  </>
                ) : 'Analyser l\'image'}
              </Button>
            </CardFooter>
          </Card>
        </div>
        
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Résultats de l'analyse</CardTitle>
            <CardDescription>
              Résultats détaillés de l'analyse personnalisée
            </CardDescription>
          </CardHeader>
          <CardContent>
            {analysisResult ? (
              <div className="space-y-6">
                {analysisResult.overall_grade && (
                  <div className="flex items-center justify-between bg-gray-100 p-4 rounded-lg">
                    <div>
                      <p className="text-sm text-gray-500">Note globale</p>
                      <h2 className="text-4xl font-bold">
                        {analysisResult.overall_grade || '?'}
                      </h2>
                    </div>
                    {analysisResult.score && (
                      <div className="text-right">
                        <p className="text-sm text-gray-500">Score</p>
                        <p className="text-xl font-bold">{analysisResult.score || '?'}/100</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="border rounded-lg p-4">
                  <h3 className="font-medium text-gray-800 mb-2">Résultat brut</h3>
                  <pre className="bg-gray-100 p-4 rounded-md text-xs overflow-auto max-h-96">
                    {JSON.stringify(analysisResult, null, 2)}
                  </pre>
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
                  Téléchargez une image, définissez les instructions d'analyse et lancez l'analyse pour voir les résultats ici
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CustomAnalyzer;