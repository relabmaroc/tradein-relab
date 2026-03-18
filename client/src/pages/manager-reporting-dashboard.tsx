import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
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

export default function ManagerReportingDashboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>("all");
  const [selectedShop, setSelectedShop] = useState<ShopStat | null>(null);

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/manager/dashboard", period],
    queryFn: async () => {
      const res = await fetch(`/api/manager/dashboard?period=${period}`, {
        credentials: "include",
      });
      return res.json();
    },
    refetchOnMount: true,
    staleTime: 0,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data?.ok) {
    return (
      <div className="max-w-2xl mx-auto mt-16 text-center px-4">
        <Store className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">Boutiques non configurées</h2>
        <p className="text-muted-foreground">
          Aucune boutique n'est assignée à votre compte. Contactez votre administrateur.
        </p>
      </div>
    );
  }

  const shops = data.shops || [];
  const allCommercials = data.commercials || [];

  const totalTradeIns = shops.reduce((s, sh) => s + sh.totalTradeIns, 0);
  const totalValue = shops.reduce((s, sh) => s + sh.totalValue, 0);
  const totalSigned = shops.reduce((s, sh) => s + sh.signed, 0);
  const totalPending = shops.reduce((s, sh) => s + sh.pending, 0);
  const signedRate = totalTradeIns > 0 ? Math.round((totalSigned / totalTradeIns) * 100) : 0;

  // If a shop is selected, show its commercial detail view
  if (selectedShop) {
    const shopCommercials = allCommercials.filter((c) => c.shopId === selectedShop.id);

    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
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
          <KpiCard label="Valeur totale" value={formatValue(selectedShop.totalValue)} icon={TrendingUp} color="text-primary" />
          <KpiCard label="Signés" value={selectedShop.signed} icon={CheckCircle} color="text-green-600" />
          <KpiCard label="En attente" value={selectedShop.pending} icon={Clock} color="text-yellow-600" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" /> Commerciaux de cette boutique
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {shopCommercials.length === 0 ? (
              <p className="text-sm text-muted-foreground p-6">Aucun commercial dans cette boutique.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Commercial</TableHead>
                    <TableHead>Rôle</TableHead>
                    <TableHead className="text-right">Trade-ins</TableHead>
                    <TableHead className="text-right">Valeur</TableHead>
                    <TableHead className="text-center">Statuts</TableHead>
                    <TableHead className="text-right">Dernier</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shopCommercials.map((c) => (
                    <TableRow key={c.userId}>
                      <TableCell className="font-medium">{c.username}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{ROLE_LABELS[c.role] || c.role}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">{c.totalTradeIns}</TableCell>
                      <TableCell className="text-right">{formatValue(c.totalValue)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <StatusPill count={c.signed} type="signed" />
                          <StatusPill count={c.pending} type="pending" />
                          <StatusPill count={c.declined} type="declined" />
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">
                        {fmtDate(c.lastTradeIn)}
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

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Store className="h-6 w-6 text-primary" />
            Reporting — Mes boutiques
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {shops.length} boutique{shops.length > 1 ? "s" : ""} assignée{shops.length > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          {(["month", "quarter", "all"] as Period[]).map((p) => (
            <Button
              key={p}
              variant={period === p ? "default" : "outline"}
              size="sm"
              onClick={() => setPeriod(p)}
            >
              {PERIOD_LABELS[p]}
            </Button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KpiCard label="Total trade-ins" value={totalTradeIns} icon={BarChart3} />
        <KpiCard label="Valeur totale" value={formatValue(totalValue)} icon={TrendingUp} color="text-primary" />
        <KpiCard
          label="Taux de signature"
          value={`${signedRate}%`}
          sub={`${totalSigned} signés`}
          icon={Award}
          color={signedRate >= 60 ? "text-green-600" : signedRate >= 40 ? "text-yellow-600" : "text-red-600"}
        />
        <KpiCard label="En attente" value={totalPending} icon={Activity} color="text-yellow-600" />
      </div>

      {/* Shops table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="h-5 w-5" /> Boutiques
          </CardTitle>
          <CardDescription>Cliquez sur une boutique pour voir le détail de ses commerciaux</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {shops.length === 0 ? (
            <p className="text-sm text-muted-foreground p-6">Aucune donnée disponible.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Boutique</TableHead>
                  <TableHead className="text-right">Trade-ins</TableHead>
                  <TableHead className="text-right">Valeur</TableHead>
                  <TableHead className="text-center">Statuts</TableHead>
                  <TableHead className="text-right">Dernier</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shops.map((shop) => (
                  <TableRow
                    key={shop.id}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => setSelectedShop(shop)}
                  >
                    <TableCell>
                      <div className="font-medium">{shop.name}</div>
                      {shop.address && (
                        <div className="text-xs text-muted-foreground">{shop.address}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">{shop.totalTradeIns}</TableCell>
                    <TableCell className="text-right">{formatValue(shop.totalValue)}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <StatusPill count={shop.signed} type="signed" />
                        <StatusPill count={shop.pending} type="pending" />
                        <StatusPill count={shop.declined} type="declined" />
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {fmtDate(shop.lastTradeIn)}
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Top commercials */}
      {allCommercials.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" /> Top commerciaux
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Commercial</TableHead>
                  <TableHead>Boutique</TableHead>
                  <TableHead className="text-right">Trade-ins</TableHead>
                  <TableHead className="text-right">Valeur</TableHead>
                  <TableHead className="text-center">Statuts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allCommercials.slice(0, 10).map((c, idx) => {
                  const shopName = shops.find((s) => s.id === c.shopId)?.name || "—";
                  return (
                    <TableRow key={c.userId}>
                      <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                      <TableCell className="font-medium">{c.username}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{shopName}</TableCell>
                      <TableCell className="text-right font-semibold">{c.totalTradeIns}</TableCell>
                      <TableCell className="text-right">{formatValue(c.totalValue)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <StatusPill count={c.signed} type="signed" />
                          <StatusPill count={c.pending} type="pending" />
                          <StatusPill count={c.declined} type="declined" />
                        </div>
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
