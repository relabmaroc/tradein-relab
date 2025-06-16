import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { RefreshCw, Upload, Download, ArrowLeft } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

// Types de réparation standards - 15 colonnes françaises
const STANDARD_REPAIR_TYPES = {
  "Écran": "Écran",
  "Batterie": "Batterie", 
  "Connecteur de charge": "Connecteur de charge",
  "Caméra arrière": "Caméra arrière",
  "Caméra avant": "Caméra avant",
  "Haut-parleur": "Haut-parleur",
  "Micro": "Micro",
  "Bouton home": "Bouton home",
  "Châssis": "Châssis",
  "Vitre arrière": "Vitre arrière",
  "Antenne": "Antenne",
  "Capteur de proximité": "Capteur de proximité",
  "Flash": "Flash",
  "Carte mère": "Carte mère",
  "Autres composants": "Autres composants"
};

export default function RepairCostsManagement() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Récupérer les coûts de réparation actuels
  const { data: repairCosts, isLoading, error } = useQuery({
    queryKey: ["/api/admin/pricing/repairs"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/pricing/repairs");
      return response.json();
    }
  });

  // Mutation pour l'upload
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/admin/pricing/repairs/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Upload réussi",
        description: "Les coûts de réparation ont été importés avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pricing/repairs"] });
      setFile(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur d'upload",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleUpload = () => {
    if (!file) return;
    uploadMutation.mutate(file);
  };

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch('/api/admin/pricing/template/repairs', {
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Erreur lors du téléchargement du template');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = 'template_repair_costs.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Template téléchargé",
        description: "Le fichier template a été téléchargé avec succès.",
      });
    } catch (error) {
      toast({
        title: "Erreur de téléchargement",
        description: "Impossible de télécharger le template.",
        variant: "destructive",
      });
    }
  };

  // Préparer les données pour l'affichage
  const repairCostsArray = Array.isArray(repairCosts) ? repairCosts : [];
  
  // Grouper par appareil
  const groupedRepairs: Record<string, any> = {};
  repairCostsArray.forEach((repair: any) => {
    const key = `${repair.deviceType}-${repair.brand}-${repair.model}`;
    groupedRepairs[key] = {
      ...repair,
      repairs: repair.repairs || {}
    };
  });

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header avec navigation */}
      <div className="flex items-center gap-4">
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => window.history.back()}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Retour
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Gestion des Coûts de Réparation</h1>
          <p className="text-muted-foreground">
            Importez et gérez les coûts de réparation pour tous les types d'appareils.
          </p>
        </div>
      </div>

      {/* Section d'upload */}
      <Card>
        <CardHeader>
          <CardTitle>Importer les coûts de réparation</CardTitle>
          <CardDescription>
            Uploadez un fichier Excel contenant les coûts de réparation par appareil et type de défaut.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="repair-file">Fichier Excel (.xlsx)</Label>
              <Input 
                id="repair-file" 
                type="file" 
                accept=".xlsx,.xls"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Format: deviceType, brand, model + 15 colonnes de réparation françaises
              </p>
            </div>
            <div className="flex items-end gap-2">
              <Button
                variant="outline"
                onClick={handleDownloadTemplate}
                className="flex items-center"
              >
                <Download className="mr-2 h-4 w-4" />
                Template
              </Button>
              <Button
                onClick={handleUpload}
                disabled={!file || uploadMutation.isPending}
                className="flex items-center"
              >
                {uploadMutation.isPending ? (
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                {uploadMutation.isPending ? "Upload..." : "Importer"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Affichage des coûts actuels */}
      <Card>
        <CardHeader>
          <CardTitle>Coûts de réparation actuels</CardTitle>
          <CardDescription>
            Vue d'ensemble des coûts de réparation par appareil et type de défaut.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center p-8">
              <RefreshCw className="h-6 w-6 animate-spin" />
              <span className="ml-2">Chargement des données...</span>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-destructive">Erreur lors du chargement des données</p>
            </div>
          ) : repairCostsArray.length > 0 ? (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-sm text-muted-foreground">
                  {Object.keys(groupedRepairs).length} modèles d'appareils configurés
                </p>
              </div>
              
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[120px]">Appareil</TableHead>
                      <TableHead className="min-w-[140px]">Modèle</TableHead>
                      {Object.entries(STANDARD_REPAIR_TYPES).map(([key, label]) => (
                        <TableHead key={key} className="text-xs min-w-[80px]">
                          {label}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(groupedRepairs).map(([key, repairGroup]) => (
                      <TableRow key={key}>
                        <TableCell className="font-medium">
                          {repairGroup.deviceType}
                        </TableCell>
                        <TableCell>
                          {repairGroup.brand} {repairGroup.model}
                        </TableCell>
                        {Object.keys(STANDARD_REPAIR_TYPES).map((repairType) => (
                          <TableCell key={repairType} className="text-center">
                            {repairGroup.repairs[repairType] ? 
                              `${repairGroup.repairs[repairType]}€` : 
                              '-'
                            }
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">Aucun coût de réparation configuré</p>
              <p className="text-sm text-muted-foreground mt-2">
                Utilisez l'upload ci-dessus pour importer vos données
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}