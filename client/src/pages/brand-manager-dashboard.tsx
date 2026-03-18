import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Store, Users, BarChart3, TrendingUp, ChevronRight, ArrowLeft,
  Loader2, CheckCircle, Clock, XCircle, Award, Target, Activity
} from "lucide-react";

type ShopStat = {
  id: number;
  name: string;
  address?: string;
  totalTradeIns: number;
  totalValue: number;
  signed: number;
  pending: number;
  declined: number;
  lastTradeIn: string | null;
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
  brand: { id: number; name: string } | null;
  shops: ShopStat[];
  commercials: CommercialStat[];
  period: string;
};

type Period = "month" | "quarter" | "all";

const PERIOD_LABELS: Record<Period, string> = {
  month: "Ce mois",
  quarter: "3 derniers mois",
  all: "Tout",
};

const ROLE_LABELS: Record<string, string> = {
  commercial: "Commercial",
  manager: "Manager",
  store_manager: "Resp. Boutique",
};

const formatValue = (v: number) =>
  v >= 1000000
    ? `${(v / 1000000).toFixed(2)}M MAD`
    : v >= 1000
    ? `${(v / 1000).toFixed(1)}k MAD`
    : `${v} MAD`;

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const StatusPill = ({ count, type }: { count: number; type: "signed" | "pending" | "declined" }) => {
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

const KpiCard = ({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  color?: string;
}) => (
  <Card>
    <CardContent className="pt-5 pb-4 px-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
          <p className={`text-2xl font-bold mt-1 ${color || ""}`}>{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        <div className="p-2 bg-muted rounded-lg">
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>
    </CardContent>
  </Card>
);

export default function BrandManagerDashboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("all");
  const [selectedShop, setSelectedShop] = useState<ShopStat | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery<DashboardData>({
    queryKey: ["/api/brand-manager/dashboard", period],
    queryFn: async () => {
      const res = await fetch(`/api/brand-manager/dashboard?period=${period}`, {
        credentials: "include",
      });
      return res.json();
    },
    refetchOnMount: true,
    staleTime: 0,
  });

  const brand = data?.brand;
  const shops = data?.shops || [];
  const commercials = data?.commercials || [];

  const totalTradeIns = shops.reduce((s, x) => s + x.totalTradeIns, 0);
  const totalValue = shops.reduce((s, x) => s + x.totalValue, 0);
  const totalSigned = shops.reduce((s, x) => s + x.signed, 0);
  const totalPending = shops.reduce((s, x) => s + x.pending, 0);
  const tauxSignature = totalTradeIns > 0 ? Math.round((totalSigned / totalTradeIns) * 100) : 0;

  const topCommercials = [...commercials]
    .sort((a, b) => b.totalTradeIns - a.totalTradeIns)
    .filter(c => c.totalTradeIns > 0);

  const shopCommerciaux = selectedShop
    ? commercials.filter(c => c.shopId === selectedShop.id)
    : [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (data && !data.ok) {
    const errMsg: string = (data as any).error || '';
    const isBrandMissing = errMsg.includes('No brand') || errMsg.includes('brand');
    return (
      <div className="container mx-auto py-12 text-center">
        <Store className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
        <h2 className="text-lg font-semibold">
          {isBrandMissing ? 'Aucune marque associée' : 'Erreur d\'accès'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isBrandMissing
            ? 'Contactez votre administrateur pour associer une marque à votre compte.'
            : errMsg || 'Une erreur est survenue. Veuillez réessayer.'}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => refetch()}>
          Réessayer
        </Button>
      </div>
    );
  }

  /* ── DETAIL VIEW : one shop ── */
  if (selectedShop) {
    return (
      <div className="container mx-auto py-8 max-w-5xl space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedShop(null)}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Retour
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{selectedShop.name}</h1>
            {selectedShop.address && (
              <p className="text-sm text-muted-foreground">{selectedShop.address}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <KpiCard label="Trade-ins" value={selectedShop.totalTradeIns} icon={BarChart3} />
          <KpiCard label="Valeur totale" value={formatValue(selectedShop.totalValue)} icon={TrendingUp} />
          <KpiCard label="Signés" value={selectedShop.signed} icon={CheckCircle} color="text-green-600" />
          <KpiCard label="En attente" value={selectedShop.pending} icon={Clock} color="text-yellow-600" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4" /> Équipe — {selectedShop.name}
            </CardTitle>
            <CardDescription>{shopCommerciaux.length} membre{shopCommerciaux.length !== 1 ? "s" : ""}</CardDescription>
          </CardHeader>
          <CardContent>
            {shopCommerciaux.length === 0 ? (
              <p className="text-center text-muted-foreground py-10 text-sm">Aucun commercial dans cette boutique</p>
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
                    <TableHead className="text-right">Valeur</TableHead>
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
                      <TableCell className="text-center"><StatusPill count={c.signed} type="signed" /></TableCell>
                      <TableCell className="text-center"><StatusPill count={c.pending} type="pending" /></TableCell>
                      <TableCell className="text-center"><StatusPill count={c.declined} type="declined" /></TableCell>
                      <TableCell className="text-right font-medium">{formatValue(c.totalValue)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{fmtDate(c.lastTradeIn)}</TableCell>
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

  /* ── MAIN REPORTING ── */
  return (
    <div className="container mx-auto py-8 max-w-6xl space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">Reporting</h1>
            {brand && (
              <Badge className="bg-purple-100 text-purple-800 border-purple-200 border font-semibold text-sm px-3 py-0.5">
                {brand.name}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Vue d'ensemble de l'activité trade-in — {shops.length} boutique{shops.length !== 1 ? "s" : ""}
          </p>
        </div>

        {/* Period selector */}
        <div className="flex bg-muted rounded-lg p-1 gap-1">
          {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                period === p
                  ? "bg-white text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard label="Boutiques" value={shops.length} icon={Store} />
        <KpiCard label="Trade-ins" value={totalTradeIns} icon={BarChart3} />
        <KpiCard label="Signés" value={totalSigned} icon={CheckCircle} color="text-green-600" />
        <KpiCard label="En attente" value={totalPending} icon={Clock} color="text-yellow-600" />
        <KpiCard
          label="Taux de signature"
          value={`${tauxSignature}%`}
          sub={`${totalSigned} / ${totalTradeIns}`}
          icon={Target}
          color={tauxSignature >= 70 ? "text-green-600" : tauxSignature >= 40 ? "text-yellow-600" : "text-red-600"}
        />
      </div>

      {/* Valeur totale */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-100">
        <CardContent className="pt-5 pb-4 px-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-blue-600 font-semibold uppercase tracking-wide">Valeur totale trade-ins signés</p>
            <p className="text-4xl font-bold text-blue-900 mt-1">{formatValue(totalValue)}</p>
            <p className="text-xs text-blue-600 mt-1">{PERIOD_LABELS[period]}</p>
          </div>
          <TrendingUp className="h-12 w-12 text-blue-200" />
        </CardContent>
      </Card>

      {/* Shops table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Store className="h-4 w-4" /> Performance par boutique
          </CardTitle>
          <CardDescription>Cliquez sur une boutique pour voir le détail par commercial</CardDescription>
        </CardHeader>
        <CardContent>
          {shops.length === 0 ? (
            <p className="text-center text-muted-foreground py-10 text-sm">Aucune boutique trouvée</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Boutique</TableHead>
                  <TableHead>Localisation</TableHead>
                  <TableHead className="text-center">Trade-ins</TableHead>
                  <TableHead className="text-center">Signés</TableHead>
                  <TableHead className="text-center">En attente</TableHead>
                  <TableHead className="text-center">Refusés</TableHead>
                  <TableHead className="text-center">Taux</TableHead>
                  <TableHead className="text-right">Valeur</TableHead>
                  <TableHead>Dernier</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...shops]
                  .sort((a, b) => b.totalTradeIns - a.totalTradeIns)
                  .map(shop => {
                    const taux = shop.totalTradeIns > 0
                      ? Math.round((shop.signed / shop.totalTradeIns) * 100)
                      : 0;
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
                        <TableCell className="text-sm text-muted-foreground">
                          {shop.address || "—"}
                        </TableCell>
                        <TableCell className="text-center font-bold">{shop.totalTradeIns}</TableCell>
                        <TableCell className="text-center"><StatusPill count={shop.signed} type="signed" /></TableCell>
                        <TableCell className="text-center"><StatusPill count={shop.pending} type="pending" /></TableCell>
                        <TableCell className="text-center"><StatusPill count={shop.declined} type="declined" /></TableCell>
                        <TableCell className="text-center">
                          <span className={`text-xs font-semibold ${taux >= 70 ? "text-green-600" : taux >= 40 ? "text-yellow-600" : "text-red-500"}`}>
                            {taux}%
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatValue(shop.totalValue)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{fmtDate(shop.lastTradeIn)}</TableCell>
                        <TableCell>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Top performers */}
      {topCommercials.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-yellow-500" /> Top Commerciaux
            </CardTitle>
            <CardDescription>Classement par nombre de trade-ins sur la période sélectionnée</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Utilisateur</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Boutique</TableHead>
                  <TableHead className="text-center">Total</TableHead>
                  <TableHead className="text-center">Signés</TableHead>
                  <TableHead className="text-center">Taux</TableHead>
                  <TableHead className="text-right">Valeur</TableHead>
                  <TableHead>Dernier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCommercials.map((c, i) => {
                  const shopName = shops.find(s => s.id === c.shopId)?.name;
                  const taux = c.totalTradeIns > 0 ? Math.round((c.signed / c.totalTradeIns) * 100) : 0;
                  return (
                    <TableRow key={c.userId}>
                      <TableCell>
                        {i === 0 ? (
                          <Award className="h-4 w-4 text-yellow-500" />
                        ) : i === 1 ? (
                          <Award className="h-4 w-4 text-slate-400" />
                        ) : i === 2 ? (
                          <Award className="h-4 w-4 text-amber-600" />
                        ) : (
                          <span className="text-xs text-muted-foreground font-mono">{i + 1}</span>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{c.username}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {ROLE_LABELS[c.role] || c.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{shopName || "—"}</TableCell>
                      <TableCell className="text-center font-bold">{c.totalTradeIns}</TableCell>
                      <TableCell className="text-center"><StatusPill count={c.signed} type="signed" /></TableCell>
                      <TableCell className="text-center">
                        <span className={`text-xs font-semibold ${taux >= 70 ? "text-green-600" : taux >= 40 ? "text-yellow-600" : "text-red-500"}`}>
                          {taux}%
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatValue(c.totalValue)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{fmtDate(c.lastTradeIn)}</TableCell>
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
