import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useFormatDate } from '@/hooks/use-format-date';
import { Link } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { 
  AlertTriangle, 
  CheckCircle, 
  XCircle,
  Eye,
  Clock,
  Check,
  AlertCircle,
  Loader2,
  Store
} from 'lucide-react';

export default function EstimationList() {
  const { toast } = useToast();
  const formatDate = useFormatDate();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [boutiqueFilter, setBoutiqueFilter] = useState<string>('all');
  
  const { data: pendingEstimations, isLoading, error } = useQuery({
    queryKey: ['/api/estimations/pending'],
    refetchOnMount: 'always',
    staleTime: 0,
  });

  const { data: shopsData } = useQuery<{ ok: boolean; shops: { id: number; name: string }[] }>({
    queryKey: ['/api/shops'],
  });
  const shops = shopsData?.shops || [];

  const validateMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('PATCH', `/api/estimations/${id}/validate`, {});
    },
    onSuccess: () => {
      toast({
        title: 'Estimation validée',
        description: 'Le client peut maintenant voir le prix final',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/estimations/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
      setSelectedId(null);
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: error.message || 'Une erreur est survenue',
        variant: 'destructive',
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-amber-50 text-amber-700"><Clock className="h-3 w-3 mr-1" />En attente</Badge>;
      case 'validated':
        return <Badge variant="outline" className="bg-green-50 text-green-700"><CheckCircle className="h-3 w-3 mr-1" />Validée</Badge>;
      case 'revision':
        return <Badge variant="outline" className="bg-red-50 text-red-700"><XCircle className="h-3 w-3 mr-1" />Révision</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">Chargement des estimations...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Impossible de charger les estimations en attente
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const allEstimations: any[] = pendingEstimations || [];
  const filteredEstimations = boutiqueFilter === 'all'
    ? allEstimations
    : allEstimations.filter((e: any) =>
        boutiqueFilter === 'none'
          ? !e.shopId
          : String(e.shopId) === boutiqueFilter
      );

  return (
    <div className="container mx-auto py-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Gestion des estimations</h1>
          <p className="text-muted-foreground mt-2">
            {filteredEstimations.filter((e: any) => e.evaluationStatus === 'pending').length} en attente · {filteredEstimations.filter((e: any) => e.evaluationStatus === 'revision').length} en révision · {filteredEstimations.filter((e: any) => e.evaluationStatus === 'validated').length} validée(s)
          </p>
        </div>
        {shops.length > 0 && (
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-muted-foreground" />
            <Select value={boutiqueFilter} onValueChange={setBoutiqueFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Toutes les boutiques" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les boutiques</SelectItem>
                {shops.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                ))}
                <SelectItem value="none">Sans boutique</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {filteredEstimations.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <p className="text-lg font-medium">Aucune estimation en attente</p>
            <p className="text-sm text-muted-foreground mt-2">
              Toutes les estimations ont été traitées
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {filteredEstimations.map((estimation: any) => (
            <Card key={estimation.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <h3 className="text-lg font-semibold">
                        Estimation #{estimation.id}
                      </h3>
                      {getStatusBadge(estimation.evaluationStatus)}
                      {estimation.shopName && (
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <Store className="h-3 w-3" />
                          {estimation.shopName}
                        </Badge>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-muted-foreground">Appareil:</span>
                        <div className="mt-1">{estimation.deviceType} {estimation.deviceModel}</div>
                      </div>
                      
                      {estimation.deviceStorage && (
                        <div>
                          <span className="font-medium text-muted-foreground">Stockage:</span>
                          <div className="mt-1">{estimation.deviceStorage}</div>
                        </div>
                      )}
                      
                      <div>
                        <span className="font-medium text-muted-foreground">Prix estimé:</span>
                        <div className="mt-1 text-lg font-bold text-primary">
                          {estimation.evaluationValue} {estimation.currency || 'MAD'}
                        </div>
                      </div>
                      
                      <div>
                        <span className="font-medium text-muted-foreground">Client:</span>
                        <div className="mt-1">User #{estimation.userId}</div>
                      </div>
                      
                      <div>
                        <span className="font-medium text-muted-foreground">Date:</span>
                        <div className="mt-1">
                          {formatDate(estimation.createdAt, true)}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="ml-4 flex gap-2">
                    {estimation.evaluationStatus === 'pending' && (
                      <Button
                        data-testid={`button-validate-estimation-${estimation.id}`}
                        className="bg-green-600 hover:bg-green-700"
                        disabled={validateMutation.isPending && selectedId === estimation.id}
                        onClick={() => {
                          if (window.confirm('Êtes-vous sûr de vouloir valider cette estimation ?')) {
                            setSelectedId(estimation.id);
                            validateMutation.mutate(estimation.id);
                          }
                        }}
                      >
                        {validateMutation.isPending && selectedId === estimation.id ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4 mr-2" />
                        )}
                        Valider
                      </Button>
                    )}
                    <Link href={`/admin/estimations/${estimation.id}`}>
                      <Button variant="outline" data-testid={`button-view-estimation-${estimation.id}`}>
                        <Eye className="h-4 w-4 mr-2" />
                        Détails
                      </Button>
                    </Link>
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
