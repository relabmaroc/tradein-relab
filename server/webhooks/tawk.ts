/**
 * Webhook handler pour les événements Tawk.to
 * 
 * Ce module gère les webhooks envoyés par Tawk.to tels que:
 * - Conversation commencée
 * - Message reçu
 * - Conversation terminée
 * - Agent connecté/déconnecté
 * - etc.
 */

import { Request, Response, Router } from 'express';
import { createLogger } from '../utils/logger';
import { notificationService } from '../notification-service';
import { SupportChatService } from '../support-service';

const logger = createLogger("tawk-webhook");

// Types pour les événements Tawk.to
interface TawkBaseEvent {
  event: string;
  propertyId: string;
  widgetId: string;
}

interface TawkChatEvent extends TawkBaseEvent {
  chatId: string;
  visitor?: {
    name: string;
    email?: string;
    browserName?: string;
    countryCode?: string;
    ip?: string;
  };
  ticketId?: string;
}

interface TawkMessageEvent extends TawkChatEvent {
  message: {
    text: string;
    timestamp: number;
    isAgent: boolean;
    agentName?: string;
  };
}

const router = Router();

/**
 * Middleware pour vérifier la signature du webhook Tawk.to
 * Note: Tawk.to ne fournit pas de signature de sécurité par défaut,
 * donc cette fonction est préparée pour l'avenir ou pour une 
 * implémentation personnalisée.
 */
function verifyTawkSignature(req: Request, res: Response, next: Function) {
  // Pour une implémentation future de vérification de signature
  // const signature = req.headers['x-tawk-signature'] as string;
  // if (!signature || !isValidSignature(signature, req.body)) {
  //   return res.status(401).json({ error: 'Invalid signature' });
  // }
  
  // Actuellement, nous acceptons toutes les requêtes
  next();
}

/**
 * Route principale pour les webhooks Tawk.to 
 */
router.post('/tawk', verifyTawkSignature, async (req: Request, res: Response) => {
  try {
    const eventData = req.body;
    
    // Journaliser toutes les données reçues
    logger.info(`Webhook Tawk.to reçu: ${JSON.stringify(eventData)}`);
    console.log("Webhook Tawk.to reçu:", eventData); // Log pour faciliter le debug
    
    // Traiter différents types d'événements
    switch(eventData.event) {
      case 'chat:start':
        handleChatStart(eventData);
        break;
      case 'chat:message':
        handleChatMessage(eventData);
        break;
      case 'chat:end':
        handleChatEnd(eventData);
        break;
      case 'ticket:create':
        handleTicketCreate(eventData);
        break;
      default:
        logger.info(`Événement Tawk.to non géré: ${eventData.event}`);
    }
    
    // Répondre avec succès
    return res.status(200).json({ 
      success: true,
      message: 'Webhook received successfully'
    });
  } catch (error) {
    logger.error(`Erreur dans le webhook Tawk.to: ${error}`);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Gestionnaires d'événements individuels

async function handleChatStart(data: TawkChatEvent) {
  const { chatId, visitor } = data;
  logger.info(`Nouvelle conversation commencée: ${chatId}`);
  logger.info(`Visiteur: ${visitor?.name || 'Anonyme'} (${visitor?.email || 'Email non fourni'})`);
  logger.info(`Pays: ${visitor?.countryCode || 'Inconnu'}, Navigateur: ${visitor?.browserName || 'Inconnu'}`);
  
  try {
    // Créer une session de chat dans notre système
    // Note: supportService.createChatSession est une méthode fictive, utiliser l'équivalent réel
    // supportService.createChatSession({
    //   externalId: chatId,
    //   visitorName: visitor?.name || 'Anonyme',
    //   visitorEmail: visitor?.email,
    //   country: visitor?.countryCode,
    //   browser: visitor?.browserName,
    //   startTime: new Date()
    // });
    
    // Pour que ça fonctionne avec la base de données, on doit fournir un userId
    // Obtenir les IDs des administrateurs (dans un cas réel)
    // const admins = await storage.getUsersByRole('admin');
    
    // Pour l'instant, utilisons un ID fictif mais valide (1 = admin dans notre système)
    const adminUserId = 1;
    
    // Créer une notification pour l'administrateur
    console.log("Création d'une notification de chat pour l'administrateur");
    
    try {
      await notificationService.createNotification({
        userId: adminUserId,
        type: 'chat_start',
        title: 'Nouvelle conversation',
        message: `Chat démarré par ${visitor?.name || 'Anonyme'} (${visitor?.email || 'Email non fourni'})`,
        iconName: 'message-circle'
      });
      console.log("Notification créée avec succès");
    } catch (notifError) {
      console.error("Erreur lors de la création de la notification:", notifError);
    }
  } catch (error) {
    logger.error(`Erreur lors du traitement de chat:start: ${error}`);
  }
}

async function handleChatMessage(data: TawkMessageEvent) {
  const { chatId, message, visitor } = data;
  const sender = message.isAgent ? `Agent: ${message.agentName || 'Agent'}` : 'Visiteur';
  
  logger.info(`Message dans conversation ${chatId}`);
  logger.info(`${sender}: ${message.text}`);
  
  try {
    // Enregistrer le message dans notre système
    // Note: supportService.addChatMessage est une méthode fictive, utiliser l'équivalent réel
    // supportService.addChatMessage({
    //   chatId,
    //   sender: message.isAgent ? 'agent' : 'visitor',
    //   senderName: message.isAgent ? message.agentName : visitor?.name,
    //   message: message.text,
    //   timestamp: new Date(message.timestamp)
    // });
    
    // Si c'est un message client (non agent) et qu'il contient des mots-clés importants
    // créer une alerte ou notification
    if (!message.isAgent) {
      const urgentKeywords = ['urgent', 'problème', 'remboursement', 'erreur', 'bug', 'cassé'];
      const containsUrgentKeyword = urgentKeywords.some(keyword => 
        message.text.toLowerCase().includes(keyword.toLowerCase())
      );
      
      if (containsUrgentKeyword) {
        // Pour l'instant, utilisons un ID fictif mais valide (1 = admin dans notre système)
        const adminUserId = 1;
        
        try {
          await notificationService.createNotification({
            userId: adminUserId,
            type: 'chat_urgent',
            title: 'Message urgent dans le chat',
            message: `${visitor?.name || 'Un visiteur'} a mentionné: "${message.text.substring(0, 50)}${message.text.length > 50 ? '...' : ''}"`,
            iconName: 'alert-circle',
            priority: 'high'
          });
          console.log("Notification urgente créée avec succès");
        } catch (notifError) {
          console.error("Erreur lors de la création de la notification urgente:", notifError);
        }
      }
    }
  } catch (error) {
    logger.error(`Erreur lors du traitement de chat:message: ${error}`);
  }
}

async function handleChatEnd(data: TawkChatEvent) {
  const { chatId, visitor } = data;
  logger.info(`Conversation terminée: ${chatId}`);
  
  try {
    // Marquer la session comme terminée dans notre système
    // Note: supportService.closeChatSession est une méthode fictive, utiliser l'équivalent réel
    // supportService.closeChatSession(chatId, {
    //   endTime: new Date()
    // });
    
    // Créer un résumé de la conversation (pourrait être fait avec l'IA ou manuellement)
    // supportService.createChatSummary(chatId);
    
    // Optionnel: Notification de fin de session pour analyser la qualité du support plus tard
    // Pour l'instant, utilisons un ID fictif mais valide (1 = admin dans notre système)
    const adminUserId = 1;
    
    try {
      await notificationService.createNotification({
        userId: adminUserId,
        type: 'chat_end',
        title: 'Conversation terminée',
        message: `Chat avec ${visitor?.name || 'Anonyme'} terminé`,
        iconName: 'check-circle'
      });
      console.log("Notification de fin de chat créée avec succès");
    } catch (notifError) {
      console.error("Erreur lors de la création de la notification de fin:", notifError);
    }
  } catch (error) {
    logger.error(`Erreur lors du traitement de chat:end: ${error}`);
  }
}

async function handleTicketCreate(data: TawkChatEvent) {
  const { ticketId, visitor, chatId } = data;
  logger.info(`Nouveau ticket créé: ${ticketId}`);
  logger.info(`Par: ${visitor?.name || 'Anonyme'}`);
  
  try {
    // Créer un ticket dans notre système de support interne
    // Note: pour l'instant nous ignorons la création réelle de ticket
    // car cela nécessite une intégration plus profonde avec les schémas existants
    
    // En attendant, nous créons une notification
    // Pour l'instant, utilisons un ID fictif mais valide (1 = admin dans notre système)
    const adminUserId = 1;
    
    try {
      await notificationService.createNotification({
        userId: adminUserId,
        type: 'ticket_create',
        title: 'Nouveau ticket de support',
        message: `Ticket créé par ${visitor?.name || 'Anonyme'}${chatId ? ' depuis le chat' : ''}`,
        iconName: 'ticket',
        priority: 'medium'
      });
      console.log("Notification de ticket créée avec succès");
    } catch (notifError) {
      console.error("Erreur lors de la création de la notification de ticket:", notifError);
    }
  } catch (error) {
    logger.error(`Erreur lors du traitement de ticket:create: ${error}`);
  }
}

export const tawkWebhookRouter = router;