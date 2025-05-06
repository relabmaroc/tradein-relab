import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Headphones } from 'lucide-react';
import { ChatSupportModal } from './chat-support-modal';

interface ChatSupportCardProps {
  className?: string;
}

/**
 * Un composant de carte pour le support de chat qui affiche un bouton 
 * "Disponible" et ouvre une fenêtre de chat directement dans l'application
 */
export function ChatSupportCard({ className = '' }: ChatSupportCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openChat = () => {
    setIsModalOpen(true);
  };

  return (
    <>
      <Card 
        className={`hover:shadow-md transition-shadow cursor-pointer ${className}`}
        onClick={openChat}
      >
        <div className="p-4 flex items-center">
          <div className="bg-green-100 rounded-full p-3 mr-4">
            <Headphones className="h-6 w-6 text-green-500" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-800">Chat Support</h3>
            <p className="text-gray-500 text-sm">Discutez en direct avec notre équipe</p>
            <div className="mt-2">
              <Button 
                size="sm" 
                className="bg-green-500 hover:bg-green-600 text-white rounded-full px-4 py-1 text-xs"
              >
                Disponible
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <ChatSupportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}