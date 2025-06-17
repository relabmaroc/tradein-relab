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

  // Queries avec gestion des valeurs par défaut
  const { data: inventory = [], isLoading: inventoryLoading, refetch: refetchInventory } = useQuery<PartnerInventory[]>({
    queryKey: ["/api/inventory"],
  });

  const { data: recommendations = [], isLoading: recommendationsLoading, refetch: refetchRecommendations } = useQuery<PriceRecommendation[]>({
    queryKey: ["/api/recommendations"],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<InventoryStats>({
    queryKey: ["/api/inventory/stats"],
  });

  // Valeurs par défaut sécurisées pour les stats
  const safeStats = stats ? {
    totalItems: stats.totalItems || 0,
    totalQuantity: stats.totalQuantity || 0,
    totalValue: stats.totalValue || 0,
    byCondition: stats.byCondition || {},
    byPartner: stats.byPartner || {},
    recommendations: {
      pending: stats.recommendations?.pending || 0,
      approved: stats.recommendations?.approved || 0,
      rejected: stats.recommendations?.rejected || 0,
    }
  } : null;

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
        description: error.message || "Une erreur est survenue lors de l'upload",
        variant: "destructive",
      });
    },
  });

  const generateCoefficientMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/recommendations/generate-coefficient');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Recommandations générées",
        description: `${data.count} recommandations coefficient créées`,
      });
      refetchRecommendations();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de génération",
        description: error.message || "Erreur lors de la génération des recommandations",
        variant: "destructive",
      });
    },
  });

  const generateDynamicMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/recommendations/generate-dynamic');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Recommandations générées",
        description: `${data.count} recommandations dynamiques créées`,
      });
      refetchRecommendations();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de génération",
        description: error.message || "Erreur lors de la génération des recommandations",
        variant: "destructive",
      });
    },
  });

  const approveRecommendationMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest('POST', `/api/recommendations/${id}/approve`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Recommandation approuvée",
        description: "Le prix a été mis à jour",
      });
      refetchRecommendations();
      refetchInventory();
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

  const rejectRecommendationMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest('POST', `/api/recommendations/${id}/reject`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Recommandation rejetée",
        description: "La recommandation a été supprimée",
      });
      refetchRecommendations();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de rejet",
        description: error.message || "Erreur lors du rejet",
        variant: "destructive",
      });
    },
  });

  const handleUpload = () => {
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

  const downloadTemplate = () => {
    const link = document.createElement('a');
    link.href = '/inventory_template.xlsx';
    link.download = 'template_inventaire.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: string) => {
    const statusMap = {
      'pending': { label: 'En attente', variant: 'secondary' as const },
      'approved': { label: 'Approuvée', variant: 'default' as const },
      'rejected': { label: 'Rejetée', variant: 'destructive' as const }
    };
    const statusInfo = statusMap[status as keyof typeof statusMap] || { label: status, variant: 'secondary' as const };
    return <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>;
  };

  const getConditionBadge = (condition: string) => {
    const conditionMap = {
      'excellent': { label: 'Excellent', variant: 'default' as const },
      'good': { label: 'Bon', variant: 'secondary' as const },
      'fair': { label: 'Moyen', variant: 'outline' as const },
      'poor': { label: 'Mauvais', variant: 'destructive' as const }
    };
    const conditionInfo = conditionMap[condition as keyof typeof conditionMap] || { label: condition, variant: 'secondary' as const };
    return <Badge variant={conditionInfo.variant}>{conditionInfo.label}</Badge>;
  };

  if (inventoryLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <RefreshCw className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Gestion d'Inventaire</h1>
          <p className="text-muted-foreground">
            Gérez l'inventaire des partenaires et les recommandations de prix
          </p>
        </div>
        <Button onClick={() => window.location.reload()} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualiser
        </Button>
      </div>

      {/* Statistiques */}
      {safeStats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Articles</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{safeStats.totalItems}</div>
              <p className="text-xs text-muted-foreground">
                {safeStats.totalQuantity} unités au total
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Valeur Totale</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{safeStats.totalValue.toFixed(2)}€</div>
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
              <div className="text-2xl font-bold">{safeStats.recommendations.pending}</div>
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
              <div className="text-2xl font-bold">{safeStats.recommendations.approved}</div>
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

        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Inventaire des Partenaires</CardTitle>
              <CardDescription>
                Vue d'ensemble de l'inventaire de tous les partenaires
              </CardDescription>
            </CardHeader>
            <CardContent>
              {inventory.length === 0 ? (
                <div className="text-center py-8">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Aucun inventaire disponible</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partenaire</TableHead>
                        <TableHead>Appareil</TableHead>
                        <TableHead>Stockage</TableHead>
                        <TableHead>Couleur</TableHead>
                        <TableHead>État</TableHead>
                        <TableHead>Quantité</TableHead>
                        <TableHead>Prix Actuel</TableHead>
                        <TableHead>Emplacement</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventory.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.partnerName}</TableCell>
                          <TableCell>{item.brand} {item.model}</TableCell>
                          <TableCell>{item.storage || '-'}</TableCell>
                          <TableCell>{item.color || '-'}</TableCell>
                          <TableCell>{getConditionBadge(item.condition)}</TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{item.currentPrice ? `${item.currentPrice.toFixed(2)}€` : '-'}</TableCell>
                          <TableCell>{item.location || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recommendations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recommandations de Prix</CardTitle>
              <CardDescription>
                Gérez les recommandations de prix automatiques
              </CardDescription>
              <div className="flex gap-2">
                <Button 
                  onClick={() => generateCoefficientMutation.mutate()}
                  disabled={generateCoefficientMutation.isPending}
                  size="sm"
                >
                  {generateCoefficientMutation.isPending && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                  Générer Coefficient
                </Button>
                <Button 
                  onClick={() => generateDynamicMutation.mutate()}
                  disabled={generateDynamicMutation.isPending}
                  size="sm"
                  variant="outline"
                >
                  {generateDynamicMutation.isPending && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                  Générer Dynamique
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {recommendationsLoading ? (
                <div className="flex justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin" />
                </div>
              ) : recommendations.length === 0 ? (
                <div className="text-center py-8">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Aucune recommandation disponible</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID Inventaire</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Prix Actuel</TableHead>
                        <TableHead>Prix Recommandé</TableHead>
                        <TableHead>Confiance</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recommendations.map((rec) => (
                        <TableRow key={rec.id}>
                          <TableCell>{rec.inventoryId}</TableCell>
                          <TableCell>
                            <Badge variant={rec.recommendationType === 'coefficient' ? 'default' : 'secondary'}>
                              {rec.recommendationType === 'coefficient' ? 'Coefficient' : 'Dynamique'}
                            </Badge>
                          </TableCell>
                          <TableCell>{rec.currentPrice ? `${rec.currentPrice.toFixed(2)}€` : '-'}</TableCell>
                          <TableCell className="font-medium">{rec.recommendedPrice.toFixed(2)}€</TableCell>
                          <TableCell>{rec.confidence ? `${(rec.confidence * 100).toFixed(1)}%` : '-'}</TableCell>
                          <TableCell>{getStatusBadge(rec.status)}</TableCell>
                          <TableCell>
                            {rec.status === 'pending' && (
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  onClick={() => approveRecommendationMutation.mutate(rec.id)}
                                  disabled={approveRecommendationMutation.isPending}
                                >
                                  <CheckCircle className="h-3 w-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => rejectRecommendationMutation.mutate(rec.id)}
                                  disabled={rejectRecommendationMutation.isPending}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="upload" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload d'Inventaire</CardTitle>
              <CardDescription>
                Importez un fichier Excel avec les données d'inventaire
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Button onClick={downloadTemplate} variant="outline">
                  <Download className="h-4 w-4 mr-2" />
                  Télécharger Template
                </Button>
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload">Fichier Excel</Label>
                <Input
                  id="upload"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
              </div>

              <Button 
                onClick={handleUpload}
                disabled={!uploadFile || uploadMutation.isPending}
                className="w-full"
              >
                {uploadMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Upload en cours...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Inventaire
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}