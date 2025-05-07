import React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import SlackChatInterface from '@/components/chat/slack-chat-interface';
import NotificationList from '@/components/notifications/notification-list';

export default function ChatPage() {
  const { user, isLoading } = useAuth();

  // Si chargement
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 sm:p-6">
      <h1 className="text-3xl font-bold mb-6">Support Client</h1>
      
      <Tabs defaultValue="chat" className="space-y-4">
        <TabsList className="grid grid-cols-2 w-full max-w-md">
          <TabsTrigger value="chat">Chat en Direct</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>
        
        <TabsContent value="chat" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Chat avec notre équipe d'assistance</CardTitle>
              <CardDescription>
                Notre équipe est disponible pour répondre à vos questions et vous aider avec votre reprise.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-medium text-lg mb-2">Comment pouvons-nous vous aider ?</h3>
                    <ul className="space-y-2 text-sm text-gray-600">
                      <li className="flex items-start">
                        <span className="mr-2 mt-0.5">•</span>
                        <span>Questions sur le processus de reprise</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2 mt-0.5">•</span>
                        <span>Assistance pour l'évaluation de votre appareil</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2 mt-0.5">•</span>
                        <span>Problèmes techniques avec l'application</span>
                      </li>
                      <li className="flex items-start">
                        <span className="mr-2 mt-0.5">•</span>
                        <span>Statut de votre demande de reprise</span>
                      </li>
                    </ul>
                    <div className="mt-4 bg-muted/40 rounded-lg p-3 text-xs text-gray-500">
                      <p className="font-medium mb-1">Heures d'assistance:</p>
                      <p>Lundi - Vendredi: 9h00 - 18h00</p>
                      <p>Samedi: 10h00 - 16h00</p>
                      <p>Dimanche: Fermé</p>
                    </div>
                  </div>
                  <div className="hidden md:block">
                    <div className="h-full flex flex-col justify-center items-center text-center p-4 bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg">
                      <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4">
                        <span className="text-primary text-2xl">💬</span>
                      </div>
                      <h3 className="text-lg font-medium mb-2">Support prioritaire</h3>
                      <p className="text-sm text-gray-600">
                        Notre équipe d'experts est là pour vous aider avec toutes vos questions et problèmes.
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-6">
                  <SlackChatInterface />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="notifications" className="space-y-4">
          <NotificationList />
        </TabsContent>
      </Tabs>
    </div>
  );
}