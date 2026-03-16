import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

/**
 * Type pour les prix des appareils
 */
export interface DevicePricing {
  id: number;
  deviceType: string;
  brand: string;
  model: string;
  basePrice: number;
  storageUpcharges: Record<string, number>;
  description?: string;
}

/**
 * Hook pour récupérer les prix des appareils depuis l'API
 */
export function useDevicePricing() {
  const { data: devicePricing, isLoading, error } = useQuery({
    queryKey: ['/api/pricing/devices'],
    queryFn: async () => {
      try {
        console.log('🔄 [useDevicePricing] Récupération des appareils depuis API...');
        const response = await fetch('/api/pricing/devices', {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });
        if (!response.ok) {
          console.error('❌ [useDevicePricing] Erreur HTTP:', response.status);
          throw new Error(`API error: ${response.status}`);
        }
        const data = await response.json() as DevicePricing[];
        console.log('✅ [useDevicePricing] Appareils chargés depuis API:', Array.isArray(data) ? data.length : 0, 'appareils');
        if (Array.isArray(data) && data.length > 0) {
          console.log('📋 [useDevicePricing] Premier appareil:', data[0]);
        }
        return data as DevicePricing[];
      } catch (error) {
        console.error('❌ [useDevicePricing] Erreur lors du fetch:', error);
        throw error;
      }
    },
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    retry: 2,
  });

  /**
   * Normaliser une marque pour gérer les synonymes
   * Apple ↔ iPhone, Samsung ↔ Galaxy, etc.
   */
  const normalizeBrand = (input?: string): string => {
    if (!input) return '';
    const normalized = input.toLowerCase().trim();
    // Gérer les synonymes
    if (normalized === 'apple' || normalized === 'iphone') return 'apple';
    if (normalized === 'samsung' || normalized === 'galaxy') return 'samsung';
    if (normalized === 'google' || normalized === 'pixel') return 'google';
    return normalized;
  };

  /**
   * Normaliser un modèle pour unifier les variantes d'écriture
   * "S23 Plus" / "S23 plus" / "S23+" → même modèle
   */
  const normalizeModel = (input: string): string => {
    return input
      .replace(/\bplus\b/gi, '+')
      .replace(/\s\+/g, '+')
      .replace(/\+\s/g, '+')
      .replace(/\s+/g, ' ')
      .trim();
  };

  /**
   * Obtenir le prix de base pour un modèle d'appareil spécifique
   * Matching basé sur brand + model (pas de vérification stricte deviceType)
   */
  const getBasePrice = (deviceType?: string, brand?: string, model?: string): number => {
    const devices = Array.isArray(devicePricing) ? devicePricing : [];
    console.log('🔍 [getBasePrice] Recherche pour:', { deviceType, brand, model });
    console.log('🔍 [getBasePrice] Appareils disponibles:', devices.length);
    
    if (!devices || devices.length === 0 || !model) {
      console.log('❌ [getBasePrice] Pas de données ou modèle manquant');
      return 0;
    }

    // Normaliser les inputs
    const normalizedBrand = normalizeBrand(brand || deviceType);
    const normalizedModel = normalizeModel(model).toLowerCase().trim();
    
    console.log('🔍 [getBasePrice] Recherche normalisée:', { 
      normalizedBrand, 
      normalizedModel 
    });

    // Rechercher par brand + model avec matching exact prioritaire
    // Étape 1: Chercher un match exact (après normalisation "Plus" → "+")
    let matchingDevice = devices.find(device => {
      const deviceBrand = normalizeBrand(device.brand || device.deviceType);
      const deviceModel = normalizeModel(device.model).toLowerCase().trim();
      
      const brandMatch = deviceBrand === normalizedBrand;
      const exactModelMatch = deviceModel === normalizedModel;
      
      return brandMatch && exactModelMatch;
    });
    
    // Étape 2: Si pas de match exact, chercher le plus long match partiel
    if (!matchingDevice) {
      const partialMatches = devices.filter(device => {
        const deviceBrand = normalizeBrand(device.brand || device.deviceType);
        const deviceModel = normalizeModel(device.model).toLowerCase().trim();
        
        const brandMatch = deviceBrand === normalizedBrand;
        const modelMatch = deviceModel.includes(normalizedModel) || 
                           normalizedModel.includes(deviceModel);
        
        return brandMatch && modelMatch;
      });
      
      // Trier par longueur de modèle décroissante (le plus long = le plus spécifique)
      // Ex: "Galaxy S23+" (10) préféré à "Galaxy S23" (9) pour la recherche "Samsung Galaxy S23+"
      if (partialMatches.length > 0) {
        partialMatches.sort((a, b) => b.model.length - a.model.length);
        matchingDevice = partialMatches[0];
        console.log('🔍 [getBasePrice] Match partiel trouvé (plus long/spécifique):', matchingDevice);
      }
    }
    
    if (matchingDevice) {
      console.log('✅ [getBasePrice] MATCH FINAL:', matchingDevice);
    }

    if (matchingDevice) {
      console.log('✅ [getBasePrice] Prix trouvé:', matchingDevice.basePrice, 'DHS');
      return matchingDevice.basePrice;
    }

    console.log('❌ [getBasePrice] Aucun match. Premiers appareils:', 
      devices.slice(0, 3).map(d => `${d.brand} ${d.model}`)
    );
    
    return 0;
  };

  /**
   * Obtenir le supplément de prix pour une capacité de stockage spécifique
   */
  const getStorageUpcharge = (deviceType?: string, model?: string, storageCapacity?: string): number => {
    const devices = Array.isArray(devicePricing) ? devicePricing : [];
    if (!devices || devices.length === 0 || !deviceType || !model || !storageCapacity) {
      return getDefaultStorageUpcharge(storageCapacity);
    }

    // Rechercher l'appareil correspondant
    const matchingDevice = devices.find(device => {
      const deviceTypeMatch = device.deviceType.toLowerCase() === deviceType.toLowerCase();
      const modelMatch = device.model.toLowerCase().includes(model.toLowerCase());
      
      return deviceTypeMatch && modelMatch;
    });

    if (matchingDevice && matchingDevice.storageUpcharges) {
      // Chercher le supplément le plus proche
      for (const [capacity, price] of Object.entries(matchingDevice.storageUpcharges)) {
        if (storageCapacity.includes(capacity)) {
          return Number(price) || 0;
        }
      }
    }

    return getDefaultStorageUpcharge(storageCapacity);
  };

  /**
   * Vérifier si un appareil est disponible dans la configuration uploadée
   * Matching basé sur brand + model normalisés
   */
  const isDeviceAvailable = (deviceType?: string, brand?: string, model?: string): boolean => {
    const devices = Array.isArray(devicePricing) ? devicePricing : [];
    if (!model) return false;

    const normalizedBrand = normalizeBrand(brand || deviceType);
    const normalizedModel = model.toLowerCase().trim();

    if (devices && devices.length > 0) {
      const found = devices.find(device => {
        const deviceBrand = normalizeBrand(device.brand || device.deviceType);
        const deviceModel = device.model.toLowerCase().trim();
        
        const brandMatch = deviceBrand === normalizedBrand;
        const modelMatch = deviceModel.includes(normalizedModel) || 
                           normalizedModel.includes(deviceModel);
        return brandMatch && modelMatch;
      });
      return !!found;
    }

    return false;
  };

  /**
   * Obtenir le prix de base - Alias pour getBasePrice avec brand normalisé
   */
  const getDefaultBasePrice = (deviceType?: string, model?: string): number => {
    return getBasePrice(deviceType, deviceType, model);
  };

  /**
   * Obtenir un supplément de prix par défaut en fonction de la capacité de stockage
   * Utilise les données uploadées si disponibles, sinon retourne 0
   */
  const getDefaultStorageUpcharge = (storageCapacity?: string): number => {
    if (!storageCapacity) return 0;
    
    const devices = Array.isArray(devicePricing) ? devicePricing : [];
    // Si pas de données uploadées, retourner 0
    if (!devices || devices.length === 0) return 0;
    
    // Retourner 0 - les suppléments de stockage doivent être dans les données uploadées
    // ou configurés via l'admin panel, pas en dur dans le code
    return 0;
  };

  /**
   * Calculer le prix total d'un appareil avec ses spécifications
   * UNIQUEMENT basé sur les données de la base de données (CSV uploads admin)
   * Aucune valeur hardcodée - respect du principe "zero hardcoded values"
   */
  const calculateTotalPrice = (
    deviceType?: string, 
    brand?: string,
    model?: string, 
    specifications?: Record<string, string>
  ): number => {
    // Prix de base pour le modèle (0 si appareil non disponible)
    const basePrice = getBasePrice(deviceType, brand, model);
    
    // Si appareil non disponible (basePrice === 0), retourner 0
    // Cela déclenchera l'affichage du message "appareil non disponible pour la reprise"
    if (basePrice === 0) return 0;
    
    // Pas de spécifications, retourner juste le prix de base
    if (!specifications) return basePrice;
    
    let totalPrice = basePrice;
    
    // Ajouter UNIQUEMENT le supplément pour le stockage depuis la DB
    // Tous les autres ajustements doivent être configurés via CSV uploads admin
    if (specifications.Storage || specifications.Stockage) {
      const storageCapacity = specifications.Storage || specifications.Stockage;
      totalPrice += getStorageUpcharge(deviceType, model, storageCapacity);
    }
    
    // SUPPRIMÉ: Bonus hardcodés RAM (+25/50/75 DHS) - Violation du principe "zero hardcoded values"
    // SUPPRIMÉ: Bonus hardcodés Max/Plus/Ultra (+100/150 DHS) - Violation du principe "zero hardcoded values"
    // Ces ajustements doivent être gérés via la configuration admin dans la base de données
    
    return totalPrice;
  };

  return {
    devicePricing,
    isLoading,
    error,
    getBasePrice,
    getStorageUpcharge,
    calculateTotalPrice,
    isDeviceAvailable
  };
}