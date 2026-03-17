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

    // Internal management roles always have access (no subscription needed)
    const internalRoles = ["admin", "mid_admin", "manager", "store_manager", "brand_manager"];
    if (user?.role && internalRoles.includes(user.role)) {
      return;
    }

    // If user is authenticated but has no access (no subscription AND no credits), redirect to plan selection
    // Exception: allow access to subscription-related pages
    const allowedPaths = ["/select-plan", "/subscription/success", "/subscription/cancel"];
    
    if (subscriptionData) {
      console.log(`[SubscriptionProtectedRoute] User access check - role: ${user?.role}, hasAccess: ${subscriptionData.hasAccess}, shopCredits: ${subscriptionData.shopCredits}, hasActiveSubscription: ${subscriptionData.hasActiveSubscription}, location: ${location}`);
      
      if (!allowedPaths.includes(location) && !subscriptionData.hasAccess) {
        console.log(`[SubscriptionProtectedRoute] Redirecting to /select-plan - no access`);
        setLocation("/select-plan");
      }
    }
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

        // Internal management roles always have access
        const internalRoles = ["admin", "mid_admin", "manager", "store_manager", "brand_manager", "global_admin"];
        const isInternalRole = user?.role && internalRoles.includes(user.role);

        // If not authenticated or no access (no subscription AND no credits), show nothing (redirect in useEffect)
        if (!isAuthenticated || (!isInternalRole && subscriptionData && !subscriptionData.hasAccess)) {
          const allowedPaths = ["/select-plan", "/subscription/success", "/subscription/cancel"];
          if (!allowedPaths.includes(location)) {
            return null;
          }
        }

        // Render component
        return <Component />;
      }}
    </Route>
  );
}
