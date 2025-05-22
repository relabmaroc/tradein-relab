import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UploadInventoryForm } from "@/components/partner/upload-inventory-form";
import { InventoryList } from "@/components/partner/inventory-list";
import { RecommendationsList } from "@/components/partner/recommendations-list";
import { DirectRecommendationsV2 } from "@/components/partner/direct-recommendations-v2";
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
  const { data: partnerInventoryData, isLoading: isLoadingInventory } = useQuery<InventoryData>({
    queryKey: ["/api/partner/inventory"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/partner/inventory");
      return await res.json();
    },
  });
  
  // Fetch price recommendations data
  const { data: recommendationsData, isLoading: isLoadingRecommendations } = useQuery<RecommendationsData>({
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
                <Table>
                  <TableCaption>Prix de base des appareils et suppléments</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Marque</TableHead>
                      <TableHead>Modèle</TableHead>
                      <TableHead className="text-right">Prix de base (€)</TableHead>
                      <TableHead>Options de stockage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingDevices ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-4">
                          <div className="flex justify-center">
                            <div className="animate-spin w-5 h-5 border-2 border-primary border-t-transparent rounded-full"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : devicePricing && devicePricing.length > 0 ? (
                      devicePricing.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell>{item.deviceType}</TableCell>
                          <TableCell>{item.brand}</TableCell>
                          <TableCell>{item.model}</TableCell>
                          <TableCell className="text-right">{item.basePrice}</TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  Stockage <ChevronDown className="ml-1 h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Suppléments</DropdownMenuLabel>
                                {Object.entries(item.storageUpcharges || {}).map(([key, value]) => (
                                  <DropdownMenuItem key={key}>
                                    {key}: +{value}€
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-4">
                          Aucun prix d'appareil défini
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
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
                  Téléchargez un fichier CSV contenant les coûts de réparation pour chaque type de dommage.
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
                      Format: deviceType,repairType,cost,description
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
                  Liste des coûts pour chaque type de réparation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableCaption>Coûts de réparation par type d'appareil</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type d'appareil</TableHead>
                      <TableHead>Type de réparation</TableHead>
                      <TableHead className="text-right">Coût (€)</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingRepairs ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-4">
                          <div className="flex justify-center">
                            <div className="animate-spin w-5 h-5 border-2 border-primary border-t-transparent rounded-full"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : repairCosts && repairCosts.length > 0 ? (
                      repairCosts.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell>{item.deviceType}</TableCell>
                          <TableCell>{item.repairType}</TableCell>
                          <TableCell className="text-right">{item.cost}</TableCell>
                          <TableCell>{item.description}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-4">
                          Aucun coût de réparation défini
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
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
                  Téléchargez un fichier CSV contenant les pourcentages de décote pour chaque grade.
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
                      Format: gradeName,discountPercentage,description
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
                  Liste des pourcentages de décote pour chaque grade de condition.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableCaption>Décotes par grade de condition</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Grade</TableHead>
                      <TableHead className="text-right">Décote (%)</TableHead>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoadingGrades ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-4">
                          <div className="flex justify-center">
                            <div className="animate-spin w-5 h-5 border-2 border-primary border-t-transparent rounded-full"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : gradeDiscounts && gradeDiscounts.length > 0 ? (
                      gradeDiscounts.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.gradeName}</TableCell>
                          <TableCell className="text-right">{item.discountPercentage}%</TableCell>
                          <TableCell>{item.description}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-4">
                          Aucune décote par grade définie
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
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
                      // Utiliser la route publique qui fonctionne pour récupérer l'inventaire
                      const baseUrl = window.location.origin;
                      fetch(`${baseUrl}/api/partner/public-inventory`, {
                        method: 'GET',
                        headers: { 
                          'Accept': 'application/json',
                          'Content-Type': 'application/json'
                        },
                        credentials: 'omit'
                      })
                      .then(response => {
                        if (!response.ok) {
                          throw new Error(`Erreur lors de l'actualisation: ${response.status}`);
                        }
                        return response.json();
                      })
                      .then(data => {
                        // Mettre à jour manuellement les données au lieu d'invalider la requête
                        queryClient.setQueryData(["/api/partner/inventory"], data);
                        toast({
                          title: "Inventaire importé",
                          description: "Les données d'inventaire ont été importées avec succès.",
                        });
                        
                        // Générer automatiquement de nouvelles recommandations avec la route fonctionnelle
                        fetch(`${baseUrl}/api/partner/generate-recommendations`, {
                          method: 'POST',
                          headers: { 
                            'Accept': 'application/json',
                            'Content-Type': 'application/json'
                          },
                          credentials: 'omit',
                          body: JSON.stringify({ partnerId: 1 })
                        })
                        .then(response => {
                          if (!response.ok) {
                            throw new Error(`Erreur lors de la génération: ${response.status}`);
                          }
                          return response.json();
                        })
                        .then(() => {
                          // Actualiser les recommandations après génération
                          return fetch(`${baseUrl}/api/partner/test-recommend-prices`, {
                            method: 'GET',
                            headers: { 
                              'Accept': 'application/json',
                              'Content-Type': 'application/json'
                            },
                            credentials: 'omit'
                          });
                        })
                        .then(response => {
                          if (!response.ok) {
                            throw new Error(`Erreur lors de l'actualisation: ${response.status}`);
                          }
                          return response.json();
                        })
                        .then(data => {
                          queryClient.setQueryData(["/api/partner/recommendations"], data);
                          toast({
                            title: "Recommandations générées",
                            description: "Les recommandations de prix ont été générées avec succès."
                          });
                        })
                        .catch(error => {
                          console.error("Erreur lors de la génération des recommandations:", error);
                          toast({
                            title: "Erreur",
                            description: "Erreur lors de la génération des recommandations.",
                            variant: "destructive"
                          });
                        });
                      })
                      .catch(error => {
                        console.error("Erreur lors de l'actualisation de l'inventaire:", error);
                        toast({
                          title: "Erreur",
                          description: "Impossible d'actualiser l'inventaire après l'upload.",
                          variant: "destructive"
                        });
                      });
                    }} 
                  />
                </CardContent>
              </Card>
            </div>
            
            {/* Liste d'inventaire */}
            <Card>
              <CardHeader>
                <CardTitle>Inventaire des Partenaires</CardTitle>
                <CardDescription>
                  Données d'inventaire des partenaires reconditionneurs.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <InventoryList 
                  data={partnerInventoryData} 
                  isLoading={isLoadingInventory} 
                  error={null} 
                />
              </CardContent>
            </Card>
            
            {/* Recommandations de prix sans titre redondant */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Recommandations de Prix</CardTitle>
                  <CardDescription>
                    Recommandations de prix basées sur l'inventaire des partenaires et les coefficients configurés.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="default" 
                    size="sm"
                    onClick={() => generateRecommendationsMutation.mutate()}
                    disabled={generateRecommendationsMutation.isPending || !partnerInventoryData || !partnerInventoryData.items || partnerInventoryData.items.length === 0}
                  >
                    {generateRecommendationsMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Génération...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Générer
                      </>
                    )}
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/partner/recommendations"] })}
                    disabled={isLoadingRecommendations}
                  >
                    {isLoadingRecommendations ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Actualiser
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {isLoadingRecommendations ? (
                  <div className="flex justify-center items-center py-12">
                    <RefreshCw className="w-8 h-8 animate-spin text-primary" />
                  </div>
                ) : recommendationsData && recommendationsData.recommendations && recommendationsData.recommendations.length > 0 ? (
                  <div className="rounded-md border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Modèle</TableHead>
                          <TableHead>Stockage</TableHead>
                          <TableHead>État</TableHead>
                          <TableHead className="text-right">Prix actuel</TableHead>
                          <TableHead className="text-right">Prix recommandé</TableHead>
                          <TableHead>Variation</TableHead>
                          <TableHead>Motif</TableHead>
                          <TableHead>Actions</TableHead>
                          <TableHead>Décision</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recommendationsData.recommendations.map((rec) => (
                          <TableRow key={rec.id}>
                            <TableCell className="font-medium">{rec.deviceModel}</TableCell>
                            <TableCell>{rec.storage}</TableCell>
                            <TableCell>
                              <Badge className={rec.condition === 'A' ? 'bg-emerald-100 text-emerald-800' : 
                                              rec.condition === 'B' ? 'bg-blue-100 text-blue-800' :
                                              rec.condition === 'C' ? 'bg-amber-100 text-amber-800' :
                                              rec.condition === 'D' ? 'bg-red-100 text-red-800' :
                                              rec.condition === 'A+' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                                {rec.condition}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">{rec.inventory?.resalePrice?.toLocaleString('fr-FR') || '-'} €</TableCell>
                            <TableCell className="text-right">{rec.recommendedPrice.toLocaleString('fr-FR')} €</TableCell>
                            <TableCell>
                              {(() => {
                                const currentPrice = rec.inventory?.resalePrice;
                                const recommendedPrice = rec.recommendedPrice;
                                
                                if (!currentPrice) return null;
                                
                                const diff = recommendedPrice - currentPrice;
                                const percentage = (diff / currentPrice) * 100;
                                
                                if (diff > 0) {
                                  return (
                                    <div className="flex items-center text-green-600">
                                      <ArrowUp className="w-4 h-4 mr-1" />
                                      <span>{percentage.toFixed(1)}%</span>
                                    </div>
                                  );
                                } else if (diff < 0) {
                                  return (
                                    <div className="flex items-center text-red-600">
                                      <ArrowDown className="w-4 h-4 mr-1" />
                                      <span>{Math.abs(percentage).toFixed(1)}%</span>
                                    </div>
                                  );
                                } else {
                                  return (
                                    <div className="flex items-center text-gray-500">
                                      <Minus className="w-4 h-4 mr-1" />
                                      <span>0%</span>
                                    </div>
                                  );
                                }
                              })()}
                            </TableCell>
                            <TableCell className="max-w-[250px]">
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div className="line-clamp-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                                      {rec.reason}
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent side="bottom" className="max-w-md">
                                    <p>{rec.reason}</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </TableCell>
                            <TableCell>
                              {rec.approved === null && (
                                <div className="flex flex-col sm:flex-row gap-2 whitespace-nowrap">
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="bg-green-50 border-green-200 hover:bg-green-100 text-green-700"
                                    onClick={() => approveRecommendationMutation.mutate({ deviceModel: rec.deviceModel, storage: rec.storage, condition: rec.condition })}
                                    disabled={approveRecommendationMutation.isPending || rejectRecommendationMutation.isPending}
                                  >
                                    <CheckCircle2 className="h-4 w-4 mr-1" />
                                    Approuver
                                  </Button>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    className="bg-red-50 border-red-200 hover:bg-red-100 text-red-700"
                                    onClick={() => rejectRecommendationMutation.mutate({ deviceModel: rec.deviceModel, storage: rec.storage, condition: rec.condition })}
                                    disabled={approveRecommendationMutation.isPending || rejectRecommendationMutation.isPending}
                                  >
                                    <XCircle className="h-4 w-4 mr-1" />
                                    Rejeter
                                  </Button>
                                </div>
                              )}
                              {rec.approved !== null && (
                                <div className="text-sm text-muted-foreground italic">
                                  Aucune action requise
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              {rec.approved === true && (
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                  Approuvée par manager
                                </Badge>
                              )}
                              {rec.approved === false && (
                                <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                                  <XCircle className="w-3.5 h-3.5 mr-1" />
                                  Rejetée par manager
                                </Badge>
                              )}
                              {rec.approved === null && (
                                <Badge variant="outline" className="bg-gray-50 text-gray-700 border-gray-200">
                                  <AlertCircle className="w-3.5 h-3.5 mr-1" />
                                  En attente de décision
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <p className="text-muted-foreground">Aucune recommandation de prix trouvée</p>
                    <p className="text-sm mt-2">Générez de nouvelles recommandations à partir de l'inventaire actuel.</p>
                    <Button 
                      onClick={() => generateRecommendationsMutation.mutate()} 
                      className="mt-4"
                      disabled={generateRecommendationsMutation.isPending}
                    >
                      {generateRecommendationsMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Générer des recommandations
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
            
            {/* Formulaire de configuration des coefficients de prix */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-xl flex items-center">
                  <Settings className="w-5 h-5 mr-2 text-primary" />
                  Configuration des coefficients de prix
                </CardTitle>
                <CardDescription>
                  Ajustez les coefficients utilisés dans le calcul des recommandations de prix
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Stock Pressure Ratio */}
                  <div className="space-y-2">
                    <Label htmlFor="stockPressureRatio" className="flex items-center">
                      <span className="font-medium">Stock Pressure Ratio</span>
                      <span className="text-xs ml-2 text-muted-foreground">(seuil critique)</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Si &gt;</span>
                      <Input 
                        id="stockPressureRatio" 
                        type="number" 
                        placeholder="4" 
                        className="max-w-[100px]"
                        value={coefficients.stockPressureRatio.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          stockPressureRatio: parseFloat(e.target.value) || 4
                        })}
                      />
                      <span className="text-sm text-muted-foreground">→ décote de</span>
                      <Input 
                        id="stockPressurePenalty" 
                        type="number" 
                        placeholder="10" 
                        className="max-w-[100px]"
                        value={coefficients.stockPressurePenalty.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          stockPressurePenalty: parseFloat(e.target.value) || 10
                        })}
                        min="1"
                        max="50"
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  </div>

                  {/* Aging Penalty */}
                  <div className="space-y-2">
                    <Label htmlFor="agingDaysThreshold" className="flex items-center">
                      <span className="font-medium">Aging Penalty</span>
                      <span className="text-xs ml-2 text-muted-foreground">(jours en stock)</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Si &gt;</span>
                      <Input 
                        id="agingDaysThreshold" 
                        type="number" 
                        placeholder="30" 
                        className="max-w-[100px]"
                        value={coefficients.agingDaysThreshold.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          agingDaysThreshold: parseFloat(e.target.value) || 30
                        })}
                      />
                      <span className="text-sm text-muted-foreground">jours → décote de</span>
                      <Input 
                        id="agingPenalty" 
                        type="number" 
                        placeholder="5" 
                        className="max-w-[100px]"
                        value={coefficients.agingPenalty.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          agingPenalty: parseFloat(e.target.value) || 5
                        })}
                        min="1"
                        max="30"
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  </div>

                  {/* Battery Coefficient */}
                  <div className="space-y-2">
                    <Label htmlFor="batteryThreshold" className="flex items-center">
                      <span className="font-medium">Battery Coefficient</span>
                      <span className="text-xs ml-2 text-muted-foreground">(état batterie)</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Si &lt;</span>
                      <Input 
                        id="batteryThreshold" 
                        type="number" 
                        placeholder="85" 
                        className="max-w-[100px]"
                        value={coefficients.batteryThreshold.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          batteryThreshold: parseFloat(e.target.value) || 85
                        })}
                      />
                      <span className="text-sm text-muted-foreground">% → malus de</span>
                      <Input 
                        id="batteryPenalty" 
                        type="number" 
                        placeholder="8" 
                        className="max-w-[100px]"
                        value={coefficients.batteryPenalty.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          batteryPenalty: parseFloat(e.target.value) || 8
                        })}
                        min="1"
                        max="20"
                      />
                      <span className="text-sm text-muted-foreground">%</span>
                    </div>
                  </div>

                  {/* Defect Penalty */}
                  <div className="space-y-2">
                    <Label htmlFor="defectCoefficient" className="flex items-center">
                      <span className="font-medium">Defect Penalty</span>
                      <span className="text-xs ml-2 text-muted-foreground">(pénalité pour défauts)</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Coefficient de</span>
                      <Input 
                        id="defectCoefficient" 
                        type="number" 
                        placeholder="0.95" 
                        className="max-w-[100px]"
                        value={coefficients.defectCoefficient.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          defectCoefficient: parseFloat(e.target.value) || 0.95
                        })}
                        step="0.01"
                        min="0.5"
                        max="1.0"
                      />
                      <span className="text-sm text-muted-foreground">par défaut détecté</span>
                    </div>
                  </div>

                  {/* Resale Channel Coefficient */}
                  <div className="space-y-2">
                    <Label htmlFor="channelCoefficient" className="flex items-center">
                      <span className="font-medium">Resale Channel Coefficient</span>
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Back Market</span>
                        <Input 
                          id="channelBackMarket" 
                          type="number" 
                          placeholder="1.05" 
                          className="max-w-[100px]"
                          value={coefficients.channelBackMarket.toString()}
                          onChange={(e) => setCoefficients({
                            ...coefficients,
                            channelBackMarket: parseFloat(e.target.value) || 1.05
                          })}
                          step="0.01"
                          min="0.8"
                          max="1.2"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Amazon</span>
                        <Input 
                          id="channelAmazon" 
                          type="number" 
                          placeholder="1.10" 
                          className="max-w-[100px]"
                          value={coefficients.channelAmazon.toString()}
                          onChange={(e) => setCoefficients({
                            ...coefficients,
                            channelAmazon: parseFloat(e.target.value) || 1.10
                          })}
                          step="0.01"
                          min="0.8"
                          max="1.2"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Margin Ratio */}
                  <div className="space-y-2">
                    <Label htmlFor="marginRatioMin" className="flex items-center">
                      <span className="font-medium">Margin Ratio</span>
                      <span className="text-xs ml-2 text-muted-foreground">(resale_price / tradein_offer)</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">Min</span>
                      <Input 
                        id="marginRatioMin" 
                        type="number" 
                        placeholder="1.3" 
                        className="max-w-[100px]"
                        value={coefficients.marginRatioMin.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          marginRatioMin: parseFloat(e.target.value) || 1.3
                        })}
                        step="0.1"
                        min="1.1"
                        max="2.0"
                      />
                      <span className="text-sm text-muted-foreground">Max</span>
                      <Input 
                        id="marginRatioMax" 
                        type="number" 
                        placeholder="1.6" 
                        className="max-w-[100px]"
                        value={coefficients.marginRatioMax.toString()}
                        onChange={(e) => setCoefficients({
                          ...coefficients,
                          marginRatioMax: parseFloat(e.target.value) || 1.6
                        })}
                        step="0.1"
                        min="1.2"
                        max="2.5"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <Button 
                    type="button" 
                    className="bg-primary"
                    disabled={updatePriceCoefficientsMutation.isPending}
                    onClick={() => {
                      updatePriceCoefficientsMutation.mutate(coefficients);
                    }}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Mettre à jour les coefficients
                  </Button>
                </div>
              </CardContent>
            </Card>



            {/* Liste des recommandations */}
            <Card>
              <CardHeader>
                <CardTitle>Recommandations de Prix de Reprise</CardTitle>
                <CardDescription>
                  Recommandations dynamiques de prix de reprise basées sur les données d'inventaire.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RecommendationsList 
                  data={recommendationsData} 
                  isLoading={isLoadingRecommendations} 
                  error={null}
                  onApprove={(deviceModel, storage, condition) => 
                    approveRecommendationMutation.mutate({ deviceModel, storage, condition })}
                  onReject={(deviceModel, storage, condition) => 
                    rejectRecommendationMutation.mutate({ deviceModel, storage, condition })}
                  isPending={approveRecommendationMutation.isPending || rejectRecommendationMutation.isPending}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}