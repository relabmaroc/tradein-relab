import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Send, MessageSquare, Clock, XCircle } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

interface ChatSession {
  id: number;
  userId: number;
  adminId: number | null;
  subject: string | null;
  startedAt: string;
  endedAt: string | null;
  isActive: boolean;
  userRole: string;
}

interface ChatMessage {
  id: number;
  sessionId: number;
  userId: number;
  message: string;
  createdAt: string;
  isRead: boolean;
}

interface User {
  id: number;
  username: string;
  email: string;
  role: string;
}

// Schéma pour le formulaire de nouvelle session de chat
const newChatSchema = z.object({
  subject: z.string().min(5, { message: 'Le sujet doit comporter au moins 5 caractères' }),
});

type NewChatFormValues = z.infer<typeof newChatSchema>;

export default function ChatPage() {
  const { toast } = useToast();

  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [selectedSession, setSelectedSession] = useState<number | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [webSocket, setWebSocket] = useState<WebSocket | null>(null);

  // Formulaire pour une nouvelle session de chat
  const form = useForm<NewChatFormValues>({
    resolver: zodResolver(newChatSchema),
    defaultValues: {
      subject: '',
    },
  });

  // Récupérer les informations de l'utilisateur connecté
  const { data: currentUser } = useQuery<User>({
    queryKey: ['/api/auth/me'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/auth/me');
      return res.json();
    },
  });

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'mid_admin';

  // Récupérer les sessions de chat existantes
  const {
    data: chatSessions,
    isLoading: sessionsLoading,
    refetch: refetchSessions,
  } = useQuery<ChatSession[]>({
    queryKey: ['/api/chat/my-sessions'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/chat/my-sessions');
      return res.json();
    },
  });

  // Récupérer les messages de la session sélectionnée
  const {
    data: chatMessages,
    isLoading: messagesLoading,
    refetch: refetchMessages,
  } = useQuery<ChatMessage[]>({
    queryKey: [`/api/chat/sessions/${selectedSession}/messages`],
    queryFn: async () => {
      if (!selectedSession) return [];
      const res = await apiRequest('GET', `/api/chat/sessions/${selectedSession}/messages`);
      return res.json();
    },
    enabled: !!selectedSession,
  });

  // Mutation pour créer une nouvelle session de chat
  const createChatMutation = useMutation({
    mutationFn: async (data: NewChatFormValues) => {
      // S'assurer que tous les champs requis sont présents
      const payload = {
        subject: data.subject || "Nouveau chat",
        isActive: true,
      };
      
      console.log('Envoi payload session chat:', JSON.stringify(payload));
      
      try {
        // Utiliser l'API directement et contourner le parsing JSON automatique
        const res = await fetch('/api/chat/sessions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload),
          credentials: 'include',
        });
        
        // Vérifier si la réponse est OK
        if (!res.ok) {
          const errorText = await res.text();
          console.error('Erreur API réponse (status non-OK):', errorText);
          throw new Error(`Erreur ${res.status}: ${errorText}`);
        }
        
        // Récupérer le texte brut de la réponse
        const responseText = await res.text();
        console.log('Réponse brute du serveur:', responseText);
        
        // Si la réponse est vide, simuler un succès minimal
        if (!responseText || responseText.trim() === '') {
          console.log('Réponse vide, créant un objet de session par défaut');
          // Utiliser le code 200 comme succès même sans données JSON valides
          return { id: Date.now() }; // ID temporaire
        }

        try {
          // Essayer de parser le JSON
          return JSON.parse(responseText);
        } catch (parseError) {
          console.error('Erreur lors du parsing JSON:', parseError);
          // Si le parsing échoue mais que le statut est 200, simuler un succès
          if (res.status === 200) {
            console.log('Status 200 mais JSON invalide, créant un objet de session par défaut');
            return { id: Date.now() }; // ID temporaire, sera remplacé lors du refetch
          }
          throw new Error("Réponse du serveur n'est pas un JSON valide");
        }
      } catch (fetchError) {
        console.error('Erreur lors de la requête:', fetchError);
        throw fetchError;
      }
    },
    onSuccess: (data) => {
      toast({
        title: 'Chat créé',
        description: 'Votre session de chat a été créée avec succès.',
      });
      setIsNewChatOpen(false);
      form.reset();
      
      // Force refetch to get actual sessions from server
      refetchSessions().then(() => {
        // If we have real sessions, select the first one (should be the new one)
        const sessions = queryClient.getQueryData<any>(['/api/chat/my-sessions']);
        if (sessions && sessions.length > 0) {
          setSelectedSession(sessions[0].id);
        } else if (data && data.id) {
          setSelectedSession(data.id);
        }
      });
    },
    onError: (error: any) => {
      console.error('Erreur complète lors de la création du chat:', error);
      const errorMessage = typeof error.message === 'string' 
        ? error.message.substring(0, 200) // Limiter la longueur
        : 'Erreur inconnue';
        
      toast({
        title: 'Erreur',
        description: `Impossible de créer la session de chat: ${errorMessage}`,
        variant: 'destructive',
      });
    },
  });

  // Mutation pour envoyer un message
  const sendMessageMutation = useMutation({
    mutationFn: async ({ sessionId, message }: { sessionId: number; message: string }) => {
      console.log('Envoi message au chat:', sessionId, message);
      
      try {
        // Utiliser la même approche robuste que pour la création de session
        const res = await fetch(`/api/chat/sessions/${sessionId}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ message }),
          credentials: 'include',
        });
        
        // Vérifier si la réponse est OK
        if (!res.ok) {
          const errorText = await res.text();
          console.error('Erreur API réponse (status non-OK):', errorText);
          throw new Error(`Erreur ${res.status}: ${errorText}`);
        }
        
        // Récupérer le texte brut de la réponse
        const responseText = await res.text();
        console.log('Réponse brute du serveur pour envoi de message:', responseText);
        
        // Si la réponse est vide, simuler un succès minimal
        if (!responseText || responseText.trim() === '') {
          console.log('Réponse vide pour message, simulant succès');
          return { success: true };
        }

        try {
          // Essayer de parser le JSON
          return JSON.parse(responseText);
        } catch (parseError) {
          console.error('Erreur lors du parsing JSON pour message:', parseError);
          // Si le parsing échoue mais que le statut est 200, simuler un succès
          if (res.status === 200) {
            console.log('Status 200 mais JSON invalide pour message, simulant succès');
            return { success: true };
          }
          throw new Error("Réponse du serveur n'est pas un JSON valide");
        }
      } catch (fetchError) {
        console.error('Erreur lors de la requête d\'envoi de message:', fetchError);
        throw fetchError;
      }
    },
    onSuccess: () => {
      setNewMessage('');
      refetchMessages();
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: `Impossible d'envoyer le message: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Mutation pour terminer une session de chat
  const endChatMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      console.log('Terminer session de chat:', sessionId);
      
      try {
        // Utiliser la même approche robuste que pour les autres opérations
        const res = await fetch(`/api/chat/sessions/${sessionId}/end`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          credentials: 'include',
        });
        
        // Vérifier si la réponse est OK
        if (!res.ok) {
          const errorText = await res.text();
          console.error('Erreur API réponse (status non-OK):', errorText);
          throw new Error(`Erreur ${res.status}: ${errorText}`);
        }
        
        // Récupérer le texte brut de la réponse
        const responseText = await res.text();
        console.log('Réponse brute du serveur pour fin de session:', responseText);
        
        // Si la réponse est vide, simuler un succès minimal
        if (!responseText || responseText.trim() === '') {
          console.log('Réponse vide pour fin de session, simulant succès');
          return { success: true };
        }

        try {
          // Essayer de parser le JSON
          return JSON.parse(responseText);
        } catch (parseError) {
          console.error('Erreur lors du parsing JSON pour fin de session:', parseError);
          // Si le parsing échoue mais que le statut est 200, simuler un succès
          if (res.status === 200) {
            console.log('Status 200 mais JSON invalide pour fin de session, simulant succès');
            return { success: true };
          }
          throw new Error("Réponse du serveur n'est pas un JSON valide");
        }
      } catch (fetchError) {
        console.error('Erreur lors de la requête de fin de session:', fetchError);
        throw fetchError;
      }
    },
    onSuccess: () => {
      toast({
        title: 'Chat terminé',
        description: 'La session de chat a été terminée avec succès.',
      });
      refetchSessions();
      setSelectedSession(null);
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: `Impossible de terminer la session de chat: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Gérer la soumission du formulaire de nouvelle session
  const onSubmit = (data: NewChatFormValues) => {
    createChatMutation.mutate(data);
  };

  // Envoyer un message via WebSocket ou REST API si WebSocket n'est pas disponible
  const handleSendMessage = () => {
    if (!newMessage.trim() || !selectedSession) return;

    if (webSocket && webSocket.readyState === WebSocket.OPEN) {
      webSocket.send(
        JSON.stringify({
          type: 'chat_message',
          sessionId: selectedSession,
          message: newMessage,
        })
      );
      setNewMessage('');
    } else {
      sendMessageMutation.mutate({
        sessionId: selectedSession,
        message: newMessage,
      });
    }
  };

  // Terminer une session de chat
  const handleEndChat = (sessionId: number) => {
    if (confirm('Êtes-vous sûr de vouloir terminer cette session de chat?')) {
      endChatMutation.mutate(sessionId);
    }
  };

  // Défiler vers le bas lors de nouveaux messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  // Configurer la connexion WebSocket
  useEffect(() => {
    if (!currentUser) return;

    // Établir la connexion WebSocket avec un chemin correctement formaté
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Garantir que l'hôte est correctement défini, utiliser une valeur par défaut si undefined
    const host = window.location.host || 'localhost:5000';
    const wsUrl = `${protocol}//${host}/ws/support`;
    console.log('Connecting to WebSocket:', wsUrl);
    
    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;
    let reconnectAttempts = 0;
    const MAX_RECONNECT_ATTEMPTS = 3;
    
    // Fonction pour créer et configurer une connexion WebSocket
    const connectWebSocket = () => {
      try {
        // Nettoyer l'ancien WebSocket s'il existe
        if (ws) {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onclose = null;
          ws.onerror = null;
          try {
            ws.close();
          } catch (e) {
            console.log('Error closing previous WebSocket:', e);
          }
        }
        
        // Créer une nouvelle connexion
        ws = new WebSocket(wsUrl);
        
        ws.onopen = () => {
          console.log('WebSocket connected');
          // Réinitialiser le compteur de reconnexion sur connexion réussie
          reconnectAttempts = 0;
          
          // Authentifier avec l'ID utilisateur
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'auth',
                userId: currentUser.id,
              })
            );
          }
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('WebSocket message received:', data);

            // Gérer différents types de messages
            if (data.type === 'new_chat_message') {
              if (data.message.sessionId === selectedSession) {
                refetchMessages();
              }
            } else if (data.type === 'chat_updated' || data.type === 'chat_assigned') {
              refetchSessions();
              if (data.session.id === selectedSession) {
                refetchMessages();
              }
            }
          } catch (error) {
            console.error('Error processing WebSocket message:', error);
          }
        };

        ws.onclose = (event) => {
          console.log(`WebSocket closed with code ${event.code}, reason: ${event.reason}`);
          // Tenter de reconnecter si la fermeture n'est pas volontaire
          if (!event.wasClean && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
            reconnectAttempts++;
            console.log(`Attempting to reconnect (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})...`);
            const delay = Math.min(1000 * reconnectAttempts, 5000); // Délai exponentiel avec max 5s
            reconnectTimeout = setTimeout(connectWebSocket, delay);
          } else if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
            console.log('Maximum reconnection attempts reached. Falling back to polling.');
            toast({
              title: 'Mode hors ligne activé',
              description: 'Les mises à jour en temps réel ne sont pas disponibles. Rafraîchissez manuellement pour voir les nouveaux messages.',
              variant: 'destructive',
            });
          }
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
        };
        
        setWebSocket(ws);
      } catch (error) {
        console.error('Error creating WebSocket:', error);
        if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
          reconnectAttempts++;
          console.log(`Error connecting, retrying (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})...`);
          reconnectTimeout = setTimeout(connectWebSocket, 1000);
        } else {
          toast({
            title: 'Mode hors ligne activé',
            description: 'Impossible de se connecter au service de chat en temps réel.',
            variant: 'destructive',
          });
        }
      }
    };
    
    // Démarrer la connexion
    connectWebSocket();

    // Nettoyer lors du démontage du composant
    return () => {
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (ws) {
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          }
        } catch (e) {
          console.error('Error during cleanup:', e);
        }
      }
    };
  }, [currentUser, selectedSession]);

  // Helper pour formater les dates
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  // Générer les initiales pour l'avatar
  const getInitials = (username: string) => {
    return username.substring(0, 2).toUpperCase();
  };

  // Déterminer si un message est de l'utilisateur actuel
  const isCurrentUserMessage = (message: ChatMessage) => {
    return message.userId === currentUser?.id;
  };

  // Trouver le nom de la session sélectionnée
  const getSelectedSessionSubject = () => {
    if (!selectedSession || !chatSessions) return 'Chargement...';
    const session = chatSessions.find((s) => s.id === selectedSession);
    return session?.subject || `Chat #${selectedSession}`;
  };

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Chat support</h1>
          <p className="text-muted-foreground">Discutez en direct avec notre équipe de support</p>
        </div>
        <Dialog open={isNewChatOpen} onOpenChange={setIsNewChatOpen}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-to-br from-blue-500 to-indigo-600">
              <MessageSquare className="mr-2 h-4 w-4" />
              Nouvelle conversation
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Démarrer une nouvelle conversation</DialogTitle>
              <DialogDescription>
                Indiquez le sujet pour votre conversation avec l'équipe de support.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sujet</FormLabel>
                      <FormControl>
                        <Input placeholder="Sujet de votre conversation" {...field} />
                      </FormControl>
                      <FormDescription>
                        Un bon sujet aide notre équipe à mieux vous aider.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsNewChatOpen(false)}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={createChatMutation.isPending}>
                    {createChatMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Démarrer
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-250px)] min-h-[500px]">
        {/* Liste des sessions de chat */}
        <div className="md:col-span-1 border rounded-lg overflow-hidden">
          <div className="bg-muted p-3 border-b font-medium">Conversations</div>
          <ScrollArea className="h-[calc(100%-48px)]">
            {sessionsLoading ? (
              <div className="flex items-center justify-center h-40">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : !chatSessions || chatSessions.length === 0 ? (
              <div className="text-center py-10 px-4">
                <MessageSquare className="h-8 w-8 mb-3 mx-auto text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Vous n'avez pas encore de conversations. Démarrez une nouvelle conversation pour discuter avec notre équipe.
                </p>
                <Button className="mt-4" onClick={() => setIsNewChatOpen(true)}>
                  Nouvelle conversation
                </Button>
              </div>
            ) : (
              <div className="divide-y">
                {chatSessions.map((session) => (
                  <div
                    key={session.id}
                    className={`p-3 cursor-pointer hover:bg-muted transition-colors ${
                      selectedSession === session.id ? 'bg-muted' : ''
                    }`}
                    onClick={() => setSelectedSession(session.id)}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {session.subject || `Chat #${session.id}`}
                        </p>
                        <div className="flex items-center text-xs text-muted-foreground mt-1">
                          <Clock className="h-3 w-3 mr-1" />
                          <span>{formatDate(session.startedAt)}</span>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          session.isActive
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : 'bg-gray-50 text-gray-700 border-gray-200'
                        }
                      >
                        {session.isActive ? 'Actif' : 'Terminé'}
                      </Badge>
                    </div>
                    <p className="text-xs mt-2 text-muted-foreground truncate">
                      {session.adminId
                        ? 'Support assigné'
                        : "En attente d'un agent"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Zone de chat */}
        <div className="md:col-span-2 border rounded-lg overflow-hidden flex flex-col">
          {!selectedSession ? (
            <div className="h-full flex items-center justify-center bg-muted/30 p-6">
              <div className="text-center max-w-md mx-auto">
                <MessageSquare className="h-12 w-12 mb-4 mx-auto text-muted-foreground" />
                <h3 className="text-lg font-medium mb-2">
                  Sélectionnez une conversation ou démarrez-en une nouvelle
                </h3>
                <p className="text-muted-foreground mb-6">
                  Choisissez une conversation dans la liste à gauche ou créez une nouvelle conversation pour discuter avec notre équipe de support.
                </p>
                <Button onClick={() => setIsNewChatOpen(true)}>
                  Nouvelle conversation
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* En-tête de la conversation */}
              <div className="p-3 border-b flex justify-between items-center bg-muted/30">
                <h3 className="font-medium truncate">{getSelectedSessionSubject()}</h3>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground h-8 w-8"
                  onClick={() => handleEndChat(selectedSession)}
                  title="Terminer cette conversation"
                >
                  <XCircle className="h-4 w-4" />
                </Button>
              </div>

              {/* Messages */}
              <ScrollArea className="flex-1 p-4">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-40">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : !chatMessages || chatMessages.length === 0 ? (
                  <div className="text-center py-10">
                    <p className="text-sm text-muted-foreground">
                      Commencez la conversation en envoyant un message ci-dessous.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {chatMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${
                          isCurrentUserMessage(message) ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div
                          className={`flex ${
                            isCurrentUserMessage(message) ? 'flex-row-reverse' : 'flex-row'
                          } max-w-[80%]`}
                        >
                          <Avatar className={`${isCurrentUserMessage(message) ? 'ml-4' : 'mr-4'} h-8 w-8`}>
                            <AvatarFallback>
                              {isCurrentUserMessage(message) ? getInitials(currentUser?.username || 'Me') : 'SU'}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div
                              className={`rounded-lg p-4 ${
                                isCurrentUserMessage(message)
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted'
                              }`}
                            >
                              <p className="text-sm whitespace-pre-wrap">{message.message}</p>
                            </div>
                            <p
                              className={`text-xs mt-1 ${
                                isCurrentUserMessage(message) ? 'text-right' : ''
                              } text-muted-foreground`}
                            >
                              {formatDate(message.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </ScrollArea>

              {/* Zone de saisie */}
              <div className="p-3 border-t">
                <div className="flex items-center space-x-2">
                  <Textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Ecrivez votre message..."
                    className="min-h-[80px]"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                  />
                  <Button
                    className="self-end"
                    disabled={!newMessage.trim() || sendMessageMutation.isPending}
                    onClick={handleSendMessage}
                  >
                    {sendMessageMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}