import { useEffect } from "react";
import { useLocation, Route } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import { Loader2 } from "lucide-react";

interface SubscriptionResponse {
  subscription: any | null;
  hasActiveSubscription: boolean;
  shopCredits: number;
  hasAccess: boolean;
}

interface SubscriptionProtectedRouteProps {
  path: string;
  component: React.ComponentType<any>;
}

export function SubscriptionProtectedRoute({
  path,
  component: Component,
}: SubscriptionProtectedRouteProps) {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [location, setLocation] = useLocation();

  const { data: subscriptionData, isLoading: subLoading } = useQuery<SubscriptionResponse>({
    queryKey: ["/api/user/subscription"],
    enabled: isAuthenticated && !!user,
    retry: false,
  });

  useEffect(() => {
    if (authLoading || subLoading) return;

    if (!isAuthenticated) {
      setLocation("/auth");
      return;
    }

    if (user?.role === "global_admin") {
      setLocation("/global-admin");
      return;
    }

    // manager and store_manager only have access to reporting
    if (user?.role === "manager" || user?.role === "store_manager") {
      setLocation("/manager/reporting");
      return;
    }
  }, [isAuthenticated, authLoading, subLoading, subscriptionData, setLocation, location, user?.role]);

  return (
    <Route path={path}>
      {() => {
        if (authLoading || subLoading) {
          return (
            <div className="flex items-center justify-center min-h-screen">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          );
        }

        if (!isAuthenticated) return null;

        if (user?.role === "manager" || user?.role === "store_manager") return null;

        return <Component />;
      }}
    </Route>
  );
}
