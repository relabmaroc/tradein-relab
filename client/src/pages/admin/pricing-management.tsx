import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useUserCurrency } from "@/hooks/use-user-currency";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { 
  Upload, 
  Download, 
  Plus, 
  Edit, 
  Save, 
  X, 
  Trash2, 
  RefreshCw,
  Search,
  Filter,
  FileSpreadsheet,
  TrendingUp
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { usePricingRules, PricingRulesUtil } from "@/hooks/use-pricing-rules";
import ExcelJS from "exceljs";
// Composants d'inventaire supprimés pour reset complet


// Define the 15 standard French repair categories
const STANDARD_REPAIR_TYPES = {
  ecran: 'Écran',
  batterie: 'Batterie',
  connecteur_de_charge: 'Connecteur de charge',
  haut_parleur: 'Haut-parleur',
  micro: 'Micro',
  camera: 'Caméra',
  boutons_physiques: 'Boutons physiques',
  tiroir_sim_sd: 'Tiroir SIM/SD',
  vibreur: 'Vibreur',
  capteurs: 'Capteurs',
  face_id: 'Face ID/Touch ID',
  wifi: 'WiFi',
  bluetooth: 'Bluetooth',
  antenne_reseau: 'Antenne réseau',
  carte_mere: 'Carte mère'
};

export default function PricingManagement() {
  const { toast } = useToast();
  const { currency } = useUserCurrency();
  const { data: pricingRules } = usePricingRules();
  
  // États pour les fichiers
  const [fileDevice, setFileDevice] = useState<File | null>(null);
  const [fileRepair, setFileRepair] = useState<File | null>(null);
  const [fileGrade, setFileGrade] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // États pour la décote batterie
  const [editingBatteryDiscount, setEditingBatteryDiscount] = useState(false);
  const [batteryDiscountRate, setBatteryDiscountRate] = useState<number>(pricingRules?.batteryDiscountRate || 0.7);
  const [editingSamsungBattery, setEditingSamsungBattery] = useState(false);
  const [samsungBatteryDeduction, setSamsungBatteryDeduction] = useState<number>(pricingRules?.samsungBatteryWeakDeduction ?? 500);
  
  // États pour l'édition
  const [editingDevice, setEditingDevice] = useState<number | null>(null);
  const [editingRepair, setEditingRepair] = useState<number | null>(null);
  const [editingGrade, setEditingGrade] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<any>({});
  const [repairEditValues, setRepairEditValues] = useState<any>({});

  // États pour le filtrage et la recherche
  // États pour la recherche et filtrage des prix d'appareils
  const [searchTerm, setSearchTerm] = useState("");
  const [filterBrand, setFilterBrand] = useState("");
  const [filterDeviceType, setFilterDeviceType] = useState("");

  // États pour la recherche et filtrage des coûts de réparation
  const [repairSearchTerm, setRepairSearchTerm] = useState("");
  const [repairFilterBrand, setRepairFilterBrand] = useState("");
  const [repairFilterDeviceType, setRepairFilterDeviceType] = useState("");

  // Mutation pour sauvegarder la décote batterie
  const updateBatteryDiscountMutation = useMutation({
    mutationFn: async (rate: number) => {
      const response = await apiRequest("PATCH", `/api/admin/pricing-rules/battery-discount`, { batteryDiscountRate: rate });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing-rules"] });
      setEditingBatteryDiscount(false);
      toast({
        title: "Taux de batterie mis à jour",
        description: `La décote batterie est maintenant ${data.batteryDiscountRate}% par % manquant.`,
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour la décote batterie.",
        variant: "destructive",
      });
    }
  });

  // Mutations pour les mises à jour
  const updateDeviceMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await apiRequest("PUT", `/api/admin/pricing/devices/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/devices"] });
      setEditingDevice(null);
      setEditValues({});
      toast({
        title: "Prix mis à jour",
        description: "Le prix de l'appareil a été mis à jour avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le prix.",
        variant: "destructive",
      });
    }
  });

  const deleteDeviceMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/pricing/devices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/devices"] });
      toast({
        title: "Prix supprimé",
        description: "Le prix de l'appareil a été supprimé.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le prix.",
        variant: "destructive",
      });
    }
  });

  // Mutation pour mettre à jour les grades
  const updateGradeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await apiRequest("PATCH", `/api/admin/pricing/grades/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
      refetchGrades(); // Force un refetch explicite
      setEditingGrade(null);
      setEditValues({});
      toast({
        title: "Grade mis à jour",
        description: "Le grade a été mis à jour avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le grade.",
        variant: "destructive",
      });
    }
  });

  // Mutation pour supprimer les grades
  const deleteGradeMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/pricing/grades/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
      refetchGrades(); // Force un refetch explicite
      toast({
        title: "Grade supprimé",
        description: "Le grade a été supprimé avec succès.",
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le grade.",
        variant: "destructive",
      });
    }
  });

  // Queries pour charger les données
  const { data: devicePricing = [], isLoading: isLoadingDevices, refetch: refetchDevices } = useQuery({
    queryKey: ["/api/admin/pricing/devices"],
    staleTime: 0, // Always refetch when invalidated
    gcTime: 0, // Don't cache for long
  });

  const { data: repairCosts = [], isLoading: isLoadingRepairs, refetch: refetchRepairs } = useQuery({
    queryKey: ["/api/admin/pricing/repairs"],
    staleTime: 0,
    gcTime: 0,
  });

  // Ensure repairCosts is properly typed as an array
  const repairCostsArray = Array.isArray(repairCosts) ? repairCosts : [];
  
  // Debug logs pour comprendre le problème d'affichage
  console.log("🔍 [DEBUG] Repair costs from API:", repairCosts);
  console.log("🔍 [DEBUG] Repair costs array:", repairCostsArray);
  console.log("🔍 [DEBUG] Array length:", repairCostsArray.length);
  console.log("🔍 [DEBUG] Loading state:", isLoadingRepairs);

  const { data: gradeDiscounts = [], isLoading: isLoadingGrades, refetch: refetchGrades } = useQuery({
    queryKey: ["/api/admin/pricing/grades"],
    staleTime: 0,
    gcTime: 0,
  });

  // Ensure gradeDiscounts is properly typed as an array
  const gradeDiscountsArray = Array.isArray(gradeDiscounts) ? gradeDiscounts : [];

  // Ensure devicePricing is properly typed as an array
  const devicePricingArray = Array.isArray(devicePricing) ? devicePricing : [];

  // Logique de filtrage pour les appareils
  const filteredDevices = devicePricingArray.filter((device: any) => {
    if (searchTerm === "") {
      // Pas de terme de recherche, on applique seulement les filtres
      const matchesBrand = filterBrand === "" || device.brand === filterBrand;
      const matchesDeviceType = filterDeviceType === "" || device.deviceType === filterDeviceType;
      return matchesBrand && matchesDeviceType;
    }
    
    // Créer une chaîne combinée pour une recherche plus flexible
    const searchableText = `${device.deviceType} ${device.brand} ${device.model}`.toLowerCase();
    const combinedModelText = `${device.brand} ${device.model}`.toLowerCase();
    const searchTermLower = searchTerm.toLowerCase();
    
    const matchesSearch = 
      device.deviceType.toLowerCase().includes(searchTermLower) ||
      device.brand.toLowerCase().includes(searchTermLower) ||
      device.model.toLowerCase().includes(searchTermLower) ||
      searchableText.includes(searchTermLower) ||
      combinedModelText.includes(searchTermLower);
    
    const matchesBrand = filterBrand === "" || device.brand === filterBrand;
    const matchesDeviceType = filterDeviceType === "" || device.deviceType === filterDeviceType;
    
    return matchesSearch && matchesBrand && matchesDeviceType;
  });

  // Extraire les marques et types d'appareils uniques pour les filtres (prix d'appareils)
  const uniqueBrands = Array.from(new Set(devicePricingArray.map((device: any) => device.brand))).filter(Boolean);
  const uniqueDeviceTypes = Array.from(new Set(devicePricingArray.map((device: any) => device.deviceType))).filter(Boolean);

  // Filtrage des coûts de réparation
  const filteredRepairCosts = repairCostsArray.filter((repair: any) => {
    if (!repair) return false;
    
    const searchTermLower = repairSearchTerm.toLowerCase();
    const searchableText = `${repair.deviceType} ${repair.brand} ${repair.model}`.toLowerCase();
    
    const matchesSearch = 
      repair.deviceType.toLowerCase().includes(searchTermLower) ||
      repair.brand.toLowerCase().includes(searchTermLower) ||
      repair.model.toLowerCase().includes(searchTermLower) ||
      searchableText.includes(searchTermLower);
    
    const matchesBrand = repairFilterBrand === "" || repair.brand === repairFilterBrand;
    const matchesDeviceType = repairFilterDeviceType === "" || repair.deviceType === repairFilterDeviceType;
    
    return matchesSearch && matchesBrand && matchesDeviceType;
  });

  // Extraire les marques et types d'appareils uniques pour les filtres (coûts de réparation)
  const repairUniqueBrands = Array.from(new Set(repairCostsArray.map((repair: any) => repair.brand))).filter(Boolean);
  const repairUniqueDeviceTypes = Array.from(new Set(repairCostsArray.map((repair: any) => repair.deviceType))).filter(Boolean);

  // Fonction pour télécharger les modèles
  const handleDownloadTemplate = async (type: string) => {
    console.log(`Generating ${type} template in XLSX format`);
    const workbook = new ExcelJS.Workbook();
    let fileName: string;

    if (type === 'devices') {
      const deviceData = [
        ['deviceType', 'brand', 'model', 'basePrice', '64GB', '128GB', '256GB', '512GB', '1TB'],
        ['iPhone', 'Apple', 'iPhone 13', 3000, 0, 0, 300, 600, 1000],
        ['iPhone', 'Apple', 'iPhone 14', 4000, 0, 0, 400, 800, 1200],
        ['iPhone', 'Apple', 'iPhone 15 Pro Max', 7300, 0, 0, 500, 1000, 1500]
      ];
      const worksheet = workbook.addWorksheet('Devices');
      deviceData.forEach((row) => {
        worksheet.addRow(row);
      });
      fileName = 'devices_template.xlsx';
    } else if (type === 'repairs') {
      const repairHeaders = [
        'deviceType', 'brand', 'model', 'écran', 'batterie', 'connecteur_de_charge', 
        'haut_parleur', 'micro', 'caméra', 'boutons_physiques', 'tiroir_sim_sd', 
        'vibreur', 'capteurs', 'face_id', 'wifi', 'bluetooth', 'antenne_réseau', 'carte_mère'
      ];
      const repairData = [
        repairHeaders,
        ['iPhone', 'Apple', 'iPhone 13', 80, 50, 60, 40, 35, 70, 45, 25, 30, 55, 90, 30, 25, 40, 150],
        ['iPhone', 'Apple', 'iPhone 14', 85, 55, 65, 45, 40, 75, 50, 30, 35, 60, 95, 35, 30, 45, 160]
      ];
      const worksheet = workbook.addWorksheet('Repairs');
      repairData.forEach((row) => {
        worksheet.addRow(row);
      });
      fileName = 'repairs_template.xlsx';
    } else if (type === 'grades') {
      const gradeData = [
        ['type', 'grade', 'discountPercentage'],
        ['ecran', 'A+', 0],
        ['ecran', 'A', 5],
        ['ecran', 'B+', 10],
        ['ecran', 'B', 15],
        ['coque', 'A+', 0],
        ['coque', 'A', 5],
        ['coque', 'B+', 10],
        ['coque', 'B', 15]
      ];
      const worksheet = workbook.addWorksheet('Grades');
      gradeData.forEach((row) => {
        worksheet.addRow(row);
      });
      fileName = 'grades_template.xlsx';
    } else {
      return;
    }

    // Générer et télécharger le fichier XLSX
    try {
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      console.log(`Successfully downloaded ${fileName}`);
    } catch (error) {
      console.error('Error generating XLSX file:', error);
      toast({
        title: "Erreur",
        description: "Impossible de générer le fichier template",
        variant: "destructive",
      });
    }
  };

  // Fonction pour importer les fichiers
  const handleFileUpload = async (type: string) => {
    const file = type === "device" ? fileDevice : type === "repair" ? fileRepair : fileGrade;
    
    if (!file) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un fichier",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      // Correction des URLs pour correspondre aux routes backend
      const uploadUrls = {
        device: "/api/admin/pricing/devices/upload",
        repair: "/api/admin/pricing/repairs/upload", 
        grade: "/api/admin/pricing/grades/upload"
      };
      
      const uploadUrl = uploadUrls[type as keyof typeof uploadUrls];
      await apiRequest("POST", uploadUrl, formData);
      
      // Force page reload to ensure fresh data
      window.location.reload();
      
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Erreur d'import",
        description: "Impossible d'importer le fichier. Vérifiez le format.",
        variant: "destructive",
      });
      setIsUploading(false);
    }
  };

  return (
      <div className="container mx-auto py-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Gestion des Prix</h1>
          <p className="text-muted-foreground">
            Importez et configurez les prix des appareils, les coûts de réparation et les grades.
          </p>
        </div>

        <Tabs defaultValue="devices" className="space-y-6">
          <TabsList>
            <TabsTrigger value="devices">Prix des appareils</TabsTrigger>
            <TabsTrigger value="repairs">Coûts de réparation</TabsTrigger>
            <TabsTrigger value="grades">Grades</TabsTrigger>
            <TabsTrigger value="battery">🔋 Décote Batterie</TabsTrigger>
            <TabsTrigger value="inventory">Inventaire & Recommandations</TabsTrigger>
          </TabsList>

          {/* Onglet Prix des appareils */}
          <TabsContent value="devices">
            <div className="grid gap-6">
              {/* Import appareils */}
              <Card>
                <CardHeader>
                  <CardTitle>Importer les prix des appareils</CardTitle>
                  <CardDescription>
                    Importer un fichier Excel contenant les prix des appareils par modèle et capacité de stockage.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="device-file">Fichier des prix (.xlsx)</Label>
                      <Input 
                        id="device-file" 
                        type="file" 
                        accept=".xlsx,.xls"
                        onChange={(e) => setFileDevice(e.target.files?.[0] || null)}
                        className="mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Format: deviceType,brand,model,storage,basePrice
                      </p>
                    </div>
                    <div className="flex items-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleDownloadTemplate("devices")}
                        className="flex items-center"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Télécharger le modèle
                      </Button>
                      <Button
                        onClick={() => handleFileUpload("device")} 
                        disabled={!fileDevice || isUploading}
                        className="flex items-center"
                      >
                        {isUploading ? (
                          <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="mr-2 h-4 w-4" />
                        )}
                        {isUploading ? "Import en cours..." : "Importer"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Liste des prix des appareils */}
              <Card>
                <CardHeader>
                  <CardTitle>Prix des appareils actuels</CardTitle>
                  <CardDescription>
                    Liste des prix par modèle et capacité de stockage.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoadingDevices ? (
                    <div className="flex items-center justify-center p-8">
                      <RefreshCw className="h-6 w-6 animate-spin" />
                      <span className="ml-2">Chargement des prix des appareils...</span>
                    </div>
                  ) : devicePricing && Array.isArray(devicePricing) && devicePricing.length > 0 ? (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <p className="text-sm text-muted-foreground">
                          {filteredDevices.length} sur {devicePricingArray.length} appareils affichés
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            // Add new device price
                          }}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Ajouter un prix
                        </Button>
                      </div>

                      {/* Barre de recherche et filtres */}
                      <div className="flex flex-col sm:flex-row gap-4 p-4 bg-muted/50 rounded-lg">
                        <div className="flex-1">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                            <Input
                              placeholder="Rechercher par type, marque ou modèle..."
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              className="pl-10"
                            />
                          </div>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="min-w-[150px]">
                            <select
                              value={filterDeviceType}
                              onChange={(e) => setFilterDeviceType(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                            >
                              <option value="">Tous les types</option>
                              {uniqueDeviceTypes.map(type => (
                                <option key={type} value={type}>{type}</option>
                              ))}
                            </select>
                          </div>
                          
                          <div className="min-w-[120px]">
                            <select
                              value={filterBrand}
                              onChange={(e) => setFilterBrand(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                            >
                              <option value="">Toutes les marques</option>
                              {uniqueBrands.map(brand => (
                                <option key={brand} value={brand}>{brand}</option>
                              ))}
                            </select>
                          </div>
                          
                          {(searchTerm || filterBrand || filterDeviceType) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSearchTerm("");
                                setFilterBrand("");
                                setFilterDeviceType("");
                              }}
                              className="whitespace-nowrap"
                            >
                              <X className="h-4 w-4 mr-2" />
                              Effacer
                            </Button>
                          )}
                        </div>
                      </div>
                      
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Type</TableHead>
                              <TableHead>Marque</TableHead>
                              <TableHead>Modèle</TableHead>
                              <TableHead>Prix de base</TableHead>
                              <TableHead>+64GB</TableHead>
                              <TableHead>+128GB</TableHead>
                              <TableHead>+256GB</TableHead>
                              <TableHead>+512GB</TableHead>
                              <TableHead>+1TB</TableHead>
                              <TableHead className="w-[120px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {isLoadingDevices ? (
                              <TableRow>
                                <TableCell colSpan={9} className="text-center py-4">
                                  Chargement des données...
                                </TableCell>
                              </TableRow>
                            ) : filteredDevices.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={9} className="text-center py-4">
                                  {searchTerm || filterBrand || filterDeviceType ? 
                                    "Aucun appareil ne correspond aux critères de recherche" : 
                                    "Aucune donnée disponible"
                                  }
                                </TableCell>
                              </TableRow>
                            ) : filteredDevices.map((device: any, index: number) => {
                              console.log('Rendering device:', device);
                              const storageUpcharges = device.storageUpcharges || {};
                              const basePrice = device.basePrice || 0;
                              
                              return (
                                <TableRow key={device.id || index}>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        value={editValues.deviceType || device.deviceType}
                                        onChange={(e) => setEditValues({...editValues, deviceType: e.target.value})}
                                        className="min-w-[120px]"
                                      />
                                    ) : (
                                      device.deviceType
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <span className="font-semibold">{device.brand}</span>
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        value={editValues.model || device.model}
                                        onChange={(e) => setEditValues({...editValues, model: e.target.value})}
                                        className="min-w-[120px]"
                                      />
                                    ) : (
                                      device.model
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.basePrice ?? device.basePrice}
                                        onChange={(e) => setEditValues({...editValues, basePrice: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${device.basePrice.toFixed(2)} ${currency}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage64GB ?? (storageUpcharges['64GB'] || 0)}
                                        onChange={(e) => setEditValues({...editValues, storage64GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(storageUpcharges['64GB'] || 0).toFixed(2)} ${currency}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage128GB ?? (storageUpcharges['128GB'] || 0)}
                                        onChange={(e) => setEditValues({...editValues, storage128GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(storageUpcharges['128GB'] || 0).toFixed(2)} ${currency}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage256GB ?? (storageUpcharges['256GB'] || 0)}
                                        onChange={(e) => setEditValues({...editValues, storage256GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(storageUpcharges['256GB'] || 0).toFixed(2)} ${currency}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage512GB ?? (storageUpcharges['512GB'] || 0)}
                                        onChange={(e) => setEditValues({...editValues, storage512GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(storageUpcharges['512GB'] || 0).toFixed(2)} ${currency}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage1TB ?? (storageUpcharges['1TB'] || 0)}
                                        onChange={(e) => setEditValues({...editValues, storage1TB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(storageUpcharges['1TB'] || 0).toFixed(2)} ${currency}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex gap-1">
                                      {editingDevice === device.id ? (
                                        <>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => updateDeviceMutation.mutate({ id: device.id, data: editValues })}
                                            disabled={updateDeviceMutation.isPending}
                                          >
                                            <Save className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => {
                                              setEditingDevice(null);
                                              setEditValues({});
                                            }}
                                          >
                                            <X className="h-4 w-4" />
                                          </Button>
                                        </>
                                      ) : (
                                        <>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => {
                                              setEditingDevice(device.id);
                                              setEditValues({
                                                deviceType: device.deviceType,
                                                model: device.model,
                                                basePrice: device.basePrice
                                              });
                                            }}
                                          >
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => {
                                              if (confirm("Êtes-vous sûr de vouloir supprimer ce prix ?")) {
                                                deleteDeviceMutation.mutate(device.id);
                                              }
                                            }}
                                            disabled={deleteDeviceMutation.isPending}
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">Aucun prix d'appareil configuré.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Onglet Coûts de réparation */}
          <TabsContent value="repairs">
            <div className="grid gap-6">
              {/* Import coûts de réparation */}
              <Card>
                <CardHeader>
                  <CardTitle>Importer les coûts de réparation</CardTitle>
                  <CardDescription>
                    Importer un fichier Excel contenant les coûts de réparation par type de défaut.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="repair-cost-file">Fichier des coûts (.xlsx)</Label>
                      <Input 
                        id="repair-cost-file" 
                        type="file" 
                        accept=".xlsx,.xls"
                        onChange={(e) => setFileRepair(e.target.files?.[0] || null)}
                        className="mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Format Excel: deviceType, brand, model + 15 colonnes de réparation
                      </p>
                    </div>
                    <div className="flex items-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleDownloadTemplate("repairs")}
                        className="flex items-center"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Télécharger le modèle
                      </Button>
                      <Button
                        onClick={() => handleFileUpload("repair")} 
                        disabled={!fileRepair || isUploading}
                        className="flex items-center"
                      >
                        {isUploading ? (
                          <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="mr-2 h-4 w-4" />
                        )}
                        {isUploading ? "Import en cours..." : "Importer"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Liste des coûts de réparation */}
              <Card>
                <CardHeader>
                  <CardTitle>Coûts de réparation actuels</CardTitle>
                  <CardDescription>
                    Coûts de réparation organisés par appareil et type de réparation.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoadingRepairs ? (
                    <div className="flex items-center justify-center p-8">
                      <RefreshCw className="h-6 w-6 animate-spin" />
                      <span className="ml-2">Chargement des coûts de réparation...</span>
                    </div>
                  ) : repairCostsArray && repairCostsArray.length > 0 ? (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <p className="text-sm text-muted-foreground">
                          {repairCostsArray.length} coûts de réparation configurés
                        </p>
                        <div className="flex gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={async () => {
                              try {
                                await apiRequest("POST", "/api/admin/pricing/repairs/migrate");
                                queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/repairs"] });
                                toast({
                                  title: "Migration réussie",
                                  description: "Les données de réparation ont été migrées vers la structure complète avec tous les types de réparation.",
                                });
                              } catch (error) {
                                toast({
                                  title: "Erreur de migration",
                                  description: "Impossible de migrer les données.",
                                  variant: "destructive",
                                });
                              }
                            }}
                          >
                            <RefreshCw className="h-4 w-4 mr-2" />
                            Migrer vers structure complète
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              // Add new repair cost
                            }}
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            Ajouter un coût
                          </Button>
                        </div>
                      </div>

                      {/* Barre de recherche et filtres pour les coûts de réparation */}
                      <div className="flex flex-col sm:flex-row gap-4 p-4 bg-muted/50 rounded-lg">
                        <div className="flex-1">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                            <Input
                              placeholder="Rechercher par type, marque ou modèle..."
                              value={repairSearchTerm}
                              onChange={(e) => setRepairSearchTerm(e.target.value)}
                              className="pl-10"
                            />
                          </div>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="min-w-[150px]">
                            <select
                              value={repairFilterDeviceType}
                              onChange={(e) => setRepairFilterDeviceType(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                            >
                              <option value="">Tous les types</option>
                              {repairUniqueDeviceTypes.map(type => (
                                <option key={type} value={type}>{type}</option>
                              ))}
                            </select>
                          </div>
                          
                          <div className="min-w-[120px]">
                            <select
                              value={repairFilterBrand}
                              onChange={(e) => setRepairFilterBrand(e.target.value)}
                              className="w-full px-3 py-2 text-sm border border-input bg-background rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent"
                            >
                              <option value="">Toutes les marques</option>
                              {repairUniqueBrands.map(brand => (
                                <option key={brand} value={brand}>{brand}</option>
                              ))}
                            </select>
                          </div>
                          
                          {(repairSearchTerm || repairFilterBrand || repairFilterDeviceType) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setRepairSearchTerm("");
                                setRepairFilterBrand("");
                                setRepairFilterDeviceType("");
                              }}
                              className="shrink-0"
                            >
                              <X className="h-4 w-4 mr-2" />
                              Effacer
                            </Button>
                          )}
                        </div>
                      </div>
                      
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Appareil</TableHead>
                              <TableHead>Marque</TableHead>
                              <TableHead>Modèle</TableHead>
                              {Object.entries(STANDARD_REPAIR_TYPES).map(([key, label]) => (
                                <TableHead key={key} className="text-xs">
                                  {label}
                                </TableHead>
                              ))}
                              <TableHead className="w-[120px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(() => {
                              console.log("🔍 [RENDER] Starting to render repair costs table");
                              console.log("🔍 [RENDER] repairCostsArray:", repairCostsArray);
                              
                              // Group filtered repair costs by device and model
                              const groupedRepairs = filteredRepairCosts.reduce((acc: any, repair: any) => {
                                console.log("🔍 [RENDER] Processing repair item:", repair);
                                
                                const key = `${repair.deviceType}-${repair.brand || ''}-${repair.model || ''}`;
                                if (!acc[key]) {
                                  acc[key] = {
                                    id: repair.id, // Conserver l'ID pour les mises à jour
                                    deviceType: repair.deviceType,
                                    brand: repair.brand || '',
                                    model: repair.model || '',
                                    repairs: {}
                                  };
                                }
                                
                                // Add repairs from the simplified structure
                                if (repair.repairs && typeof repair.repairs === 'object') {
                                  console.log("🔍 [RENDER] Adding repairs:", repair.repairs);
                                  acc[key].repairs = { ...acc[key].repairs, ...repair.repairs };
                                } else if (repair.repairTypes && typeof repair.repairTypes === 'object') {
                                  console.log("🔍 [RENDER] Adding repairTypes:", repair.repairTypes);
                                  acc[key].repairs = { ...acc[key].repairs, ...repair.repairTypes };
                                } else {
                                  console.log("🔍 [RENDER] No repairs/repairTypes found in:", repair);
                                }
                                
                                return acc;
                              }, {});
                              
                              console.log("🔍 [RENDER] Final groupedRepairs:", groupedRepairs);
                              
                              return Object.values(groupedRepairs).map((group: any, index: number) => {
                                return (
                                  <TableRow key={index}>
                                    <TableCell>{group.deviceType}</TableCell>
                                    <TableCell><span className="font-semibold">{group.brand}</span></TableCell>
                                    <TableCell>{group.model || '-'}</TableCell>
                                    {Object.keys(STANDARD_REPAIR_TYPES).map((repairKey: string) => (
                                      <TableCell key={repairKey}>
                                        {editingRepair === index ? (
                                          <Input
                                            type="text"
                                            value={repairEditValues[repairKey] !== undefined ? String(repairEditValues[repairKey]) : String(group.repairs[repairKey] || 0)}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              setRepairEditValues({
                                                ...repairEditValues, 
                                                [repairKey]: value === '' ? 0 : (parseFloat(value) || 0)
                                              });
                                            }}
                                            className="w-20"
                                            placeholder="Prix"
                                            onFocus={(e) => e.target.select()}
                                          />
                                        ) : (
                                          `${(group.repairs[repairKey] || 0).toFixed(0)} ${currency}`
                                        )}
                                      </TableCell>
                                    ))}
                                    <TableCell>
                                      <div className="flex gap-1">
                                        {editingRepair === index ? (
                                          <>
                                            <Button 
                                              variant="ghost" 
                                              size="icon"
                                              onClick={async () => {
                                                try {
                                                  console.log("Attempting to save repair cost for index:", index);
                                                  console.log("Current repairEditValues:", repairEditValues);
                                                  
                                                  // Get the ID from the group (assuming we have access to it)
                                                  const repairId = group.id; // Assuming the repair cost record has an ID
                                                  
                                                  if (!repairId) {
                                                    throw new Error("ID de coût de réparation manquant");
                                                  }
                                                  
                                                  // Filter out only the repair cost values (exclude metadata)
                                                  const repairs = Object.keys(repairEditValues).reduce((acc, key) => {
                                                    if (key !== 'deviceType' && key !== 'brand' && key !== 'model') {
                                                      acc[key] = repairEditValues[key];
                                                    }
                                                    return acc;
                                                  }, {} as any);
                                                  
                                                  const updateData = {
                                                    deviceType: group.deviceType,
                                                    brand: group.brand,
                                                    model: group.model,
                                                    repairs: repairs
                                                  };
                                                  
                                                  console.log(`Requête API: PUT /api/admin/pricing/repairs/${repairId}`, {
                                                    headers: { Accept: "application/json", "Content-Type": "application/json" },
                                                    data: "données présentes"
                                                  });
                                                  
                                                  await apiRequest("PUT", `/api/admin/pricing/repairs/${repairId}`, updateData);
                                                  queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/repairs"] });
                                                  
                                                  toast({
                                                    title: "Modifications sauvegardées",
                                                    description: "Les coûts de réparation ont été mis à jour.",
                                                  });
                                                  setEditingRepair(null);
                                                  setRepairEditValues({});
                                                } catch (error) {
                                                  console.error("Save error:", error);
                                                  toast({
                                                    title: "Erreur",
                                                    description: "Impossible de sauvegarder les modifications.",
                                                    variant: "destructive",
                                                  });
                                                }
                                              }}
                                            >
                                              <Save className="h-4 w-4" />
                                            </Button>
                                            <Button 
                                              variant="ghost" 
                                              size="icon"
                                              onClick={() => {
                                                setEditingRepair(null);
                                                setRepairEditValues({});
                                              }}
                                            >
                                              <X className="h-4 w-4" />
                                            </Button>
                                          </>
                                        ) : (
                                          <>
                                            <Button 
                                              variant="ghost" 
                                              size="icon"
                                              onClick={() => {
                                                console.log('Starting edit for index:', index);
                                                console.log('Group repairs:', group.repairs);
                                                setEditingRepair(index);
                                                setRepairEditValues({
                                                  deviceType: group.deviceType,
                                                  brand: group.brand,
                                                  model: group.model,
                                                  ...group.repairs
                                                });
                                                console.log('Repair edit values set:', {
                                                  deviceType: group.deviceType,
                                                  brand: group.brand,
                                                  model: group.model,
                                                  ...group.repairs
                                                });
                                              }}
                                            >
                                              <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button 
                                              variant="ghost" 
                                              size="icon"
                                              onClick={async () => {
                                                if (confirm("Êtes-vous sûr de vouloir supprimer ces coûts de réparation ?")) {
                                                  try {
                                                    // Delete repair costs for this device
                                                    await apiRequest("DELETE", `/api/admin/pricing/repairs`, {
                                                      deviceType: group.deviceType,
                                                      brand: group.brand,
                                                      model: group.model
                                                    });
                                                    queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/repairs"] });
                                                    
                                                    toast({
                                                      title: "Coûts supprimés",
                                                      description: "Les coûts de réparation ont été supprimés avec succès.",
                                                    });
                                                  } catch (error) {
                                                    toast({
                                                      title: "Erreur",
                                                      description: "Impossible de supprimer les coûts.",
                                                      variant: "destructive",
                                                    });
                                                  }
                                                }
                                              }}
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                );
                              });
                            })()}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">Aucun coût de réparation configuré.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Onglet Grades */}
          <TabsContent value="grades">
            <div className="grid gap-6">
              {/* Import grades */}
              <Card>
                <CardHeader>
                  <CardTitle>Importer les grades</CardTitle>
                  <CardDescription>
                    Importer un fichier Excel contenant les grades et leurs pourcentages de déduction.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="grade-file">Fichier des grades (.xlsx)</Label>
                      <Input 
                        id="grade-file" 
                        type="file" 
                        accept=".xlsx,.xls"
                        onChange={(e) => setFileGrade(e.target.files?.[0] || null)}
                        className="mt-1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        Format: grade,discountPercentage
                      </p>
                    </div>
                    <div className="flex items-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleDownloadTemplate("grades")}
                        className="flex items-center"
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Télécharger le modèle
                      </Button>
                      <Button
                        onClick={() => handleFileUpload("grade")} 
                        disabled={!fileGrade || isUploading}
                        className="flex items-center"
                      >
                        <Upload className="mr-2 h-4 w-4" />
                        Importer
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Liste des grades */}
              <Card>
                <CardHeader>
                  <CardTitle>Grades actuels</CardTitle>
                  <CardDescription>
                    Liste des grades et leurs pourcentages de déduction.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoadingGrades ? (
                    <div className="flex items-center justify-center p-8">
                      <RefreshCw className="h-6 w-6 animate-spin" />
                      <span className="ml-2">Chargement des grades...</span>
                    </div>
                  ) : gradeDiscountsArray && gradeDiscountsArray.length > 0 ? (
                    <div className="space-y-4">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Type de grade</TableHead>
                            <TableHead>Grade</TableHead>
                            <TableHead>Pourcentage de déduction</TableHead>
                            <TableHead className="w-[120px]">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {gradeDiscountsArray
                            .sort((a: any, b: any) => {
                              const typeOrder = ['ecran', 'coque', 'cote_droit', 'cote_gauche', 'cote_haut', 'cote_bas'];
                              const typeA = typeOrder.indexOf(a.type);
                              const typeB = typeOrder.indexOf(b.type);
                              if (typeA !== typeB) return (typeA === -1 ? 99 : typeA) - (typeB === -1 ? 99 : typeB);
                              const gradeOrder = ['A', 'B', 'C', 'D'];
                              return gradeOrder.indexOf(a.grade) - gradeOrder.indexOf(b.grade);
                            })
                            .map((grade: any, index: number) => {
                            const typeLabels: Record<string, string> = {
                              ecran: 'Écran',
                              coque: 'Coque',
                              cote_droit: 'Côté Droit',
                              cote_gauche: 'Côté Gauche',
                              cote_haut: 'Côté Haut',
                              cote_bas: 'Côté Bas',
                            };
                            return (
                            <TableRow key={grade.id || index}>
                              <TableCell className="font-medium">
                                {typeLabels[grade.type] || grade.type}
                              </TableCell>
                              <TableCell className="font-medium">
                                {grade.grade}
                              </TableCell>
                              <TableCell>
                                {editingGrade === grade.id ? (
                                  <div className="flex items-center gap-2">
                                    <Input
                                      type="number"
                                      step="0.5"
                                      min="0"
                                      max="100"
                                      value={editValues.discountPercentage ?? grade.discountPercentage}
                                      onChange={(e) => setEditValues({
                                        ...editValues, 
                                        discountPercentage: parseFloat(e.target.value) || 0
                                      })}
                                      className="w-24"
                                      autoFocus
                                    />
                                    <span>%</span>
                                  </div>
                                ) : (
                                  `${grade.discountPercentage}%`
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  {editingGrade === grade.id ? (
                                    <>
                                      <Button 
                                        variant="ghost" 
                                        size="icon"
                                        onClick={() => {
                                          updateGradeMutation.mutate({
                                            id: grade.id,
                                            data: {
                                              discountPercentage: editValues.discountPercentage ?? grade.discountPercentage
                                            }
                                          });
                                        }}
                                        disabled={updateGradeMutation.isPending}
                                      >
                                        <Save className="h-4 w-4" />
                                      </Button>
                                      <Button 
                                        variant="ghost" 
                                        size="icon"
                                        onClick={() => {
                                          setEditingGrade(null);
                                          setEditValues({});
                                        }}
                                      >
                                        <X className="h-4 w-4" />
                                      </Button>
                                    </>
                                  ) : (
                                    <>
                                      <Button 
                                        variant="ghost" 
                                        size="icon"
                                        onClick={() => {
                                          setEditingGrade(grade.id);
                                          setEditValues({
                                            discountPercentage: grade.discountPercentage
                                          });
                                        }}
                                      >
                                        <Edit className="h-4 w-4" />
                                      </Button>
                                      <Button 
                                        variant="ghost" 
                                        size="icon"
                                        onClick={() => {
                                          if (confirm("Êtes-vous sûr de vouloir supprimer ce grade ?")) {
                                            deleteGradeMutation.mutate(grade.id);
                                          }
                                        }}
                                        disabled={deleteGradeMutation.isPending}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );})}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">Aucun grade configuré.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Onglet Décote Batterie */}
          <TabsContent value="battery">
            <div className="grid gap-6">
              <Card className="border-blue-200 bg-blue-50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    🔋 Configuration de la décote batterie
                  </CardTitle>
                  <CardDescription>
                    Configurez le pourcentage de décote appliqué par chaque % manquant de capacité batterie
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="bg-white p-6 rounded-lg border border-blue-200">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-1">Taux de décote actuel :</p>
                          <p className="text-4xl font-bold text-blue-600">{pricingRules?.batteryDiscountRate || 0.7}%</p>
                          <p className="text-xs text-gray-500 mt-3">
                            <strong>Formule de calcul:</strong>
                          </p>
                          <p className="text-xs text-gray-600 mt-1">
                            (100 - capacité batterie %) × taux = pourcentage de décote
                          </p>
                          <p className="text-xs text-gray-500 mt-3">
                            <strong>Exemple:</strong> Batterie à 80% → 20% manquant × {pricingRules?.batteryDiscountRate || 0.7}% = <span className="font-semibold text-blue-600">{((100 - 80) * (pricingRules?.batteryDiscountRate || 0.7)).toFixed(2)}% de décote</span>
                          </p>
                        </div>
                        <div className="flex flex-col justify-center">
                          {editingBatteryDiscount ? (
                            <>
                              <Label htmlFor="battery-rate">Nouveau taux de décote (%)</Label>
                              <div className="flex items-center gap-2 mt-2 mb-4">
                                <Input
                                  id="battery-rate"
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max="10"
                                  value={batteryDiscountRate}
                                  onChange={(e) => setBatteryDiscountRate(parseFloat(e.target.value) || 0)}
                                  className="flex-1"
                                  data-testid="input-battery-discount-rate"
                                />
                                <span className="text-lg font-semibold">%</span>
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  onClick={async () => {
                                    try {
                                      const updatedRules = {
                                        ...pricingRules,
                                        batteryDiscountRate
                                      };
                                      await apiRequest("PUT", "/api/admin/pricing-rules", updatedRules);
                                      queryClient.invalidateQueries({ queryKey: ['/api/admin/pricing-rules'] });
                                      toast({
                                        title: "Taux de décote batterie mis à jour",
                                        description: `Nouveau taux: ${batteryDiscountRate}%`
                                      });
                                      setEditingBatteryDiscount(false);
                                    } catch (error) {
                                      toast({
                                        title: "Erreur",
                                        description: "Impossible de sauvegarder le taux de décote.",
                                        variant: "destructive",
                                      });
                                    }
                                  }}
                                  data-testid="button-save-battery-discount"
                                >
                                  <Save className="h-4 w-4 mr-2" />
                                  Sauvegarder
                                </Button>
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setBatteryDiscountRate(pricingRules?.batteryDiscountRate || 0.7);
                                    setEditingBatteryDiscount(false);
                                  }}
                                  data-testid="button-cancel-battery-discount"
                                >
                                  <X className="h-4 w-4 mr-1" />
                                  Annuler
                                </Button>
                              </div>
                            </>
                          ) : (
                            <Button
                              onClick={() => {
                                setBatteryDiscountRate(pricingRules?.batteryDiscountRate || 0.7);
                                setEditingBatteryDiscount(true);
                              }}
                              size="lg"
                              data-testid="button-edit-battery-discount"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Modifier le taux
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    <Card className="border-amber-200 bg-amber-50">
                      <CardHeader>
                        <CardTitle className="text-sm">ℹ️ Impact de la décote batterie (Apple)</CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm text-gray-600">
                        <ul className="space-y-2 list-disc list-inside">
                          <li>Une batterie à <strong>100%</strong> n'applique <strong>pas de décote</strong></li>
                          <li>Une batterie à <strong>90%</strong> applique une décote de <strong>10% × {pricingRules?.batteryDiscountRate || 0.7}% = {((100 - 90) * (pricingRules?.batteryDiscountRate || 0.7)).toFixed(2)}%</strong></li>
                          <li>Une batterie à <strong>80%</strong> applique une décote de <strong>20% × {pricingRules?.batteryDiscountRate || 0.7}% = {((100 - 80) * (pricingRules?.batteryDiscountRate || 0.7)).toFixed(2)}%</strong></li>
                          <li>Cette décote est appliquée sur le prix final après tous les autres ajustements</li>
                        </ul>
                      </CardContent>
                    </Card>

                    {/* Samsung battery weak deduction */}
                    <Card className="border-green-200 bg-green-50">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          🔋 Décote batterie faible Samsung
                        </CardTitle>
                        <CardDescription>
                          Montant fixe déduit lorsque la batterie Samsung ne tient pas la charge (test "holds-charge" échoué)
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="bg-white p-6 rounded-lg border border-green-200">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <p className="text-sm font-medium text-gray-700 mb-1">Décote actuelle :</p>
                              <p className="text-4xl font-bold text-green-600">{pricingRules?.samsungBatteryWeakDeduction ?? 500} DHS</p>
                              <p className="text-xs text-gray-500 mt-3">
                                <strong>Logique:</strong> Batterie normale → 0 DHS | Batterie faible → {pricingRules?.samsungBatteryWeakDeduction ?? 500} DHS déduits
                              </p>
                            </div>
                            <div className="flex flex-col justify-center">
                              {editingSamsungBattery ? (
                                <>
                                  <Label htmlFor="samsung-battery-deduction">Montant de la décote (DHS)</Label>
                                  <div className="flex items-center gap-2 mt-2 mb-4">
                                    <Input
                                      id="samsung-battery-deduction"
                                      type="number"
                                      step="50"
                                      min="0"
                                      value={samsungBatteryDeduction}
                                      onChange={(e) => setSamsungBatteryDeduction(parseFloat(e.target.value) || 0)}
                                      className="flex-1"
                                    />
                                    <span className="text-lg font-semibold">DHS</span>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      onClick={async () => {
                                        try {
                                          const updatedRules = {
                                            ...pricingRules,
                                            samsungBatteryWeakDeduction: samsungBatteryDeduction
                                          };
                                          await apiRequest("PUT", "/api/admin/pricing-rules", updatedRules);
                                          queryClient.invalidateQueries({ queryKey: ['/api/admin/pricing-rules'] });
                                          toast({
                                            title: "Décote batterie Samsung mise à jour",
                                            description: `Nouveau montant: ${samsungBatteryDeduction} DHS`
                                          });
                                          setEditingSamsungBattery(false);
                                        } catch (error) {
                                          toast({
                                            title: "Erreur",
                                            description: "Impossible de sauvegarder.",
                                            variant: "destructive",
                                          });
                                        }
                                      }}
                                    >
                                      <Save className="h-4 w-4 mr-2" />
                                      Sauvegarder
                                    </Button>
                                    <Button
                                      variant="outline"
                                      onClick={() => {
                                        setSamsungBatteryDeduction(pricingRules?.samsungBatteryWeakDeduction ?? 500);
                                        setEditingSamsungBattery(false);
                                      }}
                                    >
                                      <X className="h-4 w-4 mr-1" />
                                      Annuler
                                    </Button>
                                  </div>
                                </>
                              ) : (
                                <Button
                                  onClick={() => {
                                    setSamsungBatteryDeduction(pricingRules?.samsungBatteryWeakDeduction ?? 500);
                                    setEditingSamsungBattery(true);
                                  }}
                                  size="lg"
                                >
                                  <Edit className="h-4 w-4 mr-2" />
                                  Modifier le montant
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Onglet Inventaire - Supprimé pour reset complet */}
          <TabsContent value="inventory">
            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <FileSpreadsheet className="mr-2 h-5 w-5" />
                    Fonctionnalités d'inventaire
                  </CardTitle>
                  <CardDescription>
                    Les fonctionnalités d'inventaire et de recommandations ont été supprimées pour permettre un nouveau départ.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8">
                    <p className="text-muted-foreground mb-4">
                      Cette section sera reconstruite avec une nouvelle approche pour éviter les problèmes précédents.
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Les systèmes de pricing (coefficient et dynamique) restent disponibles dans les autres onglets.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
    </div>
  );
}