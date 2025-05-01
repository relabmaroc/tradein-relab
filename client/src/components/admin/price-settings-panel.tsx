import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Download, Save, Plus, Trash, Upload, HelpCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

// Types pour les données de prix
interface DevicePricing {
  id: number;
  deviceType: string;
  brand: string;
  model: string;
  basePrice: number;
  storageUpcharges: Record<string, number>;
  colorUpcharges: Record<string, number>;
}

interface RepairCost {
  id: number;
  deviceType: string;
  brand: string;
  model: string;
  screenReplacement: number;
  batteryReplacement: number;
  backGlassReplacement: number;
  otherRepairs: Record<string, number>;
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
  
  // DEMO MODE: Données de démo pour les prix
  const demoDevicePricing: DevicePricing[] = [
    {
      id: 1,
      deviceType: "phone",
      brand: "Apple",
      model: "iPhone 14",
      basePrice: 650,
      storageUpcharges: {"128GB": 50, "256GB": 150, "512GB": 250},
      colorUpcharges: {"Noir": 0, "Blanc": 0, "Or": 20}
    },
    {
      id: 2,
      deviceType: "phone",
      brand: "Samsung",
      model: "Galaxy S23",
      basePrice: 600,
      storageUpcharges: {"128GB": 0, "256GB": 100, "512GB": 200},
      colorUpcharges: {"Noir": 0, "Blanc": 0, "Bleu": 10}
    },
    {
      id: 3,
      deviceType: "phone",
      brand: "Google",
      model: "Pixel 7",
      basePrice: 500,
      storageUpcharges: {"128GB": 0, "256GB": 80},
      colorUpcharges: {"Noir": 0, "Blanc": 0}
    }
  ];

  const demoRepairCosts: RepairCost[] = [
    {
      id: 1,
      deviceType: "phone",
      brand: "Apple",
      model: "iPhone 14",
      screenReplacement: 200,
      batteryReplacement: 80,
      backGlassReplacement: 100,
      otherRepairs: {"Port de charge": 60, "Caméra": 90}
    },
    {
      id: 2,
      deviceType: "phone",
      brand: "Samsung",
      model: "Galaxy S23",
      screenReplacement: 180,
      batteryReplacement: 70,
      backGlassReplacement: 90,
      otherRepairs: {"Port de charge": 50, "Caméra": 80}
    },
    {
      id: 3,
      deviceType: "phone",
      brand: "Google",
      model: "Pixel 7",
      screenReplacement: 160,
      batteryReplacement: 65,
      backGlassReplacement: 80,
      otherRepairs: {"Port de charge": 45, "Caméra": 70}
    }
  ];

  const demoGradeDiscounts: GradeDiscount[] = [
    {
      id: 1,
      grade: "A+",
      discountPercentage: 0,
      description: "État neuf, aucun défaut"
    },
    {
      id: 2,
      grade: "A",
      discountPercentage: 10,
      description: "Excellent état, défauts mineurs non visibles"
    },
    {
      id: 3,
      grade: "B",
      discountPercentage: 20,
      description: "Bon état, quelques rayures visibles"
    },
    {
      id: 4,
      grade: "C",
      discountPercentage: 35,
      description: "État moyen, rayures visibles et signes d'usure"
    },
    {
      id: 5,
      grade: "D",
      discountPercentage: 50,
      description: "État médiocre, dommages visibles"
    }
  ];

  // DEMO MODE: Simulation des requêtes API
  const { data: devicePricing, isLoading: isPricingLoading } = useQuery({
    queryKey: ['/api/pricing/devices'],
    queryFn: async () => {
      // Simuler un délai réseau
      await new Promise((resolve) => setTimeout(resolve, 500));
      console.log("Chargement des prix des appareils (mode démo)");
      return demoDevicePricing;
    }
  });
  
  const { data: repairCosts, isLoading: isRepairCostsLoading } = useQuery({
    queryKey: ['/api/pricing/repairs'],
    queryFn: async () => {
      // Simuler un délai réseau
      await new Promise((resolve) => setTimeout(resolve, 600));
      console.log("Chargement des coûts de réparation (mode démo)");
      return demoRepairCosts;
    }
  });
  
  const { data: gradeDiscounts, isLoading: isGradeDiscountsLoading } = useQuery({
    queryKey: ['/api/pricing/grades'],
    queryFn: async () => {
      // Simuler un délai réseau
      await new Promise((resolve) => setTimeout(resolve, 700));
      console.log("Chargement des décotes par grade (mode démo)");
      return demoGradeDiscounts;
    }
  });
  
  // États pour la modification des données
  const [editingPricing, setEditingPricing] = useState<DevicePricing[]>([]);
  const [editingRepairs, setEditingRepairs] = useState<RepairCost[]>([]);
  const [editingGrades, setEditingGrades] = useState<GradeDiscount[]>([]);
  
  // Initialiser les états d'édition lorsque les données sont chargées
  useEffect(() => {
    if (devicePricing && devicePricing.length > 0) {
      setEditingPricing([...devicePricing]);
    }
  }, [devicePricing]);
  
  useEffect(() => {
    if (repairCosts && repairCosts.length > 0) {
      setEditingRepairs([...repairCosts]);
    }
  }, [repairCosts]);
  
  useEffect(() => {
    if (gradeDiscounts && gradeDiscounts.length > 0) {
      setEditingGrades([...gradeDiscounts]);
    }
  }, [gradeDiscounts]);
  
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
  
  // Fonctions pour gérer l'importation CSV
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importDataType, setImportDataType] = useState<"device-pricing" | "repair-costs" | "grade-discounts" | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [showImportHelp, setShowImportHelp] = useState(false);
  const [importConfirmData, setImportConfirmData] = useState<any[] | null>(null);
  
  // Fonction pour déclencher le sélecteur de fichier
  const triggerFileInput = (dataType: "device-pricing" | "repair-costs" | "grade-discounts") => {
    setImportDataType(dataType);
    setImportError(null);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };
  
  // Fonction pour parser le CSV et valider son contenu
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setImportError("Aucun fichier sélectionné");
      return;
    }
    
    // Réinitialiser le champ de fichier pour permettre la sélection du même fichier
    event.target.value = '';
    
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const csvContent = e.target?.result as string;
        const rows = csvContent.split('\n').map(row => row.split(','));
        
        // Extraire les en-têtes et les données
        const headers = rows[0];
        const dataRows = rows.slice(1).filter(row => row.length === headers.length);
        
        let parsedData: any[] = [];
        
        if (importDataType === "device-pricing") {
          parsedData = dataRows.map(row => {
            try {
              return {
                id: parseInt(row[0]) || Date.now() + Math.floor(Math.random() * 1000),
                deviceType: row[1],
                brand: row[2],
                model: row[3],
                basePrice: parseFloat(row[4]),
                storageUpcharges: JSON.parse(row[5]),
                colorUpcharges: JSON.parse(row[6])
              };
            } catch (e) {
              throw new Error(`Erreur de format sur la ligne: ${row.join(',')}`);
            }
          });
        } else if (importDataType === "repair-costs") {
          parsedData = dataRows.map(row => {
            try {
              return {
                id: parseInt(row[0]) || Date.now() + Math.floor(Math.random() * 1000),
                deviceType: row[1],
                brand: row[2],
                model: row[3],
                screenReplacement: parseFloat(row[4]),
                batteryReplacement: parseFloat(row[5]),
                backGlassReplacement: parseFloat(row[6]),
                otherRepairs: JSON.parse(row[7])
              };
            } catch (e) {
              throw new Error(`Erreur de format sur la ligne: ${row.join(',')}`);
            }
          });
        } else if (importDataType === "grade-discounts") {
          parsedData = dataRows.map(row => {
            try {
              return {
                id: parseInt(row[0]) || Date.now() + Math.floor(Math.random() * 1000),
                grade: row[1],
                discountPercentage: parseFloat(row[2]),
                description: row[3]
              };
            } catch (e) {
              throw new Error(`Erreur de format sur la ligne: ${row.join(',')}`);
            }
          });
        }
        
        // Vérifier que les données sont valides
        if (parsedData.length === 0) {
          setImportError("Le fichier CSV ne contient pas de données valides");
          return;
        }
        
        // Afficher la confirmation avant d'importer
        setImportConfirmData(parsedData);
        
      } catch (error: any) {
        setImportError(`Erreur lors de l'analyse du fichier: ${error.message}`);
      }
    };
    
    reader.onerror = () => {
      setImportError("Erreur lors de la lecture du fichier");
    };
    
    reader.readAsText(file);
  };
  
  // Fonction pour confirmer l'importation
  const confirmImport = () => {
    if (!importConfirmData || !importDataType) return;
    
    try {
      // Mettre à jour les données selon le type
      if (importDataType === "device-pricing") {
        setEditingPricing(importConfirmData);
        updatePricingMutation.mutate(importConfirmData);
      } else if (importDataType === "repair-costs") {
        setEditingRepairs(importConfirmData);
        updateRepairCostsMutation.mutate(importConfirmData);
      } else if (importDataType === "grade-discounts") {
        setEditingGrades(importConfirmData);
        updateGradeDiscountsMutation.mutate(importConfirmData);
      }
      
      // Réinitialiser l'état
      setImportConfirmData(null);
      setImportDataType(null);
      
      toast({
        title: "Importation réussie",
        description: "Les données ont été importées et sauvegardées avec succès",
      });
    } catch (error: any) {
      setImportError(`Erreur lors de l'importation: ${error.message}`);
    }
  };
  
  // Fonction pour annuler l'importation
  const cancelImport = () => {
    setImportConfirmData(null);
    setImportDataType(null);
  };
  
  // Fonction pour télécharger un modèle CSV vide
  const downloadTemplateCSV = (type: "device-pricing" | "repair-costs" | "grade-discounts") => {
    let headers: string[] = [];
    let sampleData: string[] = [];
    
    if (type === "device-pricing") {
      headers = ['ID', 'Type', 'Marque', 'Modèle', 'Prix de base', 'Options de stockage', 'Options de couleur'];
      sampleData = ['123', 'phone', 'Apple', 'iPhone 15', '800', '{"64GB":0,"128GB":100,"256GB":200}', '{"Noir":0,"Blanc":0,"Or":50}'];
    } else if (type === "repair-costs") {
      headers = ['ID', 'Type', 'Marque', 'Modèle', 'Écran', 'Batterie', 'Vitre arrière', 'Autres réparations'];
      sampleData = ['123', 'phone', 'Apple', 'iPhone 15', '250', '80', '150', '{"Port de charge":60,"Caméra":100}'];
    } else if (type === "grade-discounts") {
      headers = ['ID', 'Grade', 'Décote (%)', 'Description'];
      sampleData = ['123', 'A+', '0', 'État neuf, aucun défaut'];
    }
    
    const csvContent = [
      headers.join(','),
      sampleData.join(',')
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `modele-${type}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  // DEMO MODE: Mutations simulées pour sauvegarder les données
  const updatePricingMutation = useMutation({
    mutationFn: async (data: DevicePricing[]) => {
      // Simuler un délai réseau
      await new Promise((resolve) => setTimeout(resolve, 800));
      console.log("Mise à jour des prix des appareils (mode démo)", data);
      return data;
    },
    onSuccess: (data) => {
      // Mettre à jour manuellement le cache de react-query
      queryClient.setQueryData(['/api/pricing/devices'], data);
      
      toast({
        title: "Prix sauvegardés",
        description: "Les prix des appareils ont été mis à jour avec succès (mode démo)",
      });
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
      // Simuler un délai réseau
      await new Promise((resolve) => setTimeout(resolve, 800));
      console.log("Mise à jour des coûts de réparation (mode démo)", data);
      return data;
    },
    onSuccess: (data) => {
      // Mettre à jour manuellement le cache de react-query
      queryClient.setQueryData(['/api/pricing/repairs'], data);
      
      toast({
        title: "Coûts de réparation sauvegardés",
        description: "Les coûts de réparation ont été mis à jour avec succès (mode démo)",
      });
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
      // Simuler un délai réseau
      await new Promise((resolve) => setTimeout(resolve, 800));
      console.log("Mise à jour des décotes par grade (mode démo)", data);
      return data;
    },
    onSuccess: (data) => {
      // Mettre à jour manuellement le cache de react-query
      queryClient.setQueryData(['/api/pricing/grades'], data);
      
      toast({
        title: "Décotes sauvegardées",
        description: "Les décotes par grade ont été mises à jour avec succès (mode démo)",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de la sauvegarde des décotes",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="container mx-auto py-4">
      {/* Input de fichier caché pour l'importation */}
      <input 
        type="file" 
        ref={fileInputRef} 
        style={{ display: 'none' }} 
        accept=".csv" 
        onChange={handleFileUpload}
      />
      
      {/* Dialog d'aide sur l'importation CSV */}
      <Dialog open={showImportHelp} onOpenChange={setShowImportHelp}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Comment importer des données CSV</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p>Pour importer correctement vos données, veuillez suivre ces instructions:</p>
            
            <div className="space-y-2">
              <h3 className="font-semibold">1. Téléchargez un modèle</h3>
              <p>Commencez par télécharger un modèle CSV pour le type de données que vous souhaitez importer:</p>
              <div className="flex space-x-2 mt-2">
                <Button variant="outline" size="sm" onClick={() => downloadTemplateCSV("device-pricing")}>
                  <Download className="mr-2 h-4 w-4" />
                  Modèle Prix Appareils
                </Button>
                <Button variant="outline" size="sm" onClick={() => downloadTemplateCSV("repair-costs")}>
                  <Download className="mr-2 h-4 w-4" />
                  Modèle Coûts Réparation
                </Button>
                <Button variant="outline" size="sm" onClick={() => downloadTemplateCSV("grade-discounts")}>
                  <Download className="mr-2 h-4 w-4" />
                  Modèle Décotes
                </Button>
              </div>
            </div>
            
            <div className="space-y-2">
              <h3 className="font-semibold">2. Complétez le modèle</h3>
              <p>Remplissez le modèle CSV avec vos données en respectant le format.</p>
              <ul className="list-disc pl-6 space-y-1">
                <li>Respectez les types de données (nombres, texte, JSON)</li>
                <li>Pour les champs JSON (options de stockage, couleurs, autres réparations), utilisez un format valide: {`{"cle1":valeur1,"cle2":valeur2}`}</li>
                <li>Vous pouvez laisser la colonne ID vide pour les nouvelles entrées</li>
              </ul>
            </div>
            
            <div className="space-y-2">
              <h3 className="font-semibold">3. Importez votre fichier</h3>
              <p>Cliquez sur le bouton "Importer CSV" dans l'onglet correspondant aux données que vous souhaitez importer.</p>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowImportHelp(false)}>Fermer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* AlertDialog de confirmation d'importation */}
      <AlertDialog open={importConfirmData !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer l'importation</AlertDialogTitle>
            <AlertDialogDescription>
              Vous êtes sur le point d'importer {importConfirmData?.length || 0} entrées. 
              Cette action remplacera les données existantes. Voulez-vous continuer?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelImport}>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={confirmImport}>Confirmer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Paramètres de prix et coûts</h2>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => setShowImportHelp(true)}
        >
          <HelpCircle className="mr-2 h-4 w-4" />
          Aide à l'importation
        </Button>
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
                  disabled={isPricingLoading || !devicePricing || devicePricing.length === 0}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger CSV
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => triggerFileInput("device-pricing")}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Importer CSV
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => updatePricingMutation.mutate(editingPricing)}
                  disabled={updatePricingMutation.isPending || editingPricing.length === 0}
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
                        <TableHead>Stockage</TableHead>
                        <TableHead>Couleur</TableHead>
                        <TableHead>Actions</TableHead>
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
                              value={editingPricing[index]?.basePrice || 0}
                              onChange={(e) => {
                                const newPricing = [...editingPricing];
                                newPricing[index] = {
                                  ...newPricing[index],
                                  basePrice: parseInt(e.target.value) || 0
                                };
                                setEditingPricing(newPricing);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              {Object.entries(device.storageUpcharges || {}).map(([key, value]) => (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span>{key}:</span>
                                  <Input
                                    type="number"
                                    value={editingPricing[index]?.storageUpcharges?.[key] || 0}
                                    onChange={(e) => {
                                      const newPricing = [...editingPricing];
                                      newPricing[index] = {
                                        ...newPricing[index],
                                        storageUpcharges: {
                                          ...newPricing[index].storageUpcharges,
                                          [key]: parseInt(e.target.value) || 0
                                        }
                                      };
                                      setEditingPricing(newPricing);
                                    }}
                                    className="w-16"
                                  />
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              {Object.entries(device.colorUpcharges || {}).map(([key, value]) => (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span>{key}:</span>
                                  <Input
                                    type="number"
                                    value={editingPricing[index]?.colorUpcharges?.[key] || 0}
                                    onChange={(e) => {
                                      const newPricing = [...editingPricing];
                                      newPricing[index] = {
                                        ...newPricing[index],
                                        colorUpcharges: {
                                          ...newPricing[index].colorUpcharges,
                                          [key]: parseInt(e.target.value) || 0
                                        }
                                      };
                                      setEditingPricing(newPricing);
                                    }}
                                    className="w-16"
                                  />
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                const newPricing = [...editingPricing];
                                newPricing.splice(index, 1);
                                setEditingPricing(newPricing);
                              }}
                            >
                              <Trash className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <p className="text-muted-foreground mb-4">Aucun prix d'appareil configuré</p>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setEditingPricing([
                        ...editingPricing,
                        {
                          id: Date.now(),
                          deviceType: "phone",
                          brand: "Marque",
                          model: "Modèle",
                          basePrice: 0,
                          storageUpcharges: { "32GB": 0, "64GB": 0, "128GB": 0 },
                          colorUpcharges: { "Noir": 0, "Blanc": 0 }
                        }
                      ]);
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Ajouter un appareil
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Onglet Coûts de réparation */}
        <TabsContent value="repair-costs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Coûts de réparation</CardTitle>
              <CardDescription>
                Définissez les coûts de réparation pour chaque modèle d'appareil
              </CardDescription>
              <div className="flex justify-end space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => downloadCSV(repairCosts || [], 'repair-costs.csv')}
                  disabled={isRepairCostsLoading || !repairCosts || repairCosts.length === 0}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger CSV
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => triggerFileInput("repair-costs")}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Importer CSV
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => updateRepairCostsMutation.mutate(editingRepairs)}
                  disabled={updateRepairCostsMutation.isPending || editingRepairs.length === 0}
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
                        <TableHead>Actions</TableHead>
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
                              value={editingRepairs[index]?.screenReplacement || 0}
                              onChange={(e) => {
                                const newRepairs = [...editingRepairs];
                                newRepairs[index] = {
                                  ...newRepairs[index],
                                  screenReplacement: parseInt(e.target.value) || 0
                                };
                                setEditingRepairs(newRepairs);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingRepairs[index]?.batteryReplacement || 0}
                              onChange={(e) => {
                                const newRepairs = [...editingRepairs];
                                newRepairs[index] = {
                                  ...newRepairs[index],
                                  batteryReplacement: parseInt(e.target.value) || 0
                                };
                                setEditingRepairs(newRepairs);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingRepairs[index]?.backGlassReplacement || 0}
                              onChange={(e) => {
                                const newRepairs = [...editingRepairs];
                                newRepairs[index] = {
                                  ...newRepairs[index],
                                  backGlassReplacement: parseInt(e.target.value) || 0
                                };
                                setEditingRepairs(newRepairs);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="text-xs">
                              {Object.entries(repair.otherRepairs || {}).map(([key, value]) => (
                                <div key={key} className="flex items-center gap-2 mb-1">
                                  <span>{key}:</span>
                                  <Input
                                    type="number"
                                    value={editingRepairs[index]?.otherRepairs?.[key] || 0}
                                    onChange={(e) => {
                                      const newRepairs = [...editingRepairs];
                                      newRepairs[index] = {
                                        ...newRepairs[index],
                                        otherRepairs: {
                                          ...newRepairs[index].otherRepairs,
                                          [key]: parseInt(e.target.value) || 0
                                        }
                                      };
                                      setEditingRepairs(newRepairs);
                                    }}
                                    className="w-16"
                                  />
                                </div>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                const newRepairs = [...editingRepairs];
                                newRepairs.splice(index, 1);
                                setEditingRepairs(newRepairs);
                              }}
                            >
                              <Trash className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <p className="text-muted-foreground mb-4">Aucun coût de réparation configuré</p>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setEditingRepairs([
                        ...editingRepairs,
                        {
                          id: Date.now(),
                          deviceType: "phone",
                          brand: "Marque",
                          model: "Modèle",
                          screenReplacement: 0,
                          batteryReplacement: 0,
                          backGlassReplacement: 0,
                          otherRepairs: { "Camera": 0, "Charging Port": 0 }
                        }
                      ]);
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Ajouter un appareil
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Onglet Décotes par grade */}
        <TabsContent value="grade-discounts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Décotes par grade</CardTitle>
              <CardDescription>
                Définissez les pourcentages de décote pour chaque grade d'appareil
              </CardDescription>
              <div className="flex justify-end space-x-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => downloadCSV(gradeDiscounts || [], 'grade-discounts.csv')}
                  disabled={isGradeDiscountsLoading || !gradeDiscounts || gradeDiscounts.length === 0}
                >
                  <Download className="mr-2 h-4 w-4" />
                  Télécharger CSV
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => triggerFileInput("grade-discounts")}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Importer CSV
                </Button>
                <Button 
                  variant="default" 
                  size="sm" 
                  onClick={() => updateGradeDiscountsMutation.mutate(editingGrades)}
                  disabled={updateGradeDiscountsMutation.isPending || editingGrades.length === 0}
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
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gradeDiscounts.map((grade, index) => (
                        <TableRow key={grade.id}>
                          <TableCell>
                            <Input
                              value={editingGrades[index]?.grade || ""}
                              onChange={(e) => {
                                const newGrades = [...editingGrades];
                                newGrades[index] = {
                                  ...newGrades[index],
                                  grade: e.target.value
                                };
                                setEditingGrades(newGrades);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={editingGrades[index]?.discountPercentage || 0}
                              onChange={(e) => {
                                const newGrades = [...editingGrades];
                                newGrades[index] = {
                                  ...newGrades[index],
                                  discountPercentage: parseInt(e.target.value) || 0
                                };
                                setEditingGrades(newGrades);
                              }}
                              className="w-24"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              value={editingGrades[index]?.description || ""}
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
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                const newGrades = [...editingGrades];
                                newGrades.splice(index, 1);
                                setEditingGrades(newGrades);
                              }}
                            >
                              <Trash className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="mt-4">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setEditingGrades([
                          ...editingGrades,
                          {
                            id: Date.now(),
                            grade: "Nouveau grade",
                            discountPercentage: 0,
                            description: "Description du grade"
                          }
                        ]);
                      }}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Ajouter un grade
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <p className="text-muted-foreground mb-4">Aucune décote par grade configurée</p>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setEditingGrades([
                        {
                          id: Date.now(),
                          grade: "A+",
                          discountPercentage: 0,
                          description: "Comme neuf, aucun défaut"
                        },
                        {
                          id: Date.now() + 1,
                          grade: "B",
                          discountPercentage: 20,
                          description: "Bon état, légères rayures visibles"
                        },
                        {
                          id: Date.now() + 2,
                          grade: "C",
                          discountPercentage: 40,
                          description: "État moyen, marques visibles d'usure"
                        }
                      ]);
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Ajouter les grades par défaut
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}