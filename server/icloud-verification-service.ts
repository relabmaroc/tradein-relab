import axios from 'axios';
import { JSDOM } from 'jsdom';

interface ICloudCheckResult {
  isLocked: boolean;
  findMyEnabled?: boolean;
  deviceModel?: string;
  deviceName?: string;
  status?: string;
  source: string;
  error?: string;
}

interface ICloudProvider {
  name: string;
  checkiCloud: (imei: string) => Promise<ICloudCheckResult>;
  isAvailable: boolean;
  lastUsed: number;
  cooldownMs: number;
}

class ICloudVerificationService {
  private providers: ICloudProvider[] = [];
  private cache: Map<string, { result: ICloudCheckResult; timestamp: number }> = new Map();
  private readonly CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 heures

  constructor() {
    this.initializeProviders();
  }

  private initializeProviders() {
    this.providers = [
      {
        name: 'iunlocker.com',
        checkiCloud: this.checkIUnlocker.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 5 * 60 * 1000 // 5 minutes
      },
      {
        name: 'icloudchecker.net',
        checkiCloud: this.checkICloudChecker.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 3 * 60 * 1000 // 3 minutes
      },
      {
        name: 'freeiphoneimei.net',
        checkiCloud: this.checkFreePhoneIMEI.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 7 * 60 * 1000 // 7 minutes
      },
      {
        name: 'imeidata.net',
        checkiCloud: this.checkIMEIData.bind(this),
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 4 * 60 * 1000 // 4 minutes
      }
    ];
  }

  /**
   * Vérifie le statut iCloud via iUnlocker (scraping HTML)
   */
  private async checkIUnlocker(imei: string): Promise<ICloudCheckResult> {
    try {
      // iUnlocker fonctionne en scraping HTML de leur page de vérification gratuite
      const response = await axios.get(`https://www.iunlocker.com/en/icloud-check/${imei}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 15000
      });

      const dom = new JSDOM(response.data);
      const document = dom.window.document;

      // Extraire les informations depuis la page HTML
      const icloudLockElement = document.querySelector('[data-label="iCloud Lock"], .icloud-lock, #icloud-status');
      const findMyElement = document.querySelector('[data-label="Find My"], .findmy-status, #findmy-status');
      const modelElement = document.querySelector('[data-label="Model"], .device-model, #device-model');
      
      // Rechercher dans le texte de la page les mots-clés
      const pageText = document.body.textContent || '';
      
      // Détecter si iCloud Lock est ON
      const icloudOn = pageText.includes('iCloud Lock') && 
                      (pageText.includes(': ON') || pageText.includes('ON') || 
                       pageText.includes('Locked') || pageText.includes('Enabled'));
      
      // Détecter si c'est temporairement indisponible (service payant requis)
      const temporaryUnavailable = pageText.includes('Temporary unavailable') || 
                                   pageText.includes('Premium') || 
                                   pageText.includes('paid service');
      
      const status = temporaryUnavailable ? 'Premium required' : (icloudOn ? 'ON' : 'OFF');
      
      return {
        isLocked: icloudOn,
        findMyEnabled: pageText.includes('Find My') && pageText.includes('ON'),
        deviceModel: modelElement?.textContent?.trim(),
        status: status,
        source: 'iunlocker.com'
      };
    } catch (error) {
      return {
        isLocked: false,
        source: 'iunlocker.com',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Vérifie le statut iCloud via iCloudChecker
   */
  private async checkICloudChecker(imei: string): Promise<ICloudCheckResult> {
    try {
      const response = await axios.get(`https://icloudchecker.net/api/check/${imei}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15',
          'Accept': 'application/json',
        },
        timeout: 12000
      });

      const data = response.data;
      
      return {
        isLocked: data.icloud_lock === true || data.findmy_status === 'enabled',
        findMyEnabled: data.findmy_status === 'enabled',
        deviceModel: data.model,
        status: data.icloud_lock ? 'LOCKED' : 'CLEAN',
        source: 'icloudchecker.net'
      };
    } catch (error) {
      return {
        isLocked: false,
        source: 'icloudchecker.net',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Vérifie le statut iCloud via FreePhoneIMEI
   */
  private async checkFreePhoneIMEI(imei: string): Promise<ICloudCheckResult> {
    try {
      const response = await axios.post('https://freeiphoneimei.net/api/icloud', {
        imei: imei
      }, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Content-Type': 'application/json',
        },
        timeout: 10000
      });

      const data = response.data;
      
      return {
        isLocked: data.result.icloud_status === 'locked',
        findMyEnabled: data.result.findmy === 'on',
        deviceModel: data.result.model,
        status: data.result.icloud_status,
        source: 'freeiphoneimei.net'
      };
    } catch (error) {
      return {
        isLocked: false,
        source: 'freeiphoneimei.net',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Vérifie le statut iCloud via IMEIData
   */
  private async checkIMEIData(imei: string): Promise<ICloudCheckResult> {
    try {
      const response = await axios.get(`https://imeidata.net/check?imei=${imei}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 8000
      });

      const dom = new JSDOM(response.data);
      const document = dom.window.document;

      const icloudStatus = document.querySelector('.icloud-status')?.textContent?.trim();
      const findMyStatus = document.querySelector('.findmy-status')?.textContent?.trim();
      const model = document.querySelector('.device-model')?.textContent?.trim();
      
      return {
        isLocked: icloudStatus?.toLowerCase().includes('on') || icloudStatus?.toLowerCase().includes('locked') || false,
        findMyEnabled: findMyStatus?.toLowerCase().includes('on') || findMyStatus?.toLowerCase().includes('enabled') || false,
        deviceModel: model,
        status: icloudStatus,
        source: 'imeidata.net'
      };
    } catch (error) {
      return {
        isLocked: false,
        source: 'imeidata.net',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Fonction principale de vérification du statut iCloud
   */
  async verifyiCloudStatus(imei: string): Promise<ICloudCheckResult> {
    console.log(`[iCloud] Vérification demandée pour: ${imei}`);

    // Vérifier le cache d'abord
    const cacheKey = `icloud_${imei}`;
    const cached = this.cache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < this.CACHE_DURATION) {
      console.log(`[iCloud] Résultat trouvé en cache pour ${imei}`);
      return cached.result;
    }

    // Trier les providers par disponibilité et cooldown
    const availableProviders = this.providers
      .filter(provider => provider.isAvailable)
      .filter(provider => (Date.now() - provider.lastUsed) >= provider.cooldownMs)
      .sort((a, b) => a.lastUsed - b.lastUsed);

    if (availableProviders.length === 0) {
      console.log(`[iCloud] Aucun provider disponible pour ${imei}`);
      return {
        isLocked: false,
        source: 'aucun',
        error: 'Aucun service de vérification iCloud disponible'
      };
    }

    // Essayer chaque provider jusqu'à obtenir un succès
    for (const provider of availableProviders) {
      console.log(`[iCloud] Vérification avec ${provider.name} pour ${imei}`);
      
      try {
        provider.lastUsed = Date.now();
        const result = await provider.checkiCloud(imei);
        
        if (!result.error) {
          console.log(`[iCloud] Vérification réussie avec ${provider.name}`);
          
          // Mettre en cache le résultat
          this.cache.set(cacheKey, {
            result,
            timestamp: Date.now()
          });
          
          return result;
        } else {
          console.log(`[iCloud] ${provider.name} a retourné une erreur: ${result.error}, essai du provider suivant`);
        }
      } catch (error) {
        console.log(`[iCloud] Erreur avec ${provider.name}: ${error.message}, essai du provider suivant`);
        provider.isAvailable = false;
        // Réactiver après 30 minutes
        setTimeout(() => {
          provider.isAvailable = true;
        }, 30 * 60 * 1000);
      }
    }

    // Si tous les providers ont échoué
    console.log(`[iCloud] Échec de vérification pour ${imei} avec tous les providers`);
    return {
      isLocked: false,
      source: 'échec',
      error: 'Impossible de vérifier le statut iCloud'
    };
  }

  /**
   * Obtenir les statistiques des providers
   */
  getProviderStats() {
    return this.providers.map(provider => ({
      name: provider.name,
      isAvailable: provider.isAvailable,
      lastUsed: provider.lastUsed,
      cooldownMs: provider.cooldownMs,
      nextAvailable: provider.lastUsed + provider.cooldownMs
    }));
  }
}

export const icloudVerificationService = new ICloudVerificationService();