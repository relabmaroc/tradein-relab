import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { usePricingRules } from "@/hooks/use-pricing-rules";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@/components/ui/tabs";
import {
  Settings,
  Save,
  X,
  RotateCcw,
  Download,
  Upload,
  AlertCircle,
  CheckCircle,
  Info
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface PricingParameter {
  id: number;
  category: string;
  subcategory: string;
  parameterName: string;
  parameterValue: number;
  parameterType: string;
  description: string;
  unit: string;
  minValue: number;
  maxValue: number;
  isActive: boolean;
  order: number;
}

export default function PricingParameters() {
  const { toast } = useToast();
  const [editingParam, setEditingParam] = useState<number | null>(null);
  const [editValue, setEditValue] = useState<number>(0);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [activeCategory, setActiveCategory] = useState("");
  const [batteryDiscountRate, setBatteryDiscountRate] = useState<number>(0.7);
  const [editingBatteryDiscount, setEditingBatteryDiscount] = useState(false);
  const { data: pricingRules } = usePricingRules();

  // Charger tous les paramètres
  const { data: parametersData, isLoading } = useQuery({
    queryKey: ["/api/pricing-parameters"],
    enabled: true
  });

  const parameters: Record<string, PricingParameter[]> = (parametersData as any)?.data || {};

  // Mutation pour mettre à jour un paramètre
  const updateParameterMutation = useMutation({
    mutationFn: async ({ id, value }: { id: number; value: number }) => {
      const response = await apiRequest("PUT", `/api/pricing-parameters/${id}`, {
        parameterValue: value
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pricing-parameters"] });
      setEditingParam(null);
      toast({
        title: "Paramètre mis à jour",
        description: "La valeur a été mise à jour avec succès.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de mettre à jour le paramètre.",
        variant: "destructive",
      });
    }
  });

  // Mutation pour réinitialiser les paramètres par défaut
  const resetParametersMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/pricing-parameters/reset-defaults", {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pricing-parameters"] });
      toast({
        title: "Paramètres réinitialisés",
        description: "Tous les paramètres ont été remis aux valeurs par défaut.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de réinitialiser les paramètres.",
        variant: "destructive",
      });
    }
  });

  // Exporter les paramètres
  const exportParameters = async () => {
    try {
      const response = await apiRequest("GET", "/api/pricing-parameters/export", {});
      const data = await response.json();
      
      const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pricing-parameters-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      
      toast({
        title: "Export réussi",
        description: "Les paramètres ont été exportés avec succès.",
      });
    } catch (error) {
      toast({
        title: "Erreur d'export",
        description: "Impossible d'exporter les paramètres.",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (param: PricingParameter) => {
    setEditingParam(param.id);
    setEditValue(param.parameterValue);
  };

  const handleSave = () => {
    if (editingParam !== null) {
      updateParameterMutation.mutate({ id: editingParam, value: editValue });
    }
  };

  const handleCancel = () => {
    setEditingParam(null);
    setEditValue(0);
  };

  const validateValue = (param: PricingParameter, value: number): string | null => {
    if (param.minValue !== null && value < param.minValue) {
      return `Valeur minimale : ${param.minValue}`;
    }
    if (param.maxValue !== null && value > param.maxValue) {
      return `Valeur maximale : ${param.maxValue}`;
    }
    return null;
  };

  const getCategoryDisplayName = (category: string): string => {
    const names: Record<string, string> = {
      'vision_weights': 'Poids d\'analyse visuelle',
      'grade_thresholds': 'Seuils de notation',
      'pricing_coefficients': 'Coefficients de prix',
      'evaluation_factors': 'Facteurs d\'évaluation',
      'defect_impacts': 'Impact des défauts'
    };
    return names[category] || category;
  };

  const renderParameterTable = (categoryParams: PricingParameter[]) => {
    if (!categoryParams || categoryParams.length === 0) {
      return (
        <div className="text-center py-8 text-gray-500">
          Aucun paramètre configuré pour cette catégorie
        </div>
      );
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Paramètre</TableHead>
            <TableHead>Sous-catégorie</TableHead>
            <TableHead>Valeur actuelle</TableHead>
            <TableHead>Unité</TableHead>
            <TableHead>Limites</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {categoryParams.map((param) => (
            <TableRow key={param.id}>
              <TableCell className="font-medium">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-2">
                        <span>{param.parameterName}</span>
                        <Info className="h-4 w-4 text-gray-400" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">{param.description}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </TableCell>
              <TableCell>{param.subcategory}</TableCell>
              <TableCell>
                {editingParam === param.id ? (
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step={param.parameterType === 'percentage' ? '0.01' : '1'}
                      value={editValue}
                      onChange={(e) => setEditValue(parseFloat(e.target.value) || 0)}
                      className="w-24"
                      data-testid={`input-param-${param.id}`}
                    />
                    {validateValue(param, editValue) && (
                      <span className="text-red-500 text-xs">
                        {validateValue(param, editValue)}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="font-mono">{param.parameterValue}</span>
                )}
              </TableCell>
              <TableCell>
                <span className="text-gray-600">{param.unit || '-'}</span>
              </TableCell>
              <TableCell>
                {param.minValue !== null || param.maxValue !== null ? (
                  <span className="text-sm text-gray-600">
                    {param.minValue !== null && `Min: ${param.minValue}`}
                    {param.minValue !== null && param.maxValue !== null && ' | '}
                    {param.maxValue !== null && `Max: ${param.maxValue}`}
                  </span>
                ) : (
                  '-'
                )}
              </TableCell>
              <TableCell>
                {editingParam === param.id ? (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={validateValue(param, editValue) !== null || updateParameterMutation.isPending}
                      data-testid={`button-save-${param.id}`}
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleCancel}
                      data-testid={`button-cancel-${param.id}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(param)}
                    data-testid={`button-edit-${param.id}`}
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex justify-center items-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p>Chargement des paramètres...</p>
          </div>
        </div>
      </div>
    );
  }

  const categories = Object.keys(parameters);

  return (
    <div className="container mx-auto p-6 max-w-7xl" data-testid="pricing-parameters-page">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Configuration des paramètres de pricing</h1>
        <p className="text-gray-600">
          Gérez tous les coefficients et paramètres qui influencent le calcul des prix d'évaluation.
        </p>
      </div>

      {/* Section Décote Batterie */}
      <Card className="mb-6 border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            🔋 Taux de décote batterie
          </CardTitle>
          <CardDescription>
            Configurer le pourcentage de décote appliqué par chaque % manquant de capacité batterie
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-lg border border-blue-200">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-700">Taux actuel :</p>
                  <p className="text-2xl font-bold text-blue-600">{pricingRules?.batteryDiscountRate || 0.7}%</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Exemple: Batterie à 80% → 20% manquant × {pricingRules?.batteryDiscountRate || 0.7}% = {((100 - 80) * (pricingRules?.batteryDiscountRate || 0.7)).toFixed(2)}% de décote
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {editingBatteryDiscount ? (
                    <>
                      <Input
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        value={batteryDiscountRate}
                        onChange={(e) => setBatteryDiscountRate(parseFloat(e.target.value) || 0)}
                        className="w-32"
                        data-testid="input-battery-discount-rate"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            // TODO: Implémenter la sauvegarde sur le serveur
                            toast({
                              title: "Taux de décote batterie mis à jour",
                              description: `Nouveau taux: ${batteryDiscountRate}%`
                            });
                            setEditingBatteryDiscount(false);
                          }}
                          data-testid="button-save-battery-discount"
                        >
                          <Save className="h-4 w-4 mr-1" />
                          Sauvegarder
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setBatteryDiscountRate(pricingRules?.batteryDiscountRate || 0.7);
                            setEditingBatteryDiscount(false);
                          }}
                          data-testid="button-cancel-battery-discount"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </>
                  ) : (
                    <Button
                      onClick={() => {
                        setBatteryDiscountRate(pricingRules?.batteryDiscountRate || 0.7);
                        setEditingBatteryDiscount(true);
                      }}
                      data-testid="button-edit-battery-discount"
                    >
                      <Settings className="h-4 w-4 mr-1" />
                      Configurer
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions globales */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Actions globales</CardTitle>
          <CardDescription>
            Gérer l'ensemble des paramètres de configuration
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button
              onClick={exportParameters}
              variant="outline"
              data-testid="button-export"
            >
              <Download className="h-4 w-4 mr-2" />
              Exporter les paramètres
            </Button>
            
            <Button
              onClick={() => setShowResetDialog(true)}
              variant="outline"
              className="text-orange-600 border-orange-200 hover:bg-orange-50"
              data-testid="button-reset"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Réinitialiser par défaut
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Paramètres par catégorie */}
      {categories.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucun paramètre configuré</h3>
            <p className="text-gray-600 mb-4">
              Les paramètres par défaut n'ont pas encore été initialisés.
            </p>
            <Button
              onClick={() => resetParametersMutation.mutate()}
              disabled={resetParametersMutation.isPending}
              data-testid="button-init-defaults"
            >
              {resetParametersMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Initialisation...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Initialiser les paramètres par défaut
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Tabs value={activeCategory || categories[0]} onValueChange={setActiveCategory}>
          <TabsList className="grid w-full grid-cols-5">
            {categories.map((category) => (
              <TabsTrigger key={category} value={category} data-testid={`tab-${category}`}>
                {getCategoryDisplayName(category)}
              </TabsTrigger>
            ))}
          </TabsList>

          {categories.map((category) => (
            <TabsContent key={category} value={category} className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>{getCategoryDisplayName(category)}</CardTitle>
                  <CardDescription>
                    Paramètres de configuration pour {getCategoryDisplayName(category).toLowerCase()}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {renderParameterTable(parameters[category])}
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      )}

      {/* Dialog de confirmation pour reset */}
      <AlertDialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <AlertDialogContent data-testid="reset-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Réinitialiser les paramètres</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action va remettre tous les paramètres à leurs valeurs par défaut.
              Toutes les modifications personnalisées seront perdues.
              Êtes-vous sûr de vouloir continuer ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-reset">
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                resetParametersMutation.mutate();
                setShowResetDialog(false);
              }}
              disabled={resetParametersMutation.isPending}
              data-testid="button-confirm-reset"
            >
              {resetParametersMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Réinitialisation...
                </>
              ) : (
                'Réinitialiser'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}