import { useEffect } from 'react';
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

  useEffect(() => {
    // Fonction pour charger le script Tawk.to
    const loadTawkTo = () => {
      // Supprimer tout widget existant
      const existingScript = document.getElementById('tawkto-widget');
      if (existingScript) {
        existingScript.remove();
      }

      // Réinitialiser les variables globales de Tawk.to
      window.Tawk_API = undefined;
      window.Tawk_LoadStart = undefined;

      // Créer et ajouter le script Tawk.to
      const script = document.createElement('script');
      script.id = 'tawkto-widget';
      script.async = true;
      script.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/default'; // ID Tawk.to configuré
      script.charset = 'UTF-8';
      script.setAttribute('crossorigin', '*');
      document.head.appendChild(script);

      // Configuration du visiteur si l'utilisateur est connecté
      if (user) {
        const interval = setInterval(() => {
          if (window.Tawk_API && window.Tawk_API.onLoaded) {
            clearInterval(interval);
            window.Tawk_API.onLoaded = function() {
              window.Tawk_API.setAttributes({
                name: user.username,
                email: user.email || 'inconnu@tradein.com',
                id: user.id.toString(),
                hash: '', // Optionnel: hash pour sécuriser l'identité (voir la doc Tawk.to)
              }, function(error: any) {
                if (error) {
                  console.error('Erreur lors de la définition des attributs:', error);
                }
              });
              
              // Par défaut, on cache le widget à l'initialisation
              window.Tawk_API.hideWidget();
            };
          }
        }, 100);
      }
    };

    // Chargement initial du script
    loadTawkTo();

    // Nettoyage à la déconnexion du composant
    return () => {
      const script = document.getElementById('tawkto-widget');
      if (script) {
        script.remove();
      }
      
      // Réinitialiser les variables globales
      window.Tawk_API = undefined;
      window.Tawk_LoadStart = undefined;
    };
  }, [user]);

  const handleClick = () => {
    if (window.Tawk_API) {
      // Si le widget est caché, on l'affiche, sinon on le maximise
      if (window.Tawk_API.isChatHidden()) {
        window.Tawk_API.showWidget();
      }
      window.Tawk_API.maximize();
    } else {
      console.warn('Tawk_API n\'est pas disponible, le widget ne peut pas être affiché');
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