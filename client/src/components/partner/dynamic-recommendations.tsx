import { useQuery } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, TrendingUp, TrendingDown, AlertCircle, Check, X } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

interface PriceRecommendation {
  id: number;
  partnerId: number;
  deviceModel: string;
  storage: string;
  condition: string;
  recommendedPrice: number;
  reason: string;
  approved: boolean;
  createdAt: string;
  updatedAt: string;
  inventory?: {
    id: number;
    resalePrice: number;
    sellThroughRate: number;
    daysInStock: number;
    [key: string]: any;
  };
}

export function DynamicRecommendations() {
  const { toast } = useToast();
  
  // États pour la configuration des paramètres
  const [rotationImpact, setRotationImpact] = useState("medium");
  const [priceAdjustment, setPriceAdjustment] = useState("10");
  const [stockThreshold, setStockThreshold] = useState("60");
  const [marginTarget, setMarginTarget] = useState("30");
  
  const { data: recommendationsData, isLoading, error } = useQuery<{count: number, recommendations: PriceRecommendation[]}>({
    queryKey: ["/api/partner/test-price-recommendations"],
    queryFn: async () => {
      const baseUrl = window.location.origin;
      const url = `${baseUrl}/api/partner/test-price-recommendations`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit'
      });
      
      if (!response.ok) {
        throw new Error(`Erreur réseau: ${response.status} ${response.statusText}`);
      }
      
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        throw new Error('Le serveur n\'a pas retourné de données JSON valides');
      }
      
      return await response.json();
    }
  });

  const recommendations = recommendationsData?.recommendations || [];

  // Mutation pour valider/rejeter une recommandation via l'API de test
  const validateRecommendationMutation = useMutation({
    mutationFn: async ({ deviceModel, storage, condition, approved }: {
      deviceModel: string;
      storage: string;
      condition: string;
      approved: boolean;
    }) => {
      const response = await apiRequest("POST", "/api/partner/test-validate-recommendation", {
        deviceModel,
        storage,
        condition,
        approved
      });
      return await response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/partner/test-price-recommendations"] });
      toast({
        title: variables.approved ? "Recommandation approuvée" : "Recommandation rejetée",
        description: variables.approved 
          ? "La recommandation de prix a été approuvée avec succès."
          : "La recommandation de prix a été rejetée.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">Génération des recommandations...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Erreur</AlertTitle>
        <AlertDescription>
          Impossible de charger les recommandations de prix. Veuillez réessayer plus tard.
        </AlertDescription>
      </Alert>
    );
  }

  if (!recommendations || recommendations.length === 0) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Aucune recommandation</AlertTitle>
        <AlertDescription>
          Aucune recommandation de prix disponible. Assurez-vous d'avoir importé des données d'inventaire.
        </AlertDescription>
      </Alert>
    );
  }

  const getApprovalBadge = (approved: boolean) => {
    return approved 
      ? <Badge variant="default" className="bg-green-500">Approuvée</Badge>
      : <Badge variant="outline">En attente</Badge>;
  };

  const getPriceChangeBadge = (currentPrice: number, recommendedPrice: number) => {
    const change = recommendedPrice - currentPrice;
    if (change > 0) {
      return <Badge variant="default" className="bg-green-500">+{change.toFixed(0)}€</Badge>;
    } else if (change < 0) {
      return <Badge variant="destructive">{change.toFixed(0)}€</Badge>;
    } else {
      return <Badge variant="outline">Aucun changement</Badge>;
    }
  };

  const getTrendIcon = (currentPrice: number, recommendedPrice: number) => {
    const change = recommendedPrice - currentPrice;
    if (change > 0) {
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    } else if (change < 0) {
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    } else {
      return <div className="h-4 w-4 rounded-full bg-gray-400" />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Section de configuration avancée */}
      <Card>
        <CardHeader>
          <CardTitle>Configuration des recommandations</CardTitle>
          <CardDescription>
            Ajustez les paramètres pour personnaliser le calcul des recommandations de prix
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="rotation-impact">Impact du taux de rotation</Label>
            <Select value={rotationImpact} onValueChange={setRotationImpact}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionnez l'impact" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Faible (5%)</SelectItem>
                <SelectItem value="medium">Moyen (10%)</SelectItem>
                <SelectItem value="high">Élevé (15%)</SelectItem>
                <SelectItem value="very-high">Très élevé (20%)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="price-adjustment">Ajustement prix max (%)</Label>
            <Input
              id="price-adjustment"
              type="number"
              value={priceAdjustment}
              onChange={(e) => setPriceAdjustment(e.target.value)}
              min="1"
              max="50"
              placeholder="10"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="stock-threshold">Seuil de stock (jours)</Label>
            <Input
              id="stock-threshold"
              type="number"
              value={stockThreshold}
              onChange={(e) => setStockThreshold(e.target.value)}
              min="1"
              max="365"
              placeholder="60"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="margin-target">Marge cible (%)</Label>
            <Input
              id="margin-target"
              type="number"
              value={marginTarget}
              onChange={(e) => setMarginTarget(e.target.value)}
              min="5"
              max="80"
              placeholder="30"
            />
          </div>
        </CardContent>
      </Card>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Appareil</TableHead>
              <TableHead>Stockage</TableHead>
              <TableHead>État</TableHead>
              <TableHead>Prix actuel</TableHead>
              <TableHead>Prix recommandé</TableHead>
              <TableHead>Changement</TableHead>
              <TableHead>Tendance</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Raison</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recommendations.map((rec) => {
              const currentPrice = rec.inventory?.resalePrice || 0;
              const recommendedPrice = rec.recommendedPrice;
              
              return (
                <TableRow key={rec.id}>
                  <TableCell className="font-medium">{rec.deviceModel}</TableCell>
                  <TableCell>{rec.storage}</TableCell>
                  <TableCell>
                    <Badge variant={rec.condition === 'A' ? 'default' : 'secondary'}>
                      {rec.condition}
                    </Badge>
                  </TableCell>
                  <TableCell>{currentPrice.toFixed(0)}€</TableCell>
                  <TableCell className="font-semibold">
                    {recommendedPrice.toFixed(0)}€
                  </TableCell>
                  <TableCell>
                    {getPriceChangeBadge(currentPrice, recommendedPrice)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center">
                      {getTrendIcon(currentPrice, recommendedPrice)}
                    </div>
                  </TableCell>
                  <TableCell>
                    {getApprovalBadge(rec.approved)}
                  </TableCell>
                  <TableCell className="max-w-xs truncate">
                    {rec.reason}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      {!rec.approved ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2"
                            onClick={() => validateRecommendationMutation.mutate({
                              deviceModel: rec.deviceModel,
                              storage: rec.storage,
                              condition: rec.condition,
                              approved: true
                            })}
                            disabled={validateRecommendationMutation.isPending}
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2"
                            onClick={() => validateRecommendationMutation.mutate({
                              deviceModel: rec.deviceModel,
                              storage: rec.storage,
                              condition: rec.condition,
                              approved: false
                            })}
                            disabled={validateRecommendationMutation.isPending}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </>
                      ) : (
                        <Badge variant="default" className="bg-green-500">
                          Approuvée
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total recommandations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {recommendations.length}
            </div>
            <p className="text-xs text-muted-foreground">
              Recommandations actives
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Approuvées</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {recommendations.filter(r => r.approved).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Recommandations approuvées
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">En attente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {recommendations.filter(r => !r.approved).length}
            </div>
            <p className="text-xs text-muted-foreground">
              En attente d'approbation
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}