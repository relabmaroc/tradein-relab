import { ReactNode, useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";

interface AdminProtectedRouteProps {
  children: ReactNode;
}

export default function AdminProtectedRoute({ children }: AdminProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/");
    } else if (!isLoading && isAuthenticated && user && user.role !== "admin" && user.role !== "mid_admin" && user.role !== "validation_admin") {
      setLocation("/dashboard");
    }
  }, [isLoading, isAuthenticated, user, setLocation]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <Loader2 className="h-10 w-10 animate-spin text-primary-600 mb-4" />
        <p className="text-gray-600">Vérification de vos autorisations...</p>
      </div>
    );
  }

  if (!isAuthenticated || (user && user.role !== "admin" && user.role !== "mid_admin" && user.role !== "validation_admin")) {
    return null;
  }

  return <>{children}</>;
}