import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Loader2, Upload } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface UploadInventoryFormProps {
  onSuccess: () => void;
}

export function UploadInventoryForm({ onSuccess }: UploadInventoryFormProps) {
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const { toast } = useToast();

  const uploadInventoryMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiRequest("POST", "/api/partner/upload_inventory_json", formData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/partner/inventory"] });
      toast({
        title: "Inventaire uploadé",
        description: "Les données d'inventaire ont été importées avec succès.",
      });
      setJsonFile(null);
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur d'upload",
        description: error.message || "Une erreur est survenue lors de l'importation des données.",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setJsonFile(e.target.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (jsonFile) {
      uploadInventoryMutation.mutate(jsonFile);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Importer l'inventaire</CardTitle>
        <CardDescription>
          Téléchargez un fichier JSON contenant les données d'inventaire de vos appareils.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid w-full max-w-sm items-center gap-1.5">
            <Label htmlFor="inventory-file">Fichier JSON d'inventaire</Label>
            <Input
              id="inventory-file"
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="cursor-pointer"
            />
            <p className="text-sm text-muted-foreground">
              Le fichier doit contenir un tableau d'objets avec les propriétés: deviceModel, storage, condition, etc.
            </p>
          </div>
          <Button 
            type="submit" 
            className="w-full sm:w-auto flex items-center gap-2"
            disabled={!jsonFile || uploadInventoryMutation.isPending}
          >
            {uploadInventoryMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Importation...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Importer l'inventaire
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}