import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Zap, TrendingUp, Crown, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface Plan {
  planId: string;
  displayName: string;
  description: string;
  monthlyPrice: number;
  currency: string;
  limits: {
    maxUsers: string | number;
    maxEvaluationsPerMonth: string | number;
  };
  features: string[];
  permissions: {
    aiAnalysis: boolean;
    repairWorkflow: boolean;
    warehouseManagement: boolean;
    dataWipeProof: boolean;
    advancedReporting: boolean;
    prioritySupport: boolean;
    customBranding: boolean;
    apiAccess: boolean;
  };
  recommended: boolean;
}

export default function Pricing() {
  const [, navigate] = useLocation();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ data: Plan[] }>({
    queryKey: ['/api/public/plans'],
  });

  const plans = data?.data || [];

  const planIcons: Record<string, any> = {
    starter: Zap,
    professional: TrendingUp,
    enterprise: Crown,
  };

  const planColors: Record<string, string> = {
    starter: 'from-blue-500 to-cyan-500',
    professional: 'from-purple-500 to-pink-500',
    enterprise: 'from-amber-500 to-orange-500',
  };

  const handleSelectPlan = (planId: string) => {
    setSelectedPlan(planId);
    navigate(`/auth?plan=${planId}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-12 px-4">
        <div className="container mx-auto max-w-7xl">
          <div className="text-center mb-12">
            <Skeleton className="h-12 w-64 mx-auto mb-4" />
            <Skeleton className="h-6 w-96 mx-auto" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[600px]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 py-12 px-4">
      <div className="container mx-auto max-w-7xl">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Choisissez votre plan
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Des solutions adaptées à chaque besoin, de la startup à l'entreprise
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {plans.map((plan) => {
            const Icon = planIcons[plan.planId] || Zap;
            const gradientColor = planColors[plan.planId] || 'from-gray-500 to-gray-700';

            return (
              <Card
                key={plan.planId}
                className={`relative overflow-hidden transition-all duration-300 hover:shadow-2xl ${
                  plan.recommended ? 'border-2 border-purple-500 scale-105' : 'hover:scale-105'
                }`}
                data-testid={`card-plan-${plan.planId}`}
              >
                {plan.recommended && (
                  <div className="absolute top-0 right-0">
                    <Badge className="rounded-bl-lg rounded-tr-md bg-gradient-to-r from-purple-600 to-pink-600">
                      Recommandé
                    </Badge>
                  </div>
                )}

                <CardHeader className={`bg-gradient-to-r ${gradientColor} text-white pb-8`}>
                  <div className="flex items-center justify-between mb-2">
                    <Icon className="h-8 w-8" />
                    <CardTitle className="text-2xl">{plan.displayName}</CardTitle>
                  </div>
                  <div className="text-4xl font-bold mb-2">
                    {plan.monthlyPrice}€
                    <span className="text-lg font-normal opacity-90">/mois</span>
                  </div>
                  <CardDescription className="text-white/90">
                    {plan.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-6 pb-4">
                  <div className="space-y-3 mb-6">
                    <div className="flex items-center text-sm">
                      <Check className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                      <span>
                        <strong>{plan.limits.maxUsers}</strong> utilisateurs
                      </span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Check className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                      <span>
                        <strong>{plan.limits.maxEvaluationsPerMonth}</strong> évaluations/mois
                      </span>
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <p className="text-sm font-semibold mb-3 text-muted-foreground">Fonctionnalités incluses :</p>
                    <ul className="space-y-2">
                      {plan.features.map((feature, index) => (
                        <li key={index} className="flex items-start text-sm">
                          <Check className="h-4 w-4 text-blue-500 mr-2 mt-0.5 flex-shrink-0" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>

                <CardFooter className="pt-0">
                  <Button
                    onClick={() => handleSelectPlan(plan.planId)}
                    className={`w-full bg-gradient-to-r ${gradientColor} hover:opacity-90 transition-opacity`}
                    size="lg"
                    data-testid={`button-select-${plan.planId}`}
                  >
                    Commencer
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <div className="text-center mt-12">
          <p className="text-sm text-muted-foreground mb-4">
            Tous les plans incluent une période d'essai de 14 jours
          </p>
          <Button variant="outline" onClick={() => navigate('/auth')} data-testid="button-back-to-login">
            Déjà client ? Se connecter
          </Button>
        </div>
      </div>
    </div>
  );
}
