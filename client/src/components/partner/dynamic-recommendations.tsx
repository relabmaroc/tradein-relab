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
import { Loader2, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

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
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Recommandations positives</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {recommendations.filter(r => r.priceChange > 0).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Augmentations de prix suggérées
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Recommandations négatives</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {recommendations.filter(r => r.priceChange < 0).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Réductions de prix suggérées
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Impact potentiel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {recommendations.reduce((sum, r) => sum + r.priceChange, 0).toFixed(0)}€
            </div>
            <p className="text-xs text-muted-foreground">
              Changement total estimé
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}