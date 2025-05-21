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
   */
  const getDiscountForGrade = (grade: string): number => {
    if (!gradeDiscounts || gradeDiscounts.length === 0) {
      return getDefaultDiscountForGrade(grade);
    }

    // Rechercher la décote correspondant au grade
    const matchingDiscount = gradeDiscounts.find(discount => 
      discount.gradeName.toLowerCase() === grade.toLowerCase()
    );

    if (matchingDiscount) {
      return matchingDiscount.discountPercentage;
    }

    // Retourner une décote par défaut si aucune correspondance n'est trouvée
    return getDefaultDiscountForGrade(grade);
  };

  /**
   * Fonction pour obtenir une décote par défaut pour un grade
   */
  const getDefaultDiscountForGrade = (grade: string): number => {
    // Table des décotes par défaut par grade
    const defaultDiscounts: Record<string, number> = {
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

    return defaultDiscounts[grade] || 30; // 30% par défaut si le grade n'est pas reconnu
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

  return {
    gradeDiscounts,
    isLoading,
    error,
    getDiscountForGrade,
    getDefaultDiscountForGrade,
    getGradeDescription
  };
}