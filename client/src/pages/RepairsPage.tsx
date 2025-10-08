import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Package, Wrench, ExternalLink, ClipboardCheck, FileText, AlertCircle } from "lucide-react";
import { useState } from "react";

type RepairStatus = 
  | "NEEDS_REPAIR"
  | "RECEPTION"
  | "DIAGNOSTIC"
  | "AWAITING_DECISION"
  | "INTERNAL_REPAIR"
  | "AWAITING_PARTS"
  | "IN_REPAIR"
  | "EXTERNAL_QUOTE_REQUESTED"
  | "EXTERNAL_QUOTE_RECEIVED"
  | "EXTERNAL_REPAIR_IN_PROGRESS"
  | "EXTERNAL_REPAIR_COMPLETED"
  | "DATA_WIPE"
  | "CLEANING"
  | "QUALITY_CONTROL"
  | "COMPLETED";

type RepairOrder = {
  id: number;
  tradeInId: number;
  deviceModel: string | null;
  currentStatus: RepairStatus;
  repairType: "internal" | "external" | null;
  estimatedCost: number | null;
  actualCost: number | null;
  assignedTechnicianId: number | null;
  warehouseId: number | null;
  externalVendorId: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

const statusLabels: Record<RepairStatus, string> = {
  NEEDS_REPAIR: "Réparation nécessaire",
  RECEPTION: "Réception",
  DIAGNOSTIC: "Diagnostic",
  AWAITING_DECISION: "Décision en attente",
  INTERNAL_REPAIR: "Réparation interne",
  AWAITING_PARTS: "Attente pièces",
  IN_REPAIR: "En réparation",
  EXTERNAL_QUOTE_REQUESTED: "Devis externe demandé",
  EXTERNAL_QUOTE_RECEIVED: "Devis externe reçu",
  EXTERNAL_REPAIR_IN_PROGRESS: "Réparation externe en cours",
  EXTERNAL_REPAIR_COMPLETED: "Réparation externe terminée",
  DATA_WIPE: "Effacement données",
  CLEANING: "Nettoyage",
  QUALITY_CONTROL: "Contrôle qualité",
  COMPLETED: "Terminé"
};

const statusColors: Record<RepairStatus, string> = {
  NEEDS_REPAIR: "bg-yellow-500",
  RECEPTION: "bg-blue-500",
  DIAGNOSTIC: "bg-purple-500",
  AWAITING_DECISION: "bg-orange-500",
  INTERNAL_REPAIR: "bg-green-500",
  AWAITING_PARTS: "bg-amber-500",
  IN_REPAIR: "bg-green-600",
  EXTERNAL_QUOTE_REQUESTED: "bg-indigo-500",
  EXTERNAL_QUOTE_RECEIVED: "bg-indigo-600",
  EXTERNAL_REPAIR_IN_PROGRESS: "bg-violet-500",
  EXTERNAL_REPAIR_COMPLETED: "bg-violet-600",
  DATA_WIPE: "bg-red-500",
  CLEANING: "bg-cyan-500",
  QUALITY_CONTROL: "bg-teal-500",
  COMPLETED: "bg-gray-500"
};

export default function RepairsPage() {
  const { toast } = useToast();
  const [selectedRepair, setSelectedRepair] = useState<RepairOrder | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { data: repairs, isLoading, isError, error, refetch } = useQuery<RepairOrder[]>({
    queryKey: ["/api/v1/repairs"],
  });

  const transitionMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: number; status: RepairStatus; notes?: string }) => {
      return apiRequest("POST", `/api/v1/repairs/${id}/transition`, { newStatus: status, notes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/repairs"] });
      toast({ title: "Statut mis à jour avec succès" });
      setSelectedRepair(null);
      setIsDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ 
        title: "Erreur", 
        description: error.message, 
        variant: "destructive" 
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loader-repairs" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <AlertCircle className="h-12 w-12 text-destructive" />
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Erreur de chargement</h2>
          <p className="text-muted-foreground mb-4">{(error as Error).message}</p>
          <Button onClick={() => refetch()} data-testid="button-retry">
            Réessayer
          </Button>
        </div>
      </div>
    );
  }

  const groupedRepairs = {
    pending: repairs?.filter(r => 
      ["NEEDS_REPAIR", "RECEPTION", "DIAGNOSTIC", "AWAITING_DECISION"].includes(r.currentStatus)
    ) || [],
    inProgress: repairs?.filter(r => 
      ["INTERNAL_REPAIR", "AWAITING_PARTS", "IN_REPAIR", "EXTERNAL_QUOTE_REQUESTED", 
       "EXTERNAL_QUOTE_RECEIVED", "EXTERNAL_REPAIR_IN_PROGRESS"].includes(r.currentStatus)
    ) || [],
    finishing: repairs?.filter(r => 
      ["EXTERNAL_REPAIR_COMPLETED", "DATA_WIPE", "CLEANING", "QUALITY_CONTROL"].includes(r.currentStatus)
    ) || [],
    completed: repairs?.filter(r => r.currentStatus === "COMPLETED") || [],
  };

  return (
    <div className="container mx-auto py-8 px-4" data-testid="page-repairs">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Gestion des Réparations</h1>
        <p className="text-muted-foreground">Module de gestion des ordres de réparation interne et externe</p>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="pending" data-testid="tab-pending">
            En attente ({groupedRepairs.pending.length})
          </TabsTrigger>
          <TabsTrigger value="inProgress" data-testid="tab-in-progress">
            En cours ({groupedRepairs.inProgress.length})
          </TabsTrigger>
          <TabsTrigger value="finishing" data-testid="tab-finishing">
            Finition ({groupedRepairs.finishing.length})
          </TabsTrigger>
          <TabsTrigger value="completed" data-testid="tab-completed">
            Terminé ({groupedRepairs.completed.length})
          </TabsTrigger>
        </TabsList>

        {Object.entries(groupedRepairs).map(([key, items]) => (
          <TabsContent key={key} value={key} className="mt-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((repair) => (
                <Card key={repair.id} className="hover:shadow-lg transition-shadow" data-testid={`card-repair-${repair.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">#{repair.id}</CardTitle>
                        <CardDescription>{repair.deviceModel || "Modèle inconnu"}</CardDescription>
                      </div>
                      <Badge className={statusColors[repair.currentStatus]} data-testid={`badge-status-${repair.id}`}>
                        {statusLabels[repair.currentStatus]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 text-sm">
                      {repair.repairType && (
                        <div className="flex items-center gap-2">
                          {repair.repairType === "internal" ? (
                            <Wrench className="h-4 w-4 text-green-600" />
                          ) : (
                            <ExternalLink className="h-4 w-4 text-blue-600" />
                          )}
                          <span className="capitalize">{repair.repairType}</span>
                        </div>
                      )}
                      {repair.estimatedCost && (
                        <div className="flex items-center gap-2">
                          <Package className="h-4 w-4 text-gray-600" />
                          <span>Estimé: {repair.estimatedCost}€</span>
                        </div>
                      )}
                      {repair.actualCost && (
                        <div className="flex items-center gap-2">
                          <ClipboardCheck className="h-4 w-4 text-gray-600" />
                          <span>Réel: {repair.actualCost}€</span>
                        </div>
                      )}
                    </div>
                    <Dialog open={isDialogOpen && selectedRepair?.id === repair.id} onOpenChange={setIsDialogOpen}>
                      <DialogTrigger asChild>
                        <Button 
                          className="w-full mt-4" 
                          variant="outline"
                          onClick={() => {
                            setSelectedRepair(repair);
                            setIsDialogOpen(true);
                          }}
                          data-testid={`button-view-${repair.id}`}
                        >
                          <FileText className="h-4 w-4 mr-2" />
                          Voir détails
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>Ordre de réparation #{repair.id}</DialogTitle>
                          <DialogDescription>{repair.deviceModel}</DialogDescription>
                        </DialogHeader>
                        {selectedRepair && <RepairDetailDialog repair={selectedRepair} onTransition={transitionMutation.mutate} />}
                      </DialogContent>
                    </Dialog>
                  </CardContent>
                </Card>
              ))}
            </div>
            {items.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Aucune réparation dans cette catégorie</p>
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function RepairDetailDialog({ 
  repair, 
  onTransition 
}: { 
  repair: RepairOrder; 
  onTransition: (data: { id: number; status: RepairStatus; notes?: string }) => void;
}) {
  const availableTransitions: Partial<Record<RepairStatus, RepairStatus[]>> = {
    NEEDS_REPAIR: ["RECEPTION"],
    RECEPTION: ["DIAGNOSTIC"],
    DIAGNOSTIC: ["AWAITING_DECISION"],
    AWAITING_DECISION: ["INTERNAL_REPAIR", "EXTERNAL_QUOTE_REQUESTED"],
    INTERNAL_REPAIR: ["AWAITING_PARTS", "IN_REPAIR"],
    AWAITING_PARTS: ["IN_REPAIR"],
    IN_REPAIR: ["DATA_WIPE"],
    EXTERNAL_QUOTE_REQUESTED: ["EXTERNAL_QUOTE_RECEIVED"],
    EXTERNAL_QUOTE_RECEIVED: ["EXTERNAL_REPAIR_IN_PROGRESS"],
    EXTERNAL_REPAIR_IN_PROGRESS: ["EXTERNAL_REPAIR_COMPLETED"],
    EXTERNAL_REPAIR_COMPLETED: ["DATA_WIPE"],
    DATA_WIPE: ["CLEANING"],
    CLEANING: ["QUALITY_CONTROL"],
    QUALITY_CONTROL: ["COMPLETED"],
  };

  const nextStatuses = availableTransitions[repair.currentStatus] || [];
  const [selectedStatus, setSelectedStatus] = useState<RepairStatus>(nextStatuses[0] || repair.currentStatus);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Trade-In ID</p>
          <p className="text-lg">{repair.tradeInId}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Type de réparation</p>
          <p className="text-lg capitalize">{repair.repairType || "Non défini"}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Coût estimé</p>
          <p className="text-lg">{repair.estimatedCost ? `${repair.estimatedCost}€` : "N/A"}</p>
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Coût réel</p>
          <p className="text-lg">{repair.actualCost ? `${repair.actualCost}€` : "N/A"}</p>
        </div>
      </div>

      {repair.notes && (
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
          <p className="text-sm bg-muted p-3 rounded-md">{repair.notes}</p>
        </div>
      )}

      {nextStatuses.length > 0 && (
        <div className="border-t pt-4">
          <p className="text-sm font-medium mb-2">Changer le statut</p>
          <div className="flex gap-2">
            <Select value={selectedStatus} onValueChange={(value) => setSelectedStatus(value as RepairStatus)}>
              <SelectTrigger className="flex-1" data-testid="select-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {nextStatuses.map((status) => (
                  <SelectItem key={status} value={status} data-testid={`option-status-${status}`}>
                    {statusLabels[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button 
              onClick={() => onTransition({ id: repair.id, status: selectedStatus })}
              disabled={selectedStatus === repair.currentStatus}
              data-testid="button-transition"
            >
              Confirmer
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
