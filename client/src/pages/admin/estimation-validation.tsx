import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useParams, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  FileText,
  Edit3,
  RefreshCw,
  Send
} from 'lucide-react';

export default function EstimationValidation() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [revisionComment, setRevisionComment] = useState('');
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [editScreenGrade, setEditScreenGrade] = useState<string | null>(null);
  const [editCaseGrade, setEditCaseGrade] = useState<string | null>(null);
  const [editRightSideGrade, setEditRightSideGrade] = useState<string | null>(null);
  const [editLeftSideGrade, setEditLeftSideGrade] = useState<string | null>(null);
  const [editTopSideGrade, setEditTopSideGrade] = useState<string | null>(null);
  const [editBottomSideGrade, setEditBottomSideGrade] = useState<string | null>(null);
  const [showGradeEditor, setShowGradeEditor] = useState(false);

  const { data: estimation, isLoading, error } = useQuery({
    queryKey: [`/api/trade-ins/${id}`],
  });

  const getEffectiveGrades = () => {
    if (!estimation) return { screen: 'A', case: 'A', rightSide: null as string | null, leftSide: null as string | null, topSide: null as string | null, bottomSide: null as string | null };
    const pf = estimation.pricingFactors as any;
    const adjustments = pf?.adjustments || [];
    
    const extractGradeFromAdj = (keywords: string[]): string | null => {
      for (const kw of keywords) {
        const adj = adjustments.find((a: any) => 
          a.category === 'cosmetic' && (a.factor || a.description || '').toLowerCase().includes(kw)
        );
        if (adj) {
          const match = (adj.factor || adj.description || '').match(/\(([A-D]\+?)\)/);
          if (match) return match[1];
        }
      }
      return null;
    };

    const cosmeticMedia = (estimation.cosmeticMedia || []) as any[];
    const extractGradeFromMedia = (labels: string[]): string | null => {
      for (const label of labels) {
        const media = cosmeticMedia.find((m: any) => 
          m.label?.toLowerCase().includes(label.toLowerCase())
        );
        if (media) {
          return media.grade || media.analysisResult?.overall_grade || null;
        }
      }
      return null;
    };
    
    return {
      screen: extractGradeFromAdj(['écran', 'screen']) || estimation.screenGrade || extractGradeFromMedia(['Écran']) || 'A',
      case: extractGradeFromAdj(['dos', 'coque']) || estimation.caseGrade || extractGradeFromMedia(['Coque', 'Arrière']) || 'A',
      rightSide: estimation.rightSideGrade || extractGradeFromAdj(['côté droit', 'cote_droit']) || extractGradeFromMedia(['Côté Droit']) || null,
      leftSide: estimation.leftSideGrade || extractGradeFromAdj(['côté gauche', 'cote_gauche']) || extractGradeFromMedia(['Côté Gauche']) || null,
      topSide: estimation.topSideGrade || extractGradeFromAdj(['côté haut', 'cote_haut']) || extractGradeFromMedia(['Côté Haut']) || null,
      bottomSide: estimation.bottomSideGrade || extractGradeFromAdj(['côté bas', 'cote_bas']) || extractGradeFromMedia(['Côté Bas']) || null,
    };
  };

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

  const updateGradesMutation = useMutation({
    mutationFn: async (grades: { screenGrade?: string; caseGrade?: string; rightSideGrade?: string; leftSideGrade?: string; topSideGrade?: string; bottomSideGrade?: string }) => {
      return apiRequest('PATCH', `/api/estimations/${id}/update-grades`, grades);
    },
    onSuccess: () => {
      toast({
        title: 'Grades mis à jour',
        description: 'Les grades ont été modifiés et le prix recalculé',
      });
      queryClient.invalidateQueries({ queryKey: [`/api/trade-ins/${id}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/estimations/pending'] });
      setShowGradeEditor(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: error.message || 'Impossible de mettre à jour les grades',
        variant: 'destructive',
      });
    },
  });

  const validateWithNewGradesMutation = useMutation({
    mutationFn: async (grades: Record<string, string>) => {
      await apiRequest('PATCH', `/api/estimations/${id}/update-grades`, grades);
      return apiRequest('PATCH', `/api/estimations/${id}/validate`, {});
    },
    onSuccess: () => {
      toast({
        title: 'Estimation validée avec le nouveau prix',
        description: 'Les grades ont été mis à jour et l\'estimation validée',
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

  const buildGradePayload = () => {
    const currentGrades = getEffectiveGrades();
    const grades: Record<string, string> = {};
    if (editScreenGrade && editScreenGrade !== currentGrades.screen) grades.screenGrade = editScreenGrade;
    if (editCaseGrade && editCaseGrade !== currentGrades.case) grades.caseGrade = editCaseGrade;
    if (editRightSideGrade && editRightSideGrade !== currentGrades.rightSide) grades.rightSideGrade = editRightSideGrade;
    if (editLeftSideGrade && editLeftSideGrade !== currentGrades.leftSide) grades.leftSideGrade = editLeftSideGrade;
    if (editTopSideGrade && editTopSideGrade !== currentGrades.topSide) grades.topSideGrade = editTopSideGrade;
    if (editBottomSideGrade && editBottomSideGrade !== currentGrades.bottomSide) grades.bottomSideGrade = editBottomSideGrade;
    return grades;
  };

  const hasUnsavedGradeChanges = showGradeEditor && Object.keys(buildGradePayload()).length > 0;

  const handleUpdateGrades = () => {
    const grades = buildGradePayload();
    if (Object.keys(grades).length === 0) {
      toast({
        title: 'Aucun changement',
        description: 'Les grades n\'ont pas été modifiés',
      });
      return;
    }
    updateGradesMutation.mutate(grades);
  };

  const handleValidateWithNewGrades = () => {
    const grades = buildGradePayload();
    if (Object.keys(grades).length === 0) {
      validateMutation.mutate();
      return;
    }
    if (window.confirm('Appliquer les nouveaux grades et valider l\'estimation avec le nouveau prix ?')) {
      validateWithNewGradesMutation.mutate(grades);
    }
  };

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
                {estimation.evaluationValue} {estimation.currency || 'DHS'}
              </div>
              {(estimation.pricingFactors as any)?.adminGradeOverride && (
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="outline" className="text-orange-600 border-orange-300 bg-orange-50">
                    <Edit3 className="h-3 w-3 mr-1" />
                    Prix recalculé
                  </Badge>
                  {(estimation.pricingFactors as any)?.basePrice && (
                    <span className="text-sm text-muted-foreground">
                      Base: {(estimation.pricingFactors as any).basePrice} {estimation.currency || 'DHS'}
                    </span>
                  )}
                </div>
              )}
              {(estimation.pricingFactors as any)?.adjustments && (
                <div className="mt-3 space-y-1">
                  {((estimation.pricingFactors as any).adjustments as any[]).map((adj: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{adj.factor || adj.description}</span>
                      <span className="text-red-500 font-medium">
                        -{adj.isPercentage ? `${adj.impact}%` : `${adj.impact} ${estimation.currency || 'DHS'}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {estimation.evaluationNotes && (
                <div className="mt-4">
                  <div className="text-sm font-medium text-muted-foreground mb-2">Notes d'évaluation</div>
                  <div className="text-sm bg-muted p-3 rounded-md">{estimation.evaluationNotes}</div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Grades cosmétiques - Modification admin */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center">
                  <Edit3 className="h-5 w-5 mr-2" />
                  Grades cosmétiques
                </CardTitle>
                {estimation.evaluationStatus === 'pending' && !showGradeEditor && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const grades = getEffectiveGrades();
                      setEditScreenGrade(grades.screen);
                      setEditCaseGrade(grades.case);
                      setEditRightSideGrade(grades.rightSide);
                      setEditLeftSideGrade(grades.leftSide);
                      setEditTopSideGrade(grades.topSide);
                      setEditBottomSideGrade(grades.bottomSide);
                      setShowGradeEditor(true);
                    }}
                  >
                    <Edit3 className="h-3 w-3 mr-1" />
                    Modifier
                  </Button>
                )}
              </div>
              <CardDescription>
                {showGradeEditor 
                  ? 'Modifiez les grades pour recalculer le prix automatiquement' 
                  : 'Grades actuels attribués par l\'analyse IA'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(() => {
                const gradeColor = (g: string | null) => {
                  if (!g) return 'text-muted-foreground';
                  if (g === 'A' || g === 'A+') return 'text-green-600';
                  if (g === 'B') return 'text-yellow-600';
                  if (g === 'C') return 'text-orange-600';
                  return 'text-red-600';
                };
                const grades = getEffectiveGrades();
                const sideGrades = [
                  { label: 'Côté Droit', value: grades.rightSide },
                  { label: 'Côté Gauche', value: grades.leftSide },
                  { label: 'Côté Haut', value: grades.topSide },
                  { label: 'Côté Bas', value: grades.bottomSide },
                ];
                const hasSideGrades = sideGrades.some(s => s.value);

                const GradeSelect = ({ value, onChange, label }: { value: string | null; onChange: (v: string) => void; label: string }) => (
                  <div>
                    <label className="text-xs font-medium mb-1 block">{label}</label>
                    <Select value={value || '__none__'} onValueChange={(v) => onChange(v === '__none__' ? '' : v)}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">—</SelectItem>
                        <SelectItem value="A+">A+</SelectItem>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                );

                return !showGradeEditor ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-muted rounded-lg text-center">
                        <div className="text-xs font-medium text-muted-foreground mb-1">Écran</div>
                        <div className={`text-2xl font-bold ${gradeColor(grades.screen)}`}>{grades.screen}</div>
                      </div>
                      <div className="p-3 bg-muted rounded-lg text-center">
                        <div className="text-xs font-medium text-muted-foreground mb-1">Coque</div>
                        <div className={`text-2xl font-bold ${gradeColor(grades.case)}`}>{grades.case}</div>
                      </div>
                    </div>
                    {hasSideGrades && (
                      <div className="grid grid-cols-4 gap-2">
                        {sideGrades.map((side) => (
                          <div key={side.label} className="p-2 bg-muted/60 rounded-lg text-center">
                            <div className="text-[10px] font-medium text-muted-foreground mb-0.5">{side.label}</div>
                            <div className={`text-lg font-bold ${gradeColor(side.value)}`}>{side.value || '—'}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <GradeSelect label="Écran" value={editScreenGrade} onChange={setEditScreenGrade} />
                      <GradeSelect label="Coque" value={editCaseGrade} onChange={setEditCaseGrade} />
                    </div>
                    {hasSideGrades && (
                      <div className="grid grid-cols-2 gap-3">
                        <GradeSelect label="Côté Droit" value={editRightSideGrade} onChange={setEditRightSideGrade} />
                        <GradeSelect label="Côté Gauche" value={editLeftSideGrade} onChange={setEditLeftSideGrade} />
                        <GradeSelect label="Côté Haut" value={editTopSideGrade} onChange={setEditTopSideGrade} />
                        <GradeSelect label="Côté Bas" value={editBottomSideGrade} onChange={setEditBottomSideGrade} />
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setShowGradeEditor(false)}
                        className="flex-1"
                      >
                        Annuler
                      </Button>
                      <Button
                        onClick={handleUpdateGrades}
                        disabled={updateGradesMutation.isPending}
                        className="flex-1"
                      >
                        {updateGradesMutation.isPending ? (
                          <>
                            <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                            Recalcul...
                          </>
                        ) : (
                          'Appliquer et recalculer'
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })()}
              {(estimation.pricingFactors as any)?.adminGradeOverride && (
                <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-700">
                  Grades modifiés par {(estimation.pricingFactors as any).adminGradeOverride.overriddenBy} le{' '}
                  {new Date((estimation.pricingFactors as any).adminGradeOverride.overriddenAt).toLocaleDateString('fr-FR')}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Photos cosmétiques */}
          {estimation.cosmeticMedia && (estimation.cosmeticMedia as any[]).length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Photos cosmétiques ({(estimation.cosmeticMedia as any[]).length})</CardTitle>
                <CardDescription>Photos prises lors de l'évaluation avec les résultats d'analyse IA</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(estimation.cosmeticMedia as any[]).map((media: any, index: number) => (
                    <div key={index} className="border rounded-lg overflow-hidden">
                      <div className="relative">
                        <img
                          src={media.photoUrl}
                          alt={media.label}
                          className="w-full h-48 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => window.open(media.photoUrl, '_blank')}
                        />
                        {media.grade && (
                          <Badge className={`absolute top-2 right-2 ${
                            media.grade === 'A' || media.grade === 'A+' ? 'bg-green-600' :
                            media.grade === 'B' ? 'bg-yellow-600' :
                            media.grade === 'C' ? 'bg-orange-600' : 'bg-red-600'
                          } text-white`}>
                            Grade {media.grade}
                          </Badge>
                        )}
                      </div>
                      <div className="p-3 space-y-2">
                        <div className="font-medium text-sm">{media.label}</div>
                        {media.analysisResult && (
                          <div className="space-y-1">
                            {media.analysisResult.grade_justification && (
                              <p className="text-xs text-muted-foreground leading-relaxed">
                                {media.analysisResult.grade_justification}
                              </p>
                            )}
                            {media.analysisResult.prominent_scratches?.length > 0 && (
                              <div className="mt-1">
                                <span className="text-xs font-medium text-red-600">
                                  {media.analysisResult.prominent_scratches.length} rayure(s) détectée(s)
                                </span>
                              </div>
                            )}
                            {media.analysisResult.screen_cracks_present && (
                              <div className="text-xs font-medium text-red-700 bg-red-50 px-2 py-1 rounded">
                                Fissures détectées
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : estimation.photoUrl ? (
            <Card>
              <CardHeader>
                <CardTitle>Photo de l'appareil</CardTitle>
              </CardHeader>
              <CardContent>
                <img 
                  src={estimation.photoUrl} 
                  alt="Appareil" 
                  className="w-full rounded-lg border"
                />
              </CardContent>
            </Card>
          ) : null}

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
            <Card className={`border-2 ${hasUnsavedGradeChanges ? 'border-blue-200 bg-blue-50' : 'border-green-200 bg-green-50'}`}>
              <CardHeader>
                <CardTitle className={hasUnsavedGradeChanges ? 'text-blue-800' : 'text-green-800'}>
                  Actions de validation
                </CardTitle>
                <CardDescription>
                  {hasUnsavedGradeChanges
                    ? 'Des grades ont été modifiés — envoyez le nouveau prix'
                    : 'Choisissez une action pour cette estimation'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {hasUnsavedGradeChanges ? (
                  <>
                    <Button
                      onClick={handleValidateWithNewGrades}
                      disabled={validateWithNewGradesMutation.isPending}
                      className="w-full bg-blue-600 hover:bg-blue-700"
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {validateWithNewGradesMutation.isPending ? 'Envoi...' : 'Envoyer nouveau prix et valider'}
                    </Button>
                    <div className="text-xs text-blue-700 bg-blue-100 rounded p-2">
                      Les grades modifiés seront appliqués, le prix recalculé, puis l'estimation validée en une seule action.
                    </div>
                    <Button
                      variant="outline"
                      onClick={handleValidate}
                      disabled={validateMutation.isPending}
                      className="w-full border-green-400 text-green-700 hover:bg-green-50"
                      data-testid="button-validate"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      {validateMutation.isPending ? 'Validation...' : 'Valider sans changer le grade'}
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={handleValidate}
                    disabled={validateMutation.isPending}
                    className="w-full bg-green-600 hover:bg-green-700"
                    data-testid="button-validate"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    {validateMutation.isPending ? 'Validation...' : 'Valider l\'estimation'}
                  </Button>
                )}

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
