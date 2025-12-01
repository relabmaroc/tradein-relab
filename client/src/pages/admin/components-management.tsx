import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useUserCurrency } from "@/hooks/use-user-currency";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Package, 
  Plus, 
  Edit, 
  Trash2, 
  ArrowLeft, 
  Search,
  Filter,
  TrendingUp,
  TrendingDown,
  AlertTriangle
} from "lucide-react";
import { Link } from "wouter";
// import { ComponentEditModal } from "@/components/admin/component-edit-modal";
// import { ComponentAddModal } from "@/components/admin/component-add-modal";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";

interface ComponentInventory {
  id: number;
  componentType: string;
  componentName: string;
  compatibleModels: string[];
  category: 'repair' | 'refurbishment' | 'upgrade';
  quantity: number;
  quantityAvailable: number;
  unitCost: number;
  sellingPrice: number | null;
  supplier: string | null;
  supplierRef: string | null;
  minStock: number;
  maxStock: number;
  location: string | null;
  carbonFootprint: number;
  carbonFootprintUnit: 'kg_co2' | 'g_co2';
  isRecycled: boolean;
  qualityGrade: 'A' | 'B' | 'C' | 'D';
  warranty: number;
  notes: string | null;
  isActive: boolean;
  lastRestockDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function ComponentsManagement() {
  const { currency } = useUserCurrency();
  const [selectedComponentId, setSelectedComponentId] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();

  // Récupérer la liste des composants
  const { data: components = [], isLoading, refetch } = useQuery<ComponentInventory[]>({
    queryKey: ['/api/admin/components'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Mutation pour supprimer un composant
  const deleteComponentMutation = useMutation({
    mutationFn: async (componentId: number) => {
      return await apiRequest(`/api/admin/components/${componentId}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/components'] });
      toast({
        title: "Composant supprimé",
        description: "Le composant a été supprimé avec succès.",
      });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le composant.",
        variant: "destructive",
      });
    },
  });

  const handleEditComponent = (componentId: number) => {
    setSelectedComponentId(componentId);
    setIsEditModalOpen(true);
  };

  const handleDeleteComponent = async (componentId: number, componentName: string) => {
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer le composant "${componentName}" ?`)) {
      deleteComponentMutation.mutate(componentId);
    }
  };

  const getStockStatus = (component: ComponentInventory) => {
    if (component.quantity <= component.minStock) {
      return { status: 'low', color: 'destructive', icon: TrendingDown };
    }
    if (component.quantity >= component.maxStock) {
      return { status: 'high', color: 'secondary', icon: TrendingUp };
    }
    return { status: 'normal', color: 'default', icon: Package };
  };

  const getCarbonFootprintDisplay = (component: ComponentInventory) => {
    return `${component.carbonFootprint} ${component.carbonFootprintUnit}`;
  };

  // Filtrer les composants selon la recherche
  const filteredComponents = components.filter(component =>
    component.componentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    component.componentType.toLowerCase().includes(searchQuery.toLowerCase()) ||
    component.compatibleModels.some(model => 
      model.toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  // Statistiques
  const totalComponents = components.length;
  const activeComponents = components.filter(c => c.isActive).length;
  const lowStockComponents = components.filter(c => c.quantity <= c.minStock).length;
  const totalValue = components.reduce((sum, c) => sum + (c.quantity * c.unitCost), 0);

  return (
    <div className="container mx-auto py-6">
      {/* En-tête avec navigation */}
      <div className="mb-6 flex items-center gap-4">
        <Link href="/profile">
          <Button variant="outline" size="sm" data-testid="button-back-profile">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour au profil
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestion de l'inventaire des composants</h1>
          <p className="text-gray-500">
            Gérez les composants de réparation et leurs stocks
          </p>
        </div>
      </div>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-50 rounded-lg">
                <Package className="h-4 w-4 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-2xl font-bold">{totalComponents}</p>
                <p className="text-xs text-gray-500">Total composants</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-50 rounded-lg">
                <Package className="h-4 w-4 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-2xl font-bold">{activeComponents}</p>
                <p className="text-xs text-gray-500">Actifs</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="p-2 bg-red-50 rounded-lg">
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-2xl font-bold">{lowStockComponents}</p>
                <p className="text-xs text-gray-500">Stock bas</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-50 rounded-lg">
                <TrendingUp className="h-4 w-4 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-2xl font-bold">{totalValue.toFixed(0)} {currency}</p>
                <p className="text-xs text-gray-500">Valeur totale</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modals - Temporarily disabled for testing */}
      {/* <ComponentEditModal
        componentId={selectedComponentId}
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={() => refetch()}
      />
      
      <ComponentAddModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => refetch()}
      /> */}

      {/* Tableau des composants */}
      <Card>
        <CardHeader className="px-6 flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Inventaire des composants
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Rechercher un composant..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-64"
                data-testid="input-search-components"
              />
            </div>
            <Button 
              size="sm" 
              onClick={() => setIsAddModalOpen(true)}
              data-testid="button-add-component"
            >
              <Plus className="mr-2 h-4 w-4" />
              Ajouter un composant
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="mt-2 text-gray-500">Chargement des composants...</p>
            </div>
          ) : filteredComponents.length === 0 ? (
            <div className="text-center py-8">
              <Package className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun composant</h3>
              <p className="mt-1 text-sm text-gray-500">
                {searchQuery ? "Aucun composant ne correspond à votre recherche." : "Commencez par ajouter votre premier composant."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nom</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Modèles compatibles</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Disponible</TableHead>
                    <TableHead>Coût unitaire</TableHead>
                    <TableHead>Qualité</TableHead>
                    <TableHead>Empreinte carbone</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredComponents.map((component) => {
                    const stockStatus = getStockStatus(component);
                    const StockIcon = stockStatus.icon;
                    
                    return (
                      <TableRow key={component.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Package className="h-4 w-4 text-gray-400" />
                            {component.componentName}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {component.componentType}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="max-w-xs">
                            {component.compatibleModels.slice(0, 2).map((model, index) => (
                              <Badge key={index} variant="secondary" className="mr-1 mb-1 text-xs">
                                {model}
                              </Badge>
                            ))}
                            {component.compatibleModels.length > 2 && (
                              <Badge variant="secondary" className="text-xs">
                                +{component.compatibleModels.length - 2}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <StockIcon className={`h-4 w-4 ${
                              stockStatus.status === 'low' ? 'text-red-500' : 
                              stockStatus.status === 'high' ? 'text-blue-500' : 
                              'text-green-500'
                            }`} />
                            {component.quantity}
                          </div>
                        </TableCell>
                        <TableCell>
                          {component.quantityAvailable}
                        </TableCell>
                        <TableCell>
                          {component.unitCost.toFixed(2)}€
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={
                              component.qualityGrade === 'A' ? 'default' :
                              component.qualityGrade === 'B' ? 'secondary' :
                              'outline'
                            }
                          >
                            Grade {component.qualityGrade}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            {component.isRecycled && (
                              <Badge variant="outline" className="text-xs text-green-600">
                                ♻️
                              </Badge>
                            )}
                            <span className="text-sm">
                              {getCarbonFootprintDisplay(component)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={component.isActive ? "default" : "secondary"}
                          >
                            {component.isActive ? "Actif" : "Inactif"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditComponent(component.id)}
                              data-testid={`button-edit-component-${component.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteComponent(component.id, component.componentName)}
                              className="text-red-600 hover:text-red-700"
                              data-testid={`button-delete-component-${component.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}