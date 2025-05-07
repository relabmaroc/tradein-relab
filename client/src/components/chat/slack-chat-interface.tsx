import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Send, User, Bot, RefreshCw } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormField, FormItem, FormControl } from '@/components/ui/form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

// Schéma de validation pour le formulaire de chat
const chatFormSchema = z.object({
  message: z.string().min(1, { message: "Le message ne peut pas être vide" }),
});

type ChatFormValues = z.infer<typeof chatFormSchema>;

// Type pour les messages
interface ChatMessage {
  id: string;
  ts: string;
  userId: number;
  username: string;
  message: string;
  createdAt: string;
  isFromStaff: boolean;
}

export default function SlackChatInterface() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [subject] = useState('Support Technique'); // Sujet par défaut
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Form
  const form = useForm<ChatFormValues>({
    resolver: zodResolver(chatFormSchema),
    defaultValues: {
      message: '',
    },
  });

  // Fonction pour récupérer les messages avec le paramètre refresh
  const fetchMessages = async (refresh = false) => {
    const url = refresh ? '/api/support/history?refresh=true' : '/api/support/history';
    const response = await apiRequest('GET', url);
    return response.json();
  };

  // Récupération de l'historique des messages
  const { data: messages = [], isLoading, refetch } = useQuery({
    queryKey: ['/api/support/history'],
    queryFn: () => fetchMessages(true), // Utiliser refresh=true par défaut pour forcer la mise à jour depuis Slack
    enabled: !!user,
    refetchInterval: 5000, // Actualise toutes les 5 secondes
  });
  
  // Rafraîchir manuellement les messages depuis Slack
  const handleRefresh = async () => {
    if (isRefreshing) return;
    
    setIsRefreshing(true);
    try {
      console.log("Demande de rafraîchissement des messages depuis l'interface...");
      
      // Utilise le paramètre refresh=true pour forcer la récupération depuis Slack
      const response = await fetch("/api/support/history?refresh=true");
      
      if (!response.ok) {
        throw new Error(`Erreur HTTP: ${response.status}`);
      }
      
      const data = await response.json();
      console.log("Résultat du rafraîchissement:", data);
      
      // Mettre à jour le cache React Query
      queryClient.setQueryData(['/api/support/history'], data);
      
      toast({
        title: "Actualisation réussie",
        description: `${data.length} messages récupérés depuis Slack`,
        duration: 2000,
      });
    } catch (error) {
      console.error("Erreur lors du rafraîchissement:", error);
      toast({
        title: "Erreur d'actualisation",
        description: "Impossible de récupérer les nouveaux messages",
        variant: "destructive",
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Mutation pour envoyer un message
  const sendMessageMutation = useMutation({
    mutationFn: async (data: { subject: string; message: string }) => {
      const response = await apiRequest('POST', '/api/support/message', data);
      return response.json();
    },
    onSuccess: () => {
      form.reset();
      refetch(); // Rafraîchir l'historique des messages
      // Fait défiler vers le bas après l'envoi d'un message
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    },
    onError: (error: Error) => {
      toast({
        title: 'Erreur lors de l\'envoi',
        description: error.message || 'Une erreur est survenue lors de l\'envoi de votre message',
        variant: 'destructive',
      });
    },
  });

  // Soumission du formulaire
  const onSubmit = (data: ChatFormValues) => {
    if (!user) {
      toast({
        title: 'Erreur',
        description: 'Vous devez être connecté pour envoyer un message',
        variant: 'destructive',
      });
      return;
    }

    sendMessageMutation.mutate({
      subject,
      message: data.message,
    });
  };

  // Fait défiler vers le bas lorsque les messages sont chargés
  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <Card className="w-full max-w-3xl mx-auto overflow-hidden flex flex-col h-[600px]">
      <CardHeader className="p-4 border-b bg-muted/30">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary text-primary-foreground">
                <Bot size={16} />
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">Support TradeIn</CardTitle>
              <div className="flex items-center">
                <div className="w-2 h-2 rounded-full mr-2 bg-green-500" />
                <span className="text-xs text-muted-foreground">
                  Slack - Connecté
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="icon" 
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Actualiser les messages"
              className="h-8 w-8"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
            <Badge variant="outline" className="font-normal">
              Intégration Slack
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin h-6 w-6 border-2 border-primary rounded-full border-t-transparent" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>Aucun message. Commencez la conversation!</p>
            </div>
          ) : (
            messages.map((message: ChatMessage) => (
              <div
                key={message.id}
                className={`flex ${
                  message.isFromStaff ? 'justify-start' : 'justify-end'
                }`}
              >
                <div
                  className={`flex ${
                    message.isFromStaff ? 'flex-row' : 'flex-row-reverse'
                  } items-start gap-2 max-w-[80%]`}
                >
                  <Avatar className="h-8 w-8 mt-1">
                    <AvatarFallback
                      className={message.isFromStaff ? 'bg-primary' : 'bg-green-500'}
                    >
                      {message.isFromStaff ? <Bot size={16} /> : <User size={16} />}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div
                      className={`px-3 py-2 rounded-lg ${
                        message.isFromStaff
                          ? 'bg-muted'
                          : 'bg-primary text-primary-foreground'
                      }`}
                    >
                      <p className="text-sm mb-1 font-medium">
                        {message.isFromStaff ? 'Support' : message.username}
                      </p>
                      <p className="text-sm whitespace-pre-wrap break-words">
                        {message.message}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(message.createdAt), {
                        addSuffix: true,
                        locale: fr,
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>
      
      <CardFooter className="p-3 border-t bg-background">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex gap-2 w-full">
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormControl>
                    <Textarea
                      placeholder="Écrivez votre message ici..."
                      className="min-h-[60px] resize-none"
                      {...field}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          form.handleSubmit(onSubmit)();
                        }
                      }}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <Button 
              type="submit" 
              size="icon" 
              className="h-[60px] w-[60px]"
              disabled={sendMessageMutation.isPending || isLoading}
            >
              {sendMessageMutation.isPending ? (
                <div className="animate-spin h-4 w-4 border-2 border-current rounded-full border-t-transparent" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </form>
        </Form>
      </CardFooter>
    </Card>
  );
}