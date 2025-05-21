import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useRepairCosts } from "@/hooks/use-repair-costs";
import { useGradeDiscounts } from "@/hooks/use-grade-discounts";
import { useDevicePricing } from "@/hooks/use-device-pricing";

export default function TestPricing() {
  // États pour stocker les données de test
  const [deviceInfo, setDeviceInfo] = useState({
    deviceType: "smartphone",
    brand: "Apple",
    model: "iPhone 13",
    storageCapacity: "128GB"
  });
  
  const [selectedGrade, setSelectedGrade] = useState("A");
  const [selectedPart, setSelectedPart] = useState("screen");
  const [calculatedPrice, setCalculatedPrice] = useState<number | null>(null);
  const [basePrice, setBasePrice] = useState<number>(0);
  
  // Utiliser nos hooks de tarification
  const { getDefaultRepairCost } = useRepairCosts();
  const { getDiscountForGrade, getScreenGradeDiscount, getBackGradeDiscount, getGeneralGradeDiscount } = useGradeDiscounts();
  const { getBasePrice, calculateTotalPrice } = useDevicePricing();
  
  // Grades disponibles pour le test
  const availableGrades = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E"];
  
  // Mettre à jour le prix de base lorsque les informations sur l'appareil changent
  useEffect(() => {
    const newBasePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      deviceInfo.brand,
      deviceInfo.model,
      { Storage: deviceInfo.storageCapacity }
    );
    setBasePrice(newBasePrice);
  }, [deviceInfo.deviceType, deviceInfo.brand, deviceInfo.model, deviceInfo.storageCapacity, calculateTotalPrice]);
  
  // Composants réparables disponibles pour le test
  const repairableParts = [
    { id: "screen", label: "Écran" },
    { id: "battery", label: "Batterie" },
    { id: "back", label: "Coque arrière" },
    { id: "camera", label: "Caméra" },
    { id: "speaker", label: "Haut-parleur" },
    { id: "button", label: "Boutons" }
  ];
  
  // Marques disponibles pour le test
  const availableBrands = ["Apple", "Samsung", "Huawei", "Xiaomi", "Google"];
  
  // Modèles disponibles par marque
  const modelsByBrand: Record<string, string[]> = {
    "Apple": ["iPhone 15 Pro", "iPhone 15", "iPhone 14 Pro", "iPhone 14", "iPhone 13 Pro", "iPhone 13", "iPhone 12", "iPhone 11"],
    "Samsung": ["Galaxy S23", "Galaxy S22", "Galaxy S21", "Galaxy Note 20", "Galaxy A53"],
    "Huawei": ["P40 Pro", "P30", "Mate 40", "Mate 30"],
    "Xiaomi": ["Mi 12", "Mi 11", "Redmi Note 11", "Redmi Note 10"],
    "Google": ["Pixel 7", "Pixel 6", "Pixel 5", "Pixel 4a"]
  };
  
  // Capacités de stockage disponibles
  const storageOptions = ["32GB", "64GB", "128GB", "256GB", "512GB", "1TB"];
  
  // Fonction pour calculer le prix final
  const calculatePrice = () => {
    // Récupérer le prix de base
    const basePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      deviceInfo.brand,
      deviceInfo.model,
      { Storage: deviceInfo.storageCapacity }
    );
    
    // Calculer les décotes en fonction du grade et du type de composant
    const screenDiscount = getScreenGradeDiscount(selectedGrade);
    const backDiscount = getBackGradeDiscount(selectedGrade);
    const generalDiscount = getGeneralGradeDiscount(selectedGrade);
    
    // Appliquer la décote appropriée en fonction du composant sélectionné
    let appliedDiscount;
    if (selectedPart === 'screen') {
      appliedDiscount = screenDiscount;
    } else if (selectedPart === 'back') {
      appliedDiscount = backDiscount;
    } else {
      appliedDiscount = generalDiscount;
    }
    
    const decoteValue = (basePrice * appliedDiscount) / 100;
    
    // Calculer le coût de réparation
    const repairCost = getDefaultRepairCost(selectedPart);
    
    // Calculer le prix final
    const finalPrice = basePrice - decoteValue - repairCost;
    
    // Mettre à jour l'état
    setCalculatedPrice(Math.max(0, Math.round(finalPrice)));
  };
  
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Test du système de tarification</h1>
      
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Paramètres de l'appareil</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="brand">Marque</Label>
              <Select 
                value={deviceInfo.brand} 
                onValueChange={(value) => setDeviceInfo({
                  ...deviceInfo,
                  brand: value,
                  model: modelsByBrand[value][0] // Sélectionner le premier modèle par défaut
                })}
              >
                <SelectTrigger id="brand">
                  <SelectValue placeholder="Sélectionner une marque" />
                </SelectTrigger>
                <SelectContent>
                  {availableBrands.map((brand) => (
                    <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="model">Modèle</Label>
              <Select 
                value={deviceInfo.model} 
                onValueChange={(value) => setDeviceInfo({
                  ...deviceInfo,
                  model: value
                })}
              >
                <SelectTrigger id="model">
                  <SelectValue placeholder="Sélectionner un modèle" />
                </SelectTrigger>
                <SelectContent>
                  {modelsByBrand[deviceInfo.brand].map((model) => (
                    <SelectItem key={model} value={model}>{model}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="storage">Capacité de stockage</Label>
              <Select 
                value={deviceInfo.storageCapacity} 
                onValueChange={(value) => setDeviceInfo({
                  ...deviceInfo,
                  storageCapacity: value
                })}
              >
                <SelectTrigger id="storage">
                  <SelectValue placeholder="Sélectionner la capacité" />
                </SelectTrigger>
                <SelectContent>
                  {storageOptions.map((option) => (
                    <SelectItem key={option} value={option}>{option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>État et réparations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="grade">Grade cosmétique</Label>
              <Select value={selectedGrade} onValueChange={setSelectedGrade}>
                <SelectTrigger id="grade">
                  <SelectValue placeholder="Sélectionner un grade" />
                </SelectTrigger>
                <SelectContent>
                  {availableGrades.map((grade) => (
                    <SelectItem key={grade} value={grade}>{grade}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <div className="space-y-2 mt-3 p-3 bg-muted rounded-md">
                <div className="text-sm font-semibold">Décotes par composant:</div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="flex gap-1 items-center">
                    <span>Écran:</span>
                    <span className="font-bold text-destructive">{getScreenGradeDiscount(selectedGrade)}%</span>
                  </Badge>
                  <Badge variant="outline" className="flex gap-1 items-center">
                    <span>Coque:</span>
                    <span className="font-bold text-destructive">{getBackGradeDiscount(selectedGrade)}%</span>
                  </Badge>
                  <Badge variant="outline" className="flex gap-1 items-center">
                    <span>Général:</span>
                    <span className="font-bold text-destructive">{getGeneralGradeDiscount(selectedGrade)}%</span>
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  Les décotes sont plus élevées pour l'écran car il s'agit d'un composant critique
                </div>
              </div>
            </div>
            
            <div>
              <Label htmlFor="part">Composant à réparer</Label>
              <Select value={selectedPart} onValueChange={setSelectedPart}>
                <SelectTrigger id="part">
                  <SelectValue placeholder="Sélectionner un composant" />
                </SelectTrigger>
                <SelectContent>
                  {repairableParts.map((part) => (
                    <SelectItem key={part.id} value={part.id}>{part.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="text-sm text-muted-foreground mt-1">
                Coût de réparation: <span className="font-medium">{getDefaultRepairCost(selectedPart)}€</span>
              </div>
            </div>
            
            <Button className="w-full mt-4" onClick={calculatePrice}>
              Calculer le prix
            </Button>
          </CardContent>
        </Card>
      </div>
      
      {calculatedPrice !== null && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Résultat du calcul</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm text-muted-foreground">Prix de base</div>
                <div className="text-2xl font-bold">
                  {calculateTotalPrice(
                    deviceInfo.deviceType,
                    deviceInfo.brand,
                    deviceInfo.model,
                    { Storage: deviceInfo.storageCapacity }
                  )}€
                </div>
              </div>
              
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm text-muted-foreground">Décote (Grade {selectedGrade})</div>
                <div className="text-2xl font-bold text-red-500">
                  -{Math.round((calculateTotalPrice(
                    deviceInfo.deviceType,
                    deviceInfo.brand,
                    deviceInfo.model,
                    { Storage: deviceInfo.storageCapacity }
                  ) * getDiscountForGrade(selectedGrade)) / 100)}€
                </div>
              </div>
              
              <div className="p-4 bg-muted rounded-lg">
                <div className="text-sm text-muted-foreground">Coût de réparation</div>
                <div className="text-2xl font-bold text-red-500">
                  -{getDefaultRepairCost(selectedPart)}€
                </div>
              </div>
            </div>
            
            <div className="mt-6 p-6 bg-primary/10 rounded-lg text-center">
              <div className="text-sm text-muted-foreground mb-2">Prix de reprise estimé</div>
              <div className="text-4xl font-bold text-primary">{calculatedPrice}€</div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}