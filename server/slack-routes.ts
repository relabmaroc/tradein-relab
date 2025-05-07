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
    const userId = req.user.id;
    const username = req.user.username;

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
    const userId = req.user.id;
    
    // Récupérer les messages de l'utilisateur
    const messages = userMessages.get(userId) || [];
    
    // Trier par date de création (plus récent en premier)
    const sortedMessages = [...messages].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    
    res.status(200).json(sortedMessages);
  } catch (error) {
    console.error("Error retrieving support message history:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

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
      isAuthFn: !!req.isAuthenticated,
      isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
      user: req.user ? { id: req.user.id, username: req.user.username } : null,
      session: req.session ? { id: req.session.id } : null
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
}