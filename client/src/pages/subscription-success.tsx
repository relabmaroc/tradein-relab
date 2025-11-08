import { useEffect } from "react";
import { useLocation } from "wouter";
import { CheckCircle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SubscriptionSuccess() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    // Redirection automatique après 5 secondes
    const timer = setTimeout(() => {
      setLocation("/");
    }, 5000);

    return () => clearTimeout(timer);
  }, [setLocation]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 flex items-center justify-center px-4">
      <Card className="max-w-md w-full" data-testid="card-success">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <CheckCircle className="h-16 w-16 text-green-500" data-testid="icon-success" />
          </div>
          <CardTitle className="text-2xl" data-testid="text-title">
            Paiement réussi !
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 text-center">
          <p className="text-muted-foreground" data-testid="text-message">
            Votre abonnement a été activé avec succès. Vous pouvez maintenant profiter de toutes les fonctionnalités de votre plan.
          </p>

          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span data-testid="text-redirect">Redirection automatique dans quelques secondes...</span>
          </div>

          <Button
            className="w-full"
            onClick={() => setLocation("/")}
            data-testid="button-continue"
          >
            Accéder à l'application
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
