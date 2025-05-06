import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { MessageCircle } from 'lucide-react';
import { Button } from './button';

// Déclaration pour les variables globales Tawk.to
declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: Date;
  }
}

/**
 * Composant TawkButton qui intègre la fonctionnalité Tawk.to dans un bouton
 * Quand on clique sur le bouton, Tawk.to s'ouvre directement sans redirection
 */
export function TawkButton({ 
  variant = 'default', 
  size = 'default',
  showIcon = true,
  text = 'Chat Support',
  className = '',
}: { 
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link',
  size?: 'default' | 'sm' | 'lg' | 'icon',
  showIcon?: boolean,
  text?: string,
  className?: string,
}) {
  const { user } = useAuth();
  const [isTawkAvailable, setIsTawkAvailable] = useState(false);

  useEffect(() => {
    // Vérifie si Tawk.to est déjà chargé toutes les 1s pour 10s maximum
    const checkInterval = setInterval(() => {
      if (window.Tawk_API && typeof window.Tawk_API.toggle === 'function') {
        setIsTawkAvailable(true);
        clearInterval(checkInterval);
      }
    }, 1000);

    // Nettoyage après 10 secondes maximum
    setTimeout(() => clearInterval(checkInterval), 10000);

    return () => {
      clearInterval(checkInterval);
    };
  }, []);

  const handleClick = () => {
    if (window.Tawk_API && typeof window.Tawk_API.toggle === 'function') {
      // Ouvrir la discussion Tawk.to
      window.Tawk_API.showWidget();
      window.Tawk_API.maximize();
      
      // Si l'utilisateur est connecté, définir ses informations
      if (user && typeof window.Tawk_API.setAttributes === 'function') {
        window.Tawk_API.setAttributes({
          name: user.username,
          email: user.email || 'inconnu@tradein.com',
          id: user.id.toString(),
        }, function(error: any) {
          if (error) {
            console.error('Erreur lors de la définition des attributs:', error);
          }
        });
      }
    } else {
      // Si Tawk.to n'est pas disponible, rediriger vers la page de chat Tawk.to
      console.warn('Tawk_API n\'est pas disponible, redirection vers la page de chat');
      window.location.href = '/support/tawk';
    }
  };

  return (
    <Button 
      onClick={handleClick} 
      variant={variant} 
      size={size}
      className={className}
    >
      {showIcon && <MessageCircle className="h-4 w-4 mr-2" />}
      {text}
    </Button>
  );
}