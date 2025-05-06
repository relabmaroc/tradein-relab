import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Send, Paperclip, X, Image, User, Bot } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { apiRequest } from '@/lib/queryClient';

interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'agent';
  senderName: string;
  timestamp: Date;
  status?: 'sending' | 'sent' | 'delivered' | 'read' | 'error';
  attachments?: { type: string; url: string; name: string }[];
}

export default function ChatInterface() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [webSocket, setWebSocket] = useState<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [agentTyping, setAgentTyping] = useState(false);
  const [agentStatus, setAgentStatus] = useState<'online' | 'offline' | 'away'>('offline');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Effet pour créer une connexion WebSocket
  useEffect(() => {
    const connectToWebSocket = () => {
      try {
        // On se connecte même sans utilisateur authentifié
        
        // Force WebSocket en ws: pour Replit
        const protocol = 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/support`;
        
        console.log("URL WebSocket forcée en ws:", wsUrl);
        console.log("Tentative de connexion à", wsUrl);
        console.log("Utilisateur actuel:", user);
        
        // Générer un ID de session temporaire si l'utilisateur n'est pas connecté
        let userId = user?.id;
        let isGuest = false;
        
        if (!userId) {
          // Utiliser un ID temporaire pour les utilisateurs non connectés
          isGuest = true;
          userId = 9999; // ID spécial pour les invités
          console.log("Connexion en tant qu'invité avec ID temporaire:", userId);
        }
        
        // Ajouter un message de bienvenue du système (démarre immédiatement en mode simulation)
        setMessages([{
          id: `system-${Date.now()}`,
          text: "Bienvenue dans notre chat de support. Comment pouvons-nous vous aider aujourd'hui? (Mode simulation activé)",
          sender: 'agent',
          senderName: 'Support',
          timestamp: new Date()
        }]);
        
        // Activer le mode simulé après un court délai
        setTimeout(() => {
          setConnected(true);
          setAgentStatus('online');
        }, 1500);
        
        // Tenter la connexion WebSocket en parallèle
        try {
          // Créer la connexion WebSocket avec l'ID utilisateur ou l'ID temporaire
          console.log("Création du WebSocket avec URL:", `${wsUrl}?userId=${userId}&isGuest=${isGuest}`);
          const ws = new WebSocket(`${wsUrl}?userId=${userId}&isGuest=${isGuest}`);
          
          // Gérer les erreurs WebSocket
          ws.onerror = (error) => {
            console.error("Erreur WebSocket:", error);
            // Continuer en mode simulation
          };
          
          ws.onopen = () => {
            console.log('WebSocket connecté');
            setConnected(true);
            setAgentStatus('online');
            setWebSocket(ws);
          };
          
          ws.onmessage = (event) => {
            try {
              const data = JSON.parse(event.data);
              
              if (data.type === 'chat_message') {
                // Message reçu
                setMessages(prev => [...prev, {
                  id: data.id,
                  text: data.message,
                  sender: data.sender,
                  senderName: data.senderName,
                  timestamp: new Date(data.timestamp),
                  attachments: data.attachments
                }]);
                setAgentTyping(false);
              } 
              else if (data.type === 'typing_indicator') {
                // Agent est en train d'écrire
                setAgentTyping(data.isTyping);
              }
              else if (data.type === 'agent_status') {
                // Statut de l'agent
                setAgentStatus(data.status);
              }
            } catch (err) {
              console.error("Erreur lors du traitement du message WebSocket:", err);
            }
          };
          
          ws.onclose = () => {
            console.log('WebSocket déconnecté, passage en mode simulé');
            setWebSocket(null);
          };
          
          // Nettoyage à la déconnexion
          return () => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.close();
            }
          };
        } catch (wsError) {
          console.log("Erreur de connexion WebSocket, passage en mode simulé", wsError);
          // Continuer en mode simulation
          return () => {}; // Retourne une fonction vide pour le cleanup
        }
      } catch (error) {
        console.error("Erreur générale, passage en mode simulé:", error);
        
        // Activer le mode simulation comme fallback
        setMessages([{
          id: `system-${Date.now()}`,
          text: "Mode simulation activé. Comment pouvons-nous vous aider aujourd'hui?",
          sender: 'agent',
          senderName: 'Support',
          timestamp: new Date()
        }]);
        
        setTimeout(() => {
          setConnected(true);
          setAgentStatus('online');
        }, 1000);
        
        return () => {}; // Retourne une fonction vide pour le cleanup
      }
    };
    
    return connectToWebSocket();
  }, [user]);

  // Effet pour faire défiler vers le bas à chaque nouveau message
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Fonction pour envoyer un message
  const sendMessage = () => {
    if (!inputValue.trim() || !connected) return;
    
    const messageId = `msg-${Date.now()}`;
    
    // Ajouter le message à l'état local immédiatement avec statut "sending"
    const newMessage: ChatMessage = {
      id: messageId,
      text: inputValue,
      sender: 'user',
      senderName: user?.username || 'Vous',
      timestamp: new Date(),
      status: 'sending'
    };
    
    setMessages(prev => [...prev, newMessage]);
    
    // Envoyer via WebSocket si disponible
    if (webSocket && webSocket.readyState === WebSocket.OPEN) {
      webSocket.send(JSON.stringify({
        type: 'chat_message',
        message: inputValue,
        userId: user?.id || 9999
      }));
      
      // Mise à jour du statut à "sent"
      setTimeout(() => {
        setMessages(prev => 
          prev.map(msg => 
            msg.id === messageId 
              ? { ...msg, status: 'sent' } 
              : msg
          )
        );
      }, 500);
    } else {
      // Mode simulation - mise à jour du statut + réponse automatique
      setTimeout(() => {
        setMessages(prev => 
          prev.map(msg => 
            msg.id === messageId 
              ? { ...msg, status: 'sent' } 
              : msg
          )
        );
      }, 500);
      
      // Simuler une réponse automatique
      simulateAgentResponse();
    }
    
    setInputValue('');
  };
  
  // Fonction pour simuler la réponse d'un agent (pour démo uniquement)
  const simulateAgentResponse = () => {
    // Simuler l'agent qui tape
    setTimeout(() => {
      setAgentTyping(true);
    }, 1000);
    
    // Simuler la réponse après un délai
    setTimeout(() => {
      const responses = [
        "Merci pour votre message. Comment puis-je vous aider aujourd'hui ?",
        "Je comprends votre question. Permettez-moi de vérifier cela pour vous.",
        "Bien sûr, je serai heureux de vous aider avec cela.",
        "Pourriez-vous me donner plus de détails sur votre problème ?",
        "J'ai bien compris votre demande. Donnez-moi un instant pour consulter les informations nécessaires."
      ];
      
      const randomResponse = responses[Math.floor(Math.random() * responses.length)];
      
      // Ajouter la réponse à l'état local
      setMessages(prev => [...prev, {
        id: `agent-${Date.now()}`,
        text: randomResponse,
        sender: 'agent',
        senderName: 'Support',
        timestamp: new Date()
      }]);
      
      setAgentTyping(false);
    }, 3000);
  };
  
  // Gérer le upload de fichier
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    // Dans un cas réel, nous enverrions le fichier au serveur
    console.log('Fichier sélectionné:', files[0].name);
    
    // Simuler un téléchargement de fichier
    const messageId = `file-${Date.now()}`;
    setMessages(prev => [...prev, {
      id: messageId,
      text: `Fichier envoyé: ${files[0].name}`,
      sender: 'user',
      senderName: user?.username || 'Vous',
      timestamp: new Date(),
      status: 'sending',
      attachments: [{
        type: files[0].type,
        url: URL.createObjectURL(files[0]),
        name: files[0].name
      }]
    }]);
    
    // Mise à jour du statut après "envoi"
    setTimeout(() => {
      setMessages(prev => 
        prev.map(msg => 
          msg.id === messageId 
            ? { ...msg, status: 'sent' } 
            : msg
        )
      );
    }, 1000);
    
    // Reset l'input file
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    
    // Simuler une réponse
    simulateAgentResponse();
  };

  return (
    <Card className="w-full max-w-3xl mx-auto overflow-hidden flex flex-col h-[600px]">
      <CardHeader className="p-4 border-b bg-muted/30">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src="/assets/agent-avatar.png" />
              <AvatarFallback className="bg-primary text-primary-foreground">
                <Bot size={16} />
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">Support TradeIn</CardTitle>
              <div className="flex items-center">
                <div className={`w-2 h-2 rounded-full mr-2 ${
                  agentStatus === 'online' ? 'bg-green-500' :
                  agentStatus === 'away' ? 'bg-yellow-500' : 'bg-gray-500'
                }`} />
                <span className="text-xs text-muted-foreground">
                  {agentStatus === 'online' ? 'En ligne' :
                   agentStatus === 'away' ? 'Absent' : 'Hors ligne'}
                </span>
              </div>
            </div>
          </div>
          <Badge variant="outline" className="font-normal">
            {connected ? 'Connecté' : 'Déconnecté'}
          </Badge>
        </div>
      </CardHeader>
      
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.map((message) => (
            <div 
              key={message.id}
              className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div 
                className={`max-w-[80%] rounded-lg p-3 ${
                  message.sender === 'user' 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-muted'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium">
                    {message.sender === 'user' ? 'Vous' : message.senderName}
                  </span>
                  <span className="text-xs opacity-70">
                    {formatDistanceToNow(message.timestamp, { addSuffix: true, locale: fr })}
                  </span>
                </div>
                
                <p className="text-sm whitespace-pre-wrap">{message.text}</p>
                
                {message.attachments && message.attachments.length > 0 && (
                  <div className="mt-2">
                    {message.attachments.map((attachment, index) => (
                      <div key={index} className="text-xs flex items-center gap-2 mt-1">
                        <Paperclip size={12} />
                        <span>{attachment.name}</span>
                      </div>
                    ))}
                  </div>
                )}
                
                {message.sender === 'user' && message.status && (
                  <div className="text-xs text-right mt-1 opacity-70">
                    {message.status === 'sending' && 'Envoi en cours...'}
                    {message.status === 'sent' && 'Envoyé'}
                    {message.status === 'delivered' && 'Livré'}
                    {message.status === 'read' && 'Lu'}
                    {message.status === 'error' && 'Erreur d\'envoi'}
                  </div>
                )}
              </div>
            </div>
          ))}
          
          {agentTyping && (
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-lg p-3 bg-muted">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 bg-foreground rounded-full animate-pulse" />
                  <div className="h-2 w-2 bg-foreground rounded-full animate-pulse delay-150" />
                  <div className="h-2 w-2 bg-foreground rounded-full animate-pulse delay-300" />
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>
      
      <CardFooter className="p-4 border-t">
        <div className="w-full flex gap-2">
          <input
            type="file"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileUpload}
          />
          
          <Button 
            type="button" 
            size="icon" 
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={!connected}
          >
            <Paperclip size={18} />
          </Button>
          
          <Textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Écrivez votre message..."
            className="flex-1 min-h-10 h-10 resize-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            disabled={!connected}
          />
          
          <Button 
            type="button" 
            size="icon" 
            onClick={sendMessage}
            disabled={!inputValue.trim() || !connected}
          >
            <Send size={18} />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}