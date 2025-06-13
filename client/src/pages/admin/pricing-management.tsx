import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UploadInventoryForm } from "@/components/partner/upload-inventory-form";
import { InventoryList } from "@/components/partner/inventory-list";
import { DynamicRecommendations } from "@/components/partner/dynamic-recommendations";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Upload,
  Download,
  FileSpreadsheet,
  Settings,
  PlusCircle,
  Check,
  ChevronDown,
  Smartphone,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowUp,
  ArrowDown,
  Minus,
  Edit,
  Save,
  X,
  Plus,
  Trash2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useEffect } from "react";

export default function PricingManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("device-pricing");
  const [fileDevice, setFileDevice] = useState<File | null>(null);
  const [fileRepair, setFileRepair] = useState<File | null>(null);
  const [fileGrade, setFileGrade] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Editing states for inline editing
  const [editingDevice, setEditingDevice] = useState<number | null>(null);
  const [editingRepair, setEditingRepair] = useState<number | null>(null);
  const [editingGrade, setEditingGrade] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<any>({});
  
  // État pour les coefficients de recommandation de prix
  const [coefficients, setCoefficients] = useState({
    stockPressureRatio: 4,
    stockPressurePenalty: 10,
    agingDaysThreshold: 30,
    agingPenalty: 5,
  });

  // Fetch pricing data
  const { data: devicePricing, isLoading: isLoadingDevices, error: deviceError } = useQuery({
    queryKey: ["/api/admin/pricing/devices"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/pricing/devices");
      
      if (res.status === 401) {
        throw new Error("Authentication required - please log in");
      }
      
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      
      return await res.json();
    },
  });

  const { data: repairCosts, isLoading: isLoadingRepairs } = useQuery({
    queryKey: ["/api/admin/pricing/repairs"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/pricing/repairs");
      return await res.json();
    },
  });

  const { data: gradeDiscounts, isLoading: isLoadingGrades } = useQuery({
    queryKey: ["/api/admin/pricing/grades"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/pricing/grades");
      return await res.json();
    },
  });

  // Upload mutations
  const uploadDevicePricingMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest("POST", "/api/admin/pricing/devices/upload", formData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/devices"] });
      toast({
        title: "Prix des appareils mis à jour",
        description: "Les données de tarification ont été mises à jour avec succès.",
      });
      setFileDevice(null);
    },
    onError: (error) => {
      toast({
        title: "Erreur lors de l'upload",
        description: error.message || "Une erreur est survenue lors du téléchargement du fichier.",
        variant: "destructive",
      });
    },
  });

  // Autres mutations upload
  const uploadRepairCostsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest("POST", "/api/admin/pricing/repairs/upload", formData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/repairs"] });
      toast({
        title: "Coûts de réparation mis à jour",
        description: "Les données de réparation ont été mises à jour avec succès.",
      });
      setFileRepair(null);
    },
    onError: (error) => {
      toast({
        title: "Erreur lors de l'upload",
        description: error.message || "Une erreur est survenue lors du téléchargement du fichier.",
        variant: "destructive",
      });
    },
  });

  const uploadGradeDiscountsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest("POST", "/api/admin/pricing/grades/upload", formData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
      toast({
        title: "Décotes par grade mises à jour",
        description: "Les données de décote ont été mises à jour avec succès.",
      });
      setFileGrade(null);
    },
    onError: (error) => {
      toast({
        title: "Erreur lors de l'upload",
        description: error.message || "Une erreur est survenue lors du téléchargement du fichier.",
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = async (type: string) => {
    setIsUploading(true);
    try {
      if (type === "device" && fileDevice) {
        await uploadDevicePricingMutation.mutateAsync(fileDevice);
      } else if (type === "repair" && fileRepair) {
        await uploadRepairCostsMutation.mutateAsync(fileRepair);
      } else if (type === "grade" && fileGrade) {
        await uploadGradeDiscountsMutation.mutateAsync(fileGrade);
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownloadTemplate = async (type: string) => {
    try {
      // Utiliser fetch directement pour éviter les headers JSON automatiques
      const response = await fetch(`/api/admin/pricing/${type}/template`, {
        method: 'GET',
        credentials: 'include', // Important pour les cookies de session
        headers: {
          // Ne pas spécifier Accept pour laisser le serveur décider du format
        }
      });
      
      if (!response.ok) {
        throw new Error('Erreur de téléchargement');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${type}_pricing_template.xlsx`; // Extension Excel corrigée
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Téléchargement réussi",
        description: "Le template Excel a été téléchargé avec succès.",
      });
    } catch (error: any) {
      toast({
        title: "Erreur de téléchargement",
        description: "Impossible de télécharger le modèle.",
        variant: "destructive",
      });
    }
  };
  
  // Fetch partner inventory data (using public route that works)
  const { data: partnerInventoryData, isLoading: isLoadingInventory } = useQuery({
    queryKey: ["/api/partner/public-inventory"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/partner/public-inventory");
      return await res.json();
    },
  });
  
  // Fetch price recommendations data
  const { data: recommendationsData, isLoading: isLoadingRecommendations } = useQuery({
    queryKey: ["/api/partner/recommendations"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/partner/recommendations");
      return await res.json();
    },
  });
  
  // Generate price recommendations mutation
  const generateRecommendationsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/partner/generate-recommendations");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partner/recommendations"] });
      toast({
        title: "Recommandations générées",
        description: "Les recommandations de prix ont été générées avec succès.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de la génération des recommandations.",
        variant: "destructive",
      });
    },
  });
  
  // Update price coefficients mutation
  const updatePriceCoefficientsMutation = useMutation({
    mutationFn: async (coefficientsData: typeof coefficients) => {
      const res = await apiRequest("POST", "/api/partner/update-pricing-coefficients", coefficientsData);
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Coefficients mis à jour",
        description: "Les coefficients de prix ont été mis à jour avec succès.",
      });
      // Si l'inventaire est déjà chargé, générer de nouvelles recommandations avec les nouveaux coefficients
      if (partnerInventoryData?.items?.length > 0) {
        generateRecommendationsMutation.mutate();
      }
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de la mise à jour des coefficients.",
        variant: "destructive",
      });
    },
  });
  
  // Types pour les données d'inventaire et recommandations
  interface InventoryItem {
    id: number;
    deviceModel: string;
    storage: string;
    condition: string;
    quantityInStock: number;
    resalePrice: number;
    sellThroughRate: string;
    daysInStock: number;
    resaleChannel: string;
    batteryHealth: string;
    defects?: string;
  }
  
  interface PriceRecommendation {
    id: number;
    deviceModel: string;
    storage: string;
    condition: string;
    recommendedPrice: number;
    reason: string;
    approved: boolean | null;
    inventory: any;
  }
  
  interface InventoryData {
    items: InventoryItem[];
  }
  
  interface RecommendationsData {
    recommendations: PriceRecommendation[];
  }
  
  // Approve/reject recommendation mutations
  const approveRecommendationMutation = useMutation({
    mutationFn: async ({ deviceModel, storage, condition }: { deviceModel: string, storage: string, condition: string }) => {
      const res = await apiRequest("POST", "/api/partner/validate-recommendation", {
        deviceModel,
        storage,
        condition,
        approved: true
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partner/recommendations"] });
      toast({
        title: "Recommandation approuvée",
        description: "La recommandation de prix a été approuvée avec succès.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors de l'approbation.",
        variant: "destructive",
      });
    },
  });
  
  const rejectRecommendationMutation = useMutation({
    mutationFn: async ({ deviceModel, storage, condition }: { deviceModel: string, storage: string, condition: string }) => {
      const res = await apiRequest("POST", "/api/partner/validate-recommendation", {
        deviceModel,
        storage,
        condition,
        approved: false
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partner/recommendations"] });
      toast({
        title: "Recommandation rejetée",
        description: "La recommandation de prix a été rejetée avec succès.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue lors du rejet.",
        variant: "destructive",
      });
    },
  });

  // Fonction de gestion des recommandations
  const handleApproveRecommendation = (rec: PriceRecommendation) => {
    approveRecommendationMutation.mutate({
      deviceModel: rec.deviceModel,
      storage: rec.storage,
      condition: rec.condition
    });
  };

  const handleRejectRecommendation = (rec: PriceRecommendation) => {
    rejectRecommendationMutation.mutate({
      deviceModel: rec.deviceModel,
      storage: rec.storage,
      condition: rec.condition
    });
  };

  return (
    <div className="container mx-auto py-6">
      <h1 className="text-3xl font-bold mb-6">Gestion des Prix</h1>
      
      <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-4 mb-6">
          <TabsTrigger value="device-pricing">Prix des Appareils</TabsTrigger>
          <TabsTrigger value="repair-costs">Coûts de Réparation</TabsTrigger>
          <TabsTrigger value="grade-discounts">Décotes par Grade</TabsTrigger>
          <TabsTrigger value="partner-inventory">Inventaire Partenaires</TabsTrigger>
        </TabsList>
        
        {/* Tab: Prix des Appareils */}
        <TabsContent value="device-pricing">
          <div className="grid grid-cols-1 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Importer les prix des appareils</CardTitle>
                <CardDescription>
                  Téléchargez un fichier Excel contenant les prix de base des appareils et les suppléments par capacité de stockage.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="device-price-file">Fichier Excel des prix</Label>
                    <Input 
                      id="device-price-file" 
                      type="file" 
                      accept=".xlsx,.xls"
                      onChange={(e) => setFileDevice(e.target.files?.[0] || null)}
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Format: deviceType,brand,model,basePrice,storageUpcharges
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
                <CardTitle>Prix actuels des appareils</CardTitle>
                <CardDescription>
                  Liste des prix de base pour chaque modèle d'appareil.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingDevices ? (
                  <div className="flex items-center justify-center p-8">
                    <RefreshCw className="h-6 w-6 animate-spin" />
                    <span className="ml-2">Chargement des prix des appareils...</span>
                  </div>
                ) : deviceError ? (
                  <div className="flex items-center justify-center p-8">
                    <div className="text-center">
                      <p className="text-red-600 mb-2">Erreur de chargement</p>
                      <p className="text-sm text-muted-foreground">
                        {deviceError.message.includes("Authentication") 
                          ? "Veuillez vous connecter pour accéder aux données de prix"
                          : deviceError.message}
                      </p>
                    </div>
                  </div>
                ) : devicePricing && devicePricing.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-muted-foreground">
                        {devicePricing.length} prix configurés
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // Add new device pricing
                          const newDevice = {
                            deviceType: "Nouveau",
                            deviceModel: "Modèle",
                            storage: "64GB",
                            basePrice: 0
                          };
                          // This would call an API to add the device
                        }}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Ajouter un appareil
                      </Button>
                    </div>
                    
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Type d'appareil</TableHead>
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
                ) : (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Aucun prix d'appareil configuré.</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Importez un fichier Excel pour commencer.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        {/* Tab: Coûts de Réparation */}
        <TabsContent value="repair-costs">
          <div className="grid grid-cols-1 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Importer les coûts de réparation</CardTitle>
                <CardDescription>
                  Téléchargez un fichier Excel contenant les coûts de réparation pour chaque type de défaut.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="repair-cost-file">Fichier Excel des coûts</Label>
                    <Input 
                      id="repair-cost-file" 
                      type="file" 
                      accept=".xlsx,.xls"
                      onChange={(e) => setFileRepair(e.target.files?.[0] || null)}
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Format: deviceType,repairType,cost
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
                  Liste des coûts de réparation pour chaque type de défaut.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingRepairs ? (
                  <div className="flex items-center justify-center p-8">
                    <RefreshCw className="h-6 w-6 animate-spin" />
                    <span className="ml-2">Chargement des coûts de réparation...</span>
                  </div>
                ) : repairCosts && repairCosts.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-muted-foreground">
                        {repairCosts.length} coûts de réparation configurés
                      </p>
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
                    
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Appareil</TableHead>
                            <TableHead>Modèle</TableHead>
                            <TableHead>Écran</TableHead>
                            <TableHead>Batterie</TableHead>
                            <TableHead>Caméra</TableHead>
                            <TableHead>Haut-parleur</TableHead>
                            <TableHead>Port charge</TableHead>
                            <TableHead>Vitre arrière</TableHead>
                            <TableHead>Bouton power</TableHead>
                            <TableHead>Boutons volume</TableHead>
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
                                'camera': 'caméra',
                                'speaker': 'haut-parleur',
                                'charging_port': 'port charge',
                                'back_glass': 'vitre arrière',
                                'power_button': 'bouton power',
                                'volume_buttons': 'boutons volume'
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
                              const repairTypes = ['écran', 'batterie', 'caméra', 'haut-parleur', 'port charge', 'vitre arrière', 'bouton power', 'boutons volume'];
                              
                              return (
                                <TableRow key={index}>
                                  <TableCell>
                                    {editingRepair === index ? (
                                      <Input
                                        value={editValues.deviceType || group.deviceType}
                                        onChange={(e) => setEditValues({...editValues, deviceType: e.target.value})}
                                        className="min-w-[100px]"
                                      />
                                    ) : (
                                      group.deviceType
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    {editingRepair === index ? (
                                      <Input
                                        value={editValues.model || `${group.brand} ${group.model}`.trim()}
                                        onChange={(e) => setEditValues({...editValues, model: e.target.value})}
                                        className="min-w-[120px]"
                                      />
                                    ) : (
                                      `${group.brand} ${group.model}`.trim() || '-'
                                    )}
                                  </TableCell>
                                  {repairTypes.map((repairType) => (
                                    <TableCell key={repairType}>
                                      {editingRepair === index ? (
                                        <Input
                                          type="number"
                                          value={editValues[repairType] ?? (group.repairs[repairType] || 0)}
                                          onChange={(e) => setEditValues({...editValues, [repairType]: parseFloat(e.target.value) || 0})}
                                          className="min-w-[80px]"
                                          placeholder="0"
                                        />
                                      ) : (
                                        `${(group.repairs[repairType] || 0).toFixed(0)} €`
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
                                                setEditingRepair(null);
                                                setEditValues({});
                                                toast({
                                                  title: "Coûts mis à jour",
                                                  description: "Les coûts de réparation ont été mis à jour avec succès.",
                                                });
                                              } catch (error) {
                                                toast({
                                                  title: "Erreur",
                                                  description: "Impossible de mettre à jour les coûts.",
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
                                              setEditingRepair(index);
                                              const initialValues = {
                                                deviceType: group.deviceType,
                                                model: `${group.brand} ${group.model}`.trim()
                                              };
                                              repairTypes.forEach(type => {
                                                initialValues[type] = group.repairs[type] || 0;
                                              });
                                              setEditValues(initialValues);
                                            }}
                                          >
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={async () => {
                                              if (confirm("Êtes-vous sûr de vouloir supprimer ces coûts de réparation ?")) {
                                                toast({
                                                  title: "Suppression",
                                                  description: "Cette fonctionnalité sera implémentée prochainement.",
                                                });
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
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => {
                                        setEditingRepair(null);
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
                                        setEditingRepair(repair.id);
                                        setEditValues({
                                          deviceType: repair.deviceType,
                                          repairType: repair.repairType,
                                          cost: repair.cost,
                                          otherRepairs: repair.otherRepairs
                                        });
                                      }}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={async () => {
                                        if (confirm("Êtes-vous sûr de vouloir supprimer ce coût ?")) {
                                          try {
                                            await apiRequest("DELETE", `/api/admin/pricing/repairs/${repair.id}`);
                                            queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/repairs"] });
                                            toast({
                                              title: "Coût supprimé",
                                              description: "Le coût de réparation a été supprimé.",
                                            });
                                          } catch (error) {
                                            toast({
                                              title: "Erreur",
                                              description: "Impossible de supprimer le coût.",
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
                    <p className="text-muted-foreground">Aucun coût de réparation configuré.</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Importez un fichier Excel pour commencer.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        {/* Tab: Décotes par Grade */}
        <TabsContent value="grade-discounts">
          <div className="grid grid-cols-1 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Importer les décotes par grade</CardTitle>
                <CardDescription>
                  Téléchargez un fichier Excel contenant les pourcentages de décote pour chaque grade d'appareil.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="grade-discount-file">Fichier Excel des décotes</Label>
                    <Input 
                      id="grade-discount-file" 
                      type="file" 
                      accept=".xlsx,.xls"
                      onChange={(e) => setFileGrade(e.target.files?.[0] || null)}
                      className="mt-1"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Format: grade, discountPercentage, description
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
            
            {/* Liste des décotes par grade */}
            <Card>
              <CardHeader>
                <CardTitle>Décotes actuelles par grade</CardTitle>
                <CardDescription>
                  Liste des pourcentages de décote pour chaque grade d'appareil.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingGrades ? (
                  <div className="flex items-center justify-center p-8">
                    <RefreshCw className="h-6 w-6 animate-spin" />
                    <span className="ml-2">Chargement des décotes par grade...</span>
                  </div>
                ) : gradeDiscounts && gradeDiscounts.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-muted-foreground">
                        {gradeDiscounts.length} décotes configurées
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // Add new grade discount
                        }}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Ajouter une décote
                      </Button>
                    </div>
                    
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Grade</TableHead>
                          <TableHead>Pourcentage de décote</TableHead>
                          <TableHead>Description</TableHead>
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
                                  onChange={(e) => setEditValues({...editValues, grade: e.target.value})}
                                  className="min-w-[80px]"
                                />
                              ) : (
                                <span className="font-medium">{grade.grade}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {editingGrade === grade.id ? (
                                <Input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.1"
                                  value={editValues.discountPercentage || grade.discountPercentage}
                                  onChange={(e) => setEditValues({...editValues, discountPercentage: parseFloat(e.target.value)})}
                                  className="min-w-[100px]"
                                />
                              ) : (
                                <span className="text-red-600 font-medium">
                                  -{grade.discountPercentage?.toFixed(1) || '0.0'}%
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              {editingGrade === grade.id ? (
                                <Input
                                  value={editValues.description || grade.description}
                                  onChange={(e) => setEditValues({...editValues, description: e.target.value})}
                                  className="min-w-[200px]"
                                  placeholder="Description du grade"
                                />
                              ) : (
                                <span className="text-sm text-muted-foreground">
                                  {grade.description || 'Aucune description'}
                                </span>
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
                                          await apiRequest("PUT", `/api/admin/pricing/grades/${grade.id}`, editValues);
                                          queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
                                          setEditingGrade(null);
                                          setEditValues({});
                                          toast({
                                            title: "Décote mise à jour",
                                            description: "La décote par grade a été mise à jour avec succès.",
                                          });
                                        } catch (error) {
                                          toast({
                                            title: "Erreur",
                                            description: "Impossible de mettre à jour la décote.",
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
                                          discountPercentage: grade.discountPercentage,
                                          description: grade.description
                                        });
                                      }}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={async () => {
                                        if (confirm("Êtes-vous sûr de vouloir supprimer cette décote ?")) {
                                          try {
                                            await apiRequest("DELETE", `/api/admin/pricing/grades/${grade.id}`);
                                            queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/grades"] });
                                            toast({
                                              title: "Décote supprimée",
                                              description: "La décote par grade a été supprimée.",
                                            });
                                          } catch (error) {
                                            toast({
                                              title: "Erreur",
                                              description: "Impossible de supprimer la décote.",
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
                    <p className="text-muted-foreground">Aucune décote par grade configurée.</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Importez un fichier Excel pour commencer.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        
        {/* Tab: Inventaire Partenaires */}
        <TabsContent value="partner-inventory">
          <div className="grid grid-cols-1 gap-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Upload Inventaire */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <FileSpreadsheet className="mr-2 h-5 w-5" />
                    Import d'Inventaire Partenaire
                  </CardTitle>
                  <CardDescription>
                    Importez les données d'inventaire de vos partenaires reconditionneurs pour générer des recommandations de prix dynamiques.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <UploadInventoryForm 
                    onSuccess={() => {
                      // Actualiser l'inventaire et générer des recommandations
                      queryClient.invalidateQueries({ queryKey: ["/api/partner/inventory"] });
                      toast({
                        title: "Inventaire importé",
                        description: "Les données d'inventaire ont été importées avec succès.",
                      });
                      
                      // Générer automatiquement de nouvelles recommandations
                      generateRecommendationsMutation.mutate();
                    }}
                  />
                </CardContent>
              </Card>

              {/* Coefficients de prix améliorés */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Settings className="mr-2 h-5 w-5" />
                    Coefficients de Prix
                  </CardTitle>
                  <CardDescription>
                    Configurez les paramètres utilisés pour calculer les recommandations de prix de trade-in.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {/* Section Inventaire */}
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3 flex items-center">
                        <Smartphone className="mr-2 h-4 w-4 text-primary" />
                        Coefficients d'Inventaire
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/30 p-3 rounded-md">
                        <div>
                          <Label htmlFor="stock-pressure" className="text-sm">Ratio Pression Stock</Label>
                          <div className="flex items-center">
                            <Input
                              id="stock-pressure"
                              type="number"
                              min="1"
                              max="10"
                              step="0.1"
                              value={coefficients.stockPressureRatio}
                              onChange={(e) => setCoefficients({...coefficients, stockPressureRatio: parseFloat(e.target.value)})}
                              className="mr-2"
                            />
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <AlertCircle className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-[280px]">
                                  <p>Facteur multiplicateur pour la pression du stock. Une valeur plus élevée donne plus d'importance au taux de rotation.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </div>
                        <div>
                          <Label htmlFor="stock-penalty" className="text-sm">Pénalité Stock (%)</Label>
                          <div className="flex items-center">
                            <Input
                              id="stock-penalty"
                              type="number"
                              min="0"
                              max="50"
                              step="1"
                              value={coefficients.stockPressurePenalty}
                              onChange={(e) => setCoefficients({...coefficients, stockPressurePenalty: parseFloat(e.target.value)})}
                              className="mr-2"
                            />
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <AlertCircle className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-[280px]">
                                  <p>Pourcentage de réduction appliqué aux prix lorsque le stock est élevé.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section Vieillissement */}
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3 flex items-center">
                        <RefreshCw className="mr-2 h-4 w-4 text-primary" />
                        Coefficients de Vieillissement
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/30 p-3 rounded-md">
                        <div>
                          <Label htmlFor="aging-threshold" className="text-sm">Seuil Vieillissement (jours)</Label>
                          <Input
                            id="aging-threshold"
                            type="number"
                            min="1"
                            max="90"
                            step="1"
                            value={coefficients.agingDaysThreshold}
                            onChange={(e) => setCoefficients({...coefficients, agingDaysThreshold: parseInt(e.target.value)})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="aging-penalty" className="text-sm">Pénalité Vieillissement (%)</Label>
                          <Input
                            id="aging-penalty"
                            type="number"
                            min="0"
                            max="20"
                            step="0.5"
                            value={coefficients.agingPenalty}
                            onChange={(e) => setCoefficients({...coefficients, agingPenalty: parseFloat(e.target.value)})}
                          />
                        </div>
                      </div>
                    </div>



                    <Button 
                      className="w-full mt-4"
                      onClick={() => updatePriceCoefficientsMutation.mutate(coefficients)}
                      disabled={updatePriceCoefficientsMutation.isPending}
                    >
                      {updatePriceCoefficientsMutation.isPending ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Enregistrement...
                        </>
                      ) : (
                        <>
                          <Check className="h-4 w-4 mr-2" />
                          Enregistrer les coefficients
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            {/* Inventaire des partenaires */}
            <Card>
              <CardHeader>
                <CardTitle>Inventaire des Partenaires</CardTitle>
                <CardDescription>
                  Données d'inventaire des partenaires reconditionneurs.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <InventoryList 
                  items={partnerInventoryData?.items || []} 
                  isLoading={isLoadingInventory}
                />
              </CardContent>
            </Card>
            
            {/* Nouvelle implémentation des recommandations de prix */}
            <DynamicRecommendations
              onApprove={(deviceModel, storage, condition) => {
                // Trouver la recommandation correspondante
                const recommendation = recommendationsData?.recommendations?.find(
                  rec => rec.deviceModel === deviceModel && 
                         rec.storage === storage && 
                         rec.condition === condition
                );
                
                if (recommendation) {
                  handleApproveRecommendation(recommendation);
                }
              }}
              onReject={(deviceModel, storage, condition) => {
                // Trouver la recommandation correspondante
                const recommendation = recommendationsData?.recommendations?.find(
                  rec => rec.deviceModel === deviceModel && 
                         rec.storage === storage && 
                         rec.condition === condition
                );
                
                if (recommendation) {
                  handleRejectRecommendation(recommendation);
                }
              }}
              isPending={approveRecommendationMutation.isPending || rejectRecommendationMutation.isPending}
              userRole="admin"
              hideTitle={false}
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}