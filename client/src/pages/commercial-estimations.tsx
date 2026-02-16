import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/components/auth/auth-provider';
import { useToast } from '@/hooks/use-toast';
import { 
  AlertTriangle, 
  CheckCircle, 
  FileText,
  Eye,
  Clock,
  DollarSign,
  Smartphone
} from 'lucide-react';

export default function CommercialEstimations() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Fetch all trade-ins for current commercial (all their estimations)
  const { data: tradeIns, isLoading, error } = useQuery({
    queryKey: ['/api/trade-ins'],
  });

  const allEstimations = tradeIns?.filter((t: any) => 
    t.evaluationStatus === 'validated' || t.evaluationStatus === 'pending' || t.status === 'completed'
  ) || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'validated':
        return <Badge className="bg-green-50 text-green-700"><CheckCircle className="h-3 w-3 mr-1" />Validée</Badge>;
      case 'pending':
        return <Badge className="bg-amber-50 text-amber-700"><Clock className="h-3 w-3 mr-1" />En attente</Badge>;
      case 'completed':
        return <Badge className="bg-blue-50 text-blue-700"><FileText className="h-3 w-3 mr-1" />Signée</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">Chargement de vos estimations...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Erreur</AlertTitle>
          <AlertDescription>
            Impossible de charger vos estimations
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Mes Estimations</h1>
        <p className="text-muted-foreground mt-2">
          Générez des contrats pour vos estimations validées
        </p>
      </div>

      {allEstimations.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-lg font-medium">Aucune estimation validée</p>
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
                      {getStatusBadge(estimation.evaluationStatus || estimation.status)}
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
                        <div className="mt-1">
                          {new Date(estimation.createdAt).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-2 ml-4">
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
  );
}
