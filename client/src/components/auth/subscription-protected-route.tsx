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
    // Wait for both auth and subscription to load
    if (authLoading || subLoading) return;

    // If not authenticated, redirect to auth
    if (!isAuthenticated) {
      setLocation("/auth");
      return;
    }

    // If user is global_admin, redirect to global-admin (no dashboard access)
    if (user?.role === "global_admin") {
      setLocation("/global-admin");
      return;
    }

    // All authenticated roles always have access (no subscription check)
    return;
  }, [isAuthenticated, authLoading, subLoading, subscriptionData, setLocation, location, user?.role]);

  return (
    <Route path={path}>
      {() => {
        // Show loading state while checking auth or subscription
        if (authLoading || subLoading) {
          return (
            <div className="flex items-center justify-center min-h-screen">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          );
        }

        // If not authenticated, show nothing (redirect in useEffect)
        if (!isAuthenticated) return null;

        // All authenticated users can access the dashboard
        return <Component />;
      }}
    </Route>
  );
}
