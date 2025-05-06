import { Router, Request, Response } from 'express';
import { SupportChatService } from './support-service';

// Type pour les routes d'authentification
declare global {
  namespace Express {
    interface Request {
      user?: any;
      isAuthenticated(): boolean;
    }
  }
}

export function setupSupportRoutes(app: any, supportChatService: SupportChatService) {
  const router = Router();

  // Middleware d'authentification pour les routes de support
  const authenticate = (req: Request, res: Response, next: Function) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: 'Non authentifié' });
    }
    next();
  };

  // Middleware d'autorisation pour les routes admin
  const authorizeAdmin = (req: Request, res: Response, next: Function) => {
    if (!req.isAuthenticated() || (req.user?.role !== 'admin' && req.user?.role !== 'mid_admin')) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }
    next();
  };

  // Routes pour les notifications
  router.get('/notifications', authenticate, async (req: Request, res: Response) => {
    try {
      // Pour la démo, nous générons des notifications factices
      // Dans une implémentation réelle, nous utiliserions la BDD
      const userId = req.user.id;
      
      // Générer des notifications factices pour tester
      const notifications = [
        {
          id: 1,
          userId: userId,
          type: 'chat_message',
          title: 'Nouveau message',
          message: 'Vous avez reçu un nouveau message dans le chat de support',
          iconName: 'message-circle',
          priority: 'normal',
          read: false,
          createdAt: new Date(Date.now() - 1000 * 60 * 5)
        },
        {
          id: 2,
          userId: userId,
          type: 'ticket_update',
          title: 'Ticket mis à jour',
          message: 'Votre ticket #1234 a été mis à jour par notre équipe',
          iconName: 'ticket',
          priority: 'low',
          read: true,
          createdAt: new Date(Date.now() - 1000 * 60 * 60)
        },
        {
          id: 3,
          userId: userId,
          type: 'urgent',
          title: 'Message urgent',
          message: 'Action requise concernant votre reprise d\'appareil',
          iconName: 'alert-circle',
          priority: 'high',
          read: false,
          createdAt: new Date(Date.now() - 1000 * 60 * 120)
        }
      ];
      
      res.status(200).json(notifications);
    } catch (error) {
      console.error('Erreur lors de la récupération des notifications:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  // Route pour obtenir le nombre de notifications non lues
  router.get('/notifications/unread', authenticate, async (req: Request, res: Response) => {
    try {
      // Pour la démo, nous générons un nombre aléatoire
      // Dans une implémentation réelle, nous consulterions la BDD
      const count = Math.floor(Math.random() * 5);
      
      res.status(200).json({ count });
    } catch (error) {
      console.error('Erreur lors de la récupération des notifications non lues:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  // Route pour marquer une notification comme lue
  router.patch('/notifications/:id/read', authenticate, async (req: Request, res: Response) => {
    try {
      const notificationId = parseInt(req.params.id);
      
      // Dans une implémentation réelle, nous mettrions à jour la BDD
      console.log(`Notification ${notificationId} marquée comme lue par l'utilisateur ${req.user.id}`);
      
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la notification:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  // Route pour marquer toutes les notifications comme lues
  router.post('/notifications/read-all', authenticate, async (req: Request, res: Response) => {
    try {
      // Dans une implémentation réelle, nous mettrions à jour la BDD
      console.log(`Toutes les notifications de l'utilisateur ${req.user.id} marquées comme lues`);
      
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Erreur lors de la mise à jour des notifications:', error);
      res.status(500).json({ message: 'Erreur serveur' });
    }
  });

  // Enregistrer les routes
  app.use('/api', router);

  return router;
}