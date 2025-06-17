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
  TrendingUp, 
  BarChart3, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Download,
  Calculator,
  Package,
  Clock,
  DollarSign,
  Settings,
  Plus,
  Edit,
  Trash2,
  FileText,
  RefreshCw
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
  marketDataId: number;
  deviceModel?: string;
  storage?: string;
  currentPrice: number;
  recommendedPrice: number;
  sellThroughRate?: number;
  daysInStock?: number;
  reasoning: string;
  status: 'pending' | 'approved' | 'rejected';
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

interface DiscountRule {
  id: number;
  type: 'sell_through_rate' | 'days_in_stock';
  thresholdMin: number;
  thresholdMax?: number;
  discountPercentage: number;
  description: string;
  isActive: boolean;
}

// Composant de configuration des décotes dynamiques
function ConfigurationSection() {
  const [sellThroughRates, setSellThroughRates] = useState([
    { id: 1, threshold: 60, discount: 5, description: "Taux de rotation faible" },
    { id: 2, threshold: 40, discount: 10, description: "Taux de rotation très faible" },
  ]);
  
  const [daysInStock, setDaysInStock] = useState([
    { id: 1, threshold: 60, discount: 3, description: "Stock récent" },
    { id: 2, threshold: 90, discount: 7, description: "Stock âgé" },
    { id: 3, threshold: 120, discount: 12, description: "Stock très âgé" },
  ]);

  const [newSellThroughRate, setNewSellThroughRate] = useState({ threshold: '', discount: '', description: '' });
  const [newDaysInStock, setNewDaysInStock] = useState({ threshold: '', discount: '', description: '' });

  const addSellThroughRateRule = () => {
    if (newSellThroughRate.threshold && newSellThroughRate.discount) {
      setSellThroughRates([...sellThroughRates, {
        id: Date.now(),
        threshold: parseInt(newSellThroughRate.threshold),
        discount: parseInt(newSellThroughRate.discount),
        description: newSellThroughRate.description || `Taux de rotation ${newSellThroughRate.threshold}%`
      }]);
      setNewSellThroughRate({ threshold: '', discount: '', description: '' });
    }
  };

  const removeSellThroughRateRule = (id: number) => {
    setSellThroughRates(sellThroughRates.filter(rule => rule.id !== id));
  };

  const addDaysInStockRule = () => {
    if (newDaysInStock.threshold && newDaysInStock.discount) {
      setDaysInStock([...daysInStock, {
        id: Date.now(),
        threshold: parseInt(newDaysInStock.threshold),
        discount: parseInt(newDaysInStock.discount),
        description: newDaysInStock.description || `Stock ${newDaysInStock.threshold} jours`
      }]);
      setNewDaysInStock({ threshold: '', discount: '', description: '' });
    }
  };

  const removeDaysInStockRule = (id: number) => {
    setDaysInStock(daysInStock.filter(rule => rule.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Configuration du taux de rotation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Configuration des décotes - Taux de rotation
          </CardTitle>
          <CardDescription>
            Configurez les pourcentages de décote appliqués selon le taux de rotation des appareils
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seuil (%)</TableHead>
                <TableHead>Décote (%)</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sellThroughRates.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell>En dessous de {rule.threshold}%</TableCell>
                  <TableCell className="font-mono text-red-600">-{rule.discount}%</TableCell>
                  <TableCell>{rule.description}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => removeSellThroughRateRule(rule.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell>
                  <Input
                    type="number"
                    placeholder="Seuil %"
                    value={newSellThroughRate.threshold}
                    onChange={(e) => setNewSellThroughRate({...newSellThroughRate, threshold: e.target.value})}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    placeholder="Décote %"
                    value={newSellThroughRate.discount}
                    onChange={(e) => setNewSellThroughRate({...newSellThroughRate, discount: e.target.value})}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    placeholder="Description"
                    value={newSellThroughRate.description}
                    onChange={(e) => setNewSellThroughRate({...newSellThroughRate, description: e.target.value})}
                  />
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    onClick={addSellThroughRateRule}
                    disabled={!newSellThroughRate.threshold || !newSellThroughRate.discount}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Configuration de l'âge du stock */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Configuration des décotes - Âge du stock
          </CardTitle>
          <CardDescription>
            Configurez les pourcentages de décote appliqués selon l'âge du stock en jours
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seuil (jours)</TableHead>
                <TableHead>Décote (%)</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {daysInStock.map((rule) => (
                <TableRow key={rule.id}>
                  <TableCell>Au dessous de {rule.threshold} jours</TableCell>
                  <TableCell className="font-mono text-red-600">-{rule.discount}%</TableCell>
                  <TableCell>{rule.description}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => removeDaysInStockRule(rule.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell>
                  <Input
                    type="number"
                    placeholder="Seuil jours"
                    value={newDaysInStock.threshold}
                    onChange={(e) => setNewDaysInStock({...newDaysInStock, threshold: e.target.value})}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    placeholder="Décote %"
                    value={newDaysInStock.discount}
                    onChange={(e) => setNewDaysInStock({...newDaysInStock, discount: e.target.value})}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    placeholder="Description"
                    value={newDaysInStock.description}
                    onChange={(e) => setNewDaysInStock({...newDaysInStock, description: e.target.value})}
                  />
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    onClick={addDaysInStockRule}
                    disabled={!newDaysInStock.threshold || !newDaysInStock.discount}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Résumé de la configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Résumé de la configuration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold mb-2">Règles actives - Taux de rotation</h4>
              <ul className="space-y-1 text-sm">
                {sellThroughRates.map((rule) => (
                  <li key={rule.id} className="flex justify-between">
                    <span>Moins de {rule.threshold}%</span>
                    <span className="text-red-600">-{rule.discount}%</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Règles actives - Âge du stock</h4>
              <ul className="space-y-1 text-sm">
                {daysInStock.map((rule) => (
                  <li key={rule.id} className="flex justify-between">
                    <span>Moins de {rule.threshold}j</span>
                    <span className="text-red-600">-{rule.discount}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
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
        description: `${data.processedItems} données de marché traitées avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/market-kpi/data'] });
      queryClient.invalidateQueries({ queryKey: ['/api/market-kpi/stats'] });
      setUploadFile(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur d'upload",
        description: error.message || "Erreur lors du traitement du fichier",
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
        description: `${data.count || 0} recommandations IA créées automatiquement`,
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

  // Mutation pour mettre à jour le statut d'une recommandation
  const updateRecommendationStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: 'approved' | 'rejected' | 'pending' }) => {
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
      a.download = `template_recommandations_ia_${Date.now()}.xlsx`;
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

  const formatCurrency = (amount: number | undefined | null) => {
    if (amount === undefined || amount === null) {
      return '0,00 €';
    }
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount);
  };

  const formatPercentage = (value: string | number | undefined | null) => {
    if (value === undefined || value === null) {
      return '0.0%';
    }
    if (typeof value === 'string') {
      return value.includes('%') ? value : `${value}%`;
    }
    return `${value.toFixed(1)}%`;
  };

  // Fonction pour récupérer les données de marché liées à une recommandation
  const getMarketDataForRecommendation = (recommendation: PriceRecommendation) => {
    return marketData.find(md => md.id === recommendation.marketDataId);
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

  const handleApproveRecommendation = (id: number) => {
    updateRecommendationStatusMutation.mutate({ id, status: 'approved' });
  };

  const handleRejectRecommendation = (id: number) => {
    updateRecommendationStatusMutation.mutate({ id, status: 'rejected' });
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
              <CardTitle className="text-sm font-medium">Taux de rotation moyen</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats?.averageStockPressure ? stats.averageStockPressure.toFixed(1) : '0.0'}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Prix recommandé moyen</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(stats?.averageRecommendedPrice)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Appareils en surstock</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">
                {stats?.overstockDevices ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="upload" className="space-y-4">
        <TabsList>
          <TabsTrigger value="upload">Upload & Recommandations IA</TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="upload" className="space-y-4">
          {/* Section Upload */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Upload des Recommandations IA
              </CardTitle>
              <CardDescription>
                Uploadez un fichier Excel contenant les recommandations IA pour générer des recommandations de prix automatiques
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
                <Button 
                  onClick={() => generateRecommendationsMutation.mutate()}
                  disabled={generateRecommendationsMutation.isPending || marketData.length === 0}
                  variant="default"
                >
                  <TrendingUp className="w-4 h-4 mr-2" />
                  {generateRecommendationsMutation.isPending ? 'Génération en cours...' : 'Générer les recommandations'}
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

          {/* Section Recommandations IA - Tableau dynamique */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Recommandations IA générées automatiquement
              </CardTitle>
              <CardDescription>
                Recommandations de prix générées en fonction de la configuration et validées par l'IA
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingRecommendations ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mr-2" />
                  Chargement des recommandations...
                </div>
              ) : recommendations.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">Aucune recommandation disponible. Uploadez des données et générez des recommandations.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Modèle</TableHead>
                        <TableHead>Capacité</TableHead>
                        <TableHead>Taux de rotation</TableHead>
                        <TableHead>Âge stock (jours)</TableHead>
                        <TableHead>Prix actuel</TableHead>
                        <TableHead>Prix recommandé</TableHead>
                        <TableHead>Justification</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recommendations.map((recommendation) => {
                        const marketDataItem = getMarketDataForRecommendation(recommendation);
                        const sellThroughRate = marketDataItem?.sellThroughRate || '0%';
                        const sellThroughRateNum = parseFloat(sellThroughRate.replace('%', ''));
                        const daysInStock = marketDataItem?.daysInStock || 0;
                        
                        return (
                          <TableRow key={recommendation.id}>
                            <TableCell className="font-medium">{marketDataItem?.deviceModel || 'N/A'}</TableCell>
                            <TableCell>{marketDataItem?.storage || 'N/A'}</TableCell>
                            <TableCell>
                              <Badge variant={sellThroughRateNum < 60 ? 'destructive' : 'default'}>
                                {formatPercentage(sellThroughRate)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={daysInStock > 90 ? 'destructive' : daysInStock > 60 ? 'outline' : 'default'}>
                                {daysInStock}j
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono">{formatCurrency(recommendation.currentPrice)}</TableCell>
                            <TableCell className="font-mono font-bold text-green-600">
                              {formatCurrency(recommendation.recommendedPrice)}
                            </TableCell>
                            <TableCell className="max-w-xs">
                              <div className="text-sm text-muted-foreground truncate" title={recommendation.reasoning}>
                                {recommendation.reasoning || "Recommandation basée sur les KPI de marché"}
                              </div>
                            </TableCell>
                            <TableCell>{getRecommendationStatusBadge(recommendation.status)}</TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                {recommendation.status === 'pending' && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="default"
                                      onClick={() => handleApproveRecommendation(recommendation.id)}
                                      disabled={updateRecommendationStatusMutation.isPending}
                                    >
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      Approuver
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => handleRejectRecommendation(recommendation.id)}
                                      disabled={updateRecommendationStatusMutation.isPending}
                                    >
                                      <XCircle className="h-3 w-3 mr-1" />
                                      Rejeter
                                    </Button>
                                  </>
                                )}
                                {recommendation.status !== 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => updateRecommendationStatusMutation.mutate({ id: recommendation.id, status: 'pending' as 'approved' | 'rejected' | 'pending' })}
                                    disabled={updateRecommendationStatusMutation.isPending}
                                  >
                                    <Edit className="h-3 w-3 mr-1" />
                                    Modifier
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="configuration" className="space-y-4">
          <ConfigurationSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}