import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { UploadCloud, AlertCircle, CheckCircle, FileSpreadsheet, FileJson } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import * as XLSX from 'xlsx';

interface UploadInventoryFormProps {
  onSuccess: () => void;
}

export function UploadInventoryForm({ onSuccess }: UploadInventoryFormProps) {
  const { toast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [isFileValid, setIsFileValid] = useState<boolean | null>(null);
  const [validationMessage, setValidationMessage] = useState<string>('');
  const [fileType, setFileType] = useState<'json' | 'excel'>('json');
  const [uploadData, setUploadData] = useState<any>(null);

  const uploadMutation = useMutation({
    mutationFn: async (data: any) => {
      try {
        // Si nous avons des données transformées d'Excel, les envoyer directement comme JSON
        if (uploadData && !file) {
          // Dans un mode authentifié, le partnerId serait extrait de l'utilisateur connecté
          // Pour la route de test, nous utilisons un ID par défaut
          const jsonData = { partnerId: 1, items: uploadData };
          console.log("Données Excel à envoyer:", JSON.stringify(jsonData, null, 2));
          
          // Appeler directement fetch avec l'URL complète et les bons en-têtes pour s'assurer d'avoir du JSON
          const baseUrl = window.location.origin;
          const response = await fetch(`${baseUrl}/api/partner/test-upload-inventory`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify(jsonData)
          });
          
          if (!response.ok) {
            throw new Error(`Erreur HTTP: ${response.status} ${response.statusText}`);
          }
          
          const contentType = response.headers.get('content-type');
          if (!contentType || !contentType.includes('application/json')) {
            const text = await response.text();
            throw new Error(`Réponse non-JSON reçue: ${text.substring(0, 100)}...`);
          }
          
          return await response.json();
        } else if (file) {
          // Pour les fichiers JSON, on lit d'abord le contenu
          const text = await file.text();
          const parsedJson = JSON.parse(text);
          
          // S'assurer que le format est correct avec partnerId
          // Dans un mode authentifié, le partnerId serait extrait de l'utilisateur connecté
          // Pour la route de test, nous utilisons un ID par défaut si non fourni
          let jsonData;
          
          // Si le JSON est directement un tableau, on le restructure correctement
          if (Array.isArray(parsedJson)) {
            jsonData = { 
              partnerId: 1, 
              items: parsedJson.map(item => {
                let newItem = { ...item };
                
                // Convertir les pourcentages en nombres décimaux
                if (typeof newItem.sellThroughRate === 'string' && newItem.sellThroughRate.endsWith('%')) {
                  newItem.sellThroughRate = parseFloat(newItem.sellThroughRate) / 100;
                }
                
                if (typeof newItem.batteryHealth === 'string' && newItem.batteryHealth.endsWith('%')) {
                  newItem.batteryHealth = parseFloat(newItem.batteryHealth) / 100;
                }
                
                return newItem;
              })
            };
          } else {
            // C'est un objet, on le copie
            jsonData = { ...parsedJson };
            
            // Ajouter partnerId si manquant
            if (!jsonData.partnerId) {
              jsonData.partnerId = 1;
            }
            
            // Vérifier et structurer le tableau items
            if (!jsonData.items || !Array.isArray(jsonData.items)) {
              throw new Error("Format de données invalide: le JSON doit contenir un tableau 'items'");
            }
            
            // Normaliser les données d'items (convertir % en nombres)
            jsonData.items = jsonData.items.map((item: any) => {
              let newItem = { ...item };
              
              // Convertir les pourcentages en nombres décimaux
              if (typeof newItem.sellThroughRate === 'string' && newItem.sellThroughRate.endsWith('%')) {
                newItem.sellThroughRate = parseFloat(newItem.sellThroughRate) / 100;
              }
              
              if (typeof newItem.batteryHealth === 'string' && newItem.batteryHealth.endsWith('%')) {
                newItem.batteryHealth = parseFloat(newItem.batteryHealth) / 100;
              }
              
              return newItem;
            });
          }
          
          console.log("Données JSON à envoyer:", JSON.stringify(jsonData, null, 2));
          // Utiliser la route de test sans authentification avec option skipAuth
          const response = await apiRequest('POST', '/api/partner/test-upload-inventory', jsonData, true);
          return await response.json();
        } else {
          throw new Error('Aucune donnée à importer');
        }
      } catch (error: any) {
        console.error("Erreur lors de l'upload:", error);
        // Afficher plus de détails sur l'erreur pour le débogage
        if (error.response) {
          console.error("Détails de l'erreur:", await error.response.text());
        }
        throw new Error(error.message || "Une erreur s'est produite lors de l'importation");
      }
    },
    onSuccess: async (data) => {
      // Utiliser la route publique qui fonctionne
      queryClient.invalidateQueries({ queryKey: ['/api/partner/public-inventory'] });
      
      // Générer automatiquement des recommandations de prix après un upload réussi
      try {
        // Appeler l'API pour générer des recommandations (version sans authentification)
        await apiRequest("POST", "/api/partner/generate-recommendations", { partnerId: 1 }, true);
        
        // Invalider le cache des recommandations pour forcer un rafraîchissement
        queryClient.invalidateQueries({ queryKey: ['/api/partner/price-recommendations'] });
        
        toast({
          title: "Upload et recommandations générées",
          description: "Votre inventaire a été mis à jour et de nouvelles recommandations de prix ont été générées.",
          variant: "default",
        });
      } catch (error) {
        console.error("Erreur lors de la génération automatique des recommandations:", error);
        toast({
          title: "Upload réussi, mais erreur pour les recommandations",
          description: "Votre inventaire a été mis à jour, mais nous n'avons pas pu générer automatiquement les recommandations de prix.",
          variant: "default",
        });
      }
      
      setFile(null);
      setIsFileValid(null);
      setValidationMessage('');
      setUploadData(null);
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

  // Télécharger un fichier template Excel
  const downloadExcelTemplate = () => {
    // Créer un workbook
    const workbook = XLSX.utils.book_new();
    
    // Exemple de données pour le template
    const templateData = [
      {
        deviceModel: 'iPhone 13',
        storage: '128GB',
        condition: 'A',
        quantityInStock: 10,
        resalePrice: 599,
        sellThroughRate: '75%',
        daysInStock: 30,
        resaleChannel: 'Online',
        batteryHealth: '90%',
        defects: ''
      },
      {
        deviceModel: 'Samsung Galaxy S21',
        storage: '256GB',
        condition: 'B',
        quantityInStock: 5,
        resalePrice: 450,
        sellThroughRate: '60%',
        daysInStock: 45,
        resaleChannel: 'Store',
        batteryHealth: '85%',
        defects: 'Minor scratches on back'
      }
    ];
    
    // Créer une feuille de calcul avec les données
    const worksheet = XLSX.utils.json_to_sheet(templateData);
    
    // Ajouter la feuille au workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventory');
    
    // Écrire le workbook et télécharger
    XLSX.writeFile(workbook, 'inventory_template.xlsx');
  };

  const handleJsonFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    
    if (!selectedFile) {
      setFile(null);
      setIsFileValid(null);
      setValidationMessage('');
      return;
    }
    
    // Vérifier si le fichier est au format JSON
    if (selectedFile.type !== 'application/json' && !selectedFile.name.endsWith('.json')) {
      setIsFileValid(false);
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
          setIsFileValid(false);
          setValidationMessage('Format JSON invalide: le fichier doit contenir un tableau "items"');
          return;
        }
        
        // Vérifier que chaque item a les propriétés requises
        const requiredProps = ['deviceModel', 'storage', 'condition', 'quantityInStock', 'resalePrice'];
        const missingProps = content.items.some((item: any) => 
          requiredProps.some(prop => typeof item[prop] === 'undefined')
        );
        
        if (missingProps) {
          setIsFileValid(false);
          setValidationMessage('Certains items ne contiennent pas toutes les propriétés requises');
          return;
        }
        
        setIsFileValid(true);
        setValidationMessage('Fichier JSON valide');
        setFile(selectedFile);
        setUploadData(null);
      } catch (error) {
        setIsFileValid(false);
        setValidationMessage('Le fichier n\'est pas un JSON valide');
        setFile(null);
      }
    };
    reader.readAsText(selectedFile);
  };

  const handleExcelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    
    if (!selectedFile) {
      setFile(null);
      setIsFileValid(null);
      setValidationMessage('');
      setUploadData(null);
      return;
    }
    
    // Vérifier si le fichier est au format Excel
    if (!selectedFile.name.endsWith('.xlsx') && !selectedFile.name.endsWith('.xls')) {
      setIsFileValid(false);
      setValidationMessage('Le fichier doit être au format Excel (.xlsx ou .xls)');
      setFile(null);
      setUploadData(null);
      return;
    }
    
    // Lire et convertir le fichier Excel
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        
        // Récupérer la première feuille
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        
        // Convertir en JSON
        const items = XLSX.utils.sheet_to_json(worksheet);
        
        if (!items || items.length === 0) {
          setIsFileValid(false);
          setValidationMessage('Le fichier Excel ne contient pas de données valides');
          setFile(null);
          setUploadData(null);
          return;
        }
        
        // Vérifier que chaque item a les propriétés requises
        const requiredProps = ['deviceModel', 'storage', 'condition', 'quantityInStock', 'resalePrice'];
        const missingProps = items.some((item: any) => 
          requiredProps.some(prop => {
            // Excel peut avoir transformé les noms de colonnes, essayer les variantes
            const variants = [
              prop, 
              prop.toLowerCase(), 
              prop.toUpperCase(), 
              prop.charAt(0).toUpperCase() + prop.slice(1)
            ];
            
            return !variants.some(v => typeof item[v] !== 'undefined');
          })
        );
        
        if (missingProps) {
          setIsFileValid(false);
          setValidationMessage('Certaines lignes du fichier Excel ne contiennent pas toutes les propriétés requises');
          setFile(null);
          setUploadData(null);
          return;
        }
        
        // Transformer les données pour correspondre à notre format attendu
        const transformedItems = items.map((item: any) => {
          // Fonction helper pour trouver la propriété quelle que soit sa casse
          const getPropertyValue = (obj: any, propName: string) => {
            const variants = [
              propName, 
              propName.toLowerCase(), 
              propName.toUpperCase(), 
              propName.charAt(0).toUpperCase() + propName.slice(1)
            ];
            
            for (const variant of variants) {
              if (typeof obj[variant] !== 'undefined') {
                return obj[variant];
              }
            }
            
            return undefined;
          };
          
          // Récupérer les valeurs brutes
          let sellThroughRateRaw = getPropertyValue(item, 'sellThroughRate') || '0%';
          let batteryHealthRaw = getPropertyValue(item, 'batteryHealth') || '100%';
          
          // Convertir les pourcentages string en nombres décimaux
          let sellThroughRate = sellThroughRateRaw;
          if (typeof sellThroughRateRaw === 'string' && sellThroughRateRaw.endsWith('%')) {
            sellThroughRate = parseFloat(sellThroughRateRaw) / 100;
          } else if (typeof sellThroughRateRaw === 'number') {
            // Si c'est déjà un nombre, s'assurer qu'il est au format décimal si > 1
            sellThroughRate = sellThroughRateRaw > 1 ? sellThroughRateRaw / 100 : sellThroughRateRaw;
          }
          
          let batteryHealth = batteryHealthRaw;
          if (typeof batteryHealthRaw === 'string' && batteryHealthRaw.endsWith('%')) {
            batteryHealth = parseFloat(batteryHealthRaw) / 100;
          } else if (typeof batteryHealthRaw === 'number') {
            // Si c'est déjà un nombre, s'assurer qu'il est au format décimal si > 1
            batteryHealth = batteryHealthRaw > 1 ? batteryHealthRaw / 100 : batteryHealthRaw;
          }
          
          return {
            deviceModel: getPropertyValue(item, 'deviceModel'),
            storage: getPropertyValue(item, 'storage'),
            condition: getPropertyValue(item, 'condition'),
            quantityInStock: Number(getPropertyValue(item, 'quantityInStock')),
            resalePrice: Number(getPropertyValue(item, 'resalePrice')),
            sellThroughRate: sellThroughRate,
            daysInStock: Number(getPropertyValue(item, 'daysInStock')) || 0,
            resaleChannel: getPropertyValue(item, 'resaleChannel') || 'Unknown',
            batteryHealth: batteryHealth,
            defects: getPropertyValue(item, 'defects') || ''
          };
        });
        
        setIsFileValid(true);
        setValidationMessage(`Fichier Excel valide, ${transformedItems.length} éléments détectés`);
        setFile(null); // On n'envoie pas le fichier Excel directement
        setUploadData(transformedItems); // À la place, on stocke les données transformées
      } catch (error) {
        setIsFileValid(false);
        setValidationMessage('Erreur lors de la lecture du fichier Excel');
        setFile(null);
        setUploadData(null);
      }
    };
    reader.readAsArrayBuffer(selectedFile);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (fileType === 'json') {
      handleJsonFileChange(e);
    } else {
      handleExcelFileChange(e);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((file && isFileValid) || (uploadData && isFileValid)) {
      uploadMutation.mutate(uploadData || file);
    }
  };

  // Document explicatif sans utiliser CardHeader/CardTitle qui peuvent causer des problèmes DOM
  const DataFormatGuide = () => (
    <div className="mt-6 mb-4 p-4 rounded-lg border border-blue-200 bg-blue-50">
      <div className="pb-2 border-b border-blue-200 mb-4">
        <div className="text-lg font-medium flex items-center text-blue-800">
          <AlertCircle className="w-5 h-5 mr-2 text-blue-600" />
          Guide des données et calcul des recommandations
        </div>
      </div>
      <div className="space-y-4">
        <div>
          <h3 className="text-md font-semibold mb-2 text-blue-700">📥 Données à soumettre (format requis)</h3>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            <li><span className="font-semibold">device_model</span>: modèle de l'appareil (str)</li>
            <li><span className="font-semibold">storage</span>: capacité de stockage (str, ex: "128GB")</li>
            <li><span className="font-semibold">condition</span>: état général (str, ex: "B")</li>
            <li><span className="font-semibold">quantity_in_stock</span>: stock actuel (int)</li>
            <li><span className="font-semibold">resale_price</span>: prix moyen de revente constaté (float)</li>
            <li><span className="font-semibold">sell_through_rate</span>: taux d'écoulement (decimal: 0.7 ou str: "70%")</li>
            <li><span className="font-semibold">days_in_stock</span>: nombre de jours en stock (int)</li>
            <li><span className="font-semibold">resale_channel</span>: canal de revente principal (str)</li>
            <li><span className="font-semibold">battery_health</span>: état batterie (decimal: 0.85 ou str: "85%")</li>
            <li><span className="font-semibold">defects</span>: description des défauts (str)</li>
          </ul>
        </div>
        <div>
          <h3 className="text-md font-semibold mb-2 text-blue-700">📊 KPI calculés automatiquement</h3>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            <li><span className="font-semibold">Stock Pressure Ratio</span>: quantity_in_stock / sell_through_rate
              <ul className="list-disc pl-5 text-xs mt-1">
                <li>Si &gt; 4 → surstock → application d'une décote</li>
              </ul>
            </li>
            <li><span className="font-semibold">Aging Penalty</span>: pénalité si days_in_stock &gt; 30</li>
            <li><span className="font-semibold">Battery Coefficient</span>: malus si battery_health &lt; 85%</li>
            <li><span className="font-semibold">Defect Penalty</span>: pénalité selon nature du défaut</li>
            <li><span className="font-semibold">Resale Channel Coefficient</span>: multiplicateur selon canal (ex: Back Market = 1.05)</li>
            <li><span className="font-semibold">Margin Ratio</span>: vérifie que resale_price / tradein_offer reste entre 1.3 et 1.6</li>
          </ul>
        </div>
      </div>
    </div>
  );

  return (
    <Card>
      <CardContent className="pt-6">
        <Tabs value={fileType} onValueChange={(value) => setFileType(value as 'json' | 'excel')} className="mb-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="json">
              <FileJson className="w-4 h-4 mr-2" />
              JSON
            </TabsTrigger>
            <TabsTrigger value="excel">
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Excel
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="json" className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Input
                    type="file"
                    id="json-file"
                    accept=".json,application/json"
                    onChange={handleFileChange}
                    className="cursor-pointer"
                  />
                </div>
                <Button 
                  type="submit" 
                  disabled={!((file && isFileValid) || (uploadData && isFileValid)) || uploadMutation.isPending}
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
              
              {isFileValid !== null && fileType === 'json' && (
                <Alert variant={isFileValid ? "default" : "destructive"}>
                  {isFileValid ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <AlertCircle className="h-4 w-4" />
                  )}
                  <AlertTitle>
                    {isFileValid ? "Fichier valide" : "Fichier invalide"}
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
          </TabsContent>
          
          <TabsContent value="excel" className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Input
                    type="file"
                    id="excel-file"
                    accept=".xlsx,.xls"
                    onChange={handleFileChange}
                    className="cursor-pointer"
                  />
                </div>
                <Button 
                  type="submit" 
                  disabled={!((file && isFileValid) || (uploadData && isFileValid)) || uploadMutation.isPending}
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
              
              {isFileValid !== null && fileType === 'excel' && (
                <Alert variant={isFileValid ? "default" : "destructive"}>
                  {isFileValid ? (
                    <CheckCircle className="h-4 w-4" />
                  ) : (
                    <AlertCircle className="h-4 w-4" />
                  )}
                  <AlertTitle>
                    {isFileValid ? "Fichier valide" : "Fichier invalide"}
                  </AlertTitle>
                  <AlertDescription>
                    {validationMessage}
                  </AlertDescription>
                </Alert>
              )}
              
              <div className="flex justify-between items-center">
                <div className="text-sm text-muted-foreground">
                  <p>Utilisez notre template Excel pour un format correct</p>
                </div>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={downloadExcelTemplate}
                >
                  <FileSpreadsheet className="w-4 h-4 mr-2" />
                  Télécharger le template
                </Button>
              </div>
              
              <div className="text-sm text-muted-foreground mt-2">
                <p>Votre fichier Excel doit contenir les colonnes suivantes:</p>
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
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}