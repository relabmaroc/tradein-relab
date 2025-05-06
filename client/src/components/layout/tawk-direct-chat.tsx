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
 * Composant TawkDirectChat qui intègre directement le widget flottant Tawk.to dans le layout
 * Ce composant est conçu pour être ajouté au layout principal de l'application
 * et ajoute un script qui se charge automatiquement
 */
export function TawkDirectChat() {
  const { user } = useAuth();

  useEffect(() => {
    // Configuration de base de l'API Tawk
    // Création ou récupération de l'instance Tawk_API
    window.Tawk_API = window.Tawk_API || {};
    
    // Définir les informations du visiteur si l'utilisateur est connecté
    if (user) {
      window.Tawk_API.visitor = {
        name: user.username || 'Visiteur',
        email: user.email || 'inconnu@tradein.com',
        id: user.id.toString()
      };
    }
    
    // Définir des hooks pour les événements Tawk.to
    window.Tawk_API.onLoad = function() {
      console.log('Tawk.to chargé correctement');
      
      // Masquer le widget par défaut pour ne pas gêner l'utilisateur
      // quand il arrive sur la page
      if (window.Tawk_API.hideWidget) {
        window.Tawk_API.hideWidget();
      }
    };
    
    // Définir l'heure de chargement
    window.Tawk_LoadStart = new Date();
    
    // Vérifier si le script est déjà chargé
    if (document.getElementById('tawk-to-main-script')) {
      return; // Ne pas recharger si déjà présent
    }
    
    // Créer et ajouter le script Tawk.to avec le bon ID de compte
    try {
      const script = document.createElement('script');
      script.id = 'tawk-to-main-script';
      script.async = true;
      script.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1iqj5me75';
      script.charset = 'UTF-8';
      script.setAttribute('crossorigin', '*');
      
      // Ajouter le script dans l'entête du document
      document.head.appendChild(script);
      
      console.log('Script Tawk.to ajouté au document');
    } catch (error) {
      console.error('Erreur lors du chargement du script Tawk.to:', error);
    }
    
    // Nettoyage à la déconnexion (généralement pas nécessaire)
    return () => {
      // Ne pas supprimer le script - ça cause plus de problèmes que ça n'en résout
    };
  }, [user]); // Réexécution uniquement quand l'utilisateur change

  // Ce composant n'affiche rien directement
  return null;
}