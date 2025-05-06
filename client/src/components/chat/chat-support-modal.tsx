import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { X } from 'lucide-react';
import ChatInterface from './chat-interface';

interface ChatSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChatSupportModal({ isOpen, onClose }: ChatSupportModalProps) {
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
          <ChatInterface />
        </div>
      </DialogContent>
    </Dialog>
  );
}