import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Smartphone, Shield, Clock, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface IMEIResult {
  isValid: boolean;
  brand?: string;
  model?: string;
  isBlacklisted?: boolean;
  iCloudStatus?: string;
  country?: string;
  carrier?: string;
  source: string;
  error?: string;
}

interface ProviderStats {
  name: string;
  isAvailable: boolean;
  lastUsed: number;
  cooldownRemaining: number;
}

export default function IMEITestPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [imei, setImei] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<IMEIResult | null>(null);
  const [providerStats, setProviderStats] = useState<ProviderStats[]>([]);

  const handleVerifyIMEI = async () => {
    if (!imei.trim()) {
      toast({
        title: "IMEI requis",
        description: "Veuillez saisir un numéro IMEI",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/verify-imei", { imei });
      const data = await response.json();
      
      if (data.success) {
        setResult(data.data);
        toast({
          title: "Vérification terminée",
          description: `IMEI vérifié via ${data.data.source}`,
        });
      } else {
        throw new Error(data.message || "Erreur de vérification");
      }
    } catch (error: any) {
      toast({
        title: "Erreur de vérification",
        description: error.message,
        variant: "destructive",
      });
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  const loadProviderStats = async () => {
    try {
      const response = await apiRequest("GET", "/api/admin/imei-stats");
      const stats = await response.json();
      setProviderStats(stats);
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: "Impossible de charger les statistiques",
        variant: "destructive",
      });
    }
  };

  const formatCooldown = (ms: number) => {
    if (ms <= 0) return "Disponible";
    const minutes = Math.ceil(ms / (1000 * 60));
    return `${minutes} min`;
  };

  const getValidityIcon = (isValid: boolean) => {
    return isValid ? (
      <CheckCircle className="h-5 w-5 text-green-600" />
    ) : (
      <XCircle className="h-5 w-5 text-red-600" />
    );
  };

  const getBlacklistStatus = (isBlacklisted?: boolean) => {
    if (isBlacklisted === undefined) return null;
    
    return isBlacklisted ? (
      <Badge variant="destructive" className="flex items-center gap-1">
        <AlertTriangle className="h-3 w-3" />
        Blacklisté
      </Badge>
    ) : (
      <Badge variant="secondary" className="flex items-center gap-1 bg-green-100 text-green-800">
        <Shield className="h-3 w-3" />
        Clean
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Test de vérification IMEI</h1>
          <p className="text-muted-foreground">
            Interface de test pour vérifier les numéros IMEI via multiple sources
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Formulaire de test */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" />
              Vérification IMEI
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="imei">Numéro IMEI</Label>
              <Input
                id="imei"
                placeholder="Ex: 123456789012345"
                value={imei}
                onChange={(e) => setImei(e.target.value)}
                maxLength={15}
              />
              <p className="text-xs text-muted-foreground">
                Saisissez un IMEI de 15 chiffres pour le vérifier
              </p>
            </div>

            <Button 
              onClick={handleVerifyIMEI} 
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? "Vérification..." : "Vérifier IMEI"}
            </Button>

            {/* Exemples d'IMEI pour test */}
            <div className="space-y-2">
              <Label className="text-sm">Exemples pour test :</Label>
              <div className="grid grid-cols-1 gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setImei("123456789012345")}
                  className="text-xs justify-start"
                >
                  123456789012345 (Test générique)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setImei("013263007397896")}
                  className="text-xs justify-start"
                >
                  013263007397896 (iPhone)
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Résultats */}
        <Card>
          <CardHeader>
            <CardTitle>Résultats de vérification</CardTitle>
          </CardHeader>
          <CardContent>
            {result ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Statut de validité</span>
                  <div className="flex items-center gap-2">
                    {getValidityIcon(result.isValid)}
                    <span>{result.isValid ? "Valide" : "Invalide"}</span>
                  </div>
                </div>

                {result.brand && (
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Marque</span>
                    <Badge variant="outline">{result.brand}</Badge>
                  </div>
                )}

                {result.model && (
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Modèle</span>
                    <span className="text-sm">{result.model}</span>
                  </div>
                )}

                {result.isBlacklisted !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Statut blacklist</span>
                    {getBlacklistStatus(result.isBlacklisted)}
                  </div>
                )}

                {result.iCloudStatus && (
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Statut iCloud</span>
                    <Badge variant={result.iCloudStatus === "clean" ? "secondary" : "destructive"} 
                           className={result.iCloudStatus === "clean" ? "bg-green-100 text-green-800" : ""}>
                      {result.iCloudStatus}
                    </Badge>
                  </div>
                )}

                <Separator />

                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Source de vérification</span>
                  <span>{result.source}</span>
                </div>

                {result.error && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{result.error}</AlertDescription>
                  </Alert>
                )}
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <Smartphone className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Aucune vérification effectuée</p>
                <p className="text-sm">Saisissez un IMEI pour commencer</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Statistiques des providers */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Statistiques des sources
            </CardTitle>
            <Button variant="outline" size="sm" onClick={loadProviderStats}>
              Actualiser
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {providerStats.length > 0 ? (
            <div className="space-y-3">
              {providerStats.map((provider, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${provider.isAvailable ? 'bg-green-500' : 'bg-red-500'}`} />
                    <span className="font-medium">{provider.name}</span>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-muted-foreground">
                      Cooldown: {formatCooldown(provider.cooldownRemaining)}
                    </span>
                    <Badge variant={provider.isAvailable ? "secondary" : "secondary"} 
                           className={provider.isAvailable ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                      {provider.isAvailable ? "Disponible" : "Indisponible"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-4">
              <p>Cliquez sur "Actualiser" pour voir les statistiques</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}