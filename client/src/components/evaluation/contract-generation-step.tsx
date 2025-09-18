import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buyerProfileInsertSchema, BuyerProfileInsert, BuyerProfile } from "@shared/schema";
import { SignaturePad } from "@/components/signature/signature-pad";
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
  Loader2
} from "lucide-react";

interface ContractGenerationStepProps {
  tradeInData: any;
  onComplete: () => void;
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

export default function ContractGenerationStep({ tradeInData, onComplete }: ContractGenerationStepProps) {
  const { toast } = useToast();
  const [currentState, setCurrentState] = useState<'configuration' | 'generation' | 'signature' | 'completed'>('configuration');
  const [showBuyerProfileModal, setShowBuyerProfileModal] = useState(false);
  const [contractUrl, setContractUrl] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);

  // Mock trade-in pour la démo - remplacer par les vraies données
  const selectedTradeIn: TradeInForContract = {
    id: tradeInData.tradeInId || 99999,
    deviceType: tradeInData.deviceInfo?.deviceType || 'Apple',
    deviceModel: tradeInData.deviceInfo?.deviceModel || 'iPhone 13 Pro',
    serialNumber: tradeInData.deviceInfo?.serialNumber || 'DEMO12345XYZ',
    evaluationValue: tradeInData.evaluationValue || 545,
    customerInfo: tradeInData.customerInfo || {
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
    status: 'pending',
    signature: tradeInData.signature,
    documentUrl: tradeInData.documentUrl
  };

  // Récupérer le profil acheteur
  const { data: buyerProfile, isLoading: isBuyerProfileLoading, error: buyerProfileError } = useQuery<BuyerProfile>({
    queryKey: ['/api/user/profile/buyer'],
    retry: 1
  });

  // Formulaire pour le profil acheteur
  const buyerProfileForm = useForm<BuyerProfileInsert>({
    resolver: zodResolver(buyerProfileInsertSchema),
    defaultValues: {
      companyName: '',
      address: {
        line1: '',
        line2: '',
        postalCode: '',
        city: '',
        country: 'France'
      },
      ice: '',
      signerName: '',
      signerTitle: ''
    }
  });

  // Mutation pour sauvegarder le profil acheteur
  const saveBuyerProfileMutation = useMutation({
    mutationFn: (data: BuyerProfileInsert) => apiRequest('PUT', '/api/user/profile/buyer', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/profile/buyer'] });
      setShowBuyerProfileModal(false);
      toast({
        title: "Profil sauvegardé",
        description: "Votre profil d'entreprise a été enregistré avec succès",
      });
      setCurrentState('generation');
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la sauvegarde du profil",
        variant: "destructive",
      });
    }
  });

  // Mutation pour générer le contrat
  const generateContractMutation = useMutation({
    mutationFn: () => apiRequest('POST', `/api/trade-ins/${selectedTradeIn.id}/contract`),
    onSuccess: (data: any) => {
      setContractUrl(data.contractUrl);
      setCurrentState('signature');
      toast({
        title: "Contrat généré",
        description: "Le contrat a été généré avec succès",
      });
    },
    onError: (error: any) => {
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
      setCurrentState('completed');
      toast({
        title: "Contrat signé",
        description: "Le contrat a été signé avec succès",
      });
      setTimeout(() => {
        onComplete();
      }, 2000);
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la signature du contrat",
        variant: "destructive",
      });
    }
  });

  // Déterminer l'état initial basé sur les données disponibles
  useEffect(() => {
    if (!isBuyerProfileLoading) {
      if (!buyerProfile) {
        setCurrentState('configuration');
        // Ouvrir automatiquement la modal de configuration
        setShowBuyerProfileModal(true);
      } else if (!contractUrl && !selectedTradeIn.documentUrl) {
        setCurrentState('generation');
      } else if (!signature && !selectedTradeIn.signature) {
        setCurrentState('signature');
        setContractUrl(selectedTradeIn.documentUrl || contractUrl);
      } else {
        setCurrentState('completed');
        setContractUrl(selectedTradeIn.documentUrl || contractUrl);
        setSignature(selectedTradeIn.signature || signature);
      }
    }
  }, [buyerProfile, isBuyerProfileLoading, contractUrl, signature, selectedTradeIn]);

  const handleSaveBuyerProfile = (data: BuyerProfileInsert) => {
    saveBuyerProfileMutation.mutate(data);
  };

  const handleGenerateContract = () => {
    generateContractMutation.mutate();
  };

  const handleSignature = (signatureData: string) => {
    setSignature(signatureData);
    signContractMutation.mutate(signatureData);
  };

  const handleDownloadContract = () => {
    if (contractUrl) {
      window.open(contractUrl, '_blank');
    }
  };

  // Rendu du résumé contractuel
  const renderContractSummary = () => (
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
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-2">
            <p><span className="font-medium">Nom :</span> {selectedTradeIn.customerInfo?.firstName} {selectedTradeIn.customerInfo?.lastName}</p>
            <p><span className="font-medium">Adresse :</span> {selectedTradeIn.customerInfo?.address?.line1}</p>
            <p><span className="font-medium">Ville :</span> {selectedTradeIn.customerInfo?.address?.postalCode} {selectedTradeIn.customerInfo?.address?.city}</p>
            <p><span className="font-medium">Pièce d'identité :</span> {selectedTradeIn.customerInfo?.idNumber}</p>
          </div>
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
              {selectedTradeIn.evaluationValue?.toFixed(2)} €
            </p>
            <p className="text-sm text-green-600 dark:text-green-300">Prix de rachat proposé</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  // Rendu de la configuration du profil acheteur
  const renderBuyerProfileConfiguration = () => (
    <Card data-testid="buyer-profile-config">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Configuration du profil d'entreprise
        </CardTitle>
        <CardDescription>
          Configurez les informations de votre entreprise pour générer le contrat
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex justify-center">
          <Dialog open={showBuyerProfileModal} onOpenChange={setShowBuyerProfileModal}>
            <DialogTrigger asChild>
              <Button data-testid="button-configure-buyer-profile">
                <Building2 className="mr-2 h-4 w-4" />
                Configurer le profil d'entreprise
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Profil d'entreprise</DialogTitle>
                <DialogDescription>
                  Saisissez les informations de votre entreprise pour les contrats
                </DialogDescription>
              </DialogHeader>
              <Form {...buyerProfileForm}>
                <form onSubmit={buyerProfileForm.handleSubmit(handleSaveBuyerProfile)} className="space-y-4">
                  <FormField
                    control={buyerProfileForm.control}
                    name="companyName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Raison sociale *</FormLabel>
                        <FormControl>
                          <Input placeholder="Nom de l'entreprise" {...field} data-testid="input-company-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={buyerProfileForm.control}
                    name="ice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>ICE (Identifiant Commun de l'Entreprise) *</FormLabel>
                        <FormControl>
                          <Input placeholder="15 chiffres" {...field} data-testid="input-ice" />
                        </FormControl>
                        <FormDescription>15 chiffres exactement</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={buyerProfileForm.control}
                    name="address.line1"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Adresse *</FormLabel>
                        <FormControl>
                          <Input placeholder="Numéro et rue" {...field} data-testid="input-address-line1" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={buyerProfileForm.control}
                    name="address.line2"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Complément d'adresse</FormLabel>
                        <FormControl>
                          <Input placeholder="Bâtiment, étage..." {...field} data-testid="input-address-line2" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={buyerProfileForm.control}
                      name="address.postalCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Code postal *</FormLabel>
                          <FormControl>
                            <Input placeholder="75001" {...field} data-testid="input-postal-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={buyerProfileForm.control}
                      name="address.city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ville *</FormLabel>
                          <FormControl>
                            <Input placeholder="Paris" {...field} data-testid="input-city" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={buyerProfileForm.control}
                    name="address.country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pays *</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-country" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Separator />

                  <FormField
                    control={buyerProfileForm.control}
                    name="signerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom du signataire</FormLabel>
                        <FormControl>
                          <Input placeholder="Prénom Nom" {...field} data-testid="input-signer-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={buyerProfileForm.control}
                    name="signerTitle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Titre du signataire</FormLabel>
                        <FormControl>
                          <Input placeholder="Directeur général, Gérant..." {...field} data-testid="input-signer-title" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end space-x-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => setShowBuyerProfileModal(false)}>
                      Annuler
                    </Button>
                    <Button type="submit" disabled={saveBuyerProfileMutation.isPending} data-testid="button-save-buyer-profile">
                      {saveBuyerProfileMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Sauvegarde...
                        </>
                      ) : (
                        'Sauvegarder'
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );

  // Rendu de la génération de contrat
  const renderContractGeneration = () => (
    <Card data-testid="contract-generation">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Génération du contrat
        </CardTitle>
        <CardDescription>
          Générez le contrat de rachat au format PDF
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center space-y-4">
        <div className="flex justify-center">
          <Button 
            size="lg" 
            onClick={handleGenerateContract}
            disabled={generateContractMutation.isPending}
            data-testid="button-generate-contract"
          >
            {generateContractMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Génération en cours...
              </>
            ) : (
              <>
                <FileText className="mr-2 h-5 w-5" />
                Générer le contrat
              </>
            )}
          </Button>
        </div>
        
        {buyerProfile && (
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p>✓ Profil d'entreprise configuré</p>
            <p>✓ Informations client complètes</p>
            <p>✓ Évaluation finalisée</p>
          </div>
        )}
      </CardContent>
    </Card>
  );

  // Rendu de la signature électronique
  const renderSignature = () => (
    <div className="space-y-6" data-testid="signature-section">
      {/* Prévisualisation du contrat */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Contrat généré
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

      {/* Signature électronique */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Signature électronique
          </CardTitle>
          <CardDescription>
            Signez électroniquement pour finaliser le contrat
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
    </div>
  );

  // Rendu de la finalisation
  const renderCompleted = () => (
    <Card data-testid="contract-completed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-green-600">
          <CheckCircle className="h-5 w-5" />
          Contrat finalisé
        </CardTitle>
        <CardDescription>
          Votre contrat a été signé avec succès
        </CardDescription>
      </CardHeader>
      <CardContent className="text-center space-y-4">
        <div className="text-green-600 dark:text-green-400">
          <CheckCircle className="h-16 w-16 mx-auto mb-4" />
          <p className="text-lg font-medium">Transaction complétée !</p>
          <p className="text-sm">Votre appareil sera traité selon les termes du contrat.</p>
        </div>
        
        <div className="flex justify-center space-x-4">
          {contractUrl && (
            <Button variant="outline" onClick={handleDownloadContract} data-testid="button-download-final-contract">
              <Download className="mr-2 h-4 w-4" />
              Télécharger le contrat signé
            </Button>
          )}
          <Button onClick={onComplete} data-testid="button-complete-process">
            Terminer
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

  return (
    <div className="max-w-4xl mx-auto space-y-6" data-testid="contract-generation-step">
      {/* Résumé contractuel toujours affiché */}
      {renderContractSummary()}
      
      {/* États de progression */}
      <div className="flex justify-center mb-6">
        <div className="flex items-center space-x-4">
          <Badge variant={currentState === 'configuration' ? 'default' : currentState === 'generation' || currentState === 'signature' || currentState === 'completed' ? 'secondary' : 'outline'}>
            1. Configuration
          </Badge>
          <Badge variant={currentState === 'generation' ? 'default' : currentState === 'signature' || currentState === 'completed' ? 'secondary' : 'outline'}>
            2. Génération
          </Badge>
          <Badge variant={currentState === 'signature' ? 'default' : currentState === 'completed' ? 'secondary' : 'outline'}>
            3. Signature
          </Badge>
          <Badge variant={currentState === 'completed' ? 'default' : 'outline'}>
            4. Finalisé
          </Badge>
        </div>
      </div>

      {/* Contenu selon l'état */}
      {currentState === 'configuration' && renderBuyerProfileConfiguration()}
      {currentState === 'generation' && renderContractGeneration()}
      {currentState === 'signature' && renderSignature()}
      {currentState === 'completed' && renderCompleted()}
    </div>
  );
}