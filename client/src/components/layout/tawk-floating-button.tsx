import { useEffect, useState } from 'react';
import { HeadphonesIcon, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';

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
  const [location] = useLocation();

  // Ne pas afficher le bouton sur les pages de support pour éviter les doublons
  const shouldHideOnCurrentPage = 
    location.includes('/support/tawk') || 
    location.includes('/support/chat');

  useEffect(() => {
    // Vérifie périodiquement si Tawk.to est chargé
    const intervalId = setInterval(() => {
      // Vérifier que l'API est disponible et que les méthodes nécessaires existent
      const isAvailable = window.Tawk_API && 
        typeof window.Tawk_API.showWidget === 'function' && 
        typeof window.Tawk_API.hideWidget === 'function';
      
      if (isAvailable) {
        setIsInitialized(true);
        clearInterval(intervalId);
        
        // Mettre à jour l'état en fonction de l'état actuel du widget
        if (typeof window.Tawk_API.isChatHidden === 'function') {
          setIsOpen(!window.Tawk_API.isChatHidden());
        }
      }
    }, 1000);
    
    // Limiter la vérification à 15 secondes
    const timeoutId = setTimeout(() => {
      clearInterval(intervalId);
    }, 15000);
    
    return () => {
      clearInterval(intervalId);
      clearTimeout(timeoutId);
    };
  }, []);
  
  // Si on change de page, mettre à jour l'état du widget
  useEffect(() => {
    if (isInitialized && window.Tawk_API) {
      if (shouldHideOnCurrentPage) {
        // On est sur une page de support, on garde le widget ouvert
        window.Tawk_API.showWidget();
      } else {
        // Sur les autres pages, on le cache par défaut
        window.Tawk_API.hideWidget();
        setIsOpen(false);
      }
    }
  }, [location, isInitialized, shouldHideOnCurrentPage]);

  // Fonction pour ouvrir ou fermer le chat
  const toggleChat = () => {
    if (!window.Tawk_API) {
      // Si Tawk n'est pas disponible, rediriger vers la page dédiée
      window.location.href = '/support/tawk';
      return;
    }

    try {
      if (isOpen) {
        window.Tawk_API.hideWidget();
        setIsOpen(false);
      } else {
        window.Tawk_API.showWidget();
        window.Tawk_API.maximize();
        setIsOpen(true);
      }
    } catch (error) {
      console.error('Erreur lors de l\'interaction avec Tawk.to:', error);
      window.location.href = '/support/tawk';
    }
  };

  // Ne pas rendre le bouton sur les pages de support ou si Tawk n'est pas initialisé
  if (shouldHideOnCurrentPage || !isInitialized) return null;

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