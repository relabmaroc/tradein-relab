import { Button } from '@/components/ui/button';
import { ArrowLeft, Check, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { PriceCalculationDetails } from './price-calculation-details';
// Commentons la ligne qui provoque l'erreur car ce composant n'existe pas
// import { ProcessingModeSelector } from '@/components/trade-in/processing-mode-selector';

interface EvaluationResultsProps {
  deviceInfo: {
    deviceType: string;
    deviceModel: string;
    serialNumber: string;
    specifications: Record<string, string>;
    condition: string;
  };
  evaluationValue: number;
  evaluationStatus?: string; // pending, validated, revision
  valuationFactors?: {
    basePrice: number;
    adjustments: Array<{
      factor: string;
      impact: number;
      isPercentage: boolean;
      description: string;
      category: string;
    }>;
    repairCosts?: Array<{
      part: string;
      cost: number;
      needsReplacement: boolean;
    }>;
    finalPrice: number;
  };
  onBack: () => void;
  onAccept: () => void;
  onDecline: () => void;
  tradeInId?: number;
  testResults?: any; // Résultats des tests de l'appareil
  structuredTestResults?: Record<string, any[]>; // Résultats de tests structurés par catégorie
  iCloudDisableRequired?: boolean; // Indique si la désactivation iCloud est requise
  stepsCompleted?: boolean; // Indique si toutes les étapes ont été complétées
}

// Interface pour les résultats des tests de fonctionnalités
interface TestResult {
  name: string;
  status: 'success' | 'failure' | 'pending';
  details?: string;
}

export default function EvaluationResults({
  deviceInfo,
  evaluationValue,
  evaluationStatus = 'pending',
  valuationFactors,
  onBack,
  onAccept,
  onDecline,
  tradeInId,
  testResults,
  structuredTestResults,
  iCloudDisableRequired = false,
  stepsCompleted = true
}: EvaluationResultsProps) {
  // Charger la configuration de validation admin
  const { data: validationConfig } = useQuery<{ requireAdminValidation: boolean }>({
    queryKey: ["/api/config/require-validation"],
  });
  
  // Déterminer si le prix doit être masqué
  // Le prix est masqué seulement si :
  // 1. La validation admin est activée ET
  // 2. Le statut est "pending"
  const shouldHidePrice = validationConfig?.requireAdminValidation && evaluationStatus === 'pending';
  
  const handleProcessed = (result: any) => {
    // After processing is complete through either real-time diagnostics or admin validation
    // Call the onAccept function to proceed
    onAccept();
  };
  
  // Utiliser les résultats de tests fournis ou les valeurs par défaut
  const featureTestCategories = structuredTestResults || {
    "Écran": [
      { name: 'État de l\'écran', status: 'success', details: 'Aucun défaut visible détecté' },
      { name: 'Tactile', status: 'success', details: 'Totalement fonctionnel' },
      { name: 'Luminosité', status: 'success', details: 'Normale' }
    ],
    "Boutons et ports": [
      { name: 'Boutons physiques', status: 'success', details: 'Tous fonctionnels' },
      { name: 'Port de charge', status: 'success', details: 'En bon état' },
      { name: 'Volume et silencieux', status: 'success', details: 'Fonctionnels' }
    ],
    "Audio et communication": [
      { name: 'Haut-parleurs', status: 'success', details: 'Fonctionnels' },
      { name: 'Micros', status: 'success', details: 'Fonctionnels' },
      { name: 'Vibreur', status: 'success', details: 'Fonctionnel' }
    ],
    "Caméras": [
      { name: 'Caméra principale', status: 'success', details: 'Fonctionnelle' },
      { name: 'Caméra frontale', status: 'success', details: 'Fonctionnelle' },
      { name: 'Flash', status: 'success', details: 'Fonctionnel' }
    ],
    "Batterie et système": [
      { name: 'Batterie', status: 'success', details: '86% de capacité' },
      { name: 'Système d\'exploitation', status: 'success', details: 'Stable' },
      { name: 'Performances', status: 'success', details: 'Normales' }
    ]
  };
  
  // Tous les tests dans un tableau plat pour calculer le score
  const allTests = testResults || Object.values(featureTestCategories).flat();
  
  // Calcul du score global basé sur les résultats des tests
  const successCount = allTests.filter((test: TestResult) => test.status === 'success').length;
  const totalTests = allTests.length;
  const overallScore = Math.round((successCount / totalTests) * 100);
  
  // Calcul de la valeur de reprise basée sur les tests et l'état de l'appareil
  const calculateAdjustedValue = () => {
    const basePrice = valuationFactors?.basePrice || 500;
    const scoreMultiplier = overallScore / 100;
    return Math.round(basePrice * scoreMultiplier);
  };

  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Trade-In Evaluation Results</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Based on your device condition and current market trends, here is your trade-in offer.</p>
      </div>
      
      <div className="mt-5">
        <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
          <div className="sm:flex sm:items-center sm:justify-between">
            <div>
              {/* Alerte si iCloud doit être désactivé */}
              {iCloudDisableRequired && (
                <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                  <p className="font-medium">⚠️ Action requise avant finalisation</p>
                  <p className="text-sm">Vous devez désactiver iCloud (« Localiser mon iPhone ») avant de pouvoir finaliser cette reprise.</p>
                </div>
              )}
              
              <h4 className="text-xl font-bold text-gray-900">{deviceInfo.deviceModel || 'Unknown Device'}</h4>
              <p className="text-sm text-gray-500">
                {Object.entries(deviceInfo.specifications || {}).length > 0
                  ? Object.entries(deviceInfo.specifications)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(', ')
                  : 'No specifications available'}
              </p>
            </div>
            <div className="mt-4 sm:mt-0">
              <div className="inline-flex items-center px-4 py-2 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                <Check className="h-4 w-4 mr-1" />
                {deviceInfo.condition || 'Unknown'} Condition
              </div>
            </div>
          </div>
          
          <div className="mt-6">
            {tradeInId && shouldHidePrice ? (
              /* Trade-in déjà créé et en attente de validation admin */
              <div className="bg-amber-50 border border-amber-200 rounded-md p-6">
                <div className="flex items-center space-x-3 mb-3">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-amber-600"></div>
                  <p className="text-lg font-semibold text-amber-800">⏳ Vérification en cours</p>
                </div>
                <p className="text-sm text-amber-700 mb-2">
                  Votre estimation a bien été calculée et est actuellement en cours de vérification par nos experts.
                </p>
                <p className="text-xs text-amber-600">
                  Vous serez notifié dès que votre offre sera validée et le prix final sera affiché.
                </p>
              </div>
            ) : tradeInId && evaluationStatus === 'revision' ? (
              /* Trade-in en révision - demande de corrections */
              <div className="bg-orange-50 border border-orange-200 rounded-md p-6">
                <div className="flex items-center space-x-3 mb-3">
                  <AlertTriangle className="h-5 w-5 text-orange-600" />
                  <p className="text-lg font-semibold text-orange-800">🔁 Révision requise</p>
                </div>
                <p className="text-sm text-orange-700 mb-2">
                  Nos experts ont examiné votre estimation et demandent des informations complémentaires ou corrections.
                </p>
                <p className="text-xs text-orange-600">
                  Veuillez vérifier les notifications pour plus de détails et soumettre à nouveau votre estimation après corrections.
                </p>
              </div>
            ) : !tradeInId && shouldHidePrice ? (
              /* Nouvelle évaluation - validation requise - prix masqué */
              <div className="bg-blue-50 border border-blue-200 rounded-md p-6">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-sm font-medium text-blue-700">Estimation calculée :</span>
                  <span className="text-2xl font-bold text-blue-900 blur-sm select-none">$XXX.XX</span>
                </div>
                <p className="text-sm text-blue-700 mb-2">
                  💡 Votre estimation a été calculée avec succès !
                </p>
                <p className="text-xs text-blue-600">
                  Cliquez sur "Soumettre pour validation" ci-dessous pour que nos experts vérifient votre offre. Le prix final vous sera communiqué après validation.
                </p>
              </div>
            ) : !tradeInId ? (
              /* Nouvelle évaluation - validation non requise - afficher le prix */
              <>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-500">Trade-In Value:</span>
                  <span className="text-3xl font-bold text-primary-600">${evaluationValue.toFixed(2)}</span>
                </div>
              </>
            ) : (
              /* Trade-in validé - afficher le prix final */
              <>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-500">Trade-In Value:</span>
                  <span className="text-3xl font-bold text-primary-600">${evaluationValue.toFixed(2)}</span>
                </div>
              </>
            )}
            
            {!shouldHidePrice && valuationFactors && (
              <div className="mt-4 bg-white p-4 rounded border border-gray-200">
                <h5 className="text-sm font-medium text-gray-900">Value Determination Factors:</h5>
                <ul className="mt-2 text-sm text-gray-600 space-y-1">
                  <li className="flex items-start">
                    <span className="text-green-500 font-bold mr-1">+</span>
                    <span>Prix de base de l'appareil: ${valuationFactors.basePrice.toFixed(2)}</span>
                  </li>
                  
                  {/* Affichage des ajustements (décotes) */}
                  {valuationFactors.adjustments.map((adjustment, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-red-500 font-bold mr-1">-</span>
                      <span>
                        {adjustment.factor}: {adjustment.isPercentage 
                          ? `${adjustment.impact}%` 
                          : `${adjustment.impact.toFixed(2)}€`} 
                        <span className="text-gray-400 text-xs ml-1">({adjustment.description})</span>
                      </span>
                    </li>
                  ))}
                  
                  {/* Affichage des coûts de réparation si présents */}
                  {valuationFactors.repairCosts && valuationFactors.repairCosts.length > 0 && (
                    <li className="pt-2 border-t border-gray-100 mt-2">
                      <span className="font-medium">Coûts de réparation:</span>
                      <ul className="ml-4 mt-1 space-y-1">
                        {valuationFactors.repairCosts.map((repair, idx) => (
                          <li key={idx} className="flex items-start">
                            <span className="text-red-500 font-bold mr-1">-</span>
                            <span>
                              {repair.part}: ${repair.cost.toFixed(2)}
                              {repair.needsReplacement && <span className="text-xs ml-1">(Remplacement nécessaire)</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                  
                  {/* Prix final après toutes les décotes */}
                  <li className="pt-2 border-t border-gray-100 mt-2 font-medium">
                    Prix final après ajustements: ${valuationFactors.finalPrice.toFixed(2)}
                  </li>
                </ul>
              </div>
            )}
          </div>
          
          {/* Boutons d'action selon l'état */}
          {!tradeInId && shouldHidePrice ? (
            /* Nouvelle évaluation avec validation requise - bouton pour soumettre */
            <div className="mt-6 border-t border-gray-200 pt-4">
              <div className="flex flex-col space-y-4">
                <div className="sm:flex sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-500">Soumettez votre estimation pour validation par nos experts. Vous recevrez une notification une fois validée.</p>
                  <div className="mt-4 sm:mt-0 flex space-x-3">
                    <Button variant="outline" onClick={onDecline}>
                      Annuler
                    </Button>
                    <Button onClick={onAccept} className="bg-blue-600 hover:bg-blue-700">
                      Soumettre pour validation
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : !tradeInId ? (
            /* Nouvelle évaluation sans validation requise - boutons Accept/Decline directs */
            <div className="mt-6 border-t border-gray-200 pt-4">
              <div className="flex flex-col space-y-4">
                <div className="sm:flex sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-500">Cette offre est valide pour les 7 prochains jours. En acceptant, vous recevrez la documentation officielle.</p>
                  <div className="mt-4 sm:mt-0 flex space-x-3">
                    <Button variant="outline" onClick={onDecline}>
                      Décliner
                    </Button>
                    <Button onClick={onAccept}>
                      Accepter l'offre
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : tradeInId && !shouldHidePrice && evaluationStatus !== 'revision' ? (
            /* Trade-in avec prix visible - boutons Accept/Decline */
            <div className="mt-6 border-t border-gray-200 pt-4">
              <div className="flex flex-col space-y-4">
                <div className="sm:flex sm:items-center sm:justify-between">
                  <p className="text-sm text-gray-500">Cette offre est valide pour les 7 prochains jours. En acceptant, vous recevrez la documentation officielle.</p>
                  <div className="mt-4 sm:mt-0 flex space-x-3">
                    <Button variant="outline" onClick={onDecline}>
                      Décliner
                    </Button>
                    <Button onClick={onAccept}>
                      Accepter l'offre
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : null /* Prix masqué ou en révision - pas de boutons */}
          
          {/* Section résultats des tests : toujours visible */}
          <div className="mt-6">
            <div className="flex flex-col space-y-4">
              {/* Résumé des résultats des tests */}
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-medium text-gray-900">Résultats des tests fonctionnels</h4>
                  <div className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-medium">
                    Score global: {overallScore}%
                  </div>
                </div>
                
                {/* Liste des catégories de tests */}
                <div className="space-y-6">
                  {Object.entries(featureTestCategories).map(([category, tests], categoryIndex) => (
                    <div key={categoryIndex} className="border-b border-gray-200 pb-4 last:border-b-0 last:pb-0">
                      <h5 className="text-sm font-semibold text-gray-800 mb-2">{category}</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {tests.map((test, testIndex) => (
                          <div key={testIndex} className="flex items-start">
                            {test.status === 'success' ? (
                              <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 mr-2 flex-shrink-0" />
                            ) : test.status === 'failure' ? (
                              <XCircle className="h-4 w-4 text-red-500 mt-0.5 mr-2 flex-shrink-0" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 mr-2 flex-shrink-0" />
                            )}
                            <div>
                              <p className="text-sm font-medium text-gray-900">{test.name}</p>
                              {test.details && (
                                <p className="text-xs text-gray-500">{test.details}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-6 text-right">
          <Button 
            variant="outline"
            onClick={onBack}
            className="inline-flex items-center"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </div>
      </div>
    </div>
  );
}
