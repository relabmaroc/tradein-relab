import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageCircle, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { useToast } from "@/hooks/use-toast";

// Déclaration pour les variables globales Tawk.to
declare global {
  interface Window {
    Tawk_API?: any;
    Tawk_LoadStart?: Date;
  }
}

export default function SupportTawk() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Supprimer tout script existant pour éviter les conflits
    const existingScript = document.getElementById('tawkto-page-widget');
    if (existingScript) {
      existingScript.remove();
    }

    // Fonction pour charger le script Tawk.to
    const loadTawkTo = () => {
      try {
        // Créer et ajouter le script Tawk.to
        const script = document.createElement('script');
        script.id = 'tawkto-page-widget';
        script.async = true;
        script.src = 'https://embed.tawk.to/681a3406c29c9a1910bdd47a/1iqj5me75';
        script.charset = 'UTF-8';
        script.setAttribute('crossorigin', '*');
        
        // Définir les informations du visiteur avant de charger le script
        if (user) {
          window.Tawk_API = window.Tawk_API || {};
          window.Tawk_API.visitor = {
            name: user.username,
            email: user.email || 'inconnu@tradein.com',
            hash: user.id.toString()
          };
        }
        
        // Ajouter le script à la page
        document.head.appendChild(script);
        
        // Indique que le chargement est terminé après un délai
        setTimeout(() => {
          setIsLoading(false);
        }, 3000);
      } catch (error) {
        console.error("Erreur lors du chargement de Tawk.to:", error);
        toast({
          title: "Erreur de connexion",
          description: "Impossible de charger le chat support. Veuillez réessayer.",
          variant: "destructive"
        });
        setIsLoading(false);
      }
    };

    // Chargement initial avec un léger délai pour s'assurer que l'API est prête
    setTimeout(loadTawkTo, 500);

    // Nettoyage à la déconnexion du composant
    return () => {
      const script = document.getElementById('tawkto-page-widget');
      if (script) {
        script.remove();
      }
    };
  }, [user, toast]);

  // Fonction pour recharger le widget
  const reloadTawkTo = () => {
    setIsLoading(true);
    
    // Supprimer le script existant
    const script = document.getElementById('tawkto-page-widget');
    if (script) {
      script.remove();
    }
    
    // Recharger la page complètement (méthode la plus fiable)
    window.location.reload();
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
              <div className="w-full h-full bg-gray-50">
                {isLoading ? (
                  <div className="flex justify-center items-center h-full">
                    <div className="text-center p-8">
                      <div className="animate-spin h-12 w-12 mx-auto mb-4 border-4 border-blue-200 border-t-blue-600 rounded-full"></div>
                      <p className="text-gray-500">
                        Chargement du chat en direct...
                      </p>
                      <p className="text-xs text-gray-400 mt-2">
                        Si le chat ne se charge pas, veuillez cliquer sur le bouton "Rafraîchir le chat".
                      </p>
                    </div>
                  </div>
                ) : (
                  <iframe 
                    src={`https://tawk.to/chat/681a3406c29c9a1910bdd47a/1iqj5me75`}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    title="Support Chat"
                  ></iframe>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}