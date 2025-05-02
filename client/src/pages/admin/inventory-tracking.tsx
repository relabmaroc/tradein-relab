import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { TradeIn } from "@shared/schema";
import { useAuth } from "@/components/auth/auth-provider";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

import {
  ChevronDown,
  Archive,
  CheckCircle,
  XCircle,
  AlertCircle,
  Package,
  Smartphone,
  Search,
  BarChart4,
  RefreshCw,
  Coins,
  Wrench,
  MapPin,
  Tag,
  FileText,
  Warehouse,
  Settings,
  Truck,
  Trash2,
} from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

// Définition du schéma pour la mise à jour de l'inventaire
const updateInventorySchema = z.object({
  inventoryLocation: z.string().min(1, "L'emplacement est requis"),
  inventoryStatus: z.string().min(1, "Le statut est requis"),
  needsRepair: z.boolean().default(false),
  repairDetails: z.string().optional(),
  repairCost: z.coerce.number().min(0, "Le coût ne peut pas être négatif").optional(),
});

export default function InventoryTrackingPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedTradeIn, setSelectedTradeIn] = useState<TradeIn | null>(null);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [locationFilter, setLocationFilter] = useState<string | null>(null);
  const [repairFilter, setRepairFilter] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState("inventory");

  // Requête pour récupérer les appareils
  const { data: inventory, isLoading, error, refetch } = useQuery<TradeIn[], Error>({
    queryKey: ['/api/inventory'],
    queryFn: async () => {
      let url = '/api/inventory';
      const params = new URLSearchParams();
      
      if (statusFilter) params.append('status', statusFilter);
      if (locationFilter) params.append('location', locationFilter);
      if (repairFilter !== null) params.append('needsRepair', String(repairFilter));
      
      if (params.toString()) {
        url += `?${params.toString()}`;
      }
      
      const res = await apiRequest('GET', url);
      return res.json();
    },
  });

  // Requête pour récupérer les statistiques d'inventaire
  const { data: stats } = useQuery({
    queryKey: ['/api/inventory/stats'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/inventory/stats');
      return res.json();
    },
  });

  // Mutation pour mettre à jour un appareil
  const updateMutation = useMutation({
    mutationFn: async (data: z.infer<typeof updateInventorySchema> & { id: number }) => {
      const { id, ...updateData } = data;
      const res = await apiRequest('PATCH', `/api/inventory/${id}`, updateData);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Mise à jour réussie",
        description: "Les informations d'inventaire ont été mises à jour.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
      queryClient.invalidateQueries({ queryKey: ['/api/inventory/stats'] });
      setIsUpdateDialogOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Erreur lors de la mise à jour",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Formulaire pour la mise à jour de l'inventaire
  const form = useForm<z.infer<typeof updateInventorySchema>>({
    resolver: zodResolver(updateInventorySchema),
    defaultValues: {
      inventoryLocation: selectedTradeIn?.inventoryLocation || "",
      inventoryStatus: selectedTradeIn?.inventoryStatus || "received",
      needsRepair: selectedTradeIn?.needsRepair || false,
      repairDetails: selectedTradeIn?.repairDetails || "",
      repairCost: selectedTradeIn?.repairCost || 0,
    },
  });

  // Mettre à jour les valeurs du formulaire quand selectedTradeIn change
  useEffect(() => {
    if (selectedTradeIn) {
      form.reset({
        inventoryLocation: selectedTradeIn.inventoryLocation || "",
        inventoryStatus: selectedTradeIn.inventoryStatus || "received",
        needsRepair: selectedTradeIn.needsRepair || false,
        repairDetails: selectedTradeIn.repairDetails || "",
        repairCost: selectedTradeIn.repairCost || 0,
      });
    }
  }, [selectedTradeIn, form]);

  // Traiter la soumission du formulaire
  function onSubmit(values: z.infer<typeof updateInventorySchema>) {
    if (selectedTradeIn) {
      updateMutation.mutate({
        id: selectedTradeIn.id,
        ...values,
      });
    }
  }

  // Déterminer la couleur du badge en fonction du statut
  const getStatusBadgeVariant = (status: string | undefined) => {
    switch (status) {
      case "received":
        return "default";
      case "in_repair":
        return "warning";
      case "repaired":
        return "success";
      case "sold":
        return "secondary";
      case "recycled":
        return "destructive";
      default:
        return "outline";
    }
  };

  // Obtenir l'icône en fonction de l'emplacement
  const getLocationIcon = (location: string | undefined) => {
    switch (location) {
      case "warehouse":
        return <Warehouse className="h-4 w-4 mr-1" />;
      case "repair_shop":
        return <Wrench className="h-4 w-4 mr-1" />;
      case "store":
        return <Tag className="h-4 w-4 mr-1" />;
      case "shipping":
        return <Truck className="h-4 w-4 mr-1" />;
      case "recycling":
        return <Trash2 className="h-4 w-4 mr-1" />;
      default:
        return <MapPin className="h-4 w-4 mr-1" />;
    }
  };

  // Options pour les statuts d'inventaire
  const inventoryStatusOptions = [
    { value: "received", label: "Reçu" },
    { value: "in_repair", label: "En réparation" },
    { value: "repaired", label: "Réparé" },
    { value: "sold", label: "Vendu" },
    { value: "recycled", label: "Recyclé" },
  ];

  // Options pour les emplacements
  const locationOptions = [
    { value: "warehouse", label: "Entrepôt" },
    { value: "repair_shop", label: "Atelier de réparation" },
    { value: "store", label: "Magasin" },
    { value: "shipping", label: "En transit" },
    { value: "recycling", label: "Centre de recyclage" },
  ];

  // Obtenir les emplacements uniques pour le filtre
  const uniqueLocations = inventory
    ? [...new Set(inventory.map(item => item.inventoryLocation).filter(Boolean))]
    : [];

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Suivi d'inventaire</h1>
        <Button onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualiser
        </Button>
      </div>
      
      <Tabs defaultValue="inventory" value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="inventory">Inventaire</TabsTrigger>
          <TabsTrigger value="repairs">Réparations</TabsTrigger>
          <TabsTrigger value="stats">Statistiques</TabsTrigger>
        </TabsList>
        
        {/* Onglet Inventaire */}
        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Filtres</CardTitle>
              <CardDescription>Filtrer les appareils par statut, emplacement ou besoin de réparation</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>Statut d'inventaire</Label>
                  <Select
                    value={statusFilter || ""}
                    onValueChange={(value) => setStatusFilter(value || null)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Tous les statuts" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Tous les statuts</SelectItem>
                      {inventoryStatusOptions.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label>Emplacement</Label>
                  <Select
                    value={locationFilter || ""}
                    onValueChange={(value) => setLocationFilter(value || null)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Tous les emplacements" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Tous les emplacements</SelectItem>
                      {locationOptions.map(option => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label>Besoin de réparation</Label>
                  <Select
                    value={repairFilter === null ? "" : String(repairFilter)}
                    onValueChange={(value) => {
                      if (value === "") {
                        setRepairFilter(null);
                      } else {
                        setRepairFilter(value === "true");
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Tous les appareils" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Tous les appareils</SelectItem>
                      <SelectItem value="true">À réparer</SelectItem>
                      <SelectItem value="false">Pas de réparation nécessaire</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>Liste des appareils</CardTitle>
              <CardDescription>Appareils repris et leur emplacement actuel</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center items-center h-40">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                </div>
              ) : error ? (
                <div className="text-center text-destructive">
                  <AlertCircle className="mx-auto h-8 w-8 mb-2" />
                  <p>Erreur lors du chargement: {error.message}</p>
                </div>
              ) : inventory && inventory.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Appareil</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Emplacement</TableHead>
                        <TableHead>Besoin de réparation</TableHead>
                        <TableHead>Coût réparation</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventory.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{item.id}</TableCell>
                          <TableCell>
                            <div className="flex items-center">
                              <Smartphone className="h-4 w-4 mr-2" />
                              <span>{item.deviceModel}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadgeVariant(item.inventoryStatus)}>
                              {item.inventoryStatus 
                                ? inventoryStatusOptions.find(opt => opt.value === item.inventoryStatus)?.label 
                                : "Non défini"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {item.inventoryLocation ? (
                              <div className="flex items-center">
                                {getLocationIcon(item.inventoryLocation)}
                                <span>
                                  {locationOptions.find(opt => opt.value === item.inventoryLocation)?.label || item.inventoryLocation}
                                </span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">Non défini</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {item.needsRepair ? (
                              <Badge variant="warning" className="flex items-center">
                                <Wrench className="h-3 w-3 mr-1" />
                                À réparer
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="flex items-center">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                OK
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {item.repairCost ? (
                              <span className="font-mono">{item.repairCost.toFixed(2)} €</span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedTradeIn(item);
                                setIsUpdateDialogOpen(true);
                              }}
                            >
                              <Settings className="h-4 w-4 mr-1" />
                              Modifier
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center p-6">
                  <Package className="mx-auto h-8 w-8 mb-2 text-muted-foreground" />
                  <p>Aucun appareil trouvé</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Onglet Réparations */}
        <TabsContent value="repairs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Appareils à réparer</CardTitle>
              <CardDescription>Liste des appareils qui nécessitent une réparation</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex justify-center items-center h-40">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                </div>
              ) : error ? (
                <div className="text-center text-destructive">
                  <AlertCircle className="mx-auto h-8 w-8 mb-2" />
                  <p>Erreur lors du chargement: {error.message}</p>
                </div>
              ) : inventory && inventory.filter(item => item.needsRepair).length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Appareil</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Détails de réparation</TableHead>
                        <TableHead>Coût estimé</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventory
                        .filter(item => item.needsRepair)
                        .map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="font-medium">{item.id}</TableCell>
                            <TableCell>
                              <div className="flex items-center">
                                <Smartphone className="h-4 w-4 mr-2" />
                                <span>{item.deviceModel}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant={getStatusBadgeVariant(item.inventoryStatus)}>
                                {item.inventoryStatus 
                                  ? inventoryStatusOptions.find(opt => opt.value === item.inventoryStatus)?.label 
                                  : "Non défini"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="max-w-xs truncate">
                                {item.repairDetails || <span className="text-muted-foreground">Aucun détail</span>}
                              </div>
                            </TableCell>
                            <TableCell>
                              {item.repairCost ? (
                                <span className="font-mono">{item.repairCost.toFixed(2)} €</span>
                              ) : (
                                <span className="text-muted-foreground">Non estimé</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedTradeIn(item);
                                  setIsUpdateDialogOpen(true);
                                }}
                              >
                                <Settings className="h-4 w-4 mr-1" />
                                Modifier
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="text-center p-6">
                  <CheckCircle className="mx-auto h-8 w-8 mb-2 text-muted-foreground" />
                  <p>Aucun appareil à réparer</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Onglet Statistiques */}
        <TabsContent value="stats" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total des appareils</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.total || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Appareils en inventaire</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">À réparer</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.needsRepair || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Appareils nécessitant réparation</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Réparés</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.repaired || 0}</div>
                <p className="text-xs text-muted-foreground mt-1">Appareils réparés</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Coût total des réparations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{(stats?.totalRepairCost || 0).toFixed(2)} €</div>
                <p className="text-xs text-muted-foreground mt-1">Coûts estimés</p>
              </CardContent>
            </Card>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Statistiques par statut */}
            <Card>
              <CardHeader>
                <CardTitle>Répartition par statut</CardTitle>
                <CardDescription>Distribution des appareils par statut d'inventaire</CardDescription>
              </CardHeader>
              <CardContent>
                {stats?.byStatus ? (
                  <div className="space-y-4">
                    {Object.entries(stats.byStatus).map(([status, count]) => (
                      <div key={status} className="flex items-center justify-between">
                        <div className="flex items-center">
                          <Badge variant={getStatusBadgeVariant(status)} className="mr-2">
                            {inventoryStatusOptions.find(opt => opt.value === status)?.label || status}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-40 bg-muted rounded-full h-2.5 overflow-hidden">
                            <div
                              className="bg-primary h-2.5"
                              style={{ width: `${(count as number / stats.total) * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-medium">{count as number}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-center items-center h-40">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                  </div>
                )}
              </CardContent>
            </Card>
            
            {/* Statistiques par emplacement */}
            <Card>
              <CardHeader>
                <CardTitle>Répartition par emplacement</CardTitle>
                <CardDescription>Distribution des appareils par emplacement physique</CardDescription>
              </CardHeader>
              <CardContent>
                {stats?.byLocation ? (
                  <div className="space-y-4">
                    {Object.entries(stats.byLocation).map(([location, count]) => (
                      <div key={location} className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="flex items-center">
                            {getLocationIcon(location)}
                            <span>
                              {locationOptions.find(opt => opt.value === location)?.label || location}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-40 bg-muted rounded-full h-2.5 overflow-hidden">
                            <div
                              className="bg-primary h-2.5"
                              style={{ width: `${(count as number / stats.total) * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-medium">{count as number}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-center items-center h-40">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary"></div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
      
      {/* Dialogue pour modifier le statut d'inventaire */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mettre à jour le statut d'inventaire</DialogTitle>
            <DialogDescription>
              {selectedTradeIn ? `Appareil: ${selectedTradeIn.deviceModel} (ID: ${selectedTradeIn.id})` : ""}
            </DialogDescription>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="inventoryLocation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Emplacement</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un emplacement" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {locationOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="inventoryStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Statut d'inventaire</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un statut" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {inventoryStatusOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="needsRepair"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                    <div className="space-y-0.5">
                      <FormLabel>Besoin de réparation</FormLabel>
                      <FormDescription>
                        Indiquer si l'appareil nécessite une réparation
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              
              {form.watch("needsRepair") && (
                <>
                  <FormField
                    control={form.control}
                    name="repairDetails"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Détails de la réparation</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Décrivez les réparations nécessaires"
                            className="resize-none"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="repairCost"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Coût estimé de la réparation (€)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              
              <DialogFooter className="mt-6">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Mise à jour en cours..." : "Mettre à jour"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}