import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

interface PricingFactor {
  factor: string;
  impact: number;
  isPercentage: boolean;
  description: string;
  category: string;
}

interface RepairCost {
  part: string;
  cost: number;
  needsReplacement: boolean;
}

interface PriceCalculationDetailsProps {
  basePrice: number;
  adjustments: PricingFactor[];
  repairCosts: RepairCost[];
  finalPrice: number;
}

export function PriceCalculationDetails({
  basePrice,
  adjustments,
  repairCosts,
  finalPrice
}: PriceCalculationDetailsProps) {
  const [expanded, setExpanded] = useState(false);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'cosmetic':
        return 'bg-blue-50 border-blue-200';
      case 'repair':
        return 'bg-red-50 border-red-200';
      case 'technical':
        return 'bg-orange-50 border-orange-200';
      case 'contract_requirement':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'cosmetic':
        return 'Cosmétique';
      case 'repair':
        return 'Réparation';
      case 'technical':
        return 'Technique';
      case 'contract_requirement':
        return 'Contrat';
      default:
        return 'Autre';
    }
  };

  const totalDeductions = adjustments.reduce((sum, adj) => {
    if (adj.isPercentage) {
      return sum + (basePrice * adj.impact) / 100;
    }
    return sum + adj.impact;
  }, 0);

  const totalRepairCosts = repairCosts.reduce((sum, rc) => sum + rc.cost, 0);

  return (
    <Card className="w-full border-primary/20">
      <CardHeader className="pb-3 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Détail du calcul de prix</CardTitle>
          {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="space-y-6">
          {/* Prix de base */}
          <div className="space-y-2">
            <h3 className="font-semibold text-gray-900">Prix de base</h3>
            <div className="flex justify-between items-center bg-green-50 p-3 rounded-lg border border-green-200">
              <span className="text-gray-700">Prix initial de l'appareil</span>
              <span className="font-bold text-green-700">{basePrice.toFixed(0)} DHS</span>
            </div>
          </div>

          {/* Décotes et ajustements */}
          {adjustments.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold text-gray-900">Décotes et ajustements</h3>
              <div className="space-y-2">
                {adjustments.map((adj, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border ${getCategoryColor(adj.category)}`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">{adj.factor}</span>
                        <Badge variant="outline" className="text-xs">
                          {getCategoryLabel(adj.category)}
                        </Badge>
                      </div>
                      <span className="font-semibold text-red-600">
                        -{adj.isPercentage ? adj.impact.toFixed(2) + '%' : adj.impact.toFixed(0) + ' DHS'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{adj.description}</p>
                    {adj.isPercentage && (
                      <p className="text-xs text-gray-500 mt-1">
                        = {((basePrice * adj.impact) / 100).toFixed(0)} DHS
                      </p>
                    )}
                    {adj.factor === 'Décote batterie' && (
                      <p className="text-xs text-gray-500 mt-1">
                        (configurée dans les paramètres des décotes)
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Coûts de réparation */}
          {repairCosts.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold text-gray-900">Coûts de réparation</h3>
              <div className="space-y-2">
                {repairCosts.map((rc, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-red-200 bg-red-50"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-medium text-gray-900">{rc.part}</span>
                        {rc.needsReplacement && (
                          <Badge variant="destructive" className="ml-2 text-xs">
                            Remplacement
                          </Badge>
                        )}
                      </div>
                      <span className="font-semibold text-red-600">{rc.cost.toFixed(0)} DHS</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Résumé */}
          <div className="space-y-2 border-t pt-4">
            <div className="flex justify-between text-sm text-gray-600">
              <span>Décotes totales :</span>
              <span className="text-red-600 font-medium">-{totalDeductions.toFixed(0)} DHS</span>
            </div>
            {totalRepairCosts > 0 && (
              <div className="flex justify-between text-sm text-gray-600">
                <span>Réparations totales :</span>
                <span className="text-red-600 font-medium">-{totalRepairCosts.toFixed(0)} DHS</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold bg-gray-50 p-3 rounded-lg border border-gray-200">
              <span>Prix final estimé</span>
              <span className="text-primary">{finalPrice.toFixed(0)} DHS</span>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
