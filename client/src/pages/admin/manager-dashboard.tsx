import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { 
  BarChart, 
  Smartphone, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Settings 
} from "lucide-react";
import { Redirect } from "wouter";

import { PriceSettingsPanel } from "@/components/admin/price-settings-panel";
import StatsCard from "@/components/dashboard/stats-card";
import TradeInTable from "@/components/dashboard/trade-in-table";
import TradeInDetailModal from "@/components/admin/trade-in-detail-modal";

/**
 * Tableau de bord pour les managers (mid_admin)
 * Fournit des fonctionnalités spécifiques comme la gestion des prix et la validation des trade-ins.
 */
export default function ManagerDashboard() {
  // Default tab
  const [activeTab, setActiveTab] = useState("overview");
  
  // For trade-in validation modal
  const [selectedTradeInId, setSelectedTradeInId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Get current user
  const { user } = useAuth();
  
  // Redirect if not logged in or not a manager (mid_admin)
  if (!user) {
    return <Redirect to="/auth" />;
  }
  
  if (user.role !== 'mid_admin' && user.role !== 'admin') {
    return <Redirect to="/" />;
  }
  
  // Fetch trade-ins
  const { data: tradeIns, isLoading: isTradeInsLoading } = useQuery({
    queryKey: ['/api/trade-ins'],
    queryFn: async () => {
      const res = await fetch('/api/trade-ins');
      if (!res.ok) throw new Error('Failed to fetch trade-ins');
      return await res.json();
    }
  });
  
  // Calculate trade-in statistics
  const tradeInStats = () => {
    if (!tradeIns) return {
      total: 0,
      pending: 0,
      pendingReview: 0,
      approved: 0,
      rejected: 0,
      completed: 0,
      totalValue: 0,
    };
    
    const total = tradeIns.length;
    const pending = tradeIns.filter(item => item.status === 'pending').length;
    const pendingReview = tradeIns.filter(item => item.status === 'pending_review').length;
    const approved = tradeIns.filter(item => item.status === 'approved').length;
    const rejected = tradeIns.filter(item => item.status === 'rejected').length;
    const completed = tradeIns.filter(item => item.status === 'completed').length;
    const totalValue = tradeIns
      .filter(item => item.status === 'completed')
      .reduce((sum, item) => sum + (item.evaluationValue || 0), 0);
    
    return { total, pending, pendingReview, approved, rejected, completed, totalValue };
  };
  
  const stats = tradeInStats();
  
  // Function to handle table row click for validation
  const handleTradeInClick = (tradeInId: number) => {
    setSelectedTradeInId(tradeInId);
    setIsModalOpen(true);
  };
  
  // Function to close the modal
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedTradeInId(null);
  };
  
  return (
    <div className="container mx-auto py-4">
      <h1 className="text-2xl font-bold mb-6">Tableau de bord Manager</h1>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="overview">Aperçu</TabsTrigger>
          <TabsTrigger value="validation">Validation des trade-ins</TabsTrigger>
          <TabsTrigger value="pricing">Gestion des prix simple</TabsTrigger>
        </TabsList>
        
        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Stats Cards */}
            <StatsCard
              title="Total Trade-Ins"
              value={stats.total}
              icon={Smartphone}
              iconBgColor="bg-primary-500"
              footerText="Tous les appareils"
            />
            
            <StatsCard
              title="En attente"
              value={stats.pending + stats.pendingReview}
              icon={Clock}
              iconBgColor="bg-yellow-500"
              footerText={`${stats.pendingReview} en attente de validation`}
            />
            
            <StatsCard
              title="Approuvés"
              value={stats.approved}
              icon={CheckCircle}
              iconBgColor="bg-green-500"
              footerText="Prêts pour traitement"
            />
            
            <StatsCard
              title="Rejetés"
              value={stats.rejected}
              icon={XCircle}
              iconBgColor="bg-red-500"
              footerText="Trade-ins refusés"
            />
          </div>
          
          {/* Recent Trade-Ins Card */}
          <Card>
            <CardHeader className="px-6">
              <CardTitle>Demandes de reprise récentes</CardTitle>
            </CardHeader>
            <CardContent>
              <TradeInTable 
                tradeIns={tradeIns?.slice(0, 5) || []} 
                isLoading={isTradeInsLoading}
                isAdmin={true}
                onRowClick={handleTradeInClick}
              />
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Validation Tab */}
        <TabsContent value="validation" className="space-y-4">
          <Card>
            <CardHeader className="px-6">
              <CardTitle>Validation des demandes de reprise</CardTitle>
            </CardHeader>
            <CardContent>
              <TradeInTable 
                tradeIns={tradeIns || []} 
                isLoading={isTradeInsLoading}
                isAdmin={true}
                onRowClick={handleTradeInClick}
              />
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Pricing Tab */}
        <TabsContent value="pricing" className="space-y-4">
          <Card>
            <CardHeader className="px-6">
              <CardTitle className="flex items-center">
                <Settings className="h-5 w-5 mr-2" />
                Gestion des prix
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <PriceSettingsPanel />
                <div className="border-t pt-4 mt-4">
                  <div className="text-sm font-medium mb-2">Options avancées</div>
                  <Button 
                    className="w-full" 
                    variant="outline" 
                    onClick={() => window.location.href = '/manager/pricing'}
                  >
                    <BarChart className="mr-2 h-4 w-4" />
                    Accéder à l'outil complet d'import/export de prix
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      {/* Modal for Trade-In validation */}
      {isModalOpen && selectedTradeInId && (
        <TradeInDetailModal
          tradeInId={selectedTradeInId}
          onClose={handleCloseModal}
          onSave={() => {
            handleCloseModal();
            // Force refresh the data
            // No need for manual invalidation with TanStack Query as it's handled in the modal
          }}
        />
      )}
    </div>
  );
}