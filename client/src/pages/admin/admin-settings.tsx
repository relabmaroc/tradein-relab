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
  const { currency } = useUserCurrency();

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
            Devise de la boutique
          </CardTitle>
          <CardDescription>
            La devise est définie à la création du compte et ne peut pas être modifiée
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Devise actuelle</Label>
            <div className="px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-md border border-gray-300 dark:border-gray-600">
              <p className="font-semibold text-lg">{currency}</p>
            </div>
          </div>
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-4 rounded-lg">
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Cette devise s'applique à l'ensemble de l'application : tableau de bord, pricing, contrats, et rapports. Elle a été définie lors de la création de votre compte et ne peut pas être modifiée.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
