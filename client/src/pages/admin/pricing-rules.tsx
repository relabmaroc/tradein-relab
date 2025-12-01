import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Settings, 
  Save, 
  AlertCircle, 
  CheckCircle, 
  Percent,
  Euro
} from "lucide-react";
import {
  Alert,
  AlertDescription,
} from "@/components/ui/alert";

interface CosmeticGradeRule {
  grade: string;
  screenDiscount: number;
  caseDiscount: number;
  description: string;
}

interface FunctionalGradeRule {
  grade: string;
  discount: number;
  description: string;
}

interface RepairCostRule {
  component: string;
  cost: number;
  description: string;
}

interface RepairThreshold {
  component: string;
  threshold: number;
  description: string;
}

export default function PricingRules() {
  const { toast } = useToast();
  
  // États pour les modifications locales
  const [cosmeticRules, setCosmeticRules] = useState<CosmeticGradeRule[]>([
    { grade: "A", screenDiscount: 0, caseDiscount: 0, description: "Parfait état" },
    { grade: "B", screenDiscount: 8, caseDiscount: 8, description: "Très bon état" },
    { grade: "C", screenDiscount: 18, caseDiscount: 18, description: "Bon état" },
    { grade: "D", screenDiscount: 35, caseDiscount: 35, description: "État acceptable" }
  ]);

  const [functionalRules, setFunctionalRules] = useState<FunctionalGradeRule[]>([
    { grade: "B", discount: 15, description: "Problème mineur" },
    { grade: "C", discount: 30, description: "Problème modéré" },
    { grade: "D", discount: 50, description: "Problème important" },
    { grade: "E", discount: 70, description: "Problème majeur" }
  ]);

  const [repairThresholds, setRepairThresholds] = useState<RepairThreshold[]>([
    { component: "Écran", threshold: 60, description: "Points minimum pour éviter la réparation" },
    { component: "Dos", threshold: 70, description: "Points minimum pour éviter la réparation" }
  ]);

  const [repairCosts, setRepairCosts] = useState<RepairCostRule[]>([
    { component: "screen", cost: 280, description: "Réparation écran iPhone 13 Pro" },
    { component: "battery", cost: 89, description: "Remplacement batterie" },
    { component: "back_glass", cost: 150, description: "Réparation vitre arrière" },
    { component: "camera", cost: 120, description: "Réparation caméra" },
    { component: "speaker", cost: 60, description: "Réparation haut-parleur" }
  ]);

  const [batteryDiscountRate, setBatteryDiscountRate] = useState<number>(0.7);

  // Query pour charger les règles
  const { data: pricingRules } = useQuery({
    queryKey: ["/api/admin/pricing-rules"],
    staleTime: Infinity,
  });

  // Charger les valeurs depuis l'API au montage
  useEffect(() => {
    if (pricingRules?.batteryDiscountRate) {
      setBatteryDiscountRate(pricingRules.batteryDiscountRate);
    }
  }, [pricingRules?.batteryDiscountRate]);

  // Mutation pour sauvegarder les règles
  const saveRulesMutation = useMutation({
    mutationFn: async (rules: {
      cosmetic: CosmeticGradeRule[];
      functional: FunctionalGradeRule[];
      thresholds: RepairThreshold[];
      repairs: RepairCostRule[];
      batteryDiscountRate: number;
    }) => {
      return await apiRequest('/api/admin/pricing-rules', {
        method: 'PUT',
        body: JSON.stringify(rules)
      });
    },
    onSuccess: () => {
      toast({
        title: "Règles sauvegardées",
        description: "Les règles de pricing ont été mises à jour avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing-rules"] });
    },
    onError: (error) => {
      toast({
        title: "Erreur de sauvegarde",
        description: error instanceof Error ? error.message : "Erreur lors de la sauvegarde",
        variant: "destructive"
      });
    }
  });

  const handleSaveRules = () => {
    saveRulesMutation.mutate({
      cosmetic: cosmeticRules,
      functional: functionalRules,
      thresholds: repairThresholds,
      repairs: repairCosts,
      batteryDiscountRate: batteryDiscountRate
    });
  };

  const updateCosmeticRule = (index: number, field: keyof CosmeticGradeRule, value: number | string) => {
    const newRules = [...cosmeticRules];
    (newRules[index] as any)[field] = value;
    setCosmeticRules(newRules);
  };

  const updateFunctionalRule = (index: number, field: keyof FunctionalGradeRule, value: number | string) => {
    const newRules = [...functionalRules];
    (newRules[index] as any)[field] = value;
    setFunctionalRules(newRules);
  };

  const updateRepairThreshold = (index: number, field: keyof RepairThreshold, value: number | string) => {
    const newRules = [...repairThresholds];
    (newRules[index] as any)[field] = value;
    setRepairThresholds(newRules);
  };

  const updateRepairCost = (index: number, field: keyof RepairCostRule, value: number | string) => {
    const newRules = [...repairCosts];
    (newRules[index] as any)[field] = value;
    setRepairCosts(newRules);
  };

  return (
    <div className="container mx-auto py-6 space-y-6" data-testid="pricing-rules-page">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Règles de Pricing</h1>
          <p className="text-muted-foreground">
            Configuration simple des règles de calcul de prix pour les appareils
          </p>
        </div>
        <Button 
          onClick={handleSaveRules}
          disabled={saveRulesMutation.isPending}
          className="flex items-center gap-2"
          data-testid="button-save-rules"
        >
          <Save className="h-4 w-4" />
          {saveRulesMutation.isPending ? "Sauvegarde..." : "Sauvegarder"}
        </Button>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Ces règles sont utilisées par le système SimplePriceService pour calculer automatiquement 
          les prix des appareils selon leur état cosmétique et fonctionnel.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6">
        {/* Configuration de la décote batterie */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              🔋 Décote Batterie
            </CardTitle>
            <CardDescription>
              Pourcentage de décote par % manquant de batterie (ex: 0.7% par % manquant)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="battery-discount" className="text-base">Taux de décote (%)</Label>
              <Input
                id="battery-discount"
                type="number"
                value={batteryDiscountRate}
                onChange={(e) => setBatteryDiscountRate(parseFloat(e.target.value) || 0)}
                min="0"
                max="10"
                step="0.1"
                data-testid="input-battery-discount-rate"
                className="w-32"
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Exemple: Batterie à 80% → 20% manquant × {batteryDiscountRate}% = <strong>{(20 * batteryDiscountRate).toFixed(2)}%</strong> de décote
            </p>
          </CardContent>
        </Card>

        {/* Règles de décotes cosmétiques */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Percent className="h-5 w-5" />
              Décotes par Grade Cosmétique
            </CardTitle>
            <CardDescription>
              Pourcentages de décote appliqués selon l'état cosmétique de l'écran et de la coque
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Grade</TableHead>
                    <TableHead>Décote Écran (%)</TableHead>
                    <TableHead>Décote Coque (%)</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cosmeticRules.map((rule, index) => (
                    <TableRow key={rule.grade} data-testid={`row-cosmetic-${rule.grade}`}>
                      <TableCell className="font-medium">{rule.grade}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={rule.screenDiscount}
                          onChange={(e) => updateCosmeticRule(index, 'screenDiscount', parseFloat(e.target.value) || 0)}
                          className="w-20"
                          min="0"
                          max="100"
                          data-testid={`input-screen-discount-${rule.grade}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={rule.caseDiscount}
                          onChange={(e) => updateCosmeticRule(index, 'caseDiscount', parseFloat(e.target.value) || 0)}
                          className="w-20"
                          min="0"
                          max="100"
                          data-testid={`input-case-discount-${rule.grade}`}
                        />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {rule.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Règles de décotes fonctionnelles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Décotes Fonctionnelles
            </CardTitle>
            <CardDescription>
              Pourcentages de décote appliqués selon les problèmes fonctionnels détectés
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Grade</TableHead>
                    <TableHead>Décote (%)</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {functionalRules.map((rule, index) => (
                    <TableRow key={rule.grade} data-testid={`row-functional-${rule.grade}`}>
                      <TableCell className="font-medium">{rule.grade}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={rule.discount}
                          onChange={(e) => updateFunctionalRule(index, 'discount', parseFloat(e.target.value) || 0)}
                          className="w-20"
                          min="0"
                          max="100"
                          data-testid={`input-functional-discount-${rule.grade}`}
                        />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {rule.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Seuils de réparation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Seuils de Réparation
            </CardTitle>
            <CardDescription>
              Points minimum requis par composant pour éviter les coûts de réparation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Composant</TableHead>
                    <TableHead>Seuil (points)</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {repairThresholds.map((threshold, index) => (
                    <TableRow key={threshold.component} data-testid={`row-threshold-${threshold.component}`}>
                      <TableCell className="font-medium">{threshold.component}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={threshold.threshold}
                          onChange={(e) => updateRepairThreshold(index, 'threshold', parseFloat(e.target.value) || 0)}
                          className="w-20"
                          min="0"
                          max="100"
                          data-testid={`input-threshold-${threshold.component}`}
                        />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {threshold.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Coûts de réparation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Euro className="h-5 w-5" />
              Coûts de Réparation
            </CardTitle>
            <CardDescription>
              Coûts standards appliqués quand une réparation est nécessaire
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Composant</TableHead>
                    <TableHead>Coût (€)</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {repairCosts.map((cost, index) => (
                    <TableRow key={cost.component} data-testid={`row-repair-${cost.component}`}>
                      <TableCell className="font-medium capitalize">
                        {cost.component.replace('_', ' ')}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={cost.cost}
                          onChange={(e) => updateRepairCost(index, 'cost', parseFloat(e.target.value) || 0)}
                          className="w-24"
                          min="0"
                          data-testid={`input-repair-cost-${cost.component}`}
                        />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {cost.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button 
          onClick={handleSaveRules}
          disabled={saveRulesMutation.isPending}
          size="lg"
          className="flex items-center gap-2"
          data-testid="button-save-rules-bottom"
        >
          <Save className="h-4 w-4" />
          {saveRulesMutation.isPending ? "Sauvegarde en cours..." : "Sauvegarder toutes les règles"}
        </Button>
      </div>
    </div>
  );
}