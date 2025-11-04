import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Settings, Shield, CheckCircle, XCircle, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface ValidationConfigResponse {
  ok: boolean;
  requireAdminValidation: boolean;
  description: string;
}

export default function ValidationConfigPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: config, isLoading } = useQuery<ValidationConfigResponse>({
    queryKey: ["/api/config/require-validation"],
  });

  const updateConfigMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const res = await apiRequest("PATCH", "/api/config/require-validation", { enabled });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/config/require-validation"] });
      toast({
        title: "Configuration mise à jour",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de mettre à jour la configuration",
        variant: "destructive",
      });
    },
  });

  const handleToggle = (checked: boolean) => {
    updateConfigMutation.mutate(checked);
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center gap-2">
          <Settings className="h-6 w-6" />
          <h1 className="text-3xl font-bold">Configuration de validation</h1>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Chargement...</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">Récupération de la configuration...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isEnabled = config?.requireAdminValidation ?? false;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Settings className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Configuration de validation</h1>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>À propos de la validation admin</AlertTitle>
        <AlertDescription>
          Lorsque la validation admin est <strong>activée</strong>, les prix des estimations sont masqués aux clients
          jusqu'à ce qu'un administrateur ou manager les valide manuellement. Cela permet un contrôle qualité avant
          communication du prix final.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            <CardTitle>Validation manuelle des estimations</CardTitle>
          </div>
          <CardDescription>
            Contrôlez si les prix doivent être validés avant d'être affichés aux clients
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="space-y-1">
              <Label htmlFor="require-validation" className="text-base font-medium cursor-pointer">
                Validation admin obligatoire
              </Label>
              <p className="text-sm text-muted-foreground">
                {isEnabled 
                  ? "Les prix sont masqués jusqu'à validation manuelle" 
                  : "Les prix sont affichés immédiatement après l'estimation"}
              </p>
            </div>
            <Switch
              id="require-validation"
              checked={isEnabled}
              onCheckedChange={handleToggle}
              disabled={updateConfigMutation.isPending}
              data-testid="switch-require-validation"
            />
          </div>

          <div className={`p-4 rounded-lg border-l-4 ${isEnabled ? 'bg-green-50 border-green-500' : 'bg-gray-50 border-gray-400'}`}>
            <div className="flex items-start gap-3">
              {isEnabled ? (
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              ) : (
                <XCircle className="h-5 w-5 text-gray-500 mt-0.5" />
              )}
              <div className="space-y-2">
                <h3 className="font-semibold text-sm">
                  {isEnabled ? "Mode validation activé" : "Mode validation désactivé"}
                </h3>
                <div className="text-sm space-y-1 text-muted-foreground">
                  {isEnabled ? (
                    <>
                      <p>✓ Les clients ne voient pas le prix immédiatement</p>
                      <p>✓ Un admin/manager doit valider chaque estimation</p>
                      <p>✓ Notifications Slack envoyées pour chaque nouvelle estimation</p>
                      <p>✓ Possibilité de demander une révision au client</p>
                    </>
                  ) : (
                    <>
                      <p>• Les clients voient le prix immédiatement après l'estimation</p>
                      <p>• Aucune validation manuelle requise</p>
                      <p>• Workflow automatisé sans intervention admin</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {isEnabled && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Workflow de validation</AlertTitle>
              <AlertDescription className="space-y-2">
                <p>
                  Une fois activé, chaque nouvelle estimation passera par le cycle suivant :
                </p>
                <ol className="list-decimal list-inside space-y-1 text-sm">
                  <li><strong>Pending</strong> : En attente de validation admin</li>
                  <li><strong>Validated</strong> : Approuvé, prix visible pour le client</li>
                  <li><strong>Revision</strong> : Renvoyé au client pour corrections</li>
                </ol>
                <p className="text-sm mt-2">
                  Les admins et managers recevront une notification Slack pour chaque estimation en attente.
                </p>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
