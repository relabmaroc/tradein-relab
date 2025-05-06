import { ChatSupportButton } from '@/components/chat/chat-support-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MessageCircle, Phone, Mail, FileQuestion } from 'lucide-react';

export default function SupportPage() {
  return (
    <div className="container px-4 py-8 mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Centre de Support</h1>
        <p className="text-gray-500 mt-2">
          Comment pouvons-nous vous aider aujourd'hui?
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Bouton de Chat Support */}
        <ChatSupportButton />

        {/* Autres options de support */}
        <Card className="hover:shadow-md transition-shadow">
          <div className="p-4 flex items-center">
            <div className="bg-blue-100 rounded-full p-3 mr-4">
              <Phone className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-800">Support téléphonique</h3>
              <p className="text-gray-500 text-sm">Appelez-nous directement</p>
              <p className="mt-2 text-blue-600 text-sm font-medium">+33 1 23 45 67 89</p>
            </div>
          </div>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <div className="p-4 flex items-center">
            <div className="bg-purple-100 rounded-full p-3 mr-4">
              <Mail className="h-6 w-6 text-purple-500" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-800">Email</h3>
              <p className="text-gray-500 text-sm">Envoyez-nous un message</p>
              <p className="mt-2 text-purple-600 text-sm font-medium">support@tradein.com</p>
            </div>
          </div>
        </Card>

        <Card className="hover:shadow-md transition-shadow md:col-span-2 lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileQuestion className="h-5 w-5 mr-2 text-gray-700" />
              Questions fréquentes
            </CardTitle>
            <CardDescription>
              Trouvez rapidement des réponses à vos questions les plus courantes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="border-b pb-3">
                <h4 className="font-medium text-gray-900">Comment fonctionne le service d'évaluation?</h4>
                <p className="text-gray-600 text-sm mt-1">
                  Notre service utilise une technologie de pointe pour analyser les photos de votre appareil et fournir une évaluation précise basée sur son état.
                </p>
              </div>

              <div className="border-b pb-3">
                <h4 className="font-medium text-gray-900">Quels types d'appareils acceptez-vous?</h4>
                <p className="text-gray-600 text-sm mt-1">
                  Nous acceptons la plupart des smartphones, tablettes et ordinateurs portables des grandes marques comme Apple, Samsung, Huawei, etc.
                </p>
              </div>

              <div className="border-b pb-3">
                <h4 className="font-medium text-gray-900">Combien de temps dure le processus d'évaluation?</h4>
                <p className="text-gray-600 text-sm mt-1">
                  L'analyse automatique des images est instantanée. La validation par nos experts prend généralement entre 24 et 48 heures ouvrables.
                </p>
              </div>

              <div>
                <h4 className="font-medium text-gray-900">Comment recevoir le paiement?</h4>
                <p className="text-gray-600 text-sm mt-1">
                  Une fois votre appareil validé, vous pouvez choisir entre un virement bancaire, un avoir en magasin ou une carte cadeau électronique.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}