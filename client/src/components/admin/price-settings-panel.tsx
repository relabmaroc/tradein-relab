import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DownloadCloud,
  UploadCloud,
  Plus,
  Edit,
  Trash2,
  Save,
  BatteryFull,
  Monitor,
  Smartphone,
  Laptop,
  Watch,
  Tablet,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export function PriceSettingsPanel() {
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const { toast } = useToast();

  // Récupérer les catégories d'appareils et les prix
  const { data: priceData, isLoading, refetch } = useQuery({
    queryKey: ["/api/pricing/categories"],
    retry: false,
  });

  // Exemple de données simulées
  const categories = priceData || [
    {
      id: 1,
      name: "Smartphones",
      icon: <Smartphone className="h-5 w-5 text-primary-600" />,
      description: "Téléphones mobiles et smartphones",
      products: [
        {
          id: 101,
          name: "iPhone 13 Pro",
          brand: "Apple",
          basePrice: 450,
          priceRanges: {
            excellent: 1.0,
            good: 0.85,
            fair: 0.7,
            poor: 0.5,
          },
          specifications: {
            storage: ["128GB", "256GB", "512GB", "1TB"],
            storageMultipliers: [1, 1.15, 1.3, 1.45],
          },
          lastUpdated: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        },
        {
          id: 102,
          name: "Samsung Galaxy S22",
          brand: "Samsung",
          basePrice: 380,
          priceRanges: {
            excellent: 1.0,
            good: 0.85,
            fair: 0.7,
            poor: 0.5,
          },
          specifications: {
            storage: ["128GB", "256GB"],
            storageMultipliers: [1, 1.2],
          },
          lastUpdated: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        },
      ],
    },
    {
      id: 2,
      name: "Tablettes",
      icon: <Tablet className="h-5 w-5 text-primary-600" />,
      description: "iPad et tablettes Android",
      products: [
        {
          id: 201,
          name: "iPad Pro 11",
          brand: "Apple",
          basePrice: 520,
          priceRanges: {
            excellent: 1.0,
            good: 0.85,
            fair: 0.7,
            poor: 0.5,
          },
          specifications: {
            storage: ["128GB", "256GB", "512GB", "1TB"],
            storageMultipliers: [1, 1.15, 1.3, 1.45],
          },
          lastUpdated: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
        },
      ],
    },
    {
      id: 3,
      name: "Ordinateurs Portables",
      icon: <Laptop className="h-5 w-5 text-primary-600" />,
      description: "Ordinateurs portables et MacBooks",
      products: [
        {
          id: 301,
          name: "MacBook Air M2",
          brand: "Apple",
          basePrice: 800,
          priceRanges: {
            excellent: 1.0,
            good: 0.8,
            fair: 0.65,
            poor: 0.45,
          },
          specifications: {
            storage: ["256GB", "512GB", "1TB"],
            storageMultipliers: [1, 1.2, 1.4],
          },
          lastUpdated: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
        },
      ],
    },
  ];

  // Ouvrir la boîte de dialogue d'édition
  const openEditDialog = (category: string, product: any) => {
    setSelectedCategory(category);
    setSelectedProduct({ ...product });
    setEditDialogOpen(true);
  };

  // Fermer la boîte de dialogue d'édition
  const closeEditDialog = () => {
    setEditDialogOpen(false);
    setSelectedProduct(null);
    setSelectedCategory(null);
  };

  // Gérer les modifications des champs
  const handleInputChange = (field: string, value: string | number) => {
    if (!selectedProduct) return;

    if (field.startsWith("priceRanges.")) {
      const condition = field.split(".")[1];
      setSelectedProduct({
        ...selectedProduct,
        priceRanges: {
          ...selectedProduct.priceRanges,
          [condition]: parseFloat(value as string) || 0,
        },
      });
    } else {
      setSelectedProduct({
        ...selectedProduct,
        [field]: field === "basePrice" ? parseFloat(value as string) || 0 : value,
      });
    }
  };

  // Sauvegarder les modifications
  const saveChanges = async () => {
    try {
      // Simuler un appel API pour l'enregistrement
      // await apiRequest("PATCH", `/api/pricing/products/${selectedProduct.id}`, selectedProduct);

      toast({
        title: "Prix mis à jour",
        description: `Les informations de prix pour ${selectedProduct?.name} ont été mises à jour.`,
      });

      closeEditDialog();
      // refetch(); // Rafraîchir les données
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la mise à jour des prix.",
        variant: "destructive",
      });
    }
  };

  // Importer des prix depuis un fichier CSV
  const handleImportCSV = () => {
    // Implémenter la logique d'importation CSV
    toast({
      title: "Importation CSV",
      description: "Fonctionnalité d'importation CSV en cours de développement.",
    });
  };

  // Exporter les prix vers un fichier CSV
  const handleExportCSV = () => {
    // Implémenter la logique d'exportation CSV
    toast({
      title: "Exportation CSV",
      description: "Fonctionnalité d'exportation CSV en cours de développement.",
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Actions de haut de page */}
      <div className="flex justify-between">
        <div>
          <h3 className="text-lg font-medium">Configuration des prix</h3>
          <p className="text-sm text-gray-500">
            Gérez les prix de reprise par catégorie d'appareils
          </p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={handleImportCSV}>
            <UploadCloud className="h-4 w-4 mr-2" />
            Importer CSV
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <DownloadCloud className="h-4 w-4 mr-2" />
            Exporter CSV
          </Button>
        </div>
      </div>

      {/* Onglets par catégorie */}
      <Tabs defaultValue={categories[0]?.name}>
        <TabsList className="grid grid-cols-3">
          {categories.map((category) => (
            <TabsTrigger key={category.id} value={category.name}>
              <div className="flex items-center">
                {category.icon}
                <span className="ml-2">{category.name}</span>
              </div>
            </TabsTrigger>
          ))}
        </TabsList>

        {categories.map((category) => (
          <TabsContent key={category.id} value={category.name} className="mt-6">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[200px]">Modèle</TableHead>
                    <TableHead>Marque</TableHead>
                    <TableHead>Prix de base</TableHead>
                    <TableHead>Derniére mise à jour</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {category.products.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>{product.brand}</TableCell>
                      <TableCell>{product.basePrice} €</TableCell>
                      <TableCell>
                        {new Date(product.lastUpdated).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(category.name, product)}
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Modifier
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4">
              <Button variant="outline">
                <Plus className="h-4 w-4 mr-1" />
                Ajouter un modèle
              </Button>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Dialogue d'édition */}
      {selectedProduct && (
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Modifier les prix</DialogTitle>
              <DialogDescription>
                Ajustez les prix pour {selectedProduct.name}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="basePrice">Prix de base</Label>
                <div className="flex items-center mt-1">
                  <Input
                    id="basePrice"
                    type="number"
                    value={selectedProduct.basePrice}
                    onChange={(e) => handleInputChange("basePrice", e.target.value)}
                    className="flex-1"
                  />
                  <span className="ml-2">€</span>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium">Multiplicateurs par état</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="excellent">Excellent</Label>
                    <div className="flex items-center mt-1">
                      <Input
                        id="excellent"
                        type="number"
                        step="0.01"
                        value={selectedProduct.priceRanges.excellent}
                        onChange={(e) => handleInputChange("priceRanges.excellent", e.target.value)}
                      />
                      <span className="ml-2">×</span>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="good">Bon</Label>
                    <div className="flex items-center mt-1">
                      <Input
                        id="good"
                        type="number"
                        step="0.01"
                        value={selectedProduct.priceRanges.good}
                        onChange={(e) => handleInputChange("priceRanges.good", e.target.value)}
                      />
                      <span className="ml-2">×</span>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="fair">Correct</Label>
                    <div className="flex items-center mt-1">
                      <Input
                        id="fair"
                        type="number"
                        step="0.01"
                        value={selectedProduct.priceRanges.fair}
                        onChange={(e) => handleInputChange("priceRanges.fair", e.target.value)}
                      />
                      <span className="ml-2">×</span>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="poor">Mauvais</Label>
                    <div className="flex items-center mt-1">
                      <Input
                        id="poor"
                        type="number"
                        step="0.01"
                        value={selectedProduct.priceRanges.poor}
                        onChange={(e) => handleInputChange("priceRanges.poor", e.target.value)}
                      />
                      <span className="ml-2">×</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">Aperçu des prix</h4>
                <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded">
                  <div>
                    <span className="text-gray-500">Excellent:</span>
                    <span className="ml-2 font-medium">
                      {Math.round(selectedProduct.basePrice * selectedProduct.priceRanges.excellent)} €
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Bon:</span>
                    <span className="ml-2 font-medium">
                      {Math.round(selectedProduct.basePrice * selectedProduct.priceRanges.good)} €
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Correct:</span>
                    <span className="ml-2 font-medium">
                      {Math.round(selectedProduct.basePrice * selectedProduct.priceRanges.fair)} €
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Mauvais:</span>
                    <span className="ml-2 font-medium">
                      {Math.round(selectedProduct.basePrice * selectedProduct.priceRanges.poor)} €
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={closeEditDialog}>
                Annuler
              </Button>
              <Button onClick={saveChanges}>
                <Save className="h-4 w-4 mr-1" />
                Enregistrer
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}