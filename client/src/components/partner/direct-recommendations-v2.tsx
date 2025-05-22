import React, { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { RefreshCw, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Types
interface PriceRecommendation {
  id: number;
  deviceModel: string;
  storage: string;
  condition: string;
  recommendedPrice: number;
  reason: string;
  approved: boolean | null;
  inventory: {
    resalePrice: number;
    [key: string]: any;
  };
}

interface DirectRecommendationsV2Props {
  onApprove: (deviceModel: string, storage: string, condition: string) => void;
  onReject: (deviceModel: string, storage: string, condition: string) => void;
  isPending: boolean;
  userRole?: "partner" | "admin" | "mid_admin" | "manager";
  hideTitle?: boolean;
}

export function DirectRecommendationsV2({ 
  onApprove, 
  onReject, 
  isPending,
  userRole = "partner", 
  hideTitle = false 
}: DirectRecommendationsV2Props) {
  const { toast } = useToast();
  const [recommendations, setRecommendations] = useState<PriceRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Charger les recommandations au montage du composant
  useEffect(() => {
    loadRecommendations();
  }, []);
  
  // Fonction pour charger les recommandations depuis le backend
  const loadRecommendations = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Utiliser la route publique pour récupérer les recommandations
      const baseUrl = window.location.origin;
      const url = `${baseUrl}/api/partner/recommendations`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) {
        throw new Error(`Erreur de chargement: ${response.statusText}`);
      }

      const data = await response.json();
      console.log("Recommandations chargées:", data);
      
      // Extraire les recommandations de la réponse
      if (Array.isArray(data)) {
        setRecommendations(data);
      } else if (data && Array.isArray(data.recommendations)) {
        setRecommendations(data.recommendations);
      } else if (data && Array.isArray(data.items)) {
        setRecommendations(data.items);
      } else {
        // Aucune recommandation trouvée
        setRecommendations([]);
      }
    } catch (err) {
      console.error("Erreur lors du chargement des recommandations:", err);
      setError(err instanceof Error ? err : new Error("Erreur inconnue"));
    } finally {
      setIsLoading(false);
    }
  };

  // Fonction pour générer des recommandations basées sur l'inventaire du partenaire
  const generateRecommendations = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Récupérer l'inventaire actuel du partenaire
      const baseUrl = window.location.origin;
      
      // Appel API pour déclencher la génération des recommandations
      const response = await fetch(`${baseUrl}/api/partner/generate-recommendations`, {
        method: 'POST',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) {
        throw new Error(`Erreur lors de la génération: ${response.statusText}`);
      }

      // Charger les recommandations fraîchement générées
      await loadRecommendations();
      
      toast({
        title: "Recommandations générées",
        description: "Les recommandations de prix ont été générées avec succès.",
      });
    } catch (err) {
      console.error("Erreur lors de la génération des recommandations:", err);
      toast({
        title: "Erreur",
        description: err instanceof Error ? err.message : "Erreur lors de la génération des recommandations",
        variant: "destructive",
      });
      setError(err instanceof Error ? err : new Error("Erreur inconnue"));
    } finally {
      setIsLoading(false);
    }
  };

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

  // Afficher l'état de chargement
  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Afficher les erreurs
  if (error) {
    return (
      <Alert variant="destructive" className="mb-4">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Erreur de chargement</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
        <Button 
          className="mt-2" 
          variant="outline" 
          onClick={loadRecommendations}
        >
          Réessayer
        </Button>
      </Alert>
    );
  }

  // Afficher le message quand il n'y a pas de recommandations
  if (!recommendations || recommendations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recommandations de Prix</CardTitle>
          <CardDescription>
            Générez des recommandations intelligentes de prix de reprise basées sur les inventaires des partenaires.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="py-8 text-center">
            <p className="text-muted-foreground">Aucune recommandation de prix trouvée</p>
            <p className="text-sm mt-2">Générez de nouvelles recommandations à partir de votre inventaire actuel.</p>
            <Button 
              onClick={generateRecommendations} 
              className="mt-4"
              disabled={isLoading}
            >
              {isLoading ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Générer des recommandations
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Fonction qui affiche le contenu principal (tableau des recommandations)
  const renderContent = () => (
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
            <TableHead>Motif</TableHead>
            <TableHead>Statut</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {recommendations.map((rec) => (
            <TableRow key={rec.id}>
              <TableCell className="font-medium">{rec.deviceModel}</TableCell>
              <TableCell>{rec.storage}</TableCell>
              <TableCell>{getConditionBadge(rec.condition)}</TableCell>
              <TableCell className="text-right">{rec.inventory?.resalePrice?.toLocaleString('fr-FR') || '-'} €</TableCell>
              <TableCell className="text-right">{rec.recommendedPrice.toLocaleString('fr-FR')} €</TableCell>
              <TableCell>
                {rec.inventory?.resalePrice && rec.recommendedPrice > rec.inventory.resalePrice && (
                  <div className="text-green-600">
                    +{(((rec.recommendedPrice - rec.inventory.resalePrice) / rec.inventory.resalePrice) * 100).toFixed(1)}%
                  </div>
                )}
                {rec.inventory?.resalePrice && rec.recommendedPrice < rec.inventory.resalePrice && (
                  <div className="text-red-600">
                    -{(((rec.inventory.resalePrice - rec.recommendedPrice) / rec.inventory.resalePrice) * 100).toFixed(1)}%
                  </div>
                )}
                {(!rec.inventory?.resalePrice || rec.recommendedPrice === rec.inventory.resalePrice) && (
                  <div className="text-gray-500">0%</div>
                )}
              </TableCell>
              <TableCell className="max-w-[250px]">
                <div className="line-clamp-2 text-sm text-muted-foreground">
                  {rec.reason}
                </div>
              </TableCell>
              <TableCell>
                {rec.approved === true ? (
                  <div className="text-green-600 font-medium">Approuvé</div>
                ) : rec.approved === false ? (
                  <div className="text-red-600 font-medium">Rejeté</div>
                ) : (
                  <div className="text-amber-600 font-medium">En attente</div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  // Rendu de base (sans titre) pour l'intégration dans d'autres composants
  if (hideTitle) {
    return renderContent();
  }

  // Rendu complet avec la carte et les contrôles
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Recommandations de prix de trade-in</CardTitle>
          <CardDescription>
            {recommendations.length} recommandations basées sur votre inventaire et les tendances du marché
          </CardDescription>
        </div>
        <div className="flex space-x-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={loadRecommendations}
            disabled={isLoading}
          >
            {isLoading ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Actualiser
          </Button>
          <Button 
            variant="default" 
            size="sm" 
            onClick={generateRecommendations}
            disabled={isLoading}
          >
            {isLoading ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Générer
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {renderContent()}
      </CardContent>
    </Card>
  );
}