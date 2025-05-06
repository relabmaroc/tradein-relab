import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Loader2, Bell, CheckCheck, MessageCircle, AlertCircle, Ticket } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Notification = {
  id: number;
  userId: number;
  tradeInId?: number;
  type: string;
  title: string;
  message: string;
  iconName: string;
  priority: string;
  read: boolean;
  createdAt: string;
};

export default function NotificationList() {
  const queryClient = useQueryClient();
  const [showTestPanel, setShowTestPanel] = useState(false);

  // Récupérer les notifications
  const { data: notifications, isLoading } = useQuery({
    queryKey: ['/api/notifications'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/notifications');
      return res.json();
    },
  });

  // Marquer une notification comme lue
  const markAsReadMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('PATCH', `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread'] });
    },
  });

  // Marquer toutes les notifications comme lues
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', '/api/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread'] });
    },
  });

  // Simuler un événement webhook Tawk.to
  const simulateWebhookMutation = useMutation({
    mutationFn: async (eventData: any) => {
      await apiRequest('POST', '/webhook/tawk', eventData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
    },
  });

  // Fonction pour simuler un événement de chat
  const simulateChatEvent = (eventType: string) => {
    const events: Record<string, any> = {
      'chat:start': {
        event: 'chat:start',
        propertyId: 'test123',
        widgetId: 'widget123',
        chatId: `chat_${Date.now()}`,
        visitor: {
          name: 'Visiteur Test',
          email: 'visiteur@test.com',
          countryCode: 'FR',
          browserName: 'Chrome'
        }
      },
      'chat:message': {
        event: 'chat:message',
        propertyId: 'test123',
        widgetId: 'widget123',
        chatId: `chat_${Date.now()}`,
        visitor: {
          name: 'Visiteur Test',
          email: 'visiteur@test.com'
        },
        message: {
          text: 'Bonjour, j\'ai une question sur mon téléphone',
          timestamp: Date.now(),
          isAgent: false
        }
      },
      'chat:message:urgent': {
        event: 'chat:message',
        propertyId: 'test123',
        widgetId: 'widget123',
        chatId: `chat_${Date.now()}`,
        visitor: {
          name: 'Visiteur Test',
          email: 'visiteur@test.com'
        },
        message: {
          text: 'URGENT: J\'ai un problème avec mon remboursement !',
          timestamp: Date.now(),
          isAgent: false
        }
      },
      'chat:end': {
        event: 'chat:end',
        propertyId: 'test123',
        widgetId: 'widget123',
        chatId: `chat_${Date.now()}`,
        visitor: {
          name: 'Visiteur Test',
          email: 'visiteur@test.com'
        }
      },
      'ticket:create': {
        event: 'ticket:create',
        propertyId: 'test123',
        widgetId: 'widget123',
        chatId: `chat_${Date.now()}`,
        ticketId: `ticket_${Date.now()}`,
        visitor: {
          name: 'Visiteur Test',
          email: 'visiteur@test.com'
        }
      }
    };

    simulateWebhookMutation.mutate(events[eventType]);
  };

  // Fonction pour obtenir l'icône en fonction du type de notification
  const getNotificationIcon = (iconName: string) => {
    switch (iconName) {
      case 'message-circle':
        return <MessageCircle className="h-5 w-5 text-primary" />;
      case 'alert-circle':
        return <AlertCircle className="h-5 w-5 text-destructive" />;
      case 'check-circle':
        return <CheckCheck className="h-5 w-5 text-success" />;
      case 'ticket':
        return <Ticket className="h-5 w-5 text-yellow-500" />;
      default:
        return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  // Fonction pour obtenir la couleur de priorité
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-destructive text-destructive-foreground';
      case 'medium':
        return 'bg-yellow-500 text-white';
      case 'low':
        return 'bg-blue-500 text-white';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Notifications</h2>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => markAllAsReadMutation.mutate()}
            disabled={markAllAsReadMutation.isPending}
          >
            {markAllAsReadMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <CheckCheck className="h-4 w-4 mr-2" />
            )}
            Tout marquer comme lu
          </Button>
          <Button 
            variant="secondary"
            onClick={() => setShowTestPanel(!showTestPanel)}
          >
            {showTestPanel ? 'Masquer' : 'Afficher'} le panneau de test
          </Button>
        </div>
      </div>

      {showTestPanel && (
        <Card className="mb-6 border-dashed border-blue-300 bg-blue-50">
          <CardHeader>
            <CardTitle>Panneau de test webhook Tawk.to</CardTitle>
            <CardDescription>
              Simulez différents événements pour tester l'intégration
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button 
              variant="outline" 
              onClick={() => simulateChatEvent('chat:start')}
              disabled={simulateWebhookMutation.isPending}
            >
              Nouvelle conversation
            </Button>
            <Button 
              variant="outline" 
              onClick={() => simulateChatEvent('chat:message')}
              disabled={simulateWebhookMutation.isPending}
            >
              Message normal
            </Button>
            <Button 
              variant="outline" 
              className="border-red-200 hover:bg-red-50"
              onClick={() => simulateChatEvent('chat:message:urgent')}
              disabled={simulateWebhookMutation.isPending}
            >
              Message urgent
            </Button>
            <Button 
              variant="outline" 
              onClick={() => simulateChatEvent('chat:end')}
              disabled={simulateWebhookMutation.isPending}
            >
              Fin de conversation
            </Button>
            <Button 
              variant="outline"
              onClick={() => simulateChatEvent('ticket:create')}
              disabled={simulateWebhookMutation.isPending}
            >
              Création de ticket
            </Button>
          </CardContent>
          {simulateWebhookMutation.isPending && (
            <CardFooter>
              <div className="flex items-center text-sm text-blue-600">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Envoi de l'événement en cours...
              </div>
            </CardFooter>
          )}
          {simulateWebhookMutation.isSuccess && (
            <CardFooter>
              <div className="flex items-center text-sm text-green-600">
                <CheckCheck className="h-4 w-4 mr-2" />
                Événement envoyé avec succès !
              </div>
            </CardFooter>
          )}
        </Card>
      )}

      {notifications?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center pt-6 pb-6">
            <Bell className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
            <p className="text-muted-foreground">Aucune notification pour le moment</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {notifications?.map((notification: Notification) => (
            <Card 
              key={notification.id} 
              className={`transition-colors ${notification.read ? 'bg-background' : 'bg-muted/20'}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="mt-1">
                    {getNotificationIcon(notification.iconName)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{notification.title}</h3>
                        {notification.priority !== 'normal' && (
                          <Badge className={getPriorityColor(notification.priority)}>
                            {notification.priority === 'high' ? 'Urgent' : 
                             notification.priority === 'medium' ? 'Moyen' : 
                             notification.priority === 'low' ? 'Faible' : ''}
                          </Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(notification.createdAt), {
                          addSuffix: true,
                          locale: fr
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{notification.message}</p>
                    {!notification.read && (
                      <div className="mt-2 flex justify-end">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => markAsReadMutation.mutate(notification.id)}
                          disabled={markAsReadMutation.isPending}
                        >
                          Marquer comme lu
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}