import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Store, Users, BarChart3, TrendingUp, ChevronRight, ArrowLeft, Loader2, Search, CheckCircle, Clock, XCircle, Plus, Building2, Save, ChevronDown, ChevronUp, UserPlus, X, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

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

function CreateShopDialog({ brands }: { brands: { id: number; name: string }[] }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    currency: "EUR",
    brandId: "",
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/shops", data),
    onSuccess: () => {
      toast({ title: "Boutique créée", description: `La boutique "${form.name}" a été créée avec succès.` });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shops-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      setOpen(false);
      setForm({ name: "", address: "", phone: "", email: "", currency: "EUR", brandId: "" });
    },
    onError: (err: any) => {
      toast({ title: "Erreur", description: err.message || "Impossible de créer la boutique.", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload: any = {
      name: form.name.trim(),
      currency: form.currency,
    };
    if (form.address.trim()) payload.address = form.address.trim();
    if (form.phone.trim()) payload.phone = form.phone.trim();
    if (form.email.trim()) payload.email = form.email.trim();
    if (form.brandId) payload.brandId = parseInt(form.brandId);
    createMutation.mutate(payload);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Nouvelle boutique
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Créer une boutique</DialogTitle>
          <DialogDescription>Ajoutez une nouvelle boutique à la plateforme.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="shop-name">Nom de la boutique *</Label>
            <Input
              id="shop-name"
              placeholder="ex: Boutique Paris Centre"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shop-brand">Marque (optionnel)</Label>
            <Select value={form.brandId} onValueChange={v => setForm(f => ({ ...f, brandId: v }))}>
              <SelectTrigger id="shop-brand">
                <SelectValue placeholder="Aucune marque" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Aucune marque</SelectItem>
                {brands.map(b => (
                  <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shop-currency">Devise</Label>
            <Select value={form.currency} onValueChange={v => setForm(f => ({ ...f, currency: v }))}>
              <SelectTrigger id="shop-currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EUR">EUR (€)</SelectItem>
                <SelectItem value="DHS">DHS (Dirham)</SelectItem>
                <SelectItem value="USD">USD ($)</SelectItem>
                <SelectItem value="GBP">GBP (£)</SelectItem>
                <SelectItem value="XOF">XOF (CFA)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shop-address">Adresse (optionnel)</Label>
            <Input
              id="shop-address"
              placeholder="ex: 12 rue de la Paix, Paris"
              value={form.address}
              onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="shop-phone">Téléphone (optionnel)</Label>
              <Input
                id="shop-phone"
                placeholder="+33600000000"
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shop-email">Email (optionnel)</Label>
              <Input
                id="shop-email"
                type="email"
                placeholder="contact@boutique.fr"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" disabled={createMutation.isPending || !form.name.trim()}>
              {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Créer la boutique
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Panel de configuration du Profil Acheteur (Acquéreur contrat) ──────────────
function ShopBuyerProfilePanel({ shopId }: { shopId: number }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: shopData, isLoading } = useQuery<any>({
    queryKey: ['/api/shops', shopId],
    enabled: open,
  });

  const existingProfile = shopData?.buyerProfile || null;

  const [form, setForm] = useState({
    companyName: '',
    ice: '',
    address_line1: '',
    address_postalCode: '',
    address_city: '',
    address_country: 'Maroc',
    signerName: '',
    signerTitle: '',
  });

  // Pre-fill when data loads
  const [prefilled, setPrefilled] = useState(false);
  if (shopData && !prefilled) {
    const bp = shopData.buyerProfile;
    if (bp) {
      setForm({
        companyName: bp.companyName || '',
        ice: bp.ice || '',
        address_line1: bp.address?.line1 || '',
        address_postalCode: bp.address?.postalCode || '',
        address_city: bp.address?.city || '',
        address_country: bp.address?.country || 'Maroc',
        signerName: bp.signerName || '',
        signerTitle: bp.signerTitle || '',
      });
    }
    setPrefilled(true);
  }

  const updateMutation = useMutation({
    mutationFn: (data: any) => apiRequest('PATCH', `/api/shops/${shopId}`, data),
    onSuccess: () => {
      toast({ title: "Profil sauvegardé", description: "Le profil acheteur a été mis à jour pour cette boutique." });
      queryClient.invalidateQueries({ queryKey: ['/api/shops', shopId] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shops-dashboard'] });
    },
    onError: (err: any) => {
      toast({ title: "Erreur", description: err.message || "Impossible de sauvegarder.", variant: "destructive" });
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const buyerProfile = {
      companyName: form.companyName.trim(),
      ice: form.ice.trim(),
      address: {
        line1: form.address_line1.trim(),
        postalCode: form.address_postalCode.trim(),
        city: form.address_city.trim(),
        country: form.address_country.trim(),
      },
      signerName: form.signerName.trim(),
      signerTitle: form.signerTitle.trim(),
    };
    updateMutation.mutate({ buyerProfile });
  };

  const f = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <Card className="border-blue-200 dark:border-blue-800">
      <CardHeader
        className="cursor-pointer select-none"
        onClick={() => { setOpen(o => !o); setPrefilled(false); }}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-blue-600" />
            Profil Acheteur (Acquéreur des contrats)
          </CardTitle>
          <div className="flex items-center gap-2">
            {existingProfile?.companyName ? (
              <span className="text-sm text-green-600 font-medium">{existingProfile.companyName}</span>
            ) : (
              <span className="text-sm text-orange-500">Non configuré</span>
            )}
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </div>
        <CardDescription>
          Ces informations apparaissent comme "L'Acquéreur" sur tous les contrats de cette boutique.
        </CardDescription>
      </CardHeader>

      {open && (
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bp-company">Raison sociale *</Label>
                  <Input id="bp-company" placeholder="Orange SA" value={form.companyName} onChange={f('companyName')} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bp-ice">ICE *</Label>
                  <Input id="bp-ice" placeholder="000000000000000" value={form.ice} onChange={f('ice')} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bp-addr1">Adresse</Label>
                <Input id="bp-addr1" placeholder="12, Boulevard Mohammed V" value={form.address_line1} onChange={f('address_line1')} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bp-cp">Code postal</Label>
                  <Input id="bp-cp" placeholder="20000" value={form.address_postalCode} onChange={f('address_postalCode')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bp-city">Ville</Label>
                  <Input id="bp-city" placeholder="Casablanca" value={form.address_city} onChange={f('address_city')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bp-country">Pays</Label>
                  <Input id="bp-country" placeholder="Maroc" value={form.address_country} onChange={f('address_country')} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bp-signer">Nom du signataire</Label>
                  <Input id="bp-signer" placeholder="Mohamed Alaoui" value={form.signerName} onChange={f('signerName')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bp-title">Titre</Label>
                  <Input id="bp-title" placeholder="Directeur Régional" value={form.signerTitle} onChange={f('signerTitle')} />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={updateMutation.isPending} className="gap-2">
                  {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Sauvegarder le profil
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      )}
    </Card>
  );
}

export default function ShopsManagement() {
  const { toast } = useToast();
  const [selectedShop, setSelectedShop] = useState<ShopStat | null>(null);
  const [search, setSearch] = useState("");
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [selectedShopIds, setSelectedShopIds] = useState<number[]>([]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ['/api/admin/shops-dashboard'],
  });

  const { data: brandsData } = useQuery<{ ok: boolean; brands: { id: number; name: string }[] }>({
    queryKey: ['/api/brands'],
  });

  const { data: allUsersData } = useQuery<{ ok: boolean; users: any[] }>({
    queryKey: ['/api/shop/users'],
    enabled: isAssignOpen,
  });

  const brands = brandsData?.brands || [];
  const getBrandName = (id?: number | null) => brands.find(b => b.id === id)?.name;

  const shops = data?.shops || [];
  const commercials = data?.commercials || [];

  const [editingBrand, setEditingBrand] = useState(false);

  const updateBrandMutation = useMutation({
    mutationFn: (brandId: number | null) =>
      apiRequest('PATCH', `/api/shops/${selectedShop?.id}`, { brandId }),
    onSuccess: (_, brandId) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shops-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      const brandName = brandId ? brands.find(b => b.id === brandId)?.name : null;
      setSelectedShop(prev => prev ? { ...prev, brandId } : prev);
      setEditingBrand(false);
      toast({ title: "Marque mise à jour", description: brandName ? `La boutique est maintenant liée à "${brandName}".` : "La marque a été retirée." });
    },
    onError: (err: any) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (userIds: number[]) => {
      await Promise.all(
        userIds.map(uid => apiRequest('PATCH', `/api/shop/users/${uid}`, { shopId: selectedShop?.id }))
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shops-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
      setIsAssignOpen(false);
      setSelectedUserIds([]);
      setUserSearch("");
      toast({ title: "Utilisateurs assignés", description: `${selectedUserIds.length} utilisateur(s) assigné(s) à la boutique.` });
    },
    onError: (err: any) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      await Promise.all(ids.map(id => apiRequest('DELETE', `/api/shops/${id}`)));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/shops-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      toast({ title: "Boutiques supprimées", description: `${selectedShopIds.length} boutique(s) supprimée(s).` });
      setSelectedShopIds([]);
      setConfirmDeleteOpen(false);
    },
    onError: (err: any) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
      setConfirmDeleteOpen(false);
    },
  });

  const filteredShops = shops.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.city || "").toLowerCase().includes(search.toLowerCase())
  );
  const allFilteredSelected = filteredShops.length > 0 && filteredShops.every(s => selectedShopIds.includes(s.id));

  const shopCommerciaux = selectedShop
    ? commercials.filter(c => c.shopId === selectedShop.id)
    : [];

  const totalTradeIns = shops.reduce((s, x) => s + x.totalTradeIns, 0);
  const totalValue = shops.reduce((s, x) => s + x.totalValue, 0);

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
        <div className="flex items-center gap-3 flex-wrap">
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

          {/* Brand editor */}
          {editingBrand ? (
            <div className="flex items-center gap-2">
              <Select
                defaultValue={selectedShop.brandId ? String(selectedShop.brandId) : "none"}
                onValueChange={val => {
                  updateBrandMutation.mutate(val === "none" ? null : parseInt(val));
                }}
                disabled={updateBrandMutation.isPending}
              >
                <SelectTrigger className="w-44 h-8 text-sm">
                  <SelectValue placeholder="Choisir une marque..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Aucune marque —</SelectItem>
                  {brands.map(b => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="ghost" size="sm" onClick={() => setEditingBrand(false)} className="h-8 px-2">
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <button
              onClick={() => setEditingBrand(true)}
              className="flex items-center gap-1.5 group"
              title="Modifier la marque"
            >
              {getBrandName(selectedShop.brandId) ? (
                <Badge variant="outline" className="border-purple-300 text-purple-700 bg-purple-50 group-hover:bg-purple-100 transition-colors cursor-pointer">
                  {getBrandName(selectedShop.brandId)}
                  <Save className="h-3 w-3 ml-1 opacity-0 group-hover:opacity-60 transition-opacity" />
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground border-dashed group-hover:border-purple-300 group-hover:text-purple-600 transition-colors cursor-pointer">
                  + Assigner une marque
                </Badge>
              )}
            </button>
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

        {/* Profil Acheteur */}
        <ShopBuyerProfilePanel shopId={selectedShop.id} />

        {/* Assign users dialog */}
        <Dialog open={isAssignOpen} onOpenChange={(o) => { setIsAssignOpen(o); if (!o) { setSelectedUserIds([]); setUserSearch(""); } }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                Assigner des utilisateurs — {selectedShop.name}
              </DialogTitle>
              <DialogDescription>
                Sélectionnez les utilisateurs à rattacher à cette boutique comme boutique principale.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="Rechercher un utilisateur..."
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                />
              </div>
              {(() => {
                const allUsers = allUsersData?.users || [];
                const currentShopUserIds = new Set(shopCommerciaux.map(c => c.userId));
                const filtered = allUsers.filter(u =>
                  !currentShopUserIds.has(u.id) &&
                  (u.username?.toLowerCase().includes(userSearch.toLowerCase()) ||
                   u.email?.toLowerCase().includes(userSearch.toLowerCase()))
                );
                if (!allUsersData) return <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
                if (filtered.length === 0) return <p className="text-center text-sm text-muted-foreground py-4">{userSearch ? "Aucun résultat" : "Tous les utilisateurs sont déjà dans cette boutique"}</p>;
                return (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-muted-foreground">{filtered.length} utilisateur(s) disponible(s)</span>
                      <button
                        type="button"
                        className="text-xs text-primary underline"
                        onClick={() => setSelectedUserIds(
                          selectedUserIds.length === filtered.length ? [] : filtered.map(u => u.id)
                        )}
                      >
                        {selectedUserIds.length === filtered.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                      </button>
                    </div>
                    <div className="border rounded-md divide-y max-h-64 overflow-y-auto">
                      {filtered.map(u => (
                        <label key={u.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50">
                          <input
                            type="checkbox"
                            className="accent-primary w-4 h-4 shrink-0"
                            checked={selectedUserIds.includes(u.id)}
                            onChange={e => setSelectedUserIds(prev =>
                              e.target.checked ? [...prev, u.id] : prev.filter(id => id !== u.id)
                            )}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{u.username}</p>
                            <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                          </div>
                          <Badge variant="secondary" className="text-xs shrink-0">
                            {ROLE_LABELS[u.role] || u.role}
                          </Badge>
                          {u.shopId && u.shopId !== selectedShop?.id && (
                            <span className="text-xs text-orange-600 shrink-0">
                              (autre boutique)
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })()}
              {selectedUserIds.length > 0 && (
                <p className="text-xs text-primary font-medium">
                  {selectedUserIds.length} utilisateur(s) sélectionné(s)
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAssignOpen(false)}>Annuler</Button>
              <Button
                disabled={selectedUserIds.length === 0 || assignMutation.isPending}
                onClick={() => assignMutation.mutate(selectedUserIds)}
              >
                {assignMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Assigner {selectedUserIds.length > 0 ? `(${selectedUserIds.length})` : ''}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Commerciaux table */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Utilisateurs
                </CardTitle>
                <CardDescription>
                  {shopCommerciaux.length} utilisateur{shopCommerciaux.length !== 1 ? "s" : ""} dans cette boutique
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" className="gap-2 shrink-0" onClick={() => setIsAssignOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Assigner des utilisateurs
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {shopCommerciaux.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <Users className="h-10 w-10 mx-auto text-muted-foreground/40" />
                <p className="text-muted-foreground">Aucun utilisateur dans cette boutique</p>
                <Button size="sm" variant="outline" className="gap-2" onClick={() => setIsAssignOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  Assigner des utilisateurs
                </Button>
              </div>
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard Boutiques</h1>
          <p className="text-muted-foreground">Vue d'ensemble des boutiques et activité trade-in</p>
        </div>
        <CreateShopDialog brands={brands} />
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

      {/* Confirm delete dialog */}
      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer {selectedShopIds.length} boutique(s) ?</DialogTitle>
            <DialogDescription>
              Cette action est irréversible. Les boutiques sélectionnées seront supprimées définitivement.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>Annuler</Button>
            <Button
              variant="destructive"
              disabled={bulkDeleteMutation.isPending}
              onClick={() => bulkDeleteMutation.mutate(selectedShopIds)}
            >
              {bulkDeleteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Supprimer {selectedShopIds.length > 0 ? `(${selectedShopIds.length})` : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Shops table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>Boutiques</CardTitle>
              <CardDescription>Cliquez sur une boutique pour voir le détail par commercial</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {selectedShopIds.length > 0 && (
                <Button
                  size="sm"
                  variant="destructive"
                  className="gap-2"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  Supprimer ({selectedShopIds.length})
                </Button>
              )}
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
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    className="accent-primary w-4 h-4"
                    checked={allFilteredSelected}
                    onChange={e => {
                      setSelectedShopIds(e.target.checked ? filteredShops.map(s => s.id) : []);
                    }}
                  />
                </TableHead>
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
                  <TableCell colSpan={10} className="text-center text-muted-foreground py-10">
                    Aucune boutique trouvée
                  </TableCell>
                </TableRow>
              ) : (
                filteredShops.map(shop => {
                  const brand = getBrandName(shop.brandId);
                  const isChecked = selectedShopIds.includes(shop.id);
                  return (
                    <TableRow
                      key={shop.id}
                      className={`hover:bg-muted/50 ${isChecked ? 'bg-muted/30' : ''}`}
                    >
                      <TableCell onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="accent-primary w-4 h-4"
                          checked={isChecked}
                          onChange={e => {
                            setSelectedShopIds(prev =>
                              e.target.checked ? [...prev, shop.id] : prev.filter(id => id !== shop.id)
                            );
                          }}
                        />
                      </TableCell>
                      <TableCell
                        className="cursor-pointer"
                        onClick={() => setSelectedShop(shop)}
                      >
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-muted-foreground shrink-0" />
                          <span className="font-medium">{shop.name}</span>
                        </div>
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer">
                        {brand ? (
                          <Badge variant="outline" className="border-purple-300 text-purple-700 bg-purple-50 text-xs">
                            {brand}
                          </Badge>
                        ) : <span className="text-xs text-gray-400">—</span>}
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer text-sm text-muted-foreground">
                        {[shop.city, shop.country].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer text-center font-bold">
                        {shop.totalTradeIns}
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer text-center">
                        <StatusBadge count={shop.signed} type="signed" />
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer text-center">
                        <StatusBadge count={shop.pending} type="pending" />
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer text-center">
                        <StatusBadge count={shop.declined} type="declined" />
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer text-right font-medium">
                        {formatValue(shop.totalValue)}
                      </TableCell>
                      <TableCell onClick={() => setSelectedShop(shop)} className="cursor-pointer">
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
