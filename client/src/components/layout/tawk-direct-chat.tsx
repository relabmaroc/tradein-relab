import { useEffect } from 'react';
import { useAuth } from '@/components/auth/auth-provider';

/**
 * Composant TawkDirectChat qui intègre directement le widget flottant Tawk.to
 * Ce composant est conçu pour être ajouté au layout principal de l'application
 * et affiche uniquement le chat flottant sans page dédiée
 */
export function TawkDirectChat() {
  const { user } = useAuth();

  useEffect(() => {
    // Fonction d'initialisation du widget Tawk.to
    const initTawkto = () => {
      // Supprimer toute instance précédente
      const existingScript = document.getElementById('tawkto-direct-widget');
      if (existingScript) {
        existingScript.remove();
      }

      // Code d'initialisation officiel direct de Tawk.to (avec ID spécifique)
      // Ce code génère directement le widget flottant sans page supplémentaire
      try {
        const tawkToScript = document.createElement('script');
        tawkToScript.id = 'tawkto-direct-widget';
        tawkToScript.innerHTML = `
          var Tawk_API = Tawk_API || {};
          Tawk_API.visitor = {
            name: '${user?.username || 'Visiteur'}',
            email: '${user?.email || 'unknown@example.com'}',
            hash: '${user?.id || '0'}'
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
        document.body.appendChild(tawkToScript);
      } catch (error) {
        console.error("Erreur lors de l'initialisation de Tawk.to:", error);
      }
    };

    // Initialiser Tawk.to après un court délai
    setTimeout(initTawkto, 1000);

    // Nettoyage lors du démontage du composant
    return () => {
      const existingScript = document.getElementById('tawkto-direct-widget');
      if (existingScript) {
        existingScript.remove();
      }
    };
  }, [user]);

  // Ce composant ne rend rien visuellement
  return null;
}