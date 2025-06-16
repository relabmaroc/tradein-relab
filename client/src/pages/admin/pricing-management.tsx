import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
  RefreshCw 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import * as XLSX from "xlsx";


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
  
  // États pour les fichiers
  const [fileDevice, setFileDevice] = useState<File | null>(null);
  const [fileRepair, setFileRepair] = useState<File | null>(null);
  const [fileGrade, setFileGrade] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // États pour l'édition
  const [editingDevice, setEditingDevice] = useState<number | null>(null);
  const [editingRepair, setEditingRepair] = useState<number | null>(null);
  const [editingGrade, setEditingGrade] = useState<number | null>(null);
  const [editValues, setEditValues] = useState<any>({});
  const [repairEditValues, setRepairEditValues] = useState<any>({});

  // Queries pour charger les données
  const { data: devicePricing = [], isLoading: isLoadingDevices } = useQuery({
    queryKey: ["/api/admin/pricing/devices"],
  });

  const { data: repairCosts = [], isLoading: isLoadingRepairs } = useQuery({
    queryKey: ["/api/admin/pricing/repairs"],
  });

  // Ensure repairCosts is properly typed as an array
  const repairCostsArray = Array.isArray(repairCosts) ? repairCosts : [];

  const { data: gradeDiscounts = [], isLoading: isLoadingGrades } = useQuery({
    queryKey: ["/api/admin/pricing/grades"],
  });

  // Fonction pour télécharger les modèles
  const handleDownloadTemplate = (type: string) => {
    console.log(`Generating ${type} template in XLSX format`);
    let workbook: XLSX.WorkBook;
    let fileName: string;

    if (type === 'devices') {
      const deviceData = [
        ['deviceType', 'brand', 'model', 'storage', 'basePrice'],
        ['iPhone', 'Apple', 'iPhone 13', '128GB', 600],
        ['iPhone', 'Apple', 'iPhone 14', '256GB', 750]
      ];
      workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(deviceData);
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Devices');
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
      workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(repairData);
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Repairs');
      fileName = 'repairs_template.xlsx';
    } else if (type === 'grades') {
      const gradeData = [
        ['grade', 'discountPercentage'],
        ['A+', 0],
        ['A', 5],
        ['B+', 10],
        ['B', 15],
        ['C', 25],
        ['D', 40]
      ];
      workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(gradeData);
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Grades');
      fileName = 'grades_template.xlsx';
    } else {
      return;
    }

    // Générer et télécharger le fichier XLSX
    try {
      const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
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
      
      await apiRequest("POST", `/api/admin/pricing/${type}s/upload`, formData);
      
      // Invalider les caches pour recharger les données
      queryClient.invalidateQueries({ queryKey: [`/api/admin/pricing/${type}s`] });
      
      toast({
        title: "Import réussi",
        description: `Le fichier de ${type}s a été importé avec succès.`,
      });
      
      // Reset du fichier
      if (type === "device") setFileDevice(null);
      else if (type === "repair") setFileRepair(null);
      else setFileGrade(null);
      
    } catch (error) {
      toast({
        title: "Erreur d'import",
        description: "Impossible d'importer le fichier. Vérifiez le format.",
        variant: "destructive",
      });
    } finally {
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
                        <Upload className="mr-2 h-4 w-4" />
                        Importer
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
                          {devicePricing.length} prix d'appareils configurés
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
                      
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Type</TableHead>
                              <TableHead>Modèle</TableHead>
                              <TableHead>64GB</TableHead>
                              <TableHead>128GB</TableHead>
                              <TableHead>256GB</TableHead>
                              <TableHead>512GB</TableHead>
                              <TableHead>1TB</TableHead>
                              <TableHead className="w-[120px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {devicePricing.map((device: any, index: number) => {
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
                                    {editingDevice === device.id ? (
                                      <Input
                                        value={editValues.model || device.model}
                                        onChange={(e) => setEditValues({...editValues, model: e.target.value})}
                                        className="min-w-[120px]"
                                      />
                                    ) : (
                                      `${device.brand} ${device.model}`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage64GB ?? (basePrice + (storageUpcharges['64GB'] || 0))}
                                        onChange={(e) => setEditValues({...editValues, storage64GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(basePrice + (storageUpcharges['64GB'] || 0)).toFixed(2)} €`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage128GB ?? (basePrice + (storageUpcharges['128GB'] || 0))}
                                        onChange={(e) => setEditValues({...editValues, storage128GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(basePrice + (storageUpcharges['128GB'] || 0)).toFixed(2)} €`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage256GB ?? (basePrice + (storageUpcharges['256GB'] || 0))}
                                        onChange={(e) => setEditValues({...editValues, storage256GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(basePrice + (storageUpcharges['256GB'] || 0)).toFixed(2)} €`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage512GB ?? (basePrice + (storageUpcharges['512GB'] || 0))}
                                        onChange={(e) => setEditValues({...editValues, storage512GB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(basePrice + (storageUpcharges['512GB'] || 0)).toFixed(2)} €`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingDevice === device.id ? (
                                      <Input
                                        type="number"
                                        value={editValues.storage1TB ?? (basePrice + (storageUpcharges['1TB'] || 0))}
                                        onChange={(e) => setEditValues({...editValues, storage1TB: parseFloat(e.target.value)})}
                                        className="min-w-[80px]"
                                      />
                                    ) : (
                                      `${(basePrice + (storageUpcharges['1TB'] || 0)).toFixed(2)} €`
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex gap-1">
                                      {editingDevice === device.id ? (
                                        <>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={async () => {
                                              try {
                                                await apiRequest("PUT", `/api/admin/pricing/devices/${device.id}`, editValues);
                                                queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/devices"] });
                                                setEditingDevice(null);
                                                setEditValues({});
                                                toast({
                                                  title: "Prix mis à jour",
                                                  description: "Le prix de l'appareil a été mis à jour avec succès.",
                                                });
                                              } catch (error) {
                                                toast({
                                                  title: "Erreur",
                                                  description: "Impossible de mettre à jour le prix.",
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
                                            onClick={async () => {
                                              if (confirm("Êtes-vous sûr de vouloir supprimer ce prix ?")) {
                                                try {
                                                  await apiRequest("DELETE", `/api/admin/pricing/devices/${device.id}`);
                                                  queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/devices"] });
                                                  toast({
                                                    title: "Prix supprimé",
                                                    description: "Le prix de l'appareil a été supprimé.",
                                                  });
                                                } catch (error) {
                                                  toast({
                                                    title: "Erreur",
                                                    description: "Impossible de supprimer le prix.",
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
                        <Upload className="mr-2 h-4 w-4" />
                        Importer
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
                      
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Appareil</TableHead>
                              <TableHead>Modèle</TableHead>
                              {(() => {
                                // Get all unique repair types from the data for headers
                                const allRepairTypes = new Set<string>();
                                repairCosts.forEach((repair: any) => {
                                  if (repair.otherRepairs && typeof repair.otherRepairs === 'object') {
                                    Object.keys(repair.otherRepairs).forEach(key => allRepairTypes.add(key));
                                  }
                                });
                                const sortedTypes = Array.from(allRepairTypes).sort();
                                console.log("Available repair types for headers:", sortedTypes);
                                return sortedTypes.map(repairType => (
                                  <TableHead key={repairType} className="text-xs">
                                    {repairType}
                                  </TableHead>
                                ));
                              })()}
                              <TableHead className="w-[120px]">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(() => {
                              // Group repair costs by device and model
                              const groupedRepairs = repairCosts.reduce((acc: any, repair: any) => {
                                const key = `${repair.deviceType}-${repair.brand || ''}-${repair.model || ''}`;
                                if (!acc[key]) {
                                  acc[key] = {
                                    deviceType: repair.deviceType,
                                    brand: repair.brand || '',
                                    model: repair.model || '',
                                    repairs: {}
                                  };
                                }
                                
                                // Map common repair types to French names
                                const repairTypeMapping: { [key: string]: string } = {
                                  'screen': 'écran',
                                  'battery': 'batterie',
                                  'charging_port': 'connecteur de charge',
                                  'speaker': 'haut-parleur',
                                  'microphone': 'micro',
                                  'camera': 'caméra',
                                  'physical_buttons': 'boutons physiques',
                                  'sim_tray': 'tiroir sim/sd',
                                  'vibrator': 'vibreur',
                                  'sensors': 'capteurs',
                                  'face_id': 'face id',
                                  'wifi': 'wi-fi',
                                  'bluetooth': 'bluetooth',
                                  'network_antenna': 'antenne réseau',
                                  'motherboard': 'carte mère'
                                };
                                
                                // Add repair cost to the group
                                if (repair.repairType) {
                                  const frenchType = repairTypeMapping[repair.repairType] || repair.repairType.toLowerCase();
                                  acc[key].repairs[frenchType] = repair.cost || 0;
                                }
                                
                                // Add other repairs from JSON field
                                if (repair.otherRepairs && typeof repair.otherRepairs === 'object') {
                                  Object.entries(repair.otherRepairs).forEach(([type, cost]) => {
                                    const frenchType = repairTypeMapping[type] || type.toLowerCase();
                                    acc[key].repairs[frenchType] = cost as number;
                                  });
                                }
                                
                                return acc;
                              }, {});
                              
                              return Object.values(groupedRepairs).map((group: any, index: number) => {
                                // Use the actual repair keys from the data
                                const repairKeys = Object.keys(group.repairs).sort();
                                console.log("Repair keys for this row:", repairKeys);
                                console.log("Group repairs data:", group.repairs);
                                
                                return (
                                  <TableRow key={index}>
                                    <TableCell>{group.deviceType}</TableCell>
                                    <TableCell>{`${group.brand} ${group.model}`.trim() || '-'}</TableCell>
                                    {repairKeys.map((repairKey: string) => (
                                      <TableCell key={repairKey}>
                                        {editingRepair === index ? (
                                          <Input
                                            type="text"
                                            value={repairEditValues[repairKey] !== undefined ? String(repairEditValues[repairKey]) : String(group.repairs[repairKey] || 0)}
                                            onChange={(e) => {
                                              const value = e.target.value;
                                              console.log(`Updating ${repairKey} from ${repairEditValues[repairKey]} to:`, value);
                                              console.log("Available repair keys:", repairKeys);
                                              console.log("Current repairEditValues:", repairEditValues);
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
                                          `${(group.repairs[repairKey] || 0).toFixed(0)} €`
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
                                                  console.log("Saving repair data...");
                                                  console.log("Repair edit values:", repairEditValues);
                                                  console.log("Group data:", group);
                                                  
                                                  // Filter out only the repair cost values (exclude metadata)
                                                  const repairData = {
                                                    deviceType: group.deviceType,
                                                    brand: group.brand,
                                                    model: group.model,
                                                    repairs: Object.keys(repairEditValues).reduce((acc, key) => {
                                                      if (key !== 'deviceType' && key !== 'brand' && key !== 'model') {
                                                        acc[key] = repairEditValues[key];
                                                      }
                                                      return acc;
                                                    }, {} as any)
                                                  };
                                                  
                                                  console.log("Sending repair data:", repairData);
                                                  
                                                  await apiRequest("PUT", "/api/admin/pricing/repairs/bulk", repairData);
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
                  ) : gradeDiscounts && gradeDiscounts.length > 0 ? (
                    <div className="space-y-4">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Grade</TableHead>
                            <TableHead>Pourcentage de déduction</TableHead>
                            <TableHead className="w-[120px]">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {gradeDiscounts.map((grade: any, index: number) => (
                            <TableRow key={grade.id || index}>
                              <TableCell>
                                {editingGrade === grade.id ? (
                                  <Input
                                    value={editValues.grade || grade.grade}
                                    onChange={(e) => setEditValues({
                                      ...editValues, 
                                      grade: e.target.value
                                    })}
                                    className="w-16"
                                  />
                                ) : (
                                  grade.grade
                                )}
                              </TableCell>
                              <TableCell>
                                {editingGrade === grade.id ? (
                                  <div className="flex items-center gap-2">
                                    <Input
                                      type="number"
                                      value={editValues.discountPercentage ?? grade.discountPercentage}
                                      onChange={(e) => setEditValues({
                                        ...editValues, 
                                        discountPercentage: parseFloat(e.target.value) || 0
                                      })}
                                      className="w-20"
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
                                        onClick={async () => {
                                          try {
                                            await apiRequest("PATCH", `/api/admin/pricing/grades/${grade.id}`, {
                                              grade: editValues.grade,
                                              discountPercentage: editValues.discountPercentage
                                            });
                                            queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
                                            toast({
                                              title: "Grade modifié",
                                              description: "Le grade a été modifié avec succès.",
                                            });
                                            setEditingGrade(null);
                                            setEditValues({});
                                          } catch (error) {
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
                                            grade: grade.grade,
                                            discountPercentage: grade.discountPercentage
                                          });
                                        }}
                                      >
                                        <Edit className="h-4 w-4" />
                                      </Button>
                                      <Button 
                                        variant="ghost" 
                                        size="icon"
                                        onClick={async () => {
                                          if (confirm("Êtes-vous sûr de vouloir supprimer ce grade ?")) {
                                            try {
                                              await apiRequest("DELETE", `/api/admin/pricing/grades/${grade.id}`);
                                              queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
                                              toast({
                                                title: "Grade supprimé",
                                                description: "Le grade a été supprimé avec succès.",
                                              });
                                            } catch (error) {
                                              toast({
                                                title: "Erreur",
                                                description: "Impossible de supprimer le grade.",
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
                          ))}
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

          {/* Onglet Inventory & Recommendations */}
          <TabsContent value="inventory">
            <div className="text-center py-8">
              <p className="text-muted-foreground">Fonctionnalité d'inventaire et recommandations à venir.</p>
            </div>
          </TabsContent>
        </Tabs>
    </div>
  );
}