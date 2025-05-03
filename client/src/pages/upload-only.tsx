import { useState, useRef, useEffect, ChangeEvent, FormEvent } from 'react';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, CheckCircle, AlertCircle, Image as ImageIcon } from 'lucide-react';

interface UploadResponse {
  success: boolean;
  partType: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
  originalName?: string;
  uploadTime?: string;
  message?: string;
  error?: string;
}

interface UploadedFile {
  fileName: string;
  filePath: string;
  partType: string;
  fileSize: number;
  uploadTime: string;
}

export default function UploadOnly() {
  const [selectedPartType, setSelectedPartType] = useState<string>('screen');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Liste des types de parties du téléphone
  const partTypes = [
    { id: 'screen', label: 'Écran' },
    { id: 'back', label: 'Coque arrière' },
    { id: 'sideLeft', label: 'Côté gauche' },
    { id: 'sideRight', label: 'Côté droit' },
    { id: 'bottom', label: 'Bas' }
  ];

  // Charger la liste des fichiers uploadés
  const loadUploadedFiles = async (partType: string = '') => {
    try {
      setIsLoading(true);
      const response = await apiRequest('GET', `/api/upload-only/list/${partType}`);
      const data = await response.json();
      
      if (data.success) {
        // Pour la réponse de l'API: si le fichier contient déjà le type, l'extraire
        setUploadedFiles(data.files.map((fileName: string) => {
          // Vérifier si le nom du fichier contient déjà le type (format: "type/nom")
          const hasTypeInName = fileName.includes('/');
          
          let extractedFileName = fileName;
          let extractedType = data.partType;
          
          // Si le nom contient le type, les extraire
          if (hasTypeInName) {
            const parts = fileName.split('/');
            extractedType = parts[0];
            extractedFileName = parts[1];
          }
          
          return {
            fileName: extractedFileName,
            filePath: hasTypeInName ? `uploads/${fileName}` : `uploads/${data.partType}/${fileName}`,
            partType: extractedType,
            fileSize: 0, // Taille non connue depuis l'API
            uploadTime: new Date().toISOString() // Date non connue depuis l'API
          };
        }));
      } else {
        toast({
          title: 'Erreur',
          description: data.message || 'Impossible de charger la liste des fichiers',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors du chargement des fichiers:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de charger la liste des fichiers',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Gestion du changement de fichier
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    
    if (file) {
      setSelectedFile(file);
      // Créer une URL pour la prévisualisation
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setSelectedFile(null);
      setPreviewUrl(null);
    }
  };

  // Gestion du changement de type de partie
  const handlePartTypeChange = (value: string) => {
    setSelectedPartType(value);
  };

  // Gestion de l'upload
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!selectedFile) {
      toast({
        title: 'Erreur',
        description: 'Veuillez sélectionner une image',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      setIsUploading(true);
      
      // Créer un FormData pour l'upload
      const formData = new FormData();
      formData.append('image', selectedFile);
      formData.append('partType', selectedPartType);
      
      // Envoyer la requête
      const response = await fetch('/api/upload-only', {
        method: 'POST',
        body: formData
      });
      
      const data: UploadResponse = await response.json();
      
      if (data.success) {
        toast({
          title: 'Succès',
          description: data.message || 'Image téléchargée avec succès',
        });
        
        // Ajouter le fichier à la liste des fichiers uploadés
        if (data.fileName && data.filePath) {
          setUploadedFiles(prev => [{
            fileName: data.fileName!,
            filePath: data.filePath!,
            partType: data.partType,
            fileSize: data.fileSize || 0,
            uploadTime: data.uploadTime || new Date().toISOString()
          }, ...prev]);
        }
        
        // Réinitialiser le formulaire
        setSelectedFile(null);
        setPreviewUrl(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } else {
        toast({
          title: 'Erreur',
          description: data.error || 'Impossible de télécharger l\'image',
          variant: 'destructive'
        });
      }
    } catch (error) {
      console.error('Erreur lors de l\'upload:', error);
      toast({
        title: 'Erreur',
        description: 'Impossible de télécharger l\'image',
        variant: 'destructive'
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Charger la liste des fichiers au premier rendu
  useEffect(() => {
    loadUploadedFiles();
  }, []);

  return (
    <div className="container max-w-4xl mx-auto py-10">
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-1">Upload d'images</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            Téléchargez des images pour différentes parties du téléphone.
          </p>
        </div>
        
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Télécharger une nouvelle image</CardTitle>
            <CardDescription>Sélectionnez une image pour une partie spécifique du téléphone</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="partType">Type de partie</Label>
                <Select value={selectedPartType} onValueChange={handlePartTypeChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez un type..." />
                  </SelectTrigger>
                  <SelectContent>
                    {partTypes.map(type => (
                      <SelectItem key={type.id} value={type.id}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="image">Image</Label>
                <Input
                  id="image"
                  type="file"
                  ref={fileInputRef}
                  accept="image/jpeg, image/png, image/gif, image/webp"
                  onChange={handleFileChange}
                  className="cursor-pointer"
                />
              </div>
              
              {previewUrl && (
                <div className="my-4 border rounded-md overflow-hidden">
                  <img 
                    src={previewUrl} 
                    alt="Prévisualisation" 
                    className="w-full h-auto max-h-96 object-contain"
                  />
                </div>
              )}
              
              <Button type="submit" disabled={isUploading || !selectedFile} className="w-full">
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    <span>Téléchargement...</span>
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    <span>Télécharger</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Images téléchargées</CardTitle>
            <CardDescription>Liste des images téléchargées récemment</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : uploadedFiles.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {uploadedFiles.map((file, index) => (
                  <Card key={index} className="overflow-hidden">
                    <div className="relative aspect-video bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                      {/* Essayer d'afficher l'image si le chemin est disponible */}
                      <img 
                        src={`/${file.filePath}`} 
                        alt={file.fileName}
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          // Si l'image ne charge pas, afficher l'icône par défaut
                          const imgElement = e.currentTarget as HTMLImageElement;
                          imgElement.style.display = 'none';
                          const nextElement = imgElement.nextElementSibling as HTMLElement;
                          if (nextElement) nextElement.style.display = 'block';
                        }}
                      />
                      <ImageIcon className="h-12 w-12 text-gray-400" style={{display: 'none'}} />
                    </div>
                    <CardContent className="p-3">
                      <p className="font-medium text-sm truncate">{file.fileName}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Type: {file.partType}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-gray-500 dark:text-gray-400">
                <ImageIcon className="h-10 w-10 mx-auto mb-2 text-gray-400" />
                <p>Aucune image téléchargée</p>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button 
              variant="outline" 
              onClick={() => loadUploadedFiles(selectedPartType)}
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <></>
              )}
              Rafraîchir la liste
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}