import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UploadInventoryForm, InventoryList } from "@/components/partner";
import { DirectRecommendations } from "@/components/partner/direct-recommendations";
import { Separator } from "@/components/ui/separator";
import { UploadCloud, RefreshCw, ThumbsUp, ThumbsDown } from "lucide-react";

export default function PartnerInventoryPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("inventory");

  // Types pour les résultats de l'API
  interface InventoryItem {
    id: number;
    deviceModel: string;
    storage: string;
    condition: string;
    quantityInStock: number;
    resalePrice: number;
    sellThroughRate: string;
    daysInStock: number;
    resaleChannel: string;
    batteryHealth: string;
    defects?: string;
  }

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

  interface InventoryData {
    items: InventoryItem[];
  }

  interface RecommendationsData {
    recommendations: PriceRecommendation[];
  }

  // Requête pour obtenir l'inventaire courant - utiliser uniquement la route publique qui fonctionne
  const { 
    data: inventoryData,
    isLoading: inventoryLoading,
    error: inventoryError,
    refetch: refetchInventory
  } = useQuery<InventoryData>({
    queryKey: ["/api/partner/public-inventory"],
    queryFn: async () => {
      try {
        // Utiliser une approche directe pour garantir une réponse JSON
        const baseUrl = window.location.origin;
        const url = `${baseUrl}/api/partner/public-inventory`;
        console.log("Requesting inventory from:", url);
        
        // Nouvelle méthode avec vérification de contenu
        const response = await fetch(url, {
          method: 'GET',
          headers: { 
            'Accept': 'application/json',
            'Content-Type': 'application/json'
          },
          credentials: 'omit' // Ne pas envoyer de cookies pour cette requête publique
        });
        
        // Vérifier si la réponse est valide
        if (!response.ok) {
          throw new Error(`Erreur réseau: ${response.status} ${response.statusText}`);
        }
        
        // Vérifier que la réponse est bien du JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          console.error('Réponse non-JSON reçue:', text.substring(0, 100));
          throw new Error(`Réponse non-JSON reçue du serveur`);
        }
        
        const data = await response.json();
        console.log("Inventaire chargé avec succès:", data);
        return data;
      } catch (error) {
        console.error("Erreur lors du chargement de l'inventaire:", error);
        throw error;
      }
    },
    enabled: true,
    refetchOnMount: true,
    retry: 1
  });

  // Requête pour obtenir les recommandations de prix - implémentation plus directe
  const { 
    data: recommendationsData,
    isLoading: recommendationsLoading,
    error: recommendationsError,
    refetch: refetchRecommendations
  } = useQuery<RecommendationsData>({
    queryKey: ["/api/partner/test-price-recommendations"],
    queryFn: async () => {
      try {
        // Utiliser la route publique testée et confirmée fonctionnelle
        const baseUrl = window.location.origin;
        const url = `${baseUrl}/api/partner/test-price-recommendations`;
        console.log("Requesting recommendations from:", url);
        
        const response = await fetch(url, {
          method: 'GET',
          headers: { 
            'Accept': 'application/json',
            'Content-Type': 'application/json'
          },
          credentials: 'omit' // Désactiver l'authentification pour cette requête
        });
        
        if (!response.ok) {
          throw new Error(`Erreur réseau: ${response.status} ${response.statusText}`);
        }
        
        // Vérifier que la réponse est bien du JSON
        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          const text = await response.text();
          console.error('Réponse non-JSON reçue:', text.substring(0, 200));
          throw new Error('Le serveur n\'a pas retourné de données JSON valides');
        }
        
        const data = await response.json();
        console.log("Recommandations chargées avec succès:", data);
        return data;
      } catch (error) {
        console.error("Erreur lors du chargement des recommandations:", error);
        throw error;
      }
    },
    refetchOnMount: true, // Rafraîchir à chaque montage du composant
    refetchOnWindowFocus: false, // Ne pas rafraîchir au focus de la fenêtre
    staleTime: 0, // Les données sont immédiatement considérées comme périmées
    retry: 1
  });

  // Mutation pour générer de nouvelles recommandations de prix
  const generateRecommendationsMutation = useMutation({
    mutationFn: async () => {
      // Utiliser la route fonctionnelle vérifiée
      const baseUrl = window.location.origin;
      const url = `${baseUrl}/api/partner/generate-recommendations`;
      console.log("Génération des recommandations depuis:", url);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        credentials: 'omit', // Désactiver l'authentification pour cette requête
        body: JSON.stringify({ partnerId: 1 }) // Fournir le partnerId nécessaire
      });
      
      if (!response.ok) {
        // Vérifier le type de réponse en cas d'erreur
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const errorData = await response.json();
          throw new Error(errorData.message || `Erreur: ${response.status} ${response.statusText}`);
        } else {
          const text = await response.text();
          console.error('Réponse non-JSON reçue:', text.substring(0, 100));
          throw new Error(`Réponse non-JSON reçue: ${response.status} ${response.statusText}`);
        }
      }
      
      // Vérifier que la réponse est bien du JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Réponse non-JSON reçue:', text.substring(0, 100));
        throw new Error('Le serveur n\'a pas retourné de données JSON valides');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Recommandations générées",
        description: "Les recommandations de prix ont été générées avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/partner/price-recommendations"] });
      setActiveTab("recommendations");
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la génération des recommandations : ${error.message}`,
        variant: "destructive",
      });
    }
  });

  // Mutation pour valider une recommandation de prix
  const validateRecommendationMutation = useMutation({
    mutationFn: async (data: { deviceModel: string, storage: string, condition: string, approved: boolean }) => {
      // Utiliser la route publique directement avec l'URL complète pour éviter les problèmes
      const baseUrl = window.location.origin;
      const url = `${baseUrl}/api/partner/test-validate-recommendation`;
      console.log("Validating recommendation:", url, data);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        throw new Error(`Erreur réseau: ${response.status} ${response.statusText}`);
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: data.message,
        description: "La recommandation a été mise à jour avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/partner/price-recommendations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la validation de la recommandation : ${error.message}`,
        variant: "destructive",
      });
    }
  });

  // Gérer l'approbation ou le rejet d'une recommandation
  const handleRecommendationValidation = (deviceModel: string, storage: string, condition: string, approved: boolean) => {
    validateRecommendationMutation.mutate({ deviceModel, storage, condition, approved });
  };

  // Ajouter des types explicites pour éviter les erreurs TypeScript
  const handleApprove = (deviceModel: string, storage: string, condition: string) => {
    handleRecommendationValidation(deviceModel, storage, condition, true);
  };
  
  const handleReject = (deviceModel: string, storage: string, condition: string) => {
    handleRecommendationValidation(deviceModel, storage, condition, false);
  };
  
  // Vérifier si l'utilisateur a le rôle de partenaire
  if (user && user.role !== "partner" && user.role !== "admin") {
    return (
      <div className="container mx-auto py-8">
        <Alert className="mb-6">
          <AlertTitle>Accès refusé</AlertTitle>
          <AlertDescription>
            Vous n'avez pas les permissions nécessaires pour accéder à cette page. 
            Seuls les partenaires peuvent gérer l'inventaire et les recommandations de prix.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Gestion de l'inventaire partenaire</h1>
        <p className="text-muted-foreground">
          Uploadez votre inventaire et recevez des recommandations de prix optimisées pour les reprises.
        </p>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="inventory">
            Inventaire
          </TabsTrigger>
          <TabsTrigger value="recommendations">
            Recommandations de prix
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="inventory" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Formulaire d'upload d'inventaire */}
            <Card className="md:col-span-1">
              <CardHeader>
                <CardTitle>Upload d'inventaire</CardTitle>
                <CardDescription>
                  Uploadez vos données d'inventaire au format JSON pour recevoir des recommandations de prix.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <UploadInventoryForm 
                  onSuccess={() => {
                    refetchInventory();
                    // Générer automatiquement des recommandations après l'upload
                    generateRecommendationsMutation.mutate();
                    // Le setActiveTab est déjà géré dans onSuccess de la mutation
                  }}
                />
              </CardContent>
            </Card>
            
            {/* Liste d'inventaire */}
            <Card className="md:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Inventaire actuel</CardTitle>
                  <CardDescription>
                    Vos données d'inventaire actuellement enregistrées
                  </CardDescription>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => refetchInventory()}
                  disabled={inventoryLoading}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Actualiser
                </Button>
              </CardHeader>
              <CardContent>
                <InventoryList 
                  data={inventoryData} 
                  isLoading={inventoryLoading}
                  error={inventoryError}
                />
              </CardContent>
              <CardFooter>
                <Button 
                  onClick={() => generateRecommendationsMutation.mutate()} 
                  disabled={!inventoryData || !inventoryData.items || inventoryData.items.length === 0 || generateRecommendationsMutation.isPending || inventoryLoading}
                  className="w-full"
                >
                  {generateRecommendationsMutation.isPending ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <UploadCloud className="h-4 w-4 mr-2" />
                  )}
                  Générer des recommandations de prix
                </Button>
              </CardFooter>
            </Card>
          </div>
        </TabsContent>
        
        <TabsContent value="recommendations" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recommandations de prix</CardTitle>
                <CardDescription>
                  Recommandations basées sur votre inventaire et les données du marché
                </CardDescription>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => refetchRecommendations()}
                disabled={recommendationsLoading}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Actualiser
              </Button>
            </CardHeader>
            <CardContent>
              <DirectRecommendations
                onApprove={handleApprove}
                onReject={handleReject}
                isPending={validateRecommendationMutation.isPending}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}