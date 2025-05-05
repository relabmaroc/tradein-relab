import fs from 'fs';
import path from 'path';

/**
 * Service pour enregistrer et récupérer l'historique des analyses d'écrans
 */
class AnalysisHistoryService {
  private historyDir: string;
  private historyFile: string;
  private history: any[];

  constructor() {
    this.historyDir = path.join(process.cwd(), 'data');
    this.historyFile = path.join(this.historyDir, 'analysis-history.json');
    this.history = [];
    this.initializeHistory();
  }

  /**
   * Initialise le service d'historique et crée les dossiers/fichiers nécessaires
   */
  private initializeHistory() {
    try {
      // Créer le répertoire de données s'il n'existe pas
      if (!fs.existsSync(this.historyDir)) {
        fs.mkdirSync(this.historyDir, { recursive: true });
        console.log(`Répertoire de données créé: ${this.historyDir}`);
      }

      // Charger l'historique existant ou créer un nouveau fichier
      if (fs.existsSync(this.historyFile)) {
        const data = fs.readFileSync(this.historyFile, 'utf-8');
        this.history = JSON.parse(data);
        console.log(`Historique d'analyse chargé: ${this.history.length} entrées`);
      } else {
        this.history = [];
        this.saveHistory();
        console.log(`Nouveau fichier d'historique créé: ${this.historyFile}`);
      }
    } catch (error) {
      console.error('Erreur lors de l\'initialisation de l\'historique d\'analyse:', error);
    }
  }

  /**
   * Sauvegarde l'historique dans le fichier JSON
   */
  private saveHistory() {
    try {
      fs.writeFileSync(this.historyFile, JSON.stringify(this.history, null, 2), 'utf-8');
    } catch (error) {
      console.error('Erreur lors de la sauvegarde de l\'historique d\'analyse:', error);
    }
  }

  /**
   * Ajoute une nouvelle analyse à l'historique
   * 
   * @param analysis Résultat d'analyse à sauvegarder
   * @param imagePath Chemin de l'image analysée
   * @returns L'entrée d'historique créée
   */
  addAnalysis(analysis: any, imagePath: string): any {
    // Créer une nouvelle entrée d'historique
    const entry = {
      id: Date.now().toString(), // ID unique basé sur le timestamp
      date: new Date().toISOString(),
      imagePath,
      analysis
    };

    // Ajouter l'entrée à l'historique
    this.history.push(entry);
    
    // Sauvegarder l'historique mis à jour
    this.saveHistory();
    
    console.log(`Nouvelle analyse ajoutée à l'historique: ${entry.id}`);
    return entry;
  }

  /**
   * Récupère tout l'historique des analyses
   * 
   * @returns Toutes les entrées d'historique
   */
  getAllHistory(): any[] {
    return this.history;
  }

  /**
   * Récupère une entrée d'historique spécifique par ID
   * 
   * @param id ID de l'entrée d'historique à récupérer
   * @returns L'entrée d'historique ou null si non trouvée
   */
  getAnalysisById(id: string): any {
    return this.history.find(entry => entry.id === id) || null;
  }

  /**
   * Récupère les N dernières analyses
   * 
   * @param count Nombre d'analyses à récupérer (défaut: 10)
   * @returns Les dernières entrées d'historique
   */
  getRecentAnalyses(count: number = 10): any[] {
    return this.history.slice(-count).reverse();
  }
}

// Exporter une instance unique du service
export const analysisHistoryService = new AnalysisHistoryService();