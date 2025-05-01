import { useState } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, EyeIcon } from "lucide-react";

export default function DemoImages() {
  // Pour la modal d'affichage d'image
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [imageTitle, setImageTitle] = useState<string>("");
  
  // Open image modal
  const openImageModal = (imageUrl: string, title: string) => {
    setFullImageUrl(imageUrl);
    setImageTitle(title);
  };
  
  // Close image modal
  const closeImageModal = () => {
    setFullImageUrl(null);
    setImageTitle("");
  };

  // Images de démonstration
  const images = [
    {
      title: "Écran du dispositif",
      url: "https://images.unsplash.com/photo-1601784551169-ac25c3369a3d?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80",
      description: "État de l'écran: Bon - Pas de fissures visibles, légères rayures dans le coin supérieur droit"
    },
    {
      title: "Dos du dispositif",
      url: "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=600&q=80",
      description: "État du panneau arrière: Excellent - Aucun dommage visible, légère usure autour du module caméra"
    },
    {
      title: "Côté gauche",
      url: "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
      description: "État: Bon - Quelques micro-rayures d'usage"
    },
    {
      title: "Côté droit",
      url: "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
      description: "État: Moyen - Petites bosses sur le côté droit, tous les boutons fonctionnels"
    },
    {
      title: "Haut du dispositif",
      url: "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
      description: "État: Bon - Aucun dommage visible"
    },
    {
      title: "Bas du dispositif",
      url: "https://images.unsplash.com/photo-1605236453806-6ff36851218e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
      description: "État: Bon - Port de charge en bon état"
    },
    {
      title: "Port de charge",
      url: "https://images.unsplash.com/photo-1612096536103-c8f175e42ac5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
      description: "État: Bon - Pas de poussière, connexion stable"
    },
    {
      title: "Module caméra",
      url: "https://images.unsplash.com/photo-1586953208448-b95a79798f07?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=400&q=80",
      description: "État: Excellent - Lentille intacte, aucune rayure"
    },
  ];

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Démonstration - Photos pour évaluation</h1>
      <p className="text-gray-500 mb-8">
        Cette page montre les 8 catégories de photos nécessaires pour l'évaluation complète d'un appareil.
        Cliquez sur le bouton "Voir" pour afficher chaque image en taille réelle.
      </p>
      
      {/* Image modal */}
      <Dialog open={!!fullImageUrl} onOpenChange={() => fullImageUrl && closeImageModal()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto" aria-describedby="image-view-description">
          <DialogHeader>
            <DialogTitle>{imageTitle}</DialogTitle>
            <DialogDescription id="image-view-description">
              Photo en taille réelle pour une meilleure inspection
            </DialogDescription>
          </DialogHeader>
          {fullImageUrl && (
            <div className="relative">
              <img src={fullImageUrl} alt={imageTitle} className="w-full h-auto" />
            </div>
          )}
          <DialogFooter>
            <Button onClick={closeImageModal} variant="secondary">
              <X className="h-4 w-4 mr-2" /> Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Grid of images */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {images.map((image, index) => (
          <div key={index} className="border rounded-lg overflow-hidden shadow-sm">
            <div className="relative">
              <img 
                src={image.url} 
                alt={image.title} 
                className="w-full h-48 object-cover"
              />
              <div className="absolute top-2 right-2">
                <Button 
                  size="sm" 
                  variant="secondary"
                  onClick={() => openImageModal(image.url, image.title)}
                >
                  <EyeIcon className="h-4 w-4 mr-1" /> Voir
                </Button>
              </div>
            </div>
            <div className="p-4">
              <h3 className="font-medium text-lg mb-1">{image.title}</h3>
              <p className="text-sm text-gray-600">{image.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}