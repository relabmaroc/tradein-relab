import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/components/auth/auth-provider';
import { 
  AlertTriangle, 
  CheckCircle, 
  FileText,
  Eye,
  Clock,
  DollarSign,
  Smartphone,
  PlayCircle,
  PenLine
} from 'lucide-react';

export default function CommercialEstimations() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: tradeIns, isLoading, error } = useQuery({
    queryKey: ['/api/trade-ins'],
  });

  const drafts = (tradeIns as any[])?.filter((t: any) => t.evaluationStatus === 'draft') || [];
  const allEstimations = (tradeIns as any[])?.filter((t: any) =>
    t.evaluationStatus === 'validated' || t.evaluationStatus === 'pending' || t.status === 'completed'
  ) || [];

  const getStatusBadge = (t: any) => {
    const s = t.evaluationStatus || t.status;
    switch (s) {
      case 'validated':
        return <Badge className="bg-green-50 text-green-700 border-green-200"><CheckCircle className="h-3 w-3 mr-1" />Validée</Badge>;
      case 'pending':
        return <Badge className="bg-amber-50 text-amber-700 border-amber-200"><Clock className="h-3 w-3 mr-1" />En attente</Badge>;
      case 'completed':
        return <Badge className="bg-blue-50 text-blue-700 border-blue-200"><FileText className="h-3 w-3 mr-1" />Signée</Badge>;
      default:
        return <Badge variant="outline">{s}</Badge>;
    }
  };

  const getDraftStepLabel = (t: any) => {
    const step = (t.businessMeta as any)?.draftStep ?? 1;
    if (step <= 1) return 'Identification terminée';
    if (step === 2) return 'Analyse cosmétique terminée';
    if (step >= 4) return 'Tests fonctionnels terminés';
    return 'En cours';
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 text-center">Chargement de vos estimations...</div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>Impossible de charger vos estimations</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 space-y-8">
      <div className="mb-2">
        <h1 className="text-3xl font-bold">Mes Estimations</h1>
        <p className="text-muted-foreground mt-1">Gérez vos évaluations et générez vos contrats</p>
      </div>

      {/* Section Drafts */}
      {drafts.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <PenLine className="h-5 w-5 text-orange-500" />
            Évaluations en cours
            <Badge className="bg-orange-100 text-orange-700 border-orange-200">{drafts.length}</Badge>
          </h2>
          <div className="grid gap-3">
            {drafts.map((draft: any) => (
              <Card key={draft.id} className="border-orange-200 bg-orange-50/30 hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Smartphone className="h-4 w-4 text-orange-500 shrink-0" />
                        <span className="font-semibold truncate">
                          {draft.deviceType} {draft.deviceModel}
                        </span>
                        <Badge className="bg-orange-100 text-orange-700 border-orange-200 shrink-0">
                          <Clock className="h-3 w-3 mr-1" />
                          En cours
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {getDraftStepLabel(draft)} · Commencé le {formatDate(draft.createdAt)}
                      </p>
                    </div>
                    <Link href={`/evaluation?resumeDraft=${draft.id}`}>
                      <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white shrink-0">
                        <PlayCircle className="h-4 w-4 mr-2" />
                        Reprendre
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Section Estimations finalisées */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Estimations soumises</h2>

        {allEstimations.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg font-medium">Aucune estimation soumise</p>
              <p className="text-sm text-muted-foreground mt-2">
                Créez une nouvelle estimation pour pouvoir générer un contrat
              </p>
              <Link href="/evaluation">
                <Button className="mt-4">Créer une estimation</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {allEstimations.map((estimation: any) => (
              <Card key={estimation.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="flex items-center gap-2">
                          <Smartphone className="h-5 w-5 text-muted-foreground" />
                          <h3 className="text-lg font-semibold">
                            {estimation.deviceType} {estimation.deviceModel}
                          </h3>
                        </div>
                        {getStatusBadge(estimation)}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                        {estimation.deviceStorage && (
                          <div>
                            <span className="font-medium text-muted-foreground">Stockage:</span>
                            <div className="mt-1">{estimation.deviceStorage}</div>
                          </div>
                        )}

                        <div>
                          <span className="font-medium text-muted-foreground">Prix estimé:</span>
                          {estimation.evaluationStatus === 'pending' ? (
                            <div className="mt-1 text-sm text-amber-600 font-medium">En attente de validation</div>
                          ) : (
                            <div className="mt-1 flex items-center gap-1 text-lg font-bold text-primary">
                              <DollarSign className="h-4 w-4" />
                              {estimation.evaluationValue} {estimation.currency || 'DHS'}
                            </div>
                          )}
                        </div>

                        <div>
                          <span className="font-medium text-muted-foreground">Numéro de série:</span>
                          <div className="mt-1 font-mono text-xs">{estimation.serialNumber || 'N/A'}</div>
                        </div>

                        <div>
                          <span className="font-medium text-muted-foreground">Date:</span>
                          <div className="mt-1">{formatDate(estimation.createdAt)}</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 ml-4 shrink-0">
                      <Link href={`/trade-in/${estimation.id}`}>
                        <Button variant="outline" size="sm" data-testid={`button-view-estimation-${estimation.id}`}>
                          <Eye className="h-4 w-4 mr-2" />
                          Détails
                        </Button>
                      </Link>
                      {estimation.evaluationStatus === 'validated' && (
                        <Link href={`/evaluation?continueWithId=${estimation.id}`}>
                          <Button size="sm" data-testid={`button-generate-contract-${estimation.id}`}>
                            <FileText className="h-4 w-4 mr-2" />
                            Générer contrat
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
