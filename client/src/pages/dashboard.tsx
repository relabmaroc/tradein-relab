import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { FileText, Wallet, Clock, Plus, Upload, Camera, MessageSquare, Ticket, Bell, Headphones, Calculator } from "lucide-react";
import StatsCard from "@/components/dashboard/stats-card";
import TradeInTable from "@/components/dashboard/trade-in-table";
import { useEffect } from "react";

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

  // Calculate statistics
  const calculateStats = () => {
    if (!tradeIns) return { total: 0, pending: 0, value: 0 };

    const total = tradeIns.length;
    const pending = tradeIns.filter(item => item.status === 'pending').length;
    const completedItems = tradeIns.filter(item => item.status === 'completed' || item.status === 'signed');
    const totalValue = completedItems.reduce((sum, item) => sum + (item.evaluationValue || 0), 0);

    return { total, pending, value: totalValue };
  };

  const stats = calculateStats();

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900">Tableau de Bord</h1>
      
      <div className="mt-6">
        <Card>
          <CardHeader className="px-4 py-5 sm:px-6 flex justify-between items-center">
            <div>
              <CardTitle className="text-lg leading-6 font-medium text-gray-900">Résumé des Reprises</CardTitle>
              <p className="mt-1 max-w-2xl text-sm text-gray-500">Vos activités récentes et demandes en attente.</p>
            </div>
            <div className="flex gap-3">
              <Link href="/evaluation">
                <Button className="inline-flex items-center">
                  <Plus className="mr-2 h-4 w-4" />
                  Nouvelle Reprise
                </Button>
              </Link>
              <Link href="/quick-estimate">
                <Button variant="outline" className="inline-flex items-center">
                  <Calculator className="mr-2 h-4 w-4" />
                  Estimation Rapide
                </Button>
              </Link>
            </div>
          </CardHeader>
          
          <CardContent className="border-t border-gray-200 px-4 py-5 sm:p-6">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {/* Stats Card 1 */}
              <StatsCard
                title="Total des Reprises"
                value={stats.total}
                icon={FileText}
                iconBgColor="bg-primary-500"
                footerText="Voir tout"
                footerLink="/history"
              />
              
              {/* Stats Card 2 */}
              <StatsCard
                title="En attente"
                value={stats.pending}
                icon={Clock}
                iconBgColor="bg-yellow-500"
                footerText="Voir tout"
                footerLink="/history"
              />
              
              {/* Stats Card 3 */}
              <StatsCard
                title="Valeur Reçue"
                value={`${stats.value.toFixed(2)} €`}
                icon={Wallet}
                iconBgColor="bg-green-500"
                footerText="Voir détails"
                footerLink="/history"
              />
            </div>
            
            {/* Communication et Support */}
            <div className="mt-6 border-t border-gray-200 pt-6">
              <h4 className="text-lg font-medium text-gray-900 mb-4">Communication et Support</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Link href="/notifications">
                  <div className="border rounded-lg p-4 hover:bg-gray-50 transition-colors flex items-center cursor-pointer shadow-sm hover:shadow-md">
                    <div className="bg-gray-100 p-3 rounded-full mr-4">
                      <Bell className="h-5 w-5 text-gray-600" />
                    </div>
                    <div>
                      <h5 className="font-medium">Notifications</h5>
                      <p className="text-sm text-gray-500">Consultez vos notifications récentes</p>
                      <div className="mt-2 flex items-center">
                        <span className="bg-blue-500 text-white text-xs px-2 py-0.5 rounded-full">3 non lues</span>
                      </div>
                    </div>
                  </div>
                </Link>
                
                <Link href="/support/tickets">
                  <div className="border rounded-lg p-4 hover:bg-gray-50 transition-colors flex items-center cursor-pointer shadow-sm hover:shadow-md">
                    <div className="bg-blue-100 p-3 rounded-full mr-4">
                      <Ticket className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <h5 className="font-medium">Tickets de Support</h5>
                      <p className="text-sm text-gray-500">Gérez vos demandes d'assistance</p>
                      <div className="mt-2 flex items-center">
                        <span className="bg-amber-500 text-white text-xs px-2 py-0.5 rounded-full">2 en attente</span>
                      </div>
                    </div>
                  </div>
                </Link>
                
                <div 
                  className="border rounded-lg p-4 hover:bg-gray-50 transition-colors flex items-center cursor-pointer shadow-sm hover:shadow-md"
                  onClick={() => {
                    // Ouvrir le modal de chat Slack
                    const chatSupportModal = document.getElementById('chat-support-modal');
                    if (chatSupportModal) {
                      (chatSupportModal as any).showModal();
                    }
                  }}
                >
                  <div className="bg-green-100 p-3 rounded-full mr-4">
                    <Headphones className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <h5 className="font-medium">Chat Support</h5>
                    <p className="text-sm text-gray-500">Discutez en direct avec notre équipe</p>
                    <div className="mt-2 flex items-center">
                      <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
                        <span className="mr-1 inline-block h-2 w-2 rounded-full bg-white animate-pulse"></span>
                        Disponible
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Outils de test et démo */}
            <div className="mt-6 border-t border-gray-200 pt-6">
              <h4 className="text-lg font-medium text-gray-900 mb-4">Outils de test</h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Link href="/upload-test">
                  <div className="border rounded-lg p-4 hover:bg-gray-50 transition-colors flex items-center cursor-pointer">
                    <div className="bg-blue-100 p-3 rounded-full mr-4">
                      <Upload className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <h5 className="font-medium">Test d'upload</h5>
                      <p className="text-sm text-gray-500">Tester l'analyse de photos par upload</p>
                    </div>
                  </div>
                </Link>
                
                <Link href="/demo-grading">
                  <div className="border rounded-lg p-4 hover:bg-gray-50 transition-colors flex items-center cursor-pointer">
                    <div className="bg-purple-100 p-3 rounded-full mr-4">
                      <Camera className="h-5 w-5 text-purple-600" />
                    </div>
                    <div>
                      <h5 className="font-medium">Démo de gradation</h5>
                      <p className="text-sm text-gray-500">Tester le système de gradation esthétique</p>
                    </div>
                  </div>
                </Link>
              </div>
            </div>
            
            <div className="mt-8">
              <h4 className="text-lg font-medium text-gray-900">Reprises Récentes</h4>
              <TradeInTable 
                tradeIns={tradeIns?.slice(0, 5) || []} 
                isLoading={isTradeInsLoading} 
              />
              
              {tradeIns && tradeIns.length > 5 && (
                <div className="mt-4 text-right">
                  <Link href="/history">
                    <Button variant="outline">
                      Voir Toutes les Reprises
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
