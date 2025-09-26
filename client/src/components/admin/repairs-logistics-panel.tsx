import React, { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Wrench, 
  Package, 
  Clock, 
  Euro, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle,
  Calendar,
  MapPin,
  Truck,
  Target,
  Camera,
  RotateCcw,
  Upload,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  Search,
  Edit,
  Eye,
  X
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface RepairItem {
  tradeInId: number;
  deviceType: string;
  deviceModel: string;
  deviceStorage?: string;
  status: string;
  needsRepair: boolean;
  repairDetails?: string;
  repairCost?: number;
  evaluationValue?: number;
  createdAt: string;
  updatedAt: string;
  diagnosisPhase: 'takein' | 'warehouse' | 'completed';
  components: Array<{
    name: string;
    partType: 'new' | 'used';
    cost: number;
    laborHours: number;
    laborRate: number;
    estimatedDays: number;
    required: boolean;
  }>;
  // Legacy fields (still supported for backward compatibility)
  repairStatus?: 'pending' | 'in_progress' | 'waiting_parts' | 'completed';
  repairPhotos?: string[];
  warehouseDiagnosis?: string;
  // New orchestration fields
  businessFlow?: 'internal' | 'external';
  businessStep?: string;
  businessMeta?: any;
  repairActions?: Array<{
    action: string;
    timestamp: string;
    operator: string;
    result: string;
  }>;
  partsAvailability?: Array<{
    componentName: string;
    available: boolean;
    eta?: string;
    supplier?: string;
    cost?: number;
  }>;
  cannibalizationOptions?: Array<{
    deviceModel: string;
    componentName: string;
    condition: string;
    cost: number;
    availability: string;
  }>;
  logistics?: {
    currentLocation: string;
    status: string;
    lastUpdate: string;
    checkpoints: Array<{
      location: string;
      status: string;
      timestamp: string;
    }>;
  };
  diagnosisReliability?: {
    takeInDiagnosis: string[];
    warehouseDiagnosis: string[];
    matchPercentage: number;
  };
}

// Helper pour générer des clés de ligne robustes
const getRowKey = (item: any, index: number): string => {
  const id = item?.tradeInId ?? item?.trade_in_id ?? item?.serial ?? item?.id;
  return id !== undefined && id !== null ? `repair-row-${id}` : `repair-row-idx-${index}`;
};

// Helper pour mapper businessStep vers un status d'affichage lisible
const getDisplayStatus = (repair: RepairItem): string => {
  // Prioritize orchestration fields over legacy fields
  if (repair.businessStep) {
    const step = repair.businessStep;
    if (step === 'pending') return 'En attente';
    if (step.includes('check_parts')) return 'Vérification pièces';
    if (step.includes('awaiting_validation')) return 'En attente validation';
    if (step.includes('purchase_order')) return 'Commande en cours';
    if (step.includes('awaiting_delivery')) return 'En attente livraison';
    if (step.includes('repair_in_progress')) return 'En réparation';
    if (step.includes('deposited_at_provider')) return 'Chez réparateur';
    if (step.includes('payment_in_progress')) return 'Paiement en cours';
    if (step.includes('packaging')) return 'Emballage';
    if (step.includes('available')) return 'Disponible';
    if (step.includes('logistics')) return 'Logistique';
    if (step.includes('received_qc')) return 'Contrôle qualité';
    return step.replace('internal.', '').replace('external.', '').replace('_', ' ');
  }
  
  // Fallback to legacy repairStatus
  if (repair.repairStatus) {
    switch (repair.repairStatus) {
      case 'pending': return 'En attente';
      case 'in_progress': return 'En réparation';
      case 'waiting_parts': return 'En attente pièces';
      case 'completed': return 'Terminé';
      default: return repair.repairStatus.replace('_', ' ');
    }
  }
  
  return 'Non défini';
};

// Helper pour obtenir la couleur du badge basée sur le statut d'orchestration
const getOrchestrationStatusColor = (repair: RepairItem): string => {
  const step = repair.businessStep || repair.repairStatus || 'pending';
  
  if (step === 'pending' || step.includes('awaiting')) return 'bg-yellow-100 text-yellow-800';
  if (step.includes('check_parts') || step.includes('validation')) return 'bg-blue-100 text-blue-800';
  if (step.includes('in_progress') || step.includes('repair') || step.includes('deposited')) return 'bg-orange-100 text-orange-800';
  if (step.includes('available') || step === 'completed') return 'bg-green-100 text-green-800';
  if (step.includes('payment') || step.includes('logistics')) return 'bg-purple-100 text-purple-800';
  if (step.includes('packaging') || step.includes('qc')) return 'bg-indigo-100 text-indigo-800';
  
  return 'bg-gray-100 text-gray-800';
};

// Helper pour obtenir le workflow type (Internal/External)
const getWorkflowType = (repair: RepairItem): string => {
  return repair.businessFlow === 'external' ? 'Externe' : 'Interne';
};

export default function RepairsLogisticsPanel() {
  const [selectedTab, setSelectedTab] = useState("active");
  const [selectedRepair, setSelectedRepair] = useState<RepairItem | null>(null);
  const [editingRepair, setEditingRepair] = useState<number | null>(null);
  const [expandedRepairs, setExpandedRepairs] = useState<Set<number>>(new Set());
  
  // États pour le tableau Excel-style
  const [sortBy, setSortBy] = useState<string>('tradeInId');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDevice, setFilterDevice] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [priceFilter, setPriceFilter] = useState({ min: '', max: '' });
  const [editingStatus, setEditingStatus] = useState<number | null>(null);
  const [expandedDetailRows, setExpandedDetailRows] = useState<Set<number>>(new Set());
  
  const { toast } = useToast();

  // Récupérer les coûts de réparation
  const { data: repairCosts = [] } = useQuery({
    queryKey: ['/api/admin/pricing/repairs'],
    staleTime: 10 * 60 * 1000,
  });
  
  // Charger l'inventaire des composants pour obtenir les localisations
  const { data: componentInventory = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/components/inventory'],
    staleTime: 10 * 60 * 1000,
  });
  
  // Fonction pour obtenir la localisation d'un composant
  const getComponentLocation = (componentName: string) => {
    const inventoryItem = componentInventory.find((item: any) => 
      item.componentName === componentName || item.componentName.includes(componentName)
    );
    return inventoryItem?.location || 'Non localisé';
  };

  // Fonction pour analyser les détails de réparation et extraire les composants
  const parseRepairDetails = (repairDetails: string, deviceModel: string): RepairItem['components'] => {
    if (!repairDetails) return [];
    
    const components: RepairItem['components'] = [];
    const details = repairDetails.toLowerCase();
    
    // Rechercher les coûts pour ce modèle d'appareil
    const deviceRepairCosts = (repairCosts as any[]).find((cost: any) => 
      cost.model.toLowerCase().includes(deviceModel.toLowerCase().split(' ')[1]) || 
      deviceModel.toLowerCase().includes(cost.model.toLowerCase())
    );

    const repairMap = deviceRepairCosts?.repairs || {};
    
    // Mapper les termes trouvés aux composants avec leurs coûts
    const componentMappings = [
      { keywords: ['écran', 'screen', 'display'], name: 'Écran', key: 'ecran' },
      { keywords: ['batterie', 'battery'], name: 'Batterie', key: 'batterie' },
      { keywords: ['caméra', 'camera', 'appareil photo'], name: 'Caméra', key: 'camera' },
      { keywords: ['haut-parleur', 'speaker', 'son'], name: 'Haut-parleur', key: 'haut_parleur' },
      { keywords: ['micro'], name: 'Microphone', key: 'micro' },
      { keywords: ['connecteur', 'charge', 'charging'], name: 'Connecteur de charge', key: 'connecteur_de_charge' },
      { keywords: ['bouton', 'button'], name: 'Boutons physiques', key: 'boutons_physiques' },
      { keywords: ['wifi', 'bluetooth'], name: 'Connectivité', key: 'wifi' },
    ];

    componentMappings.forEach(mapping => {
      if (mapping.keywords.some(keyword => details.includes(keyword))) {
        const cost = repairMap[mapping.key] || repairMap[mapping.name] || 50; // Prix par défaut
        components.push({
          name: mapping.name,
          partType: 'new',
          cost: cost,
          laborHours: 1.5,
          laborRate: 45,
          estimatedDays: 2,
          required: true
        });
      }
    });

    return components;
  };

  // Récupérer les trade-ins qui nécessitent des réparations
  const { data: rawRepairs = [], isLoading } = useQuery<RepairItem[]>({
    queryKey: ['/api/admin/repairs/trade-ins'],
    staleTime: 2 * 60 * 1000,
  });

  // Enrichir les données de réparation avec les composants analysés
  const repairs = rawRepairs.map(repair => ({
    ...repair,
    components: (repair as any).repairComponents || parseRepairDetails(repair.repairDetails || '', repair.deviceModel),
    logistics: {
      currentLocation: "Atelier de réparation",
      status: repair.repairStatus || 'pending',
      lastUpdate: repair.updatedAt,
      checkpoints: [
        { location: "Réception", status: "received", timestamp: repair.createdAt },
        { location: "Diagnostic", status: "diagnosed", timestamp: repair.updatedAt },
        ...((repair.repairStatus || 'pending') === 'in_progress' ? [{ location: "En réparation", status: "in_repair", timestamp: new Date().toISOString() }] : [])
      ]
    }
  }));

  // Mutation pour orchestrer une transition
  const orchestrateTransitionMutation = useMutation({
    mutationFn: async ({ tradeInId, intent }: { tradeInId: number; intent: any }) => {
      const response = await fetch(`/api/repairs/${tradeInId}/transition`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(intent),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erreur lors de l\'orchestration');
      }
      
      return response.json();
    },
    onSuccess: (result: any) => {
      // Invalider les données pour recharger
      queryClient.invalidateQueries({ queryKey: ['/api/admin/repairs/trade-ins'] });
      
      // Invalider aussi les query state si elles existent
      const tradeInId = (result as any)?.patchPayload?.tradeInId;
      if (tradeInId) {
        queryClient.invalidateQueries({ queryKey: ['/api/repairs', tradeInId, 'state'] });
      }
      
      // Gérer les erreurs et requirements
      if (result.errors && result.errors.length > 0) {
        const errorMessages = result.errors.map((e: any) => `${e.message}${e.hint ? ` (${e.hint})` : ''}`);
        toast({
          title: "Action incomplète",
          description: errorMessages.join(', '),
          variant: "destructive",
        });
      } else {
        // Afficher le succès avec les détails de la décision
        const decision = result.decision || {};
        toast({
          title: "Action orchestrée",
          description: decision.explanation || "Transition effectuée avec succès",
        });
        
        // Si des requirements sont fournis, les afficher
        if (result.requirements && result.requirements.length > 0) {
          console.log('Requirements pour la prochaine étape:', result.requirements);
        }
      }
      
      setEditingRepair(null);
      setEditingStatus(null);
    },
    onError: (error) => {
      toast({
        title: "Erreur d'orchestration",
        description: (error as Error).message,
        variant: "destructive",
      });
    },
  });
  
  // Helper pour déclencher une orchestration
  const triggerOrchestration = (tradeInId: number, userInput: string, payload?: any) => {
    orchestrateTransitionMutation.mutate({
      tradeInId,
      intent: {
        userInput,
        payload
      }
    });
  };
  
  // Legacy updateRepairMutation supprimé - utilise maintenant orchestrateTransitionMutation
  
  // Fonction pour vérifier la disponibilité des pièces avec orchestration
  const checkPartsAvailability = async (tradeInId: number) => {
    const repair = repairs.find(r => r.tradeInId === tradeInId);
    if (!repair) return;
    
    const availability = [];
    const cannibalOptions = [];
    
    for (const component of repair.components) {
      // Vérifier dans l'inventaire
      const inventoryItem = componentInventory.find((item: any) => 
        item.componentName === component.name
      );
      
      const available = inventoryItem?.quantityAvailable || 0;
      availability.push({
        componentName: component.name,
        available,
        needed: 1,
        status: available >= 1 ? 'available' : 'insufficient'
      });
      
      // Si insuffisant, chercher possibilités de cannibalisation
      if (available < 1) {
        // Simuler la recherche d'appareils recyclables
        const recyclableDevices = repairs.filter(r => 
          r.tradeInId !== tradeInId && 
          (r.businessStep?.includes('available') || r.repairStatus === 'completed') &&
          r.components.some((c: any) => c.name === component.name)
        );
        
        if (recyclableDevices.length > 0) {
          cannibalOptions.push({
            componentName: component.name,
            sourceDevices: recyclableDevices.map(d => `${d.deviceType} ${d.deviceModel} #${d.tradeInId}`)
          });
        }
      }
    }
    
    // Utiliser l'orchestration pour vérifier la disponibilité des pièces ET mettre à jour les données
    triggerOrchestration(
      tradeInId,
      "Vérifier la disponibilité des pièces pour cette réparation", 
      {
        // Inclure les données calculées dans le payload pour qu'elles soient persistées
        partsAvailability: availability,
        cannibalizationOptions: cannibalOptions,
        businessMeta: {
          purchaseRequest: {
            componentName: availability.filter(a => a.status === 'insufficient').map(a => a.componentName).join(', '),
            quantity: availability.filter(a => a.status === 'insufficient').length,
            estimatedCost: availability.filter(a => a.status === 'insufficient').reduce((acc, part) => {
              const component = repair.components.find((c: any) => c.name === part.componentName);
              return acc + (component?.cost || 0);
            }, 0),
            supplier: "Fournisseur principal",
            urgency: "normal"
          }
        }
      }
    );
  };
  
  // Fonction pour basculer le type de prestataire avec orchestration
  const toggleProviderType = async (tradeInId: number) => {
    const repair = repairs.find(r => r.tradeInId === tradeInId);
    if (!repair) return;
    
    const currentProvider = (repair as any).repairProvider || 'internal';
    const newProvider = currentProvider === 'external' ? 'internal' : 'external';
    
    // Utiliser l'orchestration pour changer le type de prestataire
    triggerOrchestration(
      tradeInId,
      newProvider === 'external' 
        ? "Passer cette réparation en mode externe" 
        : "Rapatrier cette réparation en mode interne",
      {
        externalProviderName: newProvider === 'external' ? 'Prestataire A+' : undefined,
        repairCost: newProvider === 'external' ? (repair.repairCost || 150) : undefined
      }
    );
  };
  
  // Fonction pour obtenir les actions de réparation
  const getRepairActions = (tradeInId: number) => {
    const repair = repairs.find(r => r.tradeInId === tradeInId);
    const actions = (repair as any)?.repairActions || [];
    if (actions.length === 0) return 'Aucune action';
    
    const lastAction = actions[actions.length - 1];
    return `${lastAction.details} (${new Date(lastAction.timestamp).toLocaleTimeString('fr-FR')})`;
  };
  
  // Fonction pour basculer l'expansion d'une ligne
  const toggleRowExpansion = (tradeInId: number) => {
    const newExpanded = new Set(expandedDetailRows);
    if (expandedDetailRows.has(tradeInId)) {
      newExpanded.delete(tradeInId);
    } else {
      newExpanded.add(tradeInId);
    }
    setExpandedDetailRows(newExpanded);
  };
  
  // Fonction pour obtenir la localisation de l'appareil
  const getDeviceWarehouseLocation = (tradeInId: number) => {
    // Simuler une localisation basée sur l'ID
    const warehouses = ['Warehouse A', 'Warehouse B', 'Warehouse C', 'Zone de réception'];
    return warehouses[tradeInId % warehouses.length];
  };
  
  // Fonction pour calculer les besoins d'achats
  const getPurchaseNeeds = (tradeInId: number) => {
    const repair = repairs.find(r => r.tradeInId === tradeInId);
    const availability = (repair as any)?.partsAvailability || [];
    const needPurchase = availability.filter((p: any) => p.status === 'insufficient');
    
    if (needPurchase.length === 0) return 'Aucun achat nécessaire';
    
    const totalCost = needPurchase.reduce((acc: number, part: any) => {
      const component = repair?.components.find((c: any) => c.name === part.componentName);
      return acc + (component?.cost || 0);
    }, 0);
    
    return `${needPurchase.length} pièce(s) à acheter - ${totalCost}€`;
  };
  
  // Fonction pour obtenir la disponibilité des pièces
  const getPartAvailability = (componentName: string, tradeInId: number) => {
    const repair = repairs.find(r => r.tradeInId === tradeInId);
    const availability = (repair as any)?.partsAvailability || [];
    const partInfo = availability.find((p: any) => p.componentName === componentName);
    
    if (!partInfo) return null;
    
    if (partInfo.status === 'available') {
      return <Badge variant="outline" className="text-xs bg-green-100 text-green-700">Stock OK</Badge>;
    } else {
      const cannibalOptions = (repair as any)?.cannibalizationOptions || [];
      const cannibalInfo = cannibalOptions.find((c: any) => c.componentName === componentName);
      
      if (cannibalInfo && cannibalInfo.sourceDevices.length > 0) {
        return <Badge variant="outline" className="text-xs bg-yellow-100 text-yellow-700">Recyclage dispo</Badge>;
      } else {
        return <Badge variant="outline" className="text-xs bg-red-100 text-red-700">Manquant</Badge>;
      }
    }
  };

  // Calculer les KPIs
  const totalRepairs = repairs.length;
  const completedDiagnosis = repairs.filter(r => r.diagnosisPhase === 'completed').length;
  const averageReliability = repairs
    .filter(r => r.diagnosisReliability)
    .reduce((acc, r) => acc + (r.diagnosisReliability?.matchPercentage || 0), 0) / 
    repairs.filter(r => r.diagnosisReliability).length || 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_repair':
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'pending_parts':
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'waiting_parts': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getReliabilityColor = (percentage: number) => {
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const RepairDetailCard = ({ repair }: { repair: RepairItem }) => {
    const [editingComponent, setEditingComponent] = useState<number | null>(null);
    const [editedComponents, setEditedComponents] = useState(repair.components);
    
    const isExpanded = expandedRepairs.has(repair.tradeInId);
    const toggleExpanded = () => {
      const newExpanded = new Set(expandedRepairs);
      if (isExpanded) {
        newExpanded.delete(repair.tradeInId);
      } else {
        newExpanded.add(repair.tradeInId);
      }
      setExpandedRepairs(newExpanded);
    };
    
    const totalPartsCost = editedComponents.reduce((acc, comp) => acc + comp.cost, 0);
    const totalLaborCost = editedComponents.reduce((acc, comp) => acc + (comp.laborHours * comp.laborRate), 0);
    const totalCost = totalPartsCost + totalLaborCost;
    const totalLaborHours = editedComponents.reduce((acc, comp) => acc + comp.laborHours, 0);
    const maxDays = Math.max(...editedComponents.map(c => c.estimatedDays), 1);

    const handleUpdateRepair = (field: string, value: any) => {
      // Map legacy field updates to orchestration actions
      let action = '';
      let payload: any = {};
      
      switch (field) {
        case 'repairStatus':
          const statusMessages = {
            'pending': 'Remettre cette réparation en attente',
            'in_progress': 'Démarrer la réparation de cet appareil',
            'waiting_parts': 'Mettre cette réparation en attente de pièces',
            'completed': 'Marquer cette réparation comme terminée'
          };
          action = statusMessages[value as keyof typeof statusMessages] || 'Changer le statut de réparation';
          break;
        case 'repairDetails':
          action = 'Mettre à jour les notes de réparation';
          payload.notes = value;
          break;
        case 'components':
          action = 'Mettre à jour les composants de réparation';
          payload.repairComponents = value;
          break;
        default:
          action = `Mettre à jour ${field}`;
          payload[field] = value;
      }
      
      orchestrateTransitionMutation.mutate({
        tradeInId: repair.tradeInId,
        intent: { action, payload }
      });
    };

    const handleComponentUpdate = (index: number, field: string, value: any) => {
      const updated = [...editedComponents];
      updated[index] = { ...updated[index], [field]: value };
      setEditedComponents(updated);
    };

    const handleSaveComponent = (index: number) => {
      const component = editedComponents[index];
      
      // Calculer le coût total des composants
      const totalPartsCost = editedComponents.reduce((acc, comp) => acc + comp.cost, 0);
      const totalLaborCost = editedComponents.reduce((acc, comp) => acc + (comp.laborHours * comp.laborRate), 0);
      const totalCost = totalPartsCost + totalLaborCost;
      
      // Sauvegarder les composants et le coût total via orchestration
      orchestrateTransitionMutation.mutate({
        tradeInId: repair.tradeInId,
        intent: { 
          action: 'Mettre à jour les composants de réparation',
          payload: {
            repairComponents: editedComponents,
            repairCost: totalCost
          }
        }
      }, {
        onSuccess: () => {
          setEditingComponent(null);
          toast({
            title: "Composant sauvegardé",
            description: `${component.name} - Coût: ${component.cost}€, M.O.: ${(component.laborHours * component.laborRate).toFixed(0)}€, Total: ${totalCost.toFixed(0)}€`,
          });
          
          // Rafraîchir les données
          queryClient.invalidateQueries({ queryKey: ['/api/admin/repairs/trade-ins'] });
        },
        onError: (error) => {
          console.error('[RepairSave] Error saving component:', error);
          toast({
            title: "Erreur de sauvegarde",
            description: "Impossible de sauvegarder les modifications du composant",
            variant: "destructive",
          });
        }
      });
    };

    const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        // Simuler l'upload - dans un vrai système, il faudrait uploader vers un service
        toast({
          title: "Photo ajoutée",
          description: `Photo ${file.name} ajoutée à la réparation`,
        });
      }
    };

    const handleRedoDiagnostic = () => {
      toast({
        title: "Diagnostic relancé",
        description: "Un nouveau diagnostic va être effectué",
      });
      // Ici on pourrait lancer l'app de diagnostic
    };

    return (
      <Card className="mb-3 border-l-4 border-l-blue-500 shadow-lg">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-lg font-medium text-gray-900">
                {repair.deviceType} {repair.deviceModel}
              </CardTitle>
              <p className="text-sm text-gray-500">Trade-in #{repair.tradeInId}</p>
            </div>
            <Button 
              size="sm" 
              variant="outline" 
              onClick={() => setSelectedRepair(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex justify-end mb-4">
            {editingRepair === repair.tradeInId ? (
              <Button size="sm" onClick={() => setEditingRepair(null)}>
                <CheckCircle className="h-4 w-4 mr-2" />Sauvegarder
              </Button>
            ) : (
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => setEditingRepair(repair.tradeInId)}
              >
                Modifier
              </Button>
            )}
          </div>
          <Tabs defaultValue="details" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="details">Détails</TabsTrigger>
              <TabsTrigger value="components">Composants</TabsTrigger>
              <TabsTrigger value="photos">Photos</TabsTrigger>
              <TabsTrigger value="actions">Actions</TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="space-y-4">
              {/* Résumé des coûts */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-gradient-to-r from-blue-50 to-green-50 rounded-lg border">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{totalPartsCost}€</div>
                  <div className="text-sm text-gray-600">Coût pièces</div>
                  <div className="text-xs text-blue-500 mt-1">📝 Modifiable</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{totalLaborCost}€</div>
                  <div className="text-sm text-gray-600">Main d'œuvre</div>
                  <div className="text-xs text-green-500 mt-1">⚙️ Calculé en temps réel</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">{totalLaborHours}h</div>
                  <div className="text-sm text-gray-600">Temps estimé</div>
                  <div className="text-xs text-purple-500 mt-1">⏰ Ajustable</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">{totalCost}€</div>
                  <div className="text-sm text-gray-600">Total</div>
                  <div className="text-xs text-orange-500 mt-1">💰 Auto-calculé</div>
                </div>
              </div>

              {/* Détails de chaque besoin identifié */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-medium">Besoins identifiés:</h4>
                  <div className="text-sm text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                    🔧 Cliquez sur "Modifier" pour éditer les coûts et délais
                  </div>
                </div>
                {editedComponents.length > 0 ? (
                  editedComponents.map((component, index) => (
                    <div key={`component-${repair.tradeInId}-${index}`} className="border rounded-lg p-4 bg-white">
                      <div className="flex justify-between items-start mb-3">
                        <h5 className="font-medium text-lg">Besoin: {component.name}</h5>
                        <div className="flex gap-2">
                          <Badge variant={component.partType === 'new' ? 'default' : 'secondary'}>
                            {component.partType === 'new' ? 'Pièce neuve' : 'Pièce d\'occasion'}
                          </Badge>
                          {editingComponent === index ? (
                            <Button 
                              size="sm" 
                              onClick={() => handleSaveComponent(index)}
                              disabled={orchestrateTransitionMutation.isPending}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Sauvegarder
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => setEditingComponent(index)}
                            >
                              Modifier
                            </Button>
                          )}
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <Label className="text-gray-500 text-sm flex items-center gap-1">
                            Coût pièce (€)
                            {editingComponent !== index && <span className="text-blue-500">✏️</span>}
                          </Label>
                          {editingComponent === index ? (
                            <Input
                              type="number"
                              value={component.cost}
                              onChange={(e) => handleComponentUpdate(index, 'cost', Number(e.target.value))}
                              className="mt-1 border-blue-300 focus:border-blue-500"
                              placeholder="Prix de la pièce"
                            />
                          ) : (
                            <div className="font-medium text-lg cursor-pointer hover:text-blue-600 transition-colors">{component.cost}€</div>
                          )}
                        </div>
                        
                        <div>
                          <Label className="text-gray-500 text-sm flex items-center gap-1">
                            Taux horaire (€/h)
                            {editingComponent !== index && <span className="text-green-500">✏️</span>}
                          </Label>
                          {editingComponent === index ? (
                            <Input
                              type="number"
                              value={component.laborRate}
                              onChange={(e) => handleComponentUpdate(index, 'laborRate', Number(e.target.value))}
                              className="mt-1 border-green-300 focus:border-green-500"
                              placeholder="€ par heure"
                            />
                          ) : (
                            <div className="font-medium text-lg cursor-pointer hover:text-green-600 transition-colors">{component.laborRate}€/h</div>
                          )}
                        </div>
                        
                        <div>
                          <Label className="text-gray-500 text-sm flex items-center gap-1">
                            Temps (heures)
                            {editingComponent !== index && <span className="text-purple-500">✏️</span>}
                          </Label>
                          {editingComponent === index ? (
                            <Input
                              type="number"
                              step="0.5"
                              value={component.laborHours}
                              onChange={(e) => handleComponentUpdate(index, 'laborHours', Number(e.target.value))}
                              className="mt-1 border-purple-300 focus:border-purple-500"
                              placeholder="Heures nécessaires"
                            />
                          ) : (
                            <div className="font-medium text-lg cursor-pointer hover:text-purple-600 transition-colors">{component.laborHours}h</div>
                          )}
                        </div>
                        
                      </div>
                      
                      {editingComponent === index && (
                        <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg border border-green-200">
                          <div className="flex items-center justify-between">
                            <div className="text-sm font-medium text-gray-700">
                              💡 Calcul en temps réel:
                            </div>
                            <div className="text-sm font-bold text-green-700">
                              Coût M.O.: {(component.laborHours * component.laborRate).toFixed(0)}€ 
                              | Total: {(component.cost + (component.laborHours * component.laborRate)).toFixed(0)}€
                            </div>
                          </div>
                          <div className="text-xs text-gray-600 mt-1">
                            ⚡ Les totaux se mettent à jour automatiquement pendant que vous modifiez
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center p-4 text-gray-500">
                    <AlertTriangle className="h-8 w-8 mx-auto mb-2" />
                    <p>Analyse des besoins en cours...</p>
                  </div>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="components" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <Euro className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium">Coût total: {totalCost}€</span>
                </div>
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-purple-600" />
                  <span className="text-sm font-medium">{repair.components.length} composants</span>
                </div>
              </div>
              
              <div className="space-y-3">
                {editedComponents.map((component, index) => (
                  <div key={`tab-component-${repair.tradeInId}-${index}`} className="border rounded-lg p-3 bg-gray-50">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium">{component.name}</h4>
                      <div className="flex gap-2">
                        <Badge variant={component.partType === 'new' ? 'default' : 'secondary'}>
                          {component.partType === 'new' ? 'Neuf' : 'Occasion'}
                        </Badge>
                        {component.required && (
                          <Badge variant="destructive" className="text-xs">Obligatoire</Badge>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                      <div>
                        <span className="text-gray-500">Pièce:</span>
                        <span className="ml-1 font-medium">{component.cost}€</span>
                      </div>
                      <div>
                        <span className="text-gray-500">M.O.:</span>
                        <span className="ml-1 font-medium">
                          {(component.laborHours * component.laborRate).toFixed(0)}€
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500">Temps:</span>
                        <span className="ml-1 font-medium">{component.laborHours}h</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="photos" className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <Camera className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium mb-2">Ajouter des photos</h3>
                <p className="text-gray-500 mb-4">Photos de l'état du device et des réparations</p>
                <div className="flex gap-2 justify-center">
                  <Button onClick={() => document.getElementById(`photo-upload-${repair.tradeInId}`)?.click()}>
                    <Upload className="h-4 w-4 mr-2" />
                    Choisir une photo
                  </Button>
                  <input
                    id={`photo-upload-${repair.tradeInId}`}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </div>
              </div>
              
              {/* Affichage des photos existantes */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {repair.repairPhotos?.map((photo, index) => (
                  <div key={`photo-${repair.tradeInId}-${index}`} className="border rounded-lg overflow-hidden">
                    <img src={photo} alt={`Réparation ${index + 1}`} className="w-full h-32 object-cover" />
                  </div>
                )) || (
                  <div className="col-span-full text-center text-gray-500">
                    Aucune photo ajoutée
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="actions" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <RotateCcw className="h-4 w-4" />
                      Refaire un diagnostic
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600 mb-4">
                      Lancer une nouvelle évaluation avec l'application de diagnostic
                    </p>
                    <Button onClick={handleRedoDiagnostic} className="w-full">
                      Lancer le diagnostic
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      Mettre à jour le statut
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div>
                        <Label>Statut de réparation</Label>
                        <select 
                          className="w-full p-2 border rounded"
                          value={repair.repairStatus || 'pending'}
                          onChange={(e) => handleUpdateRepair('repairStatus', e.target.value)}
                        >
                          <option value="pending">En attente</option>
                          <option value="in_progress">En cours</option>
                          <option value="waiting_parts">Attente pièces</option>
                          <option value="completed">Terminé</option>
                        </select>
                      </div>
                      
                      {editingRepair === repair.tradeInId && (
                        <div>
                          <Label>Notes de réparation</Label>
                          <Textarea
                            placeholder="Ajouter des notes sur la réparation..."
                            defaultValue={repair.repairDetails}
                            onBlur={(e) => handleUpdateRepair('repairDetails', e.target.value)}
                          />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
            
            <TabsContent value="logistics" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">Position actuelle</span>
                  </div>
                  <p className="text-sm text-gray-600">{repair.logistics?.currentLocation}</p>
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-green-600" />
                    <span className="font-medium">Statut</span>
                  </div>
                  <p className="text-sm text-gray-600">
                    {repair.logistics?.status || 'En cours'}
                  </p>
                </div>
              </div>
              
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Historique des étapes
                </h4>
                {repair.logistics?.checkpoints.map((checkpoint: any, index: number) => (
                  <div key={`checkpoint-${repair.tradeInId}-${index}`} className="flex items-center gap-3 p-2 bg-gray-50 rounded">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <div className="flex-1">
                      <span className="font-medium">{checkpoint.location}</span>
                      <p className="text-xs text-gray-500">
                        {new Date(checkpoint.timestamp).toLocaleString('fr-FR')}
                      </p>
                    </div>
                    <Badge variant="outline">{checkpoint.status}</Badge>
                  </div>
                ))}
              </div>
            </TabsContent>
            
            <TabsContent value="reliability" className="space-y-4">
              {repair.diagnosisReliability ? (
                <>
                  <div className="text-center mb-4">
                    <div className={`text-3xl font-bold ${getReliabilityColor(repair.diagnosisReliability.matchPercentage)}`}>
                      {repair.diagnosisReliability.matchPercentage}%
                    </div>
                    <p className="text-sm text-gray-500">Fiabilité du diagnostic</p>
                  </div>
                  
                  <Progress 
                    value={repair.diagnosisReliability.matchPercentage} 
                    className="w-full mb-4"
                  />
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium mb-2">Diagnostic reprise</h4>
                      <ul className="space-y-1">
                        {repair.diagnosisReliability.takeInDiagnosis.map((item, index) => (
                          <li key={`take-in-${repair.tradeInId}-${index}`} className="text-sm flex items-center gap-2">
                            <div className="w-2 h-2 bg-blue-500 rounded-full" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    
                    <div>
                      <h4 className="font-medium mb-2">Diagnostic entrepôt</h4>
                      <ul className="space-y-1">
                        {repair.diagnosisReliability.warehouseDiagnosis.map((item, index) => (
                          <li key={`warehouse-${repair.tradeInId}-${index}`} className="text-sm flex items-center gap-2">
                            <div className="w-2 h-2 bg-green-500 rounded-full" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center text-gray-500">
                  <AlertTriangle className="h-8 w-8 mx-auto mb-2" />
                  <p>Diagnostic en cours...</p>
                </div>
              )}
            </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
    );
  };

  // Fonctions de tri et filtrage
  const sortedAndFilteredRepairs = useMemo(() => {
    let filtered = repairs.filter(repair => {
      // Use orchestration fields for status filtering
      const currentStatus = repair.businessStep || repair.repairStatus || 'pending';
      const matchesStatus = filterStatus === 'all' || 
        currentStatus === filterStatus || 
        currentStatus.includes(filterStatus) ||
        getDisplayStatus(repair).toLowerCase().includes(filterStatus.toLowerCase());
      
      const matchesDevice = filterDevice === 'all' || repair.deviceType.toLowerCase() === filterDevice.toLowerCase();
      const matchesSearch = searchTerm === '' || 
        repair.deviceModel.toLowerCase().includes(searchTerm.toLowerCase()) ||
        repair.tradeInId.toString().includes(searchTerm) ||
        getDisplayStatus(repair).toLowerCase().includes(searchTerm.toLowerCase());
      const totalCost = repair.components.reduce((acc: number, comp: any) => acc + comp.cost + (comp.laborHours * comp.laborRate), 0);
      const matchesPrice = 
        (priceFilter.min === '' || totalCost >= parseFloat(priceFilter.min)) &&
        (priceFilter.max === '' || totalCost <= parseFloat(priceFilter.max));
      
      return matchesStatus && matchesDevice && matchesSearch && matchesPrice;
    });
    
    // Tri
    filtered.sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'tradeInId':
          aValue = a.tradeInId;
          bValue = b.tradeInId;
          break;
        case 'deviceModel':
          aValue = a.deviceModel;
          bValue = b.deviceModel;
          break;
        case 'cost':
          aValue = a.components.reduce((acc: number, comp: any) => acc + comp.cost + (comp.laborHours * comp.laborRate), 0);
          bValue = b.components.reduce((acc: number, comp: any) => acc + comp.cost + (comp.laborHours * comp.laborRate), 0);
          break;
        case 'createdAt':
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        case 'repairStatus':
        case 'businessStep':
          aValue = getDisplayStatus(a);
          bValue = getDisplayStatus(b);
          break;
        default:
          aValue = a.tradeInId;
          bValue = b.tradeInId;
      }
      
      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });
    
    return filtered;
  }, [repairs, sortBy, sortOrder, filterStatus, filterDevice, searchTerm, priceFilter]);
  
  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };
  
  const getSortIcon = (column: string) => {
    if (sortBy !== column) return <ArrowUpDown className="h-4 w-4" />;
    return sortOrder === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />;
  };
  
  const clearFilters = () => {
    setFilterStatus('all');
    setFilterDevice('all');
    setSearchTerm('');
    setPriceFilter({ min: '', max: '' });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse h-32 bg-gray-200 rounded-lg"></div>
        <div className="animate-pulse h-64 bg-gray-200 rounded-lg"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPIs Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium">Réparations actives</span>
            </div>
            <div className="text-2xl font-bold">{totalRepairs}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium">Diagnostics terminés</span>
            </div>
            <div className="text-2xl font-bold">{completedDiagnosis}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-purple-600" />
              <span className="text-sm font-medium">Fiabilité moyenne</span>
            </div>
            <div className={`text-2xl font-bold ${getReliabilityColor(averageReliability)}`}>
              {averageReliability.toFixed(0)}%
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-orange-600" />
              <span className="text-sm font-medium">En cours</span>
            </div>
            <div className="text-2xl font-bold">
              {repairs.filter(r => {
                const status = r.businessStep || r.repairStatus || 'pending';
                return status.includes('in_progress') || status.includes('repair') || status === 'in_progress';
              }).length || repairs.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tableau Excel-style des réparations */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Tableau de suivi des réparations</CardTitle>
            <div className="text-sm text-gray-500">
              {sortedAndFilteredRepairs.length} sur {repairs.length} réparations
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Filtres et recherche */}
          <div className="flex flex-wrap gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              <Input
                placeholder="Rechercher (ID, modèle...)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-48"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous statuts</SelectItem>
                  <SelectItem value="pending">En attente</SelectItem>
                  <SelectItem value="in_progress">En cours</SelectItem>
                  <SelectItem value="waiting_parts">Attente pièces</SelectItem>
                  <SelectItem value="completed">Terminé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-center gap-2">
              <Select value={filterDevice} onValueChange={setFilterDevice}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Device" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                  <SelectItem value="tablet">Tablet</SelectItem>
                  <SelectItem value="laptop">Laptop</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-center gap-2">
              <span className="text-sm">Prix:</span>
              <Input
                type="number"
                placeholder="Min"
                value={priceFilter.min}
                onChange={(e) => setPriceFilter(prev => ({ ...prev, min: e.target.value }))}
                className="w-20"
              />
              <span className="text-sm">-</span>
              <Input
                type="number"
                placeholder="Max"
                value={priceFilter.max}
                onChange={(e) => setPriceFilter(prev => ({ ...prev, max: e.target.value }))}
                className="w-20"
              />
              <span className="text-sm">€</span>
            </div>
            
            <Button variant="outline" onClick={clearFilters} size="sm">
              <X className="h-4 w-4 mr-1" />Effacer
            </Button>
          </div>
          
          {/* Tableau */}
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('tradeInId')}
                  >
                    <div className="flex items-center gap-2">
                      ID {getSortIcon('tradeInId')}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('deviceModel')}
                  >
                    <div className="flex items-center gap-2">
                      Device {getSortIcon('deviceModel')}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('repairStatus')}
                  >
                    <div className="flex items-center gap-2">
                      Statut {getSortIcon('repairStatus')}
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('cost')}
                  >
                    <div className="flex items-center gap-2">
                      Coût total {getSortIcon('cost')}
                    </div>
                  </TableHead>
                  <TableHead>Prestataire</TableHead>
                  <TableHead>Actions</TableHead>
                  <TableHead>Composants & Localisation</TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('createdAt')}
                  >
                    <div className="flex items-center gap-2">
                      Date {getSortIcon('createdAt')}
                    </div>
                  </TableHead>
                  <TableHead>Statut & Workflow</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedAndFilteredRepairs.map((repair, index) => {
                  const totalCost = repair.components.reduce((acc: number, comp: any) => acc + comp.cost + (comp.laborHours * comp.laborRate), 0);
                  const isExpanded = expandedDetailRows.has(repair.tradeInId || index);
                  
                  return (
                    <div key={getRowKey(repair, index)}>
                      <TableRow className="hover:bg-gray-50">
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleRowExpansion(repair.tradeInId || index)}
                              className="p-1 h-6 w-6"
                            >
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </Button>
                            #{repair.tradeInId || `IDX-${index}`}
                          </div>
                        </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{repair.deviceType} {repair.deviceModel}</div>
                          <div className="text-xs text-gray-500">{repair.deviceStorage}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <Badge 
                            className={`${
                              (repair as any).repairProvider === 'external' 
                                ? 'bg-orange-100 text-orange-800' 
                                : 'bg-green-100 text-green-800'
                            }`}
                          >
                            {(repair as any).repairProvider === 'external' ? 'Externe' : 'Interne'}
                          </Badge>
                          {(repair as any).externalProviderName && (
                            <div className="text-xs text-gray-500 mt-1">
                              {(repair as any).externalProviderName}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <div className="flex gap-2 mb-2">
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => {
                                // Vérifier disponibilité des pièces pour réparation interne
                                if ((repair as any).repairProvider !== 'external') {
                                  checkPartsAvailability(repair.tradeInId);
                                }
                              }}
                            >
                              {(repair as any).repairProvider === 'external' ? 'Envoyer' : 'Vérifier stock'}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost"
                              onClick={() => toggleProviderType(repair.tradeInId)}
                            >
                              {(repair as any).repairProvider === 'external' ? 'Passer interne' : 'Externaliser'}
                            </Button>
                          </div>
                          <div className="text-xs text-gray-500">
                            {getRepairActions(repair.tradeInId)}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-blue-600">
                        {totalCost.toFixed(0)}€
                      </TableCell>
                      <TableCell>
                        <div className="text-sm max-w-xs">
                          {repair.components.map((comp: any, idx: number) => (
                            <div key={`${getRowKey(repair, index)}-comp-${idx}`} className="mb-1 last:mb-0">
                              <div className="font-medium text-blue-600">{comp.name}</div>
                              <div className="text-xs text-gray-500 flex items-center gap-2">
                                <MapPin className="h-3 w-3" />
                                {getComponentLocation(comp.name)}
                                {comp.required && <Badge variant="outline" className="text-xs px-1 py-0">Requis</Badge>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {new Date(repair.createdAt).toLocaleDateString('fr-FR')}
                      </TableCell>
                      <TableCell>
                        {editingStatus === repair.tradeInId ? (
                          <div className="flex gap-2 items-center">
                            <Select
                              value={repair.repairStatus || 'pending'}
                              onValueChange={(value) => {
                                // Utiliser l'orchestration pour changer le statut
                                const statusMessages = {
                                  'pending': 'Remettre cette réparation en attente',
                                  'in_progress': 'Démarrer la réparation de cet appareil',
                                  'waiting_parts': 'Mettre cette réparation en attente de pièces',
                                  'completed': 'Marquer cette réparation comme terminée'
                                };
                                triggerOrchestration(
                                  repair.tradeInId,
                                  statusMessages[value as keyof typeof statusMessages] || 'Changer le statut de réparation'
                                );
                              }}
                            >
                              <SelectTrigger className="w-32">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">En attente</SelectItem>
                                <SelectItem value="in_progress">En cours</SelectItem>
                                <SelectItem value="waiting_parts">Attente pièces</SelectItem>
                                <SelectItem value="completed">Terminé</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button size="sm" variant="ghost" onClick={() => setEditingStatus(null)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div>
                            <div className="cursor-pointer" onClick={() => setEditingStatus(repair.tradeInId)}>
                              <Badge className={getOrchestrationStatusColor(repair)} >
                                {getDisplayStatus(repair)}
                              </Badge>
                              <div className="text-xs text-gray-400 mt-1">Cliquer pour modifier</div>
                            </div>
                            {/* Afficher informations d'orchestration */}
                            <div className="mt-2 space-y-1">
                              {repair.businessFlow && (
                                <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">
                                  {getWorkflowType(repair)}
                                </Badge>
                              )}
                              {repair.businessStep && (
                                <div className="text-xs text-gray-500">
                                  Étape: {repair.businessStep.replace('internal.', '').replace('external.', '').replace('_', ' ')}
                                </div>
                              )}
                              {repair.repairActions && repair.repairActions.length > 0 && (
                                <div className="text-xs text-gray-500">
                                  Dernière action: {repair.repairActions[repair.repairActions.length - 1]?.action || 'N/A'}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                    
                    {/* Ligne de détail expandable */}
                    {isExpanded && (
                      <TableRow>
                        <TableCell colSpan={9} className="bg-gray-50 p-6">
                          <div className="space-y-6">
                            {/* En-tête du détail */}
                            <div className="flex items-center justify-between border-b pb-4">
                              <h3 className="text-lg font-semibold text-gray-900">
                                Détail de la réparation #{repair.tradeInId}
                              </h3>
                              <div className="flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-gray-500" />
                                <span className="text-sm text-gray-600">
                                  Localisation: {getDeviceWarehouseLocation(repair.tradeInId)}
                                </span>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                              {/* Section Prestataire et Coûts */}
                              <div className="space-y-4">
                                <h4 className="font-medium text-gray-900 border-b pb-2">Prestataire et Coûts</h4>
                                <div className="space-y-3">
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Type de prestataire</label>
                                    <div className="flex items-center gap-2 mt-1">
                                      <Badge className={`${
                                        (repair as any).repairProvider === 'external' 
                                          ? 'bg-orange-100 text-orange-800' 
                                          : 'bg-green-100 text-green-800'
                                      }`}>
                                        {(repair as any).repairProvider === 'external' ? 'Externe' : 'Interne'}
                                      </Badge>
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => toggleProviderType(repair.tradeInId)}
                                      >
                                        Changer
                                      </Button>
                                    </div>
                                    {(repair as any).externalProviderName && (
                                      <div className="text-sm text-gray-600 mt-1">
                                        Prestataire: {(repair as any).externalProviderName}
                                      </div>
                                    )}
                                  </div>
                                  
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Coût total</label>
                                    <div className="text-2xl font-bold text-blue-600 mt-1">
                                      {totalCost.toFixed(0)}€
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      Pièces: {repair.components.reduce((acc: number, comp: any) => acc + comp.cost, 0)}€ | 
                                      Main d'œuvre: {repair.components.reduce((acc: number, comp: any) => acc + (comp.laborHours * comp.laborRate), 0)}€
                                    </div>
                                  </div>
                                  
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Besoins d'achats</label>
                                    <div className="text-sm text-gray-600 mt-1">
                                      {getPurchaseNeeds(repair.tradeInId)}
                                    </div>
                                  </div>
                                </div>
                              </div>
                              
                              {/* Section Pièces Requises */}
                              <div className="space-y-4">
                                <h4 className="font-medium text-gray-900 border-b pb-2">Pièces Requises</h4>
                                <div className="space-y-3">
                                  {repair.components.map((comp: any, idx: number) => (
                                    <div key={`detail-comp-${repair.tradeInId}-${idx}`} className="border rounded-lg p-3 bg-white">
                                      <div className="flex items-center justify-between mb-2">
                                        <span className="font-medium text-sm">{comp.name}</span>
                                        {getPartAvailability(comp.name, repair.tradeInId)}
                                      </div>
                                      <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                                        <div>Coût: {comp.cost}€</div>
                                        <div>Heures: {comp.laborHours}h</div>
                                        <div>Taux: {comp.laborRate}€/h</div>
                                        <div>Localisation: {getComponentLocation(comp.name)}</div>
                                      </div>
                                    </div>
                                  ))}
                                  
                                  {(repair as any).repairProvider !== 'external' && (
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      onClick={() => checkPartsAvailability(repair.tradeInId)}
                                      className="w-full"
                                    >
                                      <Package className="h-4 w-4 mr-2" />
                                      Vérifier disponibilité
                                    </Button>
                                  )}
                                </div>
                              </div>
                              
                              {/* Section Actions et Workflow */}
                              <div className="space-y-4">
                                <h4 className="font-medium text-gray-900 border-b pb-2">Actions et Workflow</h4>
                                <div className="space-y-3">
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Date de création</label>
                                    <div className="text-sm text-gray-600 mt-1">
                                      {new Date(repair.createdAt).toLocaleDateString('fr-FR', {
                                        day: '2-digit',
                                        month: '2-digit', 
                                        year: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })}
                                    </div>
                                  </div>
                                  
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Statut actuel</label>
                                    <div className="mt-1">
                                      <Badge className={getStatusColor(repair.repairStatus)}>
                                        {repair.repairStatus ? repair.repairStatus.replace('_', ' ') : 'Non défini'}
                                      </Badge>
                                    </div>
                                  </div>
                                  
                                  {/* Business Step et Flow */}
                                  {(repair as any).businessStep && (
                                    <div>
                                      <label className="text-sm font-medium text-gray-700">Orchestration</label>
                                      <div className="mt-1 space-y-2">
                                        <div className="flex items-center gap-2">
                                          <Badge variant="outline" className="bg-blue-50 text-blue-700">
                                            {(repair as any).businessFlow || 'internal'}
                                          </Badge>
                                          <span className="text-sm text-gray-600">→</span>
                                          <Badge variant="outline" className="bg-green-50 text-green-700">
                                            {(repair as any).businessStep}
                                          </Badge>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* Actions d'orchestration */}
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Actions d'orchestration</label>
                                    <div className="grid grid-cols-1 gap-2 mt-2">
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => triggerOrchestration(repair.tradeInId, "Créer une demande d'achat pour les pièces manquantes")}
                                        className="justify-start"
                                      >
                                        <Package className="h-4 w-4 mr-2" />
                                        Demande d'achat
                                      </Button>
                                      
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => triggerOrchestration(repair.tradeInId, "Planifier la livraison chez le prestataire externe", {
                                          businessMeta: {
                                            logistics: {
                                              destination: "Prestataire A+",
                                              estimatedDelivery: new Date(Date.now() + 3*24*60*60*1000).toISOString().split('T')[0],
                                              transportMethod: "express"
                                            }
                                          }
                                        })}
                                        className="justify-start"
                                      >
                                        <Truck className="h-4 w-4 mr-2" />
                                        Planifier livraison
                                      </Button>
                                      
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => triggerOrchestration(repair.tradeInId, "Effectuer un contrôle qualité de cette réparation", {
                                          businessMeta: {
                                            qcResult: {
                                              grade: "A",
                                              inspector: "QC Team",
                                              testResults: "Tous les tests passés",
                                              visualInspection: "Excellent état"
                                            }
                                          }
                                        })}
                                        className="justify-start"
                                      >
                                        <CheckCircle className="h-4 w-4 mr-2" />
                                        Contrôle qualité
                                      </Button>
                                      
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => triggerOrchestration(repair.tradeInId, "Emballer cet appareil réparé pour expédition", {
                                          businessMeta: {
                                            packagingInfo: {
                                              packageType: "eco-friendly",
                                              weight: 0.5,
                                              trackingNumber: `TRK${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
                                              carrier: "DHL Express"
                                            }
                                          }
                                        })}
                                        className="justify-start"
                                      >
                                        <Package className="h-4 w-4 mr-2" />
                                        Emballer
                                      </Button>
                                    </div>
                                  </div>
                                  
                                  <div>
                                    <label className="text-sm font-medium text-gray-700">Historique des actions</label>
                                    <div className="mt-2 max-h-32 overflow-y-auto space-y-2">
                                      {((repair as any).repairActions || []).map((action: any, idx: number) => (
                                        <div key={`action-${repair.tradeInId}-${idx}`} className="text-xs bg-white border rounded p-2">
                                          <div className="font-medium">{action.action}</div>
                                          <div className="text-gray-600">{action.details}</div>
                                          <div className="text-gray-500">
                                            {new Date(action.timestamp).toLocaleString('fr-FR')}
                                          </div>
                                        </div>
                                      ))}
                                      {((repair as any).repairActions || []).length === 0 && (
                                        <div className="text-xs text-gray-500">Aucune action enregistrée</div>
                                      )}
                                    </div>
                                  </div>
                                  
                                  {/* Possibilités de cannibalisation */}
                                  {((repair as any).cannibalizationOptions || []).length > 0 && (
                                    <div>
                                      <label className="text-sm font-medium text-gray-700">Options de recyclage</label>
                                      <div className="mt-2 space-y-1">
                                        {((repair as any).cannibalizationOptions || []).map((option: any, idx: number) => (
                                          <div key={`cannibal-${repair.tradeInId}-${idx}`} className="text-xs bg-yellow-50 border border-yellow-200 rounded p-2">
                                            <div className="font-medium text-yellow-800">{option.componentName}</div>
                                            <div className="text-yellow-700">
                                              Sources: {option.sourceDevices.join(', ')}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                    </div>
                  );
                })}
              </TableBody>
            </Table>
            
            {sortedAndFilteredRepairs.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <AlertTriangle className="h-8 w-8 mx-auto mb-2" />
                <p>Aucune réparation ne correspond aux filtres</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modal de détails si une réparation est sélectionnée */}
      {selectedRepair && (
        <RepairDetailCard repair={selectedRepair} />
      )}
    </div>
  );
}