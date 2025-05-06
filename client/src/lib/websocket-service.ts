/**
 * Service centralisé pour gérer les connexions WebSocket
 */
type WebSocketCallback = (data: any) => void;
type ErrorCallback = (error: Error) => void;

export class WebSocketService {
  private socket: WebSocket | null = null;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private readonly MAX_RECONNECT_ATTEMPTS = 5;
  private listeners: Map<string, WebSocketCallback[]> = new Map();
  private errorCallback: ErrorCallback | null = null;
  private autoReconnect = true;
  private pingInterval: NodeJS.Timeout | null = null;
  private messageTypes: Set<string> = new Set();

  /**
   * Crée une connexion WebSocket à l'URL spécifiée
   * @param path Le chemin d'accès de l'endpoint WebSocket (/ws/support, /ws/notifications, etc.)
   * @param autoReconnect Si true, tente de se reconnecter automatiquement en cas de déconnexion
   * @returns Instance WebSocket
   */
  public connect(path: string, autoReconnect = true): Promise<WebSocket> {
    this.autoReconnect = autoReconnect;
    
    // Nettoyer la connexion existante si nécessaire
    this.cleanup();

    // Créer l'URL WebSocket en utilisant une approche simple et directe
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    
    // Déterminer l'hôte - utiliser une valeur par défaut sûre si non disponible
    let host = 'localhost:5000'; // Valeur par défaut
    
    if (window.location.host && window.location.host !== 'undefined' && window.location.host.length > 0) {
      host = window.location.host;
    }
    
    const wsUrl = `${protocol}//${host}${path}`;
    console.log('Connecting to WebSocket:', wsUrl);

    return new Promise((resolve, reject) => {
      try {
        this.socket = new WebSocket(wsUrl);
        
        // Configuration des gestionnaires d'événements
        this.socket.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          this.setupPingInterval();
          resolve(this.socket!);
        };

        this.socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('WebSocket message received:', data);
            
            // Ajouter le type de message à l'ensemble des types connus
            if (data.type) {
              this.messageTypes.add(data.type);
            }
            
            // Notifier les écouteurs du type spécifique
            if (data.type && this.listeners.has(data.type)) {
              this.listeners.get(data.type)!.forEach(callback => callback(data));
            }
            
            // Notifier les écouteurs généraux
            if (this.listeners.has('*')) {
              this.listeners.get('*')!.forEach(callback => callback(data));
            }
          } catch (error) {
            console.error('Error processing WebSocket message:', error);
          }
        };

        this.socket.onclose = (event) => {
          console.log(`WebSocket closed with code ${event.code}, reason: ${event.reason}`);
          this.cleanupAfterClose();
          
          if (this.autoReconnect && !event.wasClean) {
            this.attemptReconnect(path);
          }
        };

        this.socket.onerror = (error) => {
          console.error('WebSocket error:', error);
          if (this.errorCallback) {
            this.errorCallback(new Error('WebSocket connection error'));
          }
        };
      } catch (error) {
        console.error('Error creating WebSocket:', error);
        this.cleanupAfterClose();
        reject(error);
        
        if (this.autoReconnect) {
          this.attemptReconnect(path);
        }
      }
    });
  }

  /**
   * Configure un intervalle de ping pour maintenir la connexion active
   */
  private setupPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
    }
    
    // Envoyer un ping toutes les 30 secondes pour maintenir la connexion active
    this.pingInterval = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, 30000);
  }

  /**
   * Tente de se reconnecter au WebSocket après une déconnexion
   */
  private attemptReconnect(path: string): void {
    if (this.reconnectAttempts >= this.MAX_RECONNECT_ATTEMPTS) {
      console.log('Maximum reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.MAX_RECONNECT_ATTEMPTS})...`);
    
    // Délai exponentiel avec un maximum de 10 secondes
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 10000);
    
    this.reconnectTimeout = setTimeout(() => {
      this.connect(path, this.autoReconnect)
        .catch(error => console.error('Reconnection failed:', error));
    }, delay);
  }

  /**
   * S'abonne à un type de message spécifique
   * @param type Type de message ou '*' pour tous les messages
   * @param callback Fonction à appeler lorsqu'un message du type spécifié est reçu
   */
  public on(type: string, callback: WebSocketCallback): void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)!.push(callback);
  }

  /**
   * Définit un gestionnaire d'erreurs global
   * @param callback Fonction à appeler en cas d'erreur
   */
  public onError(callback: ErrorCallback): void {
    this.errorCallback = callback;
  }

  /**
   * Envoie un message au serveur WebSocket
   * @param data Données à envoyer (seront sérialisées en JSON)
   */
  public send(data: any): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected, cannot send message');
      return false;
    }
    
    try {
      this.socket.send(JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('Error sending WebSocket message:', error);
      return false;
    }
  }

  /**
   * Ferme la connexion WebSocket
   */
  public disconnect(): void {
    this.cleanup();
  }

  /**
   * Nettoie les ressources après une fermeture de connexion
   */
  private cleanupAfterClose(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    
    this.socket = null;
  }

  /**
   * Nettoie toutes les ressources
   */
  private cleanup(): void {
    this.cleanupAfterClose();
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    
    if (this.socket) {
      // Supprimer les gestionnaires d'événements pour éviter les fuites de mémoire
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onclose = null;
      this.socket.onerror = null;
      
      if (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING) {
        this.socket.close();
      }
      
      this.socket = null;
    }
  }

  /**
   * Vérifie si WebSocket est actuellement connecté
   */
  public isConnected(): boolean {
    return this.socket !== null && this.socket.readyState === WebSocket.OPEN;
  }

  /**
   * Récupère la liste des types de messages qui ont été reçus
   */
  public getMessageTypes(): string[] {
    return Array.from(this.messageTypes);
  }
}

// Instance unique du service WebSocket pour les notifications
export const notificationWebSocket = new WebSocketService();

// Instance unique du service WebSocket pour le support
export const supportWebSocket = new WebSocketService();