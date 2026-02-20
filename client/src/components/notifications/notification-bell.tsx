import { useState, useEffect, useCallback } from "react";
import { Bell, BellRing } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Notification } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // Get notifications
  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ['/api/notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications');
      if (!res.ok) throw new Error('Failed to fetch notifications');
      return res.json();
    },
  });
  
  // Unread count
  const unreadCount = notifications.filter(notification => !notification.read).length;
  
  // Mark a notification as read
  const markAsReadMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('PATCH', `/api/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
    },
  });
  
  // Mark all notifications as read
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', '/api/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
    },
  });
  
  // Handle notification click
  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read) {
      markAsReadMutation.mutate(notification.id);
    }
    // Handle navigation based on notification type if needed
  };
  
  // Format notification time
  const formatTime = (date: Date | null) => {
    if (!date) return '';
    return format(new Date(date), 'MMM d, h:mm a');
  };
  
  // Setup WebSocket for real-time notifications
  useEffect(() => {
    // Récupérer l'ID utilisateur depuis le localStorage
    const userId = localStorage.getItem('userId');
    if (!userId) {
      console.log('No user ID found, skipping notifications WebSocket connection');
      return;
    }
    
    // Importer le service WebSocket
    import('@/lib/websocket-service').then(({ notificationWebSocket }) => {
      // Définir les gestionnaires pour les événements de notification
      notificationWebSocket.on('notification', () => {
        queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      });
      
      notificationWebSocket.on('unread_notifications', () => {
        queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      });
      
      notificationWebSocket.on('estimation_updated', (data: any) => {
        queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
        if (data.tradeInId) {
          queryClient.invalidateQueries({ queryKey: ['/api/trade-ins', data.tradeInId] });
        }
        queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
        
        let toastTitle = 'Estimation mise à jour';
        let toastDescription = '';
        
        if (data.status === 'validated') {
          toastTitle = 'Estimation validée !';
          toastDescription = data.evaluationValue 
            ? `Votre estimation a été validée. Prix final : ${data.evaluationValue}€`
            : 'Votre estimation a été validée par un administrateur.';
        } else if (data.status === 'revision') {
          toastTitle = 'Révision demandée';
          toastDescription = 'Un administrateur a demandé une révision de votre estimation.';
        } else if (data.status === 'grades_updated') {
          toastTitle = 'Grades modifiés';
          toastDescription = data.evaluationValue
            ? `Les grades ont été ajustés. Nouveau prix : ${data.evaluationValue}€`
            : 'Les grades de votre estimation ont été modifiés.';
        }
        
        toast({
          title: toastTitle,
          description: toastDescription,
        });
      });
      
      // Gérer les erreurs potentielles
      notificationWebSocket.onError((error) => {
        console.error('Notification WebSocket error:', error);
      });
      
      // Se connecter au WebSocket de notifications
      notificationWebSocket.connect(`/ws/notifications?userId=${userId}`).catch(error => {
        console.error('Failed to connect to notifications WebSocket:', error);
      });
    });
    
    // Nettoyage lors du démontage du composant
    return () => {
      import('@/lib/websocket-service').then(({ notificationWebSocket }) => {
        notificationWebSocket.disconnect();
      });
    };
  }, [queryClient]);
  
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          className="relative rounded-full h-9 w-9 p-0"
          aria-label="Notifications"
        >
          {unreadCount > 0 ? (
            <>
              <BellRing className="h-5 w-5" />
              <Badge 
                variant="destructive" 
                className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </Badge>
            </>
          ) : (
            <Bell className="h-5 w-5" />
          )}
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between p-4">
          <h3 className="font-semibold">Notifications</h3>
          {unreadCount > 0 && (
            <Button 
              variant="ghost" 
              size="sm"
              className="text-xs"
              onClick={() => markAllAsReadMutation.mutate()}
              disabled={markAllAsReadMutation.isPending}
            >
              {markAllAsReadMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : null}
              Mark all as read
            </Button>
          )}
        </div>
        
        <DropdownMenuSeparator />
        
        <div className="max-h-80 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              No notifications yet
            </div>
          ) : (
            <div className="space-y-0.5 p-1">
              {notifications.map((notification) => (
                <DropdownMenuItem
                  key={notification.id}
                  className={cn(
                    "flex flex-col items-start p-3 cursor-pointer",
                    !notification.read && "bg-muted/50"
                  )}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="w-full">
                    <div className="flex items-start justify-between mb-1 gap-2">
                      <p className={cn("text-sm", !notification.read && "font-medium")}>
                        {notification.message}
                      </p>
                      {!notification.read && <div className="h-2 w-2 rounded-full bg-primary flex-shrink-0 mt-1" />}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatTime(notification.createdAt)}
                    </div>
                  </div>
                </DropdownMenuItem>
              ))}
            </div>
          )}
        </div>
        
        <div className="flex items-center justify-center p-2 border-t">
          <Button variant="link" size="sm" className="text-xs">
            View all notifications
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}