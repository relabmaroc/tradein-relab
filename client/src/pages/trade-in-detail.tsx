import { useEffect } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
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
  Download,
  Clock,
  Camera,
  Brain,
  FileCheck,
  PenTool,
  Truck,
  CheckCircle,
  Circle,
  AlertCircle,
  Upload,
  Eye,
  Zap,
  Settings,
  Shield,
  Video,
  XCircle
} from "lucide-react";
import { TradeIn, TradeInEvent, TradeInLogistics, CustomerInfo } from "@shared/schema";

export default function TradeInDetail() {
  const [, params] = useRoute("/trade-in/:id");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const isAdminUser = user?.role === 'admin' || user?.role === 'mid_admin' || user?.role === 'global_admin' || user?.role === 'validation_admin';
  const tradeInId = params?.id ? parseInt(params.id) : null;

  const { data: tradeIn, isLoading, error, refetch } = useQuery({
    queryKey: [`/api/trade-ins/${tradeInId}`],
    enabled: !!tradeInId,
    staleTime: 0, // Force fresh data
    gcTime: 0, // Don't cache
  }) as { data: TradeIn | undefined, isLoading: boolean, error: any, refetch: any };

  // Fetch trade-in history
  const { data: history, isLoading: historyLoading } = useQuery<TradeInEvent[]>({
    queryKey: [`/api/trade-ins/${tradeInId}/history`],
    enabled: !!tradeInId
  });

  // Fetch trade-in logistics
  const { data: logistics, isLoading: logisticsLoading } = useQuery<TradeInLogistics>({
    queryKey: [`/api/trade-ins/${tradeInId}/logistics`],
    enabled: !!tradeInId
  });

  // Fetch seller information
  const { data: seller, isLoading: sellerLoading } = useQuery<{id: number, username: string, email: string, role: string, phone?: string}>({
    queryKey: [`/api/users/${tradeIn?.userId}`],
    enabled: !!tradeIn?.userId
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return "bg-green-100 text-green-800";
      case 'validated':
        return "bg-green-100 text-green-800";
      case 'pending':
        return "bg-yellow-100 text-yellow-800";
      case 'pending_review':
        return "bg-amber-100 text-amber-800";
      case 'revision':
        return "bg-red-100 text-red-800";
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
        return 'En attente de validation';
      case 'validated':
        return 'Validée';
      case 'revision':
        return 'Révision requise';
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

  const formatDate = (dateString: string | Date | null) => {
    if (!dateString) return 'Non défini';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper functions for history and logistics
  const getEventIcon = (type: string) => {
    switch (type) {
      case 'photo_upload':
        return <Upload className="h-4 w-4" />;
      case 'ocr_analysis':
        return <Eye className="h-4 w-4" />;
      case 'ai_analysis':
        return <Brain className="h-4 w-4" />;
      case 'report_generated':
        return <FileCheck className="h-4 w-4" />;
      case 'contract_generated':
        return <FileText className="h-4 w-4" />;
      case 'contract_signed':
        return <PenTool className="h-4 w-4" />;
      case 'inventory_added':
        return <Package className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const getEventTitle = (type: string) => {
    switch (type) {
      case 'photo_upload':
        return 'Photo téléchargée';
      case 'ocr_analysis':
        return 'Analyse OCR';
      case 'ai_analysis':
        return 'Analyse IA';
      case 'report_generated':
        return 'Rapport généré';
      case 'contract_generated':
        return 'Contrat généré';
      case 'contract_signed':
        return 'Contrat signé';
      case 'inventory_added':
        return 'Ajouté à l\'inventaire';
      default:
        return type;
    }
  };

  const getLogisticsStatusColor = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'in_inventory':
        return 'text-green-600 bg-green-50';
      case 'in_transit':
      case 'picked_up':
        return 'text-blue-600 bg-blue-50';
      case 'label_created':
        return 'text-yellow-600 bg-yellow-50';
      case 'cancelled':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getLogisticsStatusText = (status: string) => {
    switch (status) {
      case 'label_created':
        return 'Étiquette créée';
      case 'picked_up':
        return 'Collecté';
      case 'in_transit':
        return 'En transit';
      case 'facility_received':
        return 'Reçu en entrepôt';
      case 'qc_completed':
        return 'Contrôle qualité terminé';
      case 'in_inventory':
        return 'En inventaire';
      case 'delivered':
        return 'Livré';
      case 'cancelled':
        return 'Annulé';
      default:
        return status;
    }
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
          <Badge className={`${getStatusColor((tradeIn as any).evaluationStatus || tradeIn.status)} font-medium`} variant="outline">
            {getStatusText((tradeIn as any).evaluationStatus || tradeIn.status)}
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
                <div>
                  <label className="text-sm font-medium text-gray-500">Stockage</label>
                  <p className="text-sm text-gray-900">{tradeIn.deviceStorage || 'En attente'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">État</label>
                  <p className="text-sm text-gray-900">{tradeIn.deviceCondition || 'En attente'}</p>
                </div>
                {tradeIn.serialNumber && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Numéro de série</label>
                    <p className="text-sm text-gray-900 font-mono">{tradeIn.serialNumber}</p>
                  </div>
                )}
              </div>
              
              <div>
                <label className="text-sm font-medium text-gray-500">Description</label>
                <p className="text-sm text-gray-900 mt-1">{tradeIn.deviceDescription || 'En attente'}</p>
              </div>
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
                <div className="col-span-2">
                  <label className="text-sm font-medium text-gray-500">Valeur d'évaluation</label>
                  {(tradeIn as any).evaluationStatus === 'revision' && (tradeIn as any).adminValidationComment ? (
                    <div className="mt-2 space-y-2">
                      <div className="bg-red-50 border border-red-200 rounded-md p-4">
                        <p className="text-sm text-red-800 font-medium mb-2">🔁 Révision requise</p>
                        <p className="text-sm text-red-700">{(tradeIn as any).adminValidationComment}</p>
                      </div>
                    </div>
                  ) : tradeIn.evaluationValue !== null && tradeIn.evaluationValue !== undefined ? (
                    <p className="text-lg font-semibold text-gray-900 mt-1">
                      {tradeIn.evaluationValue.toFixed(2)} {tradeIn.currency}
                    </p>
                  ) : (
                    <div className="mt-2 bg-amber-50 border border-amber-200 rounded-md p-4">
                      <div className="flex items-center space-x-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-amber-600"></div>
                        <p className="text-sm text-amber-800 font-medium">⏳ En cours de vérification par nos experts</p>
                      </div>
                      <p className="text-xs text-amber-600 mt-2">Vous serez notifié dès que votre estimation sera validée</p>
                    </div>
                  )}
                </div>
                <div className="col-span-2">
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
              
              {/* Détail des décotes appliquées - uniquement pour les admins */}
              {isAdminUser && (tradeIn as any).pricingFactors && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <label className="text-sm font-medium text-gray-500 mb-3 block">Détail du calcul</label>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    {/* Prix de base */}
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Prix de base</span>
                      <span className="text-sm font-semibold text-gray-900">
                        {(tradeIn as any).pricingFactors.basePrice?.toFixed(2)} {tradeIn.currency}
                      </span>
                    </div>
                    
                    {/* Décotes */}
                    {(tradeIn as any).pricingFactors.adjustments?.length > 0 && (
                      <>
                        <div className="border-t border-gray-200 pt-2">
                          <span className="text-xs text-gray-500 uppercase tracking-wide">Décotes appliquées</span>
                        </div>
                        {(tradeIn as any).pricingFactors.adjustments.map((adj: any, index: number) => {
                          const basePrice = (tradeIn as any).pricingFactors.basePrice || 0;
                          const isPercent = adj.isPercentage;
                          const pct = isPercent ? adj.impact : ((adj.impact / basePrice) * 100);
                          const amount = isPercent ? (basePrice * adj.impact / 100) : adj.impact;
                          return (
                            <div key={index} className="flex justify-between items-center text-sm">
                              <span className="text-gray-600">{adj.factor || adj.description}</span>
                              <span className="text-red-600 font-medium">
                                -{pct?.toFixed(2)}% ({Math.abs(amount || 0).toFixed(0)} {tradeIn.currency})
                              </span>
                            </div>
                          );
                        })}
                      </>
                    )}
                    
                    {/* Prix final */}
                    <div className="border-t border-gray-200 pt-2 flex justify-between items-center">
                      <span className="text-sm font-semibold text-gray-900">Prix final</span>
                      <span className="text-lg font-bold text-green-600">
                        {tradeIn.evaluationValue?.toFixed(2)} {tradeIn.currency}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Détails techniques */}
          {(tradeIn.ocrResults || tradeIn.featureChecklist) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Settings className="mr-2 h-5 w-5" />
                  Détails techniques
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Résultats OCR */}
                {tradeIn.ocrResults && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Spécifications OCR</label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-2">
                      {Object.entries((tradeIn.ocrResults as Record<string, any>)?.specifications || {}).map(([key, value]) => (
                        <div key={key} className="bg-gray-50 p-2 rounded">
                          <span className="text-xs text-gray-500 block">{key}</span>
                          <span className="text-sm font-medium">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Checklist des fonctionnalités */}
                {tradeIn.featureChecklist && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Tests fonctionnels</label>
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      {Object.entries(tradeIn.featureChecklist as Record<string, boolean>).map(([feature, status]) => (
                        <div key={feature} className="flex items-center space-x-2">
                          {Boolean(status) ? (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-500" />
                          )}
                          <span className="text-sm">
                            {feature.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Photos cosmétiques avec grades */}
          {(tradeIn as any).cosmeticMedia && Array.isArray((tradeIn as any).cosmeticMedia) && (tradeIn as any).cosmeticMedia.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Camera className="mr-2 h-5 w-5" />
                  Photos cosmétiques
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {((tradeIn as any).cosmeticMedia as Array<{
                    stepId: string;
                    label: string;
                    photoUrl: string;
                    grade?: string;
                    analysisResult?: any;
                    compression?: { originalSize: number; compressedSize: number; format: string };
                  }>).map((media, index) => (
                    <div key={index} className="relative rounded-lg overflow-hidden border border-gray-200">
                      <img 
                        src={media.photoUrl} 
                        alt={media.label}
                        className="w-full h-40 object-cover"
                        data-testid={`img-cosmetic-photo-${index}`}
                      />
                      <div className="p-2 bg-white">
                        <p className="text-sm font-medium text-gray-900" data-testid={`text-photo-label-${index}`}>{media.label}</p>
                        {media.grade && (
                          <Badge 
                            variant={media.grade === 'A' || media.grade === 'A+' ? 'default' : media.grade === 'B' ? 'secondary' : 'destructive'}
                            className="mt-1"
                            data-testid={`badge-photo-grade-${index}`}
                          >
                            Grade {media.grade}
                          </Badge>
                        )}
                        {media.compression && (
                          <p className="text-xs text-gray-500 mt-1">
                            Compressé: {Math.round(media.compression.compressedSize / 1024)} Ko
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* Grades globaux */}
                <div className="mt-4 pt-4 border-t border-gray-200 flex gap-4">
                  {tradeIn.screenGrade && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500">Grade écran:</span>
                      <Badge variant={tradeIn.screenGrade === 'A' || tradeIn.screenGrade === 'A+' ? 'default' : tradeIn.screenGrade === 'B' ? 'secondary' : 'destructive'}>
                        {tradeIn.screenGrade}
                      </Badge>
                    </div>
                  )}
                  {tradeIn.caseGrade && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500">Grade châssis:</span>
                      <Badge variant={tradeIn.caseGrade === 'A' || tradeIn.caseGrade === 'A+' ? 'default' : tradeIn.caseGrade === 'B' ? 'secondary' : 'destructive'}>
                        {tradeIn.caseGrade}
                      </Badge>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Informations administratives */}
          {(tradeIn.processingMode || tradeIn.adminComment || tradeIn.needsRepair) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Shield className="mr-2 h-5 w-5" />
                  Informations administratives
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {tradeIn.processingMode && (
                    <div>
                      <label className="text-sm font-medium text-gray-500">Mode de traitement</label>
                      <p className="text-sm text-gray-900">{tradeIn.processingMode}</p>
                    </div>
                  )}
                  <div>
                    <label className="text-sm font-medium text-gray-500">Réparation nécessaire</label>
                    <p className="text-sm text-gray-900">
                      {tradeIn.needsRepair ? 'Oui' : 'Non'}
                    </p>
                  </div>
                </div>

                {tradeIn.adminComment && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Commentaire administrateur</label>
                    <p className="text-sm text-gray-900 mt-1">{tradeIn.adminComment}</p>
                  </div>
                )}

                {tradeIn.repairDetails && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Détails de réparation</label>
                    <p className="text-sm text-gray-900 mt-1">{tradeIn.repairDetails}</p>
                  </div>
                )}

                {tradeIn.repairCost !== null && tradeIn.repairCost !== undefined && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Coût de réparation</label>
                    <p className="text-sm text-gray-900">{tradeIn.repairCost} {tradeIn.currency}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Informations de diagnostic */}
          {(tradeIn.diagnosticVideoUrl || tradeIn.diagnosticScore || tradeIn.diagnosticCode) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Video className="mr-2 h-5 w-5" />
                  Diagnostic
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  {tradeIn.diagnosticScore !== null && tradeIn.diagnosticScore !== undefined && (
                    <div>
                      <label className="text-sm font-medium text-gray-500">Score diagnostic</label>
                      <p className="text-lg font-semibold text-gray-900">{tradeIn.diagnosticScore}/100</p>
                    </div>
                  )}
                  {tradeIn.diagnosticCode && (
                    <div>
                      <label className="text-sm font-medium text-gray-500">Code diagnostic</label>
                      <p className="text-sm text-gray-900 font-mono">{tradeIn.diagnosticCode}</p>
                    </div>
                  )}
                </div>
                
                {tradeIn.diagnosticVideoUrl && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Vidéo diagnostic</label>
                    <div className="mt-2">
                      <Button variant="outline" size="sm" asChild>
                        <a href={tradeIn.diagnosticVideoUrl} target="_blank" rel="noopener noreferrer">
                          <Video className="mr-2 h-4 w-4" />
                          Voir la vidéo
                        </a>
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Informations vendeur */}
          {seller && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <User className="mr-2 h-5 w-5" />
                  Informations vendeur
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Nom d'utilisateur</label>
                    <p className="text-sm text-gray-900">{seller.username}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Email</label>
                    <p className="text-sm text-gray-900">{seller.email}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Rôle</label>
                    <p className="text-sm text-gray-900">{seller.role}</p>
                  </div>
                  {seller.phone && (
                    <div>
                      <label className="text-sm font-medium text-gray-500">Téléphone</label>
                      <p className="text-sm text-gray-900">{seller.phone}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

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
                    <p className="text-sm text-gray-900">{(tradeIn.customerInfo as CustomerInfo)?.firstName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Nom</label>
                    <p className="text-sm text-gray-900">{(tradeIn.customerInfo as CustomerInfo)?.lastName}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Numéro d'identité</label>
                    <p className="text-sm text-gray-900">{(tradeIn.customerInfo as CustomerInfo)?.idNumber}</p>
                  </div>
                </div>
                
                {(tradeIn.customerInfo as CustomerInfo)?.address && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Adresse</label>
                    <div className="text-sm text-gray-900 mt-1">
                      <p>{(tradeIn.customerInfo as CustomerInfo).address?.line1}</p>
                      {(tradeIn.customerInfo as CustomerInfo).address?.line2 && <p>{(tradeIn.customerInfo as CustomerInfo).address?.line2}</p>}
                      <p>{(tradeIn.customerInfo as CustomerInfo).address?.postalCode} {(tradeIn.customerInfo as CustomerInfo).address?.city}</p>
                      <p>{(tradeIn.customerInfo as CustomerInfo).address?.country}</p>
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
              {tradeIn.documentUrl && (
                <Button variant="outline" className="w-full" asChild>
                  <a href={tradeIn.documentUrl} target="_blank" rel="noopener noreferrer">
                    <FileText className="mr-2 h-4 w-4" />
                    Document d'évaluation
                  </a>
                </Button>
              )}
              {tradeIn.photoUrl && (
                <Button variant="outline" className="w-full" asChild>
                  <a href={tradeIn.photoUrl} target="_blank" rel="noopener noreferrer">
                    <Camera className="mr-2 h-4 w-4" />
                    Photo de l'appareil
                  </a>
                </Button>
              )}
              {tradeIn.evaluationStatus === 'validated' && !tradeIn.contractUrl && (
                <Link href={`/evaluation?continueWithId=${tradeIn.id}`}>
                  <Button className="w-full bg-green-600 hover:bg-green-700 text-white">
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Continuer l'évaluation
                  </Button>
                </Link>
              )}
              {tradeIn.status === 'pending' && (
                <Link href={`/evaluation?continueWithId=${tradeIn.id}`}>
                  <Button variant="outline" className="w-full">
                    Modifier l'évaluation
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Historique du diagnostic */}
      <div className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center" data-testid="history-section-title">
              <Clock className="mr-2 h-5 w-5" />
              Historique du diagnostic
            </CardTitle>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <div className="space-y-4" data-testid="history-loading">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-start space-x-4 animate-pulse">
                    <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
                    <div className="flex-1">
                      <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : history && history.length > 0 ? (
              <div className="space-y-4" data-testid="history-timeline">
                {history.map((event, index) => (
                  <div key={event.id} className="flex items-start space-x-4 relative" data-testid={`history-event-${event.id}`}>
                    {/* Timeline line */}
                    {index < history.length - 1 && (
                      <div className="absolute left-4 top-8 w-px h-16 bg-gray-200"></div>
                    )}
                    
                    {/* Event icon */}
                    <div className={`p-2 rounded-full ${
                      event.status === 'success' ? 'bg-green-100 text-green-600' :
                      event.status === 'error' ? 'bg-red-100 text-red-600' :
                      event.status === 'in_progress' ? 'bg-blue-100 text-blue-600' :
                      'bg-gray-100 text-gray-600'
                    }`} data-testid={`event-icon-${event.type}`}>
                      {getEventIcon(event.type)}
                    </div>
                    
                    {/* Event content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-medium text-gray-900" data-testid={`event-title-${event.id}`}>
                          {getEventTitle(event.type)}
                        </h4>
                        <time className="text-xs text-gray-500" data-testid={`event-time-${event.id}`}>
                          {formatDate(event.createdAt)}
                        </time>
                      </div>
                      <p className="text-sm text-gray-600 mt-1" data-testid={`event-message-${event.id}`}>
                        {event.message}
                      </p>
                      <div className="flex items-center mt-2">
                        <Badge variant="outline" className={`text-xs ${
                          event.status === 'success' ? 'border-green-300 text-green-700' :
                          event.status === 'error' ? 'border-red-300 text-red-700' :
                          event.status === 'in_progress' ? 'border-blue-300 text-blue-700' :
                          'border-gray-300 text-gray-700'
                        }`} data-testid={`event-status-${event.id}`}>
                          {event.status === 'success' ? 'Succès' :
                           event.status === 'error' ? 'Erreur' :
                           event.status === 'in_progress' ? 'En cours' :
                           event.status}
                        </Badge>
                        <span className="mx-2 text-xs text-gray-400">•</span>
                        <span className="text-xs text-gray-500" data-testid={`event-actor-${event.id}`}>
                          par {event.actor}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500" data-testid="history-empty">
                <Clock className="mx-auto h-12 w-12 text-gray-300 mb-4" />
                <p>Aucun événement dans l'historique pour le moment.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Suivi logistique */}
      <div className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center" data-testid="logistics-section-title">
              <Truck className="mr-2 h-5 w-5" />
              Suivi logistique
            </CardTitle>
          </CardHeader>
          <CardContent>
            {logisticsLoading ? (
              <div className="animate-pulse" data-testid="logistics-loading">
                <div className="flex items-center space-x-4 mb-4">
                  <div className="w-4 h-4 bg-gray-200 rounded-full"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                </div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ) : logistics ? (
              <div className="space-y-6" data-testid="logistics-tracker">
                {/* Current status */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${getLogisticsStatusColor(logistics.status)}`} data-testid="logistics-current-status">
                      {getLogisticsStatusText(logistics.status)}
                    </div>
                    {logistics.carrier && (
                      <span className="text-sm text-gray-500" data-testid="logistics-carrier">
                        via {logistics.carrier}
                      </span>
                    )}
                  </div>
                  {logistics.trackingNumber && (
                    <div className="text-sm text-gray-500" data-testid="logistics-tracking">
                      Suivi: {logistics.trackingNumber}
                    </div>
                  )}
                </div>

                {/* Status stepper */}
                <div className="relative">
                  <div className="flex items-center justify-between">
                    {['label_created', 'picked_up', 'in_transit', 'facility_received', 'in_inventory'].map((status, index) => {
                      const isActive = index <= ['label_created', 'picked_up', 'in_transit', 'facility_received', 'in_inventory'].indexOf(logistics.status);
                      const isCurrent = status === logistics.status;
                      
                      return (
                        <div key={status} className="flex flex-col items-center" data-testid={`status-step-${status}`}>
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            isActive ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-400'
                          } ${isCurrent ? 'ring-4 ring-blue-200' : ''}`}>
                            {isActive ? <CheckCircle className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                          </div>
                          <div className={`mt-2 text-xs text-center ${isActive ? 'text-blue-600 font-medium' : 'text-gray-400'}`}>
                            {getLogisticsStatusText(status)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  {/* Connecting lines */}
                  <div className="absolute top-4 left-0 right-0 h-px bg-gray-200 -z-10"></div>
                </div>

                {/* Checkpoints */}
                {logistics.checkpoints && Array.isArray(logistics.checkpoints) && logistics.checkpoints.length > 0 && (
                  <div className="mt-6">
                    <h4 className="text-sm font-medium text-gray-900 mb-4" data-testid="checkpoints-title">
                      Points de contrôle
                    </h4>
                    <div className="space-y-3" data-testid="logistics-checkpoints">
                      {(logistics.checkpoints as Array<any>).map((checkpoint: any, index: number) => (
                        <div key={index} className="flex items-start space-x-3 p-3 border rounded-lg bg-gray-50" data-testid={`checkpoint-${index}`}>
                          <MapPin className="h-4 w-4 text-gray-500 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-gray-900" data-testid={`checkpoint-location-${index}`}>
                                {checkpoint.location}
                              </span>
                              <time className="text-xs text-gray-500" data-testid={`checkpoint-time-${index}`}>
                                {formatDate(checkpoint.timestamp || new Date())}
                              </time>
                            </div>
                            {checkpoint.description && (
                              <p className="text-sm text-gray-600 mt-1" data-testid={`checkpoint-description-${index}`}>
                                {checkpoint.description}
                              </p>
                            )}
                            <div className="flex items-center mt-2">
                              <Badge variant="outline" className="text-xs" data-testid={`checkpoint-status-${index}`}>
                                {checkpoint.status}
                              </Badge>
                              {checkpoint.actor && (
                                <>
                                  <span className="mx-2 text-xs text-gray-400">•</span>
                                  <span className="text-xs text-gray-500" data-testid={`checkpoint-actor-${index}`}>
                                    par {checkpoint.actor}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Label URL if available */}
                {logistics.labelUrl && (
                  <div className="mt-4">
                    <Button variant="outline" size="sm" asChild data-testid="logistics-label-download">
                      <a href={logistics.labelUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="mr-2 h-4 w-4" />
                        Télécharger l'étiquette d'expédition
                      </a>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500" data-testid="logistics-empty">
                <Truck className="mx-auto h-12 w-12 text-gray-300 mb-4" />
                <p>Aucune information logistique disponible pour le moment.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}