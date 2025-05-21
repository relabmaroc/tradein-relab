import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, Upload, FileCheck } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface UploadInventoryFormProps {
  onSuccess: () => void;
}

export function UploadInventoryForm({ onSuccess }: UploadInventoryFormProps) {
  const { toast } = useToast();
  const [jsonData, setJsonData] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);

  // Mutation pour uploader les données d'inventaire
  const uploadMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/partner/upload-inventory", data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload réussi",
        description: `${data.count} élément(s) d'inventaire ont été uploadés avec succès.`,
      });
      setJsonData("");
      setFile(null);
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur lors de l'upload",
        description: error.message || "Une erreur est survenue lors de l'upload des données d'inventaire.",
        variant: "destructive",
      });
    }
  });

  // Gérer le changement de texte JSON
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setJsonData(e.target.value);
  };

  // Gérer le changement de fichier
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  // Gérer l'upload du JSON
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      let data;
      
      if (file) {
        // Lire le fichier JSON
        const reader = new FileReader();
        const fileContent = await new Promise<string>((resolve, reject) => {
          reader.onload = (e) => resolve(e.target?.result as string);
          reader.onerror = reject;
          reader.readAsText(file);
        });
        
        data = JSON.parse(fileContent);
      } else if (jsonData.trim()) {
        // Analyser le JSON depuis le textarea
        data = JSON.parse(jsonData);
      } else {
        toast({
          title: "Erreur",
          description: "Veuillez entrer des données JSON ou sélectionner un fichier.",
          variant: "destructive",
        });
        return;
      }
      
      // Valider que le JSON contient un tableau 'items'
      if (!data.items || !Array.isArray(data.items)) {
        data = { items: data }; // Convertir en format attendu si c'est un tableau simple
      }
      
      // Uploader les données
      uploadMutation.mutate(data);
      
    } catch (error) {
      toast({
        title: "Erreur JSON",
        description: "Le JSON fourni est mal formaté ou incomplet.",
        variant: "destructive",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4">
        <div>
          <Label htmlFor="inventory-json">Données d'inventaire (JSON)</Label>
          <Textarea
            id="inventory-json"
            placeholder='{"items": [{"deviceModel": "iPhone 13", "storage": "128GB", "condition": "Good", ...}]}'
            rows={8}
            value={jsonData}
            onChange={handleTextChange}
            disabled={uploadMutation.isPending}
            className="font-mono text-xs"
          />
        </div>
        
        <div className="space-y-2">
          <Label>Ou chargez un fichier JSON</Label>
          <div className="flex items-center gap-2">
            <input
              type="file"
              accept=".json"
              onChange={handleFileChange}
              disabled={uploadMutation.isPending}
              className="hidden"
              id="json-file-upload"
            />
            <Label htmlFor="json-file-upload" className="cursor-pointer">
              <div className="bg-muted/50 border-2 border-dashed border-muted-foreground/25 hover:border-muted-foreground/50 rounded-md px-4 py-6 flex flex-col items-center justify-center gap-1 transition-colors">
                {file ? (
                  <>
                    <FileCheck className="h-6 w-6 text-primary" />
                    <span className="text-sm font-medium">{file.name}</span>
                    <span className="text-xs text-muted-foreground">{Math.round(file.size / 1024)} KB</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Choisir un fichier</span>
                  </>
                )}
              </div>
            </Label>
          </div>
        </div>
        
        {file && (
          <div className="flex justify-between items-center text-sm">
            <span>{file.name}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setFile(null)}
              disabled={uploadMutation.isPending}
            >
              Supprimer
            </Button>
          </div>
        )}
        
        <div className="pt-2">
          <Button
            type="submit"
            className="w-full"
            disabled={uploadMutation.isPending || (!jsonData.trim() && !file)}
          >
            {uploadMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Upload en cours...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Uploader l'inventaire
              </>
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}