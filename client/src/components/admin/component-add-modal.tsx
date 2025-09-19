import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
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

// Schema de validation basé sur insertComponentInventorySchema
const componentFormSchema = z.object({
  componentType: z.string().min(1, "Le type de composant est requis"),
  componentName: z.string().min(1, "Le nom du composant est requis"),
  compatibleModels: z.array(z.string()).min(1, "Au moins un modèle compatible est requis"),
  category: z.enum(['repair', 'refurbishment', 'upgrade']).default('repair'),
  quantity: z.number().min(0, "La quantité doit être positive"),
  quantityAvailable: z.number().min(0, "La quantité disponible doit être positive"),
  unitCost: z.number().min(0, "Le coût unitaire doit être positif"),
  sellingPrice: z.number().min(0, "Le prix de vente doit être positif").optional().nullable(),
  supplier: z.string().optional().nullable(),
  supplierRef: z.string().optional().nullable(),
  minStock: z.number().min(0, "Le stock minimum doit être positif").default(5),
  maxStock: z.number().min(0, "Le stock maximum doit être positif").default(50),
  location: z.string().optional().nullable(),
  carbonFootprint: z.number().min(0, "L'empreinte carbone doit être positive").default(0),
  carbonFootprintUnit: z.enum(['kg_co2', 'g_co2']).default('kg_co2'),
  isRecycled: z.boolean().default(false),
  qualityGrade: z.enum(['A', 'B', 'C', 'D']).default('A'),
  warranty: z.number().min(0, "La garantie doit être positive").default(90),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  lastRestockDate: z.string().optional().nullable(),
});

type ComponentFormData = z.infer<typeof componentFormSchema>;

interface ComponentAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function ComponentAddModal({ isOpen, onClose, onSuccess }: ComponentAddModalProps) {
  const [newModel, setNewModel] = useState("");
  const { toast } = useToast();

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

  // Mutation pour créer un composant
  const createComponentMutation = useMutation({
    mutationFn: async (data: ComponentFormData) => {
      return await apiRequest('/api/admin/components', 'POST', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/components'] });
      toast({
        title: "Composant créé",
        description: "Le composant a été ajouté avec succès.",
      });
      onSuccess?.();
      onClose();
      form.reset();
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de créer le composant.",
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
    
    createComponentMutation.mutate(cleanedData);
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

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ajouter un nouveau composant</DialogTitle>
        </DialogHeader>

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
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                disabled={createComponentMutation.isPending}
              >
                {createComponentMutation.isPending ? "Création..." : "Créer le composant"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}