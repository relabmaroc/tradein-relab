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
  Minus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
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
import { Label } from "@/components/ui/label";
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
  
  // État pour les coefficients de recommandation de prix
  const [coefficients, setCoefficients] = useState({
    stockPressureRatio: 4,
    stockPressurePenalty: 10,
    agingDaysThreshold: 30,
    agingPenalty: 5,
    batteryThreshold: 85,
    batteryPenalty: 8,
    defectCoefficient: 0.95,
    channelBackMarket: 1.05,
    channelAmazon: 1.10,
    marginRatioMin: 1.3,
    marginRatioMax: 1.6,
  });

  // Fetch pricing data
  const { data: devicePricing, isLoading: isLoadingDevices } = useQuery({
    queryKey: ["/api/admin/pricing/devices"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/admin/pricing/devices");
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
      const res = await apiRequest("GET", `/api/admin/pricing/${type}/template`);
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${type}_pricing_template.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      toast({
        title: "Erreur de téléchargement",
        description: "Impossible de télécharger le modèle.",
        variant: "destructive",
      });
    }
  };
  
  // Fetch partner inventory data
  const { data: partnerInventoryData, isLoading: isLoadingInventory } = useQuery({
    queryKey: ["/api/partner/inventory"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/partner/inventory");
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
                  Téléchargez un fichier CSV contenant les prix de base des appareils et les suppléments par capacité de stockage.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="device-price-file">Fichier CSV des prix</Label>
                    <Input 
                      id="device-price-file" 
                      type="file" 
                      accept=".csv"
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
                {/* Contenu du tableau des prix */}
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
                  Téléchargez un fichier CSV contenant les coûts de réparation pour chaque type de défaut.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="repair-cost-file">Fichier CSV des coûts</Label>
                    <Input 
                      id="repair-cost-file" 
                      type="file" 
                      accept=".csv"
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
                {/* Contenu du tableau des coûts de réparation */}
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
                  Téléchargez un fichier CSV contenant les pourcentages de décote pour chaque grade d'appareil.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="grade-discount-file">Fichier CSV des décotes</Label>
                    <Input 
                      id="grade-discount-file" 
                      type="file" 
                      accept=".csv"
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
            
            {/* Liste des décotes par grade */}
            <Card>
              <CardHeader>
                <CardTitle>Décotes actuelles par grade</CardTitle>
                <CardDescription>
                  Liste des pourcentages de décote pour chaque grade d'appareil.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Contenu du tableau des décotes */}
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

                    {/* Section Batterie et Défauts */}
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3 flex items-center">
                        <Check className="mr-2 h-4 w-4 text-primary" />
                        Coefficients d'État
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/30 p-3 rounded-md">
                        <div>
                          <Label htmlFor="battery-threshold" className="text-sm">Seuil Batterie (%)</Label>
                          <Input
                            id="battery-threshold"
                            type="number"
                            min="50"
                            max="100"
                            step="1"
                            value={coefficients.batteryThreshold}
                            onChange={(e) => setCoefficients({...coefficients, batteryThreshold: parseInt(e.target.value)})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="battery-penalty" className="text-sm">Pénalité Batterie (%)</Label>
                          <Input
                            id="battery-penalty"
                            type="number"
                            min="0"
                            max="20"
                            step="0.5"
                            value={coefficients.batteryPenalty}
                            onChange={(e) => setCoefficients({...coefficients, batteryPenalty: parseFloat(e.target.value)})}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <Label htmlFor="defect-coef" className="text-sm">Coefficient Défauts</Label>
                          <div className="flex items-center">
                            <Input
                              id="defect-coef"
                              type="number"
                              min="0.7"
                              max="1"
                              step="0.01"
                              value={coefficients.defectCoefficient}
                              onChange={(e) => setCoefficients({...coefficients, defectCoefficient: parseFloat(e.target.value)})}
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
                                  <p>Facteur multiplicateur appliqué au prix quand des défauts sont présents (inférieur à 1).</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Section Canaux de Vente et Marges */}
                    <div>
                      <h3 className="text-sm font-medium text-foreground mb-3 flex items-center">
                        <ThumbsUp className="mr-2 h-4 w-4 text-primary" />
                        Coefficients de Vente et Marge
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/30 p-3 rounded-md">
                        <div>
                          <Label htmlFor="backmarket-coef" className="text-sm">Coefficient Back Market</Label>
                          <Input
                            id="backmarket-coef"
                            type="number"
                            min="0.9"
                            max="1.2"
                            step="0.01"
                            value={coefficients.channelBackMarket}
                            onChange={(e) => setCoefficients({...coefficients, channelBackMarket: parseFloat(e.target.value)})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="amazon-coef" className="text-sm">Coefficient Amazon</Label>
                          <Input
                            id="amazon-coef"
                            type="number"
                            min="0.9"
                            max="1.2"
                            step="0.01"
                            value={coefficients.channelAmazon}
                            onChange={(e) => setCoefficients({...coefficients, channelAmazon: parseFloat(e.target.value)})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="margin-min" className="text-sm">Ratio Marge Min</Label>
                          <Input
                            id="margin-min"
                            type="number"
                            min="1.1"
                            max="1.5"
                            step="0.01"
                            value={coefficients.marginRatioMin}
                            onChange={(e) => setCoefficients({...coefficients, marginRatioMin: parseFloat(e.target.value)})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="margin-max" className="text-sm">Ratio Marge Max</Label>
                          <Input
                            id="margin-max"
                            type="number"
                            min="1.3"
                            max="2"
                            step="0.01"
                            value={coefficients.marginRatioMax}
                            onChange={(e) => setCoefficients({...coefficients, marginRatioMax: parseFloat(e.target.value)})}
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