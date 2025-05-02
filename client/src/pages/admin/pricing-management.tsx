import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Upload,
  Download,
  FileSpreadsheet,
  Settings,
  PlusCircle,
  Check,
  ChevronDown,
  Smartphone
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
      const res = await apiRequest("POST", "/api/admin/pricing/devices/upload", formData, true);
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
      const res = await apiRequest("POST", "/api/admin/pricing/repairs/upload", formData, true);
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
      const res = await apiRequest("POST", "/api/admin/pricing/grades/upload", formData, true);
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
      const res = await apiRequest("GET", `/api/admin/pricing/${type}/template`, null, false, {
        responseType: "blob"
      });
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${type}_pricing_template.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: "Erreur de téléchargement",
        description: "Impossible de télécharger le modèle.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container mx-auto py-6">
      <h1 className="text-3xl font-bold mb-6">Gestion des Prix</h1>
      
      <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-3 mb-6">
          <TabsTrigger value="device-pricing">Prix des Appareils</TabsTrigger>
          <TabsTrigger value="repair-costs">Coûts de Réparation</TabsTrigger>
          <TabsTrigger value="grade-discounts">Décotes par Grade</TabsTrigger>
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
      </Tabs>
    </div>
  );
}