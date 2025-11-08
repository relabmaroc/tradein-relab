import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const plans = [
  {
    id: "starter",
    name: "Starter",
    price: 49,
    description: "Parfait pour les petites boutiques",
    features: [
      "50 crédits/mois",
      "1 boutique",
      "Support par email",
      "Analyses de base",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    price: 99,
    description: "Idéal pour les boutiques en croissance",
    popular: true,
    features: [
      "150 crédits/mois",
      "3 boutiques",
      "Support prioritaire",
      "Analyses avancées",
      "Marque personnalisée",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 249,
    description: "Pour les grandes organisations",
    features: [
      "500 crédits/mois",
      "Boutiques illimitées",
      "Support dédié 24/7",
      "Analyses complètes",
      "Marque personnalisée",
      "Accès API",
    ],
  },
];

export default function SelectPlan() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);

  const handleSelectPlan = async (planId: string) => {
    setLoading(planId);
    
    try {
      const response = await apiRequest("POST", "/api/billing/checkout", { plan: planId });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || data.error || "Impossible de démarrer le processus de paiement");
      }
      
      const data = await response.json();

      if (!data.url) {
        throw new Error("URL de paiement non reçue. Veuillez réessayer.");
      }
      
      // Redirection vers Stripe Checkout
      window.location.href = data.url;
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de démarrer le processus de paiement",
        variant: "destructive",
      });
    } finally {
      // Toujours réactiver les boutons en cas d'erreur (la redirection empêche l'exécution si succès)
      setLoading(null);
    }
  };

  // Super admin n'a pas besoin de souscrire à un abonnement
  if (user?.role === "global_admin") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 py-12 px-4">
        <div className="max-w-3xl mx-auto">
          <Card className="border-primary">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Administration Globale</CardTitle>
              <CardDescription>
                En tant qu'administrateur global, vous n'avez pas besoin de souscrire à un abonnement
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center space-y-4">
              <p className="text-muted-foreground">
                Vous avez un accès complet à la plateforme pour gérer les boutiques et les abonnements.
              </p>
              <Button 
                onClick={() => window.location.href = "/global-admin"}
                data-testid="button-goto-dashboard"
              >
                Accéder au tableau de bord
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4" data-testid="text-title">
            Bienvenue {user?.username} !
          </h1>
          <p className="text-xl text-muted-foreground mb-2" data-testid="text-subtitle">
            Choisissez votre formule d'abonnement
          </p>
          <p className="text-sm text-muted-foreground" data-testid="text-description">
            Vous pouvez changer de formule à tout moment
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={`relative ${
                plan.popular
                  ? "border-primary shadow-lg scale-105"
                  : "border-border"
              }`}
              data-testid={`card-plan-${plan.id}`}
            >
              {plan.popular && (
                <Badge
                  className="absolute -top-3 left-1/2 -translate-x-1/2"
                  data-testid="badge-popular"
                >
                  Plus populaire
                </Badge>
              )}
              
              <CardHeader>
                <CardTitle data-testid={`text-plan-name-${plan.id}`}>
                  {plan.name}
                </CardTitle>
                <CardDescription data-testid={`text-plan-description-${plan.id}`}>
                  {plan.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-6">
                <div className="text-center">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-4xl font-bold" data-testid={`text-plan-price-${plan.id}`}>
                      {plan.price}€
                    </span>
                    <span className="text-muted-foreground">/mois</span>
                  </div>
                </div>

                <ul className="space-y-3">
                  {plan.features.map((feature, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2"
                      data-testid={`text-plan-feature-${plan.id}-${index}`}
                    >
                      <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter>
                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                  onClick={() => handleSelectPlan(plan.id)}
                  disabled={loading !== null}
                  data-testid={`button-select-${plan.id}`}
                >
                  {loading === plan.id ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Redirection...
                    </>
                  ) : (
                    "Choisir ce plan"
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center">
          <p className="text-sm text-muted-foreground" data-testid="text-footer">
            Paiement sécurisé par Stripe • Annulation possible à tout moment
          </p>
        </div>
      </div>
    </div>
  );
}
