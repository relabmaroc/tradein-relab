import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Edit, Trash2, Settings, TrendingUp, TrendingDown } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

// Schema de validation pour les règles de configuration
const ruleFormSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  description: z.string().optional(),
  sellThroughRateMin: z.number().min(0, "Doit être >= 0").max(100, "Doit être <= 100"),
  sellThroughRateMax: z.number().min(0).max(100).optional().nullable(),
  daysInStockMin: z.number().min(0, "Doit être >= 0"),
  daysInStockMax: z.number().min(0).optional().nullable(),
  priceAdjustmentFactor: z.number().min(0.1, "Doit être >= 0.1").max(5, "Doit être <= 5"),
  priority: z.number().min(1, "Doit être >= 1").max(100, "Doit être <= 100").optional().nullable(),
  isActive: z.boolean().default(true)
});

type RuleFormData = z.infer<typeof ruleFormSchema>;

interface PriceConfigRule {
  id: number;
  name: string;
  description: string | null;
  sellThroughRateMin: number;
  sellThroughRateMax: number | null;
  daysInStockMin: number;
  daysInStockMax: number | null;
  priceAdjustmentFactor: number;
  priority: number | null;
  isActive: boolean | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export default function PriceConfigPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PriceConfigRule | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Récupérer toutes les règles
  const { data: rules = [], isLoading } = useQuery<PriceConfigRule[]>({
    queryKey: ["/api/price-config/rules"],
  });

  // Mutation pour créer/modifier une règle
  const createOrUpdateRuleMutation = useMutation({
    mutationFn: async (data: RuleFormData) => {
      const url = editingRule 
        ? `/api/price-config/rules/${editingRule.id}`
        : "/api/price-config/rules";
      const method = editingRule ? "PUT" : "POST";
      
      const res = await apiRequest(method, url, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/price-config/rules"] });
      setIsDialogOpen(false);
      setEditingRule(null);
      toast({
        title: "Succès",
        description: editingRule ? "Règle modifiée avec succès" : "Règle créée avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Une erreur est survenue",
        variant: "destructive",
      });
    },
  });

  // Mutation pour supprimer une règle
  const deleteRuleMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/price-config/rules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/price-config/rules"] });
      toast({
        title: "Succès",
        description: "Règle supprimée avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la suppression",
        variant: "destructive",
      });
    },
  });

  const form = useForm<RuleFormData>({
    resolver: zodResolver(ruleFormSchema),
    defaultValues: {
      name: "",
      description: "",
      sellThroughRateMin: 0,
      sellThroughRateMax: null,
      daysInStockMin: 0,
      daysInStockMax: null,
      priceAdjustmentFactor: 1.0,
      priority: 1,
      isActive: true,
    },
  });

  const onSubmit = (data: RuleFormData) => {
    createOrUpdateRuleMutation.mutate(data);
  };

  const handleEdit = (rule: PriceConfigRule) => {
    setEditingRule(rule);
    form.reset({
      name: rule.name,
      description: rule.description || "",
      sellThroughRateMin: rule.sellThroughRateMin,
      sellThroughRateMax: rule.sellThroughRateMax,
      daysInStockMin: rule.daysInStockMin,
      daysInStockMax: rule.daysInStockMax,
      priceAdjustmentFactor: rule.priceAdjustmentFactor,
      priority: rule.priority,
      isActive: rule.isActive ?? true,
    });
    setIsDialogOpen(true);
  };

  const handleAdd = () => {
    setEditingRule(null);
    form.reset({
      name: "",
      description: "",
      sellThroughRateMin: 0,
      sellThroughRateMax: null,
      daysInStockMin: 0,
      daysInStockMax: null,
      priceAdjustmentFactor: 1.0,
      priority: 1,
      isActive: true,
    });
    setIsDialogOpen(true);
  };

  const formatAdjustmentFactor = (factor: number) => {
    const percentage = ((factor - 1) * 100).toFixed(1);
    const isIncrease = factor > 1;
    const icon = isIncrease ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />;
    const sign = isIncrease ? "+" : "";
    return (
      <div className="flex items-center gap-1">
        {icon}
        <span className={isIncrease ? "text-green-600" : "text-red-600"}>
          {sign}{percentage}%
        </span>
      </div>
    );
  };

  const formatRateRange = (min: number, max: number | null) => {
    return max ? `${min}% - ${max}%` : `≥ ${min}%`;
  };

  const formatDaysRange = (min: number, max: number | null) => {
    return max ? `${min} - ${max} jours` : `≥ ${min} jours`;
  };

  return (
    <div className="container mx-auto py-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Configuration Dynamique des Prix</h1>
          <p className="text-muted-foreground">
            Gérer les règles automatiques d'ajustement des prix basées sur les métriques de marché
          </p>
        </div>
        <Button onClick={handleAdd} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Nouvelle Règle
        </Button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Règles Actives</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {rules.filter(rule => rule.isActive).length}
            </div>
            <p className="text-xs text-muted-foreground">
              sur {rules.length} règles totales
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ajustements Positifs</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {rules.filter(rule => rule.priceAdjustmentFactor > 1).length}
            </div>
            <p className="text-xs text-muted-foreground">
              augmentations de prix
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ajustements Négatifs</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {rules.filter(rule => rule.priceAdjustmentFactor < 1).length}
            </div>
            <p className="text-xs text-muted-foreground">
              réductions de prix
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Table des règles */}
      <Card>
        <CardHeader>
          <CardTitle>Règles de Configuration</CardTitle>
          <CardDescription>
            Les règles sont appliquées par ordre de priorité croissante
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Chargement...</div>
          ) : rules.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Aucune règle configurée</p>
              <Button onClick={handleAdd} className="mt-4">
                Créer la première règle
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Taux de Rotation</TableHead>
                  <TableHead>Jours en Stock</TableHead>
                  <TableHead>Ajustement</TableHead>
                  <TableHead>Priorité</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules
                  .sort((a, b) => (a.priority || 999) - (b.priority || 999))
                  .map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{rule.name}</div>
                          {rule.description && (
                            <div className="text-sm text-muted-foreground">
                              {rule.description}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {formatRateRange(rule.sellThroughRateMin, rule.sellThroughRateMax)}
                      </TableCell>
                      <TableCell>
                        {formatDaysRange(rule.daysInStockMin, rule.daysInStockMax)}
                      </TableCell>
                      <TableCell>
                        {formatAdjustmentFactor(rule.priceAdjustmentFactor)}
                      </TableCell>
                      <TableCell>{rule.priority || "N/A"}</TableCell>
                      <TableCell>
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          rule.isActive 
                            ? "bg-green-100 text-green-800" 
                            : "bg-gray-100 text-gray-800"
                        }`}>
                          {rule.isActive ? "Actif" : "Inactif"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(rule)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteRuleMutation.mutate(rule.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog pour créer/modifier une règle */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "Modifier la Règle" : "Nouvelle Règle"}
            </DialogTitle>
            <DialogDescription>
              Configurez les conditions et l'ajustement de prix pour cette règle
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom de la Règle</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex: Stock élevé + rotation faible" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="priority"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Priorité (1 = plus haute)</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          min="1" 
                          max="100"
                          value={field.value || ""} 
                          onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (optionnel)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Décrivez quand cette règle doit s'appliquer..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-4">
                <h4 className="font-medium">Conditions d'Application</h4>
                
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="sellThroughRateMin"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Taux de Rotation Min (%)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            min="0" 
                            max="100" 
                            step="0.1"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sellThroughRateMax"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Taux de Rotation Max (%) - Optionnel</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            min="0" 
                            max="100" 
                            step="0.1"
                            value={field.value || ""}
                            onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="daysInStockMin"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Jours en Stock Min</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            min="0"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="daysInStockMax"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Jours en Stock Max - Optionnel</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            min="0"
                            value={field.value || ""}
                            onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium">Ajustement de Prix</h4>
                
                <FormField
                  control={form.control}
                  name="priceAdjustmentFactor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Facteur d'Ajustement (1.0 = pas de changement, 0.9 = -10%, 1.1 = +10%)
                      </FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          min="0.1" 
                          max="5" 
                          step="0.01"
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                      <div className="text-sm text-muted-foreground">
                        Aperçu: {formatAdjustmentFactor(form.watch("priceAdjustmentFactor"))}
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Règle Active</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Cette règle sera appliquée aux nouvelles recommandations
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

              <div className="flex justify-end gap-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsDialogOpen(false)}
                >
                  Annuler
                </Button>
                <Button 
                  type="submit" 
                  disabled={createOrUpdateRuleMutation.isPending}
                >
                  {createOrUpdateRuleMutation.isPending 
                    ? "Enregistrement..." 
                    : (editingRule ? "Modifier" : "Créer")
                  }
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}