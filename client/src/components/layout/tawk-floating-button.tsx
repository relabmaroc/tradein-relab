import { useEffect, useState } from 'react';
import { HeadphonesIcon, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Déclaration pour les variables globales Tawk.to
declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: Date;
  }
}

/**
 * Composant TawkFloatingButton qui ajoute un bouton flottant pour le chat support
 * Ce composant doit être ajouté au layout principal de l'application
 */
export function TawkFloatingButton() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Vérifie si le widget Tawk.to est chargé
    const checkTawkToLoaded = () => {
      if (window.Tawk_API) {
        setIsInitialized(true);
        return true;
      }
      return false;
    };

    // Si le widget n'est pas encore chargé, on attend
    if (!checkTawkToLoaded()) {
      const interval = setInterval(() => {
        if (checkTawkToLoaded()) {
          clearInterval(interval);
        }
      }, 500);

      return () => clearInterval(interval);
    }
  }, []);

  // Fonction pour ouvrir ou fermer le chat
  const toggleChat = () => {
    if (!window.Tawk_API) return;

    if (isOpen) {
      window.Tawk_API.hideWidget();
      setIsOpen(false);
    } else {
      window.Tawk_API.showWidget();
      window.Tawk_API.maximize();
      setIsOpen(true);
    }
  };

  // Si Tawk.to n'est pas initialisé, on ne rend rien
  if (!isInitialized) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Button
        onClick={toggleChat}
        size="lg"
        className={`shadow-md transition-all duration-300 ${isOpen ? 'bg-red-500 hover:bg-red-600' : 'bg-emerald-500 hover:bg-emerald-600'}`}
      >
        {isOpen ? (
          <>
            <X className="h-5 w-5 mr-2" />
            Fermer
          </>
        ) : (
          <>
            <HeadphonesIcon className="h-5 w-5 mr-2" />
            Chat Support
          </>
        )}
      </Button>
    </div>
  );
}