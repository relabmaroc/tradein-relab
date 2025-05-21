import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle, Loader2, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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
  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-6 text-center">
        <p className="text-destructive font-medium">Erreur de chargement des recommandations</p>
        <p className="text-sm text-muted-foreground">{error.message}</p>
      </div>
    );
  }

  if (!data || !data.recommendations || data.recommendations.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="text-muted-foreground">Aucune recommandation de prix trouvée</p>
        <p className="text-sm mt-2">Générez de nouvelles recommandations à partir de votre inventaire actuel.</p>
      </div>
    );
  }

  const getConditionBadge = (condition: string) => {
    const variants: Record<string, string> = {
      "A+": "bg-green-100 text-green-800 hover:bg-green-100/80",
      "A": "bg-emerald-100 text-emerald-800 hover:bg-emerald-100/80",
      "B": "bg-blue-100 text-blue-800 hover:bg-blue-100/80",
      "C": "bg-amber-100 text-amber-800 hover:bg-amber-100/80",
      "D": "bg-red-100 text-red-800 hover:bg-red-100/80",
    };

    return (
      <Badge className={cn(variants[condition] || "bg-gray-100 text-gray-800")}>
        {condition}
      </Badge>
    );
  };

  const getStatusBadge = (approved: boolean | null) => {
    if (approved === true) {
      return (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
          Approuvé
        </Badge>
      );
    } else if (approved === false) {
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          <XCircle className="w-3.5 h-3.5 mr-1" />
          Rejeté
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">
          En attente
        </Badge>
      );
    }
  };

  const getPriceComparisonIcon = (rec: PriceRecommendation) => {
    const currentPrice = rec.inventory?.resalePrice;
    const recommendedPrice = rec.recommendedPrice;
    
    if (!currentPrice) return null;
    
    const diff = recommendedPrice - currentPrice;
    const percentage = (diff / currentPrice) * 100;
    
    if (diff > 0) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center text-green-600">
                <ArrowUp className="w-4 h-4 mr-1" />
                <span>{percentage.toFixed(1)}%</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>Augmentation recommandée de {Math.abs(diff).toLocaleString('fr-FR')} €</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    } else if (diff < 0) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center text-red-600">
                <ArrowDown className="w-4 h-4 mr-1" />
                <span>{Math.abs(percentage).toFixed(1)}%</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>Réduction recommandée de {Math.abs(diff).toLocaleString('fr-FR')} €</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    } else {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center text-gray-500">
                <Minus className="w-4 h-4 mr-1" />
                <span>0%</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>Aucun changement recommandé</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recommandations de prix de trade-in</CardTitle>
        <CardDescription>
          {data.recommendations.length} recommandations basées sur votre inventaire et les tendances du marché
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modèle</TableHead>
                <TableHead>Stockage</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Prix actuel</TableHead>
                <TableHead className="text-right">Prix recommandé</TableHead>
                <TableHead>Variation</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recommendations.map((rec) => (
                <TableRow key={rec.id}>
                  <TableCell className="font-medium">{rec.deviceModel}</TableCell>
                  <TableCell>{rec.storage}</TableCell>
                  <TableCell>{getConditionBadge(rec.condition)}</TableCell>
                  <TableCell className="text-right">{rec.inventory?.resalePrice?.toLocaleString('fr-FR') || '-'} €</TableCell>
                  <TableCell className="text-right">{rec.recommendedPrice.toLocaleString('fr-FR')} €</TableCell>
                  <TableCell>{getPriceComparisonIcon(rec)}</TableCell>
                  <TableCell>{getStatusBadge(rec.approved)}</TableCell>
                  <TableCell>
                    {rec.approved === null && (
                      <div className="flex space-x-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="bg-green-50 border-green-200 hover:bg-green-100 text-green-700"
                          onClick={() => onApprove(rec.deviceModel, rec.storage, rec.condition)}
                          disabled={isPending}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Approuver
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="bg-red-50 border-red-200 hover:bg-red-100 text-red-700"
                          onClick={() => onReject(rec.deviceModel, rec.storage, rec.condition)}
                          disabled={isPending}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Rejeter
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}