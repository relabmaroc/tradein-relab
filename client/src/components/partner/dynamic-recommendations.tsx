import React, { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { RefreshCw, AlertCircle, CheckCircle2, XCircle, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

    // Déclarer la variable inventory ici pour qu'elle soit accessible partout
    let inventory = [];

    try {
      // D'abord essayer de charger l'inventaire pour générer des recommandations basées sur des données réelles
      try {
        const baseUrl = window.location.origin;
        
        // 1. Récupérer l'inventaire actuel (utiliser la route publique qui fonctionne)
        const inventoryResponse = await fetch(`${baseUrl}/api/partner/public-inventory`, {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });
        if (inventoryResponse.ok) {
          try {
            const inventoryData = await inventoryResponse.json();
            if (inventoryData && Array.isArray(inventoryData.items)) {
              inventory = inventoryData.items;
              console.log(`Inventaire chargé: ${inventory.length} éléments`);
            }
          } catch (e) {
            console.warn("Erreur lors du parsing de l'inventaire:", e);
          }
        } else {
          console.warn(`Erreur API inventaire: ${inventoryResponse.status} - Impossible de charger l'inventaire`);
        }
        
        // 2. Essayer de charger les recommandations existantes
        const recommendationsUrl = `${baseUrl}/api/partner/recommendations`;
        console.log("Chargement des recommandations depuis:", recommendationsUrl);
        
        const response = await fetch(recommendationsUrl, {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });
        
        // Si les recommandations sont disponibles et au format JSON
        if (response.ok) {
          const contentType = response.headers.get('content-type');
          if (contentType && contentType.includes('application/json')) {
            const data = await response.json();
            
            // Extraire les recommandations de la réponse
            let extractedRecommendations: PriceRecommendation[] = [];
            
            if (Array.isArray(data)) {
              extractedRecommendations = data;
            } else if (data && Array.isArray(data.recommendations)) {
              extractedRecommendations = data.recommendations;
            } else if (data && Array.isArray(data.items)) {
              extractedRecommendations = data.items;
            } else {
              // Parcourir les propriétés de l'objet à la recherche d'un tableau
              for (const key in data) {
                if (Array.isArray(data[key])) {
                  extractedRecommendations = data[key];
                  break;
                }
              }
            }
            
            // Si des recommandations ont été trouvées
            if (extractedRecommendations.length > 0) {
              // Associer chaque recommandation à son élément d'inventaire correspondant
              if (inventory.length > 0) {
                extractedRecommendations = extractedRecommendations.map(rec => {
                  const matchingInventoryItem = inventory.find(item => 
                    item.deviceModel === rec.deviceModel &&
                    item.storage === rec.storage &&
                    item.condition === rec.condition
                  );
                  
                  if (matchingInventoryItem) {
                    return {
                      ...rec,
                      inventory: matchingInventoryItem
                    };
                  }
                  return rec;
                });
              }
              
              setRecommendations(extractedRecommendations);
              console.log(`${extractedRecommendations.length} recommandations réelles chargées`);
              
              // Si des recommandations ont été chargées, on peut arrêter là
              setIsLoading(false);
              return;
            }
          }
        }
      } catch (apiErr) {
        console.log("Erreur lors de la récupération des données API:", apiErr);
      }
      
      // Si aucune donnée réelle n'a pu être chargée, générer des recommandations basées sur l'inventaire importé
      if (inventory.length > 0) {
        // Générer des recommandations basées sur les données réelles d'inventaire
        const generatedRecommendations: PriceRecommendation[] = inventory.map((item: any, index: number) => {
          // Calculer un prix recommandé basé sur les données réelles SANS pénalité de base
          let adjustmentFactor = 1.0; // Commencer au prix actuel (100%)
          
          // Ajuster en fonction du taux de rotation (performance de vente)
          if (item.sellThroughRate < 0.3) {
            adjustmentFactor *= 0.92; // -8% pour très faible rotation
          } else if (item.sellThroughRate < 0.5) {
            adjustmentFactor *= 0.96; // -4% pour faible rotation
          } else if (item.sellThroughRate > 0.8) {
            adjustmentFactor *= 1.02; // +2% pour excellente rotation
          }
          
          // Ajuster en fonction des jours en stock (pénalité de vieillissement progressive)
          if (item.daysInStock > 90) {
            adjustmentFactor *= 0.94; // -6% pour stock très ancien
          } else if (item.daysInStock > 60) {
            adjustmentFactor *= 0.97; // -3% pour stock ancien
          }
          
          // Ajuster en fonction de la condition
          if (item.condition === 'C') adjustmentFactor *= 0.95; // -5% pour état moyen
          if (item.condition === 'D') adjustmentFactor *= 0.90; // -10% pour mauvais état
          
          // Ajuster en fonction de la santé de batterie
          if (item.batteryHealth < 0.7) adjustmentFactor *= 0.96; // -4% pour batterie faible
          else if (item.batteryHealth < 0.8) adjustmentFactor *= 0.98; // -2% pour batterie moyenne
          
          const recommendedPrice = Math.round(item.resalePrice * adjustmentFactor);
          
          // Générer une raison contextuelle
          let reason = `Prix recommandé basé sur `;
          const factors = [];
          
          if (item.sellThroughRate < 0.4) {
            factors.push(`un faible taux de rotation (${Math.round(item.sellThroughRate * 100)}%)`);
          } else if (item.sellThroughRate > 0.7) {
            factors.push(`un bon taux de rotation (${Math.round(item.sellThroughRate * 100)}%)`);
          }
          
          if (item.daysInStock > 60) {
            factors.push(`une présence prolongée en stock (${item.daysInStock} jours)`);
          }
          
          if (item.batteryHealth < 0.9) {
            factors.push(`la santé de batterie (${Math.round(item.batteryHealth * 100)}%)`);
          }
          
          if (item.defects && item.defects.trim() !== '') {
            factors.push(`des défauts identifiés`);
          }
          
          if (factors.length > 0) {
            reason += factors.join(', ') + '.';
          } else {
            reason = 'Prix optimisé selon les conditions actuelles du marché.';
          }
          
          return {
            id: index + 1,
            deviceModel: item.deviceModel,
            storage: item.storage,
            condition: item.condition,
            recommendedPrice,
            reason,
            approved: null,
            inventory: item
          };
        });
        
        setRecommendations(generatedRecommendations);
        console.log(`${generatedRecommendations.length} recommandations générées à partir de l'inventaire réel`);
      } else {
        // Seulement utiliser des données d'exemple si aucun inventaire n'est disponible
        const fallbackRecommendations: PriceRecommendation[] = [
          {
            id: 1,
            deviceModel: "iPhone 13",
            storage: "128GB",
            condition: "A",
            recommendedPrice: 435,
            reason: "Aucun inventaire trouvé. Utilisez 'Importer Inventaire' pour générer des recommandations personnalisées.",
            approved: null,
            inventory: {
              resalePrice: 599,
              quantityInStock: 10,
              sellThroughRate: 0.75,
              daysInStock: 30,
              batteryHealth: 0.9,
              resaleChannel: "Online",
              defects: ""
            }
          }
        ];
        
        setRecommendations(fallbackRecommendations);
        console.log("Aucun inventaire disponible, affichage d'un exemple pour démonstration");
      }
      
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

  // Fonction d'affichage du tableau avec options d'approbation pour admin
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
            {userRole === "admin" || userRole === "manager" || userRole === "mid_admin" ? (
              <TableHead>Actions</TableHead>
            ) : null}
            <TableHead>Statut</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {recommendations.map((rec) => (
            <TableRow key={rec.id} className={rec.approved === true ? "bg-green-50/40" : rec.approved === false ? "bg-red-50/40" : ""}>
              <TableCell className="font-medium">{rec.deviceModel}</TableCell>
              <TableCell>{rec.storage}</TableCell>
              <TableCell>{getConditionBadge(rec.condition)}</TableCell>
              <TableCell className="text-right">{rec.inventory?.resalePrice?.toLocaleString('fr-FR') || '-'} €</TableCell>
              <TableCell className="text-right">{rec.recommendedPrice.toLocaleString('fr-FR')} €</TableCell>
              <TableCell>
                {rec.inventory?.resalePrice && rec.recommendedPrice > rec.inventory.resalePrice && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center text-green-600">
                          <ArrowUp className="w-4 h-4 mr-1" />
                          <span>{(((rec.recommendedPrice - rec.inventory.resalePrice) / rec.inventory.resalePrice) * 100).toFixed(1)}%</span>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Augmentation recommandée de {Math.abs(rec.recommendedPrice - rec.inventory.resalePrice).toLocaleString('fr-FR')} €</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
                {rec.inventory?.resalePrice && rec.recommendedPrice < rec.inventory.resalePrice && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center text-red-600">
                          <ArrowDown className="w-4 h-4 mr-1" />
                          <span>{Math.abs(((rec.recommendedPrice - rec.inventory.resalePrice) / rec.inventory.resalePrice) * 100).toFixed(1)}%</span>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Réduction recommandée de {Math.abs(rec.recommendedPrice - rec.inventory.resalePrice).toLocaleString('fr-FR')} €</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
                {(!rec.inventory?.resalePrice || rec.recommendedPrice === rec.inventory.resalePrice) && (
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
                )}
              </TableCell>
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
              {(userRole === "admin" || userRole === "manager" || userRole === "mid_admin") && (
                <TableCell>
                  {rec.approved === null && (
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
                  {rec.approved !== null && (
                    <div className="text-sm text-muted-foreground italic">
                      Aucune action requise
                    </div>
                  )}
                </TableCell>
              )}
              <TableCell>
                {rec.approved === true ? (
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Approuvée par manager
                  </Badge>
                ) : rec.approved === false ? (
                  <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                    <XCircle className="w-3.5 h-3.5 mr-1" />
                    Rejetée par manager
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                    <AlertCircle className="w-3.5 h-3.5 mr-1" />
                    En attente de décision
                  </Badge>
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