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
    // S'assurer qu'on n'ajoute le script qu'une seule fois
    if (document.getElementById('tawk-to-script-static')) {
      return;
    }

    // Déclaration des variables globales Tawk.to et définition des informations utilisateur
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = new Date();
    
    // Définir les informations visiteur si l'utilisateur est authentifié
    if (user) {
      window.Tawk_API.visitor = {
        name: user.username || 'Visiteur',
        email: user.email || 'inconnu@tradein.com',
        id: user.id.toString()
      };
    }
    
    // Nettoyage de tout ancien script
    const oldScript = document.getElementById('tawk-to-script');
    if (oldScript) {
      oldScript.remove();
    }
    
    // Création du script Tawk.to (code officiel)
    const script = document.createElement('script');
    script.id = 'tawk-to-script-static';
    script.async = true;
    script.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1hrkfmlc8';
    script.charset = 'UTF-8';
    script.setAttribute('crossorigin', '*');
    
    // Ajout du script au document
    document.head.appendChild(script);
    
    // Nettoyage à la déconnexion (optionnel, généralement pas nécessaire)
    return () => {
      // On ne supprime pas le script car cela pourrait causer des problèmes
      // avec les autres pages qui l'utilisent
    };
  }, [user]); // Réexécution uniquement lorsque l'utilisateur change

  // Ce composant n'affiche rien directement
  return null;
}