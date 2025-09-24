import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { 
  FileText, 
  Wallet, 
  Clock, 
  Plus, 
  Calculator,
  Bell, 
  Ticket, 
  Headphones,
  Settings,
  TrendingUp,
  Users,
  Zap,
  Award,
  Activity
} from "lucide-react";
import { KpiCard } from "@/components/ui/kpi-card";
import { ActivityTimeline, TimelineEvent } from "@/components/ui/activity-timeline";
import { FloatingActionButton } from "@/components/ui/floating-action-button";
import { BottomActionBar, useBottomActionBar, BottomActionBarSpacer } from "@/components/ui/bottom-action-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import TradeInTable from "@/components/dashboard/trade-in-table";
import { useEffect } from "react";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { isAuthenticated, openLoginModal } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to view your dashboard.",
      });
      openLoginModal();
      navigate("/");
    }
  }, [isAuthenticated]);

  // Fetch trade-ins for the current user
  const { data: tradeIns, isLoading: isTradeInsLoading } = useQuery({
    queryKey: ["/api/trade-ins"],
    enabled: isAuthenticated,
  });

  // Calculate enhanced statistics with trends and sparklines
  const calculateStats = () => {
    if (!tradeIns) return { 
      total: 0, 
      pending: 0, 
      value: 0, 
      completed: 0,
      sparklineData: [],
      trends: { total: 0, pending: 0, value: 0, completed: 0 }
    };

    const total = tradeIns.length;
    const pending = tradeIns.filter(item => item.status === 'pending').length;
    const completed = tradeIns.filter(item => item.status === 'completed' || item.status === 'signed').length;
    const completedItems = tradeIns.filter(item => item.status === 'completed' || item.status === 'signed');
    const totalValue = completedItems.reduce((sum, item) => sum + (item.evaluationValue || 0), 0);

    // Generate mock sparkline data (in real app, this would come from historical data)
    const generateSparkline = (base: number, variance: number = 0.3) => {
      return Array.from({ length: 7 }, (_, i) => 
        Math.max(0, base + (Math.random() - 0.5) * variance * base)
      );
    };

    // Mock trend calculations (in real app, compare with previous period)
    const trends = {
      total: Math.floor(Math.random() * 20) - 10, // -10% to +10%
      pending: Math.floor(Math.random() * 30) - 15,
      value: Math.floor(Math.random() * 25) - 5,
      completed: Math.floor(Math.random() * 15) + 5
    };

    return { 
      total, 
      pending, 
      value: totalValue, 
      completed,
      sparklineData: {
        total: generateSparkline(total, 0.2),
        pending: generateSparkline(pending, 0.4),
        value: generateSparkline(totalValue, 0.3),
        completed: generateSparkline(completed, 0.25)
      },
      trends
    };
  };

  const stats = calculateStats();
  const { isMobile, showBottomBar } = useBottomActionBar();

  // Create timeline events from trade-ins
  const createTimelineEvents = (): TimelineEvent[] => {
    if (!tradeIns || tradeIns.length === 0) return [];
    
    return tradeIns.slice(0, 5).map((tradeIn, index) => ({
      id: tradeIn.id,
      type: 'evaluation_updated',
      actor: 'user',
      title: `Évaluation #${tradeIn.id}`,
      description: `${tradeIn.deviceModel || 'Smartphone'} - ${tradeIn.evaluationValue ? `${tradeIn.evaluationValue}€` : 'En cours'}`,
      timestamp: tradeIn.createdAt || new Date(),
      status: tradeIn.status as any,
      metadata: {
        'Modèle': tradeIn.deviceModel || 'Non spécifié',
        'Valeur': tradeIn.evaluationValue ? `${tradeIn.evaluationValue}€` : 'En cours'
      }
    }));
  };

  const timelineEvents = createTimelineEvents();

  const handleStartEvaluation = () => {
    navigate('/evaluation');
  };

  const handleQuickEstimate = () => {
    navigate('/quick-estimate');
  };

  const bottomActionBarActions = [
    {
      icon: Plus,
      label: "Nouvelle Évaluation",
      onClick: handleStartEvaluation
    },
    {
      icon: Calculator,
      label: "Estimation Rapide",
      onClick: handleQuickEstimate,
      variant: 'outline' as const
    },
    {
      icon: Bell,
      label: "Notifications",
      onClick: () => navigate('/notifications'),
      badge: 3,
      variant: 'ghost' as const
    },
    {
      icon: Ticket,
      label: "Support",
      onClick: () => navigate('/support/tickets'),
      badge: 2,
      variant: 'ghost' as const
    }
  ];

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            <h1 className="text-3xl font-bold tracking-tight text-blue-900 dark:text-blue-100">
              Tableau de Bord
            </h1>
            <p className="text-blue-700 dark:text-blue-300">
              Suivez vos évaluations et gérez vos reprises en temps réel
            </p>
          </motion.div>

          {/* KPI Cards Grid */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            <KpiCard
              title="Total Reprises"
              value={stats.total}
              icon={FileText}
              variant="default"
              trend={{
                value: stats.trends.total,
                label: "vs mois dernier",
                direction: stats.trends.total > 0 ? 'up' : stats.trends.total < 0 ? 'down' : 'neutral'
              }}
              sparkline={stats.sparklineData.total}
              data-testid="kpi-total-trade-ins"
            />
            
            <KpiCard
              title="En Attente"
              value={stats.pending}
              icon={Clock}
              variant="warning"
              trend={{
                value: Math.abs(stats.trends.pending),
                label: "en cours",
                direction: stats.trends.pending > 0 ? 'up' : 'down'
              }}
              sparkline={stats.sparklineData.pending}
              data-testid="kpi-pending-trade-ins"
            />
            
            <KpiCard
              title="Terminées"
              value={stats.completed}
              icon={Award}
              variant="success"
              trend={{
                value: stats.trends.completed,
                label: "réalisées",
                direction: 'up'
              }}
              sparkline={stats.sparklineData.completed}
              data-testid="kpi-completed-trade-ins"
            />
            
            <KpiCard
              title="Valeur Générée"
              value={`${stats.value.toFixed(0)}€`}
              icon={Wallet}
              variant="default"
              trend={{
                value: Math.abs(stats.trends.value),
                label: "de revenus",
                direction: stats.trends.value > 0 ? 'up' : 'down'
              }}
              sparkline={stats.sparklineData.value}
              data-testid="kpi-total-value"
            />
          </motion.div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Timeline + Recent Activity */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="lg:col-span-2 space-y-8"
            >
              {/* Recent Activity Timeline */}
              {timelineEvents.length > 0 ? (
                <ActivityTimeline
                  events={timelineEvents}
                  maxEvents={5}
                  showViewAll={true}
                  onViewAll={() => navigate('/history')}
                  className="data-testid-activity-timeline"
                />
              ) : (
                <EmptyState
                  icon={Activity}
                  title="Aucune activité récente"
                  description="Vos évaluations et reprises apparaîtront ici une fois créées."
                  action={{
                    label: "Commencer une évaluation",
                    onClick: handleStartEvaluation
                  }}
                  data-testid="empty-activity-timeline"
                />
              )}

              {/* Recent Trade-ins Table */}
              <Card className="overflow-hidden">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Reprises Récentes
                    </CardTitle>
                    {tradeIns && tradeIns.length > 5 && (
                      <Link href="/history">
                        <Button variant="outline" size="sm">
                          Voir tout
                        </Button>
                      </Link>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <TradeInTable 
                    tradeIns={tradeIns?.slice(0, 5) || []} 
                    isLoading={isTradeInsLoading}
                    data-testid="recent-trade-ins-table"
                  />
                </CardContent>
              </Card>
            </motion.div>

            {/* Sidebar - Support & Quick Actions */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-6"
            >
              {/* Quick Actions */}
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg flex items-center gap-2 text-blue-900 dark:text-blue-100">
                    <Zap className="w-5 h-5" />
                    Actions Rapides
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Link href="/evaluation" className="block">
                    <Button 
                      className="w-full justify-start gap-3 h-12" 
                      data-testid="button-start-evaluation"
                    >
                      <Plus className="w-5 h-5" />
                      Nouvelle Évaluation
                    </Button>
                  </Link>
                  <Link href="/quick-estimate" className="block">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start gap-3 h-12"
                      data-testid="button-quick-estimate"
                    >
                      <Calculator className="w-5 h-5" />
                      Estimation Rapide
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              {/* Support & Communication */}
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg flex items-center gap-2 text-blue-900 dark:text-blue-100">
                    <Headphones className="w-5 h-5" />
                    Support & Aide
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Link href="/notifications" className="block">
                    <div className="flex items-center gap-3 p-3 rounded-2xl border hover:bg-accent/50 transition-colors cursor-pointer">
                      <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-blue-100 dark:bg-blue-900/20">
                        <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-blue-900 dark:text-blue-100">Notifications</p>
                        <p className="text-xs text-blue-600 dark:text-blue-400">3 non lues</p>
                      </div>
                      <StatusBadge status="pending" size="sm" />
                    </div>
                  </Link>

                  <Link href="/support/tickets" className="block">
                    <div className="flex items-center gap-3 p-3 rounded-2xl border hover:bg-accent/50 transition-colors cursor-pointer">
                      <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/20">
                        <Ticket className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-blue-900 dark:text-blue-100">Tickets Support</p>
                        <p className="text-xs text-blue-600 dark:text-blue-400">2 en attente</p>
                      </div>
                      <StatusBadge status="needs_review" size="sm" />
                    </div>
                  </Link>

                  <div 
                    className="flex items-center gap-3 p-3 rounded-2xl border hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => {
                      const chatSupportModal = document.getElementById('chat-support-modal');
                      if (chatSupportModal) {
                        (chatSupportModal as any).showModal();
                      }
                    }}
                  >
                    <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/20">
                      <Headphones className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-blue-900 dark:text-blue-100">Chat en Direct</p>
                      <p className="text-xs text-blue-600 dark:text-blue-400">Disponible maintenant</p>
                    </div>
                    <StatusBadge status="approved" size="sm" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>

        {/* Desktop FAB */}
        {!isMobile && (
          <FloatingActionButton
            icon={Plus}
            label="Nouvelle Évaluation"
            onClick={handleStartEvaluation}
            tooltip="Commencer une nouvelle évaluation"
          />
        )}

        {/* Mobile Bottom Action Bar */}
        {showBottomBar && (
          <BottomActionBar 
            actions={bottomActionBarActions}
            visible={true}
          />
        )}
        
        <BottomActionBarSpacer />
      </div>
    </>
  );
}
