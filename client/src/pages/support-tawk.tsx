import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";

declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: Date;
  }
}

export default function SupportTawk() {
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
      script.src = 'https://embed.tawk.to/YOUR_TAWK_TO_ID/default'; // Remplacer par votre ID Tawk.to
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

  const reloadTawkTo = () => {
    if (window.Tawk_API) {
      if (typeof window.Tawk_API.endChat === 'function') {
        window.Tawk_API.endChat();
      }
    }
    
    // Recharger le widget
    const script = document.getElementById('tawkto-widget');
    if (script) {
      script.remove();
    }
    
    window.Tawk_API = undefined;
    window.Tawk_LoadStart = undefined;
    
    setTimeout(() => {
      const newScript = document.createElement('script');
      newScript.id = 'tawkto-widget';
      newScript.async = true;
      newScript.src = 'https://embed.tawk.to/YOUR_TAWK_TO_ID/default'; // Remplacer par votre ID Tawk.to
      newScript.charset = 'UTF-8';
      newScript.setAttribute('crossorigin', '*');
      document.head.appendChild(newScript);
    }, 500);
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="mb-6 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Support en Direct avec Tawk.to</h1>
        <Button onClick={reloadTawkTo} variant="outline" className="flex items-center">
          <RefreshCw className="mr-2 h-4 w-4" />
          Rafraîchir le chat
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="md:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <MessageCircle className="h-5 w-5 mr-2 text-blue-600" />
                Bienvenue sur le Support
              </CardTitle>
              <CardDescription>
                Discutez avec notre équipe en temps réel
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                Notre équipe de support est disponible pour vous aider avec toutes vos questions concernant:
              </p>
              <ul className="text-sm text-gray-600 list-disc list-inside space-y-1">
                <li>Évaluation de votre appareil</li>
                <li>Procédure de reprise</li>
                <li>Statut de votre demande</li>
                <li>Questions sur le paiement</li>
                <li>Problèmes techniques</li>
              </ul>
              <div className="pt-4">
                <p className="text-sm font-semibold text-gray-800">Heures d'ouverture:</p>
                <p className="text-sm text-gray-600">
                  Lundi - Vendredi: 9h00 - 18h00<br />
                  Samedi: 10h00 - 16h00<br />
                  Dimanche: Fermé
                </p>
              </div>
              <div className="pt-2">
                <p className="text-xs text-gray-500">
                  Hors des heures d'ouverture? Laissez un message et nous vous répondrons dès que possible.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card className="h-[600px] overflow-hidden">
            <CardContent className="p-0 h-full">
              <div id="tawk-to-container" className="w-full h-full bg-gray-50 flex justify-center items-center">
                <div className="text-center p-8">
                  <MessageCircle className="h-12 w-12 text-blue-200 mx-auto mb-4" />
                  <p className="text-gray-500">
                    Chargement du chat en direct...
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    Si le chat ne se charge pas, veuillez rafraîchir la page ou vérifier votre connexion internet.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}