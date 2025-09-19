import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Settings, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

// Interface pour les étapes du workflow
interface WorkflowStep {
  id: number;
  stepId: string;
  stepName: string;
  stepDescription: string;
  stepOrder: number;
  isEnabled: boolean;
  isRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function WorkflowStepsPanel() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [updating, setUpdating] = useState<string | null>(null);

  // Récupérer les étapes du workflow
  const { data: workflowSteps, isLoading, error } = useQuery<WorkflowStep[]>({
    queryKey: ['/api/admin/workflow-steps'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Mutation pour mettre à jour une étape
  const updateStepMutation = useMutation({
    mutationFn: async ({ stepId, isEnabled, isRequired }: { stepId: string; isEnabled: boolean; isRequired?: boolean }) => {
      return apiRequest('PUT', `/api/admin/workflow-steps/${stepId}`, { isEnabled, isRequired });
    },
    onMutate: ({ stepId }) => {
      setUpdating(stepId);
    },
    onSuccess: (_, { stepId }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/workflow-steps'] });
      queryClient.invalidateQueries({ queryKey: ['/api/evaluation/workflow-steps'] });
      toast({
        title: "Mise à jour réussie",
        description: "La configuration de l'étape a été mise à jour.",
      });
    },
    onError: (error: any) => {
      console.error("Erreur lors de la mise à jour de l'étape:", error);
      toast({
        variant: "destructive",
        title: "Erreur",
        description: error.message || "Impossible de mettre à jour l'étape du workflow.",
      });
    },
    onSettled: () => {
      setUpdating(null);
    },
  });

  const handleToggleStep = async (stepId: string, isEnabled: boolean, isRequired: boolean) => {
    updateStepMutation.mutate({ stepId, isEnabled, isRequired });
  };

  const handleToggleRequired = async (stepId: string, isEnabled: boolean, isRequired: boolean) => {
    updateStepMutation.mutate({ stepId, isEnabled, isRequired });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Configuration des étapes du workflow
          </CardTitle>
          <CardDescription>
            Activez ou désactivez les étapes de l'évaluation
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="ml-2">Chargement des étapes...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-5 w-5" />
            Erreur de chargement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-red-600">
            Impossible de charger les étapes du workflow. Veuillez réessayer.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Filtrer les étapes configurables (exclure les étapes 5, 6 et 7 qui sont obligatoires)
  const configurableSteps = workflowSteps?.filter(step => 
    !['evaluation_results', 'customer_information', 'contract_signature'].includes(step.stepId)
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Configuration des étapes du workflow
        </CardTitle>
        <CardDescription>
          Activez ou désactivez les étapes configurables de l'évaluation. Les étapes "Résultats d'évaluation", "Informations client" et "Contrat et signature" sont obligatoires et toujours activées.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {configurableSteps?.map((step) => (
            <div
              key={step.stepId}
              className="flex items-center justify-between p-4 border rounded-lg bg-gray-50/50"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-medium">{step.stepName}</h4>
                  <Badge variant="outline" className="text-xs">
                    Étape {step.stepOrder}
                  </Badge>
                  {step.isRequired && (
                    <Badge variant="destructive" className="text-xs">
                      Obligatoire
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-gray-600">{step.stepDescription}</p>
              </div>
              
              <div className="flex items-center gap-4">
                {/* Switch pour activer/désactiver */}
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium">Activée</label>
                  <Switch
                    checked={step.isEnabled}
                    disabled={updating === step.stepId}
                    onCheckedChange={(checked) => 
                      handleToggleStep(step.stepId, checked, step.isRequired)
                    }
                    data-testid={`switch-step-${step.stepId}`}
                  />
                </div>
                
                {/* Switch pour obligatoire (seulement si l'étape est activée) */}
                {step.isEnabled && (
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium">Obligatoire</label>
                    <Switch
                      checked={step.isRequired}
                      disabled={updating === step.stepId}
                      onCheckedChange={(checked) => 
                        handleToggleRequired(step.stepId, step.isEnabled, checked)
                      }
                      data-testid={`switch-required-${step.stepId}`}
                    />
                  </div>
                )}
                
                {/* Indicateur de chargement */}
                {updating === step.stepId && (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                )}
                
                {/* Icône de statut */}
                {step.isEnabled ? (
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-gray-400" />
                )}
              </div>
            </div>
          ))}
        </div>
        
        {(!configurableSteps || configurableSteps.length === 0) && (
          <div className="text-center py-8 text-gray-500">
            <Settings className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p>Aucune étape de workflow configurable</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}