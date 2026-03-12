import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/components/auth/auth-provider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buyerProfileInsertSchema, BuyerProfileInsert, BuyerProfile } from "@shared/schema";
import { 
  User, 
  Building2, 
  Mail, 
  Calendar,
  MapPin,
  Phone,
  Briefcase,
  FileText,
  Settings,
  CheckCircle,
  AlertCircle,
  Loader2,
  Edit,
  CreditCard,
  Globe
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TIMEZONES = [
  { value: "Africa/Casablanca", label: "Casablanca (GMT+1)" },
  { value: "Africa/Dakar", label: "Dakar (GMT+0)" },
  { value: "Africa/Abidjan", label: "Abidjan (GMT+0)" },
  { value: "Africa/Tunis", label: "Tunis (GMT+1)" },
  { value: "Africa/Algiers", label: "Alger (GMT+1)" },
  { value: "Europe/Paris", label: "Paris (GMT+1/+2)" },
  { value: "Europe/Brussels", label: "Bruxelles (GMT+1/+2)" },
  { value: "Europe/London", label: "Londres (GMT+0/+1)" },
  { value: "UTC", label: "UTC (GMT+0)" },
];

export default function Profile() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isEditingBuyerProfile, setIsEditingBuyerProfile] = useState(false);

  // Récupérer le profil acheteur
  const { data: buyerProfileData, isLoading: isBuyerProfileLoading } = useQuery<{buyerProfile: BuyerProfile | null}>({
    queryKey: ['/api/user/profile/buyer'],
    retry: 1
  });

  const buyerProfile = buyerProfileData?.buyerProfile;

  // Formulaire pour le profil acheteur
  const buyerProfileForm = useForm<BuyerProfileInsert>({
    resolver: zodResolver(buyerProfileInsertSchema),
    defaultValues: {
      companyName: buyerProfile?.companyName || '',
      address: {
        line1: buyerProfile?.address?.line1 || '',
        line2: buyerProfile?.address?.line2 || '',
        postalCode: buyerProfile?.address?.postalCode || '',
        city: buyerProfile?.address?.city || '',
        country: buyerProfile?.address?.country || 'France'
      },
      ice: buyerProfile?.ice || '',
      signerName: buyerProfile?.signerName || '',
      signerTitle: buyerProfile?.signerTitle || '',
      posSellerCode: buyerProfile?.posSellerCode || '',
      storeCode: buyerProfile?.storeCode || ''
    }
  });

  // Mutation pour sauvegarder le profil acheteur
  const saveBuyerProfileMutation = useMutation({
    mutationFn: (data: BuyerProfileInsert) => apiRequest('PUT', '/api/user/profile/buyer', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/profile/buyer'] });
      setIsEditingBuyerProfile(false);
      toast({
        title: "Profil sauvegardé",
        description: "Votre profil d'entreprise a été enregistré avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la sauvegarde du profil",
        variant: "destructive",
      });
    }
  });

  // Timezone state + mutation
  const [selectedTimezone, setSelectedTimezone] = useState<string>((user as any)?.timezone || 'Africa/Casablanca');
  
  const saveTimezoneMutation = useMutation({
    mutationFn: async (timezone: string) => {
      return apiRequest('PATCH', '/api/user/timezone', { timezone });
    },
    onSuccess: () => {
      toast({ title: "Fuseau horaire mis à jour", description: "Votre fuseau horaire a été enregistré." });
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le fuseau horaire", variant: "destructive" });
    }
  });

  // Reset form when editing starts
  const handleStartEditing = () => {
    buyerProfileForm.reset({
      companyName: buyerProfile?.companyName || '',
      address: {
        line1: buyerProfile?.address?.line1 || '',
        line2: buyerProfile?.address?.line2 || '',
        postalCode: buyerProfile?.address?.postalCode || '',
        city: buyerProfile?.address?.city || '',
        country: buyerProfile?.address?.country || 'France'
      },
      ice: buyerProfile?.ice || '',
      signerName: buyerProfile?.signerName || '',
      signerTitle: buyerProfile?.signerTitle || '',
      posSellerCode: buyerProfile?.posSellerCode || '',
      storeCode: buyerProfile?.storeCode || ''
    });
    setIsEditingBuyerProfile(true);
  };

  const handleSaveBuyerProfile = (data: BuyerProfileInsert) => {
    saveBuyerProfileMutation.mutate(data);
  };

  const handleCancelEditing = () => {
    setIsEditingBuyerProfile(false);
    buyerProfileForm.reset();
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* En-tête */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Mon profil</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Gérez vos informations personnelles et d'entreprise
        </p>
      </div>

      {/* Informations personnelles */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Informations personnelles
          </CardTitle>
          <CardDescription>
            Vos informations de compte
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-gray-500" />
              <div>
                <p className="text-sm font-medium">Nom d'utilisateur</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">{user?.username}</p>
              </div>
            </div>
            
            {user?.email && (
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-gray-500" />
                <div>
                  <p className="text-sm font-medium">Email</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{user.email}</p>
                </div>
              </div>
            )}
            
            <div className="flex items-center gap-3">
              <Briefcase className="h-4 w-4 text-gray-500" />
              <div>
                <p className="text-sm font-medium">Rôle</p>
                <Badge variant="outline">{user?.role}</Badge>
              </div>
            </div>
            
            {user?.createdAt && (
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-gray-500" />
                <div>
                  <p className="text-sm font-medium">Membre depuis</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {new Date(user.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Profil d'entreprise */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Profil d'entreprise
            {buyerProfile && !isEditingBuyerProfile && (
              <Badge variant="outline" className="text-green-600 border-green-200">
                <CheckCircle className="h-3 w-3 mr-1" />
                Configuré
              </Badge>
            )}
            {!buyerProfile && !isEditingBuyerProfile && (
              <Badge variant="outline" className="text-orange-600 border-orange-200">
                <AlertCircle className="h-3 w-3 mr-1" />
                Non configuré
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            Configurez les informations de votre entreprise pour les contrats de rachat
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isBuyerProfileLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              <span>Chargement du profil...</span>
            </div>
          ) : !isEditingBuyerProfile ? (
            // Vue en lecture seule
            <div className="space-y-6">
              {buyerProfile ? (
                // Profil configuré - affichage des informations
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Raison sociale</p>
                      <p className="text-base">{buyerProfile.companyName}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">ICE</p>
                      <p className="text-base font-mono">{buyerProfile.ice}</p>
                    </div>
                  </div>
                  
                  <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Adresse</p>
                    <div className="text-base space-y-1">
                      <p>{buyerProfile.address?.line1}</p>
                      {buyerProfile.address?.line2 && <p>{buyerProfile.address.line2}</p>}
                      <p>{buyerProfile.address?.postalCode} {buyerProfile.address?.city}</p>
                      <p>{buyerProfile.address?.country}</p>
                    </div>
                  </div>

                  {buyerProfile.signerName && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Signataire</p>
                        <p className="text-base">{buyerProfile.signerName}</p>
                      </div>
                      {buyerProfile.signerTitle && (
                        <div>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Fonction</p>
                          <p className="text-base">{buyerProfile.signerTitle}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {(buyerProfile.posSellerCode || buyerProfile.storeCode) && (
                    <div className="border-t pt-4">
                      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2 mb-3">
                        <CreditCard className="h-4 w-4" />
                        Codes POS &amp; Magasin
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {buyerProfile.posSellerCode && (
                          <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Code vendeur POS</p>
                            <p className="text-base font-mono">{buyerProfile.posSellerCode}</p>
                          </div>
                        )}
                        {buyerProfile.storeCode && (
                          <div>
                            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Code magasin</p>
                            <p className="text-base font-mono">{buyerProfile.storeCode}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-4">
                    <Button onClick={handleStartEditing} variant="outline">
                      <Edit className="mr-2 h-4 w-4" />
                      Modifier le profil d'entreprise
                    </Button>
                  </div>
                </div>
              ) : (
                // Profil non configuré
                <div className="text-center py-8 space-y-4">
                  <div className="mx-auto w-16 h-16 bg-orange-100 dark:bg-orange-900/20 rounded-full flex items-center justify-center">
                    <Building2 className="h-8 w-8 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                      Profil d'entreprise non configuré
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 mt-2">
                      Configurez les informations de votre entreprise pour pouvoir générer des contrats
                    </p>
                  </div>
                  <Button onClick={handleStartEditing} data-testid="configure-buyer-profile">
                    <Building2 className="mr-2 h-4 w-4" />
                    Configurer le profil d'entreprise
                  </Button>
                </div>
              )}
            </div>
          ) : (
            // Mode édition
            <Form {...buyerProfileForm}>
              <form onSubmit={buyerProfileForm.handleSubmit(handleSaveBuyerProfile)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                        <FormLabel>ICE *</FormLabel>
                        <FormControl>
                          <Input placeholder="15 chiffres" {...field} data-testid="input-ice" />
                        </FormControl>
                        <FormDescription>Identifiant Commun de l'Entreprise (15 chiffres)</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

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

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={buyerProfileForm.control}
                    name="address.postalCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Code postal *</FormLabel>
                        <FormControl>
                          <Input placeholder="12345" {...field} data-testid="input-postal-code" />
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
                          <Input placeholder="Casablanca" {...field} data-testid="input-city" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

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
                </div>

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                </div>

                <Separator />

                <div>
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2 mb-3">
                    <CreditCard className="h-4 w-4" />
                    Codes POS &amp; Magasin
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">Ces codes seront automatiquement insérés dans chaque contrat généré.</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={buyerProfileForm.control}
                      name="posSellerCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Code vendeur POS</FormLabel>
                          <FormControl>
                            <Input placeholder="POS-XXXX" {...field} value={field.value ?? ''} data-testid="input-pos-seller-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={buyerProfileForm.control}
                      name="storeCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Code magasin</FormLabel>
                          <FormControl>
                            <Input placeholder="MAG-XXXX" {...field} value={field.value ?? ''} data-testid="input-store-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-4">
                  <Button type="button" variant="outline" onClick={handleCancelEditing}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={saveBuyerProfileMutation.isPending} data-testid="button-save-buyer-profile">
                    {saveBuyerProfileMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sauvegarde...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Sauvegarder
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      {/* Fuseau horaire */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Fuseau horaire
          </CardTitle>
          <CardDescription>
            Choisissez votre fuseau horaire pour l'affichage des dates et heures
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1 max-w-xs">
              <Select
                value={selectedTimezone}
                onValueChange={setSelectedTimezone}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un fuseau horaire" />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map(tz => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => saveTimezoneMutation.mutate(selectedTimezone)}
              disabled={saveTimezoneMutation.isPending}
              variant="outline"
              size="sm"
            >
              {saveTimezoneMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="mr-1 h-4 w-4" />
                  Enregistrer
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Heure actuelle dans ce fuseau : {new Date().toLocaleTimeString('fr-FR', { timeZone: selectedTimezone })}
          </p>
        </CardContent>
      </Card>

      {/* Informations sur l'utilisation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Utilisation du profil d'entreprise
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
            <div className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-600 mt-0.5" />
              <p>Ces informations seront automatiquement utilisées dans tous vos contrats de rachat</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-600 mt-0.5" />
              <p>Les contrats générés seront conformes à la réglementation marocaine</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-600 mt-0.5" />
              <p>Vous pouvez modifier ces informations à tout moment</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}