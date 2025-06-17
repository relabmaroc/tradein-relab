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
import { useToast } from '@/hooks/use-toast';
import { 
  Upload, 
  TrendingUp, 
  BarChart3, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Download,
  Calculator,
  Package,
  Clock,
  DollarSign
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface MarketData {
  id: number;
  deviceModel: string;
  storage: string;
  quantityInStock: number;
  resalePrice: number;
  sellThroughRate: string;
  daysInStock: number;
  stockPressureRatio: number | null;
  agingPenalty: number | null;
  recommendedBuybackPrice: number | null;
  createdAt: string;
}

interface PriceRecommendation {
  id: number;
  deviceModel: string;
  storage: string;
  recommendationType: string;
  recommendedPrice: number;
  factors: any;
  reasoning: string | null;
  status: string;
  confidence: number;
  createdAt: string;
}

interface MarketStats {
  totalDevices: number;
  averageStockPressure: number;
  averageAgingPenalty: number;
  averageRecommendedPrice: number;
  totalStockValue: number;
  overstockDevices: number;
}

export default function MarketKpiPage() {
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Récupérer les données de marché
  const { data: marketData = [], isLoading: isLoadingData } = useQuery<MarketData[]>({
    queryKey: ['/api/market-kpi/data'],
  });

  // Récupérer les recommandations
  const { data: recommendations = [], isLoading: isLoadingRecommendations } = useQuery<PriceRecommendation[]>({
    queryKey: ['/api/market-kpi/recommendations'],
  });

  // Récupérer les statistiques
  const { data: stats, isLoading: isLoadingStats } = useQuery<MarketStats>({
    queryKey: ['/api/market-kpi/stats'],
  });

  // Mutation pour l'upload des données Excel
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await apiRequest('POST', '/api/market-kpi/upload', formData);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload réussi",
        description: `${data.count} entrées de données de marché uploadées avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/market-kpi/data'] });
      queryClient.invalidateQueries({ queryKey: ['/api/market-kpi/stats'] });
      setUploadFile(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur d'upload",
        description: error.message || "Erreur lors de l'upload du fichier",
        variant: "destructive",
      });
    },
  });

  // Mutation pour générer les recommandations
  const generateRecommendationsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/market-kpi/recommendations');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Recommandations générées",
        description: `${data.count} recommandations de prix générées avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/market-kpi/recommendations'] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de génération",
        description: error.message || "Erreur lors de la génération des recommandations",
        variant: "destructive",
      });
    },
  });

  // Mutation pour approuver/rejeter une recommandation
  const updateRecommendationMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const response = await apiRequest('PATCH', `/api/market-kpi/recommendations/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Statut mis à jour",
        description: "Le statut de la recommandation a été mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/market-kpi/recommendations'] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur de mise à jour",
        description: error.message || "Erreur lors de la mise à jour du statut",
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = () => {
    if (uploadFile) {
      uploadMutation.mutate(uploadFile);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch('/api/market-kpi/template');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `template_donnees_marche_${Date.now()}.xlsx`;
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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount);
  };

  const formatPercentage = (value: string | number) => {
    if (typeof value === 'string') {
      return value.includes('%') ? value : `${value}%`;
    }
    return `${(value * 100).toFixed(1)}%`;
  };

  const getRecommendationStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge variant="default" className="bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1" />Approuvée</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Rejetée</Badge>;
      default:
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />En attente</Badge>;
    }
  };

  const getStockPressureIndicator = (ratio: number) => {
    if (ratio > 4) {
      return <Badge variant="destructive"><AlertTriangle className="w-3 h-3 mr-1" />Surstock</Badge>;
    } else if (ratio > 2) {
      return <Badge variant="outline" className="border-orange-300 text-orange-700">Stock élevé</Badge>;
    } else {
      return <Badge variant="outline" className="border-green-300 text-green-700">Stock normal</Badge>;
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Recommandations Prix KPI</h1>
          <p className="text-muted-foreground">
            Système de recommandation de prix basé sur les indicateurs de performance du marché
          </p>
        </div>
      </div>

      {/* Statistiques générales */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Appareils suivis</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalDevices}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pression stock moyenne</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.averageStockPressure.toFixed(1)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Prix recommandé moyen</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.averageRecommendedPrice)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Appareils en surstock</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{stats.overstockDevices}</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="upload" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upload">Upload & Configuration</TabsTrigger>
          <TabsTrigger value="data">Données de marché</TabsTrigger>
          <TabsTrigger value="recommendations">Recommandations</TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Upload des données de marché
              </CardTitle>
              <CardDescription>
                Uploadez un fichier Excel contenant les données de marché pour générer des recommandations de prix automatiques
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="file">Fichier Excel (.xlsx)</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                />
              </div>
              
              <div className="flex gap-2">
                <Button 
                  onClick={handleFileUpload}
                  disabled={!uploadFile || uploadMutation.isPending}
                >
                  {uploadMutation.isPending ? 'Upload en cours...' : 'Uploader les données'}
                </Button>
                <Button variant="outline" onClick={handleDownloadTemplate}>
                  <Download className="w-4 h-4 mr-2" />
                  Télécharger le template
                </Button>
              </div>

              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Le fichier Excel doit contenir les colonnes : device_model, storage, quantity_in_stock, resale_price, sell_through_rate, days_in_stock
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Génération des recommandations
              </CardTitle>
              <CardDescription>
                Générez automatiquement des recommandations de prix basées sur les données de marché uploadées
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={() => generateRecommendationsMutation.mutate()}
                disabled={generateRecommendationsMutation.isPending || marketData.length === 0}
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                {generateRecommendationsMutation.isPending ? 'Génération en cours...' : 'Générer les recommandations'}
              </Button>
              {marketData.length === 0 && (
                <p className="text-sm text-muted-foreground mt-2">
                  Vous devez d'abord uploader des données de marché
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="data" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Données de marché</CardTitle>
              <CardDescription>
                Vue d'ensemble des données de marché uploadées et de leurs indicateurs KPI
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingData ? (
                <div className="text-center py-8">Chargement des données...</div>
              ) : marketData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune donnée de marché disponible. Uploadez un fichier Excel pour commencer.
                </div>
              ) : (
                <div className="space-y-4">
                  {marketData.map((item) => (
                    <div key={item.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold">{item.deviceModel} - {item.storage}</h3>
                          <p className="text-sm text-muted-foreground">
                            {item.quantityInStock} en stock • {formatPercentage(item.sellThroughRate)} de rotation • {item.daysInStock} jours
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.stockPressureRatio && getStockPressureIndicator(item.stockPressureRatio)}
                          <Badge variant="outline">{formatCurrency(item.resalePrice)}</Badge>
                        </div>
                      </div>
                      
                      {item.recommendedBuybackPrice && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t">
                          <div>
                            <p className="text-xs text-muted-foreground">Pression stock</p>
                            <p className="font-medium">{item.stockPressureRatio?.toFixed(1) || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Pénalité vieillissement</p>
                            <p className="font-medium">{formatPercentage(item.agingPenalty || 0)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Prix recommandé</p>
                            <p className="font-medium text-green-600">{formatCurrency(item.recommendedBuybackPrice)}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recommendations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recommandations de prix</CardTitle>
              <CardDescription>
                Recommandations automatiques basées sur les indicateurs de performance du marché
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingRecommendations ? (
                <div className="text-center py-8">Chargement des recommandations...</div>
              ) : recommendations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune recommandation disponible. Générez des recommandations depuis l'onglet Upload.
                </div>
              ) : (
                <div className="space-y-4">
                  {recommendations.map((recommendation) => (
                    <div key={recommendation.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold">{recommendation.deviceModel} - {recommendation.storage}</h3>
                          <p className="text-sm text-muted-foreground">
                            {recommendation.recommendationType} • Confiance: {(recommendation.confidence * 100).toFixed(0)}%
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {getRecommendationStatusBadge(recommendation.status)}
                          <Badge variant="outline" className="font-mono">
                            {formatCurrency(recommendation.recommendedPrice)}
                          </Badge>
                        </div>
                      </div>
                      
                      {recommendation.reasoning && (
                        <div className="pt-2 border-t">
                          <p className="text-xs text-muted-foreground mb-1">Analyse:</p>
                          <p className="text-sm whitespace-pre-line">{recommendation.reasoning}</p>
                        </div>
                      )}
                      
                      {recommendation.status === 'pending' && (
                        <div className="flex gap-2 pt-2">
                          <Button 
                            size="sm" 
                            variant="default"
                            onClick={() => updateRecommendationMutation.mutate({ id: recommendation.id, status: 'approved' })}
                            disabled={updateRecommendationMutation.isPending}
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Approuver
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => updateRecommendationMutation.mutate({ id: recommendation.id, status: 'rejected' })}
                            disabled={updateRecommendationMutation.isPending}
                          >
                            <XCircle className="w-4 h-4 mr-1" />
                            Rejeter
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}