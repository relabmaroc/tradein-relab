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
  inventory: any;
}

interface DynamicRecommendationsProps {
  onApprove: (deviceModel: string, storage: string, condition: string) => void;
  onReject: (deviceModel: string, storage: string, condition: string) => void;
  isPending: boolean;
  userRole?: "partner" | "admin" | "mid_admin" | "manager";
  hideTitle?: boolean;
}

export function DynamicRecommendations({ 
  onApprove, 
  onReject, 
  isPending,
  userRole = "partner", 
  hideTitle = false 
}: DynamicRecommendationsProps) {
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
      console.log("Chargement des recommandations depuis:", url);
      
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
      let extractedRecommendations: PriceRecommendation[] = [];
      
      if (Array.isArray(data)) {
        extractedRecommendations = data;
      } else if (data && Array.isArray(data.recommendations)) {
        extractedRecommendations = data.recommendations;
      } else if (data && Array.isArray(data.items)) {
        extractedRecommendations = data.items;
      } else {
        console.log("Format de réponse non standard:", data);
        // Parcourir les propriétés de l'objet à la recherche d'un tableau
        for (const key in data) {
          if (Array.isArray(data[key])) {
            extractedRecommendations = data[key];
            break;
          }
        }
      }
      
      if (extractedRecommendations.length === 0) {
        console.log("Aucune recommandation trouvée dans la réponse");
      } else {
        console.log(`${extractedRecommendations.length} recommandations extraites`);
      }
      
      setRecommendations(extractedRecommendations);
    } catch (err) {
      console.error("Erreur lors du chargement des recommandations:", err);
      setError(err instanceof Error ? err : new Error("Erreur inconnue"));
    } finally {
      setIsLoading(false);
    }
  };

  // Fonction pour générer des recommandations pour l'inventaire du partenaire
  const generateRecommendations = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const baseUrl = window.location.origin;
      
      // Utiliser la route de test qui est connue pour fonctionner
      const url = `${baseUrl}/api/partner/test-recommend-prices`;
      console.log("Génération des recommandations via:", url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      
      if (!response.ok) {
        console.error("Réponse d'erreur:", response.status, response.statusText);
        if (response.headers.get('content-type')?.includes('text/html')) {
          const text = await response.text();
          console.error("Réponse HTML:", text.substring(0, 500) + "...");
          throw new Error("L'API a retourné une page HTML au lieu de JSON");
        }
        throw new Error(`Erreur lors de la génération: ${response.statusText}`);
      }
      
      try {
        // Vérifier si la réponse est du JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          console.error("La réponse n'est pas du JSON:", contentType);
          console.error("Contenu:", text.substring(0, 500) + "...");
          throw new Error("Réponse non-JSON reçue");
        }
        
        const data = await response.json();
        console.log("Données reçues de l'API:", data);
        
        let newRecommendations: PriceRecommendation[] = [];
        
        if (Array.isArray(data)) {
          newRecommendations = data;
        } else if (data && Array.isArray(data.recommendations)) {
          newRecommendations = data.recommendations;
        } else {
          // Parcourir les propriétés de l'objet à la recherche d'un tableau
          for (const key in data) {
            if (Array.isArray(data[key])) {
              newRecommendations = data[key];
              break;
            }
          }
        }
        
        if (newRecommendations.length > 0) {
          setRecommendations(newRecommendations);
          toast({
            title: "Recommandations générées",
            description: `${newRecommendations.length} recommandations de prix ont été générées avec succès.`,
          });
        } else {
          throw new Error("Aucune recommandation n'a pu être extraite de la réponse");
        }
      } catch (jsonError) {
        console.error("Erreur lors du traitement de la réponse JSON:", jsonError);
        throw jsonError;
      }
    } catch (err) {
      console.error("Erreur lors de la génération des recommandations:", err);
      
      // Fallback aux données existantes
      await loadRecommendations();
      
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

  // Fonction simplifiée d'affichage du tableau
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