import { useEffect } from 'react';
import { useAuth } from '@/components/auth/auth-provider';

// Déclaration pour les variables globales Tawk.to
declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: Date;
  }
}

/**
 * Composant TawkWidget qui charge le script Tawk.to et gère l'intégration.
 * Ce composant doit être ajouté au layout principal de l'application.
 * 
 * Implémentation simplifiée suivant exactement la documentation officielle de Tawk.to
 */
export function TawkWidget() {
  const { user } = useAuth();

  useEffect(() => {
    // Nettoyer les instances précédentes
    const existingScript = document.getElementById('tawkto-script');
    if (existingScript) {
      existingScript.remove();
    }

    // Initialisation de Tawk.to - CODE DIRECTEMENT DE LA DOCUMENTATION OFFICIELLE
    // Cette méthode est la plus fiable car elle suit exactement les instructions de Tawk.to
    try {
      const addScript = () => {
        var s1 = document.createElement("script");
        s1.id = "tawkto-script";
        s1.async = true;
        s1.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1hrkfmlc8';
        s1.setAttribute('crossorigin', '*');
        document.head.appendChild(s1);
      };
      
      // Ajouter le script
      addScript();
      
      // Configuration du visiteur si l'utilisateur est connecté
      if (user) {
        window.Tawk_API = window.Tawk_API || {};
        window.Tawk_API.visitor = {
          name: user.username,
          email: user.email || 'inconnu@tradein.com',
          hash: user.id.toString()
        };
      }
    } catch (error) {
      console.error("Erreur lors de l'initialisation de Tawk.to:", error);
    }

    // Nettoyage à la déconnexion du composant
    return () => {
      const script = document.getElementById('tawkto-script');
      if (script) {
        script.remove();
      }
    };
  }, [user]);

  // Ce composant ne rend rien, il charge juste le script
  return null;
}