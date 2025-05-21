import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Info } from "lucide-react";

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
  if (error) {
    return (
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="flex items-center text-destructive">
            <Info className="mr-2 h-5 w-5" />
            Erreur de chargement
          </CardTitle>
          <CardDescription>
            Une erreur est survenue lors du chargement des données d'inventaire.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{error.message || "Détails non disponibles"}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Inventaire actuel</CardTitle>
        <CardDescription>
          Liste de tous les appareils en stock avec leurs caractéristiques et données de vente.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableCaption>Inventaire des appareils en date du {new Date().toLocaleDateString()}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Modèle</TableHead>
              <TableHead>Stockage</TableHead>
              <TableHead>État</TableHead>
              <TableHead className="text-right">Quantité</TableHead>
              <TableHead className="text-right">Prix de revente (€)</TableHead>
              <TableHead>Taux de vente</TableHead>
              <TableHead className="text-right">Jours en stock</TableHead>
              <TableHead>Canal de revente</TableHead>
              <TableHead>Batterie</TableHead>
              <TableHead>Défauts</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(5).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                </TableRow>
              ))
            ) : data && data.items && data.items.length > 0 ? (
              data.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.deviceModel}</TableCell>
                  <TableCell>{item.storage}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        item.condition === "A+" || item.condition === "A" 
                          ? "default" 
                          : item.condition === "B" 
                            ? "secondary" 
                            : "outline"
                      }
                    >
                      {item.condition}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{item.quantityInStock}</TableCell>
                  <TableCell className="text-right">{item.resalePrice} €</TableCell>
                  <TableCell>
                    <Badge 
                      variant={
                        parseFloat(item.sellThroughRate) > 70 
                          ? "default" 
                          : parseFloat(item.sellThroughRate) > 40 
                            ? "secondary" 
                            : "outline"
                      }
                      className={parseFloat(item.sellThroughRate) > 70 ? "bg-green-500 hover:bg-green-600" : ""}
                    >
                      {item.sellThroughRate}%
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{item.daysInStock}</TableCell>
                  <TableCell>{item.resaleChannel}</TableCell>
                  <TableCell>
                    <Badge 
                      variant={
                        parseInt(item.batteryHealth) > 90 
                          ? "default" 
                          : parseInt(item.batteryHealth) > 80 
                            ? "secondary" 
                            : "outline"
                      }
                      className={parseInt(item.batteryHealth) > 90 ? "bg-green-500 hover:bg-green-600" : ""}
                    >
                      {item.batteryHealth}%
                    </Badge>
                  </TableCell>
                  <TableCell>{item.defects || "Aucun"}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-4">
                  Aucune donnée d'inventaire disponible. Veuillez importer votre inventaire.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}