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
      // Pas de données uploadées = coût indisponible
      return 0;
    }

    // Rechercher le coût de réparation correspondant UNIQUEMENT dans la base uploadée
    const matchingRepair = repairCosts.find(repair => {
      const deviceTypeMatch = !deviceType || repair.deviceType === deviceType || repair.deviceType === 'All';
      const deviceModelMatch = !deviceModel || repair.deviceModel === deviceModel || repair.deviceModel === 'All';
      const repairTypeMatch = repair.repairType.toLowerCase().includes(componentType.toLowerCase());
      
      return deviceTypeMatch && deviceModelMatch && repairTypeMatch;
    });

    // Retourner le coût trouvé ou 0 si pas trouvé (jamais de prix par défaut du code)
    return matchingRepair ? matchingRepair.cost : 0;
  };

  /**
   * Fonction pour obtenir un coût de réparation par défaut
   * UNIQUEMENT depuis la base de données uploadée - JAMAIS de prix hardcodés
   */
  const getDefaultRepairCost = (componentType: string): number => {
    // Retourner 0 si le composant n'existe pas dans la base
    // Les coûts de réparation DOIVENT être uploadés via l'admin panel
    return 0;
  };

  return {
    repairCosts,
    isLoading,
    error,
    getRepairCost,
    getDefaultRepairCost
  };
}