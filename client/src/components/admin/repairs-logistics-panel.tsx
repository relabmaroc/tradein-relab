import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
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
  Target
} from "lucide-react";

interface RepairItem {
  tradeInId: number;
  deviceType: string;
  deviceModel: string;
  status: string;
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
  logistics: {
    currentLocation: string;
    status: string;
    carrier?: string;
    trackingNumber?: string;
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

export default function RepairsLogisticsPanel() {
  const [selectedTab, setSelectedTab] = useState("active");
  const [selectedRepair, setSelectedRepair] = useState<RepairItem | null>(null);

  // Simuler des données de réparations avec suivi logistique
  const mockRepairs: RepairItem[] = [
    {
      tradeInId: 123,
      deviceType: "iPhone",
      deviceModel: "iPhone 13 Pro",
      status: "in_repair",
      diagnosisPhase: "warehouse",
      components: [
        {
          name: "Écran OLED",
          partType: "new",
          cost: 185,
          laborHours: 1.5,
          laborRate: 45,
          estimatedDays: 2,
          required: true
        },
        {
          name: "Batterie",
          partType: "new",
          cost: 55,
          laborHours: 0.8,
          laborRate: 45,
          estimatedDays: 1,
          required: true
        }
      ],
      logistics: {
        currentLocation: "Atelier réparation",
        status: "in_repair",
        carrier: "La Poste",
        trackingNumber: "LX123456789FR",
        lastUpdate: "2025-01-19T10:30:00Z",
        checkpoints: [
          { location: "Réception entrepôt", status: "received", timestamp: "2025-01-18T09:00:00Z" },
          { location: "Diagnostic complet", status: "diagnosed", timestamp: "2025-01-18T14:30:00Z" },
          { location: "Atelier réparation", status: "in_repair", timestamp: "2025-01-19T08:00:00Z" }
        ]
      },
      diagnosisReliability: {
        takeInDiagnosis: ["Écran fissuré", "Batterie faible"],
        warehouseDiagnosis: ["Écran fissuré", "Batterie défaillante", "Caméra arrière floue"],
        matchPercentage: 67
      }
    },
    {
      tradeInId: 124,
      deviceType: "Samsung",
      deviceModel: "Galaxy S22",
      status: "pending_parts",
      diagnosisPhase: "warehouse",
      components: [
        {
          name: "Écran Super AMOLED",
          partType: "used",
          cost: 120,
          laborHours: 2,
          laborRate: 45,
          estimatedDays: 5,
          required: true
        },
        {
          name: "Module caméra",
          partType: "new",
          cost: 95,
          laborHours: 1,
          laborRate: 45,
          estimatedDays: 3,
          required: false
        }
      ],
      logistics: {
        currentLocation: "En attente pièces",
        status: "waiting_parts",
        lastUpdate: "2025-01-19T11:15:00Z",
        checkpoints: [
          { location: "Réception entrepôt", status: "received", timestamp: "2025-01-17T14:00:00Z" },
          { location: "Diagnostic complet", status: "diagnosed", timestamp: "2025-01-18T09:30:00Z" },
          { location: "Commande pièces", status: "parts_ordered", timestamp: "2025-01-18T16:00:00Z" }
        ]
      },
      diagnosisReliability: {
        takeInDiagnosis: ["Écran rayé", "Performances lentes"],
        warehouseDiagnosis: ["Écran fissuré", "Module caméra défaillant"],
        matchPercentage: 25
      }
    }
  ];

  const { data: repairs = mockRepairs, isLoading } = useQuery<RepairItem[]>({
    queryKey: ['/api/admin/repairs-logistics'],
    staleTime: 5 * 60 * 1000,
  });

  // Calculer les KPIs
  const totalRepairs = repairs.length;
  const completedDiagnosis = repairs.filter(r => r.diagnosisPhase === 'completed').length;
  const averageReliability = repairs
    .filter(r => r.diagnosisReliability)
    .reduce((acc, r) => acc + (r.diagnosisReliability?.matchPercentage || 0), 0) / 
    repairs.filter(r => r.diagnosisReliability).length || 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'in_repair': return 'bg-blue-100 text-blue-800';
      case 'pending_parts': return 'bg-yellow-100 text-yellow-800';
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
    const totalCost = repair.components.reduce((acc, comp) => 
      acc + comp.cost + (comp.laborHours * comp.laborRate), 0
    );
    const maxDays = Math.max(...repair.components.map(c => c.estimatedDays));

    return (
      <Card className="mb-4">
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="text-lg">
                {repair.deviceType} {repair.deviceModel}
              </CardTitle>
              <p className="text-sm text-gray-500">Trade-in #{repair.tradeInId}</p>
            </div>
            <Badge className={getStatusColor(repair.status)}>
              {repair.status.replace('_', ' ')}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="components" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="components">Composants</TabsTrigger>
              <TabsTrigger value="logistics">Logistique</TabsTrigger>
              <TabsTrigger value="reliability">Fiabilité</TabsTrigger>
            </TabsList>
            
            <TabsContent value="components" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <Euro className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium">Coût total: {totalCost}€</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium">Délai: {maxDays} jours</span>
                </div>
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-purple-600" />
                  <span className="text-sm font-medium">{repair.components.length} composants</span>
                </div>
              </div>
              
              <div className="space-y-3">
                {repair.components.map((component, index) => (
                  <div key={index} className="border rounded-lg p-3 bg-gray-50">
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
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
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
                      <div>
                        <span className="text-gray-500">Délai:</span>
                        <span className="ml-1 font-medium">{component.estimatedDays}j</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
            
            <TabsContent value="logistics" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-blue-600" />
                    <span className="font-medium">Position actuelle</span>
                  </div>
                  <p className="text-sm text-gray-600">{repair.logistics.currentLocation}</p>
                </div>
                
                {repair.logistics.trackingNumber && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-green-600" />
                      <span className="font-medium">Suivi</span>
                    </div>
                    <p className="text-sm text-gray-600">
                      {repair.logistics.carrier} - {repair.logistics.trackingNumber}
                    </p>
                  </div>
                )}
              </div>
              
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Historique des étapes
                </h4>
                {repair.logistics.checkpoints.map((checkpoint, index) => (
                  <div key={index} className="flex items-center gap-3 p-2 bg-gray-50 rounded">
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
                          <li key={index} className="text-sm flex items-center gap-2">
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
                          <li key={index} className="text-sm flex items-center gap-2">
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
              {repairs.filter(r => r.status === 'in_repair').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filtres et liste des réparations */}
      <Card>
        <CardHeader>
          <CardTitle>Suivi logistique des réparations</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={selectedTab} onValueChange={setSelectedTab}>
            <TabsList>
              <TabsTrigger value="active">Actives</TabsTrigger>
              <TabsTrigger value="pending">En attente</TabsTrigger>
              <TabsTrigger value="completed">Terminées</TabsTrigger>
            </TabsList>
            
            <TabsContent value="active" className="space-y-4">
              {repairs
                .filter(r => r.status === 'in_repair')
                .map(repair => (
                  <RepairDetailCard key={repair.tradeInId} repair={repair} />
                ))}
            </TabsContent>
            
            <TabsContent value="pending" className="space-y-4">
              {repairs
                .filter(r => r.status === 'pending_parts' || r.status === 'waiting_parts')
                .map(repair => (
                  <RepairDetailCard key={repair.tradeInId} repair={repair} />
                ))}
            </TabsContent>
            
            <TabsContent value="completed" className="space-y-4">
              {repairs
                .filter(r => r.status === 'completed')
                .map(repair => (
                  <RepairDetailCard key={repair.tradeInId} repair={repair} />
                ))}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}