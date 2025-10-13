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
  | "RECEIVED"
  | "DIAGNOSIS"
  | "NO_ISSUE_VERIFY"
  | "DATA_WIPE"
  | "CLEANING"
  | "PACKAGING"
  | "READY_FOR_SALE"
  | "NEEDS_REPAIR"
  | "INTERNAL_IN_PROGRESS"
  | "EXTERNAL_QUOTED"
  | "EXTERNAL_AWAIT_APPROVAL"
  | "EXTERNAL_IN_PROGRESS"
  | "QA_CHECK"
  | "CLOSED"
  | "CANCELLED";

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
  RECEIVED: "Reçu",
  DIAGNOSIS: "Diagnostic",
  NO_ISSUE_VERIFY: "Vérification OK",
  DATA_WIPE: "Effacement données",
  CLEANING: "Nettoyage",
  PACKAGING: "Emballage",
  READY_FOR_SALE: "Prêt à vendre",
  NEEDS_REPAIR: "Réparation nécessaire",
  INTERNAL_IN_PROGRESS: "Réparation interne",
  EXTERNAL_QUOTED: "Devis externe",
  EXTERNAL_AWAIT_APPROVAL: "Attente validation",
  EXTERNAL_IN_PROGRESS: "Réparation externe",
  QA_CHECK: "Contrôle qualité",
  CLOSED: "Terminé",
  CANCELLED: "Annulé"
};

const statusColors: Record<RepairStatus, string> = {
  RECEIVED: "bg-blue-500",
  DIAGNOSIS: "bg-purple-500",
  NO_ISSUE_VERIFY: "bg-green-400",
  DATA_WIPE: "bg-red-500",
  CLEANING: "bg-cyan-500",
  PACKAGING: "bg-indigo-400",
  READY_FOR_SALE: "bg-emerald-500",
  NEEDS_REPAIR: "bg-yellow-500",
  INTERNAL_IN_PROGRESS: "bg-green-600",
  EXTERNAL_QUOTED: "bg-indigo-500",
  EXTERNAL_AWAIT_APPROVAL: "bg-orange-500",
  EXTERNAL_IN_PROGRESS: "bg-violet-500",
  QA_CHECK: "bg-teal-500",
  CLOSED: "bg-gray-500",
  CANCELLED: "bg-gray-400"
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
      return apiRequest("POST", `/api/v1/repairs/${id}/transition`, { toStatus: status, message: notes });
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
      ["RECEIVED", "DIAGNOSIS", "NEEDS_REPAIR", "EXTERNAL_AWAIT_APPROVAL"].includes(r.currentStatus)
    ) || [],
    inProgress: repairs?.filter(r => 
      ["INTERNAL_IN_PROGRESS", "EXTERNAL_QUOTED", "EXTERNAL_IN_PROGRESS"].includes(r.currentStatus)
    ) || [],
    finishing: repairs?.filter(r => 
      ["QA_CHECK", "NO_ISSUE_VERIFY", "DATA_WIPE", "CLEANING", "PACKAGING", "READY_FOR_SALE"].includes(r.currentStatus)
    ) || [],
    completed: repairs?.filter(r => ["CLOSED", "CANCELLED"].includes(r.currentStatus)) || [],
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
    RECEIVED: ["DIAGNOSIS", "CANCELLED"],
    DIAGNOSIS: ["NO_ISSUE_VERIFY", "NEEDS_REPAIR", "CANCELLED"],
    NO_ISSUE_VERIFY: ["DATA_WIPE", "CANCELLED"],
    DATA_WIPE: ["CLEANING", "CANCELLED"],
    CLEANING: ["PACKAGING", "CANCELLED"],
    PACKAGING: ["READY_FOR_SALE", "CANCELLED"],
    READY_FOR_SALE: ["CLOSED"],
    NEEDS_REPAIR: ["INTERNAL_IN_PROGRESS", "EXTERNAL_QUOTED", "CANCELLED"],
    INTERNAL_IN_PROGRESS: ["QA_CHECK", "CANCELLED"],
    EXTERNAL_QUOTED: ["EXTERNAL_AWAIT_APPROVAL", "CANCELLED"],
    EXTERNAL_AWAIT_APPROVAL: ["EXTERNAL_IN_PROGRESS", "NEEDS_REPAIR", "CANCELLED"],
    EXTERNAL_IN_PROGRESS: ["QA_CHECK", "CANCELLED"],
    QA_CHECK: ["DATA_WIPE", "NEEDS_REPAIR", "CANCELLED"],
    CLOSED: [],
    CANCELLED: [],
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
