import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

/**
 * Type pour les décotes par grade
 */
export interface GradeDiscount {
  id: number;
  gradeName: string;
  discountPercentage: number;
  description: string;
  partType?: 'screen' | 'back'; // Type de composant (écran ou coque)
}

/**
 * Hook pour récupérer les décotes par grade depuis l'API
 */
export function useGradeDiscounts() {
  const { data: gradeDiscounts, isLoading, error } = useQuery({
    queryKey: ['/api/admin/pricing/grades'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/admin/pricing/grades');
      return await res.json() as GradeDiscount[];
    },
  });

  /**
   * Fonction pour obtenir le pourcentage de décote pour un grade spécifique
   * @param grade Le grade (A+, A, B, etc.)
   * @param partType Type de composant ('screen' ou 'back')
   */
  const getDiscountForGrade = (grade: string, partType: 'screen' | 'back' = 'screen'): number => {
    if (!gradeDiscounts || gradeDiscounts.length === 0) {
      return getDefaultDiscountForGrade(grade, partType);
    }

    // Rechercher la décote correspondant au grade et au type de composant
    const matchingDiscount = gradeDiscounts.find(discount => 
      discount.gradeName.toLowerCase() === grade.toLowerCase() && 
      (!discount.partType || discount.partType === partType)
    );

    // Si on trouve une décote spécifique à ce composant
    if (matchingDiscount) {
      return matchingDiscount.discountPercentage;
    }

    // Retourner une décote par défaut si aucune correspondance n'est trouvée
    return getDefaultDiscountForGrade(grade, partType);
  };

  /**
   * Fonction pour obtenir une décote par défaut pour un grade
   * @param grade Le grade (A+, A, B, etc.)
   * @param partType Type de composant ('screen', 'back', 'general')
   */
  const getDefaultDiscountForGrade = (grade: string, partType: 'screen' | 'back' = 'screen'): number => {
    // Table des décotes par défaut pour l'écran (plus élevées car l'écran est crucial)
    const screenDiscounts: Record<string, number> = {
      'A+': 0,
      'A': 10,
      'B': 25,
      'C': 45,
      'D': 70
    };
    
    // Table des décotes par défaut pour la coque arrière (moins élevées car moins impactantes)
    const backDiscounts: Record<string, number> = {
      'A+': 0,
      'A': 3,
      'B': 10,
      'C': 25,
      'D': 40
    };
    
    // Sélectionner la bonne table en fonction du type de composant
    if (partType === 'screen') {
      return screenDiscounts[grade] || 40; // 40% par défaut pour l'écran
    } else {
      return backDiscounts[grade] || 25; // 25% par défaut pour la coque
    }
  };

  /**
   * Fonction pour obtenir la description d'un grade
   */
  const getGradeDescription = (grade: string): string => {
    if (!gradeDiscounts || gradeDiscounts.length === 0) {
      return getDefaultGradeDescription(grade);
    }

    const matchingDiscount = gradeDiscounts.find(discount => 
      discount.gradeName.toLowerCase() === grade.toLowerCase()
    );

    if (matchingDiscount && matchingDiscount.description) {
      return matchingDiscount.description;
    }

    return getDefaultGradeDescription(grade);
  };

  /**
   * Fonction pour obtenir une description par défaut pour un grade
   */
  const getDefaultGradeDescription = (grade: string): string => {
    const defaultDescriptions: Record<string, string> = {
      'A+': 'État comme neuf, aucun défaut visible',
      'A': 'Excellent état, défauts minimes invisibles à l\'œil nu',
      'A-': 'Très bon état, micro-rayures presque imperceptibles',
      'B+': 'Bon état, quelques micro-rayures visibles sous certains angles',
      'B': 'Bon état, légères rayures visibles',
      'B-': 'État correct, rayures visibles mais superficielles',
      'C+': 'État moyen, rayures notables et petites marques d\'usure',
      'C': 'État moyen, rayures prononcées et signes d\'usure',
      'C-': 'État passable, rayures importantes et marques d\'usure prononcées',
      'D+': 'État médiocre, dommages visibles et usure générale',
      'D': 'Mauvais état, dommages importants et usure excessive',
      'D-': 'Très mauvais état, dommages notables et multiples défauts',
      'E': 'État critique, dommages majeurs affectant la fonctionnalité ou l\'esthétique'
    };

    return defaultDescriptions[grade] || 'État non spécifié';
  };

  /**
   * Fonctions spécifiques pour obtenir les décotes par type de composant
   */
  const getScreenGradeDiscount = (grade: string): number => {
    return getDiscountForGrade(grade, 'screen');
  };
  
  const getBackGradeDiscount = (grade: string): number => {
    return getDiscountForGrade(grade, 'back');
  };

  return {
    gradeDiscounts,
    isLoading,
    error,
    getDiscountForGrade,
    getDefaultDiscountForGrade,
    getGradeDescription,
    // Fonctions spécifiques par composant
    getScreenGradeDiscount,
    getBackGradeDiscount
  };
}