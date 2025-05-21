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
  partType?: 'screen' | 'back' | 'general'; // Type de composant (écran, coque, général)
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
   * @param partType Optionnel: Type de composant ('screen', 'back', 'general')
   */
  const getDiscountForGrade = (grade: string, partType: 'screen' | 'back' | 'general' = 'general'): number => {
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

    // Essayer de trouver une décote générale pour ce grade
    const generalDiscount = gradeDiscounts.find(discount => 
      discount.gradeName.toLowerCase() === grade.toLowerCase() && 
      (!discount.partType || discount.partType === 'general')
    );

    if (generalDiscount) {
      return generalDiscount.discountPercentage;
    }

    // Retourner une décote par défaut si aucune correspondance n'est trouvée
    return getDefaultDiscountForGrade(grade, partType);
  };

  /**
   * Fonction pour obtenir une décote par défaut pour un grade
   * @param grade Le grade (A+, A, B, etc.)
   * @param partType Type de composant ('screen', 'back', 'general')
   */
  const getDefaultDiscountForGrade = (grade: string, partType: 'screen' | 'back' | 'general' = 'general'): number => {
    // Table des décotes par défaut par grade pour les composants généraux
    const generalDiscounts: Record<string, number> = {
      'A+': 0,
      'A': 5,
      'A-': 8,
      'B+': 10,
      'B': 15,
      'B-': 20,
      'C+': 25,
      'C': 30,
      'C-': 35,
      'D+': 40,
      'D': 45,
      'D-': 50,
      'E': 60
    };
    
    // Table des décotes par défaut pour l'écran (plus élevées car l'écran est crucial)
    const screenDiscounts: Record<string, number> = {
      'A+': 0,
      'A': 8,
      'A-': 12,
      'B+': 15,
      'B': 20,
      'B-': 25,
      'C+': 30,
      'C': 40,
      'C-': 50,
      'D+': 60,
      'D': 70,
      'D-': 80,
      'E': 90
    };
    
    // Table des décotes par défaut pour la coque arrière (moins élevées car moins impactantes)
    const backDiscounts: Record<string, number> = {
      'A+': 0,
      'A': 3,
      'A-': 5,
      'B+': 8,
      'B': 10,
      'B-': 15,
      'C+': 20,
      'C': 25,
      'C-': 30,
      'D+': 35,
      'D': 40,
      'D-': 45,
      'E': 50
    };
    
    // Sélectionner la bonne table en fonction du type de composant
    switch (partType) {
      case 'screen':
        return screenDiscounts[grade] || 40; // 40% par défaut pour l'écran
      case 'back':
        return backDiscounts[grade] || 25; // 25% par défaut pour la coque
      case 'general':
      default:
        return generalDiscounts[grade] || 30; // 30% par défaut pour les composants généraux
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
  
  const getGeneralGradeDiscount = (grade: string): number => {
    return getDiscountForGrade(grade, 'general');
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
    getBackGradeDiscount,
    getGeneralGradeDiscount
  };
}