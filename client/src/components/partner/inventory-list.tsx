import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";

interface InventoryItem {
  id: number;
  deviceModel: string;
  storage: string;
  condition: string;
  quantityInStock: number;
  resalePrice: number;
  sellThroughRate: string;
  daysInStock: number;
  resaleChannel: string;
  batteryHealth: string;
  defects?: string;
}

interface InventoryListProps {
  data: { items: InventoryItem[] } | undefined;
  isLoading: boolean;
  error: any;
}

export function InventoryList({ data, isLoading, error }: InventoryListProps) {
  const [searchTerm, setSearchTerm] = useState("");

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Erreur</AlertTitle>
        <AlertDescription>
          {error.message || "Une erreur est survenue lors de la récupération des données d'inventaire."}
        </AlertDescription>
      </Alert>
    );
  }

  if (!data || !data.items || data.items.length === 0) {
    return (
      <Alert>
        <AlertTitle>Aucun inventaire</AlertTitle>
        <AlertDescription>
          Aucune donnée d'inventaire n'a été trouvée. Veuillez uploader vos données d'inventaire pour recevoir des recommandations de prix.
        </AlertDescription>
      </Alert>
    );
  }

  // Filtrer les résultats en fonction de la recherche
  const filteredItems = data.items.filter(item => 
    item.deviceModel.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.storage.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.condition.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Obtenir des badges colorés pour les conditions
  const getConditionBadge = (condition: string) => {
    const conditionLower = condition.toLowerCase();
    
    if (conditionLower.includes("neuf") || conditionLower.includes("new") || conditionLower === "a+" || conditionLower === "a") {
      return <Badge className="bg-green-500">Excellent</Badge>;
    } else if (conditionLower.includes("bon") || conditionLower.includes("good") || conditionLower === "b") {
      return <Badge className="bg-blue-500">Bon</Badge>;
    } else if (conditionLower.includes("moyen") || conditionLower.includes("fair") || conditionLower === "c") {
      return <Badge variant="outline">Moyen</Badge>;
    } else if (conditionLower.includes("mauvais") || conditionLower.includes("poor") || conditionLower === "d") {
      return <Badge variant="destructive">Mauvais</Badge>;
    } else {
      return <Badge variant="secondary">{condition}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <Input
          type="search"
          placeholder="Rechercher par modèle, stockage ou condition..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
        />
      </div>
      
      <ScrollArea className="h-[400px] rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Modèle</TableHead>
              <TableHead>Stockage</TableHead>
              <TableHead>Condition</TableHead>
              <TableHead className="text-right">Qté</TableHead>
              <TableHead className="text-right">Prix Revente</TableHead>
              <TableHead>Rotation</TableHead>
              <TableHead className="text-right">Jours</TableHead>
              <TableHead>Batterie</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.deviceModel}</TableCell>
                <TableCell>{item.storage}</TableCell>
                <TableCell>{getConditionBadge(item.condition)}</TableCell>
                <TableCell className="text-right">{item.quantityInStock}</TableCell>
                <TableCell className="text-right">{item.resalePrice}€</TableCell>
                <TableCell>
                  {item.sellThroughRate.toLowerCase().includes("high") ? (
                    <Badge className="bg-green-500">Élevé</Badge>
                  ) : item.sellThroughRate.toLowerCase().includes("medium") ? (
                    <Badge className="bg-blue-500">Moyen</Badge>
                  ) : (
                    <Badge variant="destructive">Faible</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">{item.daysInStock}</TableCell>
                <TableCell>
                  {typeof item.batteryHealth === 'string' && 
                  (item.batteryHealth.includes('%') || !isNaN(Number(item.batteryHealth))) ? (
                    <span>
                      {item.batteryHealth.includes('%') ? 
                        item.batteryHealth : 
                        `${item.batteryHealth}%`}
                    </span>
                  ) : (
                    <span>{item.batteryHealth}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
      <div className="text-sm text-muted-foreground">
        {filteredItems.length} éléments sur {data.items.length} affichés
      </div>
    </div>
  );
}