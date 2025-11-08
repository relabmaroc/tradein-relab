import { useLocation } from "wouter";
import { XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SubscriptionCancel() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 flex items-center justify-center px-4">
      <Card className="max-w-md w-full" data-testid="card-cancel">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <XCircle className="h-16 w-16 text-orange-500" data-testid="icon-cancel" />
          </div>
          <CardTitle className="text-2xl" data-testid="text-title">
            Paiement annulé
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 text-center">
          <p className="text-muted-foreground" data-testid="text-message">
            Vous avez annulé le processus de paiement. Aucun montant n'a été débité de votre compte.
          </p>

          <div className="space-y-3">
            <Button
              className="w-full"
              onClick={() => setLocation("/select-plan")}
              data-testid="button-retry"
            >
              Choisir un autre plan
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setLocation("/")}
              data-testid="button-back"
            >
              Retour à l'accueil
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
