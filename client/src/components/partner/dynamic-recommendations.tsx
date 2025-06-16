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
  deviceModel: string;
  storage: string;
  condition: string;
  currentPrice: number;
  suggestedPrice: number;
  priceChange: number;
  priceChangePercentage: number;
  reasoning: string;
  confidence: number;
  marketTrend: 'up' | 'down' | 'stable';
  daysInStock: number;
  sellThroughRate: number;
}

export function DynamicRecommendations() {
  const { data: recommendations, isLoading, error } = useQuery<PriceRecommendation[]>({
    queryKey: ["/api/partner/price-recommendations"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/partner/price-recommendations");
      return await response.json();
    }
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

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 0.8) {
      return <Badge variant="default" className="bg-green-500">Élevée</Badge>;
    } else if (confidence >= 0.6) {
      return <Badge variant="secondary">Moyenne</Badge>;
    } else {
      return <Badge variant="outline">Faible</Badge>;
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      default:
        return <div className="h-4 w-4 rounded-full bg-gray-400" />;
    }
  };

  const getPriceChangeBadge = (change: number) => {
    if (change > 0) {
      return <Badge variant="default" className="bg-green-500">+{change.toFixed(0)}€</Badge>;
    } else if (change < 0) {
      return <Badge variant="destructive">{change.toFixed(0)}€</Badge>;
    } else {
      return <Badge variant="outline">Aucun changement</Badge>;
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
              <TableHead>Prix suggéré</TableHead>
              <TableHead>Changement</TableHead>
              <TableHead>Tendance</TableHead>
              <TableHead>Confiance</TableHead>
              <TableHead>Jours en stock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recommendations.map((rec) => (
              <TableRow key={rec.id}>
                <TableCell className="font-medium">{rec.deviceModel}</TableCell>
                <TableCell>{rec.storage}</TableCell>
                <TableCell>
                  <Badge variant={rec.condition === 'A' ? 'default' : 'secondary'}>
                    {rec.condition}
                  </Badge>
                </TableCell>
                <TableCell>{rec.currentPrice.toFixed(0)}€</TableCell>
                <TableCell className="font-semibold">
                  {rec.suggestedPrice.toFixed(0)}€
                </TableCell>
                <TableCell>
                  {getPriceChangeBadge(rec.priceChange)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center">
                    {getTrendIcon(rec.marketTrend)}
                  </div>
                </TableCell>
                <TableCell>
                  {getConfidenceBadge(rec.confidence)}
                </TableCell>
                <TableCell>
                  <span className={rec.daysInStock > 60 ? "text-red-500" : "text-gray-700"}>
                    {rec.daysInStock} jours
                  </span>
                </TableCell>
              </TableRow>
            ))}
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