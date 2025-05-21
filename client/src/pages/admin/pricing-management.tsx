import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UploadInventoryForm } from "@/components/partner/upload-inventory-form";
import { InventoryList } from "@/components/partner/inventory-list";
import { RecommendationsList } from "@/components/partner/recommendations-list";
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
  AlertCircle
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

export default function PricingManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("device-pricing");
  const [fileDevice, setFileDevice] = useState<File | null>(null);
  const [fileRepair, setFileRepair] = useState<File | null>(null);
  const [fileGrade, setFileGrade] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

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
                      queryClient.invalidateQueries({ queryKey: ["/api/partner/inventory"] });
                      toast({
                        title: "Inventaire importé",
                        description: "Les données d'inventaire ont été importées avec succès.",
                      });
                    }} 
                  />
                </CardContent>
              </Card>
              
              {/* Générer des recommandations */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Settings className="mr-2 h-5 w-5" />
                    Recommandations de Prix
                  </CardTitle>
                  <CardDescription>
                    Générez des recommandations intelligentes de prix de reprise basées sur les inventaires des partenaires.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Les recommandations sont calculées en fonction de plusieurs facteurs tels que la quantité en stock, le taux de rotation, 
                    les jours en stock, l'état de la batterie et les défauts signalés.
                  </p>
                  <Button 
                    onClick={() => generateRecommendationsMutation.mutate()}
                    disabled={generateRecommendationsMutation.isPending || !partnerInventoryData || !partnerInventoryData.items || partnerInventoryData.items.length === 0}
                    className="mt-4 w-full"
                  >
                    {generateRecommendationsMutation.isPending ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Génération en cours...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Générer des recommandations
                      </>
                    )}
                  </Button>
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
                        defaultValue="4" 
                      />
                      <span className="text-sm text-muted-foreground">→ décote de</span>
                      <Input 
                        id="stockPressurePenalty" 
                        type="number" 
                        placeholder="10" 
                        className="max-w-[100px]"
                        defaultValue="10"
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
                        defaultValue="30" 
                      />
                      <span className="text-sm text-muted-foreground">jours → décote de</span>
                      <Input 
                        id="agingPenalty" 
                        type="number" 
                        placeholder="5" 
                        className="max-w-[100px]"
                        defaultValue="5"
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
                        defaultValue="85" 
                      />
                      <span className="text-sm text-muted-foreground">% → malus de</span>
                      <Input 
                        id="batteryPenalty" 
                        type="number" 
                        placeholder="8" 
                        className="max-w-[100px]"
                        defaultValue="8"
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
                        defaultValue="0.95"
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
                          defaultValue="1.05"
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
                          defaultValue="1.10"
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
                        defaultValue="1.3"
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
                        defaultValue="1.6"
                        step="0.1"
                        min="1.2"
                        max="2.5"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <Button type="button" className="bg-primary">
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Mettre à jour les coefficients
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Guide des données et KPI pour recommandations - styled like the screenshot */}
            <div className="mb-6 bg-blue-50 rounded-lg border border-blue-100 overflow-hidden">
              <div className="p-4 border-b border-blue-100">
                <div className="text-blue-800 font-medium flex items-center">
                  <AlertCircle className="w-5 h-5 mr-2 text-blue-600" />
                  Guide des données et calcul des recommandations
                </div>
              </div>
              
              <div className="p-4 space-y-6">
                {/* Données à soumettre section */}
                <div>
                  <div className="flex items-center mb-3 text-blue-700">
                    <div className="flex-shrink-0 mr-2 text-blue-500">📥</div>
                    <h3 className="font-semibold">Données à soumettre (format requis)</h3>
                  </div>
                  
                  <ul className="space-y-2">
                    {[
                      { name: "device_model", desc: "modèle de l'appareil (str)" },
                      { name: "storage", desc: "capacité de stockage (str, ex: \"128GB\")" },
                      { name: "condition", desc: "état général (str, ex: \"B\")" },
                      { name: "quantity_in_stock", desc: "stock actuel (int)" },
                      { name: "resale_price", desc: "prix moyen de revente constaté (float)" },
                      { name: "sell_through_rate", desc: "taux d'écoulement (decimal: 0.7 ou str: \"70%\")" },
                      { name: "days_in_stock", desc: "nombre de jours en stock (int)" },
                      { name: "resale_channel", desc: "canal de revente principal (str)" },
                      { name: "battery_health", desc: "état batterie (decimal: 0.85 ou str: \"85%\")" },
                      { name: "defects", desc: "description des défauts (str)" }
                    ].map(item => (
                      <li key={item.name} className="flex items-start">
                        <span className="mr-2">•</span>
                        <div>
                          <span className="font-semibold">{item.name}</span>: {item.desc}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
                
                {/* KPI calculés section */}
                <div>
                  <div className="flex items-center mb-3 text-blue-700">
                    <div className="flex-shrink-0 mr-2 text-blue-500">📊</div>
                    <h3 className="font-semibold">KPI calculés automatiquement</h3>
                  </div>
                  
                  <ul className="space-y-2">
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <div>
                        <span className="font-semibold">Stock Pressure Ratio</span>: quantity_in_stock / sell_through_rate
                        <ul className="mt-1 ml-4">
                          <li className="flex items-start">
                            <span className="mr-2 text-xs">•</span>
                            <span className="text-xs">Si &gt; 4 → surstock → application d'une décote</span>
                          </li>
                        </ul>
                      </div>
                    </li>
                    
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <div>
                        <span className="font-semibold">Aging Penalty</span>: pénalité si days_in_stock &gt; 30
                      </div>
                    </li>
                    
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <div>
                        <span className="font-semibold">Battery Coefficient</span>: malus si battery_health &lt; 85%
                      </div>
                    </li>
                    
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <div>
                        <span className="font-semibold">Defect Penalty</span>: pénalité selon nature du défaut
                      </div>
                    </li>
                    
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <div>
                        <span className="font-semibold">Resale Channel Coefficient</span>: multiplicateur selon canal (ex: Back Market = 1.05)
                      </div>
                    </li>
                    
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <div>
                        <span className="font-semibold">Margin Ratio</span>: vérifie que resale_price / tradein_offer reste entre 1.3 et 1.6
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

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