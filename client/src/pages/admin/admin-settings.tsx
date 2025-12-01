import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUserCurrency } from "@/hooks/use-user-currency";
import { Settings, Globe } from "lucide-react";

export default function AdminSettings() {
  const { toast } = useToast();
  const { currency, refetch } = useUserCurrency();
  const [selectedCurrency, setSelectedCurrency] = useState(currency);
  
  useEffect(() => {
    setSelectedCurrency(currency);
  }, [currency]);

  const updateCurrencyMutation = useMutation({
    mutationFn: async (newCurrency: string) => {
      const response = await apiRequest("PATCH", "/api/user/currency", { currency: newCurrency });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/currency"] });
      refetch();
      toast({
        title: "Devise mise à jour",
        description: `La devise est maintenant ${data.currency}`,
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour la devise.",
        variant: "destructive",
      });
    },
  });

  const handleCurrencyChange = (newCurrency: string) => {
    setSelectedCurrency(newCurrency);
    updateCurrencyMutation.mutate(newCurrency);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Settings className="h-8 w-8" />
          Paramètres Admin
        </h1>
        <p className="text-gray-600 mt-2">Configurez les paramètres globaux de votre boutique</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Devise
          </CardTitle>
          <CardDescription>
            Sélectionnez la devise utilisée pour tous les prix et affichages
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currency-select">Devise de la boutique</Label>
            <Select value={selectedCurrency} onValueChange={handleCurrencyChange}>
              <SelectTrigger id="currency-select" className="w-[200px]" data-testid="select-currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EUR" data-testid="option-eur">€ EUR (Euro)</SelectItem>
                <SelectItem value="DHS" data-testid="option-dhs">د.م. DHS (Dirham marocain)</SelectItem>
                <SelectItem value="USD" data-testid="option-usd">$ USD (Dollar américain)</SelectItem>
                <SelectItem value="GBP" data-testid="option-gbp">£ GBP (Livre sterling)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Cette devise s'appliquera à l'ensemble de l'application : tableau de bord, pricing, contrats, et rapports.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
