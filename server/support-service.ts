import { WebSocketServer, WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { IncomingMessage } from 'http';
import { parse } from 'url';
import { storage } from './storage';

// Types pour le chat
interface ChatMessage {
  id: string;
  userId: number;
  sender: 'user' | 'agent';
  senderName: string;
  message: string;
  timestamp: Date;
  attachments?: {
    type: string;
    url: string;
    name: string;
  }[];
}

interface WebSocketWithInfo extends WebSocket {
  userId?: number;
  isAgent?: boolean;
  sessionId?: string;
}

// Classe pour gérer le service de chat
export class SupportChatService {
  private wss: WebSocketServer;
  private clients: Map<number, WebSocketWithInfo> = new Map();
  private agents: Map<number, WebSocketWithInfo> = new Map();
  private sessions: Map<string, Set<WebSocketWithInfo>> = new Map();
  
  constructor(server: any) {
    // Initialisation du serveur WebSocket sur le chemin /ws/support
    console.log("Initialisation du WebSocket sur le chemin /ws/support");
    this.wss = new WebSocketServer({ 
      server, 
      path: '/ws/support',
      // Accepter les connexions de n'importe quelle origine (CORS)
      verifyClient: (info, cb) => {
        // Vérifier l'origine si nécessaire
        console.log("Vérification client WebSocket:", {
          origin: info.origin,
          secure: info.secure,
          req: {
            url: info.req.url,
            headers: info.req.headers
          }
        });
        
        // Accepter toutes les connexions
        cb(true);
      }
    });
    
    console.log("WebSocketServer créé, nombre de clients:", this.wss.clients.size);
    
    this.init();
  }
  
  private init() {
    // Gestion des connexions
    this.wss.on('connection', async (ws: WebSocketWithInfo, req: IncomingMessage) => {
      try {
        console.log('Nouvelle connexion WebSocket');
        
        // Analyser les paramètres d'URL et l'URL complète pour débogage
        console.log('Connexion WebSocket - URL brute:', req.url);
        
        const { query } = parse(req.url || '', true);
        console.log('Connexion WebSocket - Query params:', query);
        
        const userId = query.userId ? parseInt(query.userId as string, 10) : undefined;
        const isAgent = query.isAgent === 'true';
        const isGuest = query.isGuest === 'true';
        
        console.log('Connexion WebSocket - Paramètres analysés:', { userId, isAgent, isGuest });
        
        // Si aucun userId n'est fourni, fermer la connexion
        if (!userId) {
          console.error('Connexion WebSocket refusée: userId manquant');
          ws.close(1008, 'userId manquant');
          return;
        }
        
        // Utilisateur invité ou utilisateur authentifié
        let user = null;
        
        if (isGuest) {
          console.log(`Acceptation d'une connexion invité avec ID: ${userId}`);
          // Créer un objet utilisateur temporaire pour les invités
          user = {
            id: userId,
            username: 'Invité',
            role: 'guest'
          };
        } else {
          // Récupérer l'utilisateur authentifié
          user = await storage.getUser(userId);
          if (!user) {
            console.error(`Connexion WebSocket refusée: utilisateur ${userId} non trouvé`);
            ws.close(1008, 'Utilisateur non trouvé');
            return;
          }
        }
        
        // Ajouter les informations à l'objet WebSocket
        ws.userId = userId;
        ws.isAgent = isAgent || user.role === 'admin' || user.role === 'mid_admin';
        
        // Enregistrer le client
        if (ws.isAgent) {
          this.agents.set(userId, ws);
          console.log(`Agent ${userId} connecté`);
        } else {
          this.clients.set(userId, ws);
          console.log(`Client ${userId} connecté`);
          
          // Créer ou rejoindre une session
          const sessionId = await this.getOrCreateSessionForUser(userId);
          ws.sessionId = sessionId;
          
          if (!this.sessions.has(sessionId)) {
            this.sessions.set(sessionId, new Set());
          }
          this.sessions.get(sessionId)?.add(ws);
          
          // Informer le client qu'il est connecté
          ws.send(JSON.stringify({
            type: 'connection_established',
            sessionId,
            userId,
            timestamp: new Date()
          }));
          
          // Envoyer un message d'accueil
          setTimeout(() => {
            this.sendSystemMessage(sessionId, 
              "Bienvenue dans notre chat de support. Un agent vous assistera dès que possible. " + 
              "Comment pouvons-nous vous aider aujourd'hui ?");
          }, 1000);
        }
        
        // Gestion des messages
        ws.on('message', (data: Buffer) => {
          try {
            const parsedData = JSON.parse(data.toString());
            
            if (parsedData.type === 'chat_message') {
              this.handleChatMessage(ws, parsedData);
            } else if (parsedData.type === 'typing_indicator') {
              this.handleTypingIndicator(ws, parsedData.isTyping);
            }
          } catch (error) {
            console.error('Erreur de traitement du message:', error);
          }
        });
        
        // Gestion de la déconnexion
        ws.on('close', () => {
          console.log(`Utilisateur ${userId} déconnecté`);
          
          if (ws.isAgent) {
            this.agents.delete(userId);
          } else {
            this.clients.delete(userId);
            
            // Retirer de la session
            if (ws.sessionId && this.sessions.has(ws.sessionId)) {
              this.sessions.get(ws.sessionId)?.delete(ws);
              
              // Si la session est vide, la supprimer
              if (this.sessions.get(ws.sessionId)?.size === 0) {
                this.sessions.delete(ws.sessionId);
              }
            }
          }
        });
      } catch (error) {
        console.error('Erreur de gestion de connexion WebSocket:', error);
        ws.close(1011, 'Erreur interne du serveur');
      }
    });
  }
  
  // Gestion des messages de chat
  private async handleChatMessage(ws: WebSocketWithInfo, data: any) {
    const { message, userId } = data;
    
    if (!ws.userId || !message) return;
    
    let user;
    // Vérifier si c'est un invité (ID 9999)
    if (ws.userId === 9999) {
      user = {
        id: ws.userId,
        username: 'Invité',
        role: 'guest'
      };
    } else {
      user = await storage.getUser(ws.userId);
      if (!user) return;
    }
    
    const sessionId = ws.sessionId || await this.getOrCreateSessionForUser(ws.userId);
    ws.sessionId = sessionId;
    
    // Construire le message
    const chatMessage: ChatMessage = {
      id: uuidv4(),
      userId: ws.userId,
      sender: ws.isAgent ? 'agent' : 'user',
      senderName: user.username,
      message,
      timestamp: new Date(),
      attachments: data.attachments
    };
    
    // Enregistrer le message en base de données (pour une implémentation réelle)
    // await storage.saveChatMessage(chatMessage);
    
    // Diffuser le message à tous les clients de la session
    this.broadcastToSession(sessionId, {
      type: 'chat_message',
      ...chatMessage
    });
    
    // Si c'est un message d'utilisateur (non agent), l'envoyer à Slack
    if (!ws.isAgent) {
      try {
        // Importer le service Slack
        const { slackService } = await import('./slack-service');
        
        // Créer un identifiant de thread Slack basé sur la session
        const threadKey = `session_${sessionId}`;
        
        // Envoyer à Slack et stocker le timestamp pour les réponses
        const slackMessage = `*Message de support de ${user.username}* (Session ID: ${sessionId}):\n\n${message}`;
        
        // Vérifier si nous avons déjà un thread pour cette session
        let threadTs = await storage.getSlackThreadTs(sessionId);
        
        if (threadTs) {
          // Répondre dans le thread existant
          await slackService.replyToMessage(threadTs, slackMessage);
        } else {
          // Créer un nouveau thread
          threadTs = await slackService.sendSupportMessage(
            user.id,
            user.username,
            `Support chat - ${user.username}`,
            message
          );
          
          // Si nous avons un timestamp, l'enregistrer pour les futures réponses
          if (threadTs) {
            await storage.saveSlackThreadTs(sessionId, threadTs);
          }
        }
        
        console.log(`Message envoyé à Slack pour la session ${sessionId}`);
      } catch (error) {
        console.error("Erreur lors de l'envoi du message à Slack:", error);
      }
      
      // Simuler un agent qui tape... (pour le mode de démonstration)
      setTimeout(() => {
        this.broadcastToSession(sessionId, {
          type: 'typing_indicator',
          isTyping: true,
          sender: 'agent'
        });
      }, 2000);
      
      // Simuler une réponse d'agent (uniquement pour le mode de démonstration)
      // Dans une implémentation réelle, cela viendrait de Slack
      setTimeout(() => {
        this.sendAgentResponse(sessionId);
      }, 5000);
    }
  }
  
  // Gestion des indicateurs de frappe
  private handleTypingIndicator(ws: WebSocketWithInfo, isTyping: boolean) {
    if (!ws.sessionId) return;
    
    this.broadcastToSession(ws.sessionId, {
      type: 'typing_indicator',
      isTyping,
      sender: ws.isAgent ? 'agent' : 'user'
    });
  }
  
  // Récupérer ou créer une session pour un utilisateur
  private async getOrCreateSessionForUser(userId: number): Promise<string> {
    // Dans une implémentation réelle, on vérifierait s'il existe une session active
    // et on la récupèrerait depuis la BDD
    
    // Pour la démo, on crée simplement une nouvelle session
    return `session-${userId}-${Date.now()}`;
  }
  
  // Diffusion à tous les clients d'une session
  private broadcastToSession(sessionId: string, data: any) {
    const sessionClients = this.sessions.get(sessionId);
    if (!sessionClients) return;
    
    const message = JSON.stringify(data);
    
    sessionClients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
    
    // Diffuser aussi aux agents (dans une vraie implémentation, 
    // on diffuserait aux agents assignés à cette session)
    this.agents.forEach(agent => {
      if (agent.readyState === WebSocket.OPEN) {
        agent.send(message);
      }
    });
  }
  
  // Envoyer un message système (à utiliser pour les notifications et informations)
  private sendSystemMessage(sessionId: string, text: string) {
    this.broadcastToSession(sessionId, {
      type: 'chat_message',
      id: `system-${Date.now()}`,
      userId: 0,
      sender: 'agent',
      senderName: 'Support',
      message: text,
      timestamp: new Date()
    });
  }
  
  // Simuler la réponse d'un agent (pour la démo)
  private sendAgentResponse(sessionId: string) {
    const responses = [
      "Merci pour votre message. Comment puis-je vous aider aujourd'hui ?",
      "Je comprends votre question. Permettez-moi de vérifier cela pour vous.",
      "Bien sûr, je serai heureux de vous aider avec cela.",
      "Pourriez-vous me donner plus de détails sur votre problème ?",
      "J'ai bien compris votre demande. Donnez-moi un instant pour consulter les informations nécessaires."
    ];
    
    const randomResponse = responses[Math.floor(Math.random() * responses.length)];
    
    this.broadcastToSession(sessionId, {
      type: 'chat_message',
      id: `agent-${Date.now()}`,
      userId: 999, // ID fictif pour l'agent
      sender: 'agent',
      senderName: 'Support',
      message: randomResponse,
      timestamp: new Date()
    });
  }
}