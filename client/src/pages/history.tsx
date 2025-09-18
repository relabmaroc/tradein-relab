import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import TradeInTable from "@/components/dashboard/trade-in-table";
import { useEffect, useState } from "react";

export default function History() {
  const { isAuthenticated, openLoginModal } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to view your trade-in history.",
      });
      openLoginModal();
      navigate("/");
    }
  }, [isAuthenticated]);

  // Fetch trade-ins for the current user
  const { data: tradeIns, isLoading } = useQuery({
    queryKey: ["/api/trade-ins"],
    enabled: isAuthenticated,
  });

  // Filter trade-ins based on status
  const filteredTradeIns = tradeIns 
    ? statusFilter === 'all' 
      ? tradeIns 
      : tradeIns.filter(item => item.status === statusFilter)
    : [];

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900">Trade-In History</h1>
      
      <div className="mt-6">
        <Card>
          <CardHeader className="px-4 py-5 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
              <div>
                <CardTitle className="text-lg leading-6 font-medium text-gray-900">All Trade-Ins</CardTitle>
                <p className="mt-1 max-w-2xl text-sm text-gray-500">
                  View and manage all your trade-in submissions.
                </p>
              </div>
              
              <div className="mt-4 sm:mt-0">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="mt-1 block pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="completed">Completed</option>
                  <option value="signed">Signed</option>
                </select>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="border-t border-gray-200 px-4 py-5 sm:p-6">
            <TradeInTable tradeIns={filteredTradeIns} isLoading={isLoading} />
            
            {!isLoading && filteredTradeIns.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-500">
                  {statusFilter === 'all' 
                    ? "You don't have any trade-ins yet." 
                    : `You don't have any ${statusFilter} trade-ins.`}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
