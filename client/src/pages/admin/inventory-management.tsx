import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Upload, Download, RefreshCw, Package, TrendingUp, AlertCircle, CheckCircle, X } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { MainLayout } from "@/components/main-layout";

interface PartnerInventory {
  id: number;
  partnerId: string;
  partnerName: string;
  deviceType: string;
  brand: string;
  model: string;
  storage?: string;
  color?: string;
  condition: string;
  quantity: number;
  currentPrice?: number;
  costPrice?: number;
  targetMargin?: number;
  rotationDays?: number;
  location?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface PriceRecommendation {
  id: number;
  inventoryId: number;
  recommendationType: string;
  currentPrice?: number;
  recommendedPrice: number;
  confidence?: number;
  factors: any;
  reasoning?: string;
  status: string;
  appliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface InventoryStats {
  totalItems: number;
  totalQuantity: number;
  totalValue: number;
  byCondition: Record<string, { count: number; quantity: number; value: number }>;
  byPartner: Record<string, { count: number; quantity: number; value: number }>;
  recommendations: {
    pending: number;
    approved: number;
    rejected: number;
  };
}

export default function InventoryManagement() {
  const { toast } = useToast();
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Queries
  const { data: inventory = [], isLoading: inventoryLoading, refetch: refetchInventory } = useQuery<PartnerInventory[]>({
    queryKey: ["/api/inventory"],
  });

  const { data: recommendations = [], isLoading: recommendationsLoading, refetch: refetchRecommendations } = useQuery<PriceRecommendation[]>({
    queryKey: ["/api/recommendations"],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<InventoryStats>({
    queryKey: ["/api/inventory/stats"],
  });

  // Mutations
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await apiRequest('POST', '/api/inventory/upload', formData);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload réussi",
        description: data.message,
      });
      setUploadFile(null);
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/stats"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur d'upload",
        description: error.message || "Erreur lors de l'upload du fichier",
        variant: "destructive",
      });
    },
  });

  const generateCoefficientMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/recommendations/generate/coefficient');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Recommandations générées",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/stats"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de génération",
        description: error.message || "Erreur lors de la génération",
        variant: "destructive",
      });
    },
  });

  const generateDynamicMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/recommendations/generate/dynamic');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Recommandations générées",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/stats"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de génération",
        description: error.message || "Erreur lors de la génération",
        variant: "destructive",
      });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest('POST', `/api/recommendations/${id}/approve`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Recommandation approuvée",
        description: "Le prix a été mis à jour",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/stats"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur d'approbation",
        description: error.message || "Erreur lors de l'approbation",
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason?: string }) => {
      const response = await apiRequest('POST', `/api/recommendations/${id}/reject`, { reason });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Recommandation rejetée",
        description: "La recommandation a été rejetée",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/stats"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de rejet",
        description: error.message || "Erreur lors du rejet",
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = () => {
    if (!uploadFile) {
      toast({
        title: "Aucun fichier sélectionné",
        description: "Veuillez sélectionner un fichier Excel",
        variant: "destructive",
      });
      return;
    }
    uploadMutation.mutate(uploadFile);
  };

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case 'A': return 'bg-green-100 text-green-800';
      case 'B': return 'bg-blue-100 text-blue-800';
      case 'C': return 'bg-yellow-100 text-yellow-800';
      case 'D': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'approved': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <MainLayout>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">Gestion d'Inventaire</h1>
            <p className="text-muted-foreground">
              Gérez l'inventaire des partenaires et les recommandations de prix
            </p>
          </div>
          <Button 
            onClick={() => {
              refetchInventory();
              refetchRecommendations();
            }}
            variant="outline"
            size="sm"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Actualiser
          </Button>
        </div>

        {/* Statistiques */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Articles</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalItems}</div>
                <p className="text-xs text-muted-foreground">
                  {stats.totalQuantity} unités au total
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Valeur Totale</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalValue.toFixed(2)}€</div>
                <p className="text-xs text-muted-foreground">
                  Inventaire valorisé
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Recommandations</CardTitle>
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.recommendations.pending}</div>
                <p className="text-xs text-muted-foreground">
                  En attente d'approbation
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Approuvées</CardTitle>
                <CheckCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.recommendations.approved}</div>
                <p className="text-xs text-muted-foreground">
                  Recommandations appliquées
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        <Tabs defaultValue="inventory" className="space-y-6">
          <TabsList>
            <TabsTrigger value="inventory">Inventaire</TabsTrigger>
            <TabsTrigger value="recommendations">Recommandations</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>

          {/* Onglet Inventaire */}
          <TabsContent value="inventory" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Inventaire des Partenaires</CardTitle>
                <CardDescription>
                  Vue d'ensemble de tous les articles en stock
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partenaire</TableHead>
                        <TableHead>Appareil</TableHead>
                        <TableHead>Modèle</TableHead>
                        <TableHead>Stockage</TableHead>
                        <TableHead>Condition</TableHead>
                        <TableHead>Quantité</TableHead>
                        <TableHead>Prix Actuel</TableHead>
                        <TableHead>Prix Coût</TableHead>
                        <TableHead>Lieu</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventory.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.partnerName}</TableCell>
                          <TableCell>{item.brand} {item.deviceType}</TableCell>
                          <TableCell>{item.model}</TableCell>
                          <TableCell>{item.storage || 'N/A'}</TableCell>
                          <TableCell>
                            <Badge className={getConditionColor(item.condition)}>
                              {item.condition}
                            </Badge>
                          </TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{item.currentPrice ? `${item.currentPrice}€` : 'N/A'}</TableCell>
                          <TableCell>{item.costPrice ? `${item.costPrice}€` : 'N/A'}</TableCell>
                          <TableCell>{item.location || 'N/A'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Onglet Recommandations */}
          <TabsContent value="recommendations" className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">Recommandations de Prix</h2>
              <div className="space-x-2">
                <Button 
                  onClick={() => generateCoefficientMutation.mutate()}
                  disabled={generateCoefficientMutation.isPending}
                  variant="outline"
                >
                  Générer (Coefficient)
                </Button>
                <Button 
                  onClick={() => generateDynamicMutation.mutate()}
                  disabled={generateDynamicMutation.isPending}
                >
                  Générer (Dynamique)
                </Button>
              </div>
            </div>

            <Card>
              <CardContent className="pt-6">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Prix Actuel</TableHead>
                        <TableHead>Prix Recommandé</TableHead>
                        <TableHead>Confiance</TableHead>
                        <TableHead>Raison</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recommendations.map((rec) => (
                        <TableRow key={rec.id}>
                          <TableCell>
                            <Badge variant="outline">{rec.recommendationType}</Badge>
                          </TableCell>
                          <TableCell>{rec.currentPrice ? `${rec.currentPrice}€` : 'N/A'}</TableCell>
                          <TableCell className="font-medium">{rec.recommendedPrice}€</TableCell>
                          <TableCell>{rec.confidence ? `${Math.round(rec.confidence * 100)}%` : 'N/A'}</TableCell>
                          <TableCell className="max-w-xs truncate">{rec.reasoning}</TableCell>
                          <TableCell>
                            <Badge className={getStatusColor(rec.status)}>
                              {rec.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {rec.status === 'pending' && (
                              <div className="flex space-x-2">
                                <Button
                                  size="sm"
                                  onClick={() => approveMutation.mutate(rec.id)}
                                  disabled={approveMutation.isPending}
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => rejectMutation.mutate({ id: rec.id })}
                                  disabled={rejectMutation.isPending}
                                >
                                  <X className="h-4 w-4" />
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
          </TabsContent>

          {/* Onglet Upload */}
          <TabsContent value="upload" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Upload Inventaire</CardTitle>
                <CardDescription>
                  Uploadez un fichier Excel contenant les données d'inventaire
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="file">Fichier Excel</Label>
                  <Input
                    id="file"
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  />
                </div>
                
                <Button 
                  onClick={handleFileUpload}
                  disabled={!uploadFile || uploadMutation.isPending}
                  className="w-full"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {uploadMutation.isPending ? 'Upload en cours...' : 'Upload Inventaire'}
                </Button>

                <div className="text-sm text-muted-foreground">
                  <p><strong>Format attendu:</strong></p>
                  <ul className="list-disc list-inside space-y-1 mt-2">
                    <li>Partner ID, Partner Name, Device Type, Brand, Model</li>
                    <li>Storage, Color, Condition, Quantity</li>
                    <li>Current Price, Cost Price, Target Margin</li>
                    <li>Rotation Days, Location, Notes</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}