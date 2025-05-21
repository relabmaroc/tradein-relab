import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

/**
 * Type pour les coûts de réparation
 */
export interface RepairCost {
  id: number;
  deviceType: string;
  deviceModel: string;
  repairType: string;
  cost: number;
  description: string;
}

/**
 * Hook pour récupérer les coûts de réparation depuis l'API
 */
export function useRepairCosts() {
  const { data: repairCosts, isLoading, error } = useQuery({
    queryKey: ['/api/admin/pricing/repairs'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/admin/pricing/repairs');
      return await res.json() as RepairCost[];
    },
  });

  /**
   * Fonction pour obtenir le coût de réparation pour un type de composant et un modèle d'appareil spécifiques
   */
  const getRepairCost = (componentType: string, deviceType?: string, deviceModel?: string): number => {
    if (!repairCosts || repairCosts.length === 0) {
      return getDefaultRepairCost(componentType);
    }

    // Rechercher le coût de réparation correspondant
    const matchingRepair = repairCosts.find(repair => {
      const deviceTypeMatch = !deviceType || repair.deviceType === deviceType || repair.deviceType === 'All';
      const deviceModelMatch = !deviceModel || repair.deviceModel === deviceModel || repair.deviceModel === 'All';
      const repairTypeMatch = repair.repairType.toLowerCase().includes(componentType.toLowerCase());
      
      return deviceTypeMatch && deviceModelMatch && repairTypeMatch;
    });

    if (matchingRepair) {
      return matchingRepair.cost;
    }

    // Retourner un coût par défaut si aucune correspondance n'est trouvée
    return getDefaultRepairCost(componentType);
  };

  /**
   * Fonction pour obtenir un coût de réparation par défaut
   */
  const getDefaultRepairCost = (componentType: string): number => {
    const defaultCosts: Record<string, number> = {
      screen: 150,
      back: 80,
      camera: 100,
      battery: 70,
      button: 40,
      speaker: 50
    };

    return defaultCosts[componentType] || 0;
  };

  return {
    repairCosts,
    isLoading,
    error,
    getRepairCost,
    getDefaultRepairCost
  };
}