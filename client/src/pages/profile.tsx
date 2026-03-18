import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useAuth } from "@/components/auth/auth-provider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  User, 
  Mail, 
  Calendar,
  Briefcase,
  CheckCircle,
  Loader2,
  Edit,
  CreditCard,
  Globe,
  Save,
  X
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
  const [isEditingPosCodes, setIsEditingPosCodes] = useState(false);

  // Récupérer les codes POS de l'utilisateur
  const { data: buyerProfileData } = useQuery<{buyerProfile: any | null}>({
    queryKey: ['/api/user/profile/buyer'],
    retry: 1
  });

  const posSellerCode = buyerProfileData?.buyerProfile?.posSellerCode || (user as any)?.posSellerCode || '';
  const storeCode = buyerProfileData?.buyerProfile?.storeCode || (user as any)?.storeCode || '';

  // Formulaire pour les codes POS
  const posCodesForm = useForm<{ posSellerCode: string; storeCode: string }>({
    defaultValues: { posSellerCode, storeCode }
  });

  // Mutation pour sauvegarder les codes POS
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

  const handleStartEditingPosCodes = () => {
    posCodesForm.reset({ posSellerCode, storeCode });
    setIsEditingPosCodes(true);
  };

  const handleCancelPosCodes = () => {
    setIsEditingPosCodes(false);
    posCodesForm.reset();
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

      {/* Codes POS */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Codes POS &amp; Magasin
          </CardTitle>
          <CardDescription>
            Ces codes personnels seront insérés dans vos contrats de rachat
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
                <Button variant="outline" onClick={handleStartEditingPosCodes}>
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
                  <Button type="button" variant="outline" onClick={handleCancelPosCodes}>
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