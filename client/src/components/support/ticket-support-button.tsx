import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Ticket } from 'lucide-react';
import { TicketSupportModal } from './ticket-support-modal';

interface TicketSupportButtonProps {
  className?: string;
}

export function TicketSupportButton({ className = '' }: TicketSupportButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const openTicketModal = () => {
    setIsModalOpen(true);
  };

  return (
    <>
      <Card 
        className={`hover:shadow-md transition-shadow cursor-pointer ${className}`}
        onClick={openTicketModal}
      >
        <div className="p-4 flex items-center">
          <div className="bg-blue-100 rounded-full p-3 mr-4">
            <Ticket className="h-6 w-6 text-blue-500" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-800">Tickets de Support</h3>
            <p className="text-gray-500 text-sm">Gérez vos demandes d'assistance</p>
            <div className="mt-2">
              <Button 
                size="sm" 
                className="bg-amber-500 hover:bg-amber-600 text-white rounded-full px-4 py-1 text-xs"
              >
                2 en attente
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <TicketSupportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
}