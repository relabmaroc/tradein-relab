import { useState, useEffect } from "react";
import { AlertCircle } from "lucide-react";
import TestConfigurationPanel from "@/components/admin/test-configuration-panel";
import EnabledTestsDisplay from "@/components/evaluation/enabled-tests-display";
import WorkflowStepsPanel from "@/components/admin/workflow-steps-panel";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";


// Composant simple pour gérer les erreurs dans les composants enfants
function ErrorBoundary({ children, onError }: { children: React.ReactNode, onError: (error: Error) => void }) {
  const [hasError, setHasError] = useState(false);
  
  // Utilisation d'un effet pour simuler un ErrorBoundary dans un composant fonctionnel
  useEffect(() => {
    const errorHandler = (event: ErrorEvent) => {
      event.preventDefault();
      setHasError(true);
      if (onError) onError(event.error);
    };
    
    window.addEventListener('error', errorHandler);
    return () => window.removeEventListener('error', errorHandler);
  }, [onError]);
  
  if (hasError) {
    return (
      <div className="p-4 border border-red-200 rounded-md bg-red-50">
        <h3 className="text-lg font-medium text-red-800">Un problème est survenu</h3>
        <p className="text-red-600">Nous essayons de résoudre ce problème. Essayez de rafraîchir la page.</p>
      </div>
    );
  }
  
  return <>{children}</>;
}

export default function MidAdminDashboard() {
  // État pour gérer les erreurs
  const [error, setError] = useState<string | null>(null);

  // Gestionnaire d'erreur
  const handleError = (error: Error) => {
    console.error("Erreur dans le tableau de bord:", error);
    setError(`Une erreur est survenue: ${error.message}`);
  };

  return (
    <div className="container mx-auto py-6">
      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>
            {error}
            <Button 
              variant="outline" 
              size="sm" 
              className="ml-4" 
              onClick={() => {
                setError(null);
                window.location.reload();
              }}
            >
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      )}
      
      <div className="mb-8 flex flex-col space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Configuration du système</h1>
        <p className="text-gray-500">
          Configurez les étapes du workflow et les tests disponibles pour l'évaluation des appareils
        </p>
      </div>

      <div className="space-y-8">
        {/* Configuration des étapes du workflow */}
        <ErrorBoundary onError={handleError}>
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">Étapes du workflow</h2>
            <WorkflowStepsPanel />
          </div>
        </ErrorBoundary>

        {/* Configuration des tests */}
        <ErrorBoundary onError={handleError}>
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">Configuration des tests</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <TestConfigurationPanel />
              </div>
              <div className="md:col-span-1">
                <EnabledTestsDisplay 
                  title="Tests actuellement activés" 
                  description="Ces tests seront visibles par les clients"
                  compact={true}
                />
              </div>
            </div>
          </div>
        </ErrorBoundary>
      </div>
    </div>
  );
}

