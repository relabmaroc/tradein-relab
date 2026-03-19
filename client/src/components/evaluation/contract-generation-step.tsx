import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import ChatSupportModal from "@/components/chat/chat-support-modal";
import { useUserCurrency } from "@/hooks/use-user-currency";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { BuyerProfile } from "@shared/schema";
import { SignaturePad } from "@/components/signature/signature-pad";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  FileText, 
  Building2, 
  User, 
  Smartphone, 
  Euro,
  Settings,
  Download,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Edit,
  Eye,
  FileSignature,
  Loader2,
  ExternalLink,
  CreditCard,
  XCircle
} from "lucide-react";

interface ContractGenerationStepProps {
  tradeInData: any;
  onComplete: () => void;
  isPriceConditional?: boolean;
  skippedCosmeticSteps?: string[];
  skippedFunctionalTests?: string[];
  onRedoSkippedSteps?: () => void;
}

interface TradeInForContract {
  id: number;
  deviceType: string;
  deviceModel: string;
  serialNumber?: string;
  evaluationValue?: number;
  customerInfo?: any;
  status: string;
  signature?: string;
  documentUrl?: string;
}

export default function ContractGenerationStep({ 
  tradeInData, 
  onComplete,
  isPriceConditional = false,
  skippedCosmeticSteps = [],
  skippedFunctionalTests = [],
  onRedoSkippedSteps
}: ContractGenerationStepProps) {
  const { toast } = useToast();
  const { currency } = useUserCurrency();
  const [currentState, setCurrentState] = useState<'signature' | 'generation' | 'completed' | 'rejected'>('signature');
  const [contractUrl, setContractUrl] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [showRejectionForm, setShowRejectionForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showSupportChat, setShowSupportChat] = useState(false);

  // Récupérer le profil acheteur (Refurb Tech — hardcodé)
  const { data: buyerProfileData, isLoading: isBuyerProfileLoading, error: buyerProfileError } = useQuery<{buyerProfile: BuyerProfile | null}>({
    queryKey: ['/api/user/profile/buyer'],
    retry: 1
  });

  // Récupérer les codes vendeur (codes POS propres au commercial, distincts de l'acheteur)
  const { data: posCodesData } = useQuery<{ posSellerCode: string | null; storeCode: string | null }>({
    queryKey: ['/api/user/pos-codes'],
    retry: 1
  });

  // Recharger les vraies données du trade-in si un ID est disponible
  const tradeInId = tradeInData.tradeInId;
  const { data: reloadedTradeInData, isLoading: isTradeInLoading, refetch } = useQuery({
    queryKey: ['/api/trade-ins', tradeInId],
    enabled: !!tradeInId && tradeInId !== 99999,
    retry: 1,
    staleTime: 0,
    refetchOnMount: true
  });

  // Forcer le refetch au montage pour s'assurer que les données clientInfo sont chargées
  useEffect(() => {
    if (tradeInId && tradeInId !== 99999) {
      refetch();
    }
  }, []);

  // Construire l'objet selectedTradeIn en utilisant les vraies données chargées ou les données du parent
  const selectedTradeIn: TradeInForContract = {
    id: tradeInId || 99999,
    deviceType: reloadedTradeInData?.deviceType || tradeInData.deviceInfo?.deviceType || 'Apple',
    deviceModel: reloadedTradeInData?.deviceModel || tradeInData.deviceInfo?.deviceModel || 'iPhone 13 Pro',
    serialNumber: reloadedTradeInData?.serialNumber || tradeInData.deviceInfo?.serialNumber || 'DEMO12345XYZ',
    evaluationValue: reloadedTradeInData?.evaluationValue || tradeInData.evaluationValue || 545,
    customerInfo: reloadedTradeInData?.customerInfo || tradeInData.customerInfo || {
      firstName: 'Jean',
      lastName: 'Dupont',
      address: {
        line1: '123 Rue de la République',
        postalCode: '75001',
        city: 'Paris',
        country: 'France'
      },
      idNumber: 'AB123456'
    },
    status: reloadedTradeInData?.status || 'pending',
    signature: reloadedTradeInData?.signature || tradeInData.signature,
    documentUrl: reloadedTradeInData?.documentUrl || tradeInData.documentUrl
  };

  const buyerProfile = buyerProfileData?.buyerProfile;

  // Mutation pour créer le trade-in s'il n'existe pas
  const createTradeInMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/trade-ins', data);
      return response.json();
    },
    onSuccess: (data) => {
      // Mettre à jour l'ID du trade-in
      selectedTradeIn.id = data.id;
      // Invalider le cache des crédits pour mettre à jour l'affichage
      // Maintenant générer le contrat avec le vrai ID
      generateContractAfterCreation.mutate();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la création du trade-in",
        variant: "destructive",
      });
    }
  });

  // Mutation pour générer le contrat après création du trade-in
  const generateContractAfterCreation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/trade-ins/${selectedTradeIn.id}/contract`);
      // La réponse est un fichier PDF binaire, créer une blob URL
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      return { contractUrl: blobUrl };
    },
    onSuccess: (data: any) => {
      console.log('Contract generated successfully:', data.contractUrl);
      setContractUrl(data.contractUrl);
      setCurrentState('signature');
      toast({
        title: "Contrat généré",
        description: "Le contrat a été généré avec succès",
      });
    },
    onError: (error: any) => {
      console.error('Error generating contract:', error);
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la génération du contrat",
        variant: "destructive",
      });
    }
  });

  // Mutation pour générer le contrat (directement si trade-in existe déjà)
  const generateContractMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/trade-ins/${selectedTradeIn.id}/contract`);
      // La réponse est un fichier PDF binaire, créer une blob URL
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      return { contractUrl: blobUrl };
    },
    onSuccess: (data: any) => {
      console.log('Contract generated successfully:', data.contractUrl);
      setContractUrl(data.contractUrl);
      // Si une signature existe, on va à 'completed' (génération du contrat final)
      // Sinon, on va à 'signature' (première génération du contrat pour signature)
      if (signature) {
        setCurrentState('completed');
        toast({
          title: "Contrat final généré",
          description: "Votre contrat a été généré avec succès. Vous pouvez maintenant finaliser.",
        });
      } else {
        setCurrentState('signature');
        toast({
          title: "Contrat généré",
          description: "Le contrat a été généré avec succès. Veuillez le signer.",
        });
      }
    },
    onError: (error: any) => {
      console.error('Error generating contract:', error);
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la génération du contrat",
        variant: "destructive",
      });
    }
  });

  // Mutation pour signer le contrat
  const signContractMutation = useMutation({
    mutationFn: (signatureData: string) => apiRequest('POST', `/api/trade-ins/${selectedTradeIn.id}/contract/sign`, { signature: signatureData }),
    onSuccess: () => {
      setCurrentState('generation');
      setShowSupportChat(true);
      toast({
        title: "Contrat signé",
        description: "Le contrat a été signé avec succès. Générez maintenant le contrat final.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la signature du contrat",
        variant: "destructive",
      });
    }
  });

  // Mutation pour enregistrer le refus avec motif
  const rejectOfferMutation = useMutation({
    mutationFn: async (reason: string) => {
      const response = await apiRequest('PATCH', `/api/trade-ins/${selectedTradeIn.id}/rejection-reason`, { rejectionReason: reason });
      return response.json();
    },
    onSuccess: () => {
      setCurrentState('rejected');
      setShowRejectionForm(false);
      toast({
        title: "Refus enregistré",
        description: "Le motif de refus a été enregistré. Le dossier est maintenant classé comme rejeté.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins', selectedTradeIn.id] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'enregistrement du refus",
        variant: "destructive",
      });
    }
  });

  // Déterminer l'état initial basé sur les données disponibles
  useEffect(() => {
    // Ne pas initialiser automatiquement si le prix est conditionnel
    if (isPriceConditional) {
      return;
    }
    
    if (!isBuyerProfileLoading) {
      if (!signature && !selectedTradeIn.signature) {
        setCurrentState('signature');
        // Générer le contrat automatiquement pour la signature (invisible pour l'utilisateur)
        if (!contractUrl && !selectedTradeIn.documentUrl) {
          if (tradeInData.tradeInId && tradeInData.tradeInId !== 99999) {
            refetch().then(() => {
              generateContractMutation.mutate();
            }).catch(() => {
              // Silently fail, user can try manually
            });
          }
        } else {
          setContractUrl(selectedTradeIn.documentUrl || contractUrl);
        }
      } else if (signature || selectedTradeIn.signature) {
        setCurrentState('generation');
        setContractUrl(selectedTradeIn.documentUrl || contractUrl);
        setSignature(selectedTradeIn.signature || signature);
      }
    }
  }, [buyerProfile, isBuyerProfileLoading, isPriceConditional]);


  const handleGenerateContract = async () => {
    // Bloquer si le prix est conditionnel - vérification directe sur les arrays pour éviter race conditions
    const hasSkippedSteps = skippedCosmeticSteps.length > 0 || skippedFunctionalTests.length > 0;
    if (hasSkippedSteps || isPriceConditional) {
      toast({
        title: "Action bloquée",
        description: "Vous devez d'abord valider l'état réel pour obtenir le prix final",
        variant: "destructive"
      });
      return;
    }
    
    if (!buyerProfile) {
      toast({
        title: "Profil manquant",
        description: "Veuillez configurer votre profil d'entreprise avant de générer le contrat",
        variant: "destructive"
      });
      return;
    }

    // Si le trade-in n'a pas d'ID valide (utilise l'ID fictif 99999), le créer d'abord
    if (!tradeInData.tradeInId || tradeInData.tradeInId === 99999 || selectedTradeIn.id === 99999) {
      // Vérifier que les informations client sont présentes
      const customerInfo = tradeInData.customerInfo || selectedTradeIn.customerInfo;
      
      if (!customerInfo || !customerInfo.firstName || !customerInfo.lastName) {
        toast({
          title: "Informations client manquantes",
          description: "Veuillez d'abord remplir les informations client à l'étape 5",
          variant: "destructive"
        });
        return;
      }

      const tradeInPayload = {
        deviceType: tradeInData.deviceInfo?.deviceType || 'iPhone',
        deviceModel: tradeInData.deviceInfo?.deviceModel || 'iPhone 13 Pro',
        serialNumber: tradeInData.deviceInfo?.serialNumber || 'DEMO12345XYZ',
        evaluationValue: tradeInData.evaluationValue || 545,
        customerInfo: customerInfo,
        status: 'pending',
        processingMode: 'admin_validation'
      };
      
      createTradeInMutation.mutate(tradeInPayload);
    } else {
      // Le trade-in existe - recharger les vraies données de la base avant de générer
      refetch().then(() => {
        // Une fois les données recharges, générer le contrat
        generateContractMutation.mutate();
      }).catch(error => {
        toast({
          title: "Erreur",
          description: "Impossible de charger les données du trade-in",
          variant: "destructive"
        });
      });
    }
  };

  const handleSignature = (signatureData: string) => {
    // Bloquer si le prix est conditionnel - vérification directe sur les arrays pour éviter race conditions
    const hasSkippedSteps = skippedCosmeticSteps.length > 0 || skippedFunctionalTests.length > 0;
    if (hasSkippedSteps || isPriceConditional) {
      toast({
        title: "Action bloquée",
        description: "Vous devez d'abord valider l'état réel pour obtenir le prix final",
        variant: "destructive"
      });
      return;
    }
    
    setSignature(signatureData);
    signContractMutation.mutate(signatureData);
  };

  const handleDownloadContract = () => {
    if (contractUrl) {
      window.open(contractUrl, '_blank');
    }
  };

  // Rendu du résumé contractuel
  const renderContractSummary = () => {
    // Préférer TOUJOURS les vraies données rechargées de la base, ne jamais utiliser les mocks
    const displayedCustomerInfo = reloadedTradeInData?.customerInfo;
    
    console.log(`[ContractSummary] reloadedTradeInData:`, reloadedTradeInData);
    console.log(`[ContractSummary] displayedCustomerInfo:`, displayedCustomerInfo);
    
    return (
    <Card className="mb-6" data-testid="contract-summary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Résumé du contrat
        </CardTitle>
        <CardDescription>
          Vérifiez les informations avant de générer le contrat de rachat
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Informations vendeur */}
        <div>
          <h4 className="flex items-center gap-2 font-semibold mb-3">
            <User className="h-4 w-4" />
            Vendeur
          </h4>
          {isTradeInLoading ? (
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg text-gray-600 dark:text-gray-400">
              Chargement des données...
            </div>
          ) : displayedCustomerInfo ? (
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-2">
              <p><span className="font-medium">Nom :</span> {displayedCustomerInfo.firstName} {displayedCustomerInfo.lastName}</p>
              <p><span className="font-medium">Adresse :</span> {displayedCustomerInfo.address?.line1}</p>
              <p><span className="font-medium">Ville :</span> {displayedCustomerInfo.address?.postalCode} {displayedCustomerInfo.address?.city}</p>
              <p><span className="font-medium">Pièce d'identité :</span> {displayedCustomerInfo.idNumber}</p>
            </div>
          ) : (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
              <p className="text-yellow-800 dark:text-yellow-200">Données du vendeur non disponibles</p>
            </div>
          )}
        </div>

        {/* Informations acheteur */}
        <div>
          <h4 className="flex items-center gap-2 font-semibold mb-3">
            <Building2 className="h-4 w-4" />
            Acheteur
          </h4>
          {buyerProfile ? (
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-2">
              <p><span className="font-medium">Entreprise :</span> {buyerProfile.companyName}</p>
              <p><span className="font-medium">ICE :</span> {buyerProfile.ice}</p>
              <p><span className="font-medium">Adresse :</span> {buyerProfile.address?.line1}</p>
              <p><span className="font-medium">Ville :</span> {buyerProfile.address?.postalCode} {buyerProfile.address?.city}</p>
              {buyerProfile.signerName && (
                <p><span className="font-medium">Signataire :</span> {buyerProfile.signerName} ({buyerProfile.signerTitle})</p>
              )}
            </div>
          ) : (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
              <p className="text-yellow-800 dark:text-yellow-200">Profil d'entreprise non configuré</p>
            </div>
          )}
        </div>

        {/* Informations appareil */}
        <div>
          <h4 className="flex items-center gap-2 font-semibold mb-3">
            <Smartphone className="h-4 w-4" />
            Appareil
          </h4>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-2">
            <p><span className="font-medium">Modèle :</span> {selectedTradeIn.deviceType} {selectedTradeIn.deviceModel}</p>
            {selectedTradeIn.serialNumber && (
              <p><span className="font-medium">Numéro de série :</span> {selectedTradeIn.serialNumber}</p>
            )}
          </div>
        </div>

        {/* Prix d'évaluation */}
        <div>
          <h4 className="flex items-center gap-2 font-semibold mb-3">
            <Euro className="h-4 w-4" />
            Évaluation
          </h4>
          <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
            <p className="text-2xl font-bold text-green-800 dark:text-green-200">
              {selectedTradeIn.evaluationValue?.toFixed(2)} {currency}
            </p>
            <p className="text-sm text-green-600 dark:text-green-300">Prix de rachat proposé</p>
          </div>
        </div>

        {/* Modalités de paiement */}
        {(displayedCustomerInfo?.rib ||
          displayedCustomerInfo?.orangeMoneyNumber ||
          posCodesData?.posSellerCode ||
          posCodesData?.storeCode) && (
          <div>
            <h4 className="flex items-center gap-2 font-semibold mb-3">
              <CreditCard className="h-4 w-4" />
              Modalités de paiement
            </h4>
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-2">
              {displayedCustomerInfo?.rib && (
                <p><span className="font-medium">RIB :</span> {displayedCustomerInfo.rib}</p>
              )}
              {displayedCustomerInfo?.orangeMoneyNumber && (
                <p><span className="font-medium">Orange Money :</span> {displayedCustomerInfo.orangeMoneyNumber}</p>
              )}
              {posCodesData?.posSellerCode && (
                <p><span className="font-medium">Code vendeur POS :</span> {posCodesData.posSellerCode}</p>
              )}
              {posCodesData?.storeCode && (
                <p><span className="font-medium">Code magasin :</span> {posCodesData.storeCode}</p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
  };

  // Rendu du message de profil manquant
  const renderMissingProfile = () => (
    <Card data-testid="missing-buyer-profile" className="border-orange-200 dark:border-orange-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-orange-800 dark:text-orange-200">
          <AlertCircle className="h-5 w-5" />
          Profil d'entreprise requis
        </CardTitle>
        <CardDescription>
          Le profil acheteur de votre boutique n'est pas encore configuré
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center space-y-4">
        <div className="mx-auto w-16 h-16 bg-orange-100 dark:bg-orange-900/20 rounded-full flex items-center justify-center">
          <Building2 className="h-8 w-8 text-orange-600 dark:text-orange-400" />
        </div>
        <div>
          <p className="text-orange-800 dark:text-orange-200 font-medium">
            Profil d'entreprise non configuré
          </p>
          <p className="text-orange-600 dark:text-orange-400 text-sm mt-1">
            Contactez votre administrateur pour configurer le profil acheteur de votre boutique (raison sociale, ICE, adresse)
          </p>
        </div>
      </CardContent>
    </Card>
  );

  // Rendu de la génération du contrat final
  const renderFinalGeneration = () => {
    if (!buyerProfile) {
      return renderMissingProfile();
    }

    return (
      <Card data-testid="contract-generation">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Génération du contrat final
          </CardTitle>
          <CardDescription>
            Générez le contrat de rachat signé au format PDF
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <div className="flex justify-center">
            <Button 
              size="lg" 
              onClick={handleGenerateContract}
              disabled={generateContractMutation.isPending || createTradeInMutation.isPending || generateContractAfterCreation.isPending || !buyerProfile}
              data-testid="button-generate-final-contract"
            >
              {(generateContractMutation.isPending || createTradeInMutation.isPending || generateContractAfterCreation.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Génération en cours...
                </>
              ) : (
                <>
                  <FileText className="mr-2 h-5 w-5" />
                  Générer le contrat final
                </>
              )}
            </Button>
          </div>
          
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p>✓ Contrat signé avec succès</p>
            <p>✓ Profil d'entreprise configuré ({buyerProfile.companyName})</p>
            <p>✓ Prêt pour génération du PDF</p>
          </div>
        </CardContent>
      </Card>
    );
  };

  // Rendu de la signature électronique
  const renderSignature = () => (
    <div className="space-y-6" data-testid="signature-section">
      {/* Prévisualisation du contrat */}
      {contractUrl && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Contrat à signer
            </CardTitle>
            <CardDescription>
              Consultez le contrat avant de le signer
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center space-x-4">
              <Button variant="outline" onClick={handleDownloadContract} data-testid="button-download-contract">
                <Download className="mr-2 h-4 w-4" />
                Télécharger le contrat
              </Button>
              {contractUrl && (
                <Button variant="outline" onClick={() => window.open(contractUrl, '_blank')} data-testid="button-preview-contract">
                  <Eye className="mr-2 h-4 w-4" />
                  Prévisualiser
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Signature électronique */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Signature électronique
          </CardTitle>
          <CardDescription>
            Signez électroniquement le contrat
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignaturePad
            title="Signature du vendeur"
            description="En signant, vous acceptez les termes du contrat de rachat"
            onSave={handleSignature}
            data-testid="signature-pad"
          />
          {signContractMutation.isPending && (
            <div className="mt-4 text-center">
              <Loader2 className="inline mr-2 h-4 w-4 animate-spin" />
              Signature en cours...
            </div>
          )}
        </CardContent>
      </Card>

      {/* Refus de l'offre */}
      <Card className="border-red-100 dark:border-red-900">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-red-700 dark:text-red-400">
            <XCircle className="h-4 w-4" />
            Le client refuse l'offre ?
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!showRejectionForm ? (
            <Button
              variant="outline"
              className="border-red-300 text-red-600 hover:bg-red-50"
              onClick={() => setShowRejectionForm(true)}
              data-testid="button-refuse-offer"
            >
              <XCircle className="mr-2 h-4 w-4" />
              Enregistrer le refus du client
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Sélectionnez le motif du refus :</p>
              <Select
                value={rejectionReason}
                onValueChange={setRejectionReason}
                data-testid="select-rejection-reason"
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="-- Choisir un motif --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="price_too_low">Prix trop bas</SelectItem>
                  <SelectItem value="changed_mind">Changement d'avis</SelectItem>
                  <SelectItem value="device_not_available">Appareil non disponible</SelectItem>
                  <SelectItem value="other">Autre</SelectItem>
                </SelectContent>
              </Select>
              {showRejectionForm && !rejectionReason && (
                <p className="text-xs text-red-500">Veuillez sélectionner un motif de refus.</p>
              )}
              <div className="flex items-center gap-3">
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (!rejectionReason) {
                      toast({ title: "Motif requis", description: "Veuillez sélectionner un motif de refus.", variant: "destructive" });
                      return;
                    }
                    rejectOfferMutation.mutate(rejectionReason);
                  }}
                  disabled={rejectOfferMutation.isPending}
                  data-testid="button-confirm-rejection"
                >
                  {rejectOfferMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <XCircle className="mr-2 h-4 w-4" />
                  )}
                  Confirmer le refus
                </Button>
                <Button
                  variant="outline"
                  onClick={() => { setShowRejectionForm(false); setRejectionReason(''); }}
                >
                  Annuler
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  // Rendu du refus enregistré
  const renderRejected = () => (
    <Card className="border-red-200">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-red-600">
          <XCircle className="h-5 w-5" />
          Offre refusée
        </CardTitle>
        <CardDescription>
          Le client a refusé l'offre de rachat. Le dossier est classé comme rejeté.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center space-y-4">
        <div className="text-red-500">
          <XCircle className="h-16 w-16 mx-auto mb-4" />
          <p className="text-lg font-medium">Refus enregistré</p>
          <p className="text-sm text-gray-500 mt-1">Le dossier de reprise a été marqué comme rejeté.</p>
        </div>
        <Button onClick={onComplete} variant="outline" data-testid="button-finalize-rejected">
          Fermer et retourner au tableau de bord
        </Button>
      </CardContent>
    </Card>
  );

  // Rendu de la finalisation
  const renderCompleted = () => (
    <Card data-testid="contract-completed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-green-600">
          <CheckCircle className="h-5 w-5" />
          Contrat généré avec succès
        </CardTitle>
        <CardDescription>
          Votre contrat a été généré et est prêt à être téléchargé
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center space-y-4">
        <div className="text-green-600 dark:text-green-400">
          <CheckCircle className="h-16 w-16 mx-auto mb-4" />
          <p className="text-lg font-medium">Contrat finalisé !</p>
          <p className="text-sm">Votre contrat a été généré et signé avec succès.</p>
        </div>
        
        <div className="flex justify-center space-x-4">
          {contractUrl && (
            <Button variant="outline" onClick={handleDownloadContract} data-testid="button-download-final-contract">
              <Download className="mr-2 h-4 w-4" />
              Télécharger le contrat signé
            </Button>
          )}
          <Button onClick={onComplete} data-testid="button-finalize-process" className="bg-green-600 hover:bg-green-700">
            Finaliser et terminer
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  if (isBuyerProfileLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Chargement du profil...</span>
      </div>
    );
  }

  if (buyerProfileError) {
    return (
      <Card>
        <CardContent className="text-center py-8">
          <AlertCircle className="h-16 w-16 mx-auto text-red-500 mb-4" />
          <p className="text-red-600">Erreur lors du chargement du profil d'entreprise</p>
          <Button 
            variant="outline" 
            className="mt-4" 
            onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/user/profile/buyer'] })}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Préparation du blocage si le prix est conditionnel
  const allSkippedSteps = [...skippedCosmeticSteps, ...skippedFunctionalTests];
  const hasExistingContract = selectedTradeIn.documentUrl || contractUrl;
  const hasExistingSignature = selectedTradeIn.signature || signature;

  return (
    <div className="max-w-4xl mx-auto space-y-6" data-testid="contract-generation-step">
      {/* Résumé contractuel toujours affiché */}
      {renderContractSummary()}
      
      {/* Avertissement de prix conditionnel - affiché au-dessus du workflow si étapes ignorées */}
      {isPriceConditional && (
        <Card className="border-amber-300 border-2">
          <CardHeader className="bg-amber-50">
            <CardTitle className="flex items-center text-amber-800">
              <AlertCircle className="h-6 w-6 mr-2 text-amber-600" />
              Actions bloquées - Prix conditionnel
            </CardTitle>
            <CardDescription className="text-amber-700">
              Le prix affiché est sous condition d'état parfait. Vous devez valider l'état réel avant de pouvoir signer ou générer un nouveau contrat.
            </CardDescription>
          </CardHeader>
          <CardContent className="py-4">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
              <h4 className="font-semibold text-amber-800 mb-2 text-sm">⚠️ Étapes à valider :</h4>
              <ul className="space-y-1">
                {skippedCosmeticSteps.map((step, i) => (
                  <li key={`cosmetic-${i}`} className="flex items-center text-amber-700 text-sm">
                    <span className="w-2 h-2 bg-amber-500 rounded-full mr-2"></span>
                    📸 {step} (cosmétique)
                  </li>
                ))}
                {skippedFunctionalTests.map((test, i) => (
                  <li key={`functional-${i}`} className="flex items-center text-amber-700 text-sm">
                    <span className="w-2 h-2 bg-amber-500 rounded-full mr-2"></span>
                    🔧 {test} (fonctionnel)
                  </li>
                ))}
              </ul>
            </div>
            
            {onRedoSkippedSteps && (
              <Button 
                onClick={onRedoSkippedSteps}
                className="bg-amber-600 hover:bg-amber-700 text-white w-full"
                data-testid="button-redo-skipped-for-contract"
              >
                🔄 Valider l'état réel - {allSkippedSteps.length} étape(s) à compléter
              </Button>
            )}
          </CardContent>
        </Card>
      )}
      
      {/* États de progression - visible seulement si le prix n'est pas conditionnel */}
      {!isPriceConditional && (
        <>
          <div className="flex justify-center mb-6">
            <div className="flex items-center space-x-4">
              <Badge variant={currentState === 'signature' ? 'default' : currentState === 'generation' || currentState === 'completed' || currentState === 'rejected' ? 'secondary' : 'outline'}>
                1. Signature
              </Badge>
              {currentState !== 'rejected' ? (
                <>
                  <Badge variant={currentState === 'generation' ? 'default' : currentState === 'completed' ? 'secondary' : 'outline'}>
                    2. Génération
                  </Badge>
                  <Badge variant={currentState === 'completed' ? 'default' : 'outline'}>
                    3. Finalisé
                  </Badge>
                </>
              ) : (
                <Badge variant="destructive">
                  Refusé
                </Badge>
              )}
            </div>
          </div>

          {/* Contenu selon l'état */}
          {currentState === 'signature' && renderSignature()}
          {currentState === 'generation' && renderFinalGeneration()}
          {currentState === 'completed' && renderCompleted()}
          {currentState === 'rejected' && renderRejected()}
        </>
      )}
      
      {/* Affichage des artefacts existants même si le prix est conditionnel */}
      {isPriceConditional && hasExistingContract && (
        <Card className="border-gray-200">
          <CardHeader>
            <CardTitle className="text-gray-600 text-sm">Contrat existant (lecture seule)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-gray-600">
                <FileText className="h-5 w-5 mr-2" />
                <span className="text-sm">Un contrat a été généré précédemment</span>
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => window.open(contractUrl || selectedTradeIn.documentUrl, '_blank')}
                data-testid="button-view-existing-contract"
              >
                <Eye className="h-4 w-4 mr-1" />
                Consulter
              </Button>
            </div>
            {hasExistingSignature && (
              <div className="flex items-center text-green-600 mt-2 text-sm">
                <CheckCircle className="h-4 w-4 mr-2" />
                Contrat signé
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Popup chat Slack automatique après signature du contrat */}
      <ChatSupportModal
        isOpen={showSupportChat}
        onClose={() => setShowSupportChat(false)}
      />
    </div>
  );
}