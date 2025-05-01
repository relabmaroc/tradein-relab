import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Download, CreditCard, History, BarChart } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import AdminLayout from "@/components/layout/admin-layout";
import { useToast } from "@/hooks/use-toast";
import {
  BarChart as ReBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface CreditTransaction {
  id: number;
  userId: number;
  username: string;
  amount: number;
  type: string;
  description: string;
  balanceAfter: number;
  createdAt: string;
}

interface UserCreditStats {
  id: number;
  username: string;
  email: string;
  credits: number;
  totalTransactions: number;
  usageTransactions: number;
  purchaseTransactions: number;
  totalCreditsUsed: number;
  totalCreditsPurchased: number;
}

interface TradeInCreditStats {
  id: number;
  deviceType: string;
  deviceModel: string;
  status: string;
  username: string;
  email: string;
  credits_used: number;
  created_at: string;
}

export default function CreditReportPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  // Récupérer le rapport d'utilisation des crédits
  const { data: creditUsageReport, isLoading: isLoadingUsageReport } = useQuery<UserCreditStats[]>({
    queryKey: ["/api/admin/reports/credit-usage"],
    enabled: activeTab === "overview" || activeTab === "users",
  });

  // Récupérer les statistiques d'utilisation par évaluation
  const { data: tradeInStats, isLoading: isLoadingTradeInStats } = useQuery<TradeInCreditStats[]>({
    queryKey: ["/api/admin/reports/trade-in-credits"],
    enabled: activeTab === "evaluations",
  });

  // Préparer les données pour les graphiques
  const prepareChartData = () => {
    if (!creditUsageReport) return [];

    return creditUsageReport
      .filter(user => user.totalCreditsUsed > 0 || user.totalCreditsPurchased > 0)
      .map(user => ({
        name: user.username,
        achats: user.totalCreditsPurchased,
        utilisations: user.totalCreditsUsed,
      }))
      .slice(0, 10); // Limiter aux 10 premiers utilisateurs pour la lisibilité
  };

  const preparePieData = () => {
    if (!tradeInStats) return [];

    // Regrouper par type d'appareil
    const deviceTypeCounts = tradeInStats.reduce((acc, stat) => {
      const deviceType = stat.deviceType;
      if (!acc[deviceType]) {
        acc[deviceType] = 0;
      }
      acc[deviceType] += stat.credits_used;
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(deviceTypeCounts).map(([name, value]) => ({
      name,
      value,
    }));
  };

  // Couleurs pour le graphique camembert
  const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884D8", "#82ca9d"];

  // Fonction pour exporter les données en CSV
  const exportToCSV = (data: any[], filename: string) => {
    if (!data || data.length === 0) return;

    // Extraire les en-têtes
    const headers = Object.keys(data[0]);
    
    // Créer les lignes CSV
    const csvRows = [
      headers.join(','), // En-têtes
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
        }).join(',')
      )
    ];
    
    // Créer le contenu CSV
    const csvContent = csvRows.join('\n');
    
    // Créer un blob
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    // Créer un lien de téléchargement
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AdminLayout>
      <div className="flex flex-col space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Gestion des Crédits</h1>
            <p className="text-muted-foreground">
              Rapports et statistiques sur l'utilisation des crédits
            </p>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportToCSV(creditUsageReport || [], "rapport-credits-utilisateurs.csv")}
              disabled={!creditUsageReport}
            >
              <Download className="h-4 w-4 mr-2" />
              Exporter
            </Button>
          </div>
        </div>

        <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="overview">
              <BarChart className="h-4 w-4 mr-2" />
              Vue d'ensemble
            </TabsTrigger>
            <TabsTrigger value="users">
              <CreditCard className="h-4 w-4 mr-2" />
              Par utilisateur
            </TabsTrigger>
            <TabsTrigger value="evaluations">
              <History className="h-4 w-4 mr-2" />
              Par évaluation
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Utilisation des Crédits</CardTitle>
                  <CardDescription>
                    Comparaison entre achats et utilisations par utilisateur
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-2 h-[400px]">
                  {isLoadingUsageReport ? (
                    <div className="flex items-center justify-center h-full">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <ReBarChart
                        data={prepareChartData()}
                        margin={{ top: 20, right: 30, left: 20, bottom: 70 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="name" 
                          angle={-45} 
                          textAnchor="end"
                          height={70}
                        />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="achats" name="Crédits achetés" fill="#4f46e5" />
                        <Bar dataKey="utilisations" name="Crédits utilisés" fill="#ef4444" />
                      </ReBarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Distribution par Type d'Appareil</CardTitle>
                  <CardDescription>
                    Crédits utilisés par type d'appareil évalué
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-2 h-[400px]">
                  {isLoadingTradeInStats ? (
                    <div className="flex items-center justify-center h-full">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={preparePieData()}
                          cx="50%"
                          cy="50%"
                          labelLine={true}
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={120}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {preparePieData().map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Statistiques Globales</CardTitle>
                <CardDescription>
                  Résumé de l'utilisation des crédits sur la plateforme
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingUsageReport ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-secondary/50 p-4 rounded-lg">
                      <h3 className="text-sm font-medium text-muted-foreground">Total Crédits Achetés</h3>
                      <p className="text-2xl font-bold mt-1">
                        {creditUsageReport?.reduce((sum, user) => sum + (user.totalCreditsPurchased || 0), 0) || 0}
                      </p>
                    </div>
                    <div className="bg-secondary/50 p-4 rounded-lg">
                      <h3 className="text-sm font-medium text-muted-foreground">Total Crédits Utilisés</h3>
                      <p className="text-2xl font-bold mt-1">
                        {creditUsageReport?.reduce((sum, user) => sum + (user.totalCreditsUsed || 0), 0) || 0}
                      </p>
                    </div>
                    <div className="bg-secondary/50 p-4 rounded-lg">
                      <h3 className="text-sm font-medium text-muted-foreground">Utilisateurs Actifs</h3>
                      <p className="text-2xl font-bold mt-1">
                        {creditUsageReport?.filter(user => user.totalTransactions > 0).length || 0}
                      </p>
                    </div>
                    <div className="bg-secondary/50 p-4 rounded-lg">
                      <h3 className="text-sm font-medium text-muted-foreground">Évaluations</h3>
                      <p className="text-2xl font-bold mt-1">
                        {creditUsageReport?.reduce((sum, user) => sum + (user.usageTransactions || 0), 0) || 0}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>Statistiques par Utilisateur</CardTitle>
                <CardDescription>
                  Détail de l'utilisation des crédits pour chaque utilisateur
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingUsageReport ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <div className="border rounded-md">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Utilisateur</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead className="text-right">Solde Actuel</TableHead>
                          <TableHead className="text-right">Crédits Achetés</TableHead>
                          <TableHead className="text-right">Crédits Utilisés</TableHead>
                          <TableHead className="text-right">Nb. Évaluations</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {creditUsageReport?.map((user) => (
                          <TableRow key={user.id}>
                            <TableCell className="font-medium">{user.username}</TableCell>
                            <TableCell>{user.email}</TableCell>
                            <TableCell className="text-right">{user.credits}</TableCell>
                            <TableCell className="text-right">{user.totalCreditsPurchased || 0}</TableCell>
                            <TableCell className="text-right">{user.totalCreditsUsed || 0}</TableCell>
                            <TableCell className="text-right">{user.usageTransactions || 0}</TableCell>
                          </TableRow>
                        ))}
                        {(!creditUsageReport || creditUsageReport.length === 0) && (
                          <TableRow>
                            <TableCell colSpan={6} className="h-24 text-center">
                              Aucune donnée disponible
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="evaluations">
            <Card>
              <CardHeader>
                <CardTitle>Crédits par Évaluation</CardTitle>
                <CardDescription>
                  Détail des crédits utilisés pour chaque évaluation
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingTradeInStats ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <div className="border rounded-md">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ID</TableHead>
                          <TableHead>Appareil</TableHead>
                          <TableHead>Utilisateur</TableHead>
                          <TableHead>Statut</TableHead>
                          <TableHead className="text-right">Crédits Utilisés</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tradeInStats?.map((stat) => (
                          <TableRow key={stat.id}>
                            <TableCell>{stat.id}</TableCell>
                            <TableCell>{stat.deviceType} {stat.deviceModel}</TableCell>
                            <TableCell>{stat.username}</TableCell>
                            <TableCell>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                stat.status === 'completed' ? 'bg-green-100 text-green-800' : 
                                stat.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 
                                stat.status === 'rejected' ? 'bg-red-100 text-red-800' : 
                                'bg-blue-100 text-blue-800'
                              }`}>
                                {stat.status}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">{stat.credits_used}</TableCell>
                            <TableCell>{new Date(stat.created_at).toLocaleDateString()}</TableCell>
                          </TableRow>
                        ))}
                        {(!tradeInStats || tradeInStats.length === 0) && (
                          <TableRow>
                            <TableCell colSpan={6} className="h-24 text-center">
                              Aucune donnée disponible
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}