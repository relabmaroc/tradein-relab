import { useAuth } from "./auth-provider";
import { Route, Redirect } from "wouter";
import { Loader2 } from "lucide-react";

interface RoleProtectedRouteProps {
  path: string;
  component: React.ComponentType;
  roles: string[];
}

/**
 * Composant RoleProtectedRoute qui protège les routes nécessitant des rôles spécifiques
 * Si l'utilisateur n'a pas les droits nécessaires, il est redirigé vers la page d'accueil
 */
export function RoleProtectedRoute({ path, component: Component, roles }: RoleProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth();

  return (
    <Route path={path}>
      {() => {
        if (isLoading) {
          return (
            <div className="flex items-center justify-center min-h-screen">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          );
        }

        if (!isAuthenticated) {
          return <Redirect to="/auth" />;
        }

        // Vérifier si l'utilisateur a l'un des rôles autorisés
        if (!roles.includes(user?.role || "")) {
          // Si c'est un global_admin qui essaie d'accéder à /admin, le rediriger vers /global-admin
          if (user?.role === "global_admin" && path === "/admin") {
            return <Redirect to="/global-admin" />;
          }
          return <Redirect to="/dashboard" />;
        }

        return <Component />;
      }}
    </Route>
  );
}