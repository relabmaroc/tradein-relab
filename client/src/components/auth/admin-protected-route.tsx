import { ReactNode, useEffect } from "react";
import { useAuth } from "./auth-provider";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";

type AdminProtectedRouteProps = {
  children: ReactNode;
  allowedRoles?: string[];
};

export default function AdminProtectedRoute({ 
  children,
  allowedRoles = ['admin', 'mid_admin'] 
}: AdminProtectedRouteProps) {
  const { user, isAuthenticated, isLoading, openLoginModal } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  // Verify authentication and authorization
  useEffect(() => {
    // If still loading, wait
    if (isLoading) return;
    
    // If not authenticated, redirect to login
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to access the admin area.",
        variant: "destructive",
      });
      openLoginModal();
      navigate("/");
      return;
    }
    
    // Check role authorization
    if (user && !allowedRoles.includes(user.role)) {
      toast({
        title: "Access denied",
        description: "You don't have permission to access this area.",
        variant: "destructive",
      });
      navigate("/dashboard");
    }
  }, [isAuthenticated, user, isLoading]);

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If not authenticated or not authorized, don't render children
  if (!isAuthenticated || (user && !allowedRoles.includes(user.role))) {
    return null;
  }

  // User is authenticated and authorized, render children
  return <>{children}</>;
}