import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, ThumbsUp, ThumbsDown, HelpCircle, SearchIcon, ArrowUpDown } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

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
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{
    key: keyof PriceRecommendation;
    direction: 'asc' | 'desc';
  } | null>(null);

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Erreur</AlertTitle>
        <AlertDescription>
          {error.message || "Une erreur est survenue lors de la récupération des recommandations de prix."}
        </AlertDescription>
      </Alert>
    );
  }

  if (!data || !data.recommendations || data.recommendations.length === 0) {
    return (
      <Alert>
        <AlertTitle>Aucune recommandation</AlertTitle>
        <AlertDescription>
          Aucune recommandation de prix n'a été trouvée. Veuillez générer des recommandations à partir de votre inventaire.
        </AlertDescription>
      </Alert>
    );
  }

  // Filtrer les résultats en fonction de la recherche
  const filteredItems = data.recommendations.filter(item => 
    item.deviceModel.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.storage.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.condition.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Fonction pour trier les éléments
  const sortedItems = [...filteredItems].sort((a, b) => {
    if (!sortConfig) return 0;
    
    const { key, direction } = sortConfig;
    
    if (a[key] < b[key]) {
      return direction === 'asc' ? -1 : 1;
    }
    if (a[key] > b[key]) {
      return direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  // Gérer le tri des colonnes
  const requestSort = (key: keyof PriceRecommendation) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Obtenir des badges colorés pour les conditions
  const getConditionBadge = (condition: string) => {
    const conditionLower = condition.toLowerCase();
    
    if (conditionLower.includes("neuf") || conditionLower.includes("new") || conditionLower === "a+" || conditionLower === "a") {
      return <Badge className="bg-green-500">Excellent</Badge>;
    } else if (conditionLower.includes("bon") || conditionLower.includes("good") || conditionLower === "b") {
      return <Badge className="bg-blue-500">Bon</Badge>;
    } else if (conditionLower.includes("moyen") || conditionLower.includes("fair") || conditionLower === "c") {
      return <Badge variant="outline">Moyen</Badge>;
    } else if (conditionLower.includes("mauvais") || conditionLower.includes("poor") || conditionLower === "d") {
      return <Badge variant="destructive">Mauvais</Badge>;
    } else {
      return <Badge variant="secondary">{condition}</Badge>;
    }
  };

  // Obtenir un badge de statut d'approbation
  const getApprovalBadge = (approved: boolean | null) => {
    if (approved === true) {
      return <Badge className="bg-green-500">Approuvé</Badge>;
    } else if (approved === false) {
      return <Badge variant="destructive">Rejeté</Badge>;
    } else {
      return <Badge variant="outline">En attente</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="relative max-w-md">
          <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Rechercher par modèle, stockage ou condition..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="text-sm text-muted-foreground">
          {filteredItems.length} recommandation(s) sur {data.recommendations.length}
        </div>
      </div>
      
      <ScrollArea className="h-[400px] rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead 
                className="cursor-pointer hover:bg-accent/50"
                onClick={() => requestSort('deviceModel')}
              >
                <div className="flex items-center">
                  Modèle
                  {sortConfig?.key === 'deviceModel' && (
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                  )}
                </div>
              </TableHead>
              <TableHead>Stockage</TableHead>
              <TableHead>Condition</TableHead>
              <TableHead 
                className="text-right cursor-pointer hover:bg-accent/50"
                onClick={() => requestSort('recommendedPrice')}
              >
                <div className="flex items-center justify-end">
                  Prix recommandé
                  {sortConfig?.key === 'recommendedPrice' && (
                    <ArrowUpDown className="ml-2 h-4 w-4" />
                  )}
                </div>
              </TableHead>
              <TableHead>Raison</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.deviceModel}</TableCell>
                <TableCell>{item.storage}</TableCell>
                <TableCell>{getConditionBadge(item.condition)}</TableCell>
                <TableCell className="text-right font-semibold">{item.recommendedPrice}€</TableCell>
                <TableCell>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <HelpCircle className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm" side="right">
                        <p className="text-sm">{item.reason}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </TableCell>
                <TableCell>{getApprovalBadge(item.approved)}</TableCell>
                <TableCell>
                  {item.approved === null && (
                    <div className="flex space-x-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-green-500 hover:text-green-600 hover:bg-green-100"
                        onClick={() => onApprove(item.deviceModel, item.storage, item.condition)}
                        disabled={isPending}
                      >
                        <ThumbsUp className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-100"
                        onClick={() => onReject(item.deviceModel, item.storage, item.condition)}
                        disabled={isPending}
                      >
                        <ThumbsDown className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                  {item.approved !== null && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => item.approved ? 
                        onReject(item.deviceModel, item.storage, item.condition) : 
                        onApprove(item.deviceModel, item.storage, item.condition)
                      }
                      disabled={isPending}
                    >
                      {item.approved ? "Rejeter" : "Approuver"}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
      
      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="details">
          <AccordionTrigger>Comprendre les recommandations de prix</AccordionTrigger>
          <AccordionContent>
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-4 text-sm">
                  <p>
                    Les recommandations de prix sont calculées en fonction de plusieurs facteurs basés sur vos données d'inventaire:
                  </p>
                  <ul className="list-disc pl-5 space-y-2">
                    <li>
                      <strong>Quantité en stock</strong>: Les prix sont réduits pour les modèles surstockés et augmentés pour les modèles rares.
                    </li>
                    <li>
                      <strong>Taux de rotation</strong>: Les modèles qui se vendent rapidement peuvent bénéficier d'une prime, tandis que les modèles à faible rotation sont dévalués.
                    </li>
                    <li>
                      <strong>Jours en stock</strong>: Les appareils qui restent longtemps en stock voient leur prix recommandé diminuer.
                    </li>
                    <li>
                      <strong>État de la batterie</strong>: Une batterie en mauvaise santé réduit le prix recommandé.
                    </li>
                    <li>
                      <strong>Défauts signalés</strong>: Toute mention de défauts dans vos données entraîne une réduction proportionnelle du prix.
                    </li>
                  </ul>
                  <p>
                    Ces recommandations vous permettent d'optimiser vos offres de reprise pour maximiser vos marges tout en proposant des prix compétitifs aux clients.
                  </p>
                </div>
              </CardContent>
            </Card>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}