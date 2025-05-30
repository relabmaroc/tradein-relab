import axios from 'axios';
import { JSDOM } from 'jsdom';

interface IMEICheckResult {
  isValid: boolean;
  brand?: string;
  model?: string;
  isBlacklisted?: boolean;
  iCloudStatus?: string;
  country?: string;
  carrier?: string;
  source: string;
  error?: string;
}

interface IMEIProvider {
  name: string;
  checkIMEI: (imei: string) => Promise<IMEICheckResult>;
  isAvailable: boolean;
  lastUsed: number;
  cooldownMs: number;
}

class IMEIVerificationService {
  private providers: IMEIProvider[] = [];
  private cache = new Map<string, { result: IMEICheckResult; timestamp: number }>();
  private cacheTimeoutMs = 24 * 60 * 60 * 1000; // 24 heures
  
  constructor() {
    this.initializeProviders();
  }

  private initializeProviders() {
    this.providers = [
      {
        name: 'imei.info',
        checkIMEI: this.checkImeiInfo.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 5 * 60 * 1000 // 5 minutes entre les appels
      },
      {
        name: 'imeipro.info',
        checkIMEI: this.checkImeiPro.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 3 * 60 * 1000 // 3 minutes entre les appels
      },
      {
        name: 'imei24.com',
        checkIMEI: this.checkImei24.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 10 * 60 * 1000 // 10 minutes entre les appels
      }
    ];
  }

  /**
   * Valide le format IMEI avec l'algorithme de Luhn
   */
  private validateIMEIFormat(imei: string): boolean {
    // Nettoyer l'IMEI (enlever espaces et tirets)
    const cleanImei = imei.replace(/\s|-/g, '');
    
    // Vérifier la longueur (15 chiffres)
    if (!/^\d{15}$/.test(cleanImei)) {
      return false;
    }

    // Algorithme de Luhn pour validation
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      let digit = parseInt(cleanImei[i]);
      if (i % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    
    const checkDigit = (10 - (sum % 10)) % 10;
    return checkDigit === parseInt(cleanImei[14]);
  }

  /**
   * Obtient les informations de base du TAC (Type Allocation Code)
   */
  private getTACInfo(imei: string): { brand?: string; model?: string } {
    const tac = imei.substring(0, 8);
    
    // Base de données TAC simplifiée (les 8 premiers chiffres identifient le modèle)
    const tacDatabase: Record<string, { brand: string; model?: string }> = {
      '01326300': { brand: 'Apple', model: 'iPhone' },
      '01332200': { brand: 'Apple', model: 'iPhone' },
      '01353600': { brand: 'Apple', model: 'iPhone' },
      '35328108': { brand: 'Samsung', model: 'Galaxy' },
      '35849210': { brand: 'Samsung', model: 'Galaxy' },
      '86071504': { brand: 'Huawei' },
      '86993903': { brand: 'Xiaomi' },
    };

    return tacDatabase[tac] || {};
  }

  /**
   * Sélectionne le prochain provider disponible
   */
  private getNextAvailableProvider(): IMEIProvider | null {
    const now = Date.now();
    
    // Trouver un provider qui n'est pas en cooldown
    const availableProviders = this.providers.filter(provider => 
      provider.isAvailable && (now - provider.lastUsed) > provider.cooldownMs
    );

    if (availableProviders.length === 0) {
      return null;
    }

    // Sélectionner celui qui a été utilisé le moins récemment
    return availableProviders.sort((a, b) => a.lastUsed - b.lastUsed)[0];
  }

  /**
   * Vérifie IMEI sur imei.info
   */
  private async checkImeiInfo(imei: string): Promise<IMEICheckResult> {
    try {
      const response = await axios.get(`https://www.imei.info/?imei=${imei}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 10000
      });

      const dom = new JSDOM(response.data);
      const document = dom.window.document;

      // Extraire les informations (à adapter selon la structure HTML réelle)
      const brand = document.querySelector('.brand')?.textContent?.trim();
      const model = document.querySelector('.model')?.textContent?.trim();
      
      return {
        isValid: true,
        brand,
        model,
        source: 'imei.info'
      };
    } catch (error) {
      return {
        isValid: false,
        source: 'imei.info',
        error: error.message
      };
    }
  }

  /**
   * Vérifie IMEI sur imeipro.info
   */
  private async checkImeiPro(imei: string): Promise<IMEICheckResult> {
    try {
      const response = await axios.post('https://imeipro.info/check', {
        imei: imei
      }, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 10000
      });

      // Parser la réponse (à adapter selon l'API réelle)
      const data = response.data;
      
      return {
        isValid: true,
        brand: data.brand,
        model: data.model,
        isBlacklisted: data.blacklisted,
        source: 'imeipro.info'
      };
    } catch (error) {
      return {
        isValid: false,
        source: 'imeipro.info',
        error: error.message
      };
    }
  }

  /**
   * Vérifie IMEI sur imei24.com
   */
  private async checkImei24(imei: string): Promise<IMEICheckResult> {
    try {
      const response = await axios.get(`https://imei24.com/imei/${imei}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        timeout: 10000
      });

      const dom = new JSDOM(response.data);
      const document = dom.window.document;

      // Extraire les informations
      const brand = document.querySelector('[data-brand]')?.textContent?.trim();
      const model = document.querySelector('[data-model]')?.textContent?.trim();
      
      return {
        isValid: true,
        brand,
        model,
        source: 'imei24.com'
      };
    } catch (error) {
      return {
        isValid: false,
        source: 'imei24.com',
        error: error.message
      };
    }
  }

  /**
   * Fonction principale de vérification IMEI
   */
  async verifyIMEI(imei: string): Promise<IMEICheckResult> {
    // Nettoyer l'IMEI
    const cleanImei = imei.replace(/\s|-/g, '');
    
    // Vérifier le cache
    const cached = this.cache.get(cleanImei);
    if (cached && (Date.now() - cached.timestamp) < this.cacheTimeoutMs) {
      console.log(`[IMEI] Cache hit pour ${cleanImei}`);
      return cached.result;
    }

    // Validation de format
    if (!this.validateIMEIFormat(cleanImei)) {
      return {
        isValid: false,
        source: 'validation',
        error: 'Format IMEI invalide'
      };
    }

    // Obtenir les informations TAC de base
    const tacInfo = this.getTACInfo(cleanImei);

    // Essayer tous les providers disponibles jusqu'à obtenir un résultat valide
    const availableProviders = this.providers.filter(p => p.isAvailable && (Date.now() - p.lastUsed) >= p.cooldownMs);
    
    if (availableProviders.length === 0) {
      console.log('[IMEI] Aucun provider disponible, utilisation TAC seulement');
      const result: IMEICheckResult = {
        isValid: true,
        ...tacInfo,
        source: 'tac-only'
      };
      
      // Mettre en cache
      this.cache.set(cleanImei, { result, timestamp: Date.now() });
      return result;
    }

    // Essayer chaque provider jusqu'à obtenir un résultat valide
    for (const provider of availableProviders) {
      try {
        console.log(`[IMEI] Vérification avec ${provider.name} pour ${cleanImei}`);
        provider.lastUsed = Date.now();
        
        const result = await provider.checkIMEI(cleanImei);
        
        // Si le résultat contient une erreur (comme 403), essayer le suivant
        if (result.error) {
          console.log(`[IMEI] ${provider.name} a retourné une erreur: ${result.error}, essai du provider suivant`);
          continue;
        }
        
        // Combiner avec les infos TAC si nécessaire
        if (!result.brand && tacInfo.brand) {
          result.brand = tacInfo.brand;
          result.model = tacInfo.model;
        }

        console.log(`[IMEI] Vérification réussie avec ${provider.name}`);
        // Mettre en cache
        this.cache.set(cleanImei, { result, timestamp: Date.now() });
        return result;
        
      } catch (error) {
        console.error(`[IMEI] Erreur avec ${provider.name}:`, error);
        // Continuer avec le provider suivant
        continue;
      }
    }
    
    // Si tous les providers ont échoué, utiliser TAC comme fallback
    console.log('[IMEI] Tous les providers ont échoué, utilisation TAC comme fallback');
    const result: IMEICheckResult = {
      isValid: true,
      ...tacInfo,
      source: 'tac-fallback',
      error: 'Tous les providers externes indisponibles'
    };
    
    // Mettre en cache
    this.cache.set(cleanImei, { result, timestamp: Date.now() });
    return result;
  }

  /**
   * Réinitialise les providers (marque tous comme disponibles)
   */
  resetProviders() {
    this.providers.forEach(provider => {
      provider.isAvailable = true;
      provider.lastUsed = 0;
    });
  }

  /**
   * Obtient les statistiques des providers
   */
  getProviderStats() {
    return this.providers.map(provider => ({
      name: provider.name,
      isAvailable: provider.isAvailable,
      lastUsed: provider.lastUsed,
      cooldownRemaining: Math.max(0, provider.cooldownMs - (Date.now() - provider.lastUsed))
    }));
  }
}

export const imeiVerificationService = new IMEIVerificationService();