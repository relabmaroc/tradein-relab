import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Building2, Users, CreditCard, Plus, Edit, Trash2, Store, ChevronDown } from "lucide-react";
import type { Shop, Subscription, User } from "@shared/schema";

export default function GlobalAdminDashboard() {
  const { toast } = useToast();
  const [shopDialogOpen, setShopDialogOpen] = useState(false);
  const [subscriptionDialogOpen, setSubscriptionDialogOpen] = useState(false);
  const [creditsDialogOpen, setCreditsDialogOpen] = useState(false);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);

  // Récupérer toutes les boutiques
  const { data: shops, isLoading: shopsLoading } = useQuery({
    queryKey: ["/api/shops"],
    select: (data: any) => data?.shops || [],
  });

  // Récupérer tous les abonnements
  const { data: allSubscriptions } = useQuery({
    queryKey: ["/api/subscriptions/all"],
    select: (data: any) => data?.subscriptions || [],
  });

  // Récupérer tous les utilisateurs groupés par boutique
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["/api/global-admin/users"],
    select: (data: any) => ({
      shopsWithUsers: data?.shopsWithUsers || [],
      totalUsers: data?.totalUsers || 0,
    }),
  });

  // Créer une boutique
  const createShopMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/shops", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shops"] });
      setShopDialogOpen(false);
      toast({ title: "Boutique créée avec succès" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Erreur", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  // Supprimer une boutique
  const deleteShopMutation = useMutation({
    mutationFn: async (shopId: number) => {
      return apiRequest("DELETE", `/api/shops/${shopId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shops"] });
      toast({ title: "Boutique supprimée" });
    },
  });

  // Créer un abonnement
  const createSubscriptionMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", `/api/shops/${data.shopId}/subscriptions`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions/all"] });
      setSubscriptionDialogOpen(false);
      toast({ title: "Abonnement créé avec succès" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Erreur de validation", 
        description: error.message || "Impossible de créer l'abonnement",
        variant: "destructive" 
      });
    },
  });

  // Modifier les crédits
  const updateCreditsMutation = useMutation({
    mutationFn: async ({ shopId, credits }: { shopId: number; credits: number }) => {
      return apiRequest("POST", `/api/shops/${shopId}/credits`, { credits });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shops"] });
      queryClient.invalidateQueries({ queryKey: ["/api/global-admin/users"] });
      setCreditsDialogOpen(false);
      toast({ title: "Crédits mis à jour avec succès" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Erreur", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const handleCreateShop = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createShopMutation.mutate({
      name: formData.get("name"),
      address: formData.get("address"),
      phone: formData.get("phone"),
      email: formData.get("email"),
      status: "active",
    });
  };

  const handleCreateSubscription = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    if (!selectedShop) return;

    const now = new Date();
    const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

    createSubscriptionMutation.mutate({
      shopId: selectedShop.id,
      plan: formData.get("plan") as string,
      status: formData.get("status") as string,
      startDate: now.toISOString(),
      renewalDate: oneYearLater.toISOString(),
    });
  };

  const handleUpdateCredits = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    if (!selectedShop) return;

    const credits = parseInt(formData.get("credits") as string, 10);
    if (isNaN(credits) || credits < 0) {
      toast({ 
        title: "Erreur", 
        description: "Le nombre de crédits doit être un nombre positif",
        variant: "destructive" 
      });
      return;
    }

    updateCreditsMutation.mutate({
      shopId: selectedShop.id,
      credits,
    });
  };

  const getSubscriptionForShop = (shopId: number) => {
    return allSubscriptions?.find(sub => sub.shopId === shopId);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      trial: "secondary",
      suspended: "destructive",
      cancelled: "outline",
    };
    return <Badge variant={variants[status] || "outline"}>{status}</Badge>;
  };

  const getRoleBadge = (role: string) => {
    const roleLabels: Record<string, string> = {
      admin: "Admin",
      manager: "Manager",
      commercial: "Commercial",
      global_admin: "Global Admin",
    };
    const roleColors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      admin: "destructive",
      manager: "default",
      commercial: "secondary",
      global_admin: "outline",
    };
    return (
      <Badge variant={roleColors[role] || "outline"}>
        {roleLabels[role] || role}
      </Badge>
    );
  };

  if (shopsLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-lg">Chargement...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Administration Globale</h1>
          <p className="text-muted-foreground">Gérez toutes les boutiques et abonnements</p>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Boutiques Total</CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{shops?.length || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Boutiques Actives</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {shops?.filter(s => s.status === "active").length || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Abonnements Actifs</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {allSubscriptions?.filter(s => s.status === "active").length || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En Trial</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {allSubscriptions?.filter(s => s.status === "trial").length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="shops" className="space-y-4">
        <TabsList>
          <TabsTrigger value="shops">Boutiques</TabsTrigger>
          <TabsTrigger value="subscriptions">Abonnements</TabsTrigger>
          <TabsTrigger value="users">Utilisateurs</TabsTrigger>
        </TabsList>

        {/* Onglet Boutiques */}
        <TabsContent value="shops" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Gestion des Boutiques</CardTitle>
                  <CardDescription>Créez et gérez les boutiques clientes</CardDescription>
                </div>
                <Dialog open={shopDialogOpen} onOpenChange={setShopDialogOpen}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-create-shop">
                      <Plus className="mr-2 h-4 w-4" />
                      Nouvelle Boutique
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <form onSubmit={handleCreateShop}>
                      <DialogHeader>
                        <DialogTitle>Créer une nouvelle boutique</DialogTitle>
                        <DialogDescription>
                          Ajoutez une nouvelle boutique cliente à la plateforme
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                          <Label htmlFor="name">Nom de la boutique *</Label>
                          <Input
                            id="name"
                            name="name"
                            placeholder="TechRepair Paris"
                            required
                            data-testid="input-shop-name"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="address">Adresse</Label>
                          <Input
                            id="address"
                            name="address"
                            placeholder="123 Rue de la République, 75001 Paris"
                            data-testid="input-shop-address"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="phone">Téléphone</Label>
                          <Input
                            id="phone"
                            name="phone"
                            placeholder="+33 1 23 45 67 89"
                            data-testid="input-shop-phone"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="contact@boutique.fr"
                            data-testid="input-shop-email"
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button 
                          type="submit" 
                          disabled={createShopMutation.isPending}
                          data-testid="button-submit-shop"
                        >
                          {createShopMutation.isPending ? "Création..." : "Créer"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Nom</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Téléphone</TableHead>
                    <TableHead>Crédits</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Abonnement</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shops?.map((shop) => {
                    const subscription = getSubscriptionForShop(shop.id);
                    return (
                      <TableRow key={shop.id} data-testid={`row-shop-${shop.id}`}>
                        <TableCell>{shop.id}</TableCell>
                        <TableCell className="font-medium">{shop.name}</TableCell>
                        <TableCell>{shop.email || "-"}</TableCell>
                        <TableCell>{shop.phone || "-"}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="gap-1">
                            <CreditCard className="h-3 w-3" />
                            {shop.credits || 0}
                          </Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(shop.status)}</TableCell>
                        <TableCell>
                          {subscription ? (
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{subscription.plan}</Badge>
                              {getStatusBadge(subscription.status)}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">Aucun</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedShop(shop);
                                setCreditsDialogOpen(true);
                              }}
                              data-testid={`button-edit-credits-${shop.id}`}
                              title="Modifier les crédits"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedShop(shop);
                                setSubscriptionDialogOpen(true);
                              }}
                              data-testid={`button-add-subscription-${shop.id}`}
                              title="Gérer l'abonnement"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                if (confirm("Êtes-vous sûr de vouloir supprimer cette boutique ?")) {
                                  deleteShopMutation.mutate(shop.id);
                                }
                              }}
                              data-testid={`button-delete-shop-${shop.id}`}
                              title="Supprimer la boutique"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Onglet Abonnements */}
        <TabsContent value="subscriptions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tous les Abonnements</CardTitle>
              <CardDescription>Vue d'ensemble de tous les abonnements actifs</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Boutique</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Début</TableHead>
                    <TableHead>Renouvellement</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allSubscriptions?.map((sub) => {
                    const shop = shops?.find(s => s.id === sub.shopId);
                    return (
                      <TableRow key={sub.id} data-testid={`row-subscription-${sub.id}`}>
                        <TableCell>{sub.id}</TableCell>
                        <TableCell className="font-medium">{shop?.name || "N/A"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{sub.plan}</Badge>
                        </TableCell>
                        <TableCell>{getStatusBadge(sub.status)}</TableCell>
                        <TableCell>
                          {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : "-"}
                        </TableCell>
                        <TableCell>
                          {sub.renewalDate ? new Date(sub.renewalDate).toLocaleDateString() : "-"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Onglet Utilisateurs */}
        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tous les Utilisateurs</CardTitle>
              <CardDescription>
                {usersData?.totalUsers || 0} utilisateur(s) répartis dans {usersData?.shopsWithUsers?.length || 0} boutique(s)
              </CardDescription>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="text-center py-8">Chargement des utilisateurs...</div>
              ) : (
                <Accordion type="multiple" className="w-full">
                  {usersData?.shopsWithUsers?.map((item: any, index: number) => {
                    const shopName = item.shop ? item.shop.name : "Administration Globale";
                    const shopId = item.shop ? item.shop.id : "global";
                    const userCount = item.users.length;

                    return (
                      <AccordionItem key={shopId} value={`shop-${shopId}`} data-testid={`accordion-shop-${shopId}`}>
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center justify-between w-full pr-4">
                            <div className="flex items-center gap-2">
                              <Building2 className="h-4 w-4" />
                              <span className="font-medium">{shopName}</span>
                            </div>
                            <div className="flex items-center gap-2 ml-auto mr-2">
                              {item.shop && (
                                <Badge variant="secondary" className="gap-1">
                                  <CreditCard className="h-3 w-3" />
                                  {item.shop.credits || 0} crédits
                                </Badge>
                              )}
                              <Badge variant="outline">
                                {userCount} utilisateur{userCount > 1 ? "s" : ""}
                              </Badge>
                            </div>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="pl-6 pr-2">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>ID</TableHead>
                                  <TableHead>Username</TableHead>
                                  <TableHead>Email</TableHead>
                                  <TableHead>Rôle</TableHead>
                                  <TableHead>Téléphone</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {item.users.map((user: User) => (
                                  <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                                    <TableCell>{user.id}</TableCell>
                                    <TableCell className="font-medium">{user.username}</TableCell>
                                    <TableCell>{user.email}</TableCell>
                                    <TableCell>{getRoleBadge(user.role)}</TableCell>
                                    <TableCell>{user.phone || "-"}</TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Créer Abonnement */}
      <Dialog open={subscriptionDialogOpen} onOpenChange={setSubscriptionDialogOpen}>
        <DialogContent>
          <form onSubmit={handleCreateSubscription}>
            <DialogHeader>
              <DialogTitle>Créer un abonnement</DialogTitle>
              <DialogDescription>
                Pour la boutique : {selectedShop?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="plan">Plan *</Label>
                <Select name="plan" required>
                  <SelectTrigger data-testid="select-plan">
                    <SelectValue placeholder="Sélectionnez un plan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="starter">Starter</SelectItem>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="status">Statut *</Label>
                <Select name="status" defaultValue="active" required>
                  <SelectTrigger data-testid="select-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="trial">Trial</SelectItem>
                    <SelectItem value="suspended">Suspendu</SelectItem>
                    <SelectItem value="cancelled">Annulé</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button 
                type="submit" 
                disabled={createSubscriptionMutation.isPending}
                data-testid="button-submit-subscription"
              >
                {createSubscriptionMutation.isPending ? "Création..." : "Créer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Modifier Crédits */}
      <Dialog open={creditsDialogOpen} onOpenChange={setCreditsDialogOpen}>
        <DialogContent>
          <form onSubmit={handleUpdateCredits}>
            <DialogHeader>
              <DialogTitle>Modifier les crédits</DialogTitle>
              <DialogDescription>
                Boutique : {selectedShop?.name} - Crédits actuels : {selectedShop?.credits || 0}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="credits">Nouveaux crédits *</Label>
                <Input
                  id="credits"
                  name="credits"
                  type="number"
                  min="0"
                  defaultValue={selectedShop?.credits || 0}
                  required
                  data-testid="input-credits"
                  placeholder="Entrez le nombre de crédits"
                />
                <p className="text-sm text-muted-foreground">
                  Les boutiques avec des crédits peuvent accéder à l'application sans abonnement actif.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button 
                type="submit" 
                disabled={updateCreditsMutation.isPending}
                data-testid="button-submit-credits"
              >
                {updateCreditsMutation.isPending ? "Mise à jour..." : "Mettre à jour"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
