import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Link, useLocation, useSearch } from "wouter";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Badge,
  Check,
  Clock,
  ChevronsUpDown,
  CalendarRange,
  Smartphone,
  Laptop,
  Tablet,
  XCircle,
  CheckCircle,
  AlertCircle,
  Package,
  MapPin,
  RotateCw,
  ListChecks,
  Wrench,
  ShoppingBag
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import TradeInValidationPanel from "@/components/admin/trade-in-validation-panel";
import { PriceSettingsPanel } from "@/components/admin/price-settings-panel";
import TestConfigurationPanel from "@/components/admin/test-configuration-panel";
import EnabledTestsDisplay from "@/components/evaluation/enabled-tests-display";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SelectValue, SelectTrigger, SelectItem, SelectContent, Select } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const COLORS = ["#3b82f6", "#10b981", "#f97316", "#ef4444"];

// Composant simple pour gérer les erreurs dans les composants enfants
function ErrorBoundary({ children, onError }: { children: React.ReactNode, onError: (error: Error) => void }) {
  const [hasError, setHasError] = useState(false);
  
  // Utilisation d'un effet pour simuler un ErrorBoundary dans un composant fonctionnel
  useEffect(() => {
    const errorHandler = (event: ErrorEvent) => {
      event.preventDefault();
      setHasError(true);
      if (onError) onError(event.error);
    };
    
    window.addEventListener('error', errorHandler);
    return () => window.removeEventListener('error', errorHandler);
  }, [onError]);
  
  if (hasError) {
    return (
      <div className="p-4 border border-red-200 rounded-md bg-red-50">
        <h3 className="text-lg font-medium text-red-800">Un problème est survenu</h3>
        <p className="text-red-600">Nous essayons de résoudre ce problème. Essayez de rafraîchir la page.</p>
      </div>
    );
  }
  
  return <>{children}</>;
}

export default function MidAdminDashboard() {
  // État pour gérer les erreurs
  const [error, setError] = useState<string | null>(null);
  
  // Récupérer les paramètres d'URL pour le tab
  const search = useSearch();
  const searchParams = new URLSearchParams(search);
  const tabParam = searchParams.get('tab');
  
  // Définir l'onglet actif en fonction des paramètres d'URL ou utiliser la valeur par défaut
  const [activeTab, setActiveTab] = useState(tabParam || "overview");

  // Mettre à jour l'URL lorsque l'onglet change
  useEffect(() => {
    const newSearch = new URLSearchParams();
    newSearch.set('tab', activeTab);
    window.history.replaceState(null, '', `?${newSearch.toString()}`);
  }, [activeTab]);

  // Récupération des données pour le tableau de bord
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ["/api/admin/mid/dashboard"],
    retry: false,
  });

  // Récupération des trade-ins pour validation
  const { data: pendingTradeIns, isLoading: isPendingLoading } = useQuery({
    queryKey: ["/api/admin/trade-ins/pending"],
    retry: false,
  });

  // Données simulées pour le tableau de bord
  const dashboardStats = dashboardData || {
    pendingTradeIns: 12,
    avgProcessingTime: 2.5, // en jours
    totalDevices: {
      smartphones: 320,
      tablets: 85,
      laptops: 127,
      total: 532,
    },
    recentActivity: [
      {
        id: 1,
        action: "Validation",
        deviceName: "iPhone 13 Pro",
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
        status: "approved",
      },
      {
        id: 2,
        action: "Validation",
        deviceName: "Samsung Galaxy S22",
        timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000),
        status: "rejected",
      },
      {
        id: 3,
        action: "Ajustement prix",
        deviceName: "MacBook Air M2",
        timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
        status: "updated",
      },
      {
        id: 4,
        action: "Validation",
        deviceName: "iPad Pro 11",
        timestamp: new Date(Date.now() - 28 * 60 * 60 * 1000),
        status: "approved",
      },
    ],
    chartData: {
      pieData: [
        { name: "Smartphones", value: 320 },
        { name: "Tablettes", value: 85 },
        { name: "Ordinateurs", value: 127 },
      ],
      progressionData: [
        { name: "Jan", smartphones: 20, tablets: 10, laptops: 12 },
        { name: "Fév", smartphones: 25, tablets: 8, laptops: 15 },
        { name: "Mar", smartphones: 35, tablets: 12, laptops: 20 },
        { name: "Avr", smartphones: 40, tablets: 15, laptops: 18 },
        { name: "Mai", smartphones: 45, tablets: 16, laptops: 22 },
        { name: "Juin", smartphones: 50, tablets: 18, laptops: 25 },
      ],
      statusData: [
        { name: "En attente", value: 12 },
        { name: "Approuvés", value: 38 },
        { name: "Rejetés", value: 5 },
      ],
    },
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  // Gestionnaire d'erreur
  const handleError = (error: Error) => {
    console.error("Erreur dans le tableau de bord:", error);
    setError(`Une erreur est survenue: ${error.message}`);
  };

  return (
    <div className="container mx-auto py-6">
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>
            {error}
            <Button 
              variant="outline" 
              size="sm" 
              className="ml-4" 
              onClick={() => {
                setError(null);
                window.location.reload();
              }}
            >
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      )}
      
      <div className="mb-8 flex flex-col space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Tableau de bord Validateur</h1>
        <p className="text-gray-500">
          Gérez les validations de trade-ins et les paramètres de prix
        </p>
      </div>

      {/* Onglets principaux */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full md:w-auto grid-cols-5 h-auto p-1">
          <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
          <TabsTrigger value="validation">Validation</TabsTrigger>
          <TabsTrigger value="inventory">Inventaire</TabsTrigger>
          <TabsTrigger value="prices">Configuration des prix</TabsTrigger>
          <TabsTrigger value="tests">Configuration des tests</TabsTrigger>
        </TabsList>

        {/* Vue d'ensemble */}
        <TabsContent value="overview" className="space-y-6">
          <ErrorBoundary onError={handleError}>
            {/* Statistiques */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Trade-ins en attente</CardTitle>
                  <Clock className="h-4 w-4 text-primary-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboardStats.pendingTradeIns}</div>
                  <p className="text-xs text-muted-foreground">
                    À traiter dans les 48 heures
                  </p>
                </CardContent>
              </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Temps moyen de traitement</CardTitle>
                <CalendarRange className="h-4 w-4 text-primary-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{dashboardStats.avgProcessingTime} jours</div>
                <p className="text-xs text-muted-foreground">
                  Sur les 30 derniers jours
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Appareils évalués</CardTitle>
                <Smartphone className="h-4 w-4 text-primary-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{dashboardStats.totalDevices.total}</div>
                <p className="text-xs text-muted-foreground">
                  Total des évaluations
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Graphiques */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Répartition par type d'appareil</CardTitle>
                <CardDescription>
                  Distribution des évaluations par catégorie
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={dashboardStats.chartData.pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {dashboardStats.chartData.pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Progression mensuelle</CardTitle>
                <CardDescription>
                  Nombre d'appareils évalués par mois
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dashboardStats.chartData.progressionData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="smartphones" fill="#3b82f6" name="Smartphones" />
                      <Bar dataKey="tablets" fill="#10b981" name="Tablettes" />
                      <Bar dataKey="laptops" fill="#f97316" name="Ordinateurs" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Accès rapides et statut actuel */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="col-span-2 md:col-span-1">
              <CardHeader>
                <CardTitle>Accès rapide</CardTitle>
                <CardDescription>
                  Fonctionnalités essentielles
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <Link href="/admin/inventory">
                    <Button className="w-full flex justify-between items-center" variant="outline">
                      <div className="flex items-center">
                        <Package className="h-4 w-4 text-blue-500 mr-2" />
                        <span>Suivi d'inventaire</span>
                      </div>
                      <MapPin className="h-4 w-4 text-blue-500" />
                    </Button>
                  </Link>
                  <Link href="#validation" onClick={() => setActiveTab("validation")}>
                    <Button className="w-full flex justify-between items-center" variant="outline">
                      <div className="flex items-center">
                        <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                        <span>Validation des trade-ins</span>
                      </div>
                      <Check className="h-4 w-4 text-green-500" />
                    </Button>
                  </Link>
                  <Link href="#prices" onClick={() => setActiveTab("prices")}>
                    <Button className="w-full flex justify-between items-center" variant="outline">
                      <div className="flex items-center">
                        <RotateCw className="h-4 w-4 text-amber-500 mr-2" />
                        <span>Configuration des prix</span>
                      </div>
                      <span className="text-sm text-amber-500">€</span>
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
            
            <Card className="col-span-2 md:col-span-1">
              <CardHeader>
                <CardTitle>Statut des trade-ins</CardTitle>
                <CardDescription>
                  Répartition par statut
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <Clock className="h-4 w-4 text-yellow-500 mr-2" />
                      <span>En attente</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{dashboardStats.chartData.statusData[0].value}</span>
                      <span className="text-xs text-gray-500">
                        ({Math.round(
                          (dashboardStats.chartData.statusData[0].value /
                            dashboardStats.chartData.statusData.reduce((sum, item) => sum + item.value, 0)) *
                            100
                        )}%)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                      <span>Approuvés</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{dashboardStats.chartData.statusData[1].value}</span>
                      <span className="text-xs text-gray-500">
                        ({Math.round(
                          (dashboardStats.chartData.statusData[1].value /
                            dashboardStats.chartData.statusData.reduce((sum, item) => sum + item.value, 0)) *
                            100
                        )}%)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <XCircle className="h-4 w-4 text-red-500 mr-2" />
                      <span>Rejetés</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{dashboardStats.chartData.statusData[2].value}</span>
                      <span className="text-xs text-gray-500">
                        ({Math.round(
                          (dashboardStats.chartData.statusData[2].value /
                            dashboardStats.chartData.statusData.reduce((sum, item) => sum + item.value, 0)) *
                            100
                        )}%)
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="col-span-2">
              <CardHeader>
                <CardTitle>Activité récente</CardTitle>
                <CardDescription>
                  Dernières actions effectuées
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[250px]">
                  <div className="space-y-4">
                    {dashboardStats.recentActivity.map((activity, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
                      >
                        <div className="flex items-center gap-3">
                          {activity.status === "approved" ? (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          ) : activity.status === "rejected" ? (
                            <XCircle className="h-5 w-5 text-red-500" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-blue-500" />
                          )}
                          <div>
                            <p className="font-medium">{activity.action}</p>
                            <p className="text-sm text-gray-500">{activity.deviceName}</p>
                          </div>
                        </div>
                        <span className="text-sm text-gray-500">
                          {format(new Date(activity.timestamp), "d MMM HH:mm", {
                            locale: fr,
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
          </ErrorBoundary>
        </TabsContent>

        {/* Validation */}
        <TabsContent value="validation">
          <ErrorBoundary onError={handleError}>
            <TradeInValidationPanel />
          </ErrorBoundary>
        </TabsContent>

        {/* Configuration des prix */}
        <TabsContent value="prices">
          <ErrorBoundary onError={handleError}>
            <PriceSettingsPanel />
          </ErrorBoundary>
        </TabsContent>
        
        {/* Inventaire */}
        <TabsContent value="inventory">
          <ErrorBoundary onError={handleError}>
            <InventoryPanel />
          </ErrorBoundary>
        </TabsContent>

        {/* Configuration des tests */}
        <TabsContent value="tests">
          <ErrorBoundary onError={handleError}>
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2">
                  <TestConfigurationPanel />
                </div>
                <div className="md:col-span-1">
                  <EnabledTestsDisplay 
                    title="Tests actuellement activés" 
                    description="Ces tests seront visibles par les clients"
                    compact={true}
                  />
                </div>
              </div>
            </div>
          </ErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Composant d'affichage de l'inventaire
function InventoryPanel() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [needsRepairFilter, setNeedsRepairFilter] = useState<string>("all");

  // Utilisez un tableau pour les QueryKey pour faciliter l'invalidation du cache
  const inventoryQueryKey = ["/api/inventory"];
  if (statusFilter && statusFilter !== "all") inventoryQueryKey.push(`status=${statusFilter}`);
  if (locationFilter && locationFilter !== "all") inventoryQueryKey.push(`location=${locationFilter}`);
  if (needsRepairFilter !== "all") inventoryQueryKey.push(`needsRepair=${needsRepairFilter}`);

  const { data: inventoryItems = [], isLoading: isLoadingItems } = useQuery({
    queryKey: inventoryQueryKey,
    retry: 1,
    onError: (error) => {
      console.error("Erreur lors du chargement des données d'inventaire:", error);
    }
  });

  // Valeurs par défaut pour éviter les erreurs
  const defaultStats = {
    total: 0,
    needsRepair: 0,
    repaired: 0,
    sold: 0,
    totalRepairCost: 0
  };

  const { data: inventoryStats = defaultStats, isLoading: isLoadingStats } = useQuery({
    queryKey: ["/api/inventory/stats"],
    retry: 1,
    onError: (error) => {
      console.error("Erreur lors du chargement des statistiques d'inventaire:", error);
    }
  });
  
  const isLoading = isLoadingItems || isLoadingStats;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'received':
        return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Reçu</Badge>;
      case 'in_repair':
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">En réparation</Badge>;
      case 'repaired':
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Réparé</Badge>;
      case 'sold':
        return <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100">Vendu</Badge>;
      case 'recycled':
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Recyclé</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">{status}</Badge>;
    }
  };

  const getLocationIcon = (location: string) => {
    switch (location) {
      case 'warehouse':
        return <Package className="h-4 w-4" />;
      case 'repair_shop':
        return <Wrench className="h-4 w-4" />;
      case 'store':
        return <ShoppingBag className="h-4 w-4" />;
      case 'recycling':
        return <RotateCw className="h-4 w-4" />;
      default:
        return <MapPin className="h-4 w-4" />;
    }
  };
  
  const getLocationLabel = (location: string) => {
    switch (location) {
      case 'warehouse':
        return "Entrepôt";
      case 'repair_shop':
        return "Atelier de réparation";
      case 'store':
        return "Magasin";
      case 'recycling':
        return "Centre de recyclage";
      default:
        return location;
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-2xl font-bold tracking-tight">Suivi d'inventaire</h2>
        <p className="text-gray-500">
          Suivez l'emplacement et le statut des appareils dans l'inventaire
        </p>
      </div>

      {/* Statistiques d'inventaire */}
      {inventoryStats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total des appareils</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inventoryStats.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">À réparer</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inventoryStats.needsRepair}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Réparés</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inventoryStats.repaired}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Coût des réparations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inventoryStats.totalRepairCost}€</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtres */}
      <Card>
        <CardHeader>
          <CardTitle>Filtres</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Statut</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les statuts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  <SelectItem value="received">Reçu</SelectItem>
                  <SelectItem value="in_repair">En réparation</SelectItem>
                  <SelectItem value="repaired">Réparé</SelectItem>
                  <SelectItem value="sold">Vendu</SelectItem>
                  <SelectItem value="recycled">Recyclé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Emplacement</label>
              <Select value={locationFilter} onValueChange={setLocationFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les emplacements" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les emplacements</SelectItem>
                  <SelectItem value="warehouse">Entrepôt</SelectItem>
                  <SelectItem value="repair_shop">Atelier de réparation</SelectItem>
                  <SelectItem value="store">Magasin</SelectItem>
                  <SelectItem value="recycling">Centre de recyclage</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Réparation</label>
              <Select value={needsRepairFilter} onValueChange={setNeedsRepairFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tous les appareils" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les appareils</SelectItem>
                  <SelectItem value="true">Nécessite réparation</SelectItem>
                  <SelectItem value="false">Ne nécessite pas de réparation</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tableau d'inventaire */}
      <Card>
        <CardHeader>
          <CardTitle>Appareils en inventaire</CardTitle>
          <CardDescription>
            {inventoryItems?.length || 0} appareils trouvés
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Appareil</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Emplacement</TableHead>
                <TableHead>Réparation</TableHead>
                <TableHead>Coût</TableHead>
                <TableHead>Date d'entrée</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inventoryItems && inventoryItems.length > 0 ? (
                inventoryItems.map((item: any) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.id}</TableCell>
                    <TableCell>{item.deviceModel}</TableCell>
                    <TableCell>{getStatusBadge(item.inventoryStatus)}</TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        {getLocationIcon(item.inventoryLocation)}
                        <span>{getLocationLabel(item.inventoryLocation)}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {item.needsRepair ? (
                        <span className="text-red-500">Oui</span>
                      ) : (
                        <span className="text-green-500">Non</span>
                      )}
                    </TableCell>
                    <TableCell>{item.repairCost ? `${item.repairCost}€` : "-"}</TableCell>
                    <TableCell>
                      {format(new Date(item.createdAt), "dd/MM/yyyy", { locale: fr })}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-4">
                    Aucun appareil trouvé
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}