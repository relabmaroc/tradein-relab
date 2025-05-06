import { useEffect } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { ArrowLeft, HeadphonesIcon, MessageCircle } from "lucide-react";

export default function TawkChat() {
  const { user, isAuthenticated } = useAuth();
  
  useEffect(() => {
    // Attendre que le script Tawk.to soit chargé
    const waitForTawk = setInterval(() => {
      if (window.Tawk_API && typeof window.Tawk_API.maximize === 'function') {
        // Une fois chargé, afficher et maximiser le chat
        window.Tawk_API.showWidget();
        window.Tawk_API.maximize();
        
        // Si l'utilisateur est authentifié, définir ses informations
        if (isAuthenticated && user) {
          window.Tawk_API.setAttributes({
            name: user.username,
            email: user.email || 'inconnu@tradein.com',
            id: user.id.toString(),
          }, function(error: any) {
            if (error) {
              console.error("Erreur lors de la définition des attributs Tawk.to:", error);
            }
          });
        }
        
        clearInterval(waitForTawk);
      }
    }, 300);
    
    // Nettoyage à la déconnexion du composant
    return () => {
      clearInterval(waitForTawk);
      
      // Masquer le widget lorsque l'utilisateur quitte la page
      if (window.Tawk_API && typeof window.Tawk_API.hideWidget === 'function') {
        window.Tawk_API.hideWidget();
      }
    };
  }, [user, isAuthenticated]);
  
  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex items-center mb-6">
        <Link href="/support">
          <Button variant="outline" size="sm" className="mr-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Support Tawk.to</h1>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <Card>
            <CardHeader className="bg-gradient-to-br from-amber-500 to-yellow-600 text-white">
              <CardTitle className="flex items-center">
                <HeadphonesIcon className="h-5 w-5 mr-2" />
                Chat Support Tawk.to
              </CardTitle>
              <CardDescription className="text-amber-100">
                Assistance immédiate
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-sm text-gray-600 mb-3">
                Notre chat support est maintenant disponible via la plateforme Tawk.to. Vous pouvez utiliser cette interface pour communiquer directement avec notre équipe de support.
              </p>
              <p className="text-sm font-medium text-gray-700">
                Comment ça marche:
              </p>
              <ul className="list-disc list-inside text-sm text-gray-600 mt-2 space-y-1">
                <li>Le chat s'ouvre automatiquement sur cette page</li>
                <li>Vous pouvez le minimiser et le maximiser à tout moment</li>
                <li>Vos informations sont automatiquement transmises si vous êtes connecté</li>
                <li>Un historique de conversation est conservé pour référence future</li>
              </ul>
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full"
                onClick={() => {
                  if (window.Tawk_API) {
                    window.Tawk_API.showWidget();
                    window.Tawk_API.maximize();
                  }
                }}
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Ouvrir le chat
              </Button>
            </CardFooter>
          </Card>
        </div>
        
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Avantages de notre support Tawk.to</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium mb-2">🔄 Conversation en temps réel</h3>
                  <p className="text-sm text-gray-600">
                    Communiquez instantanément avec notre équipe pour résoudre vos problèmes sans délai.
                  </p>
                </div>
                
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium mb-2">📱 Multi-appareils</h3>
                  <p className="text-sm text-gray-600">
                    Utilisez le chat sur n'importe quel appareil: mobile, tablette ou ordinateur.
                  </p>
                </div>
                
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium mb-2">🔔 Notifications</h3>
                  <p className="text-sm text-gray-600">
                    Recevez des alertes lorsque nos agents répondent à vos questions.
                  </p>
                </div>
                
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium mb-2">📄 Historique conservé</h3>
                  <p className="text-sm text-gray-600">
                    Accédez à l'historique complet de vos conversations pour référence.
                  </p>
                </div>
                
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium mb-2">📁 Partage de fichiers</h3>
                  <p className="text-sm text-gray-600">
                    Envoyez facilement des images ou documents pour illustrer votre problème.
                  </p>
                </div>
                
                <div className="border rounded-lg p-4">
                  <h3 className="font-medium mb-2">🌐 Disponibilité étendue</h3>
                  <p className="text-sm text-gray-600">
                    Notre équipe de support est disponible pendant des heures étendues pour vous aider.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <div className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>FAQ - Support Tawk.to</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h3 className="font-medium mb-1">Comment savoir si un agent est disponible?</h3>
                  <p className="text-sm text-gray-600">
                    Un indicateur de statut "En ligne" s'affiche lorsqu'un agent est disponible pour répondre à vos questions.
                  </p>
                </div>
                
                <div>
                  <h3 className="font-medium mb-1">Puis-je utiliser le chat si je ne suis pas connecté?</h3>
                  <p className="text-sm text-gray-600">
                    Oui, mais nous vous recommandons de vous connecter pour un suivi personnalisé et pour que vos informations soient déjà renseignées.
                  </p>
                </div>
                
                <div>
                  <h3 className="font-medium mb-1">Comment partager une capture d'écran?</h3>
                  <p className="text-sm text-gray-600">
                    Cliquez sur l'icône de pièce jointe dans l'interface de chat pour télécharger et partager des images ou documents.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}