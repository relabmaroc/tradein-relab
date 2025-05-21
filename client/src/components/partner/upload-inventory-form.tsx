import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { UploadCloud, AlertCircle, CheckCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface UploadInventoryFormProps {
  onSuccess: () => void;
}

export function UploadInventoryForm({ onSuccess }: UploadInventoryFormProps) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [isJsonValid, setIsJsonValid] = useState<boolean | null>(null);
  const [validationMessage, setValidationMessage] = useState<string>('');

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await apiRequest('POST', '/api/partner/upload_inventory_json', formData);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Une erreur est survenue lors de l\'upload');
      }
      
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/partner/inventory'] });
      toast({
        title: "Upload réussi",
        description: "Votre inventaire a été mis à jour avec succès.",
        variant: "default",
      });
      setFile(null);
      setIsJsonValid(null);
      setValidationMessage('');
      onSuccess();
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur d'upload",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    
    if (!selectedFile) {
      setFile(null);
      setIsJsonValid(null);
      setValidationMessage('');
      return;
    }
    
    // Vérifier si le fichier est au format JSON
    if (selectedFile.type !== 'application/json' && !selectedFile.name.endsWith('.json')) {
      setIsJsonValid(false);
      setValidationMessage('Le fichier doit être au format JSON');
      setFile(null);
      return;
    }
    
    // Lire et valider le contenu JSON
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = JSON.parse(event.target?.result as string);
        
        // Vérifier si le JSON a la structure attendue (un tableau d'items)
        if (!content.items || !Array.isArray(content.items)) {
          setIsJsonValid(false);
          setValidationMessage('Format JSON invalide: le fichier doit contenir un tableau "items"');
          return;
        }
        
        // Vérifier que chaque item a les propriétés requises
        const requiredProps = ['deviceModel', 'storage', 'condition', 'quantityInStock', 'resalePrice'];
        const missingProps = content.items.some((item: any) => 
          requiredProps.some(prop => typeof item[prop] === 'undefined')
        );
        
        if (missingProps) {
          setIsJsonValid(false);
          setValidationMessage('Certains items ne contiennent pas toutes les propriétés requises');
          return;
        }
        
        setIsJsonValid(true);
        setValidationMessage('Fichier JSON valide');
        setFile(selectedFile);
      } catch (error) {
        setIsJsonValid(false);
        setValidationMessage('Le fichier n\'est pas un JSON valide');
        setFile(null);
      }
    };
    reader.readAsText(selectedFile);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (file && isJsonValid) {
      uploadMutation.mutate(file);
    }
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Input
                type="file"
                id="inventory-file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="cursor-pointer"
              />
            </div>
            <Button 
              type="submit" 
              disabled={!file || !isJsonValid || uploadMutation.isPending}
              className="whitespace-nowrap"
            >
              {uploadMutation.isPending ? (
                <>Téléchargement...</>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4 mr-2" />
                  Télécharger
                </>
              )}
            </Button>
          </div>
          
          {isJsonValid !== null && (
            <Alert variant={isJsonValid ? "default" : "destructive"}>
              {isJsonValid ? (
                <CheckCircle className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <AlertTitle>
                {isJsonValid ? "Fichier valide" : "Fichier invalide"}
              </AlertTitle>
              <AlertDescription>
                {validationMessage}
              </AlertDescription>
            </Alert>
          )}
          
          <div className="text-sm text-muted-foreground mt-2">
            <p>Le fichier JSON doit contenir un objet avec un tableau "items". Chaque item doit avoir:</p>
            <ul className="list-disc pl-5 mt-1">
              <li>deviceModel: Modèle de l'appareil</li>
              <li>storage: Capacité de stockage</li>
              <li>condition: État (A+, A, B, C, D)</li>
              <li>quantityInStock: Quantité en stock</li>
              <li>resalePrice: Prix de revente actuel</li>
              <li>sellThroughRate: Taux d'écoulement</li>
              <li>daysInStock: Jours en stock</li>
              <li>batteryHealth: Santé de la batterie</li>
            </ul>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}