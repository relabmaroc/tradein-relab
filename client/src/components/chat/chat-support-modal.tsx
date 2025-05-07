import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { X } from 'lucide-react';
import SlackChatInterface from './slack-chat-interface';
import { useAuth } from '@/hooks/use-auth';

interface ChatSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChatSupportModal({ isOpen, onClose }: ChatSupportModalProps) {
  const { user, openLoginModal } = useAuth();

  // Si l'utilisateur n'est pas connecté, montrer une invite de connexion
  const handleLogin = () => {
    onClose();
    openLoginModal();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl p-0 overflow-hidden">
        <DialogHeader className="p-4 border-b">
          <div className="flex items-center justify-between w-full">
            <DialogTitle>Support TradeIn</DialogTitle>
            <button
              onClick={onClose}
              className="rounded-full h-6 w-6 inline-flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X size={18} />
            </button>
          </div>
        </DialogHeader>
        <div className="max-h-[80vh] overflow-hidden">
          {user ? (
            <SlackChatInterface />
          ) : (
            <div className="p-8 text-center">
              <h3 className="text-lg font-medium mb-2">Vous devez être connecté pour utiliser le chat support</h3>
              <p className="text-gray-500 mb-4">Veuillez vous connecter pour discuter avec notre équipe de support.</p>
              <button 
                onClick={handleLogin}
                className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
              >
                Se connecter
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}