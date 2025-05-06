import { Request, Response, Router } from 'express';
import { supportService } from './support-service';
import { 
  insertTicketSchema, 
  insertTicketMessageSchema,
  insertChatSessionSchema,
  insertChatMessageSchema
} from '../shared/support.schema';
import { z } from 'zod';

/**
 * Middleware d'authentification pour les routes
 */
function isAuthenticated(req: Request, res: Response, next: () => void) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required' });
}

/**
 * Middleware pour vérifier si l'utilisateur est admin
 */
function isAdmin(req: Request, res: Response, next: () => void) {
  if (req.isAuthenticated() && (req.user.role === 'admin' || req.user.role === 'mid_admin')) {
    return next();
  }
  res.status(403).json({ message: 'Unauthorized access' });
}

/**
 * Middleware pour vérifier si l'utilisateur est super admin
 */
function isSuperAdmin(req: Request, res: Response, next: () => void) {
  if (req.isAuthenticated() && req.user.role === 'admin') {
    return next();
  }
  res.status(403).json({ message: 'Unauthorized access - Super admin required' });
}

/**
 * Configuration des routes pour le support et le chat
 */
export function setupSupportRoutes(router: Router) {
  // ---------------------- ROUTES POUR LES TICKETS DE SUPPORT ----------------------
  
  // Récupérer tous les tickets (admin seulement)
  router.get('/support/tickets', isAdmin, async (req: Request, res: Response) => {
    try {
      const status = req.query.status as string | undefined;
      const tickets = await supportService.getTickets(status);
      res.json(tickets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer les tickets d'un utilisateur
  router.get('/support/my-tickets', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const tickets = await supportService.getTicketsByUserId(userId);
      res.json(tickets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer les tickets assignés à un admin
  router.get('/support/assigned-tickets', isAdmin, async (req: Request, res: Response) => {
    try {
      const adminId = req.user!.id;
      const tickets = await supportService.getTicketsByAssignedTo(adminId);
      res.json(tickets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer un ticket par ID
  router.get('/support/tickets/:id', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await supportService.getTicketById(ticketId);
      
      if (!ticket) {
        return res.status(404).json({ message: 'Ticket not found' });
      }
      
      // Vérifier les autorisations (seulement l'utilisateur qui a créé le ticket ou un admin peut y accéder)
      const userId = req.user!.id;
      const isUserTicket = ticket.userId === userId;
      const isAdmin = req.user!.role === 'admin' || req.user!.role === 'mid_admin';
      
      if (!isUserTicket && !isAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      res.json(ticket);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Créer un nouveau ticket
  router.post('/support/tickets', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      
      // Valider les données avec Zod
      const validatedData = insertTicketSchema.parse({
        ...req.body,
        userId
      });
      
      const ticket = await supportService.createTicket(validatedData);
      res.status(201).json(ticket);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });
  
  // Mettre à jour le statut d'un ticket
  router.patch('/support/tickets/:id/status', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const ticketId = parseInt(req.params.id);
      const { status } = req.body;
      
      // Valider le statut
      if (!['open', 'pending', 'closed', 'reopened'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }
      
      // Récupérer le ticket actuel
      const ticket = await supportService.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: 'Ticket not found' });
      }
      
      // Vérifier les autorisations
      const userId = req.user!.id;
      const isUserTicket = ticket.userId === userId;
      const isAdmin = req.user!.role === 'admin' || req.user!.role === 'mid_admin';
      
      // L'utilisateur ne peut que rouvrir son propre ticket
      if (!isAdmin && (!isUserTicket || status !== 'reopened')) {
        return res.status(403).json({ message: 'Not authorized to change ticket status' });
      }
      
      // Mettre à jour le statut
      const adminId = isAdmin ? userId : undefined;
      const updatedTicket = await supportService.updateTicketStatus(ticketId, status, adminId);
      
      res.json(updatedTicket);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Assigner un ticket à un admin
  router.patch('/support/tickets/:id/assign', isAdmin, async (req: Request, res: Response) => {
    try {
      const ticketId = parseInt(req.params.id);
      const adminId = req.user!.id;
      
      const updatedTicket = await supportService.assignTicket(ticketId, adminId);
      
      if (!updatedTicket) {
        return res.status(404).json({ message: 'Ticket not found' });
      }
      
      res.json(updatedTicket);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer les messages d'un ticket
  router.get('/support/tickets/:id/messages', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const ticketId = parseInt(req.params.id);
      
      // Vérifier que le ticket existe
      const ticket = await supportService.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: 'Ticket not found' });
      }
      
      // Vérifier les autorisations
      const userId = req.user!.id;
      const isUserTicket = ticket.userId === userId;
      const isAdmin = req.user!.role === 'admin' || req.user!.role === 'mid_admin';
      
      if (!isUserTicket && !isAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Récupérer les messages
      let messages = await supportService.getTicketMessages(ticketId);
      
      // Filtrer les messages internes si l'utilisateur n'est pas admin
      if (!isAdmin) {
        messages = messages.filter(msg => !msg.isInternal);
      }
      
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Ajouter un message à un ticket
  router.post('/support/tickets/:id/messages', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const ticketId = parseInt(req.params.id);
      const userId = req.user!.id;
      
      // Vérifier que le ticket existe
      const ticket = await supportService.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: 'Ticket not found' });
      }
      
      // Vérifier les autorisations
      const isUserTicket = ticket.userId === userId;
      const isAdmin = req.user!.role === 'admin' || req.user!.role === 'mid_admin';
      
      if (!isUserTicket && !isAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Seuls les admins peuvent poster des messages internes
      if (req.body.isInternal && !isAdmin) {
        return res.status(403).json({ message: 'Only staff can create internal messages' });
      }
      
      // Valider et créer le message
      const validatedData = insertTicketMessageSchema.parse({
        ticketId,
        userId,
        message: req.body.message,
        isInternal: req.body.isInternal || false
      });
      
      const message = await supportService.addTicketMessage(validatedData);
      
      // Mettre à jour le statut du ticket si nécessaire
      if (ticket.status === 'closed') {
        await supportService.updateTicketStatus(ticketId, 'reopened');
      } else if (isUserTicket && ticket.status === 'pending') {
        await supportService.updateTicketStatus(ticketId, 'open');
      } else if (isAdmin && !isUserTicket && ticket.status === 'open') {
        await supportService.updateTicketStatus(ticketId, 'pending');
      }
      
      res.status(201).json(message);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });
  
  // ---------------------- ROUTES POUR LE CHAT EN DIRECT ----------------------
  
  // Récupérer toutes les sessions de chat actives (admin seulement)
  router.get('/chat/sessions', isAdmin, async (req: Request, res: Response) => {
    try {
      const isActive = req.query.active === 'true' ? true : 
                      (req.query.active === 'false' ? false : undefined);
      
      const sessions = await supportService.getChatSessions(isActive);
      res.json(sessions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer les sessions de chat d'un utilisateur
  router.get('/chat/my-sessions', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const isActive = req.query.active === 'true' ? true : 
                      (req.query.active === 'false' ? false : undefined);
      
      const sessions = await supportService.getChatSessionsByUserId(userId, isActive);
      res.json(sessions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer les sessions de chat assignées à un admin
  router.get('/chat/assigned-sessions', isAdmin, async (req: Request, res: Response) => {
    try {
      const adminId = req.user!.id;
      const isActive = req.query.active === 'true' ? true : 
                      (req.query.active === 'false' ? false : undefined);
      
      const sessions = await supportService.getChatSessionsForAdmin(adminId, isActive);
      res.json(sessions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer une session de chat par ID
  router.get('/chat/sessions/:id', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      const session = await supportService.getChatSessionById(sessionId);
      
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      // Vérifier les autorisations
      const userId = req.user!.id;
      const isUserSession = session.userId === userId;
      const isSessionAdmin = session.adminId === userId;
      const isSysAdmin = req.user!.role === 'admin';
      
      if (!isUserSession && !isSessionAdmin && !isSysAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      res.json(session);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Créer une nouvelle session de chat
  router.post('/chat/sessions', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user!.id;
      const userRole = req.user!.role;
      
      console.log('Création session chat - body reçu:', req.body);
      
      // Validation des données avec valeurs par défaut
      const validatedData = insertChatSessionSchema.parse({
        subject: req.body.subject || 'Nouveau chat',
        userId,
        adminId: null, // Initialement, aucun admin n'est assigné
        userRole,
        isActive: true
      });
      
      console.log('Données validées:', validatedData);
      
      const session = await supportService.createChatSession(validatedData);
      console.log('Session créée:', session);
      
      return res.json(session); // Renvoyer un objet JSON valide
    } catch (error: any) {
      console.error('Erreur création session chat:', error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      
      return res.status(500).json({ message: error.message || 'Erreur serveur' });
    }
  });
  
  // Terminer une session de chat
  router.patch('/chat/sessions/:id/end', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      
      // Vérifier que la session existe
      const session = await supportService.getChatSessionById(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      // Vérifier les autorisations
      const userId = req.user!.id;
      const isUserSession = session.userId === userId;
      const isSessionAdmin = session.adminId === userId;
      const isSysAdmin = req.user!.role === 'admin';
      
      if (!isUserSession && !isSessionAdmin && !isSysAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Terminer la session
      const updatedSession = await supportService.endChatSession(sessionId);
      res.json(updatedSession);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Assigner une session de chat à un admin (super admin uniquement)
  router.patch('/chat/sessions/:id/assign/:adminId', isSuperAdmin, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      const adminId = parseInt(req.params.adminId);
      
      const updatedSession = await supportService.assignChatToAdmin(sessionId, adminId);
      
      if (!updatedSession) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      res.json(updatedSession);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer les messages d'une session de chat
  router.get('/chat/sessions/:id/messages', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      
      // Vérifier que la session existe
      const session = await supportService.getChatSessionById(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      // Vérifier les autorisations
      const userId = req.user!.id;
      const isUserSession = session.userId === userId;
      const isSessionAdmin = session.adminId === userId;
      const isSysAdmin = req.user!.role === 'admin';
      
      if (!isUserSession && !isSessionAdmin && !isSysAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Récupérer les messages
      const messages = await supportService.getChatMessages(sessionId);
      
      // Marquer les messages comme lus
      await supportService.markChatMessagesAsRead(sessionId, userId);
      
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Ajouter un message à une session de chat (via API REST)
  router.post('/chat/sessions/:id/messages', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      const userId = req.user!.id;
      
      // Vérifier que la session existe
      const session = await supportService.getChatSessionById(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      // Vérifier les autorisations
      const isUserSession = session.userId === userId;
      const isSessionAdmin = session.adminId === userId;
      
      if (!isUserSession && !isSessionAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Vérifier que la session est active
      if (!session.isActive) {
        return res.status(400).json({ message: 'Chat session is not active' });
      }
      
      // Valider et créer le message
      const validatedData = insertChatMessageSchema.parse({
        sessionId,
        userId,
        message: req.body.message,
        isRead: false
      });
      
      const message = await supportService.addChatMessage(validatedData);
      res.status(201).json(message);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Validation error', errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });
  
  // Marquer les messages d'une session comme lus
  router.post('/chat/sessions/:id/mark-read', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      const userId = req.user!.id;
      
      // Vérifier que la session existe
      const session = await supportService.getChatSessionById(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      // Vérifier les autorisations
      const isUserSession = session.userId === userId;
      const isSessionAdmin = session.adminId === userId;
      
      if (!isUserSession && !isSessionAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Marquer les messages comme lus
      const count = await supportService.markChatMessagesAsRead(sessionId, userId);
      res.json({ markedAsRead: count });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  
  // Récupérer le nombre de messages non lus
  router.get('/chat/sessions/:id/unread', isAuthenticated, async (req: Request, res: Response) => {
    try {
      const sessionId = parseInt(req.params.id);
      const userId = req.user!.id;
      
      // Vérifier que la session existe
      const session = await supportService.getChatSessionById(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found' });
      }
      
      // Vérifier les autorisations
      const isUserSession = session.userId === userId;
      const isSessionAdmin = session.adminId === userId;
      
      if (!isUserSession && !isSessionAdmin) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      // Compter les messages non lus
      const count = await supportService.getUnreadMessageCount(sessionId, userId);
      res.json({ unreadCount: count });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
}