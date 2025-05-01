import { useAuth } from "./auth-provider";
import { Route, Redirect } from "wouter";
import { Loader2 } from "lucide-react";

interface RoleProtectedRouteProps {
  path: string;
  component: () => React.JSX.Element;
  allowedRoles: string[];
}

export function RoleProtectedRoute({ 
  path, 
  component: Component, 
  allowedRoles 
}: RoleProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth();

  // Si les données sont en cours de chargement, afficher un loader
  if (isLoading) {
    return (
      <Route path={path}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </Route>
    );
  }

  // Si l'utilisateur n'est pas connecté, rediriger vers la page d'authentification
  if (!user) {
    return (
      <Route path={path}>
        <Redirect to="/auth" />
      </Route>
    );
  }

  // Si l'utilisateur n'a pas le rôle requis, rediriger vers la page d'accueil
  if (!allowedRoles.includes(user.role)) {
    return (
      <Route path={path}>
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
          <h1 className="text-2xl font-bold text-red-600 mb-2">Accès non autorisé</h1>
          <p className="text-gray-600 mb-4 text-center">
            Vous n'avez pas les autorisations nécessaires pour accéder à cette page.
          </p>
          <button 
            className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-600"
            onClick={() => window.history.back()}
          >
            Retour
          </button>
        </div>
      </Route>
    );
  }

  // Si l'utilisateur a le rôle requis, afficher le composant
  return <Route path={path} component={Component} />
}