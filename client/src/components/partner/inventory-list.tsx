import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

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
  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-6 text-center">
        <p className="text-destructive font-medium">Erreur de chargement des données d'inventaire</p>
        <p className="text-sm text-muted-foreground">{error.message}</p>
      </div>
    );
  }

  if (!data || !data.items || data.items.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="text-muted-foreground">Aucun élément d'inventaire trouvé</p>
        <p className="text-sm mt-2">Utilisez le formulaire ci-dessus pour télécharger votre inventaire.</p>
      </div>
    );
  }

  const getConditionBadge = (condition: string) => {
    const variants: Record<string, string> = {
      "A+": "bg-green-100 text-green-800 hover:bg-green-100/80",
      "A": "bg-emerald-100 text-emerald-800 hover:bg-emerald-100/80",
      "B": "bg-blue-100 text-blue-800 hover:bg-blue-100/80",
      "C": "bg-amber-100 text-amber-800 hover:bg-amber-100/80",
      "D": "bg-red-100 text-red-800 hover:bg-red-100/80",
    };

    return (
      <Badge className={cn(variants[condition] || "bg-gray-100 text-gray-800")}>
        {condition}
      </Badge>
    );
  };

  const getBatteryHealthBadge = (health: string) => {
    // Supposons que health est un pourcentage comme "85%"
    const percentage = parseInt(health.replace("%", "").trim(), 10);
    
    let badgeClass = "bg-gray-100 text-gray-800";
    
    if (percentage >= 90) {
      badgeClass = "bg-green-100 text-green-800";
    } else if (percentage >= 80) {
      badgeClass = "bg-emerald-100 text-emerald-800";
    } else if (percentage >= 70) {
      badgeClass = "bg-blue-100 text-blue-800";
    } else if (percentage >= 60) {
      badgeClass = "bg-amber-100 text-amber-800";
    } else {
      badgeClass = "bg-red-100 text-red-800";
    }
    
    return <Badge className={badgeClass}>{health}</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Inventaire actuel</CardTitle>
        <CardDescription>
          {data.items.length} appareils disponibles en stock
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modèle</TableHead>
                <TableHead>Stockage</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Quantité</TableHead>
                <TableHead className="text-right">Prix de revente</TableHead>
                <TableHead>Taux d'écoulement</TableHead>
                <TableHead className="text-right">Jours en stock</TableHead>
                <TableHead>Batterie</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.deviceModel}</TableCell>
                  <TableCell>{item.storage}</TableCell>
                  <TableCell>{getConditionBadge(item.condition)}</TableCell>
                  <TableCell className="text-right">{item.quantityInStock}</TableCell>
                  <TableCell className="text-right">{item.resalePrice.toLocaleString('fr-FR')} €</TableCell>
                  <TableCell>{item.sellThroughRate}</TableCell>
                  <TableCell className="text-right">{item.daysInStock}</TableCell>
                  <TableCell>{getBatteryHealthBadge(item.batteryHealth)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}