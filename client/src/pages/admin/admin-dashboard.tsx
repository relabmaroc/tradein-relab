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
  X,
  Filter,
  Edit,
  Trash,
  UserCheck,
  UserPlus,
  BadgeCheck
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import StatsCard from "@/components/dashboard/stats-card";
import TradeInTable from "@/components/dashboard/trade-in-table";
import TradeInDetailModal from "@/components/admin/trade-in-detail-modal";
import { UserEditModal } from "@/components/admin/user-edit-modal";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";

export default function AdminDashboard() {
  // Default tab
  const [activeTab, setActiveTab] = useState("overview");
  
  // For trade-in validation modal
  const [selectedTradeInId, setSelectedTradeInId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // For user edit modal
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [, params] = useLocation();
  
  // For status filtering
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  // Get current user
  const { user } = useAuth();
  
  // DEMO MODE: Use mock data instead of API calls
  // Define mock trade-ins data
  const mockTradeIns = [
    {
      id: 1,
      userId: 1,
      deviceType: 'phone',
      deviceModel: 'iPhone 13 Pro',
      deviceCondition: 'Good',
      deviceStorage: '256GB',
      photos: ['screen.jpg', 'back.jpg', 'side_left.jpg', 'side_right.jpg'],
      status: 'pending_review',
      evaluationValue: null,
      evaluationNotes: null,
      deviceDescription: 'iPhone 13 Pro in good condition with minimal scratches on the screen.',
      createdAt: new Date('2025-04-20T10:30:00Z'),
      updatedAt: new Date('2025-04-20T10:30:00Z')
    },
    {
      id: 2,
      userId: 2,
      deviceType: 'phone',
      deviceModel: 'Samsung Galaxy S22',
      deviceCondition: 'Fair',
      deviceStorage: '128GB',
      photos: ['screen.jpg', 'back.jpg', 'side_left.jpg', 'side_right.jpg'],
      status: 'approved',
      evaluationValue: 350,
      evaluationNotes: 'Minor screen damage but fully functional.',
      deviceDescription: 'Samsung Galaxy S22 with some wear and a small crack in the corner of the screen.',
      createdAt: new Date('2025-04-18T14:15:00Z'),
      updatedAt: new Date('2025-04-19T09:45:00Z')
    },
    {
      id: 3,
      userId: 3,
      deviceType: 'tablet',
      deviceModel: 'iPad Pro 12.9 (2021)',
      deviceCondition: 'Excellent',
      deviceStorage: '512GB',
      photos: ['screen.jpg', 'back.jpg', 'side_left.jpg', 'side_right.jpg'],
      status: 'completed',
      evaluationValue: 850,
      evaluationNotes: 'Like new condition. All accessories included.',
      deviceDescription: 'iPad Pro 12.9 inch almost new, with Apple Pencil 2 and Magic Keyboard included.',
      createdAt: new Date('2025-04-15T11:20:00Z'),
      updatedAt: new Date('2025-04-17T16:30:00Z')
    },
    {
      id: 4,
      userId: 1,
      deviceType: 'laptop',
      deviceModel: 'MacBook Air M2',
      deviceCondition: 'Good',
      deviceStorage: '512GB',
      photos: ['screen.jpg', 'keyboard.jpg', 'bottom.jpg', 'side.jpg'],
      status: 'pending',
      evaluationValue: null,
      evaluationNotes: null,
      deviceDescription: 'MacBook Air M2 with minimal use, purchased 8 months ago.',
      createdAt: new Date('2025-04-25T09:10:00Z'),
      updatedAt: new Date('2025-04-25T09:10:00Z')
    },
    {
      id: 5,
      userId: 4,
      deviceType: 'phone',
      deviceModel: 'Google Pixel 7',
      deviceCondition: 'Poor',
      deviceStorage: '128GB',
      photos: ['screen.jpg', 'back.jpg', 'side_left.jpg', 'side_right.jpg'],
      status: 'rejected',
      evaluationValue: 0,
      evaluationNotes: 'Severe screen damage and non-functional camera.',
      deviceDescription: 'Google Pixel 7 with cracked screen and water damage.',
      createdAt: new Date('2025-04-12T17:40:00Z'),
      updatedAt: new Date('2025-04-14T11:25:00Z')
    },
    {
      id: 6,
      userId: 2,
      deviceType: 'phone',
      deviceModel: 'iPhone 12 Mini',
      deviceCondition: 'Good',
      deviceStorage: '64GB',
      photos: ['screen.jpg', 'back.jpg', 'side_left.jpg', 'side_right.jpg'],
      status: 'pending',
      evaluationValue: null,
      evaluationNotes: null,
      deviceDescription: 'iPhone 12 Mini in good condition with screen protector since purchase.',
      createdAt: new Date('2025-04-28T15:20:00Z'),
      updatedAt: new Date('2025-04-28T15:20:00Z')
    }
  ];

  // Define mock users data
  const mockUsers = [
    {
      id: 1,
      username: 'admin',
      email: 'admin@example.com',
      role: 'admin',
      needsValidation: false,
      createdAt: new Date('2025-01-01T00:00:00Z')
    },
    {
      id: 2,
      username: 'reviewer',
      email: 'reviewer@example.com',
      role: 'mid_admin',
      needsValidation: false,
      createdAt: new Date('2025-01-10T00:00:00Z')
    },
    {
      id: 3,
      username: 'john.doe',
      email: 'john.doe@example.com',
      role: 'user',
      needsValidation: true,
      createdAt: new Date('2025-02-05T00:00:00Z')
    },
    {
      id: 4,
      username: 'jane.smith',
      email: 'jane.smith@example.com',
      role: 'user',
      needsValidation: false,
      createdAt: new Date('2025-03-12T00:00:00Z')
    }
  ];

  // Mock loading states
  const isTradeInsLoading = false;
  const isUsersLoading = false;
  
  // Use mock data instead of API queries
  const tradeIns = mockTradeIns;
  const users = mockUsers;
  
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
      pendingReview: 0,
      approved: 0,
      rejected: 0,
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
        
        {/* User Edit Modal */}
        <UserEditModal
          userId={selectedUserId}
          isOpen={isUserModalOpen}
          onClose={() => setIsUserModalOpen(false)}
        />
        
        <Tabs 
          defaultValue="overview" 
          value={activeTab} 
          onValueChange={setActiveTab}
          className="mt-6"
        >
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:grid-cols-5">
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
            <TabsTrigger value="pricing" className="flex items-center space-x-2">
              <DollarSign className="h-4 w-4" />
              <span>Pricing</span>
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
                value={stats.pending + stats.pendingReview}
                icon={Clock}
                iconBgColor="bg-yellow-500"
                footerText={`${stats.pendingReview} awaiting admin review`}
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
              <CardHeader className="px-6 flex flex-row items-center justify-between">
                <CardTitle>Pending Trade-In Validations</CardTitle>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">Status:</p>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Pending</SelectItem>
                        <SelectItem value="pending">Done Estimations</SelectItem>
                        <SelectItem value="pending_review">Admin Review Required</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {statusFilter !== "all" && (
                    <Button variant="outline" size="sm" onClick={() => setStatusFilter("all")}>
                      <X className="h-4 w-4 mr-2" />
                      Clear Filter
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {statusFilter === "all" ? (
                  <TradeInTable 
                    tradeIns={tradeIns?.filter(item => item.status === 'pending' || item.status === 'pending_review') || []} 
                    isLoading={isTradeInsLoading}
                    isAdmin={true}
                    showActions={true}
                    onValidateClick={handleTradeInClick}
                  />
                ) : (
                  <TradeInTable 
                    tradeIns={tradeIns?.filter(item => item.status === statusFilter) || []} 
                    isLoading={isTradeInsLoading}
                    isAdmin={true}
                    showActions={true}
                    onValidateClick={handleTradeInClick}
                  />
                )}
                
                {statusFilter === "pending_review" && tradeIns?.filter(item => item.status === 'pending_review').length > 0 && (
                  <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-md">
                    <div className="flex items-start">
                      <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 mr-2" />
                      <div>
                        <h4 className="text-sm font-medium text-amber-800">Admin Review Required</h4>
                        <p className="text-sm text-amber-700 mt-1">
                          These trade-ins were submitted with the admin validation option and require your review.
                          Please carefully validate the device information and photos before approving.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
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
          
          {/* Pricing Tab */}
          <TabsContent value="pricing" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="px-6">
                <CardTitle className="flex items-center">
                  <DollarSign className="h-5 w-5 mr-2" />
                  Gestion des prix
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PriceSettingsPanel />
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
                            <th className="p-2 font-medium">Needs Validation</th>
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
                                {user.needsValidation ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-amber-100 text-amber-800">
                                    <BadgeCheck className="h-3 w-3 mr-1" />
                                    Oui
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-800">
                                    <X className="h-3 w-3 mr-1" />
                                    Non
                                  </span>
                                )}
                              </td>
                              <td className="p-2">
                                {new Date(user.createdAt).toLocaleDateString()}
                              </td>
                              <td className="p-2">
                                <div className="flex space-x-2">
                                  <Button 
                                    variant="outline" 
                                    size="sm"
                                    onClick={() => {
                                      setSelectedUserId(user.id);
                                      setIsUserModalOpen(true);
                                    }}
                                  >
                                    <Edit className="h-3 w-3 mr-1" />
                                    Edit
                                  </Button>
                                  <Button variant="destructive" size="sm">
                                    <Trash className="h-3 w-3 mr-1" />
                                    Delete
                                  </Button>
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