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
  reportData?: any;
  multiplePhotos?: any[];
  testResults?: any[];
}

export function PriceCalculationDetails({
  basePrice,
  adjustments,
  repairCosts,
  finalPrice,
  reportData,
  multiplePhotos,
  testResults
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
          {/* Impact du rapport diagnostic */}
          {reportData && (
            <div className="space-y-2">
              <h3 className="font-semibold text-gray-900">📋 Rapport diagnostic</h3>
              <div className="bg-purple-50 p-4 rounded-lg border border-purple-200 space-y-2">
                {reportData.batteryCapacity !== undefined && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-700">Batterie</span>
                    <span className="font-medium text-gray-900">{reportData.batteryCapacity}%</span>
                  </div>
                )}
                {reportData.model && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-700">Modèle</span>
                    <span className="font-medium text-gray-900">{reportData.model}</span>
                  </div>
                )}
                {reportData.color && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-700">Couleur</span>
                    <span className="font-medium text-gray-900">{reportData.color}</span>
                  </div>
                )}
                {reportData.capacity && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-700">Capacité</span>
                    <span className="font-medium text-gray-900">{reportData.capacity}</span>
                  </div>
                )}
                {reportData.ios && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-700">Version iOS</span>
                    <span className="font-medium text-gray-900">{reportData.ios}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Analyse esthétique */}
          <div className="space-y-2">
            <h3 className="font-semibold text-gray-900">🎨 Analyse esthétique</h3>
            {multiplePhotos && multiplePhotos.length > 0 ? (
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <p className="text-sm text-gray-700 mb-2">Photos analysées :</p>
                <div className="grid grid-cols-2 gap-2">
                  {multiplePhotos.map((photo, idx) => (
                    <div key={idx} className="text-xs text-gray-600 bg-white p-2 rounded border border-blue-100">
                      {photo.label}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                <p className="text-sm text-green-700">✅ Considéré comme parfait (analyse esthétique non effectuée)</p>
              </div>
            )}
          </div>

          {/* Résultats fonctionnels */}
          {testResults && testResults.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold text-gray-900">🔧 Résultats fonctionnels</h3>
              <div className="bg-orange-50 p-4 rounded-lg border border-orange-200 space-y-2">
                <div className="flex justify-between text-sm mb-3">
                  <span className="text-gray-700">Tests réussis</span>
                  <span className="font-bold text-orange-700">
                    {testResults.filter((t: any) => t.status === 'success').length}/{testResults.length}
                  </span>
                </div>
                {testResults.map((test: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between text-sm border-t border-orange-100 pt-2 first:border-t-0 first:pt-0">
                    <span className="text-gray-700">{test.name}</span>
                    <span className={test.status === 'success' ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
                      {test.status === 'success' ? '✓' : '✗'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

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
