import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Store, Users, MapPin, Phone, Globe, Loader2 } from "lucide-react";

type Shop = {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  credits?: number;
  subscriptionPlan?: string;
  brandId?: number | null;
};

export default function ShopsManagement() {
  const { user } = useAuth();

  const { data: shopsData, isLoading } = useQuery<{ ok: boolean; shops: Shop[] }>({
    queryKey: ['/api/shops'],
  });

  const { data: brandsData } = useQuery<{ ok: boolean; brands: { id: number; name: string }[] }>({
    queryKey: ['/api/brands'],
  });

  const { data: usersData } = useQuery<{ ok: boolean; users: any[] }>({
    queryKey: ['/api/shop/users'],
  });

  if (!user || user.role !== 'admin') {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Accès refusé</CardTitle>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const shops = shopsData?.shops || [];
  const brands = brandsData?.brands || [];
  const allUsers = usersData?.users || [];

  const getUserCountForShop = (shopId: number) =>
    allUsers.filter((u) => u.shopId === shopId).length;

  const planBadge = (plan?: string) => {
    if (!plan || plan === 'free') return <Badge variant="secondary">Free</Badge>;
    if (plan === 'starter') return <Badge className="bg-blue-100 text-blue-800 border-blue-200">Starter</Badge>;
    if (plan === 'pro') return <Badge className="bg-purple-100 text-purple-800 border-purple-200">Pro</Badge>;
    if (plan === 'enterprise') return <Badge className="bg-orange-100 text-orange-800 border-orange-200">Enterprise</Badge>;
    return <Badge variant="outline">{plan}</Badge>;
  };

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Boutiques</h1>
        <p className="text-muted-foreground">Vue d'ensemble de toutes les boutiques de la plateforme</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total boutiques</CardDescription>
            <CardTitle className="text-3xl">{shops.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Store className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total utilisateurs</CardDescription>
            <CardTitle className="text-3xl">{allUsers.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Users className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Marques actives</CardDescription>
            <CardTitle className="text-3xl">{brands.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Globe className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      {/* Shops table */}
      <Card>
        <CardHeader>
          <CardTitle>Liste des boutiques</CardTitle>
          <CardDescription>{shops.length} boutique{shops.length !== 1 ? 's' : ''} enregistrée{shops.length !== 1 ? 's' : ''}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : shops.length === 0 ? (
            <p className="text-center text-muted-foreground py-10">Aucune boutique trouvée</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Boutique</TableHead>
                  <TableHead>Marque</TableHead>
                  <TableHead>Localisation</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-center">Utilisateurs</TableHead>
                  <TableHead className="text-center">Crédits</TableHead>
                  <TableHead>Plan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shops.map((shop) => {
                  const brand = brands.find((b) => b.id === shop.brandId);
                  const userCount = getUserCountForShop(shop.id);
                  return (
                    <TableRow key={shop.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="font-medium">{shop.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {brand ? (
                          <Badge variant="outline" className="border-purple-300 text-purple-700 bg-purple-50">
                            {brand.name}
                          </Badge>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {shop.city || shop.address ? (
                          <span className="flex items-center gap-1 text-sm text-muted-foreground">
                            <MapPin className="h-3 w-3" />
                            {[shop.city, shop.country].filter(Boolean).join(', ') || shop.address}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {shop.phone || shop.email ? (
                          <div className="text-sm text-muted-foreground space-y-0.5">
                            {shop.phone && (
                              <div className="flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {shop.phone}
                              </div>
                            )}
                            {shop.email && (
                              <div className="text-xs truncate max-w-[160px]">{shop.email}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary" className="gap-1">
                          <Users className="h-3 w-3" />
                          {userCount}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="font-medium tabular-nums">{shop.credits ?? 0}</span>
                      </TableCell>
                      <TableCell>{planBadge(shop.subscriptionPlan)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
