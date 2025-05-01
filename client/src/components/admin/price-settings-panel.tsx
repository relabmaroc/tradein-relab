import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Download, Upload, Plus, Trash, Save } from "lucide-react";

// Types pour les données de prix
interface DevicePricing {
  id: number;
  deviceType: string;
  brand: string;
  model: string;
  basePrice: number;
  storageUpcharges: {
    [key: string]: number;
  };
  colorUpcharges: {
    [key: string]: number;
  };
}

interface RepairCost {
  id: number;
  deviceType: string;
  brand: string;
  model: string;
  screenReplacement: number;
  batteryReplacement: number;
  backGlassReplacement: number;
  otherRepairs: {
    [key: string]: number;
  };
}

interface GradeDiscount {
  id: number;
  grade: string;
  discountPercentage: number;
  description: string;
}

// Composant principal pour les paramètres de prix
export function PriceSettingsPanel() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("device-pricing");
  
  // Requêtes pour récupérer les données
  const { data: devicePricing, isLoading: isPricingLoading } = useQuery({
    queryKey: ['/api/pricing/devices'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/pricing/devices');
        if (!res.ok) throw new Error('Failed to fetch device pricing');
        return await res.json();
      } catch (error) {
        console.error('Error fetching device pricing:', error);
        // Utiliser des données fictives pour le développement
        return [
          {
            id: 1,
            deviceType: "phone",
            brand: "Apple",
            model: "iPhone 13 Pro",
            basePrice: 599,
            storageUpcharges: {
              "128GB": 0,
              "256GB": 100,
              "512GB": 300,
              "1TB": 500
            },
            colorUpcharges: {
              "Graphite": 0,
              "Silver": 0,
              "Gold": 20,
              "Sierra Blue": 30
            }
          },
          {
            id: 2,
            deviceType: "phone",
            brand: "Samsung",
            model: "Galaxy S22",
            basePrice: 499,
            storageUpcharges: {
              "128GB": 0,
              "256GB": 80,
              "512GB": 250
            },
            colorUpcharges: {
              "Phantom Black": 0,
              "Phantom White": 0,
              "Green": 15,
              "Burgundy": 25
            }
          }
        ];
      }
    }
  });
  
  const { data: repairCosts, isLoading: isRepairCostsLoading } = useQuery({
    queryKey: ['/api/pricing/repairs'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/pricing/repairs');
        if (!res.ok) throw new Error('Failed to fetch repair costs');
        return await res.json();
      } catch (error) {
        console.error('Error fetching repair costs:', error);
        // Utiliser des données fictives pour le développement
        return [
          {
            id: 1,
            deviceType: "phone",
            brand: "Apple",
            model: "iPhone 13 Pro",
            screenReplacement: 279,
            batteryReplacement: 99,
            backGlassReplacement: 169,
            otherRepairs: {
              "Camera": 149,
              "Charging Port": 79
            }
          },
          {
            id: 2,
            deviceType: "phone",
            brand: "Samsung",
            model: "Galaxy S22",
            screenReplacement: 249,
            batteryReplacement: 89,
            backGlassReplacement: 149,
            otherRepairs: {
              "Camera": 129,
              "Charging Port": 69
            }
          }
        ];
      }
    }
  });
  
  const { data: gradeDiscounts, isLoading: isGradeDiscountsLoading } = useQuery({
    queryKey: ['/api/pricing/grades'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/pricing/grades');
        if (!res.ok) throw new Error('Failed to fetch grade discounts');
        return await res.json();
      } catch (error) {
        console.error('Error fetching grade discounts:', error);
        // Utiliser des données fictives pour le développement
        return [
          {
            id: 1,
            grade: "A+",
            discountPercentage: 0,
            description: "Excellent - comme neuf, aucun défaut"
          },
          {
            id: 2,
            grade: "A",
            discountPercentage: 10,
            description: "Très bon - signes d'usure minimes"
          },
          {
            id: 3,
            grade: "B",
            discountPercentage: 25,
            description: "Bon - légères rayures visibles, fonctionnel"
          },
          {
            id: 4,
            grade: "C",
            discountPercentage: 40,
            description: "Acceptable - usure modérée, entièrement fonctionnel"
          },
          {
            id: 5,
            grade: "D",
            discountPercentage: 60,
            description: "Mauvais - dommages visibles, fonctionnalité affectée"
          }
        ];
      }
    }
  });
  
  // Fonction pour télécharger les données au format CSV
  const downloadCSV = (data: any[], filename: string) => {
    if (!data || data.length === 0) return;
    
    // Déterminer les en-têtes CSV en fonction du type de données
    let headers: string[] = [];
    let rows: string[][] = [];
    
    if (filename.includes('device')) {
      headers = ['ID', 'Type', 'Marque', 'Modèle', 'Prix de base', 'Options de stockage', 'Options de couleur'];
      rows = data.map(item => [
        item.id.toString(),
        item.deviceType,
        item.brand,
        item.model,
        item.basePrice.toString(),
        JSON.stringify(item.storageUpcharges),
        JSON.stringify(item.colorUpcharges)
      ]);
    } else if (filename.includes('repair')) {
      headers = ['ID', 'Type', 'Marque', 'Modèle', 'Écran', 'Batterie', 'Vitre arrière', 'Autres réparations'];
      rows = data.map(item => [
        item.id.toString(),
        item.deviceType,
        item.brand,
        item.model,
        item.screenReplacement.toString(),
        item.batteryReplacement.toString(),
        item.backGlassReplacement.toString(),
        JSON.stringify(item.otherRepairs)
      ]);
    } else if (filename.includes('grade')) {
      headers = ['ID', 'Grade', 'Décote (%)', 'Description'];
      rows = data.map(item => [
        item.id.toString(),
        item.grade,
        item.discountPercentage.toString(),
        item.description
      ]);
    }
    
    // Créer le contenu CSV
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');
    
    // Créer un lien de téléchargement
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  // Mutations pour sauvegarder les données
  const updatePricingMutation = useMutation({
    mutationFn: async (data: DevicePricing[]) => {
      const res = await apiRequest("PUT", "/api/pricing/devices", data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Prix sauvegardés",
        description: "Les prix des appareils ont été mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pricing/devices'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de la sauvegarde des prix",
        variant: "destructive",
      });
    },
  });
  
  const updateRepairCostsMutation = useMutation({
    mutationFn: async (data: RepairCost[]) => {
      const res = await apiRequest("PUT", "/api/pricing/repairs", data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Coûts de réparation sauvegardés",
        description: "Les coûts de réparation ont été mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pricing/repairs'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de la sauvegarde des coûts de réparation",
        variant: "destructive",
      });
    },
  });
  
  const updateGradeDiscountsMutation = useMutation({
    mutationFn: async (data: GradeDiscount[]) => {
      const res = await apiRequest("PUT", "/api/pricing/grades", data);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Décotes sauvegardées",
        description: "Les décotes par grade ont été mises à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pricing/grades'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de la sauvegarde des décotes",
        variant: "destructive",
      });
    },
  });
  
  // États pour la modification des données
  const [editingPricing, setEditingPricing] = useState<DevicePricing[]>([]);
  const [editingRepairs, setEditingRepairs] = useState<RepairCost[]>([]);
  const [editingGrades, setEditingGrades] = useState<GradeDiscount[]>([]);
  
  // Initialiser les états d'édition lorsque les données sont chargées
  useState(() => {
    if (devicePricing) setEditingPricing([...devicePricing]);
    if (repairCosts) setEditingRepairs([...repairCosts]);
    if (gradeDiscounts) setEditingGrades([...gradeDiscounts]);
  });

  return (
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Paramètres de prix et coûts</h2>
      </div>
      
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-6">
          <TabsTrigger value="device-pricing">Prix des appareils</TabsTrigger>
          <TabsTrigger value="repair-costs">Coûts de réparation</TabsTrigger>
          <TabsTrigger value="grade-discounts">Décotes par grade</TabsTrigger>
        </TabsList>
        
        {/* Onglet Prix des appareils */}
        <TabsContent value="device-pricing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Prix des appareils</CardTitle>
              <CardDescription>
                Définissez les prix de base et les suppléments pour chaque modèle d'appareil
              </CardDescription>
              <div className="flex justify-end space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => downloadCSV(devicePricing || [], 'device-pricing.csv')}
                  disabled={isPricingLoading || !devicePricing}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger CSV
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => updatePricingMutation.mutate(editingPricing)}
                  disabled={updatePricingMutation.isPending}
                >
                  {updatePricingMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sauvegarde...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Sauvegarder
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isPricingLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : devicePricing && devicePricing.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Marque</TableHead>
                        <TableHead>Modèle</TableHead>
                        <TableHead>Prix de base</TableHead>
                        <TableHead>Stockage (suppl.)</TableHead>
                        <TableHead>Couleur (suppl.)</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {devicePricing.map((device, index) => (
                        <TableRow key={device.id}>
                          <TableCell>{device.brand}</TableCell>
                          <TableCell>{device.model}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingPricing[index]?.basePrice || device.basePrice}
                              onChange={(e) => {
                                const newPricing = [...editingPricing];
                                newPricing[index] = {
                                  ...newPricing[index],
                                  basePrice: parseInt(e.target.value)
                                };
                                setEditingPricing(newPricing);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              {Object.entries(device.storageUpcharges).map(([key, value]) => (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span>{key}:</span>
                                  <Input
                                    type="number"
                                    value={editingPricing[index]?.storageUpcharges[key] || value}
                                    onChange={(e) => {
                                      const newPricing = [...editingPricing];
                                      newPricing[index] = {
                                        ...newPricing[index],
                                        storageUpcharges: {
                                          ...newPricing[index].storageUpcharges,
                                          [key]: parseInt(e.target.value)
                                        }
                                      };
                                      setEditingPricing(newPricing);
                                    }}
                                    className="w-16 h-6"
                                  />
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              {Object.entries(device.colorUpcharges).map(([key, value]) => (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span>{key}:</span>
                                  <Input
                                    type="number"
                                    value={editingPricing[index]?.colorUpcharges[key] || value}
                                    onChange={(e) => {
                                      const newPricing = [...editingPricing];
                                      newPricing[index] = {
                                        ...newPricing[index],
                                        colorUpcharges: {
                                          ...newPricing[index].colorUpcharges,
                                          [key]: parseInt(e.target.value)
                                        }
                                      };
                                      setEditingPricing(newPricing);
                                    }}
                                    className="w-16 h-6"
                                  />
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Trash className="h-4 w-4 text-red-500" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Aucun prix d'appareil défini
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button variant="outline" size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Ajouter un modèle
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        {/* Onglet Coûts de réparation */}
        <TabsContent value="repair-costs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Coûts de réparation</CardTitle>
              <CardDescription>
                Définissez les coûts de réparation estimés pour les appareils
              </CardDescription>
              <div className="flex justify-end space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => downloadCSV(repairCosts || [], 'repair-costs.csv')}
                  disabled={isRepairCostsLoading || !repairCosts}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger CSV
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => updateRepairCostsMutation.mutate(editingRepairs)}
                  disabled={updateRepairCostsMutation.isPending}
                >
                  {updateRepairCostsMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sauvegarde...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Sauvegarder
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isRepairCostsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : repairCosts && repairCosts.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Marque</TableHead>
                        <TableHead>Modèle</TableHead>
                        <TableHead>Écran</TableHead>
                        <TableHead>Batterie</TableHead>
                        <TableHead>Vitre arrière</TableHead>
                        <TableHead>Autres réparations</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {repairCosts.map((repair, index) => (
                        <TableRow key={repair.id}>
                          <TableCell>{repair.brand}</TableCell>
                          <TableCell>{repair.model}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingRepairs[index]?.screenReplacement || repair.screenReplacement}
                              onChange={(e) => {
                                const newRepairs = [...editingRepairs];
                                newRepairs[index] = {
                                  ...newRepairs[index],
                                  screenReplacement: parseInt(e.target.value)
                                };
                                setEditingRepairs(newRepairs);
                              }}
                              className="w-20"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingRepairs[index]?.batteryReplacement || repair.batteryReplacement}
                              onChange={(e) => {
                                const newRepairs = [...editingRepairs];
                                newRepairs[index] = {
                                  ...newRepairs[index],
                                  batteryReplacement: parseInt(e.target.value)
                                };
                                setEditingRepairs(newRepairs);
                              }}
                              className="w-20"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingRepairs[index]?.backGlassReplacement || repair.backGlassReplacement}
                              onChange={(e) => {
                                const newRepairs = [...editingRepairs];
                                newRepairs[index] = {
                                  ...newRepairs[index],
                                  backGlassReplacement: parseInt(e.target.value)
                                };
                                setEditingRepairs(newRepairs);
                              }}
                              className="w-20"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              {Object.entries(repair.otherRepairs).map(([key, value]) => (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span>{key}:</span>
                                  <Input
                                    type="number"
                                    value={editingRepairs[index]?.otherRepairs[key] || value}
                                    onChange={(e) => {
                                      const newRepairs = [...editingRepairs];
                                      newRepairs[index] = {
                                        ...newRepairs[index],
                                        otherRepairs: {
                                          ...newRepairs[index].otherRepairs,
                                          [key]: parseInt(e.target.value)
                                        }
                                      };
                                      setEditingRepairs(newRepairs);
                                    }}
                                    className="w-16 h-6"
                                  />
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Trash className="h-4 w-4 text-red-500" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Aucun coût de réparation défini
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button variant="outline" size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Ajouter un modèle
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        {/* Onglet Décotes par grade */}
        <TabsContent value="grade-discounts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Décotes par grade</CardTitle>
              <CardDescription>
                Définissez les pourcentages de décote selon l'état de l'appareil
              </CardDescription>
              <div className="flex justify-end space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => downloadCSV(gradeDiscounts || [], 'grade-discounts.csv')}
                  disabled={isGradeDiscountsLoading || !gradeDiscounts}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger CSV
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => updateGradeDiscountsMutation.mutate(editingGrades)}
                  disabled={updateGradeDiscountsMutation.isPending}
                >
                  {updateGradeDiscountsMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sauvegarde...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Sauvegarder
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isGradeDiscountsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : gradeDiscounts && gradeDiscounts.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Grade</TableHead>
                        <TableHead>Décote (%)</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gradeDiscounts.map((grade, index) => (
                        <TableRow key={grade.id}>
                          <TableCell>
                            <Input
                              value={editingGrades[index]?.grade || grade.grade}
                              onChange={(e) => {
                                const newGrades = [...editingGrades];
                                newGrades[index] = {
                                  ...newGrades[index],
                                  grade: e.target.value
                                };
                                setEditingGrades(newGrades);
                              }}
                              className="w-16"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingGrades[index]?.discountPercentage || grade.discountPercentage}
                              onChange={(e) => {
                                const newGrades = [...editingGrades];
                                newGrades[index] = {
                                  ...newGrades[index],
                                  discountPercentage: parseInt(e.target.value)
                                };
                                setEditingGrades(newGrades);
                              }}
                              className="w-20"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              value={editingGrades[index]?.description || grade.description}
                              onChange={(e) => {
                                const newGrades = [...editingGrades];
                                newGrades[index] = {
                                  ...newGrades[index],
                                  description: e.target.value
                                };
                                setEditingGrades(newGrades);
                              }}
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Trash className="h-4 w-4 text-red-500" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Aucune décote par grade définie
                </div>
              )}
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button variant="outline" size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Ajouter un grade
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}