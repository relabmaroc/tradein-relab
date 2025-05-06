import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { Send, Paperclip, ThumbsUp, ChevronLeft, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

// Définition des types pour un message de chat
interface ChatMessage {
  id: string;
  isUser: boolean;
  text: string;
  timestamp: Date;
}

interface ChatSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChatSupportModal({ isOpen, onClose }: ChatSupportModalProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      isUser: false,
      text: '👋 Bonjour ! Comment puis-je vous aider ?',
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isTawkToInitialized, setIsTawkToInitialized] = useState(false);

  // Fonction pour ajouter un message
  const addMessage = (message: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMessage = {
      ...message,
      id: Date.now().toString(),
      timestamp: new Date()
    };
    setMessages(prev => [...prev, newMessage]);
  };

  // Fonction pour envoyer un message
  const sendMessage = () => {
    if (!inputValue.trim()) return;
    
    // Ajouter le message de l'utilisateur
    addMessage({
      isUser: true,
      text: inputValue.trim()
    });
    
    // Simuler une réponse du support
    setTimeout(() => {
      // En production, cette partie serait remplacée par l'envoi du message à Tawk.to
      // et la gestion des réponses via leur API
      addMessage({
        isUser: false,
        text: "Merci pour votre message. Un agent va vous répondre dès que possible."
      });
    }, 1000);
    
    // Vider l'input
    setInputValue('');
  };

  // Faire défiler vers le dernier message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus sur l'input quand la fenêtre s'ouvre
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Intercepter la touche Entrée
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-md h-[80vh] flex flex-col overflow-hidden">
        {/* En-tête du chat */}
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white p-3 flex items-center justify-between">
          <div className="flex items-center">
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-white hover:bg-emerald-600/80"
              onClick={onClose}
            >
              <ChevronLeft />
            </Button>
            <h2 className="text-xl font-semibold">
              {user ? user.username : 'Support Trade-In'}
            </h2>
          </div>
          <Button variant="ghost" size="icon" className="text-white hover:bg-emerald-600/80">
            <Menu />
          </Button>
        </div>

        {/* Corps du chat - messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
          {messages.map(message => (
            <div 
              key={message.id} 
              className={`flex ${message.isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!message.isUser && (
                <Avatar className="h-8 w-8 mr-2">
                  <div className="bg-emerald-100 h-full w-full flex items-center justify-center text-emerald-800 font-bold">
                    S
                  </div>
                </Avatar>
              )}
              <div
                className={`p-3 rounded-lg max-w-[75%] ${
                  message.isUser 
                    ? 'bg-gray-200 text-gray-800' 
                    : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
                }`}
              >
                <p>{message.text}</p>
                <div 
                  className={`text-xs mt-1 ${
                    message.isUser ? 'text-gray-500' : 'text-emerald-100'
                  }`}
                >
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Zone de saisie */}
        <div className="p-3 border-t border-gray-200 bg-white">
          <div className="flex items-center gap-2">
            <Input
              ref={inputRef}
              type="text"
              placeholder="Écrivez votre message ici..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
              className="flex-1"
            />
            <Button size="icon" variant="ghost">
              <Paperclip className="h-5 w-5 text-gray-500" />
            </Button>
            <Button size="icon" variant="ghost">
              <ThumbsUp className="h-5 w-5 text-gray-500" />
            </Button>
            <Button size="icon" onClick={sendMessage} className="bg-gradient-to-br from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700">
              <Send className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Pied de page */}
        <div className="text-center py-2 bg-white text-xs text-emerald-600 border-t border-gray-100 font-medium">
          Trade-In Support
        </div>
      </Card>
    </div>
  );
}