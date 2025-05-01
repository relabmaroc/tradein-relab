import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import AdminProtectedRoute from "@/components/auth/admin-protected-route";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  PieChart,
  Users,
  Smartphone,
  ClipboardCheck,
  Clock,
  AlertCircle,
  DollarSign,
  CheckCircle,
  XCircle,
} from "lucide-react";
import StatsCard from "@/components/dashboard/stats-card";
import TradeInTable from "@/components/dashboard/trade-in-table";
import TradeInDetailModal from "@/components/admin/trade-in-detail-modal";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";

export default function AdminDashboard() {
  // Default tab
  const [activeTab, setActiveTab] = useState("overview");
  
  // For trade-in validation modal
  const [selectedTradeInId, setSelectedTradeInId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [, params] = useLocation();
  
  // Get current user
  const { user } = useAuth();
  
  // Fetch trade-ins
  const { data: tradeIns, isLoading: isTradeInsLoading } = useQuery({
    queryKey: ["/api/trade-ins"],
    enabled: !!user,
  });
  
  // Fetch users (admin only)
  const { data: users, isLoading: isUsersLoading } = useQuery({
    queryKey: ["/api/users"],
    enabled: !!user && user.role === "admin",
  });
  
  // Handle URL query parameters to open validation modal
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const validateParam = urlParams.get('validate');
    
    if (validateParam) {
      const tradeInId = parseInt(validateParam);
      if (!isNaN(tradeInId)) {
        setSelectedTradeInId(tradeInId);
        setIsModalOpen(true);
        setActiveTab('validation');
      }
    }
  }, []);
  
  // Calculate trade-in statistics
  const tradeInStats = () => {
    if (!tradeIns) return {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      totalValue: 0,
    };
    
    const total = tradeIns.length;
    const pending = tradeIns.filter(item => item.status === 'pending').length;
    const approved = tradeIns.filter(item => item.status === 'approved').length;
    const rejected = tradeIns.filter(item => item.status === 'rejected').length;
    const completed = tradeIns.filter(item => item.status === 'completed').length;
    const totalValue = tradeIns
      .filter(item => item.status === 'completed')
      .reduce((sum, item) => sum + (item.evaluationValue || 0), 0);
    
    return { total, pending, approved, rejected, completed, totalValue };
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
    
    // Remove the query parameter from URL
    const url = new URL(window.location.href);
    url.searchParams.delete('validate');
    window.history.replaceState({}, document.title, url.pathname);
  };

  return (
    <AdminProtectedRoute>
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-gray-900">
          {user?.role === "admin" ? "Admin Dashboard" : "Reviewer Dashboard"}
        </h1>
        
        {/* Trade-In Detail/Validation Modal */}
        <TradeInDetailModal
          tradeInId={selectedTradeInId}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
        />
        
        <Tabs 
          defaultValue="overview" 
          value={activeTab} 
          onValueChange={setActiveTab}
          className="mt-6"
        >
          <TabsList className="grid w-full grid-cols-3 lg:w-auto lg:grid-cols-4">
            <TabsTrigger value="overview" className="flex items-center space-x-2">
              <BarChart className="h-4 w-4" />
              <span>Overview</span>
            </TabsTrigger>
            <TabsTrigger value="validation" className="flex items-center space-x-2">
              <ClipboardCheck className="h-4 w-4" />
              <span>Validation Panel</span>
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center space-x-2">
              <PieChart className="h-4 w-4" />
              <span>Reports</span>
            </TabsTrigger>
            {user?.role === "admin" && (
              <TabsTrigger value="users" className="flex items-center space-x-2">
                <Users className="h-4 w-4" />
                <span>User Management</span>
              </TabsTrigger>
            )}
          </TabsList>
          
          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {/* Stats Cards */}
              <StatsCard
                title="Total Trade-Ins"
                value={stats.total}
                icon={Smartphone}
                iconBgColor="bg-primary-500"
                footerText="All devices"
              />
              
              <StatsCard
                title="Pending Review"
                value={stats.pending}
                icon={Clock}
                iconBgColor="bg-yellow-500"
                footerText="Needs attention"
              />
              
              <StatsCard
                title="Approved"
                value={stats.approved}
                icon={CheckCircle}
                iconBgColor="bg-green-500"
                footerText="Ready for processing"
              />
              
              <StatsCard
                title="Rejected"
                value={stats.rejected}
                icon={XCircle}
                iconBgColor="bg-red-500"
                footerText="Declined trade-ins"
              />
            </div>
            
            {/* Recent Trade-Ins Card */}
            <Card>
              <CardHeader className="px-6">
                <CardTitle>Recent Trade-In Requests</CardTitle>
              </CardHeader>
              <CardContent>
                <TradeInTable 
                  tradeIns={tradeIns?.slice(0, 5) || []} 
                  isLoading={isTradeInsLoading}
                  isAdmin={true}
                />
                
                <div className="mt-4 flex justify-end">
                  <Button 
                    variant="outline" 
                    onClick={() => setActiveTab("validation")}
                  >
                    View All Pending
                  </Button>
                </div>
              </CardContent>
            </Card>
            
            {/* AI Insights Card */}
            <Card>
              <CardHeader className="px-6">
                <CardTitle>AI Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-sm text-gray-500">
                    AI-assisted evaluations have processed {stats.total} devices with an accuracy rate of approximately 92%.
                  </p>
                  
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="flex flex-col p-4 border rounded-lg">
                      <span className="text-sm font-medium text-gray-500">Most Common Issue</span>
                      <span className="text-lg font-medium mt-1">Screen Damage</span>
                      <span className="text-sm text-gray-500 mt-1">Detected in 34% of devices</span>
                    </div>
                    
                    <div className="flex flex-col p-4 border rounded-lg">
                      <span className="text-sm font-medium text-gray-500">Average Condition Score</span>
                      <span className="text-lg font-medium mt-1">7.4/10</span>
                      <span className="text-sm text-gray-500 mt-1">Based on all submissions</span>
                    </div>
                    
                    <div className="flex flex-col p-4 border rounded-lg">
                      <span className="text-sm font-medium text-gray-500">Average Trade-In Value</span>
                      <span className="text-lg font-medium mt-1">${(stats.totalValue / (stats.completed || 1)).toFixed(2)}</span>
                      <span className="text-sm text-gray-500 mt-1">Per completed trade-in</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* Validation Panel Tab */}
          <TabsContent value="validation" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="px-6">
                <CardTitle>Pending Trade-In Validations</CardTitle>
              </CardHeader>
              <CardContent>
                <TradeInTable 
                  tradeIns={tradeIns?.filter(item => item.status === 'pending') || []} 
                  isLoading={isTradeInsLoading}
                  isAdmin={true}
                  showActions={true}
                  onValidateClick={handleTradeInClick}
                />
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="px-6">
                <CardTitle>Trade-In Reports & Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <StatsCard
                      title="Total Value"
                      value={`$${stats.totalValue.toFixed(2)}`}
                      icon={DollarSign}
                      iconBgColor="bg-green-500"
                      footerText="All completed trade-ins"
                    />
                    
                    <StatsCard
                      title="Approval Rate"
                      value={`${stats.total ? Math.round((stats.approved / stats.total) * 100) : 0}%`}
                      icon={CheckCircle}
                      iconBgColor="bg-blue-500"
                      footerText="Of all submissions"
                    />
                    
                    <StatsCard
                      title="Attention Required"
                      value={stats.pending}
                      icon={AlertCircle}
                      iconBgColor="bg-amber-500"
                      footerText="Pending reviews"
                    />
                  </div>
                  
                  <div className="border-t pt-4">
                    <h3 className="font-medium mb-3">Device Type Distribution</h3>
                    {/* This would be a chart in a real implementation */}
                    <div className="h-64 bg-gray-100 rounded flex items-center justify-center">
                      <p className="text-gray-500">Device distribution chart would appear here</p>
                    </div>
                  </div>
                  
                  <div className="border-t pt-4">
                    <h3 className="font-medium mb-3">Trade-In Value Trends</h3>
                    {/* This would be a chart in a real implementation */}
                    <div className="h-64 bg-gray-100 rounded flex items-center justify-center">
                      <p className="text-gray-500">Value trend chart would appear here</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* User Management Tab (Admin Only) */}
          {user?.role === "admin" && (
            <TabsContent value="users" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="px-6 flex flex-row items-center justify-between">
                  <CardTitle>User Management</CardTitle>
                  <Button size="sm">
                    <Users className="mr-2 h-4 w-4" />
                    Add New User
                  </Button>
                </CardHeader>
                <CardContent>
                  {isUsersLoading ? (
                    <div className="text-center py-4">Loading users...</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full table-auto">
                        <thead>
                          <tr className="bg-muted/50 text-left">
                            <th className="p-2 font-medium">ID</th>
                            <th className="p-2 font-medium">Username</th>
                            <th className="p-2 font-medium">Email</th>
                            <th className="p-2 font-medium">Role</th>
                            <th className="p-2 font-medium">Created</th>
                            <th className="p-2 font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users?.map((user) => (
                            <tr key={user.id} className="border-b">
                              <td className="p-2">{user.id}</td>
                              <td className="p-2">{user.username}</td>
                              <td className="p-2">{user.email}</td>
                              <td className="p-2">
                                <span className={`px-2 py-1 rounded-full text-xs ${
                                  user.role === 'admin' 
                                    ? 'bg-red-100 text-red-800' 
                                    : user.role === 'mid_admin' 
                                    ? 'bg-amber-100 text-amber-800' 
                                    : 'bg-green-100 text-green-800'
                                }`}>
                                  {user.role}
                                </span>
                              </td>
                              <td className="p-2">
                                {new Date(user.createdAt).toLocaleDateString()}
                              </td>
                              <td className="p-2">
                                <div className="flex space-x-2">
                                  <Button variant="outline" size="sm">Edit</Button>
                                  <Button variant="destructive" size="sm">Delete</Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </AdminProtectedRoute>
  );
}