import { useState, useEffect } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowLeft, Send, RefreshCw, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface SupportTicket {
  id: number;
  userId: number;
  subject: string;
  description: string;
  status: 'open' | 'pending' | 'closed' | 'reopened';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  assignedTo?: number;
}

interface TicketMessage {
  id: number;
  ticketId: number;
  userId: number;
  message: string;
  isInternal: boolean;
  createdAt: string;
}

interface User {
  id: number;
  username: string;
  email: string;
  role: string;
}

export default function TicketDetailPage() {
  const [match, params] = useRoute('/support/tickets/:id');
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newMessage, setNewMessage] = useState('');

  // Récupérer les informations de l'utilisateur connecté
  const { data: currentUser } = useQuery<User>({
    queryKey: ['/api/auth/me'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/auth/me');
      return res.json();
    },
  });

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'mid_admin';

  // Récupérer les détails du ticket
  const {
    data: ticket,
    isLoading: ticketLoading,
    error: ticketError,
  } = useQuery<SupportTicket>({
    queryKey: [`/api/support/tickets/${params?.id}`],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/support/tickets/${params?.id}`);
      return res.json();
    },
    enabled: !!params?.id,
  });

  // Récupérer les messages du ticket
  const {
    data: messages,
    isLoading: messagesLoading,
    error: messagesError,
  } = useQuery<TicketMessage[]>({
    queryKey: [`/api/support/tickets/${params?.id}/messages`],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/support/tickets/${params?.id}/messages`);
      return res.json();
    },
    enabled: !!params?.id,
  });

  // Mutation pour ajouter un message
  const addMessageMutation = useMutation({
    mutationFn: async ({ ticketId, message }: { ticketId: number; message: string }) => {
      const res = await apiRequest('POST', `/api/support/tickets/${ticketId}/messages`, {
        message,
        isInternal: false,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: 'Message envoyé',
        description: 'Votre message a été ajouté au ticket.',
      });
      setNewMessage('');
      queryClient.invalidateQueries({ queryKey: [`/api/support/tickets/${params?.id}/messages`] });
      queryClient.invalidateQueries({ queryKey: [`/api/support/tickets/${params?.id}`] });
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: `Impossible d'envoyer le message: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Mutation pour changer le statut d'un ticket
  const updateTicketStatusMutation = useMutation({
    mutationFn: async ({ ticketId, status }: { ticketId: number; status: string }) => {
      const res = await apiRequest('PATCH', `/api/support/tickets/${ticketId}/status`, {
        status,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: 'Statut mis à jour',
        description: 'Le statut du ticket a été mis à jour avec succès.',
      });
      queryClient.invalidateQueries({ queryKey: [`/api/support/tickets/${params?.id}`] });
    },
    onError: (error: any) => {
      toast({
        title: 'Erreur',
        description: `Impossible de mettre à jour le statut: ${error.message}`,
        variant: 'destructive',
      });
    },
  });

  // Gérer l'envoi d'un message
  const handleSendMessage = () => {
    if (!newMessage.trim() || !ticket) return;
    addMessageMutation.mutate({
      ticketId: ticket.id,
      message: newMessage,
    });
  };

  // Gérer le changement de statut du ticket
  const handleStatusChange = (status: string) => {
    if (!ticket) return;
    updateTicketStatusMutation.mutate({
      ticketId: ticket.id,
      status,
    });
  };

  // Helper pour obtenir le badge de statut
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'open':
        return <Badge variant="default" className="bg-blue-500">Ouvert</Badge>;
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">En attente</Badge>;
      case 'closed':
        return <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300">Fermé</Badge>;
      case 'reopened':
        return <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300">Réouvert</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  // Helper pour obtenir l'badge de priorité
  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'low':
        return <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-200">Basse</Badge>;
      case 'medium':
        return <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">Moyenne</Badge>;
      case 'high':
        return <Badge variant="outline" className="bg-orange-50 text-orange-800 border-orange-200">Haute</Badge>;
      case 'urgent':
        return <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Urgente</Badge>;
      default:
        return <Badge>{priority}</Badge>;
    }
  };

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
  const isCurrentUserMessage = (message: TicketMessage) => {
    return message.userId === currentUser?.id;
  };

  // Afficher un indicateur si une erreur se produit
  if (ticketError || messagesError) {
    return (
      <div className="container mx-auto py-8 text-center">
        <div className="text-red-500 mb-4">
          Une erreur s'est produite lors du chargement des données.
        </div>
        <Button onClick={() => navigate('/support/tickets')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour aux tickets
        </Button>
      </div>
    );
  }

  // Afficher un indicateur de chargement
  if (ticketLoading || messagesLoading || !ticket) {
    return (
      <div className="container mx-auto py-8 flex items-center justify-center h-80">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <Button
        variant="outline"
        className="mb-6"
        onClick={() => navigate('/support/tickets')}
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Retour aux tickets
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Section d'en-tête et d'informations */}
        <div className="lg:col-span-3">
          <div className="flex justify-between items-start mb-3">
            <h1 className="text-2xl font-bold">{ticket.subject}</h1>
            {getStatusBadge(ticket.status)}
          </div>
          <div className="flex flex-wrap gap-2 text-sm text-muted-foreground mb-4">
            <span>Ticket #{ticket.id}</span>
            <span>•</span>
            <span>Créé le {formatDate(ticket.createdAt)}</span>
            <span>•</span>
            <span>Priorité: {getPriorityBadge(ticket.priority)}</span>
          </div>
          <div className="bg-muted p-4 rounded-lg mb-6">
            <p className="text-sm whitespace-pre-wrap">{ticket.description}</p>
          </div>
        </div>

        {/* Panneau latéral avec actions */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="pb-3">
              <h3 className="font-medium text-sm">Actions</h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {ticket.status === 'closed' ? (
                <Button
                  onClick={() => handleStatusChange('reopened')}
                  className="w-full"
                  variant="outline"
                  disabled={updateTicketStatusMutation.isPending}
                >
                  {updateTicketStatusMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 h-4 w-4" />
                  )}
                  Réouvrir le ticket
                </Button>
              ) : (
                <Button
                  onClick={() => handleStatusChange('closed')}
                  className="w-full"
                  variant="outline"
                  disabled={updateTicketStatusMutation.isPending}
                >
                  {updateTicketStatusMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="mr-2 h-4 w-4" />
                  )}
                  Fermer le ticket
                </Button>
              )}

              {isAdmin && (
                <div className="pt-3 border-t">
                  <h4 className="font-medium text-sm mb-2">Administration</h4>
                  {ticket.assignedTo === currentUser?.id ? (
                    <Badge className="w-full justify-center py-1">Assigné à vous</Badge>
                  ) : (
                    <Button
                      variant="default"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        apiRequest('PATCH', `/api/support/tickets/${ticket.id}/assign`).then(() => {
                          queryClient.invalidateQueries({ queryKey: [`/api/support/tickets/${params?.id}`] });
                          toast({
                            title: 'Ticket assigné',
                            description: 'Le ticket vous a été assigné avec succès.',
                          });
                        });
                      }}
                    >
                      S'assigner le ticket
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Separator className="my-8" />

      {/* Section des messages */}
      <div className="mb-6">
        <h2 className="text-xl font-bold mb-4">Messages</h2>
        <div className="space-y-4">
          {!messages || messages.length === 0 ? (
            <div className="text-center py-8 bg-muted/30 rounded-lg">
              <p className="text-muted-foreground">Aucun message dans ce ticket pour le moment.</p>
            </div>
          ) : (
            messages.map((message) => (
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
            ))
          )}
        </div>
      </div>

      {/* Zone de réponse */}
      {ticket.status !== 'closed' && (
        <div className="mt-6">
          <div className="bg-muted/30 p-4 rounded-lg">
            <Textarea
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Répondre à ce ticket..."
              className="min-h-[120px] bg-background"
            />
            <div className="flex justify-end mt-3">
              <Button
                onClick={handleSendMessage}
                disabled={!newMessage.trim() || addMessageMutation.isPending}
              >
                {addMessageMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Send className="mr-2 h-4 w-4" />
                Envoyer
              </Button>
            </div>
          </div>
        </div>
      )}

      {ticket.status === 'closed' && (
        <div className="bg-muted/30 p-4 rounded-lg text-center">
          <p className="text-muted-foreground mb-3">Ce ticket est fermé. Réouvrez-le pour ajouter d'autres messages.</p>
          <Button
            onClick={() => handleStatusChange('reopened')}
            variant="outline"
            disabled={updateTicketStatusMutation.isPending}
          >
            {updateTicketStatusMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Réouvrir le ticket
          </Button>
        </div>
      )}
    </div>
  );
}