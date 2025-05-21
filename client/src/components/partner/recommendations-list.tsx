import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Info, ThumbsUp, ThumbsDown } from "lucide-react";

interface PriceRecommendation {
  id: number;
  deviceModel: string;
  storage: string;
  condition: string;
  recommendedPrice: number;
  reason: string;
  approved: boolean | null;
  inventory: any;
}

interface RecommendationsListProps {
  data: { recommendations: PriceRecommendation[] } | undefined;
  isLoading: boolean;
  error: any;
  onApprove: (deviceModel: string, storage: string, condition: string) => void;
  onReject: (deviceModel: string, storage: string, condition: string) => void;
  isPending: boolean;
}

export function RecommendationsList({ 
  data, 
  isLoading, 
  error, 
  onApprove, 
  onReject, 
  isPending 
}: RecommendationsListProps) {
  if (error) {
    return (
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center text-destructive">
            <Info className="mr-2 h-5 w-5" />
            Erreur de chargement
          </CardTitle>
          <CardDescription>
            Une erreur est survenue lors du chargement des recommandations de prix.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{error.message || "Détails non disponibles"}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recommandations de prix</CardTitle>
        <CardDescription>
          Recommandations automatiques pour les prix de reprise basées sur vos données d'inventaire.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableCaption>Recommandations de prix en date du {new Date().toLocaleDateString()}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Modèle</TableHead>
              <TableHead>Stockage</TableHead>
              <TableHead>État</TableHead>
              <TableHead className="text-right">Prix recommandé (€)</TableHead>
              <TableHead>Raison</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24" /></TableCell>
                </TableRow>
              ))
            ) : data && data.recommendations && data.recommendations.length > 0 ? (
              data.recommendations.map((recommendation) => (
                <TableRow key={recommendation.id}>
                  <TableCell className="font-medium">{recommendation.deviceModel}</TableCell>
                  <TableCell>{recommendation.storage}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        recommendation.condition === "A+" || recommendation.condition === "A" 
                          ? "default" 
                          : recommendation.condition === "B" 
                            ? "secondary" 
                            : "outline"
                      }
                    >
                      {recommendation.condition}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{recommendation.recommendedPrice} €</TableCell>
                  <TableCell className="max-w-md">
                    <p className="text-sm truncate" title={recommendation.reason}>
                      {recommendation.reason}
                    </p>
                  </TableCell>
                  <TableCell>
                    {recommendation.approved === null ? (
                      <Badge variant="outline">En attente</Badge>
                    ) : recommendation.approved ? (
                      <Badge variant="default" className="bg-green-500 hover:bg-green-600">Approuvé</Badge>
                    ) : (
                      <Badge variant="destructive">Rejeté</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {recommendation.approved === null && (
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1"
                          onClick={() => onApprove(recommendation.deviceModel, recommendation.storage, recommendation.condition)}
                          disabled={isPending}
                        >
                          <ThumbsUp className="h-4 w-4" />
                          <span className="sr-only md:not-sr-only md:inline-block">Approuver</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1"
                          onClick={() => onReject(recommendation.deviceModel, recommendation.storage, recommendation.condition)}
                          disabled={isPending}
                        >
                          <ThumbsDown className="h-4 w-4" />
                          <span className="sr-only md:not-sr-only md:inline-block">Rejeter</span>
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-4">
                  Aucune recommandation de prix disponible. Importez votre inventaire et générez des recommandations.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}