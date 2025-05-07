import { ChatPostMessageArguments, WebClient } from "@slack/web-api";

// Vérification des variables d'environnement nécessaires
if (!process.env.SLACK_BOT_TOKEN) {
  throw new Error("SLACK_BOT_TOKEN environment variable must be set");
}

if (!process.env.SLACK_CHANNEL_ID) {
  throw new Error("SLACK_CHANNEL_ID environment variable must be set");
}

class SlackService {
  private slack: WebClient;
  private defaultChannel: string;

  constructor() {
    this.slack = new WebClient(process.env.SLACK_BOT_TOKEN);
    this.defaultChannel = process.env.SLACK_CHANNEL_ID;
    console.log("SlackService initialized with channel ID:", this.defaultChannel);
  }

  /**
   * Envoie un message Slack structuré
   * @param message Options du message
   * @returns Promise avec le timestamp du message ou undefined en cas d'erreur
   */
  async sendMessage(
    message: Partial<ChatPostMessageArguments>
  ): Promise<string | undefined> {
    try {
      // Utilise le canal par défaut si aucun n'est spécifié
      const channel = message.channel || this.defaultChannel;
      
      // Envoi du message
      const response = await this.slack.chat.postMessage({
        ...message,
        channel
      });

      console.log("Message Slack envoyé avec succès");
      
      // Retourne le timestamp du message
      return response.ts;
    } catch (error) {
      console.error("Erreur lors de l'envoi du message Slack:", error);
      return undefined;
    }
  }

  /**
   * Envoie un message simple texte vers le canal par défaut
   * @param text Texte du message
   * @returns Promise avec le timestamp du message ou undefined en cas d'erreur
   */
  async sendSimpleMessage(text: string): Promise<string | undefined> {
    return this.sendMessage({ text });
  }

  /**
   * Envoie une notification de support client
   * @param userId ID de l'utilisateur
   * @param username Nom d'utilisateur 
   * @param subject Sujet du message
   * @param message Contenu du message
   * @returns Promise avec le timestamp du message ou undefined en cas d'erreur
   */
  async sendSupportMessage(
    userId: number,
    username: string,
    subject: string,
    message: string
  ): Promise<string | undefined> {
    return this.sendMessage({
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `Nouvelle demande de support: ${subject}`,
            emoji: true
          }
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*De:* ${username} (ID: ${userId})`
            },
            {
              type: "mrkdwn",
              text: `*Reçu le:* ${new Date().toLocaleString("fr-FR")}`
            }
          ]
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: message
          }
        },
        {
          type: "divider"
        },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: {
                type: "plain_text",
                text: "Répondre",
                emoji: true
              },
              value: `respond_${userId}_${Date.now()}`,
              action_id: "respond_to_support"
            }
          ]
        }
      ]
    });
  }

  /**
   * Récupère l'historique des messages d'un canal
   * @param limit Nombre maximum de messages à récupérer
   * @returns Promise avec les messages ou undefined en cas d'erreur
   */
  async getChannelHistory(limit: number = 100): Promise<any> {
    try {
      console.log(`Requesting Slack channel history for channel ${this.defaultChannel}, limit=${limit}`);
      
      const result = await this.slack.conversations.history({
        channel: this.defaultChannel,
        limit
      });
      
      console.log(`Slack channel history received: ${result.messages ? result.messages.length : 0} messages`);
      
      if (result.messages && result.messages.length > 0) {
        console.log("Sample messages:");
        result.messages.slice(0, 3).forEach((msg: any, i: number) => {
          console.log(`Message ${i}:`, {
            ts: msg.ts,
            thread_ts: msg.thread_ts,
            text: msg.text ? msg.text.substring(0, 50) + '...' : '(no text)',
            user: msg.user,
            bot_id: msg.bot_id,
            has_replies: !!msg.thread_ts,
          });
        });
      }
      
      return result;
    } catch (error) {
      console.error("Erreur lors de la récupération de l'historique Slack:", error);
      return undefined;
    }
  }

  /**
   * Répond à un message spécifique
   * @param threadTs Timestamp du message parent
   * @param text Texte de la réponse
   * @returns Promise avec le timestamp du message ou undefined en cas d'erreur
   */
  async replyToMessage(threadTs: string, text: string): Promise<string | undefined> {
    return this.sendMessage({
      text,
      thread_ts: threadTs
    });
  }
}

// Export d'une instance unique du service
export const slackService = new SlackService();