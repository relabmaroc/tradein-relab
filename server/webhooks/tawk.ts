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

function handleChatStart(data: TawkChatEvent) {
  const { chatId, visitor } = data;
  logger.info(`Nouvelle conversation commencée: ${chatId}`);
  logger.info(`Visiteur: ${visitor?.name || 'Anonyme'} (${visitor?.email || 'Email non fourni'})`);
  logger.info(`Pays: ${visitor?.countryCode || 'Inconnu'}, Navigateur: ${visitor?.browserName || 'Inconnu'}`);
  
  // Ici vous pourriez:
  // - Enregistrer la conversation dans votre BDD
  // - Notifier un agent
  // - Mettre à jour des statistiques
}

function handleChatMessage(data: TawkMessageEvent) {
  const { chatId, message } = data;
  const sender = message.isAgent ? `Agent: ${message.agentName || 'Agent'}` : 'Visiteur';
  
  logger.info(`Message dans conversation ${chatId}`);
  logger.info(`${sender}: ${message.text}`);
  
  // Ici vous pourriez:
  // - Enregistrer le message dans votre BDD
  // - Analyser le contenu pour détection de mots-clés
  // - Déclencher des alertes sur certains contenus
}

function handleChatEnd(data: TawkChatEvent) {
  const { chatId } = data;
  logger.info(`Conversation terminée: ${chatId}`);
  
  // Ici vous pourriez:
  // - Marquer la conversation comme terminée dans votre BDD
  // - Envoyer un email récapitulatif au client
  // - Mettre à jour des statistiques
}

function handleTicketCreate(data: TawkChatEvent) {
  const { ticketId, visitor } = data;
  logger.info(`Nouveau ticket créé: ${ticketId}`);
  logger.info(`Par: ${visitor?.name || 'Anonyme'}`);
  
  // Ici vous pourriez:
  // - Créer un ticket dans votre système de support
  // - Synchroniser avec d'autres outils (CRM, etc.)
}

export const tawkWebhookRouter = router;