import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { Redirect, Route } from "wouter";

interface RoleProtectedRouteProps {
  path: string;
  component: () => React.JSX.Element;
  allowedRoles: string[];
}

export function RoleProtectedRoute({
  path,
  component: Component,
  allowedRoles,
}: RoleProtectedRouteProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Route path={path}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </Route>
    );
  }

  // Si l'utilisateur n'est pas connecté, redirigez vers la page de connexion
  if (!user) {
    return (
      <Route path={path}>
        <Redirect to="/auth" />
      </Route>
    );
  }

  // Si l'utilisateur n'a pas le rôle requis, redirigez vers le tableau de bord standard
  if (!allowedRoles.includes(user.role)) {
    return (
      <Route path={path}>
        <Redirect to="/dashboard" />
      </Route>
    );
  }

  return <Route path={path} component={Component} />;
}