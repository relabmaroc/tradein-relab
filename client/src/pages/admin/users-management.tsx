import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/auth-provider";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { UserPlus, Edit, Trash2, Ban, CheckCircle, Loader2, Mail, Globe, Store, Building2, Upload, Download, FileSpreadsheet, CheckCircle2, XCircle, Users, Settings2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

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

interface User {
  id: number;
  username: string;
  email: string;
  role: string;
  isActive: boolean;
  creditsUsed: number;
  shopId: number | null;
  managerId: number | null;
  timezone?: string;
  workingHoursStart?: string;
  workingHoursEnd?: string;
  buyerProfile?: { posSellerCode?: string; storeCode?: string } | null;
  assignedStores?: number[];
}

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const createUserSchema = z.object({
  username: z.string().min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères"),
  email: z.string().email("Email invalide"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
  role: z.enum(["commercial", "manager", "store_manager", "brand_manager", "admin"]),
  shopId: z.number().optional(),
  brandId: z.number().optional(),
  phone: z.string().optional(),
  timezone: z.string().default("Africa/Casablanca"),
  posSellerCode: z.string().max(50).optional(),
  storeCode: z.string().max(50).optional(),
  rib: z.string().max(34).optional(),
  orangeMoneyNumber: z.string().max(20).optional(),
  workingHoursStart: z.string().regex(TIME_REGEX, "Format HH:mm requis").default("00:00"),
  workingHoursEnd: z.string().regex(TIME_REGEX, "Format HH:mm requis").default("23:59"),
});

const updateUserSchema = z.object({
  username: z.string().min(3).optional(),
  email: z.string().email().optional(),
  role: z.enum(["commercial", "manager", "store_manager", "brand_manager", "admin"]).optional(),
  isActive: z.boolean().optional(),
  shopId: z.number().optional(),
  brandId: z.number().optional(),
  phone: z.string().optional(),
  timezone: z.string().optional(),
  posSellerCode: z.string().max(50).optional(),
  storeCode: z.string().max(50).optional(),
  rib: z.string().max(34).optional(),
  orangeMoneyNumber: z.string().max(20).optional(),
  workingHoursStart: z.string().regex(TIME_REGEX, "Format HH:mm requis").optional(),
  workingHoursEnd: z.string().regex(TIME_REGEX, "Format HH:mm requis").optional(),
});

const bulkEditSchema = z.object({
  timezone: z.string().optional(),
  workingHoursStart: z.string().regex(TIME_REGEX, "Format HH:mm").optional().or(z.literal('')),
  workingHoursEnd: z.string().regex(TIME_REGEX, "Format HH:mm").optional().or(z.literal('')),
  role: z.enum(["commercial", "manager", "store_manager", "brand_manager", "admin", ""]).optional(),
  shopId: z.number().optional(),
  isActive: z.enum(["true", "false", ""]).optional(),
});

type CreateUserInput = z.infer<typeof createUserSchema>;
type UpdateUserInput = z.infer<typeof updateUserSchema>;
type BulkEditInput = z.infer<typeof bulkEditSchema>;

export default function UsersManagement() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [createBrandMode, setCreateBrandMode] = useState<'select' | 'new'>('select');
  const [newCreateBrandName, setNewCreateBrandName] = useState('');
  const [editBrandMode, setEditBrandMode] = useState<'select' | 'new'>('select');
  const [newEditBrandName, setNewEditBrandName] = useState('');
  const [createShopMode, setCreateShopMode] = useState<'select' | 'new'>('select');
  const [newCreateShopName, setNewCreateShopName] = useState('');
  const [editShopMode, setEditShopMode] = useState<'select' | 'new'>('select');
  const [newEditShopName, setNewEditShopName] = useState('');
  const [createAssignedStores, setCreateAssignedStores] = useState<number[]>([]);
  const [editAssignedStores, setEditAssignedStores] = useState<number[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importResults, setImportResults] = useState<null | { total: number; successCount: number; errorCount: number; results: { row: number; username: string; status: 'ok' | 'error'; error?: string }[] }>(null);
  const [isImportResultsOpen, setIsImportResultsOpen] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);

  // Bulk selection
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);

  const bulkEditForm = useForm<BulkEditInput>({
    resolver: zodResolver(bulkEditSchema),
    defaultValues: { timezone: '', workingHoursStart: '', workingHoursEnd: '', role: '', isActive: '' },
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: async (data: BulkEditInput) => {
      const updates: Record<string, any> = {};
      if (data.timezone) updates.timezone = data.timezone;
      if (data.workingHoursStart) updates.workingHoursStart = data.workingHoursStart;
      if (data.workingHoursEnd) updates.workingHoursEnd = data.workingHoursEnd;
      if (data.role) updates.role = data.role;
      if (data.shopId) updates.shopId = data.shopId;
      if (data.isActive === 'true') updates.isActive = true;
      if (data.isActive === 'false') updates.isActive = false;
      const res = await apiRequest('PATCH', '/api/shop/users/bulk', { userIds: selectedUserIds, updates });
      return res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
      setIsBulkEditOpen(false);
      setSelectedUserIds([]);
      bulkEditForm.reset({ timezone: '', workingHoursStart: '', workingHoursEnd: '', role: '', isActive: '' });
      toast({ title: "Modification en masse", description: `${result.updatedCount} utilisateur(s) mis à jour.` });
    },
    onError: (err: any) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const handleTemplateDownload = () => {
    window.location.href = '/api/shop/users/import-template';
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/shop/users/import', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      setImportResults(data);
      setIsImportResultsOpen(true);
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
    } catch (err: any) {
      toast({ title: "Erreur d'import", description: err.message, variant: 'destructive' });
    } finally {
      setIsImporting(false);
      if (importFileRef.current) importFileRef.current.value = '';
    }
  };

  // Fetch users
  const { data, isLoading } = useQuery<{ ok: boolean; users: User[]; total: number }>({
    queryKey: ['/api/shop/users'],
  });

  // Fetch boutiques
  const { data: shopsData } = useQuery<{ ok: boolean; shops: { id: number; name: string; brandId?: number | null }[] }>({
    queryKey: ['/api/shops'],
  });
  const shops = shopsData?.shops || [];

  // Fetch brands
  const { data: brandsData } = useQuery<{ ok: boolean; brands: { id: number; name: string }[] }>({
    queryKey: ['/api/brands'],
  });
  const brands = brandsData?.brands || [];

  const users = data?.users || [];

  // Create user mutation
  const createForm = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      role: "commercial",
    },
  });

  const [resendEmailUserId, setResendEmailUserId] = useState<number | null>(null);
  const resendEmailMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await apiRequest('POST', `/api/shop/users/${userId}/resend-setup-email`, {});
      return response.json();
    },
    onSuccess: (data) => {
      setResendEmailUserId(null);
      toast({
        title: "Email envoyé",
        description: data.sent 
          ? "L'email de configuration a été renvoyé." 
          : `Email non configuré. Lien: ${data.setupUrl}`,
      });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible d'envoyer l'email", variant: "destructive" });
    },
  });

  const createUserMutation = useMutation({
    mutationFn: async (data: CreateUserInput) => {
      const { posSellerCode, storeCode, rib, orangeMoneyNumber, timezone, workingHoursStart, workingHoursEnd, ...rest } = data;
      const payload: any = { ...rest, timezone, workingHoursStart, workingHoursEnd };
      if (posSellerCode) payload.posSellerCode = posSellerCode;
      if (storeCode) payload.storeCode = storeCode;
      if (rib) payload.rib = rib;
      if (orangeMoneyNumber) payload.orangeMoneyNumber = orangeMoneyNumber;
      if (createShopMode === 'new' && newCreateShopName.trim()) {
        const shopRes = await apiRequest('POST', '/api/shops', { name: newCreateShopName.trim(), currency: 'EUR' });
        const shopData = await shopRes.json();
        payload.shopId = shopData.shop?.id ?? shopData.id;
        queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      }
      payload.assignedStores = createAssignedStores;
      if (createBrandMode === 'new' && newCreateBrandName.trim()) {
        const brandRes = await apiRequest('POST', '/api/brands', { name: newCreateBrandName.trim() });
        const brandData = await brandRes.json();
        payload.brandId = brandData.brand?.id ?? brandData.id;
        queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      }
      const response = await apiRequest('POST', '/api/shop/users', payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
      setIsCreateDialogOpen(false);
      createForm.reset();
      setCreateBrandMode('select');
      setNewCreateBrandName('');
      setCreateShopMode('select');
      setNewCreateShopName('');
      setCreateAssignedStores([]);
      toast({
        title: "Utilisateur créé",
        description: "L'utilisateur a été créé avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer l'utilisateur",
        variant: "destructive",
      });
    },
  });

  // Edit user mutation
  const editForm = useForm<UpdateUserInput>({
    resolver: zodResolver(updateUserSchema),
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ userId, data }: { userId: number; data: UpdateUserInput }) => {
      const { posSellerCode, storeCode, rib, orangeMoneyNumber, timezone, workingHoursStart, workingHoursEnd, shopId, brandId, ...rest } = data;
      const payload: any = { ...rest };
      if (timezone) payload.timezone = timezone;
      if (workingHoursStart !== undefined) payload.workingHoursStart = workingHoursStart;
      if (workingHoursEnd !== undefined) payload.workingHoursEnd = workingHoursEnd;
      if (editShopMode === 'new' && newEditShopName.trim()) {
        const shopRes = await apiRequest('POST', '/api/shops', { name: newEditShopName.trim(), currency: 'EUR' });
        const shopData = await shopRes.json();
        payload.shopId = shopData.shop?.id ?? shopData.id;
        queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
      } else if (shopId !== undefined) {
        payload.shopId = shopId;
      }
      payload.assignedStores = editAssignedStores;
      if (editBrandMode === 'new' && newEditBrandName.trim()) {
        const brandRes = await apiRequest('POST', '/api/brands', { name: newEditBrandName.trim() });
        const brandData = await brandRes.json();
        payload.brandId = brandData.brand?.id ?? brandData.id;
        queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      } else if (brandId !== undefined) {
        payload.brandId = brandId;
      }
      payload.posSellerCode = posSellerCode ?? null;
      payload.storeCode = storeCode ?? null;
      payload.rib = rib ?? null;
      payload.orangeMoneyNumber = orangeMoneyNumber ?? null;
      const response = await apiRequest('PATCH', `/api/shop/users/${userId}`, payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
      setIsEditDialogOpen(false);
      setEditingUser(null);
      editForm.reset();
      setEditBrandMode('select');
      setNewEditBrandName('');
      setEditShopMode('select');
      setNewEditShopName('');
      setEditAssignedStores([]);
      toast({
        title: "Utilisateur modifié",
        description: "L'utilisateur a été modifié avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de modifier l'utilisateur",
        variant: "destructive",
      });
    },
  });

  // Toggle user active status
  const toggleUserStatusMutation = useMutation({
    mutationFn: async ({ userId, isActive }: { userId: number; isActive: boolean }) => {
      const response = await apiRequest('PATCH', `/api/shop/users/${userId}`, { isActive });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
      toast({
        title: "Statut modifié",
        description: "Le statut de l'utilisateur a été modifié",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de modifier le statut",
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await apiRequest('DELETE', `/api/shop/users/${userId}`);
      const data = await response.json();
      if (!data.ok) throw new Error(data.error || "Impossible de supprimer l'utilisateur");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/shop/users'] });
      toast({
        title: "Utilisateur supprimé",
        description: "L'utilisateur a été supprimé avec succès",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message || "Impossible de supprimer l'utilisateur",
        variant: "destructive",
      });
    },
  });

  const handleEditClick = (user: User) => {
    setEditingUser(user);
    setEditAssignedStores(user.assignedStores ?? []);
    editForm.reset({
      username: user.username,
      email: user.email,
      role: user.role as "commercial" | "manager" | "store_manager" | "brand_manager" | "admin",
      isActive: user.isActive,
      shopId: user.shopId ?? undefined,
      brandId: user.brandId ?? undefined,
      timezone: user.timezone || 'Africa/Casablanca',
      posSellerCode: (user as any).posSellerCode || '',
      storeCode: (user as any).storeCode || '',
      rib: (user as any).rib || '',
      orangeMoneyNumber: (user as any).orangeMoneyNumber || '',
      workingHoursStart: user.workingHoursStart || '00:00',
      workingHoursEnd: user.workingHoursEnd || '23:59',
    });
    setIsEditDialogOpen(true);
  };

  const handleDeleteClick = (userId: number, username: string) => {
    if (confirm(`Êtes-vous sûr de vouloir supprimer l'utilisateur "${username}" ?`)) {
      deleteUserMutation.mutate(userId);
    }
  };

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Accès refusé</CardTitle>
            <CardDescription>Vous n'avez pas les permissions nécessaires pour accéder à cette page</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      {/* Import Results Dialog */}
      <Dialog open={isImportResultsOpen} onOpenChange={setIsImportResultsOpen}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Résultat de l'import
            </DialogTitle>
            <DialogDescription>
              {importResults && (
                <span>
                  <span className="text-emerald-600 font-medium">{importResults.successCount} créé(s)</span>
                  {importResults.errorCount > 0 && (
                    <span className="text-red-500 font-medium"> · {importResults.errorCount} erreur(s)</span>
                  )}
                  <span className="text-muted-foreground"> sur {importResults.total} ligne(s)</span>
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          {importResults && (
            <div className="space-y-2">
              {importResults.results.map((r) => (
                <div key={r.row} className={`flex items-start gap-2 rounded-md px-3 py-2 text-sm ${r.status === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
                  {r.status === 'ok'
                    ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                    : <XCircle className="h-4 w-4 mt-0.5 shrink-0" />}
                  <div>
                    <span className="font-medium">Ligne {r.row} — {r.username}</span>
                    {r.error && <p className="text-xs opacity-80 mt-0.5">{r.error}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsImportResultsOpen(false)}>Fermer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden file input for import */}
      <input
        ref={importFileRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleImportFile}
      />

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Gestion des utilisateurs</h1>
          <p className="text-muted-foreground">Gérez les commerciaux et managers de votre boutique</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleTemplateDownload}>
            <Download className="mr-2 h-4 w-4" />
            Template Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => importFileRef.current?.click()} disabled={isImporting}>
            {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Import Excel
          </Button>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-user">
              <UserPlus className="mr-2 h-4 w-4" />
              Ajouter un utilisateur
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Créer un utilisateur</DialogTitle>
              <DialogDescription>
                Ajoutez un nouveau commercial ou manager à votre boutique
              </DialogDescription>
            </DialogHeader>
            <Form {...createForm}>
              <form onSubmit={createForm.handleSubmit((data) => createUserMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={createForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom d'utilisateur</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} data-testid="input-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mot de passe</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} data-testid="input-password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rôle</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-role">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="commercial">Commercial</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="store_manager">Responsable de boutique</SelectItem>
                          <SelectItem value="brand_manager">Top Management Team</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="mid_admin">Mid Admin</SelectItem>
                          <SelectItem value="validation_admin">Validation Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {['manager', 'store_manager', 'admin', 'mid_admin', 'validation_admin'].includes(createForm.watch('role') ?? '') && (
                  <FormItem>
                    <div className="flex items-center justify-between mb-1">
                      <FormLabel className="mb-0">Boutiques gérées</FormLabel>
                      <button
                        type="button"
                        className="text-xs text-primary underline"
                        onClick={() => setCreateAssignedStores(
                          createAssignedStores.length === shops.length ? [] : shops.map(s => s.id)
                        )}
                      >
                        {createAssignedStores.length === shops.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                      </button>
                    </div>
                    <div className="border rounded-md p-3 space-y-3 max-h-56 overflow-y-auto bg-muted/20">
                      {shops.length === 0 && <p className="text-xs text-muted-foreground">Aucune boutique disponible</p>}
                      {brands.filter(b => shops.some(s => s.brandId === b.id)).map((brand) => {
                        const brandShops = shops.filter(s => s.brandId === brand.id);
                        const allChecked = brandShops.every(s => createAssignedStores.includes(s.id));
                        return (
                          <div key={brand.id} className="space-y-1">
                            <label className="flex items-center gap-2 cursor-pointer font-semibold text-sm text-primary hover:bg-primary/5 rounded px-1 py-0.5">
                              <input
                                type="checkbox"
                                className="accent-primary w-4 h-4"
                                checked={allChecked}
                                onChange={(e) => {
                                  const ids = brandShops.map(s => s.id);
                                  setCreateAssignedStores(prev =>
                                    e.target.checked
                                      ? [...new Set([...prev, ...ids])]
                                      : prev.filter(id => !ids.includes(id))
                                  );
                                }}
                              />
                              <Building2 className="h-3.5 w-3.5" />
                              {brand.name}
                              <span className="font-normal text-muted-foreground text-xs">({brandShops.length})</span>
                            </label>
                            <div className="pl-6 space-y-1">
                              {brandShops.map(s => (
                                <label key={s.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                                  <input
                                    type="checkbox"
                                    className="accent-primary w-4 h-4"
                                    checked={createAssignedStores.includes(s.id)}
                                    onChange={(e) => setCreateAssignedStores(prev =>
                                      e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                                    )}
                                  />
                                  <Store className="h-3 w-3 text-muted-foreground" />
                                  <span className="text-sm">{s.name}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {shops.filter(s => !s.brandId).length > 0 && (
                        <div className="space-y-1">
                          {brands.some(b => shops.some(s => s.brandId === b.id)) && (
                            <p className="text-xs text-muted-foreground px-1 pt-1">Sans marque</p>
                          )}
                          {shops.filter(s => !s.brandId).map(s => (
                            <label key={s.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                              <input
                                type="checkbox"
                                className="accent-primary w-4 h-4"
                                checked={createAssignedStores.includes(s.id)}
                                onChange={(e) => setCreateAssignedStores(prev =>
                                  e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                                )}
                              />
                              <Store className="h-3 w-3 text-muted-foreground" />
                              <span className="text-sm">{s.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {createAssignedStores.length > 0 ? `${createAssignedStores.length} boutique(s) sélectionnée(s)` : 'Aucune boutique sélectionnée'}
                    </p>
                  </FormItem>
                )}
                <FormItem>
                  <FormLabel>Boutique</FormLabel>
                  <Select
                    value={createShopMode === 'new' ? '__new__' : (createForm.watch('shopId')?.toString() ?? 'none')}
                    onValueChange={(v) => {
                      if (v === '__new__') {
                        setCreateShopMode('new');
                        createForm.setValue('shopId', undefined);
                      } else {
                        setCreateShopMode('select');
                        setNewCreateShopName('');
                        createForm.setValue('shopId', v === 'none' ? undefined : Number(v));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner une boutique" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Boutique par défaut —</SelectItem>
                      {shops.map((s) => (
                        <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                      ))}
                      <SelectItem value="__new__">➕ Créer une nouvelle boutique...</SelectItem>
                    </SelectContent>
                  </Select>
                  {createShopMode === 'new' && (
                    <Input
                      className="mt-2"
                      placeholder="Nom de la nouvelle boutique"
                      value={newCreateShopName}
                      onChange={(e) => setNewCreateShopName(e.target.value)}
                    />
                  )}
                </FormItem>
                <FormItem>
                  <FormLabel>Marque (Top Management Team)</FormLabel>
                  <Select
                    value={createBrandMode === 'new' ? '__new__' : (createForm.watch('brandId')?.toString() ?? 'none')}
                    onValueChange={(v) => {
                      if (v === '__new__') {
                        setCreateBrandMode('new');
                        createForm.setValue('brandId', undefined);
                      } else {
                        setCreateBrandMode('select');
                        setNewCreateBrandName('');
                        createForm.setValue('brandId', v === 'none' ? undefined : Number(v));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner ou créer une marque" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Sans marque —</SelectItem>
                      {brands.map((b) => (
                        <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>
                      ))}
                      <SelectItem value="__new__">➕ Créer une nouvelle marque...</SelectItem>
                    </SelectContent>
                  </Select>
                  {createBrandMode === 'new' && (
                    <Input
                      className="mt-2"
                      placeholder="Nom de la nouvelle marque"
                      value={newCreateBrandName}
                      onChange={(e) => setNewCreateBrandName(e.target.value)}
                    />
                  )}
                </FormItem>
                <FormField
                  control={createForm.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fuseau horaire</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un fuseau horaire" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TIMEZONES.map(tz => (
                            <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={createForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Téléphone (optionnel)</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-phone" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Horaires de travail</p>
                  <p className="text-xs text-muted-foreground mb-2">Les diagnostics seront bloqués en dehors de ces heures. Format 24h (HH:mm). Laisser 00:00–23:59 pour aucune restriction.</p>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={createForm.control}
                      name="workingHoursStart"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Heure de début</FormLabel>
                          <FormControl>
                            <Input type="time" {...field} data-testid="input-working-hours-start" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={createForm.control}
                      name="workingHoursEnd"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Heure de fin</FormLabel>
                          <FormControl>
                            <Input type="time" {...field} data-testid="input-working-hours-end" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Codes POS &amp; Magasin</p>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={createForm.control}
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
                      control={createForm.control}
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
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Paiement</p>
                  <div className="grid grid-cols-1 gap-3">
                    <FormField
                      control={createForm.control}
                      name="rib"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>RIB bancaire (optionnel)</FormLabel>
                          <FormControl>
                            <Input placeholder="MA123456789..." {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={createForm.control}
                      name="orangeMoneyNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Orange Money (optionnel)</FormLabel>
                          <FormControl>
                            <Input placeholder="0612345678" {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsCreateDialogOpen(false)}
                    data-testid="button-cancel"
                  >
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    disabled={createUserMutation.isPending}
                    data-testid="button-submit"
                  >
                    {createUserMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Créer
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Liste des utilisateurs</CardTitle>
              <CardDescription>
                {users.length} utilisateur{users.length > 1 ? 's' : ''} dans votre boutique
              </CardDescription>
            </div>
            {selectedUserIds.length > 0 && (
              <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                <Users className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-medium text-blue-800">
                  {selectedUserIds.length} sélectionné{selectedUserIds.length > 1 ? 's' : ''}
                </span>
                <Button
                  size="sm"
                  variant="default"
                  className="h-7 bg-blue-600 hover:bg-blue-700 text-white ml-1"
                  onClick={() => {
                    bulkEditForm.reset({ timezone: '', workingHoursStart: '', workingHoursEnd: '', role: '', isActive: '' });
                    setIsBulkEditOpen(true);
                  }}
                >
                  <Settings2 className="h-3 w-3 mr-1" />
                  Modifier en masse
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-blue-600 hover:text-blue-800 hover:bg-blue-100"
                  onClick={() => setSelectedUserIds([])}
                >
                  Désélectionner
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Aucun utilisateur trouvé. Créez-en un pour commencer.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={users.length > 0 && selectedUserIds.length === users.length}
                      onCheckedChange={(checked) =>
                        setSelectedUserIds(checked ? users.map(u => u.id) : [])
                      }
                    />
                  </TableHead>
                  <TableHead>Nom d'utilisateur</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Boutique</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Crédits utilisés</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow
                    key={user.id}
                    data-testid={`row-user-${user.id}`}
                    className={selectedUserIds.includes(user.id) ? 'bg-blue-50' : ''}
                  >
                    <TableCell>
                      <Checkbox
                        checked={selectedUserIds.includes(user.id)}
                        onCheckedChange={(checked) =>
                          setSelectedUserIds(prev =>
                            checked ? [...prev, user.id] : prev.filter(id => id !== user.id)
                          )
                        }
                      />
                    </TableCell>
                    <TableCell className="font-medium">{user.username}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Badge variant={user.role === 'brand_manager' ? 'outline' : user.role === 'admin' ? 'outline' : user.role === 'manager' || user.role === 'store_manager' ? 'default' : 'secondary'}
                        className={user.role === 'brand_manager' ? 'border-purple-400 text-purple-700 bg-purple-50' : user.role === 'admin' ? 'border-blue-400 text-blue-700 bg-blue-50' : ''}>
                        {user.role === 'brand_manager' ? 'Top Management Team' : user.role === 'admin' ? 'Admin' : user.role === 'store_manager' ? 'Store Manager' : user.role === 'manager' ? 'Manager' : 'Commercial'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.brandId ? (
                        <span className="flex items-center gap-1 text-sm font-medium text-purple-700">
                          <Building2 className="h-3 w-3" />
                          {brands.find(b => b.id === user.brandId)?.name ?? `Marque #${user.brandId}`}
                        </span>
                      ) : user.shopId ? (
                        <span className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Store className="h-3 w-3" />
                          {shops.find(s => s.id === user.shopId)?.name ?? `#${user.shopId}`}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {user.isActive ? (
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          <CheckCircle className="mr-1 h-3 w-3" />
                          Actif
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                          <Ban className="mr-1 h-3 w-3" />
                          Bloqué
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">{user.creditsUsed}</TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEditClick(user)}
                        data-testid={`button-edit-${user.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleUserStatusMutation.mutate({
                          userId: user.id,
                          isActive: !user.isActive
                        })}
                        data-testid={`button-toggle-${user.id}`}
                      >
                        {user.isActive ? (
                          <Ban className="h-4 w-4 text-red-600" />
                        ) : (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        title="Renvoyer l'email de configuration"
                        onClick={() => resendEmailMutation.mutate(user.id)}
                        disabled={resendEmailMutation.isPending}
                      >
                        {resendEmailMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Mail className="h-4 w-4 text-blue-600" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDeleteClick(user.id, user.username)}
                        disabled={user.id === currentUser.id}
                        data-testid={`button-delete-${user.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier l'utilisateur</DialogTitle>
            <DialogDescription>
              Modifiez les informations de {editingUser?.username}
            </DialogDescription>
          </DialogHeader>
          {editingUser && (
            <Form {...editForm}>
              <form
                onSubmit={editForm.handleSubmit((data) =>
                  updateUserMutation.mutate({ userId: editingUser.id, data })
                )}
                className="space-y-4"
              >
                <FormField
                  control={editForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom d'utilisateur</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-edit-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} data-testid="input-edit-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rôle</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-role">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="commercial">Commercial</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="store_manager">Responsable de boutique</SelectItem>
                          <SelectItem value="brand_manager">Top Management Team</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="mid_admin">Mid Admin</SelectItem>
                          <SelectItem value="validation_admin">Validation Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {['manager', 'store_manager', 'admin', 'mid_admin', 'validation_admin'].includes(editForm.watch('role') ?? '') && (
                  <FormItem>
                    <div className="flex items-center justify-between mb-1">
                      <FormLabel className="mb-0">Boutiques gérées</FormLabel>
                      <button
                        type="button"
                        className="text-xs text-primary underline"
                        onClick={() => setEditAssignedStores(
                          editAssignedStores.length === shops.length ? [] : shops.map(s => s.id)
                        )}
                      >
                        {editAssignedStores.length === shops.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                      </button>
                    </div>
                    <div className="border rounded-md p-3 space-y-3 max-h-56 overflow-y-auto bg-muted/20">
                      {shops.length === 0 && <p className="text-xs text-muted-foreground">Aucune boutique disponible</p>}
                      {brands.filter(b => shops.some(s => s.brandId === b.id)).map((brand) => {
                        const brandShops = shops.filter(s => s.brandId === brand.id);
                        const allChecked = brandShops.every(s => editAssignedStores.includes(s.id));
                        return (
                          <div key={brand.id} className="space-y-1">
                            <label className="flex items-center gap-2 cursor-pointer font-semibold text-sm text-primary hover:bg-primary/5 rounded px-1 py-0.5">
                              <input
                                type="checkbox"
                                className="accent-primary w-4 h-4"
                                checked={allChecked}
                                onChange={(e) => {
                                  const ids = brandShops.map(s => s.id);
                                  setEditAssignedStores(prev =>
                                    e.target.checked
                                      ? [...new Set([...prev, ...ids])]
                                      : prev.filter(id => !ids.includes(id))
                                  );
                                }}
                              />
                              <Building2 className="h-3.5 w-3.5" />
                              {brand.name}
                              <span className="font-normal text-muted-foreground text-xs">({brandShops.length})</span>
                            </label>
                            <div className="pl-6 space-y-1">
                              {brandShops.map(s => (
                                <label key={s.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                                  <input
                                    type="checkbox"
                                    className="accent-primary w-4 h-4"
                                    checked={editAssignedStores.includes(s.id)}
                                    onChange={(e) => setEditAssignedStores(prev =>
                                      e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                                    )}
                                  />
                                  <Store className="h-3 w-3 text-muted-foreground" />
                                  <span className="text-sm">{s.name}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {shops.filter(s => !s.brandId).length > 0 && (
                        <div className="space-y-1">
                          {brands.some(b => shops.some(s => s.brandId === b.id)) && (
                            <p className="text-xs text-muted-foreground px-1 pt-1">Sans marque</p>
                          )}
                          {shops.filter(s => !s.brandId).map(s => (
                            <label key={s.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                              <input
                                type="checkbox"
                                className="accent-primary w-4 h-4"
                                checked={editAssignedStores.includes(s.id)}
                                onChange={(e) => setEditAssignedStores(prev =>
                                  e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                                )}
                              />
                              <Store className="h-3 w-3 text-muted-foreground" />
                              <span className="text-sm">{s.name}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {editAssignedStores.length > 0 ? `${editAssignedStores.length} boutique(s) sélectionnée(s)` : 'Aucune boutique sélectionnée'}
                    </p>
                  </FormItem>
                )}
                <FormItem>
                  <FormLabel>Boutique</FormLabel>
                  <Select
                    value={editShopMode === 'new' ? '__new__' : (editForm.watch('shopId')?.toString() ?? 'none')}
                    onValueChange={(v) => {
                      if (v === '__new__') {
                        setEditShopMode('new');
                        editForm.setValue('shopId', undefined);
                      } else {
                        setEditShopMode('select');
                        setNewEditShopName('');
                        editForm.setValue('shopId', v === 'none' ? undefined : Number(v));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner une boutique" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Boutique par défaut —</SelectItem>
                      {shops.map((s) => (
                        <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                      ))}
                      <SelectItem value="__new__">➕ Créer une nouvelle boutique...</SelectItem>
                    </SelectContent>
                  </Select>
                  {editShopMode === 'new' && (
                    <Input
                      className="mt-2"
                      placeholder="Nom de la nouvelle boutique"
                      value={newEditShopName}
                      onChange={(e) => setNewEditShopName(e.target.value)}
                    />
                  )}
                </FormItem>
                <FormItem>
                  <FormLabel>Marque (Top Management Team)</FormLabel>
                  <Select
                    value={editBrandMode === 'new' ? '__new__' : (editForm.watch('brandId')?.toString() ?? 'none')}
                    onValueChange={(v) => {
                      if (v === '__new__') {
                        setEditBrandMode('new');
                        editForm.setValue('brandId', undefined);
                      } else {
                        setEditBrandMode('select');
                        setNewEditBrandName('');
                        editForm.setValue('brandId', v === 'none' ? undefined : Number(v));
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner ou créer une marque" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Sans marque —</SelectItem>
                      {brands.map((b) => (
                        <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>
                      ))}
                      <SelectItem value="__new__">➕ Créer une nouvelle marque...</SelectItem>
                    </SelectContent>
                  </Select>
                  {editBrandMode === 'new' && (
                    <Input
                      className="mt-2"
                      placeholder="Nom de la nouvelle marque"
                      value={newEditBrandName}
                      onChange={(e) => setNewEditBrandName(e.target.value)}
                    />
                  )}
                </FormItem>
                <FormField
                  control={editForm.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fuseau horaire</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || "Africa/Casablanca"}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un fuseau horaire" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TIMEZONES.map(tz => (
                            <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Horaires de travail</p>
                  <p className="text-xs text-muted-foreground mb-2">Les diagnostics seront bloqués en dehors de ces heures. Format 24h (HH:mm). Laisser 00:00–23:59 pour aucune restriction.</p>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={editForm.control}
                      name="workingHoursStart"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Heure de début</FormLabel>
                          <FormControl>
                            <Input type="time" {...field} value={field.value ?? '00:00'} data-testid="input-edit-working-hours-start" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="workingHoursEnd"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Heure de fin</FormLabel>
                          <FormControl>
                            <Input type="time" {...field} value={field.value ?? '23:59'} data-testid="input-edit-working-hours-end" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Codes POS &amp; Magasin</p>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={editForm.control}
                      name="posSellerCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Code vendeur POS</FormLabel>
                          <FormControl>
                            <Input placeholder="POS-XXXX" {...field} value={field.value ?? ''} data-testid="input-edit-pos-seller-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="storeCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Code magasin</FormLabel>
                          <FormControl>
                            <Input placeholder="MAG-XXXX" {...field} value={field.value ?? ''} data-testid="input-edit-store-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Paiement</p>
                  <div className="grid grid-cols-1 gap-3">
                    <FormField
                      control={editForm.control}
                      name="rib"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>RIB bancaire (optionnel)</FormLabel>
                          <FormControl>
                            <Input placeholder="MA123456789..." {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="orangeMoneyNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Orange Money (optionnel)</FormLabel>
                          <FormControl>
                            <Input placeholder="0612345678" {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsEditDialogOpen(false);
                      setEditingUser(null);
                    }}
                    data-testid="button-edit-cancel"
                  >
                    Annuler
                  </Button>
                  <Button
                    type="submit"
                    disabled={updateUserMutation.isPending}
                    data-testid="button-edit-submit"
                  >
                    {updateUserMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Modifier
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Edit Dialog */}
      <Dialog open={isBulkEditOpen} onOpenChange={setIsBulkEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-blue-600" />
              Modification en masse
            </DialogTitle>
            <DialogDescription>
              Appliquer des changements aux <strong>{selectedUserIds.length}</strong> utilisateur(s) sélectionné(s).
              Seuls les champs remplis seront modifiés.
            </DialogDescription>
          </DialogHeader>
          <Form {...bulkEditForm}>
            <form
              onSubmit={bulkEditForm.handleSubmit((data) => bulkUpdateMutation.mutate(data))}
              className="space-y-4"
            >
              <div className="border rounded-lg p-3 space-y-3 bg-gray-50">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Rôle et boutique</p>
                <FormField
                  control={bulkEditForm.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rôle</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Ne pas modifier" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">Ne pas modifier</SelectItem>
                          <SelectItem value="commercial">Commercial</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="store_manager">Store Manager</SelectItem>
                          <SelectItem value="brand_manager">Top Management Team</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={bulkEditForm.control}
                  name="shopId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Boutique</FormLabel>
                      <Select
                        onValueChange={(v) => field.onChange(v ? parseInt(v) : undefined)}
                        value={field.value?.toString() || ''}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Ne pas modifier" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">Ne pas modifier</SelectItem>
                          {shops.map((shop) => (
                            <SelectItem key={shop.id} value={shop.id.toString()}>
                              {shop.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="border rounded-lg p-3 space-y-3 bg-gray-50">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Horaires et fuseau</p>
                <FormField
                  control={bulkEditForm.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fuseau horaire</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Ne pas modifier" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">Ne pas modifier</SelectItem>
                          {TIMEZONES.map((tz) => (
                            <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={bulkEditForm.control}
                    name="workingHoursStart"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Heure début</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={bulkEditForm.control}
                    name="workingHoursEnd"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Heure fin</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="border rounded-lg p-3 bg-gray-50">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Statut du compte</p>
                <FormField
                  control={bulkEditForm.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Statut</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Ne pas modifier" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">Ne pas modifier</SelectItem>
                          <SelectItem value="true">Activer</SelectItem>
                          <SelectItem value="false">Bloquer</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsBulkEditOpen(false)}>
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={bulkUpdateMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {bulkUpdateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Appliquer aux {selectedUserIds.length} utilisateur(s)
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
