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
        const data = await response.json();
        console.log('✅ [useDevicePricing] Réponse reçue, type:', typeof data, 'IsArray:', Array.isArray(data));
        const devicesArray = Array.isArray(data) ? data : [];
        console.log('✅ [useDevicePricing] Appareils chargés depuis API:', devicesArray.length, 'appareils');
        if (devicesArray.length > 0) {
          console.log('📋 [useDevicePricing] Premier appareil:', devicesArray[0]);
        }
        return devicesArray;
      } catch (error) {
        console.error('❌ [useDevicePricing] Erreur lors du fetch:', error);
        throw error;
      }
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 10, // 10 minutes
    retry: 2,
  });
  
  // Assurer que devicePricing est toujours un array
  const devicePricingArray = Array.isArray(devicePricing) 
    ? devicePricing 
    : (devicePricing && typeof devicePricing === 'object' 
        ? Object.values(devicePricing) 
        : []);

  /**
   * Obtenir le prix de base pour un modèle d'appareil spécifique
   */
  const getBasePrice = (deviceType?: string, brand?: string, model?: string): number => {
    console.log('🔍 [getBasePrice] Recherche de prix pour:', { deviceType, brand, model });
    console.log('🔍 [getBasePrice] Données disponibles:', devicePricingArray.length, 'appareils');
    
    if (!devicePricingArray || devicePricingArray.length === 0 || !deviceType || !model) {
      console.log('❌ [getBasePrice] Pas de données ou paramètres manquants');
      return getDefaultBasePrice(deviceType, model);
    }

    // Normaliser les inputs
    const normalizedDeviceType = deviceType.toLowerCase().trim();
    const normalizedBrand = brand?.toLowerCase().trim();
    const normalizedModel = model.toLowerCase().trim();
    
    console.log('🔍 [getBasePrice] Recherche normalisée:', { 
      normalizedDeviceType, 
      normalizedBrand, 
      normalizedModel 
    });

    // Rechercher l'appareil correspondant au type et au modèle
    const matchingDevice = devicePricingArray.find(device => {
      const deviceTypeMatch = device.deviceType.toLowerCase().trim() === normalizedDeviceType;
      const brandMatch = !normalizedBrand || device.brand.toLowerCase().trim() === normalizedBrand;
      const modelMatch = device.model.toLowerCase().trim().includes(normalizedModel) || 
                         normalizedModel.includes(device.model.toLowerCase().trim());
      
      const isMatch = deviceTypeMatch && brandMatch && modelMatch;
      
      if (isMatch) {
        console.log('✅ [getBasePrice] MATCH TROUVÉ:', device);
      }
      
      return isMatch;
    });

    if (matchingDevice) {
      console.log('✅ [getBasePrice] Prix de base trouvé:', matchingDevice.basePrice, 'DHS');
      return matchingDevice.basePrice;
    }

    console.log('❌ [getBasePrice] Aucun appareil trouvé, retour à getDefaultBasePrice');
    console.log('📋 [getBasePrice] Appareils disponibles dans la DB:', 
      devicePricingArray.map(d => `${d.deviceType} - ${d.brand} - ${d.model}`).slice(0, 5)
    );
    
    return getDefaultBasePrice(deviceType, model);
  };

  /**
   * Obtenir le supplément de prix pour une capacité de stockage spécifique
   */
  const getStorageUpcharge = (deviceType?: string, model?: string, storageCapacity?: string): number => {
    if (!devicePricingArray || devicePricingArray.length === 0 || !deviceType || !model || !storageCapacity) {
      return getDefaultStorageUpcharge(storageCapacity);
    }

    // Rechercher l'appareil correspondant
    const matchingDevice = devicePricingArray.find(device => {
      const deviceTypeMatch = device.deviceType.toLowerCase() === deviceType.toLowerCase();
      const modelMatch = device.model.toLowerCase().includes(model.toLowerCase());
      
      return deviceTypeMatch && modelMatch;
    });

    if (matchingDevice && matchingDevice.storageUpcharges) {
      // Chercher le supplément le plus proche
      for (const [capacity, price] of Object.entries(matchingDevice.storageUpcharges)) {
        if (storageCapacity.includes(capacity)) {
          return price;
        }
      }
    }

    return getDefaultStorageUpcharge(storageCapacity);
  };

  /**
   * Vérifier si un appareil est disponible dans la configuration uploadée
   * Retourne TRUE seulement si l'appareil existe dans la base de données
   */
  const isDeviceAvailable = (deviceType?: string, brand?: string, model?: string): boolean => {
    if (!deviceType || !model) return false;

    // Normaliser les inputs
    const normalizedDeviceType = deviceType.toLowerCase().trim();
    const normalizedBrand = brand?.toLowerCase().trim();
    const normalizedModel = model.toLowerCase().trim();

    // Vérifier UNIQUEMENT dans les données uploadées par l'admin
    if (devicePricingArray && devicePricingArray.length > 0) {
      const found = devicePricingArray.find(device => {
        const deviceTypeMatch = device.deviceType.toLowerCase().trim() === normalizedDeviceType;
        const brandMatch = !normalizedBrand || device.brand.toLowerCase().trim() === normalizedBrand;
        const modelMatch = device.model.toLowerCase().trim().includes(normalizedModel) || 
                           normalizedModel.includes(device.model.toLowerCase().trim());
        return deviceTypeMatch && brandMatch && modelMatch;
      });
      return !!found;
    }

    // Pas de données uploadées = appareil non disponible
    return false;
  };

  /**
   * Obtenir le prix de base - UNIQUEMENT depuis la base de données
   * Retourne 0 si l'appareil n'existe pas (sera utilisé pour détecter l'indisponibilité)
   */
  const getDefaultBasePrice = (deviceType?: string, model?: string): number => {
    // Si pas de données uploadées, retourner 0 (appareil non disponible)
    if (!devicePricingArray || devicePricingArray.length === 0) return 0;
    
    if (!deviceType || !model) return 0;

    // Normaliser les inputs
    const normalizedDeviceType = deviceType.toLowerCase().trim();
    const normalizedModel = model.toLowerCase().trim();

    // Chercher l'appareil dans la base uploadée
    const found = devicePricingArray.find(device => {
      const deviceTypeMatch = device.deviceType.toLowerCase().trim() === normalizedDeviceType;
      const modelMatch = device.model.toLowerCase().trim().includes(normalizedModel) || 
                         normalizedModel.includes(device.model.toLowerCase().trim());
      return deviceTypeMatch && modelMatch;
    });

    // Retourner le prix de la base ou 0 si pas trouvé
    return found ? found.basePrice : 0;
  };

  /**
   * Obtenir un supplément de prix par défaut en fonction de la capacité de stockage
   * Utilise les données uploadées si disponibles, sinon retourne 0
   */
  const getDefaultStorageUpcharge = (storageCapacity?: string): number => {
    if (!storageCapacity) return 0;
    
    // Si pas de données uploadées, retourner 0
    if (!devicePricingArray || devicePricingArray.length === 0) return 0;
    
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