import { useEffect } from 'react';
import { MessageCircle } from 'lucide-react';
import { Button } from './button';
import { useAuth } from '@/components/auth/auth-provider';

// Déclaration pour les variables globales Tawk.to
declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: Date;
  }
}

/**
 * Composant TawkDirectButton qui ouvre directement le chat Tawk.to
 * Ce composant utilise uniquement les fonctions officielles de Tawk.to
 */
export function TawkDirectButton({ 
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

  // Ce useEffect s'assure que le script Tawk.to est chargé une fois au montage
  useEffect(() => {
    if (!document.getElementById('tawkto-widget-script')) {
      // Fonction d'intégration directe copiée depuis le dashboard Tawk.to
      window.Tawk_API = window.Tawk_API || {};
      window.Tawk_LoadStart = new Date();
      
      if (user) {
        window.Tawk_API.visitor = {
          name: user.username,
          email: user.email || 'inconnu@tradein.com',
          id: user.id.toString()
        };
      }
      
      // Création et insertion du script
      const script = document.createElement('script');
      script.id = 'tawkto-widget-script';
      script.async = true;
      script.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1hrkfmlc8';
      script.charset = 'UTF-8';
      script.setAttribute('crossorigin', '*');
      document.head.appendChild(script);
    }
  }, [user]);

  // Fonction pour ouvrir le chat directement dans l'application
  const openTawkChat = () => {
    if (window.Tawk_API) {
      if (typeof window.Tawk_API.showWidget === 'function') {
        // Si le widget est déjà chargé, l'afficher
        window.Tawk_API.showWidget();
        window.Tawk_API.maximize();
      } else {
        // Sinon, naviguer vers la page dédiée du chat
        window.location.href = '/support/tawk';
      }
    } else {
      // Si Tawk_API n'est pas disponible, recharger la page courante
      // ce qui devrait déclencher le chargement du widget
      window.location.reload();
    }
  };

  return (
    <Button 
      onClick={openTawkChat} 
      variant={variant} 
      size={size}
      className={className}
    >
      {showIcon && <MessageCircle className="h-4 w-4 mr-2" />}
      {text}
    </Button>
  );
}