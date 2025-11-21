import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calculator, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";

interface PriceEstimate {
  gradeAPlus: number;
  gradeA: number;
  gradeB: number;
  gradeC: number;
}

export default function QuickEstimate() {
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [capacity, setCapacity] = useState("");
  const [batteryHealth, setBatteryHealth] = useState("");
  const [estimate, setEstimate] = useState<PriceEstimate | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const { toast } = useToast();

  // Récupérer les marques et modèles disponibles
  const { data: brandsModels, isLoading: isLoadingBrands } = useQuery({
    queryKey: ['/api/devices/brands-models'],
    queryFn: async () => {
      const response = await fetch('/api/devices/brands-models');
      if (!response.ok) throw new Error('Erreur lors du chargement des marques');
      return response.json();
    }
  });

  // Réinitialiser le modèle quand la marque change
  useEffect(() => {
    setModel("");
  }, [brand]);

  const handleCalculate = async () => {
    if (!brand || !model || !capacity || !batteryHealth) {
      toast({
        title: "Champs requis",
        description: "Veuillez remplir tous les champs",
        variant: "destructive",
      });
      return;
    }

    setIsCalculating(true);
    
    try {
      const response = await apiRequest("POST", "/api/quick-estimate", {
        brand,
        model,
        capacity,
        batteryHealth: parseInt(batteryHealth)
      });
      
      const data = await response.json();
      setEstimate(data.estimate);
      
      toast({
        title: "Estimation calculée",
        description: "Les prix ont été calculés avec succès",
      });
    } catch (error) {
      console.error("Erreur lors du calcul:", error);
      toast({
        title: "Erreur de calcul",
        description: "Impossible de calculer l'estimation",
        variant: "destructive",
      });
    } finally {
      setIsCalculating(false);
    }
  };

  const resetForm = () => {
    setBrand("");
    setModel("");
    setCapacity("");
    setBatteryHealth("");
    setEstimate(null);
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Retour au dashboard
        </Link>
      </div>

      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Estimation Rapide
            </CardTitle>
            <CardDescription>
              Obtenez une estimation de prix instantanée en saisissant les informations de base de l'appareil
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoadingBrands ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Chargement des marques...</p>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="brand">Marque</Label>
                <Select value={brand} onValueChange={setBrand}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une marque" />
                  </SelectTrigger>
                  <SelectContent>
                    {brandsModels && typeof brandsModels === 'object' && Object.keys(brandsModels).sort().map((brandName) => (
                      <SelectItem key={brandName} value={brandName}>
                        {brandName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="model">Modèle</Label>
                <Select value={model} onValueChange={setModel} disabled={!brand || !brandsModels}>
                  <SelectTrigger>
                    <SelectValue placeholder={!brand ? "Sélectionnez d'abord une marque" : "Sélectionner un modèle"} />
                  </SelectTrigger>
                  <SelectContent>
                    {brand && brandsModels && Array.isArray(brandsModels[brand]) && brandsModels[brand].map((modelName: string) => (
                      <SelectItem key={modelName} value={modelName}>
                        {modelName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="capacity">Capacité</Label>
                <Select value={capacity} onValueChange={setCapacity}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="64GB">64GB</SelectItem>
                    <SelectItem value="128GB">128GB</SelectItem>
                    <SelectItem value="256GB">256GB</SelectItem>
                    <SelectItem value="512GB">512GB</SelectItem>
                    <SelectItem value="1TB">1TB</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="battery">État Batterie (%)</Label>
                <Input
                  id="battery"
                  type="number"
                  min="0"
                  max="100"
                  placeholder="ex: 85"
                  value={batteryHealth}
                  onChange={(e) => setBatteryHealth(e.target.value)}
                />
              </div>
            </div>
            )}

            <div className="flex gap-2">
              <Button 
                onClick={handleCalculate} 
                disabled={isCalculating}
                className="flex-1"
              >
                {isCalculating ? "Calcul en cours..." : "Calculer l'estimation"}
              </Button>
              <Button 
                variant="outline" 
                onClick={resetForm}
                disabled={isCalculating}
              >
                Réinitialiser
              </Button>
            </div>

            {estimate && (
              <div className="mt-6 space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm font-semibold text-blue-900">
                    Résumé: {brand} {model} • {capacity} • Batterie: {batteryHealth}%
                  </p>
                </div>
                <h3 className="text-lg font-semibold">Estimation des prix par grade</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto">
                  <Card className="border-green-200 bg-green-50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-green-700">Grade A+</CardTitle>
                      <CardDescription className="text-xs">Excellent état</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-700">
                        {estimate.gradeAPlus} DHS
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-blue-200 bg-blue-50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-blue-700">Grade A</CardTitle>
                      <CardDescription className="text-xs">Très bon état</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-blue-700">
                        {estimate.gradeA} DHS
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-orange-200 bg-orange-50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-orange-700">Grade B</CardTitle>
                      <CardDescription className="text-xs">Bon état</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-orange-700">
                        {estimate.gradeB} DHS
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-red-200 bg-red-50">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm text-red-700">Grade C</CardTitle>
                      <CardDescription className="text-xs">État correct</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-red-700">
                        {estimate.gradeC} DHS
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                  <strong>Note :</strong> Cette estimation est basée sur les données de marché actuelles et peut varier selon l'état physique réel de l'appareil. 
                  Pour une évaluation précise, utilisez notre système d'analyse par photos.
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}