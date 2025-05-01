import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  AlertCircle,
  CheckCircle,
  Clock,
  Search,
  Filter,
  ChevronDown,
  XCircle,
  Eye,
  Image,
  Info,
  Smartphone,
  Zap,
  CircleCheck,
  ClipboardCheck,
  Shield,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { apiRequest } from "@/lib/queryClient";

export default function TradeInValidationPanel() {
  const [selectedTradeIn, setSelectedTradeIn] = useState<any | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [validationMode, setValidationMode] = useState<"approve" | "reject" | null>(null);
  const [validationDialogOpen, setValidationDialogOpen] = useState(false);
  const [validationReason, setValidationReason] = useState("");
  const [valuation, setValuation] = useState<number | "">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const { toast } = useToast();
  
  const queryClient = useQueryClient();

  // Récupérer les trade-ins pour validation
  const { data: tradeIns, isLoading } = useQuery({
    queryKey: ["/api/admin/trade-ins/pending"],
    retry: false,
  });

  // Mutation pour valider un trade-in
  const validateMutation = useMutation({
    mutationFn: async (data: {
      tradeInId: number;
      status: "approved" | "rejected";
      validationNotes: string;
      evaluationValue?: number;
    }) => {
      const response = await apiRequest(
        "POST",
        `/api/admin/trade-ins/${data.tradeInId}/validate`,
        data
      );
      return response.json();
    },
    onSuccess: () => {
      setValidationDialogOpen(false);
      toast({
        title: "Trade-in validé",
        description:
          validationMode === "approve"
            ? "Le trade-in a été approuvé avec succès."
            : "Le trade-in a été rejeté avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/trade-ins/pending"] });
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Une erreur est survenue lors de la validation.",
        variant: "destructive",
      });
    },
  });

  // Filtrer les trade-ins
  const filteredTradeIns = tradeIns
    ? tradeIns.filter((tradeIn: any) => {
        const matchesQuery =
          searchQuery === "" ||
          tradeIn.deviceModel.toLowerCase().includes(searchQuery.toLowerCase()) ||
          tradeIn.deviceType.toLowerCase().includes(searchQuery.toLowerCase()) ||
          `${tradeIn.id}`.includes(searchQuery);

        const matchesStatus =
          filterStatus === "all" || tradeIn.status === filterStatus;

        return matchesQuery && matchesStatus;
      })
    : [];

  // Ouvrir la boîte de dialogue de détails
  const openDetailDialog = (tradeIn: any) => {
    setSelectedTradeIn(tradeIn);
    setDetailDialogOpen(true);
  };

  // Ouvrir la boîte de dialogue de validation
  const openValidationDialog = (
    mode: "approve" | "reject",
    tradeIn: any
  ) => {
    setValidationMode(mode);
    setSelectedTradeIn(tradeIn);
    setValidationReason("");
    setValuation(mode === "approve" ? 350 : "");
    setValidationDialogOpen(true);
  };

  // Soumettre la validation
  const submitValidation = () => {
    if (!selectedTradeIn || !validationMode) return;

    const data: any = {
      tradeInId: selectedTradeIn.id,
      status: validationMode,
      validationNotes: validationReason,
    };

    if (validationMode === "approve" && valuation !== "") {
      data.evaluationValue = Number(valuation);
    }

    validateMutation.mutate(data);
  };

  // Générer le formulaire de validation
  const renderValidationForm = () => {
    if (validationMode === "approve") {
      return (
        <div className="space-y-4">
          <div>
            <Label htmlFor="evaluation">Valeur estimée (€)</Label>
            <Input
              id="evaluation"
              type="number"
              value={valuation}
              onChange={(e) => setValuation(e.target.value ? Number(e.target.value) : "")}
              placeholder="Entrez la valeur estimée"
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="notes">Notes d'évaluation (optionnel)</Label>
            <Textarea
              id="notes"
              value={validationReason}
              onChange={(e) => setValidationReason(e.target.value)}
              placeholder="Ajoutez des commentaires sur l'évaluation..."
              className="mt-1"
              rows={4}
            />
          </div>
        </div>
      );
    } else {
      return (
        <div className="space-y-4">
          <div>
            <Label htmlFor="reason">Motif du rejet</Label>
            <Select
              onValueChange={setValidationReason}
              value={validationReason}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un motif" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="photos_insuffisantes">
                  Photos de qualité insuffisante
                </SelectItem>
                <SelectItem value="informations_incompletes">
                  Informations incomplètes
                </SelectItem>
                <SelectItem value="appareil_non_eligible">
                  Appareil non éligible
                </SelectItem>
                <SelectItem value="fraude_suspectee">
                  Fraude suspectée
                </SelectItem>
                <SelectItem value="autre">Autre raison</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {validationReason === "autre" && (
            <div>
              <Label htmlFor="custom_reason">Précisez le motif</Label>
              <Textarea
                id="custom_reason"
                placeholder="Détaillez le motif du rejet..."
                className="mt-1"
                rows={4}
                onChange={(e) => setValidationReason(e.target.value)}
              />
            </div>
          )}
        </div>
      );
    }
  };

  // Afficher l'état des critères d'une image
  const renderImageCriteria = (criteria: any) => {
    return (
      <div className="space-y-2 mt-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm">Résolution</span>
            <Badge
              variant={criteria.resolution?.valid ? "success" : "destructive"}
              className="ml-2"
            >
              {criteria.resolution?.valid ? "OK" : "Insuffisant"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Netteté</span>
            <Badge
              variant={criteria.sharpness?.valid ? "success" : "destructive"}
              className="ml-2"
            >
              {criteria.sharpness?.valid ? "OK" : "Insuffisant"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Luminosité</span>
            <Badge
              variant={criteria.brightness?.valid ? "success" : "destructive"}
              className="ml-2"
            >
              {criteria.brightness?.valid ? "OK" : "Insuffisant"}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Cadrage</span>
            <Badge
              variant={criteria.coverage?.valid ? "success" : "destructive"}
              className="ml-2"
            >
              {criteria.coverage?.valid ? "OK" : "Insuffisant"}
            </Badge>
          </div>
        </div>
      </div>
    );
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
      {/* En-tête */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div>
          <h3 className="text-lg font-medium">Validation des Trade-ins</h3>
          <p className="text-sm text-gray-500">
            Vérifiez et validez les demandes de reprise en attente
          </p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
            <Input
              type="search"
              placeholder="Rechercher par modèle, type..."
              className="pl-9 w-full md:w-64"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Select
            value={filterStatus}
            onValueChange={setFilterStatus}
          >
            <SelectTrigger className="w-[160px]">
              <Filter className="h-4 w-4 mr-2" />
              <span>Filtrer par</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="pending">En attente</SelectItem>
              <SelectItem value="approved">Approuvés</SelectItem>
              <SelectItem value="rejected">Rejetés</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Liste des trade-ins */}
      <Card>
        <CardHeader className="px-6 py-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Trade-ins à valider</CardTitle>
            <Badge variant="outline">
              {filteredTradeIns.length} demande{filteredTradeIns.length > 1 ? "s" : ""}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">ID</TableHead>
                <TableHead>Modèle</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Stockage</TableHead>
                <TableHead>État</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTradeIns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center">
                    Aucun trade-in à afficher.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTradeIns.map((tradeIn: any) => (
                  <TableRow key={tradeIn.id}>
                    <TableCell className="font-medium">#{tradeIn.id}</TableCell>
                    <TableCell>{tradeIn.deviceModel}</TableCell>
                    <TableCell>{tradeIn.deviceType}</TableCell>
                    <TableCell>{tradeIn.deviceStorage || "N/A"}</TableCell>
                    <TableCell>{tradeIn.deviceCondition}</TableCell>
                    <TableCell>
                      {format(new Date(tradeIn.createdAt), "d MMM yyyy", {
                        locale: fr,
                      })}
                    </TableCell>
                    <TableCell>
                      {tradeIn.status === "pending" ? (
                        <Badge variant="outline" className="flex items-center space-x-1">
                          <Clock className="h-3 w-3" />
                          <span>En attente</span>
                        </Badge>
                      ) : tradeIn.status === "approved" ? (
                        <Badge variant="success" className="flex items-center space-x-1">
                          <CheckCircle className="h-3 w-3" />
                          <span>Approuvé</span>
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="flex items-center space-x-1">
                          <XCircle className="h-3 w-3" />
                          <span>Rejeté</span>
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDetailDialog(tradeIn)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Voir
                        </Button>
                        {tradeIn.status === "pending" && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-green-500 hover:bg-green-50 text-green-600"
                              onClick={() => openValidationDialog("approve", tradeIn)}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Approuver
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-red-500 hover:bg-red-50 text-red-600"
                              onClick={() => openValidationDialog("reject", tradeIn)}
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              Rejeter
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Boîte de dialogue de détails */}
      {selectedTradeIn && (
        <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>Détails du Trade-In #{selectedTradeIn.id}</DialogTitle>
              <DialogDescription>
                {selectedTradeIn.deviceModel} - {selectedTradeIn.deviceType}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Informations générales */}
              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle className="text-base flex items-center">
                    <Info className="h-4 w-4 mr-2" />
                    Informations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm font-medium">Appareil</p>
                    <p className="text-sm text-gray-500">{selectedTradeIn.deviceModel}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Type</p>
                    <p className="text-sm text-gray-500">{selectedTradeIn.deviceType}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Stockage</p>
                    <p className="text-sm text-gray-500">{selectedTradeIn.deviceStorage || "Non spécifié"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">État déclaré</p>
                    <p className="text-sm text-gray-500">{selectedTradeIn.deviceCondition}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Numéro de série</p>
                    <p className="text-sm text-gray-500">
                      {selectedTradeIn.serialNumber || "Non spécifié"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Date de soumission</p>
                    <p className="text-sm text-gray-500">
                      {format(new Date(selectedTradeIn.createdAt), "d MMMM yyyy 'à' HH:mm", {
                        locale: fr,
                      })}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium">Statut</p>
                    {selectedTradeIn.status === "pending" ? (
                      <Badge variant="outline" className="mt-1 flex items-center gap-1 w-fit">
                        <Clock className="h-3 w-3" />
                        <span>En attente</span>
                      </Badge>
                    ) : selectedTradeIn.status === "approved" ? (
                      <Badge variant="success" className="mt-1 flex items-center gap-1 w-fit">
                        <CheckCircle className="h-3 w-3" />
                        <span>Approuvé</span>
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="mt-1 flex items-center gap-1 w-fit">
                        <XCircle className="h-3 w-3" />
                        <span>Rejeté</span>
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Photos et diagnostic */}
              <div className="md:col-span-2 space-y-6">
                <Tabs defaultValue="photos">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="photos">
                      <Image className="h-4 w-4 mr-2" />
                      Photos
                    </TabsTrigger>
                    <TabsTrigger value="diagnostics">
                      <Zap className="h-4 w-4 mr-2" />
                      Diagnostics
                    </TabsTrigger>
                  </TabsList>
                  
                  {/* Onglet Photos */}
                  <TabsContent value="photos" className="space-y-4 mt-6">
                    <div className="grid grid-cols-2 gap-4">
                      {selectedTradeIn.photos?.length > 0 ? (
                        selectedTradeIn.photos.map((photo: string, index: number) => (
                          <Card key={index}>
                            <CardHeader className="p-3">
                              <CardTitle className="text-sm">Photo {index + 1}</CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                              <img
                                src={photo}
                                alt={`Photo ${index + 1}`}
                                className="w-full h-48 object-cover"
                              />
                              {selectedTradeIn.photoAnalysis?.[index] && (
                                <div className="p-3">
                                  <p className="text-sm font-medium">Analyse qualité</p>
                                  {renderImageCriteria(selectedTradeIn.photoAnalysis[index])}
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        ))
                      ) : (
                        <div className="col-span-2 flex justify-center items-center h-48 bg-gray-50 rounded-md">
                          <p className="text-gray-500">Aucune photo disponible</p>
                        </div>
                      )}
                    </div>
                  </TabsContent>
                  
                  {/* Onglet Diagnostics */}
                  <TabsContent value="diagnostics" className="space-y-4 mt-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base flex items-center">
                          <Smartphone className="h-4 w-4 mr-2" />
                          Diagnostic de l'appareil
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {selectedTradeIn.diagnosticData ? (
                          <div className="space-y-4">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-medium">Score global</span>
                              <div className="flex items-center gap-2">
                                <span className="font-bold">
                                  {selectedTradeIn.diagnosticData.score}/100
                                </span>
                                <Badge variant={
                                  selectedTradeIn.diagnosticData.score > 80
                                    ? "success"
                                    : selectedTradeIn.diagnosticData.score > 50
                                    ? "default"
                                    : "destructive"
                                }>
                                  {selectedTradeIn.diagnosticData.score > 80
                                    ? "Excellent"
                                    : selectedTradeIn.diagnosticData.score > 50
                                    ? "Bon"
                                    : "Problématique"}
                                </Badge>
                              </div>
                            </div>
                            
                            <Separator />
                            
                            <div className="space-y-2">
                              <p className="text-sm font-medium">Résultats des tests</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {selectedTradeIn.diagnosticData.testResults.map((test: any, index: number) => (
                                  <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                    <span className="text-sm">{test.name}</span>
                                    <Badge variant={test.status === "success" ? "success" : test.status === "failure" ? "destructive" : "outline"}>
                                      {test.status === "success" ? "Réussi" : test.status === "failure" ? "Échec" : "En attente"}
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </div>
                            
                            {selectedTradeIn.diagnosticData.videoPath && (
                              <div className="mt-4">
                                <p className="text-sm font-medium mb-2">Vidéo de diagnostic</p>
                                <video 
                                  src={selectedTradeIn.diagnosticData.videoPath} 
                                  controls 
                                  className="w-full h-auto rounded"
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center h-48 bg-gray-50 rounded-md">
                            <AlertCircle className="h-8 w-8 text-gray-400 mb-2" />
                            <p className="text-gray-500">Aucun diagnostic disponible</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                    
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base flex items-center">
                          <ClipboardCheck className="h-4 w-4 mr-2" />
                          Caractéristiques vérifiées
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {selectedTradeIn.featureChecklist ? (
                          <div className="grid grid-cols-2 gap-4">
                            {Object.entries(selectedTradeIn.featureChecklist).map(([key, value]: [string, any]) => (
                              <div key={key} className="flex items-center gap-2">
                                <Switch checked={value} disabled />
                                <Label>{key.replace(/_/g, " ")}</Label>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-gray-500">Aucune caractéristique vérifiée</p>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </div>
            </div>

            <DialogFooter className="flex justify-between items-center">
              <div className="text-sm text-gray-500">
                {selectedTradeIn.status === "pending" ? (
                  <span className="flex items-center">
                    <Clock className="h-4 w-4 mr-1 text-yellow-500" />
                    En attente de validation
                  </span>
                ) : selectedTradeIn.evaluationValue ? (
                  <span className="font-medium">
                    Valeur estimée: {selectedTradeIn.evaluationValue} €
                  </span>
                ) : null}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setDetailDialogOpen(false)}
                >
                  Fermer
                </Button>
                {selectedTradeIn.status === "pending" && (
                  <>
                    <Button
                      variant="outline"
                      className="border-red-500 hover:bg-red-50 text-red-600"
                      onClick={() => {
                        setDetailDialogOpen(false);
                        openValidationDialog("reject", selectedTradeIn);
                      }}
                    >
                      <XCircle className="h-4 w-4 mr-1" />
                      Rejeter
                    </Button>
                    <Button
                      variant="outline"
                      className="border-green-500 hover:bg-green-50 text-green-600"
                      onClick={() => {
                        setDetailDialogOpen(false);
                        openValidationDialog("approve", selectedTradeIn);
                      }}
                    >
                      <CheckCircle className="h-4 w-4 mr-1" />
                      Approuver
                    </Button>
                  </>
                )}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Boîte de dialogue de validation */}
      {selectedTradeIn && (
        <Dialog open={validationDialogOpen} onOpenChange={setValidationDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {validationMode === "approve"
                  ? "Approuver le trade-in"
                  : "Rejeter le trade-in"}
              </DialogTitle>
              <DialogDescription>
                {selectedTradeIn.deviceModel} - #{selectedTradeIn.id}
              </DialogDescription>
            </DialogHeader>

            {renderValidationForm()}

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setValidationDialogOpen(false)}
              >
                Annuler
              </Button>
              <Button
                variant={validationMode === "approve" ? "default" : "destructive"}
                onClick={submitValidation}
                disabled={validationMode === "approve" && valuation === ""}
              >
                {validationMode === "approve" ? (
                  <>
                    <CheckCircle className="h-4 w-4 mr-1" />
                    Approuver
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 mr-1" />
                    Rejeter
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}