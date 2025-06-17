import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { 
  Upload, 
  Package, 
  TrendingUp, 
  BarChart3, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Download,
  Calculator,
  Settings,
  RefreshCw,
  FileSpreadsheet,
  Plus,
  Edit,
  Trash2
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface InventoryItem {
  id: number;
  deviceModel: string;
  deviceType: string;
  storage: string;
  condition: string;
  partnerId: string;
  partnerName: string;
  quantity: number;
  unitPrice: number;
  sellThroughRate: number;
  daysInStock: number;
  createdAt: string;
}

interface InventoryStats {
  totalItems: number;
  totalValue: number;
  lowStockItems: number;
  fastMovingItems: number;
  averageDaysInStock: number;
}

interface PriceRecommendation {
  id: number;
  deviceModel: string;
  storage: string;
  currentPrice: number;
  recommendedPrice: number;
  recommendationType: string;
  status: string;
  createdAt: string;
}

export default function InventoryPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Récupération des données d'inventaire
  const { data: inventoryItems = [], isLoading: isLoadingInventory } = useQuery({
    queryKey: ["/api/inventory"],
    refetchInterval: 30000, // Actualiser toutes les 30 secondes
  });

  // Récupération des statistiques d'inventaire
  const { data: stats = {} as InventoryStats, isLoading: isLoadingStats } = useQuery({
    queryKey: ["/api/inventory/stats"],
    refetchInterval: 30000,
  });

  // Récupération des recommandations de prix
  const { data: recommendations = [], isLoading: isLoadingRecommendations } = useQuery({
    queryKey: ["/api/recommendations"],
    refetchInterval: 60000, // Actualiser toutes les minutes
  });

  // Upload du fichier d'inventaire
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
        description: `${data.processedItems} articles d'inventaire traités avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/inventory/stats"] });
      setSelectedFile(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur d'upload",
        description: error.message || "Erreur lors du traitement du fichier",
        variant: "destructive",
      });
    },
  });

  // Générer les recommandations de prix
  const generateRecommendationsMutation = useMutation({
    mutationFn: async (type: 'coefficient' | 'dynamic') => {
      const response = await apiRequest('POST', '/api/recommendations/generate', { 
        type,
        applyToAll: true 
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Recommandations générées",
        description: `${data.generatedCount} recommandations créées`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de génération",
        description: error.message || "Erreur lors de la génération des recommandations",
        variant: "destructive",
      });
    },
  });

  // Télécharger le template Excel
  const downloadTemplate = async () => {
    try {
      const response = await apiRequest('GET', '/api/inventory/template');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `template_inventaire_${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Erreur de téléchargement",
        description: "Impossible de télécharger le template",
        variant: "destructive",
      });
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
        toast({
          title: "Format de fichier incorrect",
          description: "Veuillez sélectionner un fichier Excel (.xlsx)",
          variant: "destructive",
        });
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    
    setIsUploading(true);
    try {
      await uploadMutation.mutateAsync(selectedFile);
    } finally {
      setIsUploading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      'pending': { label: 'En attente', variant: 'secondary' as const },
      'approved': { label: 'Approuvé', variant: 'default' as const },
      'rejected': { label: 'Rejeté', variant: 'destructive' as const },
    };
    
    const config = statusConfig[status as keyof typeof statusConfig] || { label: status, variant: 'secondary' as const };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const filteredInventory = inventoryItems.filter((item: InventoryItem) => {
    if (typeFilter !== "all" && item.deviceType !== typeFilter) return false;
    return true;
  });

  const filteredRecommendations = recommendations.filter((rec: PriceRecommendation) => {
    if (statusFilter !== "all" && rec.status !== statusFilter) return false;
    return true;
  });

  if (isLoadingInventory || isLoadingStats) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center min-h-96">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Gestion d'Inventaire</h1>
        <p className="text-gray-600">Gérez l'inventaire et les recommandations de prix</p>
      </div>

      {/* Statistiques */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total articles</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalItems}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Valeur totale</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalValue?.toLocaleString()}€</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Stock faible</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{stats.lowStockItems}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rotation rapide</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.fastMovingItems}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Jours moy. en stock</CardTitle>
              <Calculator className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.averageDaysInStock?.toFixed(0)}j</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="upload" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upload">Upload & Configuration</TabsTrigger>
          <TabsTrigger value="inventory">Inventaire</TabsTrigger>
          <TabsTrigger value="recommendations">Recommandations</TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Upload d'Inventaire
              </CardTitle>
              <CardDescription>
                Uploadez un fichier Excel contenant les données d'inventaire partenaire
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Button
                  variant="outline"
                  onClick={downloadTemplate}
                  className="flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  Télécharger le template
                </Button>
              </div>
              
              <Separator />
              
              <div className="space-y-4">
                <Label htmlFor="file-upload">Fichier d'inventaire</Label>
                <Input
                  id="file-upload"
                  type="file"
                  accept=".xlsx"
                  onChange={handleFileChange}
                />
                
                {selectedFile && (
                  <Alert>
                    <FileSpreadsheet className="h-4 w-4" />
                    <AlertDescription>
                      Fichier sélectionné: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                    </AlertDescription>
                  </Alert>
                )}
                
                <Button
                  onClick={handleUpload}
                  disabled={!selectedFile || isUploading}
                  className="w-full"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Upload en cours...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Uploader l'inventaire
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Génération de Recommandations
              </CardTitle>
              <CardDescription>
                Générez des recommandations de prix basées sur les données d'inventaire
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button
                  onClick={() => generateRecommendationsMutation.mutate('coefficient')}
                  disabled={generateRecommendationsMutation.isPending}
                  variant="outline"
                  className="w-full"
                >
                  <Settings className="mr-2 h-4 w-4" />
                  Recommandations par Coefficient
                </Button>
                
                <Button
                  onClick={() => generateRecommendationsMutation.mutate('dynamic')}
                  disabled={generateRecommendationsMutation.isPending}
                  className="w-full"
                >
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Recommandations Dynamiques
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Articles d'Inventaire</CardTitle>
              <CardDescription>
                {filteredInventory.length} articles trouvés
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Filtrer par type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les types</SelectItem>
                    <SelectItem value="smartphone">Smartphone</SelectItem>
                    <SelectItem value="tablet">Tablette</SelectItem>
                    <SelectItem value="laptop">Ordinateur portable</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Modèle</TableHead>
                    <TableHead>Stockage</TableHead>
                    <TableHead>Condition</TableHead>
                    <TableHead>Partenaire</TableHead>
                    <TableHead>Quantité</TableHead>
                    <TableHead>Prix unitaire</TableHead>
                    <TableHead>Taux de rotation</TableHead>
                    <TableHead>Jours en stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInventory.map((item: InventoryItem) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.deviceModel}</TableCell>
                      <TableCell>{item.storage}</TableCell>
                      <TableCell>{item.condition}</TableCell>
                      <TableCell>{item.partnerName}</TableCell>
                      <TableCell>{item.quantity}</TableCell>
                      <TableCell>{item.unitPrice}€</TableCell>
                      <TableCell>{item.sellThroughRate}%</TableCell>
                      <TableCell>{item.daysInStock}j</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recommendations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recommandations de Prix</CardTitle>
              <CardDescription>
                {filteredRecommendations.length} recommandations trouvées
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Filtrer par statut" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les statuts</SelectItem>
                    <SelectItem value="pending">En attente</SelectItem>
                    <SelectItem value="approved">Approuvé</SelectItem>
                    <SelectItem value="rejected">Rejeté</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Modèle</TableHead>
                    <TableHead>Stockage</TableHead>
                    <TableHead>Prix actuel</TableHead>
                    <TableHead>Prix recommandé</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecommendations.map((rec: PriceRecommendation) => (
                    <TableRow key={rec.id}>
                      <TableCell className="font-medium">{rec.deviceModel}</TableCell>
                      <TableCell>{rec.storage}</TableCell>
                      <TableCell>{rec.currentPrice}€</TableCell>
                      <TableCell className="font-bold text-green-600">{rec.recommendedPrice}€</TableCell>
                      <TableCell>{rec.recommendationType}</TableCell>
                      <TableCell>{getStatusBadge(rec.status)}</TableCell>
                      <TableCell>{new Date(rec.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}