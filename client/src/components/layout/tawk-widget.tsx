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
 */
export function TawkWidget() {
  const { user } = useAuth();

  useEffect(() => {
    // Fonction pour charger le script Tawk.to directement depuis la documentation officielle
    const loadTawkTo = () => {
      try {
        // Supprimer tout widget existant pour éviter les doublons
        const existingScript = document.getElementById('tawkto-widget');
        if (existingScript) {
          existingScript.remove();
        }

        // Réinitialiser les variables globales de Tawk.to
        window.Tawk_API = undefined;
        window.Tawk_LoadStart = undefined;

        // Initialisation officielle de Tawk.to (version modifiée pour fonctionner dans Replit)
        window.Tawk_API = window.Tawk_API || {};
        window.Tawk_LoadStart = new Date();

        // Création et ajout du script selon la documentation officielle
        const s1 = document.createElement("script");
        const s0 = document.getElementsByTagName("script")[0];
        s1.id = 'tawkto-widget';
        s1.async = true;
        s1.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1hrkfmlc8';
        s1.charset = 'UTF-8';
        s1.setAttribute('crossorigin', '*');
        if (s0 && s0.parentNode) {
          s0.parentNode.insertBefore(s1, s0);
        } else {
          document.head.appendChild(s1);
        }

        // Configuration et personnalisation du widget
        if (user) {
          // Attendre que le widget soit chargé avant de définir les attributs
          const checkTawkAPI = setInterval(() => {
            if (
              window.Tawk_API && 
              typeof window.Tawk_API.onLoad === 'function' && 
              !window.Tawk_API._initCalled
            ) {
              window.Tawk_API._initCalled = true;
              clearInterval(checkTawkAPI);

              window.Tawk_API.onLoad = function() {
                // Définir les informations de l'utilisateur
                window.Tawk_API.setAttributes({
                  name: user.username,
                  email: user.email || 'inconnu@tradein.com',
                  id: user.id.toString(),
                }, function(error: any) {
                  if (error) {
                    console.error('Erreur lors de la définition des attributs Tawk.to:', error);
                  }
                });

                // Cacher le widget par défaut
                if (typeof window.Tawk_API.hideWidget === 'function') {
                  window.Tawk_API.hideWidget();
                }
              };
            }
          }, 300);

          // Nettoyage après un délai
          setTimeout(() => clearInterval(checkTawkAPI), 10000);
        }
      } catch (error) {
        console.error('Erreur lors du chargement de Tawk.to:', error);
      }
    };

    // Chargement initial du script
    loadTawkTo();

    // Nettoyage à la déconnexion du composant
    return () => {
      try {
        if (window.Tawk_API && typeof window.Tawk_API.hideWidget === 'function') {
          window.Tawk_API.hideWidget();
        }
      } catch (e) {
        console.error('Erreur lors du nettoyage de Tawk.to:', e);
      }
    };
  }, [user]);

  // Ce composant ne rend rien, il charge juste le script
  return null;
}