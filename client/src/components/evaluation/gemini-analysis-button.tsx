import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface GeminiAnalysisButtonProps {
  filePath: string;
  partType: 'screen' | 'back' | 'sides' | 'screen_on';
  onAnalysisComplete?: (result: any) => void;
  buttonText?: string;
  disabled?: boolean;
}

export function GeminiAnalysisButton({
  filePath,
  partType,
  onAnalysisComplete,
  buttonText = "Analyser avec Gemini",
  disabled = false
}: GeminiAnalysisButtonProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const startAnalysis = async () => {
    if (!filePath) {
      toast({
        title: "Erreur",
        description: "Aucune image à analyser",
        variant: "destructive"
      });
      return;
    }
    
    setIsAnalyzing(true);
    setError(null);
    
    try {
      const response = await fetch('/api/gemini-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          filePath,
          partType
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setResult(data.result);
        
        toast({
          title: "Analyse réussie",
          description: `Analyse de ${partType} terminée en ${Math.round(data.result.executionTime / 100) / 10}s`,
        });
        
        // Retarder l'appel à onAnalysisComplete pour éviter la réinitialisation de la caméra
        setTimeout(() => {
          if (onAnalysisComplete) {
            onAnalysisComplete(data.result);
          }
        }, 1500);
      } else {
        setError(data.error || "Erreur lors de l'analyse");
        toast({
          title: "Échec de l'analyse",
          description: data.error || "Erreur lors de l'analyse",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Erreur lors de l'analyse Gemini:", error);
      const errorMessage = error instanceof Error ? error.message : "Erreur inconnue";
      setError(errorMessage);
      toast({
        title: "Erreur",
        description: "Impossible de communiquer avec l'API d'analyse",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };
  
  // Formatter l'affichage du grade
  const gradeColor = (grade: string) => {
    const gradeMap: Record<string, string> = {
      'A+': 'bg-green-500',
      'A': 'bg-green-400',
      'B': 'bg-yellow-400',
      'C': 'bg-orange-400',
      'D': 'bg-red-500'
    };
    
    return gradeMap[grade] || 'bg-gray-400';
  };

  return (
    <div className="w-full">
      <Button 
        variant="outline" 
        onClick={startAnalysis} 
        disabled={isAnalyzing || disabled || !filePath}
        className="w-full mb-4"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Analyse en cours...
          </>
        ) : (
          <>
            <Sparkles className="mr-2 h-4 w-4" />
            {buttonText}
          </>
        )}
      </Button>
      
      {error && (
        <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-md text-red-600 text-sm">
          <p className="font-medium">Erreur d'analyse:</p>
          <p>{error}</p>
        </div>
      )}
      
      {result && (
        <Card className="mt-4">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle>Résultat d'analyse</CardTitle>
              {result.overall_grade && (
                <Badge className={`text-white ${gradeColor(result.overall_grade)}`}>
                  Grade {result.overall_grade}
                </Badge>
              )}
            </div>
            <CardDescription>
              {partType === 'screen' ? 'Écran' : 
               partType === 'back' ? 'Coque arrière' : 
               partType === 'sides' ? 'Côtés et boutons' : 'Écran allumé'}
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <div className="space-y-4 text-sm">
              {/* Justification du grade */}
              {result.grade_justification && (
                <div className="font-medium text-gray-800">
                  {result.grade_justification}
                </div>
              )}
              
              <Separator />
              
              {/* Affichage spécifique par type de partie */}
              {partType === 'screen' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-gray-500">Fissures</p>
                      <p className="font-medium">{result.screen_cracks_present ? 'Oui' : 'Non'}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Rayures</p>
                      <p className="font-medium">{result.screen_scratch_count || 0} détectées</p>
                    </div>
                  </div>
                  
                  {/* Détails supplémentaires des rayures */}
                  {result.prominent_scratches && result.prominent_scratches.length > 0 && (
                    <div>
                      <p className="text-gray-500 mb-1">Rayures principales</p>
                      <ul className="list-disc pl-5">
                        {result.prominent_scratches.map((scratch: any, idx: number) => (
                          <li key={idx}>{scratch.location}: {scratch.description}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
              
              {partType === 'back' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-gray-500">Rayures</p>
                      <p className="font-medium">{result.scratch_count || 0} détectées</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Chocs/enfoncements</p>
                      <p className="font-medium">{result.dents_present ? `${result.dent_count || 'Plusieurs'} détectés` : 'Aucun'}</p>
                    </div>
                  </div>
                  
                  {result.scratch_locations && (
                    <div>
                      <p className="text-gray-500 mb-1">Emplacement des rayures</p>
                      <p>{result.scratch_locations}</p>
                    </div>
                  )}
                  
                  {result.dent_description && (
                    <div>
                      <p className="text-gray-500 mb-1">Description des chocs</p>
                      <p>{result.dent_description}</p>
                    </div>
                  )}
                </div>
              )}
              
              {partType === 'sides' && (
                <div className="space-y-3">
                  <div>
                    <p className="text-gray-500 mb-1">État du cadre</p>
                    <p>{result.frame_damage}</p>
                  </div>
                  
                  <div>
                    <p className="text-gray-500 mb-1">État des boutons</p>
                    <p>{result.buttons_condition}</p>
                  </div>
                  
                  {result.ports_condition && (
                    <div>
                      <p className="text-gray-500 mb-1">État des ports</p>
                      <p>{result.ports_condition}</p>
                    </div>
                  )}
                </div>
              )}
              
              {partType === 'screen_on' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-gray-500">Qualité d'affichage</p>
                      <p className="font-medium">{result.display_quality}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Pixels morts</p>
                      <p className="font-medium">{result.dead_pixels_present ? 'Oui' : 'Non'}</p>
                    </div>
                  </div>
                  
                  {result.dead_pixels_present && result.dead_pixels_description && (
                    <div>
                      <p className="text-gray-500 mb-1">Description des pixels morts</p>
                      <p>{result.dead_pixels_description}</p>
                    </div>
                  )}
                  
                  {result.assessment_summary && (
                    <div>
                      <p className="text-gray-500 mb-1">Résumé de l'évaluation</p>
                      <p>{result.assessment_summary}</p>
                    </div>
                  )}
                </div>
              )}
              
              {/* Autres dommages pour tous les types */}
              {result.other_damage && (
                <div>
                  <p className="text-gray-500 mb-1">Autres dommages</p>
                  <p>{result.other_damage}</p>
                </div>
              )}
              
              {/* Limitations de l'analyse */}
              {result.limitations && (
                <div className="text-xs text-gray-500 mt-2 pt-2 border-t border-gray-100">
                  <p>{result.limitations}</p>
                </div>
              )}
              
              {/* Temps d'exécution */}
              {result.executionTime && (
                <div className="text-right text-xs text-gray-400">
                  Temps d'analyse: {(result.executionTime / 1000).toFixed(2)}s
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}