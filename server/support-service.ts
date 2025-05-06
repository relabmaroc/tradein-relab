import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import {
  SupportTicket, InsertTicket,
  TicketMessage, InsertTicketMessage,
  ChatSession, InsertChatSession,
  ChatMessage, InsertChatMessage
} from '../shared/support.schema';
import { User } from '../shared/schema';

// Structure pour stocker les connexions actives par utilisateur
interface ActiveConnections {
  [userId: number]: WebSocket[];
}

/**
 * Service pour gérer les tickets de support et le chat en direct
 */
class SupportService {
  private tickets: SupportTicket[] = [];
  private ticketMessages: TicketMessage[] = [];
  private chatSessions: ChatSession[] = [];
  private chatMessages: ChatMessage[] = [];
  private wss: WebSocketServer | null = null;
  private activeConnections: ActiveConnections = {};
  
  private nextId = {
    ticket: 1,
    ticketMessage: 1,
    chatSession: 1,
    chatMessage: 1
  };

  /**
   * Initialise le serveur WebSocket pour les communications en temps réel
   */
  initialize(server: Server) {
    // Ne réinitialiser le serveur WebSocket que s'il n'existe pas déjà
    if (this.wss) {
      console.log('Support WebSocket server already initialized');
      return;
    }
    
    // Créer un serveur WebSocket sur un chemin spécifique pour éviter les conflits avec Vite
    // Ajouter des options supplémentaires pour que ça fonctionne dans Replit
    this.wss = new WebSocketServer({ 
      server, 
      path: '/ws/support',
      // Options importantes pour le fonctionnement dans Replit
      perMessageDeflate: false,
      clientTracking: true,
      // Désactiver les timeouts pour éviter les déconnexions prématurées
      webSocketServerOptions: {
        handleProtocols: () => true
      }
    });
    
    console.log('Support WebSocket server initialized (enhanced for Replit)');
    
    // Utiliser un interval pour le ping/pong qui maintient les connexions actives
    const pingInterval = setInterval(() => {
      if (!this.wss) {
        clearInterval(pingInterval);
        return;
      }
      
      this.wss.clients.forEach(client => {
        // Vérifier si le client est toujours connecté
        if (client.readyState === WebSocket.OPEN) {
          client.ping();
        }
      });
    }, 30000); // Ping toutes les 30 secondes
    
    this.wss.on('connection', (ws: WebSocket) => {
      console.log('New WebSocket connection received');
      
      // État de la connexion
      let authenticated = false;
      let userId = 0;
      let pingTimeout: NodeJS.Timeout | null = null;
      
      // Surveiller l'état de la connexion avec un timeout
      const heartbeat = () => {
        if (pingTimeout) clearTimeout(pingTimeout);
        
        // Déconnecter après 45 secondes sans activité
        pingTimeout = setTimeout(() => {
          console.log('WebSocket connection timed out');
          ws.terminate();
        }, 45000);
      };
      
      // Démarrer le premier heartbeat
      heartbeat();
      
      // Répondre aux pings
      ws.on('pong', heartbeat);
      
      // Gérer les messages
      ws.on('message', (message: string) => {
        try {
          // Réinitialiser le timeout à chaque message reçu
          heartbeat();
          
          const data = JSON.parse(message);
          console.log('Received message:', data);
          
          // Authentification
          if (data.type === 'auth') {
            userId = parseInt(data.userId);
            if (!isNaN(userId) && userId > 0) {
              authenticated = true;
              this.registerConnection(userId, ws);
              
              // Confirmer l'authentification
              this.sendMessage(ws, {
                type: 'auth_success',
                userId
              });

              console.log(`User ${userId} connected to support WebSocket`);
            } else {
              this.sendMessage(ws, {
                type: 'auth_error',
                message: 'Invalid user ID'
              });
            }
            return;
          }
          
          // Vérifier l'authentification pour les autres messages
          if (!authenticated) {
            this.sendMessage(ws, {
              type: 'error',
              message: 'Not authenticated'
            });
            return;
          }
          
          // Messages de chat
          if (data.type === 'chat_message') {
            this.handleChatMessage(userId, data, ws);
          }
          
          // Messages de ticket
          if (data.type === 'ticket_message') {
            this.handleTicketMessage(userId, data, ws);
          }
          
        } catch (error) {
          console.error('Error processing WebSocket message:', error);
          this.sendMessage(ws, {
            type: 'error',
            message: 'Invalid message format'
          });
        }
      });
      
      // Nettoyer lors de la fermeture de la connexion
      ws.on('close', () => {
        if (pingTimeout) clearTimeout(pingTimeout);
        if (authenticated && userId) {
          this.removeConnection(userId, ws);
          console.log(`User ${userId} disconnected from support WebSocket`);
        }
      });
    });
    
    console.log('Support WebSocket server initialized');
  }
  
  /**
   * Enregistre une connexion WebSocket active pour un utilisateur
   */
  private registerConnection(userId: number, ws: WebSocket) {
    if (!this.activeConnections[userId]) {
      this.activeConnections[userId] = [];
    }
    this.activeConnections[userId].push(ws);
  }
  
  /**
   * Supprime une connexion WebSocket pour un utilisateur
   */
  private removeConnection(userId: number, ws: WebSocket) {
    if (this.activeConnections[userId]) {
      const index = this.activeConnections[userId].indexOf(ws);
      if (index !== -1) {
        this.activeConnections[userId].splice(index, 1);
      }
    }
  }
  
  /**
   * Envoie un message à un WebSocket spécifique avec gestion d'erreur
   */
  private sendMessage(ws: WebSocket, data: any) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        const message = JSON.stringify(data);
        ws.send(message);
      } catch (error) {
        console.error('Error sending WebSocket message:', error);
      }
    }
  }

  /**
   * Envoie un message à un utilisateur spécifique via WebSocket
   */
  private sendToUser(userId: number, data: any) {
    const connections = this.activeConnections[userId];
    if (connections && connections.length > 0) {
      const message = JSON.stringify(data);
      connections.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(message);
          } catch (error) {
            console.error(`Error sending WebSocket message to user ${userId}:`, error);
          }
        }
      });
    }
  }
  
  /**
   * Gère la réception d'un message de chat
   */
  private async handleChatMessage(userId: number, data: any, ws: WebSocket) {
    try {
      const { sessionId, message } = data;
      
      // Vérifier que la session existe et que l'utilisateur en fait partie
      const session = this.chatSessions.find(s => 
        s.id === sessionId && 
        (s.userId === userId || s.adminId === userId)
      );
      
      if (!session) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Chat session not found or access denied'
        }));
        return;
      }
      
      // Créer le message
      const newMessage = await this.addChatMessage({
        sessionId,
        userId,
        message,
        isRead: false
      });
      
      // Déterminer le destinataire (admin ou client)
      const recipientId = userId === session.userId ? session.adminId : session.userId;
      
      // Notifier l'expéditeur que le message a été envoyé
      this.sendMessage(ws, {
        type: 'message_sent',
        message: newMessage
      });
      
      // Envoyer le message au destinataire s'il est connecté
      if (recipientId) {
        this.sendToUser(recipientId, {
          type: 'new_chat_message',
          message: newMessage
        });
      }
      
    } catch (error) {
      console.error('Error handling chat message:', error);
      this.sendMessage(ws, {
        type: 'error',
        message: 'Failed to process chat message'
      });
    }
  }
  
  /**
   * Gère la réception d'un message de ticket
   */
  private async handleTicketMessage(userId: number, data: any, ws: WebSocket) {
    try {
      const { ticketId, message, isInternal } = data;
      
      // Vérifier que le ticket existe
      const ticket = this.tickets.find(t => t.id === ticketId);
      if (!ticket) {
        this.sendMessage(ws, {
          type: 'error',
          message: 'Ticket not found'
        });
        return;
      }
      
      // Vérifier les autorisations (client peut voir seulement ses tickets)
      const isAdmin = data.userRole === 'admin' || data.userRole === 'mid_admin';
      const hasAccess = ticket.userId === userId || isAdmin;
      
      if (!hasAccess) {
        this.sendMessage(ws, {
          type: 'error',
          message: 'Access denied to this ticket'
        });
        return;
      }
      
      // Les messages internes sont réservés aux admins
      if (isInternal && !isAdmin) {
        this.sendMessage(ws, {
          type: 'error',
          message: 'Not authorized to send internal messages'
        });
        return;
      }
      
      // Créer le message
      const newMessage = await this.addTicketMessage({
        ticketId,
        userId,
        message,
        isInternal: !!isInternal
      });
      
      // Notifier l'expéditeur
      this.sendMessage(ws, {
        type: 'message_sent',
        message: newMessage
      });
      
      // Notifier les autres personnes concernées (client ou admin assigné)
      if (isInternal) {
        // Messages internes seulement aux autres admins
        if (ticket.assignedTo && ticket.assignedTo !== userId) {
          this.sendToUser(ticket.assignedTo, {
            type: 'new_ticket_message',
            message: newMessage
          });
        }
      } else {
        // Messages normaux au client et à l'admin assigné
        if (userId !== ticket.userId) {
          this.sendToUser(ticket.userId, {
            type: 'new_ticket_message',
            message: newMessage
          });
        }
        
        if (ticket.assignedTo && ticket.assignedTo !== userId) {
          this.sendToUser(ticket.assignedTo, {
            type: 'new_ticket_message',
            message: newMessage
          });
        }
      }
      
      // Mettre à jour le statut du ticket si nécessaire
      if (ticket.status === 'closed') {
        await this.updateTicketStatus(ticketId, 'reopened');
      } else if (userId === ticket.userId && ticket.status === 'pending') {
        await this.updateTicketStatus(ticketId, 'open');
      } else if (isAdmin && userId !== ticket.userId && ticket.status === 'open') {
        await this.updateTicketStatus(ticketId, 'pending');
      }
      
    } catch (error) {
      console.error('Error handling ticket message:', error);
      this.sendMessage(ws, {
        type: 'error',
        message: 'Failed to process ticket message'
      });
    }
  }
  
  /**
   * Notifie les utilisateurs de changements dans un ticket
   */
  private notifyTicketUpdated(ticket: SupportTicket) {
    // Notifier le client
    this.sendToUser(ticket.userId, {
      type: 'ticket_updated',
      ticket
    });
    
    // Notifier l'admin assigné
    if (ticket.assignedTo) {
      this.sendToUser(ticket.assignedTo, {
        type: 'ticket_updated',
        ticket
      });
    }
  }
  
  /**
   * Notifie les utilisateurs de changements dans une session de chat
   */
  private notifyChatUpdated(session: ChatSession) {
    // Notifier le client
    this.sendToUser(session.userId, {
      type: 'chat_updated',
      session
    });
    
    // Notifier l'admin
    if (session.adminId) {
      this.sendToUser(session.adminId, {
        type: 'chat_updated',
        session
      });
    }
  }
  
  // ----------------------- MÉTHODES DE GESTION DES TICKETS -----------------------
  
  /**
   * Récupère tous les tickets, filtré par statut si spécifié
   */
  async getTickets(status?: string): Promise<SupportTicket[]> {
    if (status) {
      return this.tickets.filter(ticket => ticket.status === status);
    }
    return [...this.tickets];
  }
  
  /**
   * Récupère un ticket par son ID
   */
  async getTicketById(id: number): Promise<SupportTicket | undefined> {
    return this.tickets.find(ticket => ticket.id === id);
  }
  
  /**
   * Récupère les tickets d'un utilisateur
   */
  async getTicketsByUserId(userId: number): Promise<SupportTicket[]> {
    return this.tickets.filter(ticket => ticket.userId === userId);
  }
  
  /**
   * Récupère les tickets assignés à un admin
   */
  async getTicketsByAssignedTo(adminId: number): Promise<SupportTicket[]> {
    return this.tickets.filter(ticket => ticket.assignedTo === adminId);
  }
  
  /**
   * Crée un nouveau ticket
   */
  async createTicket(ticketData: InsertTicket): Promise<SupportTicket> {
    const newTicket: SupportTicket = {
      id: this.nextId.ticket++,
      ...ticketData,
      status: 'open',
      createdAt: new Date(),
      updatedAt: new Date(),
      closedAt: null,
      assignedTo: ticketData.assignedTo || null
    };
    
    this.tickets.push(newTicket);
    
    // Notifier les admins (à implémenter avec WebSockets)
    
    return newTicket;
  }
  
  /**
   * Met à jour le statut d'un ticket
   */
  async updateTicketStatus(id: number, status: string, adminId?: number): Promise<SupportTicket | undefined> {
    const index = this.tickets.findIndex(ticket => ticket.id === id);
    if (index === -1) return undefined;
    
    const updatedTicket = { ...this.tickets[index], status, updatedAt: new Date() };
    
    // Mise à jour de l'assignation si fournie
    if (adminId) {
      updatedTicket.assignedTo = adminId;
    }
    
    // Mettre à jour la date de fermeture si applicable
    if (status === 'closed') {
      updatedTicket.closedAt = new Date();
    }
    
    this.tickets[index] = updatedTicket;
    
    // Notifier les parties concernées
    this.notifyTicketUpdated(updatedTicket);
    
    return updatedTicket;
  }
  
  /**
   * Assigne un ticket à un admin
   */
  async assignTicket(id: number, adminId: number): Promise<SupportTicket | undefined> {
    const index = this.tickets.findIndex(ticket => ticket.id === id);
    if (index === -1) return undefined;
    
    const updatedTicket = { 
      ...this.tickets[index], 
      assignedTo: adminId,
      updatedAt: new Date()
    };
    
    this.tickets[index] = updatedTicket;
    
    // Notifier les parties concernées
    this.notifyTicketUpdated(updatedTicket);
    
    return updatedTicket;
  }
  
  /**
   * Récupère les messages d'un ticket
   */
  async getTicketMessages(ticketId: number): Promise<TicketMessage[]> {
    return this.ticketMessages
      .filter(msg => msg.ticketId === ticketId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  
  /**
   * Ajoute un message à un ticket
   */
  async addTicketMessage(messageData: InsertTicketMessage): Promise<TicketMessage> {
    const newMessage: TicketMessage = {
      id: this.nextId.ticketMessage++,
      ...messageData,
      createdAt: new Date()
    };
    
    this.ticketMessages.push(newMessage);
    return newMessage;
  }
  
  /**
   * Récupère les messages internes d'un ticket (visibles uniquement par le staff)
   */
  async getInternalMessages(ticketId: number): Promise<TicketMessage[]> {
    return this.ticketMessages
      .filter(msg => msg.ticketId === ticketId && msg.isInternal)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  
  // ----------------------- MÉTHODES DE GESTION DU CHAT -----------------------
  
  /**
   * Récupère toutes les sessions de chat, filtrées par statut si spécifié
   */
  async getChatSessions(isActive?: boolean): Promise<ChatSession[]> {
    if (isActive !== undefined) {
      return this.chatSessions.filter(session => session.isActive === isActive);
    }
    return [...this.chatSessions];
  }
  
  /**
   * Récupère les sessions de chat d'un utilisateur
   */
  async getChatSessionsByUserId(userId: number, isActive?: boolean): Promise<ChatSession[]> {
    let sessions = this.chatSessions.filter(session => session.userId === userId);
    
    if (isActive !== undefined) {
      sessions = sessions.filter(session => session.isActive === isActive);
    }
    
    return sessions;
  }
  
  /**
   * Récupère les sessions de chat assignées à un admin
   */
  async getChatSessionsForAdmin(adminId: number, isActive?: boolean): Promise<ChatSession[]> {
    let sessions = this.chatSessions.filter(session => session.adminId === adminId);
    
    if (isActive !== undefined) {
      sessions = sessions.filter(session => session.isActive === isActive);
    }
    
    return sessions;
  }
  
  /**
   * Récupère une session de chat par son ID
   */
  async getChatSessionById(id: number): Promise<ChatSession | undefined> {
    return this.chatSessions.find(session => session.id === id);
  }
  
  /**
   * Crée une nouvelle session de chat
   */
  async createChatSession(sessionData: InsertChatSession): Promise<ChatSession> {
    const newSession: ChatSession = {
      id: this.nextId.chatSession++,
      ...sessionData,
      startedAt: new Date(),
      endedAt: null,
      isActive: true
    };
    
    this.chatSessions.push(newSession);
    
    // Notifier l'admin si assigné
    if (newSession.adminId) {
      this.sendToUser(newSession.adminId, {
        type: 'new_chat_session',
        session: newSession
      });
    }
    
    return newSession;
  }
  
  /**
   * Termine une session de chat
   */
  async endChatSession(id: number): Promise<ChatSession | undefined> {
    const index = this.chatSessions.findIndex(session => session.id === id);
    if (index === -1) return undefined;
    
    const updatedSession = { 
      ...this.chatSessions[index], 
      isActive: false,
      endedAt: new Date()
    };
    
    this.chatSessions[index] = updatedSession;
    
    // Notifier les parties concernées
    this.notifyChatUpdated(updatedSession);
    
    return updatedSession;
  }
  
  /**
   * Assigne une session de chat à un admin
   */
  async assignChatToAdmin(id: number, adminId: number): Promise<ChatSession | undefined> {
    const index = this.chatSessions.findIndex(session => session.id === id);
    if (index === -1) return undefined;
    
    const updatedSession = { 
      ...this.chatSessions[index], 
      adminId
    };
    
    this.chatSessions[index] = updatedSession;
    
    // Notifier les parties concernées
    this.notifyChatUpdated(updatedSession);
    
    // Notifier le nouvel admin
    this.sendToUser(adminId, {
      type: 'chat_assigned',
      session: updatedSession
    });
    
    return updatedSession;
  }
  
  /**
   * Récupère les messages d'une session de chat
   */
  async getChatMessages(sessionId: number): Promise<ChatMessage[]> {
    return this.chatMessages
      .filter(msg => msg.sessionId === sessionId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  
  /**
   * Ajoute un message à une session de chat
   */
  async addChatMessage(messageData: InsertChatMessage): Promise<ChatMessage> {
    const newMessage: ChatMessage = {
      id: this.nextId.chatMessage++,
      ...messageData,
      createdAt: new Date()
    };
    
    this.chatMessages.push(newMessage);
    return newMessage;
  }
  
  /**
   * Marque les messages d'une session comme lus pour un utilisateur
   */
  async markChatMessagesAsRead(sessionId: number, userId: number): Promise<number> {
    let count = 0;
    
    for (let i = 0; i < this.chatMessages.length; i++) {
      const message = this.chatMessages[i];
      if (message.sessionId === sessionId && message.userId !== userId && !message.isRead) {
        this.chatMessages[i] = { ...message, isRead: true };
        count++;
      }
    }
    
    return count;
  }
  
  /**
   * Compte les messages non lus dans une session pour un utilisateur
   */
  async getUnreadMessageCount(sessionId: number, userId: number): Promise<number> {
    return this.chatMessages.filter(
      msg => msg.sessionId === sessionId && msg.userId !== userId && !msg.isRead
    ).length;
  }
}

// Exporter une instance unique
export const supportService = new SupportService();