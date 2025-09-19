import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { X, Plus } from "lucide-react";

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

// Schema de validation basé sur insertComponentInventorySchema
const componentFormSchema = z.object({
  componentType: z.string().min(1, "Le type de composant est requis"),
  componentName: z.string().min(1, "Le nom du composant est requis"),
  compatibleModels: z.array(z.string()).min(1, "Au moins un modèle compatible est requis"),
  category: z.enum(['repair', 'refurbishment', 'upgrade']),
  quantity: z.number().min(0, "La quantité doit être positive"),
  quantityAvailable: z.number().min(0, "La quantité disponible doit être positive"),
  unitCost: z.number().min(0, "Le coût unitaire doit être positif"),
  sellingPrice: z.number().min(0, "Le prix de vente doit être positif").optional().nullable(),
  supplier: z.string().optional().nullable(),
  supplierRef: z.string().optional().nullable(),
  minStock: z.number().min(0, "Le stock minimum doit être positif"),
  maxStock: z.number().min(0, "Le stock maximum doit être positif"),
  location: z.string().optional().nullable(),
  carbonFootprint: z.number().min(0, "L'empreinte carbone doit être positive"),
  carbonFootprintUnit: z.enum(['kg_co2', 'g_co2']),
  isRecycled: z.boolean(),
  qualityGrade: z.enum(['A', 'B', 'C', 'D']),
  warranty: z.number().min(0, "La garantie doit être positive"),
  notes: z.string().optional().nullable(),
  isActive: z.boolean(),
  lastRestockDate: z.string().optional().nullable(),
});

type ComponentFormData = z.infer<typeof componentFormSchema>;

interface ComponentEditModalProps {
  componentId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ComponentEditModal({ componentId, isOpen, onClose, onSuccess }: ComponentEditModalProps) {
  const [newModel, setNewModel] = useState("");
  const { toast } = useToast();

  // Récupérer les données du composant
  const { data: component, isLoading } = useQuery({
    queryKey: ['/api/admin/components', componentId],
    enabled: !!componentId && isOpen,
  });

  const form = useForm<ComponentFormData>({
    resolver: zodResolver(componentFormSchema),
    defaultValues: {
      componentType: "",
      componentName: "",
      compatibleModels: [],
      category: 'repair',
      quantity: 0,
      quantityAvailable: 0,
      unitCost: 0,
      sellingPrice: null,
      supplier: "",
      supplierRef: "",
      minStock: 5,
      maxStock: 50,
      location: "",
      carbonFootprint: 0,
      carbonFootprintUnit: 'kg_co2',
      isRecycled: false,
      qualityGrade: 'A',
      warranty: 90,
      notes: "",
      isActive: true,
      lastRestockDate: null,
    },
  });

  // Remplir le formulaire quand les données sont chargées
  useEffect(() => {
    if (component) {
      form.reset({
        componentType: component.componentType || "",
        componentName: component.componentName || "",
        compatibleModels: component.compatibleModels || [],
        category: component.category || 'repair',
        quantity: component.quantity || 0,
        quantityAvailable: component.quantityAvailable || 0,
        unitCost: component.unitCost || 0,
        sellingPrice: component.sellingPrice,
        supplier: component.supplier,
        supplierRef: component.supplierRef,
        minStock: component.minStock || 5,
        maxStock: component.maxStock || 50,
        location: component.location,
        carbonFootprint: component.carbonFootprint || 0,
        carbonFootprintUnit: component.carbonFootprintUnit || 'kg_co2',
        isRecycled: component.isRecycled || false,
        qualityGrade: component.qualityGrade || 'A',
        warranty: component.warranty || 90,
        notes: component.notes,
        isActive: component.isActive !== undefined ? component.isActive : true,
        lastRestockDate: component.lastRestockDate,
      });
    }
  }, [component, form]);

  // Mutation pour mettre à jour un composant
  const updateComponentMutation = useMutation({
    mutationFn: async (data: ComponentFormData) => {
      return await apiRequest(`/api/admin/components/${componentId}`, 'PUT', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/components'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/components', componentId] });
      toast({
        title: "Composant mis à jour",
        description: "Le composant a été modifié avec succès.",
      });
      onSuccess?.();
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le composant.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ComponentFormData) => {
    // Nettoyer les champs vides
    const cleanedData = {
      ...data,
      sellingPrice: data.sellingPrice || null,
      supplier: data.supplier || null,
      supplierRef: data.supplierRef || null,
      location: data.location || null,
      notes: data.notes || null,
      lastRestockDate: data.lastRestockDate || null,
    };
    
    updateComponentMutation.mutate(cleanedData);
  };

  const handleAddModel = () => {
    if (newModel.trim()) {
      const currentModels = form.getValues("compatibleModels") || [];
      if (!currentModels.includes(newModel.trim())) {
        form.setValue("compatibleModels", [...currentModels, newModel.trim()]);
        setNewModel("");
      }
    }
  };

  const handleRemoveModel = (modelToRemove: string) => {
    const currentModels = form.getValues("compatibleModels") || [];
    form.setValue("compatibleModels", currentModels.filter(model => model !== modelToRemove));
  };

  const handleClose = () => {
    form.reset();
    setNewModel("");
    onClose();
  };

  if (!componentId || !isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifier le composant</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="mt-2 text-gray-500">Chargement du composant...</p>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Informations de base */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Informations de base</h3>
                  
                  <FormField
                    control={form.control}
                    name="componentType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Type de composant</FormLabel>
                        <FormControl>
                          <Input placeholder="Ex: Écran, Batterie, Caméra..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="componentName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom du composant</FormLabel>
                        <FormControl>
                          <Input placeholder="Ex: Écran LCD iPhone 14 Pro" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Catégorie</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner une catégorie" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="repair">Réparation</SelectItem>
                            <SelectItem value="refurbishment">Remise à neuf</SelectItem>
                            <SelectItem value="upgrade">Amélioration</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="qualityGrade"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Grade de qualité</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Sélectionner un grade" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="A">Grade A - Excellent</SelectItem>
                            <SelectItem value="B">Grade B - Bon</SelectItem>
                            <SelectItem value="C">Grade C - Correct</SelectItem>
                            <SelectItem value="D">Grade D - Basique</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Stock et prix */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Stock et prix</h3>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <FormField
                      control={form.control}
                      name="quantity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Quantité totale</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field} 
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="quantityAvailable"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Disponible</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field} 
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <FormField
                      control={form.control}
                      name="minStock"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Stock minimum</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field} 
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="maxStock"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Stock maximum</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field} 
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="unitCost"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Coût unitaire (€)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01"
                            {...field} 
                            onChange={(e) => field.onChange(Number(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sellingPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prix de vente (€) - Optionnel</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.01"
                            placeholder="Prix de vente"
                            {...field} 
                            value={field.value || ""}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Modèles compatibles */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Modèles compatibles</h3>
                
                <div className="flex gap-2">
                  <Input
                    placeholder="Ajouter un modèle compatible"
                    value={newModel}
                    onChange={(e) => setNewModel(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), handleAddModel())}
                  />
                  <Button type="button" onClick={handleAddModel} variant="outline">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {form.watch("compatibleModels")?.map((model, index) => (
                    <Badge key={index} variant="secondary" className="flex items-center gap-1">
                      {model}
                      <X 
                        className="h-3 w-3 cursor-pointer" 
                        onClick={() => handleRemoveModel(model)}
                      />
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Fournisseur et durabilité */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Fournisseur</h3>
                  
                  <FormField
                    control={form.control}
                    name="supplier"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Fournisseur</FormLabel>
                        <FormControl>
                          <Input placeholder="Nom du fournisseur" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="supplierRef"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Référence fournisseur</FormLabel>
                        <FormControl>
                          <Input placeholder="Référence produit" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Emplacement</FormLabel>
                        <FormControl>
                          <Input placeholder="Emplacement de stockage" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Durabilité</h3>
                  
                  <div className="flex items-center space-x-2">
                    <FormField
                      control={form.control}
                      name="carbonFootprint"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormLabel>Empreinte carbone</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              step="0.01"
                              {...field} 
                              onChange={(e) => field.onChange(Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="carbonFootprintUnit"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Unité</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="w-24">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="kg_co2">kg CO₂</SelectItem>
                              <SelectItem value="g_co2">g CO₂</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="isRecycled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Composant recyclé</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Ce composant est-il recyclé ou reconditionné ?
                          </div>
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

                  <FormField
                    control={form.control}
                    name="warranty"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Garantie (jours)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field} 
                            onChange={(e) => field.onChange(Number(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Notes et statut */}
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Notes supplémentaires sur le composant..."
                          className="min-h-[80px]"
                          {...field} 
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Composant actif</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Le composant est-il disponible pour les réparations ?
                        </div>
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
              </div>

              {/* Boutons d'action */}
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Annuler
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateComponentMutation.isPending}
                >
                  {updateComponentMutation.isPending ? "Mise à jour..." : "Mettre à jour"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}