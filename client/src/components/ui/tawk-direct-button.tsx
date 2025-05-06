import { MessageCircle } from 'lucide-react';
import { Button } from './button';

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
  // Fonction pour ouvrir le chat Tawk.to
  const openTawkChat = () => {
    // Puisque window.Tawk_API.showWidget n'existe pas, nous utilisons une méthode
    // directe qui recharge le composant principal avec le chat Tawk.to
    
    // Supprime d'abord toute instance existante
    const oldScript = document.getElementById('tawkto-direct-widget');
    if (oldScript) {
      oldScript.remove();
    }
    
    // Recharge le script Tawk.to pour forcer l'affichage du widget
    const reloadScript = document.createElement('script');
    reloadScript.id = 'tawkto-direct-widget';
    reloadScript.innerHTML = `
      var Tawk_API = Tawk_API || {};
      Tawk_API.onLoad = function() {
        console.log('Tawk.to chargé et prêt');
      };
      var Tawk_LoadStart = new Date();
      (function(){
        var s1 = document.createElement("script"), s0 = document.getElementsByTagName("script")[0];
        s1.async = true;
        s1.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1hrkfmlc8';
        s1.charset = 'UTF-8';
        s1.setAttribute('crossorigin', '*');
        s0.parentNode.insertBefore(s1, s0);
      })();
    `;
    document.body.appendChild(reloadScript);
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