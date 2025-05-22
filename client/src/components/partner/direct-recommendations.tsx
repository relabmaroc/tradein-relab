import React, { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { RefreshCw, AlertCircle, CheckCircle2, XCircle, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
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
  inventory: any;
}

interface DirectRecommendationsProps {
  onApprove: (deviceModel: string, storage: string, condition: string) => void;
  onReject: (deviceModel: string, storage: string, condition: string) => void;
  isPending: boolean;
  userRole?: "partner" | "admin" | "mid_admin" | "manager";
  hideTitle?: boolean;
}

export function DirectRecommendations({ 
  onApprove, 
  onReject, 
  isPending,
  userRole = "partner", // Par défaut, l'utilisateur est un partenaire
  hideTitle = false // Par défaut, afficher le titre
}: DirectRecommendationsProps) {
  const { toast } = useToast();
  const [recommendations, setRecommendations] = useState<PriceRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Fonction pour charger les recommandations directement
  const loadRecommendations = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Utiliser la route de test qui fonctionne correctement pour récupérer les recommandations
      const baseUrl = window.location.origin;
      const url = `${baseUrl}/api/partner/test-recommend-prices`;
      console.log("Récupération des recommandations depuis:", url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit' // Désactiver l'authentification pour cette requête publique
      });
      
      if (!response.ok) {
        throw new Error(`Erreur de chargement: ${response.statusText}`);
      }

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.error("Réponse non-JSON reçue:", text.substring(0, 100));
        throw new Error("Le serveur n'a pas retourné des données JSON valides");
      }

      const data = await response.json();
      console.log("Recommandations chargées:", data);
      
      if (data && data.recommendations) {
        setRecommendations(data.recommendations);
      } else {
        // Si le format de la réponse est différent, essayer d'adapter la structure
        if (data && Array.isArray(data)) {
          setRecommendations(data);
        } else {
          setRecommendations([]);
        }
      }
    } catch (err) {
      console.error("Erreur lors du chargement des recommandations:", err);
      setError(err instanceof Error ? err : new Error("Erreur inconnue"));
    } finally {
      setIsLoading(false);
    }
  };

  // Charger les recommandations au montage du composant
  useEffect(() => {
    loadRecommendations();
  }, []);
  
  useEffect(() => {
    // Génération initiale des recommandations si aucune n'est présente
    if (!isLoading && recommendations.length === 0) {
      // Tenter de charger les recommandations après un court délai
      const timer = setTimeout(() => {
        generateRecommendations();
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [isLoading, recommendations.length]);

  // Fonction pour générer des recommandations
  const generateRecommendations = async () => {
    setIsLoading(true);
    try {
      // Utiliser une approche simplifiée qui fonctionne
      // Au lieu d'appeler directement /api/partner/generate-recommendations,
      // on va d'abord récupérer l'inventaire puis actualiser les recommandations
      
      // 1. Récupérer l'inventaire actuel
      const baseUrl = window.location.origin;
      const inventoryUrl = `${baseUrl}/api/partner/public-inventory`;
      
      const inventoryResponse = await fetch(inventoryUrl, {
        method: 'GET',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit'
      });
      
      if (!inventoryResponse.ok) {
        throw new Error(`Erreur lors de la récupération de l'inventaire: ${inventoryResponse.statusText}`);
      }
      
      const inventoryData = await inventoryResponse.json();
      console.log("Inventaire récupéré:", inventoryData);
      
      if (!inventoryData.items || inventoryData.items.length === 0) {
        toast({
          title: "Aucun inventaire",
          description: "Aucun élément d'inventaire trouvé pour générer des recommandations.",
          variant: "destructive"
        });
        throw new Error("Aucun élément d'inventaire disponible");
      }
      
      // 2. Déclencher la génération des recommandations via la nouvelle route API spécifique
      const directUrl = `${baseUrl}/api/partner/generate-direct-recommendations`;
      
      console.log("Tentative de génération de recommandations via la route directe:", directUrl);
      
      // Utiliser la nouvelle route spécifique pour la génération directe des recommandations
      const recommendResponse = await fetch(directUrl, {
        method: 'GET',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit'
      });
      
      // Vérifier si la réponse est OK
      if (!recommendResponse.ok) {
        const errorText = await recommendResponse.text();
        console.error("Réponse d'erreur brute:", errorText);
        throw new Error(`Erreur lors de la génération (${recommendResponse.status}): ${recommendResponse.statusText}`);
      }
      
      // Vérifier le type de contenu
      const contentType = recommendResponse.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await recommendResponse.text();
        console.error("Réponse non-JSON reçue:", text.substring(0, 100));
        throw new Error("Le serveur n'a pas retourné des données JSON valides");
      }
      
      // Analyser les données JSON
      const recommendData = await recommendResponse.json();
      console.log("Recommandations générées:", recommendData);
      
      // Mettre à jour la liste locale des recommandations
      if (recommendData && recommendData.recommendations) {
        setRecommendations(recommendData.recommendations);
      } else if (Array.isArray(recommendData)) {
        setRecommendations(recommendData);
      }
      
      toast({
        title: "Recommandations générées",
        description: "Les recommandations de prix ont été générées avec succès.",
      });
      
    } catch (err) {
      console.error("Erreur lors de la génération:", err);
      toast({
        title: "Erreur",
        description: `Erreur lors de la génération : ${err instanceof Error ? err.message : "Erreur inconnue"}`,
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

  const getDecisionBadge = (approved: boolean | null) => {
    if (approved === true) {
      return (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
          Approuvée par manager
        </Badge>
      );
    } else if (approved === false) {
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          <XCircle className="w-3.5 h-3.5 mr-1" />
          Rejetée par manager
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">
          <AlertCircle className="w-3.5 h-3.5 mr-1" />
          En attente de décision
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

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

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
            <TableHead>Actions</TableHead>
            <TableHead>Décision</TableHead>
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
              <TableCell>{getPriceComparisonIcon(rec)}</TableCell>
              <TableCell className="max-w-[250px]">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="line-clamp-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                        {rec.reason}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-md">
                      <p>{rec.reason}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </TableCell>
              <TableCell>
                {rec.approved === null && (userRole === "admin" || userRole === "mid_admin" || userRole === "manager") && (
                  <div className="flex flex-col sm:flex-row gap-2 whitespace-nowrap">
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
                {rec.approved === null && !(userRole === "admin" || userRole === "mid_admin" || userRole === "manager") && (
                  <div className="text-sm text-muted-foreground">
                    En attente d'approbation par le manager
                  </div>
                )}
                {rec.approved !== null && (
                  <div className="text-sm text-muted-foreground italic">
                    Aucune action requise
                  </div>
                )}
              </TableCell>
              <TableCell>{getDecisionBadge(rec.approved)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  if (hideTitle) {
    return renderContent();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Recommandations de prix de trade-in</CardTitle>
          <CardDescription>
            {recommendations.length} recommandations basées sur votre inventaire et les tendances du marché
          </CardDescription>
        </div>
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
      </CardHeader>
      <CardContent>
        {renderContent()}
      </CardContent>
    </Card>
  );
}