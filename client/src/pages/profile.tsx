import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buyerProfileInsertSchema, BuyerProfileInsert, BuyerProfile } from "@shared/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  User,
  Mail,
  Calendar,
  Briefcase,
  CheckCircle,
  AlertCircle,
  Loader2,
  Edit,
  CreditCard,
  Globe,
  Save,
  X,
  Building2,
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

const ADMIN_ROLES = ['admin', 'global_admin'];

export default function Profile() {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = ADMIN_ROLES.includes((user as any)?.role);
  const [isEditingBuyerProfile, setIsEditingBuyerProfile] = useState(false);
  const [isEditingPosCodes, setIsEditingPosCodes] = useState(false);

  const { data: buyerProfileData, isLoading: isBuyerProfileLoading } = useQuery<{ buyerProfile: BuyerProfile | null; isAdmin: boolean }>({
    queryKey: ['/api/user/profile/buyer'],
    retry: 1
  });

  const buyerProfile = buyerProfileData?.buyerProfile;
  const posSellerCode = (user as any)?.posSellerCode || buyerProfile?.posSellerCode || '';
  const storeCode = (user as any)?.storeCode || buyerProfile?.storeCode || '';

  const buyerProfileForm = useForm<BuyerProfileInsert>({
    resolver: zodResolver(buyerProfileInsertSchema),
    defaultValues: {
      companyName: buyerProfile?.companyName || '',
      address: {
        line1: buyerProfile?.address?.line1 || '',
        line2: buyerProfile?.address?.line2 || '',
        postalCode: buyerProfile?.address?.postalCode || '',
        city: buyerProfile?.address?.city || '',
        country: buyerProfile?.address?.country || 'Maroc',
      },
      ice: buyerProfile?.ice || '',
      signerName: buyerProfile?.signerName || '',
      signerTitle: buyerProfile?.signerTitle || '',
    }
  });

  const saveBuyerProfileMutation = useMutation({
    mutationFn: (data: BuyerProfileInsert) => apiRequest('PUT', '/api/user/profile/buyer', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/profile/buyer'] });
      setIsEditingBuyerProfile(false);
      toast({ title: "Profil acheteur sauvegardé", description: "Ces informations seront utilisées dans tous les contrats de rachat." });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  });

  const posCodesForm = useForm<{ posSellerCode: string; storeCode: string }>({
    defaultValues: { posSellerCode, storeCode }
  });

  const savePosCodesMutation = useMutation({
    mutationFn: (data: { posSellerCode: string; storeCode: string }) =>
      apiRequest('PUT', '/api/user/profile/buyer', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/profile/buyer'] });
      setIsEditingPosCodes(false);
      toast({ title: "Codes POS sauvegardés" });
    },
    onError: (error: any) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    }
  });

  const [selectedTimezone, setSelectedTimezone] = useState<string>((user as any)?.timezone || 'Africa/Casablanca');
  const saveTimezoneMutation = useMutation({
    mutationFn: async (timezone: string) => apiRequest('PATCH', '/api/user/timezone', { timezone }),
    onSuccess: () => {
      toast({ title: "Fuseau horaire mis à jour" });
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour le fuseau horaire", variant: "destructive" });
    }
  });

  const handleStartEditingBuyerProfile = () => {
    buyerProfileForm.reset({
      companyName: buyerProfile?.companyName || '',
      address: {
        line1: buyerProfile?.address?.line1 || '',
        line2: buyerProfile?.address?.line2 || '',
        postalCode: buyerProfile?.address?.postalCode || '',
        city: buyerProfile?.address?.city || '',
        country: buyerProfile?.address?.country || 'Maroc',
      },
      ice: buyerProfile?.ice || '',
      signerName: buyerProfile?.signerName || '',
      signerTitle: buyerProfile?.signerTitle || '',
    });
    setIsEditingBuyerProfile(true);
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Mon profil</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Gérez vos informations personnelles
        </p>
      </div>

      {/* Informations personnelles */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Informations personnelles
          </CardTitle>
          <CardDescription>Vos informations de compte</CardDescription>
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

      {/* Profil acheteur — ADMINS UNIQUEMENT (config globale pour tous les contrats) */}
      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Profil acheteur (L'Acquéreur)
              {buyerProfile?.companyName ? (
                <Badge variant="outline" className="text-green-600 border-green-200">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Configuré
                </Badge>
              ) : (
                <Badge variant="outline" className="text-orange-600 border-orange-200">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  Non configuré
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Ces informations apparaissent dans tous les contrats de rachat en tant qu'"Acquéreur"
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isBuyerProfileLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                <span>Chargement...</span>
              </div>
            ) : !isEditingBuyerProfile ? (
              <div className="space-y-4">
                {buyerProfile?.companyName ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Raison sociale</p>
                        <p className="text-base">{buyerProfile.companyName}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">ICE</p>
                        <p className="text-base font-mono">{buyerProfile.ice || '—'}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Adresse</p>
                      <div className="text-base space-y-0.5">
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
                    <div className="pt-2">
                      <Button variant="outline" onClick={handleStartEditingBuyerProfile}>
                        <Edit className="mr-2 h-4 w-4" />
                        Modifier
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-6 space-y-4">
                    <div className="mx-auto w-14 h-14 bg-orange-100 dark:bg-orange-900/20 rounded-full flex items-center justify-center">
                      <Building2 className="h-7 w-7 text-orange-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">Profil acheteur non configuré</p>
                      <p className="text-sm text-gray-500 mt-1">Ces informations seront utilisées dans tous les contrats de rachat</p>
                    </div>
                    <Button onClick={handleStartEditingBuyerProfile}>
                      <Building2 className="mr-2 h-4 w-4" />
                      Configurer le profil acheteur
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <Form {...buyerProfileForm}>
                <form onSubmit={buyerProfileForm.handleSubmit((data) => saveBuyerProfileMutation.mutate(data))} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={buyerProfileForm.control}
                      name="companyName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Raison sociale *</FormLabel>
                          <FormControl>
                            <Input placeholder="Ex: Refurb Tech SARL" {...field} />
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
                          <FormLabel>ICE</FormLabel>
                          <FormControl>
                            <Input placeholder="15 chiffres" {...field} value={field.value ?? ''} />
                          </FormControl>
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
                          <Input placeholder="Numéro et rue" {...field} />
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
                          <Input placeholder="Bâtiment, étage..." {...field} value={field.value ?? ''} />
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
                            <Input placeholder="20000" {...field} />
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
                            <Input placeholder="Casablanca" {...field} />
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
                            <Input {...field} />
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
                            <Input placeholder="Prénom Nom" {...field} value={field.value ?? ''} />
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
                          <FormLabel>Titre / Fonction</FormLabel>
                          <FormControl>
                            <Input placeholder="Directeur général, Gérant..." {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" onClick={() => setIsEditingBuyerProfile(false)}>
                      <X className="mr-2 h-4 w-4" />
                      Annuler
                    </Button>
                    <Button type="submit" disabled={saveBuyerProfileMutation.isPending}>
                      {saveBuyerProfileMutation.isPending ? (
                        <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sauvegarde...</>
                      ) : (
                        <><Save className="mr-2 h-4 w-4" />Sauvegarder</>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            )}
          </CardContent>
        </Card>
      )}

      {/* Codes POS — tous les utilisateurs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Codes POS &amp; Magasin
          </CardTitle>
          <CardDescription>
            Vos codes personnels insérés dans vos contrats de rachat
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isEditingPosCodes ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Code vendeur POS</p>
                  <p className="text-base font-mono">{posSellerCode || <span className="text-gray-400 italic">Non renseigné</span>}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Code magasin</p>
                  <p className="text-base font-mono">{storeCode || <span className="text-gray-400 italic">Non renseigné</span>}</p>
                </div>
              </div>
              <div className="pt-2">
                <Button variant="outline" onClick={() => {
                  posCodesForm.reset({ posSellerCode, storeCode });
                  setIsEditingPosCodes(true);
                }}>
                  <Edit className="mr-2 h-4 w-4" />
                  Modifier mes codes
                </Button>
              </div>
            </div>
          ) : (
            <Form {...posCodesForm}>
              <form onSubmit={posCodesForm.handleSubmit((data) => savePosCodesMutation.mutate(data))} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={posCodesForm.control}
                    name="posSellerCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Code vendeur POS</FormLabel>
                        <FormControl>
                          <Input placeholder="POS-XXXX" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={posCodesForm.control}
                    name="storeCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Code magasin</FormLabel>
                        <FormControl>
                          <Input placeholder="MAG-XXXX" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setIsEditingPosCodes(false)}>
                    <X className="mr-2 h-4 w-4" />
                    Annuler
                  </Button>
                  <Button type="submit" disabled={savePosCodesMutation.isPending}>
                    {savePosCodesMutation.isPending ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sauvegarde...</>
                    ) : (
                      <><Save className="mr-2 h-4 w-4" />Sauvegarder</>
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
              <Select value={selectedTimezone} onValueChange={setSelectedTimezone}>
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
                <><CheckCircle className="mr-1 h-4 w-4" />Enregistrer</>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Heure actuelle dans ce fuseau : {new Date().toLocaleTimeString('fr-FR', { timeZone: selectedTimezone })}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
