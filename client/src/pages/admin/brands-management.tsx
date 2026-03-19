import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Plus, Edit, Trash2, Loader2, Building2, Store, CheckSquare } from 'lucide-react';

const brandSchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
});
type BrandInput = z.infer<typeof brandSchema>;

interface Brand { id: number; name: string; createdAt: string; }
interface Shop { id: number; name: string; brandId: number | null; }

export default function BrandsManagement() {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);
  const [expandedBrandId, setExpandedBrandId] = useState<number | null>(null);

  const [createSelectedShops, setCreateSelectedShops] = useState<number[]>([]);
  const [editSelectedShops, setEditSelectedShops] = useState<number[]>([]);

  const { data: brandsData, isLoading } = useQuery<{ ok: boolean; brands: Brand[] }>({
    queryKey: ['/api/brands'],
  });
  const brands = brandsData?.brands || [];

  const { data: shopsData } = useQuery<{ ok: boolean; shops: Shop[] }>({
    queryKey: ['/api/shops'],
  });
  const allShops = shopsData?.shops || [];

  const createForm = useForm<BrandInput>({ resolver: zodResolver(brandSchema), defaultValues: { name: '' } });
  const editForm = useForm<BrandInput>({ resolver: zodResolver(brandSchema) });

  const assignShopsToBrand = async (brandId: number, shopIds: number[]) => {
    await Promise.all(
      shopIds.map(shopId =>
        apiRequest('PATCH', `/api/shops/${shopId}`, { brandId })
      )
    );
    queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
  };

  const unassignShopsFromBrand = async (shopIds: number[]) => {
    await Promise.all(
      shopIds.map(shopId =>
        apiRequest('PATCH', `/api/shops/${shopId}`, { brandId: null })
      )
    );
    queryClient.invalidateQueries({ queryKey: ['/api/shops'] });
  };

  const createMutation = useMutation({
    mutationFn: async (data: BrandInput) => {
      const res = await apiRequest('POST', '/api/brands', data);
      const result = await res.json();
      if (createSelectedShops.length > 0 && result.brand?.id) {
        await assignShopsToBrand(result.brand.id, createSelectedShops);
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      setIsCreateOpen(false);
      createForm.reset();
      setCreateSelectedShops([]);
      toast({ title: 'Marque créée', description: 'La marque a été créée avec succès' });
    },
    onError: (e: any) => toast({ title: 'Erreur', description: e.message, variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: BrandInput }) => {
      const res = await apiRequest('PATCH', `/api/brands/${id}`, data);
      const result = await res.json();

      const currentShops = allShops.filter(s => s.brandId === id).map(s => s.id);
      const toAdd = editSelectedShops.filter(sid => !currentShops.includes(sid));
      const toRemove = currentShops.filter(sid => !editSelectedShops.includes(sid));

      if (toAdd.length > 0) await assignShopsToBrand(id, toAdd);
      if (toRemove.length > 0) await unassignShopsFromBrand(toRemove);

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      setEditingBrand(null);
      toast({ title: 'Marque mise à jour' });
    },
    onError: (e: any) => toast({ title: 'Erreur', description: e.message, variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/brands/${id}`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      toast({ title: 'Marque supprimée' });
    },
    onError: (e: any) => toast({ title: 'Erreur', description: e.message, variant: 'destructive' }),
  });

  const handleEdit = (brand: Brand) => {
    setEditingBrand(brand);
    editForm.reset({ name: brand.name });
    const currentShopIds = allShops.filter(s => s.brandId === brand.id).map(s => s.id);
    setEditSelectedShops(currentShopIds);
  };

  const handleDelete = (brand: Brand) => {
    if (confirm(`Supprimer la marque "${brand.name}" ?`)) {
      deleteMutation.mutate(brand.id);
    }
  };

  const availableShopsForCreate = allShops.filter(s => s.brandId === null);
  const availableShopsForEdit = editingBrand
    ? allShops.filter(s => s.brandId === null || s.brandId === editingBrand.id)
    : [];

  return (
    <div className="container mx-auto py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Building2 className="h-7 w-7" /> Gestion des marques
          </h1>
          <p className="text-muted-foreground mt-1">
            Groupez vos boutiques sous des marques ou franchises
          </p>
        </div>
        <Button onClick={() => { setCreateSelectedShops([]); setIsCreateOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" /> Nouvelle marque
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : brands.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium">Aucune marque</p>
            <p className="text-sm text-muted-foreground mt-1">Créez votre première marque pour regrouper des boutiques</p>
            <Button className="mt-4" onClick={() => { setCreateSelectedShops([]); setIsCreateOpen(true); }}>
              <Plus className="h-4 w-4 mr-2" /> Créer une marque
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {brands.map((brand) => {
            const brandShops = allShops.filter(s => s.brandId === brand.id);
            const isExpanded = expandedBrandId === brand.id;
            return (
              <Card key={brand.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Building2 className="h-5 w-5 text-primary" />
                      <CardTitle className="text-xl">{brand.name}</CardTitle>
                      <Badge variant="secondary">
                        <Store className="h-3 w-3 mr-1" />
                        {brandShops.length} boutique{brandShops.length !== 1 ? 's' : ''}
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      {brandShops.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedBrandId(isExpanded ? null : brand.id)}
                        >
                          {isExpanded ? 'Masquer' : 'Voir les boutiques'}
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => handleEdit(brand)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => handleDelete(brand)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                {isExpanded && brandShops.length > 0 && (
                  <CardContent className="pt-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Boutique</TableHead>
                          <TableHead>Statut</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {brandShops.map(shop => (
                          <TableRow key={shop.id}>
                            <TableCell className="flex items-center gap-2">
                              <Store className="h-4 w-4 text-muted-foreground" />
                              {shop.name}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-green-50 text-green-700">Active</Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog Créer une marque */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Nouvelle marque</DialogTitle></DialogHeader>
          <Form {...createForm}>
            <form onSubmit={createForm.handleSubmit(d => createMutation.mutate(d))} className="space-y-4">
              <FormField
                control={createForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom de la marque</FormLabel>
                    <FormControl><Input placeholder="ex: MonOpticien Franchise" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Boutiques à rattacher</label>
                  {availableShopsForCreate.length > 0 && (
                    <button
                      type="button"
                      className="text-xs text-primary underline"
                      onClick={() => {
                        if (createSelectedShops.length === availableShopsForCreate.length) {
                          setCreateSelectedShops([]);
                        } else {
                          setCreateSelectedShops(availableShopsForCreate.map(s => s.id));
                        }
                      }}
                    >
                      {createSelectedShops.length === availableShopsForCreate.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                    </button>
                  )}
                </div>
                <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto bg-muted/20">
                  {availableShopsForCreate.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucune boutique disponible (toutes sont déjà rattachées à une marque)</p>
                  ) : (
                    availableShopsForCreate.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                        <input
                          type="checkbox"
                          className="accent-primary w-4 h-4"
                          checked={createSelectedShops.includes(s.id)}
                          onChange={(e) => {
                            setCreateSelectedShops(prev =>
                              e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                            );
                          }}
                        />
                        <Store className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">{s.name}</span>
                      </label>
                    ))
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {createSelectedShops.length > 0
                    ? `${createSelectedShops.length} boutique(s) sélectionnée(s)`
                    : 'Aucune boutique sélectionnée'}
                </p>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Annuler</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Créer
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Dialog Modifier une marque */}
      <Dialog open={!!editingBrand} onOpenChange={(o) => !o && setEditingBrand(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Modifier la marque</DialogTitle></DialogHeader>
          <Form {...editForm}>
            <form onSubmit={editForm.handleSubmit(d => editingBrand && updateMutation.mutate({ id: editingBrand.id, data: d }))} className="space-y-4">
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nom de la marque</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Boutiques rattachées</label>
                  {availableShopsForEdit.length > 0 && (
                    <button
                      type="button"
                      className="text-xs text-primary underline"
                      onClick={() => {
                        if (editSelectedShops.length === availableShopsForEdit.length) {
                          setEditSelectedShops([]);
                        } else {
                          setEditSelectedShops(availableShopsForEdit.map(s => s.id));
                        }
                      }}
                    >
                      {editSelectedShops.length === availableShopsForEdit.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                    </button>
                  )}
                </div>
                <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto bg-muted/20">
                  {availableShopsForEdit.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucune boutique disponible</p>
                  ) : (
                    availableShopsForEdit.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 py-0.5">
                        <input
                          type="checkbox"
                          className="accent-primary w-4 h-4"
                          checked={editSelectedShops.includes(s.id)}
                          onChange={(e) => {
                            setEditSelectedShops(prev =>
                              e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                            );
                          }}
                        />
                        <Store className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">{s.name}</span>
                      </label>
                    ))
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {editSelectedShops.length > 0
                    ? `${editSelectedShops.length} boutique(s) rattachée(s)`
                    : 'Aucune boutique rattachée'}
                </p>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingBrand(null)}>Annuler</Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Enregistrer
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
