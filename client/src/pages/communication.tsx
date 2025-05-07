import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Bell, Ticket, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatSupportModal } from "@/components/chat/chat-support-modal";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

export default function CommunicationPage() {
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const { user } = useAuth();
  
  // Récupération des notifications non lues
  const { data: notifications = [] } = useQuery({
    queryKey: ["/api/notifications"],
    queryFn: () => apiRequest("GET", "/api/notifications").then(res => res.json()).catch(() => []),
    staleTime: 60000, // 1 minute
    enabled: !!user
  });

  // Récupération des tickets en attente
  const { data: tickets = [] } = useQuery({
    queryKey: ["/api/support-tickets"],
    queryFn: () => apiRequest("GET", "/api/support-tickets").then(res => res.json()).catch(() => []),
    staleTime: 60000, // 1 minute
    enabled: !!user
  });

  // Filtrer les notifications non lues
  const unreadNotifications = notifications.filter((notification: any) => !notification.read);
  
  // Filtrer les tickets en attente
  const pendingTickets = tickets.filter((ticket: any) => ticket.status === "pending");

  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold mb-6">Communication et Support</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Carte des Notifications */}
        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/notifications">
            <div className="p-6 flex items-center">
              <div className="bg-gray-100 rounded-full p-3 mr-4">
                <Bell className="h-6 w-6 text-gray-500" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-800">Notifications</h3>
                <p className="text-gray-500 text-sm">Consultez vos notifications récentes</p>
                {unreadNotifications.length > 0 ? (
                  <div className="mt-2">
                    <Button 
                      size="sm" 
                      className="bg-blue-500 hover:bg-blue-600 text-white rounded-full px-4 py-1 text-xs"
                    >
                      {unreadNotifications.length} non lues
                    </Button>
                  </div>
                ) : (
                  <div className="mt-2">
                    <span className="text-gray-500 text-xs">Aucune notification non lue</span>
                  </div>
                )}
              </div>
            </div>
          </Link>
        </Card>

        {/* Carte des Tickets de Support */}
        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/support/tickets">
            <div className="p-6 flex items-center">
              <div className="bg-blue-100 rounded-full p-3 mr-4">
                <Ticket className="h-6 w-6 text-blue-500" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-800">Tickets de Support</h3>
                <p className="text-gray-500 text-sm">Gérez vos demandes d'assistance</p>
                {pendingTickets.length > 0 ? (
                  <div className="mt-2">
                    <Button 
                      size="sm" 
                      className="bg-amber-500 hover:bg-amber-600 text-white rounded-full px-4 py-1 text-xs"
                    >
                      {pendingTickets.length} en attente
                    </Button>
                  </div>
                ) : (
                  <div className="mt-2">
                    <span className="text-gray-500 text-xs">Aucun ticket en attente</span>
                  </div>
                )}
              </div>
            </div>
          </Link>
        </Card>

        {/* Carte du Chat Support */}
        <Card 
          className="hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => setIsChatModalOpen(true)}
        >
          <div className="p-6 flex items-center">
            <div className="bg-green-100 rounded-full p-3 mr-4">
              <Headphones className="h-6 w-6 text-green-500" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-800">Chat Support</h3>
              <p className="text-gray-500 text-sm">Discutez en direct avec notre équipe</p>
              <div className="mt-2">
                <Button 
                  size="sm" 
                  className="bg-green-500 hover:bg-green-600 text-white rounded-full px-4 py-1 text-xs"
                >
                  Disponible
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Modal du chat support (s'ouvre quand on clique sur la carte de chat) */}
      <ChatSupportModal
        isOpen={isChatModalOpen}
        onClose={() => setIsChatModalOpen(false)}
      />
    </div>
  );
}