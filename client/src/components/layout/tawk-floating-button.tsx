import { HeadphonesIcon } from 'lucide-react';
import { useLocation } from 'wouter';
import { TawkDirectButton } from '@/components/ui/tawk-direct-button';

/**
 * Composant TawkFloatingButton qui ajoute un bouton flottant pour le chat support
 * Ce composant utilise directement le TawkDirectButton pour ouvrir le chat flottant
 */
export function TawkFloatingButton() {
  const [location] = useLocation();

  // Ne pas afficher le bouton sur les pages de support pour éviter les doublons
  const shouldHideOnCurrentPage = 
    location.includes('/support/tawk') || 
    location.includes('/support/chat');

  // Ne pas rendre le bouton sur les pages de support
  if (shouldHideOnCurrentPage) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <TawkDirectButton
        size="lg"
        text="Chat Support"
        showIcon={true}
        className="shadow-md transition-all duration-300 bg-emerald-500 hover:bg-emerald-600"
      />
    </div>
  );
}