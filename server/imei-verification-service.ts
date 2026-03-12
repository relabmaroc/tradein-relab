import axios from 'axios';

export interface IMEICheckResult {
  isValid: boolean;
  brand?: string;
  model?: string;
  isBlacklisted?: boolean;
  blacklistDetails?: string;
  iCloudStatus?: string;
  country?: string;
  carrier?: string;
  source: string;
  checkedAt: string;
  error?: string;
}

export interface ProviderStatus {
  name: string;
  displayName: string;
  enabled: boolean;
  hasApiKey: boolean;
  lastUsed: number;
  cooldownMs: number;
  cooldownRemaining: number;
  successCount: number;
  failureCount: number;
  requiresApiKey: boolean;
  description: string;
}

interface IMEIProvider {
  name: string;
  displayName: string;
  description: string;
  requiresApiKey: boolean;
  isAvailable: boolean;
  lastUsed: number;
  cooldownMs: number;
  successCount: number;
  failureCount: number;
  checkIMEI: (imei: string) => Promise<IMEICheckResult>;
}

// Extended TAC database — maps the first 8 digits of IMEI to brand/model families
const TAC_DATABASE: Record<string, { brand: string; model?: string }> = {
  // Apple iPhone
  '35299406': { brand: 'Apple', model: 'iPhone 16 Pro Max' },
  '35299306': { brand: 'Apple', model: 'iPhone 16 Pro' },
  '35302206': { brand: 'Apple', model: 'iPhone 16 Plus' },
  '35302106': { brand: 'Apple', model: 'iPhone 16' },
  '35358308': { brand: 'Apple', model: 'iPhone 15 Pro Max' },
  '35358208': { brand: 'Apple', model: 'iPhone 15 Pro' },
  '35358108': { brand: 'Apple', model: 'iPhone 15 Plus' },
  '35358008': { brand: 'Apple', model: 'iPhone 15' },
  '35191008': { brand: 'Apple', model: 'iPhone 14 Pro Max' },
  '35190908': { brand: 'Apple', model: 'iPhone 14 Pro' },
  '35190808': { brand: 'Apple', model: 'iPhone 14 Plus' },
  '35190708': { brand: 'Apple', model: 'iPhone 14' },
  '35105706': { brand: 'Apple', model: 'iPhone 13 Pro Max' },
  '35105606': { brand: 'Apple', model: 'iPhone 13 Pro' },
  '35105506': { brand: 'Apple', model: 'iPhone 13' },
  '35105406': { brand: 'Apple', model: 'iPhone 13 mini' },
  '35328106': { brand: 'Apple', model: 'iPhone 12 Pro Max' },
  '35328006': { brand: 'Apple', model: 'iPhone 12 Pro' },
  '35327906': { brand: 'Apple', model: 'iPhone 12' },
  '35327806': { brand: 'Apple', model: 'iPhone 12 mini' },
  '35294206': { brand: 'Apple', model: 'iPhone 11 Pro Max' },
  '35294106': { brand: 'Apple', model: 'iPhone 11 Pro' },
  '35294006': { brand: 'Apple', model: 'iPhone 11' },
  '35326706': { brand: 'Apple', model: 'iPhone SE (2nd)' },
  '35326606': { brand: 'Apple', model: 'iPhone SE (3rd)' },
  // Samsung Galaxy S series
  '35849210': { brand: 'Samsung', model: 'Galaxy S24 Ultra' },
  '35849110': { brand: 'Samsung', model: 'Galaxy S24+' },
  '35849010': { brand: 'Samsung', model: 'Galaxy S24' },
  '35328710': { brand: 'Samsung', model: 'Galaxy S23 Ultra' },
  '35328610': { brand: 'Samsung', model: 'Galaxy S23+' },
  '35328510': { brand: 'Samsung', model: 'Galaxy S23' },
  '35328410': { brand: 'Samsung', model: 'Galaxy S22 Ultra' },
  '35328310': { brand: 'Samsung', model: 'Galaxy S22+' },
  '35328210': { brand: 'Samsung', model: 'Galaxy S22' },
  // Samsung Galaxy A series
  '35849310': { brand: 'Samsung', model: 'Galaxy A55' },
  '35849410': { brand: 'Samsung', model: 'Galaxy A54' },
  '35849510': { brand: 'Samsung', model: 'Galaxy A35' },
  '35849610': { brand: 'Samsung', model: 'Galaxy A34' },
  '35849710': { brand: 'Samsung', model: 'Galaxy A25' },
  // Generic brand prefixes (less precise but useful)
  '35328108': { brand: 'Samsung' },
  '86071504': { brand: 'Huawei' },
  '86993903': { brand: 'Xiaomi' },
  '35290004': { brand: 'OnePlus' },
  '35732408': { brand: 'Google', model: 'Pixel' },
};

function luhnCheck(imei: string): boolean {
  if (!/^\d{15}$/.test(imei)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    let d = parseInt(imei[i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return (10 - (sum % 10)) % 10 === parseInt(imei[14]);
}

function getTACInfo(imei: string): { brand?: string; model?: string } {
  // Try exact 8-digit TAC first
  const tac8 = imei.substring(0, 8);
  if (TAC_DATABASE[tac8]) return TAC_DATABASE[tac8];
  // Try 6-digit prefix (brand identification)
  const tac6 = imei.substring(0, 6);
  for (const [key, val] of Object.entries(TAC_DATABASE)) {
    if (key.startsWith(tac6)) return val;
  }
  return {};
}

class IMEIVerificationService {
  private providers: IMEIProvider[] = [];
  private cache = new Map<string, { result: IMEICheckResult; timestamp: number }>();
  private readonly CACHE_TTL = 24 * 60 * 60 * 1000; // 24h

  constructor() {
    this.initProviders();
  }

  private initProviders() {
    this.providers = [
      // ── Provider 1: imeicheck.net paid API ────────────────────────────
      {
        name: 'imeicheck_net',
        displayName: 'imeicheck.net',
        description: 'API payante — vérifie le blacklist GSMA + statut opérateur. Token requis.',
        requiresApiKey: true,
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 2 * 1000,
        successCount: 0,
        failureCount: 0,
        checkIMEI: this.checkImeiCheckNet.bind(this),
      },
      // ── Provider 2: imeicheck.com API ─────────────────────────────────
      {
        name: 'imeicheck_com',
        displayName: 'imeicheck.com',
        description: 'API alternative — données de blacklist internationale. Token requis.',
        requiresApiKey: true,
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 2 * 1000,
        successCount: 0,
        failureCount: 0,
        checkIMEI: this.checkImeiCheckCom.bind(this),
      },
      // ── Provider 3: GSMA Device Check ─────────────────────────────────
      {
        name: 'gsma',
        displayName: 'GSMA Device Check',
        description: 'Base officielle des IMEI volés/blacklistés. Clé API partenaire requise.',
        requiresApiKey: true,
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 1 * 1000,
        successCount: 0,
        failureCount: 0,
        checkIMEI: this.checkGSMA.bind(this),
      },
      // ── Provider 4: CheckMEND ─────────────────────────────────────────
      {
        name: 'checkmend',
        displayName: 'CheckMEND',
        description: 'Service UK/EU de vérification anti-vol. Clé API requise.',
        requiresApiKey: true,
        isAvailable: true,
        lastUsed: 0,
        cooldownMs: 2 * 1000,
        successCount: 0,
        failureCount: 0,
        checkIMEI: this.checkCheckMEND.bind(this),
      },
    ];
  }

  // ─────────────────────────────────────────────────────────────────────
  // Provider implementations
  // ─────────────────────────────────────────────────────────────────────

  private async checkImeiCheckNet(imei: string): Promise<IMEICheckResult> {
    const token = process.env.IMEICHECK_NET_TOKEN;
    if (!token) throw new Error('IMEICHECK_NET_TOKEN non configuré');

    const res = await axios.get('https://imeicheck.net/api/v1/check', {
      params: { token, imei },
      timeout: 12000,
      headers: { 'Accept': 'application/json' },
    });

    const d = res.data;
    return {
      isValid: true,
      brand: d.brand || d.manufacturer,
      model: d.model || d.modelName,
      isBlacklisted: d.blacklisted === true || d.status === 'blacklisted',
      blacklistDetails: d.blacklist_reason || d.statusInfo,
      iCloudStatus: d.icloud_status || d.iCloudStatus,
      carrier: d.carrier || d.network,
      country: d.country,
      source: 'imeicheck.net',
      checkedAt: new Date().toISOString(),
    };
  }

  private async checkImeiCheckCom(imei: string): Promise<IMEICheckResult> {
    const token = process.env.IMEICHECK_COM_TOKEN;
    if (!token) throw new Error('IMEICHECK_COM_TOKEN non configuré');

    const res = await axios.post('https://api.imeicheck.com/v1/checks', {
      deviceId: imei,
      serviceId: 1,
    }, {
      timeout: 12000,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    const d = res.data;
    return {
      isValid: true,
      brand: d.properties?.brand || d.brand,
      model: d.properties?.model || d.model,
      isBlacklisted: d.properties?.blacklisted === true,
      blacklistDetails: d.properties?.blacklistInfo,
      iCloudStatus: d.properties?.icloudStatus,
      carrier: d.properties?.carrier,
      country: d.properties?.country,
      source: 'imeicheck.com',
      checkedAt: new Date().toISOString(),
    };
  }

  private async checkGSMA(imei: string): Promise<IMEICheckResult> {
    const apiKey = process.env.GSMA_DEVICE_CHECK_API_KEY;
    if (!apiKey) throw new Error('GSMA_DEVICE_CHECK_API_KEY non configuré');

    const res = await axios.get(`https://api.gsma.com/device-check/v1/imei/${imei}`, {
      timeout: 12000,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'application/json',
      },
    });

    const d = res.data;
    return {
      isValid: true,
      brand: d.manufacturer,
      model: d.marketName || d.modelName,
      isBlacklisted: d.status === 'BLOCKED' || d.blacklisted === true,
      blacklistDetails: d.statusReason,
      source: 'GSMA Device Check',
      checkedAt: new Date().toISOString(),
    };
  }

  private async checkCheckMEND(imei: string): Promise<IMEICheckResult> {
    const apiKey = process.env.CHECKMEND_API_KEY;
    if (!apiKey) throw new Error('CHECKMEND_API_KEY non configuré');

    const res = await axios.post('https://api.checkmend.com/v3/check', {
      imei,
      countryCode: 'MA',
    }, {
      timeout: 12000,
      headers: {
        'Authorization': `Basic ${Buffer.from(apiKey + ':').toString('base64')}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    const d = res.data;
    return {
      isValid: true,
      brand: d.manufacturer,
      model: d.model,
      isBlacklisted: d.stolen === true || d.status === 'stolen',
      blacklistDetails: d.statusMessage,
      source: 'CheckMEND',
      checkedAt: new Date().toISOString(),
    };
  }

  // ─────────────────────────────────────────────────────────────────────
  // Main public methods
  // ─────────────────────────────────────────────────────────────────────

  async verifyIMEI(imei: string): Promise<{
    result: IMEICheckResult;
    providersAttempted: string[];
    fromCache: boolean;
  }> {
    const clean = imei.replace(/[\s\-]/g, '');

    // 1. Format validation (local, instant)
    if (!luhnCheck(clean)) {
      return {
        result: {
          isValid: false,
          source: 'local-validation',
          checkedAt: new Date().toISOString(),
          error: `Format IMEI invalide (Luhn échoué) — ${clean.length} chiffres détectés`,
        },
        providersAttempted: ['local-validation'],
        fromCache: false,
      };
    }

    // 2. Cache lookup
    const cached = this.cache.get(clean);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return { result: cached.result, providersAttempted: [], fromCache: true };
    }

    // 3. TAC identification (local)
    const tac = getTACInfo(clean);

    // 4. Try external providers in rotation
    const providersAttempted: string[] = ['local-tac'];
    const availableProviders = this.getAvailableProviders();

    for (const provider of availableProviders) {
      try {
        providersAttempted.push(provider.name);
        provider.lastUsed = Date.now();
        console.log(`[IMEI] Vérification avec ${provider.displayName} pour ${clean}`);

        const result = await provider.checkIMEI(clean);

        // Merge TAC info if external provider didn't return brand/model
        if (!result.brand && tac.brand) result.brand = tac.brand;
        if (!result.model && tac.model) result.model = tac.model;

        provider.successCount++;
        this.cache.set(clean, { result, timestamp: Date.now() });
        console.log(`[IMEI] ✅ ${provider.displayName} — blacklisted: ${result.isBlacklisted}`);
        return { result, providersAttempted, fromCache: false };

      } catch (err: any) {
        provider.failureCount++;
        console.warn(`[IMEI] ⚠️ ${provider.displayName} échoué: ${err.message}`);
        continue;
      }
    }

    // 5. Fallback: TAC-only result (no external blacklist data)
    const fallback: IMEICheckResult = {
      isValid: true,
      brand: tac.brand,
      model: tac.model,
      isBlacklisted: undefined, // unknown — not checked
      source: availableProviders.length === 0 ? 'local-tac (aucun provider configuré)' : 'local-tac (providers indisponibles)',
      checkedAt: new Date().toISOString(),
      error: availableProviders.length === 0
        ? 'Aucun service de vérification blacklist configuré. Configurez un token API dans les paramètres admin.'
        : 'Tous les providers externes ont échoué. Réessayez dans quelques instants.',
    };

    this.cache.set(clean, { result: fallback, timestamp: Date.now() });
    return { result: fallback, providersAttempted, fromCache: false };
  }

  private getAvailableProviders(): IMEIProvider[] {
    const now = Date.now();
    return this.providers.filter(p => {
      if (!p.isAvailable) return false;
      if (now - p.lastUsed < p.cooldownMs) return false;
      // Only include providers that have an API key configured
      if (p.requiresApiKey) {
        const hasKey = this.providerHasApiKey(p.name);
        if (!hasKey) return false;
      }
      return true;
    }).sort((a, b) => a.lastUsed - b.lastUsed);
  }

  private providerHasApiKey(name: string): boolean {
    switch (name) {
      case 'imeicheck_net':  return !!process.env.IMEICHECK_NET_TOKEN;
      case 'imeicheck_com':  return !!process.env.IMEICHECK_COM_TOKEN;
      case 'gsma':           return !!process.env.GSMA_DEVICE_CHECK_API_KEY;
      case 'checkmend':      return !!process.env.CHECKMEND_API_KEY;
      default:               return false;
    }
  }

  getProviderStatuses(): ProviderStatus[] {
    const now = Date.now();
    return this.providers.map(p => ({
      name: p.name,
      displayName: p.displayName,
      description: p.description,
      requiresApiKey: p.requiresApiKey,
      enabled: p.isAvailable,
      hasApiKey: p.requiresApiKey ? this.providerHasApiKey(p.name) : true,
      lastUsed: p.lastUsed,
      cooldownMs: p.cooldownMs,
      cooldownRemaining: Math.max(0, p.cooldownMs - (now - p.lastUsed)),
      successCount: p.successCount,
      failureCount: p.failureCount,
    }));
  }

  clearCache(imei?: string) {
    if (imei) {
      this.cache.delete(imei.replace(/[\s\-]/g, ''));
    } else {
      this.cache.clear();
    }
  }
}

export const imeiVerificationService = new IMEIVerificationService();
