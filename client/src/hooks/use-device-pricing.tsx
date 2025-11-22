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
    queryKey: ['/api/admin/pricing/devices'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/admin/pricing/devices');
      return await res.json() as DevicePricing[];
    },
  });

  /**
   * Obtenir le prix de base pour un modèle d'appareil spécifique
   */
  const getBasePrice = (deviceType?: string, brand?: string, model?: string): number => {
    if (!devicePricing || devicePricing.length === 0 || !deviceType || !model) {
      return getDefaultBasePrice(deviceType, model);
    }

    // Normaliser les inputs
    const normalizedDeviceType = deviceType.toLowerCase().trim();
    const normalizedBrand = brand?.toLowerCase().trim();
    const normalizedModel = model.toLowerCase().trim();

    // Rechercher l'appareil correspondant au type et au modèle
    const matchingDevice = devicePricing.find(device => {
      const deviceTypeMatch = device.deviceType.toLowerCase().trim() === normalizedDeviceType;
      const brandMatch = !normalizedBrand || device.brand.toLowerCase().trim() === normalizedBrand;
      const modelMatch = device.model.toLowerCase().trim().includes(normalizedModel) || 
                         normalizedModel.includes(device.model.toLowerCase().trim());
      
      return deviceTypeMatch && brandMatch && modelMatch;
    });

    if (matchingDevice) {
      return matchingDevice.basePrice;
    }

    return getDefaultBasePrice(deviceType, model);
  };

  /**
   * Obtenir le supplément de prix pour une capacité de stockage spécifique
   */
  const getStorageUpcharge = (deviceType?: string, model?: string, storageCapacity?: string): number => {
    if (!devicePricing || devicePricing.length === 0 || !deviceType || !model || !storageCapacity) {
      return getDefaultStorageUpcharge(storageCapacity);
    }

    // Rechercher l'appareil correspondant
    const matchingDevice = devicePricing.find(device => {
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
   * Obtenir un prix de base par défaut en fonction du type et du modèle d'appareil
   */
  const getDefaultBasePrice = (deviceType?: string, model?: string): number => {
    if (!deviceType) return 500;
    
    // Prix par défaut pour les appareils Apple
    if (deviceType.toLowerCase() === 'apple' || deviceType.toLowerCase() === 'iphone') {
      // iPhone 16
      if (model?.toLowerCase().includes('16 pro max')) return 9200;
      if (model?.toLowerCase().includes('16 pro')) return 8200;
      if (model?.toLowerCase().includes('16 plus')) return 6000;
      if (model?.toLowerCase().includes('16')) return 5800;
      // iPhone 15
      if (model?.toLowerCase().includes('15 pro max')) return 7300;
      if (model?.toLowerCase().includes('15 pro')) return 6300;
      if (model?.toLowerCase().includes('15 plus')) return 5000;
      if (model?.toLowerCase().includes('15')) return 4800;
      // iPhone 14
      if (model?.toLowerCase().includes('14 pro max')) return 6000;
      if (model?.toLowerCase().includes('14 pro')) return 4800;
      if (model?.toLowerCase().includes('14 plus')) return 4000;
      if (model?.toLowerCase().includes('14')) return 4000;
      // iPhone 13
      if (model?.toLowerCase().includes('13 pro max')) return 4300;
      if (model?.toLowerCase().includes('13 pro')) return 3800;
      if (model?.toLowerCase().includes('13 mini')) return 2500;
      if (model?.toLowerCase().includes('13')) return 3000;
      // iPhone 12
      if (model?.toLowerCase().includes('12 pro max')) return 3000;
      if (model?.toLowerCase().includes('12 pro')) return 2500;
      if (model?.toLowerCase().includes('12 mini')) return 1500;
      if (model?.toLowerCase().includes('12')) return 1800;
      return 2000; // Prix par défaut pour les iPhones
    }
    
    // Prix par défaut pour les appareils Samsung
    if (deviceType.toLowerCase() === 'samsung') {
      if (model?.includes('S23')) return 700;
      if (model?.includes('S22')) return 600;
      if (model?.includes('S21')) return 500;
      if (model?.includes('S20')) return 400;
      if (model?.includes('Note')) return 650;
      return 350; // Prix par défaut pour les Samsung
    }
    
    // Prix par défaut pour les autres marques
    return 300;
  };

  /**
   * Obtenir un supplément de prix par défaut en fonction de la capacité de stockage
   */
  const getDefaultStorageUpcharge = (storageCapacity?: string): number => {
    if (!storageCapacity) return 0;
    
    if (storageCapacity.includes('1TB') || storageCapacity.includes('1024')) return 150;
    if (storageCapacity.includes('512')) return 100;
    if (storageCapacity.includes('256')) return 50;
    if (storageCapacity.includes('128')) return 0;
    if (storageCapacity.includes('64')) return -50;
    if (storageCapacity.includes('32')) return -100;
    
    return 0;
  };

  /**
   * Calculer le prix total d'un appareil avec ses spécifications
   */
  const calculateTotalPrice = (
    deviceType?: string, 
    brand?: string,
    model?: string, 
    specifications?: Record<string, string>
  ): number => {
    // Prix de base pour le modèle
    const basePrice = getBasePrice(deviceType, brand, model);
    
    // Pas de spécifications, retourner juste le prix de base
    if (!specifications) return basePrice;
    
    let totalPrice = basePrice;
    
    // Ajouter le supplément pour le stockage
    if (specifications.Storage || specifications.Stockage) {
      const storageCapacity = specifications.Storage || specifications.Stockage;
      totalPrice += getStorageUpcharge(deviceType, model, storageCapacity);
    }
    
    // Ajouter des bonus pour d'autres spécifications
    if (specifications.RAM) {
      if (specifications.RAM.includes('16')) {
        totalPrice += 75;
      } else if (specifications.RAM.includes('12')) {
        totalPrice += 50;
      } else if (specifications.RAM.includes('8')) {
        totalPrice += 25;
      }
    }
    
    // Bonus pour les versions spéciales
    if (model) {
      if (model.includes('Max') || model.includes('Plus')) {
        totalPrice += 100;
      }
      if (model.includes('Ultra')) {
        totalPrice += 150;
      }
    }
    
    return totalPrice;
  };

  return {
    devicePricing,
    isLoading,
    error,
    getBasePrice,
    getStorageUpcharge,
    calculateTotalPrice
  };
}