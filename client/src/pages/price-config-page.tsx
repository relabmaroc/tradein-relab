import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Save, Trash2, Edit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface PriceConfigRule {
  id: number;
  name: string;
  description: string;
  sellThroughRateMin: number;
  sellThroughRateMax: number | null;
  daysInStockMin: number;
  daysInStockMax: number | null;
  priceAdjustmentFactor: number;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NewRule {
  name: string;
  description: string;
  sellThroughRateMin: number;
  sellThroughRateMax: number | null;
  daysInStockMin: number;
  daysInStockMax: number | null;
  priceAdjustmentFactor: number;
  priority: number;
  isActive: boolean;
}

export default function PriceConfigPage() {
  const [rules, setRules] = useState<PriceConfigRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRule, setEditingRule] = useState<PriceConfigRule | null>(null);
  const { toast } = useToast();

  const [newRule, setNewRule] = useState<NewRule>({
    name: "",
    description: "",
    sellThroughRateMin: 0,
    sellThroughRateMax: null,
    daysInStockMin: 0,
    daysInStockMax: null,
    priceAdjustmentFactor: 1.0,
    priority: 0,
    isActive: true,
  });

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    try {
      setIsLoading(true);
      const response = await apiRequest("GET", "/api/price-config/rules");
      const data = await response.json();
      setRules(data);
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de charger les règles de configuration",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveRule = async () => {
    try {
      if (editingRule) {
        // Mise à jour
        const response = await apiRequest("PUT", `/api/price-config/rules/${editingRule.id}`, newRule);
        toast({
          title: "Succès",
          description: "Règle mise à jour avec succès",
        });
      } else {
        // Création
        const response = await apiRequest("POST", "/api/price-config/rules", newRule);
        toast({
          title: "Succès",
          description: "Nouvelle règle créée avec succès",
        });
      }
      
      await loadRules();
      setShowAddForm(false);
      setEditingRule(null);
      resetForm();
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder la règle",
        variant: "destructive",
      });
    }
  };

  const handleDeleteRule = async (id: number) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette règle ?")) return;

    try {
      await apiRequest("DELETE", `/api/price-config/rules/${id}`);
      toast({
        title: "Succès",
        description: "Règle supprimée avec succès",
      });
      await loadRules();
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer la règle",
        variant: "destructive",
      });
    }
  };

  const handleToggleActive = async (id: number, isActive: boolean) => {
    try {
      await apiRequest("PUT", `/api/price-config/rules/${id}`, { isActive });
      toast({
        title: "Succès",
        description: `Règle ${isActive ? 'activée' : 'désactivée'} avec succès`,
      });
      await loadRules();
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de modifier le statut de la règle",
        variant: "destructive",
      });
    }
  };

  const handleEditRule = (rule: PriceConfigRule) => {
    setEditingRule(rule);
    setNewRule({
      name: rule.name,
      description: rule.description,
      sellThroughRateMin: rule.sellThroughRateMin,
      sellThroughRateMax: rule.sellThroughRateMax,
      daysInStockMin: rule.daysInStockMin,
      daysInStockMax: rule.daysInStockMax,
      priceAdjustmentFactor: rule.priceAdjustmentFactor,
      priority: rule.priority,
      isActive: rule.isActive,
    });
    setShowAddForm(true);
  };

  const resetForm = () => {
    setNewRule({
      name: "",
      description: "",
      sellThroughRateMin: 0,
      sellThroughRateMax: null,
      daysInStockMin: 0,
      daysInStockMax: null,
      priceAdjustmentFactor: 1.0,
      priority: 0,
      isActive: true,
    });
  };

  const formatPriceAdjustment = (factor: number) => {
    const percentage = ((factor - 1) * 100).toFixed(1);
    return `${factor >= 1 ? '+' : ''}${percentage}%`;
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Configuration des Recommandations de Prix</h1>
          <p className="text-muted-foreground mt-2">
            Gérez les règles de calcul des recommandations basées sur le taux de rotation et l'âge du stock
          </p>
        </div>
        <Button onClick={() => setShowAddForm(true)} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Nouvelle Règle
        </Button>
      </div>

      {/* Formulaire d'ajout/modification */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>{editingRule ? 'Modifier la Règle' : 'Nouvelle Règle de Configuration'}</CardTitle>
            <CardDescription>
              Définissez les conditions et l'ajustement de prix correspondant
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Nom de la règle</Label>
                <Input
                  id="name"
                  value={newRule.name}
                  onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                  placeholder="Ex: Stock rapide - bonus"
                />
              </div>
              <div>
                <Label htmlFor="priority">Priorité</Label>
                <Input
                  id="priority"
                  type="number"
                  value={newRule.priority}
                  onChange={(e) => setNewRule({ ...newRule, priority: parseInt(e.target.value) || 0 })}
                  placeholder="0"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newRule.description}
                onChange={(e) => setNewRule({ ...newRule, description: e.target.value })}
                placeholder="Description de la règle..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Taux de rotation (sell_through_rate)</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.1"
                    value={newRule.sellThroughRateMin}
                    onChange={(e) => setNewRule({ ...newRule, sellThroughRateMin: parseFloat(e.target.value) || 0 })}
                    placeholder="Min"
                  />
                  <Input
                    type="number"
                    step="0.1"
                    value={newRule.sellThroughRateMax || ""}
                    onChange={(e) => setNewRule({ ...newRule, sellThroughRateMax: e.target.value ? parseFloat(e.target.value) : null })}
                    placeholder="Max (optionnel)"
                  />
                </div>
              </div>
              <div>
                <Label>Jours en stock (days_in_stock)</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={newRule.daysInStockMin}
                    onChange={(e) => setNewRule({ ...newRule, daysInStockMin: parseInt(e.target.value) || 0 })}
                    placeholder="Min"
                  />
                  <Input
                    type="number"
                    value={newRule.daysInStockMax || ""}
                    onChange={(e) => setNewRule({ ...newRule, daysInStockMax: e.target.value ? parseInt(e.target.value) : null })}
                    placeholder="Max (optionnel)"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="priceAdjustment">Facteur d'ajustement du prix</Label>
                <Input
                  id="priceAdjustment"
                  type="number"
                  step="0.01"
                  value={newRule.priceAdjustmentFactor}
                  onChange={(e) => setNewRule({ ...newRule, priceAdjustmentFactor: parseFloat(e.target.value) || 1.0 })}
                  placeholder="1.0"
                />
                <p className="text-sm text-muted-foreground mt-1">
                  Exemple: 1.1 = +10%, 0.9 = -10%
                  {newRule.priceAdjustmentFactor !== 1.0 && (
                    <span className="font-medium"> → {formatPriceAdjustment(newRule.priceAdjustmentFactor)}</span>
                  )}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={newRule.isActive}
                  onCheckedChange={(checked) => setNewRule({ ...newRule, isActive: checked })}
                />
                <Label htmlFor="isActive">Règle active</Label>
              </div>
            </div>

            <div className="flex gap-2">
              <Button onClick={handleSaveRule} className="flex items-center gap-2">
                <Save className="h-4 w-4" />
                {editingRule ? 'Mettre à jour' : 'Créer'}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowAddForm(false);
                  setEditingRule(null);
                  resetForm();
                }}
              >
                Annuler
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tableau des règles */}
      <Card>
        <CardHeader>
          <CardTitle>Règles de Configuration Actives</CardTitle>
          <CardDescription>
            Les règles sont appliquées selon leur priorité (ordre croissant)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nom</TableHead>
                <TableHead>Taux de rotation</TableHead>
                <TableHead>Jours en stock</TableHead>
                <TableHead>Ajustement prix</TableHead>
                <TableHead>Priorité</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rules.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Aucune règle configurée. Cliquez sur "Nouvelle Règle" pour commencer.
                  </TableCell>
                </TableRow>
              ) : (
                rules
                  .sort((a, b) => a.priority - b.priority)
                  .map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{rule.name}</div>
                          <div className="text-sm text-muted-foreground">{rule.description}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {rule.sellThroughRateMin}
                        {rule.sellThroughRateMax && ` - ${rule.sellThroughRateMax}`}
                      </TableCell>
                      <TableCell>
                        {rule.daysInStockMin}
                        {rule.daysInStockMax && ` - ${rule.daysInStockMax}`} jours
                      </TableCell>
                      <TableCell>
                        <Badge variant={rule.priceAdjustmentFactor >= 1 ? "default" : "destructive"}>
                          {formatPriceAdjustment(rule.priceAdjustmentFactor)}
                        </Badge>
                      </TableCell>
                      <TableCell>{rule.priority}</TableCell>
                      <TableCell>
                        <Switch
                          checked={rule.isActive}
                          onCheckedChange={(checked) => handleToggleActive(rule.id, checked)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditRule(rule)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteRule(rule.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Information sur l'application des règles */}
      <Card>
        <CardHeader>
          <CardTitle>Comment ça fonctionne ?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• Les règles sont appliquées aux données de marché uploadées pour générer des recommandations de prix</p>
          <p>• Le système compare le <strong>sell_through_rate</strong> et les <strong>days_in_stock</strong> de chaque appareil avec les conditions définies</p>
          <p>• Si plusieurs règles correspondent, celle avec la priorité la plus faible (numéro le plus petit) est appliquée</p>
          <p>• Le prix de rachat recommandé est calculé en appliquant le facteur d'ajustement au prix de base</p>
          <p>• Les utilisateurs peuvent ensuite approuver ou rejeter ces recommandations pour impacter les prix des modèles concernés</p>
        </CardContent>
      </Card>
    </div>
  );
}