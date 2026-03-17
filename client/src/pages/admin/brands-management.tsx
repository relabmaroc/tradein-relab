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
import { Plus, Edit, Trash2, Loader2, Building2, Store } from 'lucide-react';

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

  const createMutation = useMutation({
    mutationFn: async (data: BrandInput) => {
      const res = await apiRequest('POST', '/api/brands', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      setIsCreateOpen(false);
      createForm.reset();
      toast({ title: 'Marque créée', description: 'La marque a été créée avec succès' });
    },
    onError: (e: any) => toast({ title: 'Erreur', description: e.message, variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: BrandInput }) => {
      const res = await apiRequest('PATCH', `/api/brands/${id}`, data);
      return res.json();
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
  };

  const handleDelete = (brand: Brand) => {
    if (confirm(`Supprimer la marque "${brand.name}" ?`)) {
      deleteMutation.mutate(brand.id);
    }
  };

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
        <Button onClick={() => setIsCreateOpen(true)}>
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
            <Button className="mt-4" onClick={() => setIsCreateOpen(true)}>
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

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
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

      <Dialog open={!!editingBrand} onOpenChange={(o) => !o && setEditingBrand(null)}>
        <DialogContent>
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
