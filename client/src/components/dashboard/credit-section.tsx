import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CreditCard, Coins, PlusCircle, Loader2 } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface CreditPackage {
  id: number;
  name: string;
  amount: number;
  price: number;
  isActive: boolean;
}

interface CreditTransaction {
  id: number;
  amount: number;
  type: string;
  description: string;
  balanceAfter: number;
  createdAt: string;
  tradeInId?: number;
}

export default function CreditSection() {
  const { toast } = useToast();
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<CreditPackage | null>(null);
  
  // Récupérer le solde de crédits
  const { data: creditBalance, isLoading: isLoadingBalance } = useQuery<{ hasCredits: boolean }>({
    queryKey: ["/api/credits/balance"],
  });
  
  // Récupérer les forfaits disponibles
  const { data: creditPackages, isLoading: isLoadingPackages } = useQuery<CreditPackage[]>({
    queryKey: ["/api/credits/packages"],
  });
  
  // Récupérer l'historique des transactions
  const { data: transactions, isLoading: isLoadingTransactions } = useQuery<CreditTransaction[]>({
    queryKey: ["/api/credits/transactions"],
  });
  
  // Mutation pour créer une intention de paiement
  const createPaymentIntent = useMutation({
    mutationFn: async (packageId: number) => {
      const res = await apiRequest("POST", "/api/credits/create-payment-intent", {
        packageId,
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Erreur lors de la création du paiement");
      }
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Paiement initialisé",
        description: "Vous allez être redirigé vers la page de paiement",
      });
      
      // En mode démo, simuler un achat réussi
      toast({
        title: "Démonstration",
        description: "En environnement réel, vous seriez redirigé vers Stripe pour finaliser le paiement",
      });
      
      // Fermer la boîte de dialogue
      setIsPaymentDialogOpen(false);
      
      // Invalider les requêtes pour rafraîchir les données
      queryClient.invalidateQueries({ queryKey: ["/api/credits/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credits/transactions"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const handleBuyCredits = (packageItem: CreditPackage) => {
    setSelectedPackage(packageItem);
    setIsPaymentDialogOpen(true);
  };
  
  const confirmPurchase = () => {
    if (selectedPackage) {
      createPaymentIntent.mutate(selectedPackage.id);
    }
  };
  
  // Obtenir le solde actuel à partir de la dernière transaction
  const getCurrentBalance = () => {
    if (!transactions || transactions.length === 0) return 0;
    return transactions[0].balanceAfter;
  };
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center">
              <Coins className="h-5 w-5 mr-2 text-blue-500" />
              Mes Crédits
            </CardTitle>
            <CardDescription>
              Gérez vos crédits pour les évaluations
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingBalance ? (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-4">
                <p className="text-4xl font-bold mb-2">{getCurrentBalance()}</p>
                <p className="text-sm text-muted-foreground">crédits disponibles</p>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button 
              variant="outline" 
              className="w-full" 
              onClick={() => {
                if (creditPackages && creditPackages.length > 0) {
                  handleBuyCredits(creditPackages[0]);
                } else {
                  toast({
                    title: "Aucun forfait disponible",
                    description: "Veuillez contacter l'administrateur",
                    variant: "destructive",
                  });
                }
              }}
            >
              <PlusCircle className="h-4 w-4 mr-2" />
              Acheter des crédits
            </Button>
          </CardFooter>
        </Card>
        
        <Card className="col-span-1 md:col-span-2">
          <CardHeader>
            <CardTitle>Historique des Transactions</CardTitle>
            <CardDescription>Vos achats et utilisations récents</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingTransactions ? (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : transactions && transactions.length > 0 ? (
              <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                {transactions.slice(0, 5).map((transaction) => (
                  <div key={transaction.id} className="border-b pb-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">{transaction.description || 'Transaction'}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(transaction.createdAt).toLocaleDateString()} - 
                          {transaction.type === 'purchase' ? ' Achat' : 
                           transaction.type === 'usage' ? ' Utilisation' : 
                           transaction.type === 'refund' ? ' Remboursement' : ' Ajustement'}
                        </p>
                      </div>
                      <p className={`font-semibold ${transaction.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {transaction.amount > 0 ? '+' : ''}{transaction.amount}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-muted-foreground">
                Aucune transaction à afficher
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Forfaits Disponibles</CardTitle>
          <CardDescription>Choisissez le forfait qui vous convient</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingPackages ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : creditPackages && creditPackages.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {creditPackages.map((pkg) => (
                <Card key={pkg.id} className={`overflow-hidden ${!pkg.isActive ? 'opacity-50' : ''}`}>
                  <CardHeader className="bg-secondary/50 pb-3">
                    <CardTitle>{pkg.name}</CardTitle>
                    <CardDescription>{pkg.amount} crédits</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <p className="text-3xl font-bold mb-2">{(pkg.price / 100).toFixed(2)} €</p>
                    <p className="text-xs text-muted-foreground mb-4">
                      {((pkg.price / pkg.amount) / 100).toFixed(2)} € par crédit
                    </p>
                  </CardContent>
                  <CardFooter>
                    <Button 
                      className="w-full" 
                      disabled={!pkg.isActive || createPaymentIntent.isPending}
                      onClick={() => handleBuyCredits(pkg)}
                    >
                      {createPaymentIntent.isPending && selectedPackage?.id === pkg.id ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4 mr-2" />
                      )}
                      Acheter
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-4 text-muted-foreground">
              Aucun forfait disponible
            </div>
          )}
        </CardContent>
      </Card>
      
      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer votre achat</DialogTitle>
            <DialogDescription>
              Vous êtes sur le point d'acheter le forfait suivant
            </DialogDescription>
          </DialogHeader>
          
          {selectedPackage && (
            <div className="py-4">
              <div className="flex justify-between mb-2">
                <span className="font-medium">Forfait:</span>
                <span>{selectedPackage.name}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="font-medium">Crédits:</span>
                <span>{selectedPackage.amount}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between text-lg font-bold">
                <span>Prix total:</span>
                <span>{(selectedPackage.price / 100).toFixed(2)} €</span>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>
              Annuler
            </Button>
            <Button 
              onClick={confirmPurchase}
              disabled={createPaymentIntent.isPending}
            >
              {createPaymentIntent.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4 mr-2" />
              )}
              Procéder au paiement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}