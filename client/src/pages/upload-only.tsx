import { useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Upload, ImageIcon } from "lucide-react";

export default function UploadOnly() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedPartType, setSelectedPartType] = useState("screen");
  const [isUploaded, setIsUploaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      setSelectedFile(file);
      
      // Créer une URL pour prévisualiser l'image
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      
      // Réinitialiser le statut d'upload
      setIsUploaded(false);
    }
  };

  const uploadImage = async () => {
    if (!selectedFile) {
      toast({
        title: "Aucune image sélectionnée",
        description: "Veuillez sélectionner une image à télécharger",
        variant: "destructive",
      });
      return;
    }

    // Simuler un upload (nous ne faisons pas réellement d'upload pour l'instant)
    setTimeout(() => {
      setIsUploaded(true);
      toast({
        title: "Image prête",
        description: `L'image ${selectedFile.name} est prête pour l'analyse (type: ${selectedPartType})`,
      });
    }, 1000);
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setIsUploaded(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-8 text-center">Upload d'image simple</h1>
      
      <div className="grid md:grid-cols-2 gap-8">
        {/* Carte de sélection d'image */}
        <Card>
          <CardHeader>
            <CardTitle>Sélection d'image</CardTitle>
            <CardDescription>
              Téléchargez une image de téléphone pour l'analyser ultérieurement
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label htmlFor="partType">Type de partie</Label>
                <Select 
                  value={selectedPartType} 
                  onValueChange={setSelectedPartType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionnez le type de partie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="screen">Écran</SelectItem>
                    <SelectItem value="back">Arrière (coque)</SelectItem>
                    <SelectItem value="sideRight">Côté droit</SelectItem>
                    <SelectItem value="sideLeft">Côté gauche</SelectItem>
                    <SelectItem value="bottom">Bas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid w-full max-w-sm items-center gap-1.5">
                <Label htmlFor="picture">Image</Label>
                <Input 
                  ref={fileInputRef}
                  id="picture" 
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="cursor-pointer"
                />
              </div>
              
              {previewUrl && (
                <div className="mt-4 relative">
                  <div className="overflow-hidden rounded-md border">
                    <img 
                      src={previewUrl} 
                      alt="Prévisualisation" 
                      className="h-60 w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex justify-between">
            <Button variant="outline" onClick={resetForm}>
              Réinitialiser
            </Button>
            <Button 
              onClick={uploadImage} 
              disabled={!selectedFile}
              className={isUploaded ? "bg-green-600 hover:bg-green-700" : ""}
            >
              {isUploaded ? (
                <>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  Image prête
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Télécharger l'image
                </>
              )}
            </Button>
          </CardFooter>
        </Card>
        
        {/* Carte des informations */}
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <CardDescription>
              Détails sur l'image téléchargée
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedFile ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Nom du fichier</h3>
                  <p className="text-sm">{selectedFile.name}</p>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Type de fichier</h3>
                  <p className="text-sm">{selectedFile.type}</p>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Taille</h3>
                  <p className="text-sm">{(selectedFile.size / 1024).toFixed(2)} KB</p>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Dernière modification</h3>
                  <p className="text-sm">{new Date(selectedFile.lastModified).toLocaleString()}</p>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-gray-500 mb-1">Type de partie sélectionné</h3>
                  <p className="text-sm">{selectedPartType}</p>
                </div>
                
                <div className="text-xs text-gray-500">
                  {isUploaded ? (
                    <p className="text-green-600 font-medium">Image prête pour l'analyse future</p>
                  ) : (
                    <p>Cliquez sur "Télécharger l'image" pour préparer l'image</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-8 text-gray-500">
                <ImageIcon className="h-12 w-12 mb-2 opacity-20" />
                <p>Aucune image sélectionnée</p>
                <p className="text-sm mt-2">Veuillez sélectionner une image pour voir les détails</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}