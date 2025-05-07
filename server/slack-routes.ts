import { Router, Request, Response } from "express";
import { slackService } from "./slack-service";
import { storage } from "./storage";

// Stockage en mémoire des messages pour l'historique
interface SupportMessage {
  id: string;
  ts: string; // timestamp Slack
  userId: number;
  username: string;
  subject: string;
  message: string;
  createdAt: string;
  isFromStaff: boolean;
  parentMessageId?: string;
}

// Map pour stocker les messages par utilisateur
const userMessages = new Map<number, SupportMessage[]>();

// Initialiser le routeur
const router = Router();

/**
 * Middleware pour vérifier l'authentification
 */
const checkAuth = (req: Request, res: Response, next: Function) => {
  console.log('Checking auth on support route:', {
    sessionUserId: req.session?.userId,
    sessionUser: req.session?.user ? { id: req.session.user.id, username: req.session.user.username } : null,
    session: req.session ? { id: req.session.id } : null
  });
  
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  next();
};

/**
 * Envoyer un message de support (client -> Slack)
 */
router.post("/message", checkAuth, async (req: Request, res: Response) => {
  try {
    const { subject, message } = req.body;
    const userId = req.session.user.id;
    const username = req.session.user.username;

    if (!subject || !message) {
      return res.status(400).json({ message: "Subject and message are required" });
    }

    // Envoyer le message à Slack
    const ts = await slackService.sendSupportMessage(
      userId,
      username,
      subject,
      message
    );

    if (!ts) {
      return res.status(500).json({ message: "Failed to send message to support team" });
    }

    // Créer un objet message pour l'historique
    const newMessage: SupportMessage = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      ts,
      userId,
      username,
      subject,
      message,
      createdAt: new Date().toISOString(),
      isFromStaff: false,
    };

    // Stocker le message dans l'historique de l'utilisateur
    if (!userMessages.has(userId)) {
      userMessages.set(userId, []);
    }
    userMessages.get(userId)!.push(newMessage);

    // Répondre avec succès
    res.status(200).json({
      success: true,
      message: "Support message sent successfully",
      messageId: newMessage.id,
    });
  } catch (error) {
    console.error("Error sending support message:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * Récupérer l'historique des messages de support pour un utilisateur
 */
router.get("/history", checkAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.session.user.id;
    
    // Vérifier si nous avons besoin de rafraîchir depuis Slack
    const shouldRefreshFromSlack = req.query.refresh === 'true';
    
    console.log(`Getting message history for user ${userId}, refresh=${shouldRefreshFromSlack}`);
    
    // Si demandé ou à intervalles réguliers, récupérer les derniers messages de Slack
    if (shouldRefreshFromSlack) {
      console.log("Force refresh requested, getting messages from Slack");
      await refreshMessagesFromSlack();
      
      // Forcer la récupération de l'historique Slack pour cet utilisateur
      const history = await slackService.getChannelHistory(100);
      console.log(`Direct Slack API response: ${JSON.stringify({
        ok: history?.ok,
        messages_count: history?.messages?.length || 0
      })}`);
      
      if (history && history.messages && history.messages.length > 0) {
        await processSlackMessages(history.messages, userId);
      }
    }
    
    // Récupérer les messages de l'utilisateur
    const messages = userMessages.get(userId) || [];
    console.log(`Found ${messages.length} messages for user ${userId}`);
    
    // Trier par date de création (plus ancien en premier pour ordre chronologique)
    const sortedMessages = [...messages].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    
    res.status(200).json(sortedMessages);
  } catch (error) {
    console.error("Error retrieving support message history:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * Fonction utilitaire pour traiter les messages Slack et les associer aux utilisateurs
 */
async function processSlackMessages(slackMessages: any[], specificUserId?: number) {
  try {
    console.log(`Processing ${slackMessages.length} Slack messages ${specificUserId ? `for user ${specificUserId}` : 'for all users'}`);
    
    let newMessagesCount = 0;
    let processedThreads = new Set();
    
    // Triez les messages par timestamp pour traiter les parents avant les réponses
    const sortedMessages = [...slackMessages].sort((a, b) => {
      const tsA = parseFloat(a.ts || '0');
      const tsB = parseFloat(b.ts || '0');
      return tsA - tsB;
    });
    
    // Structure pour stocker les associations thread_ts -> userId
    const threadToUserMap = new Map();
    
    // Premier passage : construire la carte thread -> userId et identifier les messages originaux
    for (const [userId, messages] of userMessages.entries()) {
      if (specificUserId && userId !== specificUserId) continue;
      
      for (const msg of messages) {
        if (msg.ts) {
          threadToUserMap.set(msg.ts, userId);
        }
      }
    }
    
    console.log(`Built thread map with ${threadToUserMap.size} entries`);
    
    // Ajouter les réponses directes comme messages de support
    // Même si l'utilisateur actif est un utilisateur spécifique (comme manager)
    const currentUserId = specificUserId || 2; // Par défaut, nous utilisons l'ID 2 (manager)
    
    // Deuxième passage : traiter les messages Slack et ajouter des réponses directes
    for (const slackMessage of sortedMessages) {
      // Ignorer les messages système et messages vides
      if (slackMessage.subtype === 'channel_join' || 
          slackMessage.subtype === 'channel_leave' ||
          !slackMessage.text) {
        continue;
      }
      
      // Ignorer les messages du bot lui-même
      if (slackMessage.bot_id) {
        continue;
      }
      
      console.log(`Processing Slack message: ${JSON.stringify({
        ts: slackMessage.ts,
        thread_ts: slackMessage.thread_ts,
        text_preview: slackMessage.text?.substring(0, 30) + '...',
        user: slackMessage.user
      })}`);
      
      // Récupérer les messages de l'utilisateur actuel
      const userMessagesList = userMessages.get(currentUserId) || [];
      
      // Si c'est un message direct de l'équipe de support (sans thread)
      // et que c'est un message d'un utilisateur Slack (pas un bot)
      if (!slackMessage.thread_ts && slackMessage.user && slackMessage.user !== "U08RB5V8CJF") {
        // Vérifier si nous avons déjà ce message
        const existingMessage = userMessagesList.find(msg => msg.ts === slackMessage.ts);
        
        if (!existingMessage) {
          console.log(`Adding new direct support message for user ${currentUserId}`);
          
          const staffMessage: SupportMessage = {
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            ts: slackMessage.ts,
            userId: -1, // ID pour le staff
            username: "Support Team",
            subject: "Support Technique", // Sujet par défaut
            message: slackMessage.text,
            createdAt: new Date(parseFloat(slackMessage.ts) * 1000).toISOString(),
            isFromStaff: true,
            parentMessageId: undefined // Message direct, pas une réponse
          };
          
          userMessagesList.push(staffMessage);
          newMessagesCount++;
        }
      }
      
      // Traitement des réponses dans un thread (code existant)
      if (slackMessage.thread_ts) {
        const threadParentTs = slackMessage.thread_ts;
        const targetUserId = threadToUserMap.get(threadParentTs);
        
        if (targetUserId !== undefined) {
          if (specificUserId && targetUserId !== specificUserId) continue;
          
          const threadUserMessages = userMessages.get(targetUserId) || [];
          const parentMessage = threadUserMessages.find(msg => msg.ts === threadParentTs);
          
          if (parentMessage) {
            // Vérifier si nous avons déjà ce message
            const existingReply = threadUserMessages.find(msg => msg.ts === slackMessage.ts);
            
            if (!existingReply) {
              console.log(`Adding new staff reply to thread ${threadParentTs} for user ${targetUserId}`);
              
              const staffReply: SupportMessage = {
                id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                ts: slackMessage.ts,
                userId: -1, // ID pour le staff
                username: "Support Team",
                subject: parentMessage.subject,
                message: slackMessage.text,
                createdAt: new Date(parseFloat(slackMessage.ts) * 1000).toISOString(),
                isFromStaff: true,
                parentMessageId: parentMessage.id
              };
              
              threadUserMessages.push(staffReply);
              newMessagesCount++;
              
              // Marquer ce thread comme traité
              processedThreads.add(threadParentTs);
            }
          }
        } else {
          console.log(`No parent message found for thread ${threadParentTs}`);
        }
      }
    }
    
    console.log(`Processed Slack messages. Added ${newMessagesCount} new messages.`);
    return newMessagesCount;
  } catch (error) {
    console.error("Error processing Slack messages:", error);
    return 0;
  }
}

/**
 * Fonction pour rafraîchir les messages depuis Slack
 */
async function refreshMessagesFromSlack() {
  try {
    console.log("Début du rafraîchissement des messages depuis Slack...");
    
    // Récupérer l'historique du canal
    console.log("Appel de l'API Slack pour récupérer l'historique du canal...");
    const history = await slackService.getChannelHistory(100);
    
    console.log("Réponse de l'API Slack:", JSON.stringify({
      ok: history?.ok,
      messages_count: history?.messages?.length || 0,
      has_more: history?.has_more
    }));
    
    if (!history || !history.messages) {
      console.log("Aucun message trouvé ou erreur lors de la récupération");
      return;
    }
    
    // Utiliser la nouvelle fonction pour traiter les messages
    await processSlackMessages(history.messages);
  } catch (error) {
    console.error("Error refreshing messages from Slack:", error);
  }
}

/**
 * Route pour recevoir les réponses de Slack (webhook)
 * Note: Cette route sera configurée comme webhook URL dans les Event Subscriptions de Slack
 */
router.post("/slack-webhook", async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    // Vérifier si c'est un challenge de vérification de Slack
    if (payload.challenge) {
      return res.status(200).send(payload.challenge);
    }

    console.log("Slack webhook received:", JSON.stringify(payload, null, 2));

    // Traiter les messages entrants (réponses de l'équipe de support)
    if (payload.event && payload.event.type === "message" && payload.event.thread_ts) {
      const { text, thread_ts, ts, user } = payload.event;
      
      // Ignorer les messages des bots
      if (payload.event.bot_id) {
        return res.status(200).send("OK");
      }

      // Extraire l'ID de l'utilisateur du thread parent
      // Dans un système réel, vous devriez stocker une association entre thread_ts et userId
      // Pour simplifier, nous parcourons tous les messages
      let targetUserId: number | null = null;
      let parentMessage: SupportMessage | null = null;

      for (const [userId, messages] of userMessages.entries()) {
        const parent = messages.find(msg => msg.ts === thread_ts);
        if (parent) {
          targetUserId = userId;
          parentMessage = parent;
          break;
        }
      }

      if (targetUserId && parentMessage) {
        // Créer la réponse dans l'historique
        const staffReply: SupportMessage = {
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          ts,
          userId: -1, // ID spécial pour le staff
          username: "Support Team",
          subject: parentMessage.subject,
          message: text,
          createdAt: new Date().toISOString(),
          isFromStaff: true,
          parentMessageId: parentMessage.id
        };

        // Ajouter à l'historique de l'utilisateur
        userMessages.get(targetUserId)!.push(staffReply);
        
        console.log(`Added staff reply to user ${targetUserId}'s history`);
      }
    }

    res.status(200).send("OK");
  } catch (error) {
    console.error("Error processing Slack webhook:", error);
    res.status(500).send("Internal Server Error");
  }
});

/**
 * Route pour envoyer un message test à Slack
 * (utile pour la configuration initiale et les tests)
 */
router.post("/test-slack", async (req: Request, res: Response) => {
  try {
    const result = await slackService.sendSimpleMessage("Test message from TradeIn app");
    if (result) {
      res.status(200).json({ success: true, message: "Test message sent to Slack" });
    } else {
      res.status(500).json({ success: false, message: "Failed to send test message" });
    }
  } catch (error) {
    console.error("Error sending test message to Slack:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

/**
 * Route de test pour l'authentification
 */
router.get("/session-test", async (req: Request, res: Response) => {
  try {
    const sessionInfo = {
      sessionUserId: req.session?.userId,
      sessionUser: req.session?.user ? { id: req.session.user.id, username: req.session.user.username } : null,
      sessionId: req.session?.id,
      cookies: req.cookies
    };
    
    res.status(200).json(sessionInfo);
  } catch (error) {
    console.error("Error in session test:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export function setupSlackRoutes(app: any) {
  app.use("/api/support", router);
  console.log("Slack support routes initialized");
  
  // Précharger les messages depuis Slack au démarrage
  setTimeout(async () => {
    console.log("Préchargement des messages Slack au démarrage...");
    try {
      await refreshMessagesFromSlack();
      console.log("Préchargement des messages Slack terminé");
    } catch (error) {
      console.error("Erreur lors du préchargement des messages Slack:", error);
    }
  }, 3000);
}