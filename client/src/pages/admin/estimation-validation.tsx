import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useParams, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { 
  ArrowLeft, 
  CheckCircle, 
  AlertTriangle, 
  XCircle,
  Smartphone,
  DollarSign,
  User,
  Calendar,
  FileText
} from 'lucide-react';

export default function EstimationValidation() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [revisionComment, setRevisionComment] = useState('');
  const [showRevisionForm, setShowRevisionForm] = useState(false);

  const { data: estimation, isLoading, error } = useQuery({
    queryKey: [`/api/trade-ins/${id}`],
  });

  const validateMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('PATCH', `/api/estimations/${id}/validate`, {});
    },
    onSuccess: () => {
      toast({
        title: 'Estimation validée',
        description: 'Le client peut maintenant voir le prix final',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/estimations/pending'] });
      queryClient.invalidateQueries({ queryKey: [`/api/trade-ins/${id}`] });
      setLocation('/admin/estimations');
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: error.message || 'Une erreur est survenue',
        variant: 'destructive',
      });
    },
  });

  const reviseMutation = useMutation({
    mutationFn: async (comment: string) => {
      return apiRequest('PATCH', `/api/estimations/${id}/revise`, {
        adminValidationComment: comment,
      });
    },
    onSuccess: () => {
      toast({
        title: 'Révision demandée',
        description: 'Le client a été notifié et doit réviser son estimation',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/estimations/pending'] });
      queryClient.invalidateQueries({ queryKey: [`/api/trade-ins/${id}`] });
      setLocation('/admin/estimations');
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: error.message || 'Une erreur est survenue',
        variant: 'destructive',
      });
    },
  });

  const handleValidate = () => {
    if (window.confirm('Êtes-vous sûr de vouloir valider cette estimation ?')) {
      validateMutation.mutate();
    }
  };

  const handleRevise = () => {
    if (!revisionComment.trim()) {
      toast({
        title: 'Commentaire requis',
        description: 'Veuillez entrer un commentaire pour la révision',
        variant: 'destructive',
      });
      return;
    }
    if (window.confirm('Êtes-vous sûr de vouloir demander une révision ?')) {
      reviseMutation.mutate(revisionComment);
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">Chargement...</div>
      </div>
    );
  }

  if (error || !estimation) {
    return (
      <div className="container mx-auto py-8">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>
            Impossible de charger l'estimation
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-amber-50 text-amber-700">En attente</Badge>;
      case 'validated':
        return <Badge variant="outline" className="bg-green-50 text-green-700">Validée</Badge>;
      case 'revision':
        return <Badge variant="outline" className="bg-red-50 text-red-700">Révision</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-6xl">
      <div className="mb-6">
        <Button 
          variant="ghost" 
          onClick={() => setLocation('/admin/estimations')}
          className="mb-4"
          data-testid="button-back-to-list"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour à la liste
        </Button>
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Validation d'estimation #{id}</h1>
            <p className="text-muted-foreground mt-2">Vérifiez les détails et validez ou demandez une révision</p>
          </div>
          {getStatusBadge(estimation.evaluationStatus)}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Colonne principale - Détails de l'appareil */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Smartphone className="h-5 w-5 mr-2" />
                Informations de l'appareil
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Type</div>
                  <div className="text-lg">{estimation.deviceType}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Modèle</div>
                  <div className="text-lg">{estimation.deviceModel}</div>
                </div>
                {estimation.deviceStorage && (
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">Stockage</div>
                    <div className="text-lg">{estimation.deviceStorage}</div>
                  </div>
                )}
                {estimation.serialNumber && (
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">Numéro de série</div>
                    <div className="text-lg font-mono text-sm">{estimation.serialNumber}</div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Prix estimé */}
          <Card className="border-2 border-primary">
            <CardHeader>
              <CardTitle className="flex items-center text-primary">
                <DollarSign className="h-5 w-5 mr-2" />
                Prix estimé
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-primary">
                {estimation.evaluationValue} {estimation.currency || 'MAD'}
              </div>
              {estimation.evaluationNotes && (
                <div className="mt-4">
                  <div className="text-sm font-medium text-muted-foreground mb-2">Notes d'évaluation</div>
                  <div className="text-sm bg-muted p-3 rounded-md">{estimation.evaluationNotes}</div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Photos et analyses */}
          {estimation.photoUrl && (
            <Card>
              <CardHeader>
                <CardTitle>Photos de l'appareil</CardTitle>
              </CardHeader>
              <CardContent>
                <img 
                  src={estimation.photoUrl} 
                  alt="Appareil" 
                  className="w-full rounded-lg border"
                />
              </CardContent>
            </Card>
          )}

          {estimation.featureChecklist && (
            <Card>
              <CardHeader>
                <CardTitle>Tests fonctionnels</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(estimation.featureChecklist).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between">
                      <span className="text-sm">{key}</span>
                      {value ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600" />
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Colonne latérale - Informations client et actions */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <User className="h-5 w-5 mr-2" />
                Client
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium">ID:</span> #{estimation.userId}
                </div>
                <div>
                  <span className="font-medium">Date:</span>{' '}
                  {new Date(estimation.createdAt).toLocaleDateString('fr-FR')}
                </div>
              </div>
            </CardContent>
          </Card>

          {estimation.evaluationStatus === 'pending' && (
            <Card className="border-2 border-green-200 bg-green-50">
              <CardHeader>
                <CardTitle className="text-green-800">Actions de validation</CardTitle>
                <CardDescription>Choisissez une action pour cette estimation</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={handleValidate}
                  disabled={validateMutation.isPending}
                  className="w-full bg-green-600 hover:bg-green-700"
                  data-testid="button-validate"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  {validateMutation.isPending ? 'Validation...' : 'Valider l\'estimation'}
                </Button>

                {!showRevisionForm ? (
                  <Button
                    variant="outline"
                    onClick={() => setShowRevisionForm(true)}
                    className="w-full border-amber-300 text-amber-700 hover:bg-amber-50"
                    data-testid="button-show-revision-form"
                  >
                    <AlertTriangle className="h-4 w-4 mr-2" />
                    Demander une révision
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <Textarea
                      placeholder="Expliquez pourquoi une révision est nécessaire..."
                      value={revisionComment}
                      onChange={(e) => setRevisionComment(e.target.value)}
                      rows={4}
                      data-testid="textarea-revision-comment"
                    />
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setShowRevisionForm(false);
                          setRevisionComment('');
                        }}
                        className="flex-1"
                        data-testid="button-cancel-revision"
                      >
                        Annuler
                      </Button>
                      <Button
                        onClick={handleRevise}
                        disabled={reviseMutation.isPending || !revisionComment.trim()}
                        className="flex-1 bg-amber-600 hover:bg-amber-700"
                        data-testid="button-submit-revision"
                      >
                        {reviseMutation.isPending ? 'Envoi...' : 'Envoyer'}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {estimation.evaluationStatus === 'validated' && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800">Validée</AlertTitle>
              <AlertDescription className="text-green-700">
                Cette estimation a été validée et le prix est visible par le client
              </AlertDescription>
            </Alert>
          )}

          {estimation.evaluationStatus === 'revision' && estimation.adminValidationComment && (
            <Alert className="border-amber-200 bg-amber-50">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <AlertTitle className="text-amber-800">Révision demandée</AlertTitle>
              <AlertDescription className="text-amber-700">
                {estimation.adminValidationComment}
              </AlertDescription>
            </Alert>
          )}
        </div>
      </div>
    </div>
  );
}
