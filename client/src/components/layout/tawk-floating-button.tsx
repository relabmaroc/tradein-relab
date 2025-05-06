import { HeadphonesIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';

/**
 * Composant TawkFloatingButton qui ajoute un bouton flottant pour le chat support
 * Ce composant a été simplifié pour rediriger vers la page Tawk.to dédiée
 */
export function TawkFloatingButton() {
  const [location, setLocation] = useLocation();

  // Ne pas afficher le bouton sur les pages de support pour éviter les doublons
  const shouldHideOnCurrentPage = 
    location.includes('/support/tawk') || 
    location.includes('/support/chat');

  // Fonction pour rediriger vers la page dédiée Tawk.to
  const openTawkPage = () => {
    setLocation('/support/tawk');
  };

  // Ne pas rendre le bouton sur les pages de support
  if (shouldHideOnCurrentPage) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Button
        onClick={openTawkPage}
        size="lg"
        className="shadow-md transition-all duration-300 bg-emerald-500 hover:bg-emerald-600"
      >
        <HeadphonesIcon className="h-5 w-5 mr-2" />
        Chat Support
      </Button>
    </div>
  );
}