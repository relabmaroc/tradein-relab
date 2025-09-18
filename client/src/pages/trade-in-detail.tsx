import { useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, 
  Calendar, 
  DollarSign, 
  FileText, 
  Smartphone, 
  User, 
  Package,
  MapPin,
  Download
} from "lucide-react";
import { TradeIn } from "@shared/schema";

export default function TradeInDetail() {
  const [, params] = useRoute("/trade-in/:id");
  const [, navigate] = useLocation();
  const tradeInId = params?.id ? parseInt(params.id) : null;

  const { data: tradeIn, isLoading, error } = useQuery<TradeIn>({
    queryKey: ['/api/trade-ins', tradeInId],
    enabled: !!tradeInId
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return "bg-green-100 text-green-800";
      case 'pending':
        return "bg-yellow-100 text-yellow-800";
      case 'pending_review':
        return "bg-amber-100 text-amber-800";
      case 'rejected':
        return "bg-red-100 text-red-800";
      case 'approved':
        return "bg-blue-100 text-blue-800";
      case 'contract_signed':
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return 'En attente';
      case 'pending_review':
        return 'Révision en cours';
      case 'approved':
        return 'Approuvé';
      case 'rejected':
        return 'Rejeté';
      case 'completed':
        return 'Terminé';
      case 'contract_signed':
        return 'Contrat signé';
      default:
        return status;
    }
  };

  const formatDate = (dateString: string | Date) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error || !tradeIn) {
    return (
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="text-center py-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Trade-in non trouvé</h2>
          <p className="text-gray-500 mb-4">
            Le trade-in demandé n'existe pas ou vous n'avez pas les permissions pour le voir.
          </p>
          <Button onClick={() => navigate('/trade-ins')} variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour à la liste
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6">
        <Button onClick={() => navigate('/trade-ins')} variant="outline" className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour à la liste
        </Button>
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Trade-in TI-{String(tradeIn.id).padStart(6, '0')}
            </h1>
            <p className="text-gray-500">{tradeIn.deviceModel}</p>
          </div>
          <Badge className={`${getStatusColor(tradeIn.status)} font-medium`} variant="outline">
            {getStatusText(tradeIn.status)}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Informations principales */}
        <div className="lg:col-span-2 space-y-6">
          {/* Informations de l'appareil */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Smartphone className="mr-2 h-5 w-5" />
                Informations de l'appareil
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Type d'appareil</label>
                  <p className="text-sm text-gray-900">{tradeIn.deviceType}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Modèle</label>
                  <p className="text-sm text-gray-900">{tradeIn.deviceModel}</p>
                </div>
                {tradeIn.deviceStorage && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Stockage</label>
                    <p className="text-sm text-gray-900">{tradeIn.deviceStorage}</p>
                  </div>
                )}
                {tradeIn.deviceCondition && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">État</label>
                    <p className="text-sm text-gray-900">{tradeIn.deviceCondition}</p>
                  </div>
                )}
              </div>
              
              {tradeIn.deviceDescription && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Description</label>
                  <p className="text-sm text-gray-900 mt-1">{tradeIn.deviceDescription}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Évaluation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <DollarSign className="mr-2 h-5 w-5" />
                Évaluation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Valeur d'évaluation</label>
                  <p className="text-lg font-semibold text-gray-900">
                    {tradeIn.evaluationValue ? `${tradeIn.evaluationValue.toFixed(2)} MAD` : 'En attente'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Date d'évaluation</label>
                  <p className="text-sm text-gray-900">
                    {tradeIn.updatedAt ? formatDate(tradeIn.updatedAt) : 'En attente'}
                  </p>
                </div>
              </div>
              
              {tradeIn.evaluationNotes && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Notes d'évaluation</label>
                  <p className="text-sm text-gray-900 mt-1">{tradeIn.evaluationNotes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Informations client */}
          {tradeIn.customerInfo && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <User className="mr-2 h-5 w-5" />
                  Informations client
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Prénom</label>
                    <p className="text-sm text-gray-900">{tradeIn.customerInfo.firstName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Nom</label>
                    <p className="text-sm text-gray-900">{tradeIn.customerInfo.lastName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Numéro d'identité</label>
                    <p className="text-sm text-gray-900">{tradeIn.customerInfo.idNumber}</p>
                  </div>
                </div>
                
                {tradeIn.customerInfo.address && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Adresse</label>
                    <div className="text-sm text-gray-900 mt-1">
                      <p>{tradeIn.customerInfo.address.line1}</p>
                      {tradeIn.customerInfo.address.line2 && <p>{tradeIn.customerInfo.address.line2}</p>}
                      <p>{tradeIn.customerInfo.address.postalCode} {tradeIn.customerInfo.address.city}</p>
                      <p>{tradeIn.customerInfo.address.country}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Statut et dates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Calendar className="mr-2 h-5 w-5" />
                Chronologie
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-500">Créé le</label>
                <p className="text-sm text-gray-900">{formatDate(tradeIn.createdAt)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500">Dernière mise à jour</label>
                <p className="text-sm text-gray-900">{formatDate(tradeIn.updatedAt)}</p>
              </div>
              {tradeIn.contractUrl && (
                <Separator />
              )}
              {tradeIn.contractUrl && (
                <div>
                  <label className="text-sm font-medium text-gray-500">Contrat signé</label>
                  <div className="mt-2">
                    <Button variant="outline" size="sm" asChild>
                      <a href={tradeIn.contractUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="mr-2 h-4 w-4" />
                        Télécharger le contrat
                      </a>
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Statut inventaire */}
          {tradeIn.inventoryStatus && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Package className="mr-2 h-5 w-5" />
                  Inventaire
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <label className="text-sm font-medium text-gray-500">Statut</label>
                  <p className="text-sm text-gray-900">
                    {tradeIn.inventoryStatus === 'in_inventory' ? 'En inventaire' : tradeIn.inventoryStatus}
                  </p>
                </div>
                {tradeIn.inventoryLocation && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Emplacement</label>
                    <p className="text-sm text-gray-900 flex items-center">
                      <MapPin className="mr-1 h-3 w-3" />
                      {tradeIn.inventoryLocation}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Actions rapides */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <FileText className="mr-2 h-5 w-5" />
                Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {tradeIn.contractUrl && (
                <Button variant="outline" className="w-full" asChild>
                  <a href={tradeIn.contractUrl} target="_blank" rel="noopener noreferrer">
                    <Download className="mr-2 h-4 w-4" />
                    Voir le contrat
                  </a>
                </Button>
              )}
              {tradeIn.status === 'pending' && (
                <Button variant="outline" className="w-full">
                  Modifier l'évaluation
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}