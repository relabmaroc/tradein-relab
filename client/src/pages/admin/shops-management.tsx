import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Store, Users, BarChart3, TrendingUp, ChevronRight, ArrowLeft, Loader2, Search, CheckCircle, Clock, XCircle } from "lucide-react";

type ShopStat = {
  id: number;
  name: string;
  brandId?: number | null;
  city?: string;
  country?: string;
  totalTradeIns: number;
  totalValue: number;
  signed: number;
  pending: number;
  declined: number;
};

type CommercialStat = {
  userId: number;
  username: string;
  role: string;
  shopId: number | null;
  totalTradeIns: number;
  totalValue: number;
  signed: number;
  pending: number;
  declined: number;
  lastTradeIn: string | null;
};

type DashboardData = {
  ok: boolean;
  shops: ShopStat[];
  commercials: CommercialStat[];
};

const ROLE_LABELS: Record<string, string> = {
  commercial: "Commercial",
  manager: "Manager",
  store_manager: "Resp. Boutique",
  brand_manager: "Top Management",
};

const formatValue = (v: number) =>
  v >= 1000 ? `${(v / 1000).toFixed(1)}k MAD` : `${v} MAD`;

const StatusBadge = ({ count, type }: { count: number; type: "signed" | "pending" | "declined" }) => {
  const cfg = {
    signed: { icon: CheckCircle, cls: "bg-green-100 text-green-700 border-green-200" },
    pending: { icon: Clock, cls: "bg-yellow-100 text-yellow-700 border-yellow-200" },
    declined: { icon: XCircle, cls: "bg-red-100 text-red-700 border-red-200" },
  }[type];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${cfg.cls}`}>
      <Icon className="h-3 w-3" />
      {count}
    </span>
  );
};

export default function ShopsManagement() {
  const [selectedShop, setSelectedShop] = useState<ShopStat | null>(null);
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ['/api/admin/shops-dashboard'],
  });

  const { data: brandsData } = useQuery<{ ok: boolean; brands: { id: number; name: string }[] }>({
    queryKey: ['/api/brands'],
  });

  const brands = brandsData?.brands || [];
  const getBrandName = (id?: number | null) => brands.find(b => b.id === id)?.name;

  const shops = data?.shops || [];
  const commercials = data?.commercials || [];

  const filteredShops = shops.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.city || "").toLowerCase().includes(search.toLowerCase())
  );

  const shopCommerciaux = selectedShop
    ? commercials.filter(c => c.shopId === selectedShop.id)
    : [];

  // Global totals
  const totalTradeIns = shops.reduce((s, x) => s + x.totalTradeIns, 0);
  const totalValue = shops.reduce((s, x) => s + x.totalValue, 0);
  const totalSigned = shops.reduce((s, x) => s + x.signed, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  /* ── DETAIL VIEW : one shop ── */
  if (selectedShop) {
    return (
      <div className="container mx-auto py-8 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedShop(null)}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Retour
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{selectedShop.name}</h1>
            {(selectedShop.city || selectedShop.country) && (
              <p className="text-sm text-muted-foreground">
                {[selectedShop.city, selectedShop.country].filter(Boolean).join(", ")}
              </p>
            )}
          </div>
          {getBrandName(selectedShop.brandId) && (
            <Badge variant="outline" className="border-purple-300 text-purple-700 bg-purple-50">
              {getBrandName(selectedShop.brandId)}
            </Badge>
          )}
        </div>

        {/* Shop summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-1 pt-4 px-4">
              <CardDescription className="text-xs">Total trade-ins</CardDescription>
              <CardTitle className="text-2xl">{selectedShop.totalTradeIns}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-4 px-4">
              <CardDescription className="text-xs">Valeur totale</CardDescription>
              <CardTitle className="text-2xl">{formatValue(selectedShop.totalValue)}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-4 px-4">
              <CardDescription className="text-xs">Signés</CardDescription>
              <CardTitle className="text-2xl text-green-600">{selectedShop.signed}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1 pt-4 px-4">
              <CardDescription className="text-xs">En attente</CardDescription>
              <CardTitle className="text-2xl text-yellow-600">{selectedShop.pending}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <Clock className="h-4 w-4 text-yellow-500" />
            </CardContent>
          </Card>
        </div>

        {/* Commerciaux table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Commerciaux & Trade-ins
            </CardTitle>
            <CardDescription>
              {shopCommerciaux.length} utilisateur{shopCommerciaux.length !== 1 ? "s" : ""} dans cette boutique
            </CardDescription>
          </CardHeader>
          <CardContent>
            {shopCommerciaux.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Aucun commercial dans cette boutique</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Utilisateur</TableHead>
                    <TableHead>Rôle</TableHead>
                    <TableHead className="text-center">Total</TableHead>
                    <TableHead className="text-center">Signés</TableHead>
                    <TableHead className="text-center">En attente</TableHead>
                    <TableHead className="text-center">Refusés</TableHead>
                    <TableHead className="text-right">Valeur totale</TableHead>
                    <TableHead>Dernier</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shopCommerciaux.map(c => (
                    <TableRow key={c.userId}>
                      <TableCell className="font-medium">{c.username}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {ROLE_LABELS[c.role] || c.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-bold">{c.totalTradeIns}</TableCell>
                      <TableCell className="text-center">
                        <StatusBadge count={c.signed} type="signed" />
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge count={c.pending} type="pending" />
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge count={c.declined} type="declined" />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatValue(c.totalValue)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {c.lastTradeIn ? new Date(c.lastTradeIn).toLocaleDateString("fr-FR") : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ── MAIN DASHBOARD ── */
  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard Boutiques</h1>
        <p className="text-muted-foreground">Vue d'ensemble des boutiques et activité trade-in</p>
      </div>

      {/* Global KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardDescription className="text-xs">Boutiques actives</CardDescription>
            <CardTitle className="text-3xl">{shops.length}</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <Store className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardDescription className="text-xs">Total trade-ins</CardDescription>
            <CardTitle className="text-3xl">{totalTradeIns}</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardDescription className="text-xs">Valeur totale signée</CardDescription>
            <CardTitle className="text-3xl">{formatValue(totalValue)}</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <TrendingUp className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </div>

      {/* Shops table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>Boutiques</CardTitle>
              <CardDescription>Clique sur une boutique pour voir le détail par commercial</CardDescription>
            </div>
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Boutique</TableHead>
                <TableHead>Marque</TableHead>
                <TableHead>Localisation</TableHead>
                <TableHead className="text-center">Trade-ins</TableHead>
                <TableHead className="text-center">Signés</TableHead>
                <TableHead className="text-center">En attente</TableHead>
                <TableHead className="text-center">Refusés</TableHead>
                <TableHead className="text-right">Valeur totale</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredShops.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-10">
                    Aucune boutique trouvée
                  </TableCell>
                </TableRow>
              ) : (
                filteredShops.map(shop => {
                  const brand = getBrandName(shop.brandId);
                  return (
                    <TableRow
                      key={shop.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedShop(shop)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="font-medium">{shop.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {brand ? (
                          <Badge variant="outline" className="border-purple-300 text-purple-700 bg-purple-50 text-xs">
                            {brand}
                          </Badge>
                        ) : <span className="text-xs text-gray-400">—</span>}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {[shop.city, shop.country].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell className="text-center font-bold">
                        {shop.totalTradeIns}
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge count={shop.signed} type="signed" />
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge count={shop.pending} type="pending" />
                      </TableCell>
                      <TableCell className="text-center">
                        <StatusBadge count={shop.declined} type="declined" />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatValue(shop.totalValue)}
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* All commercials ranking */}
      {commercials.filter(c => c.totalTradeIns > 0).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Classement Commerciaux
            </CardTitle>
            <CardDescription>Tous les commerciaux classés par nombre de trade-ins</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Utilisateur</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Boutique</TableHead>
                  <TableHead className="text-center">Total</TableHead>
                  <TableHead className="text-center">Signés</TableHead>
                  <TableHead className="text-center">En attente</TableHead>
                  <TableHead className="text-right">Valeur</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commercials
                  .filter(c => c.totalTradeIns > 0)
                  .map((c, i) => {
                    const shopName = shops.find(s => s.id === c.shopId)?.name;
                    return (
                      <TableRow key={c.userId}>
                        <TableCell className="text-muted-foreground font-mono text-sm">
                          {i + 1}
                        </TableCell>
                        <TableCell className="font-medium">{c.username}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-xs">
                            {ROLE_LABELS[c.role] || c.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {shopName || "—"}
                        </TableCell>
                        <TableCell className="text-center font-bold">{c.totalTradeIns}</TableCell>
                        <TableCell className="text-center">
                          <StatusBadge count={c.signed} type="signed" />
                        </TableCell>
                        <TableCell className="text-center">
                          <StatusBadge count={c.pending} type="pending" />
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatValue(c.totalValue)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
