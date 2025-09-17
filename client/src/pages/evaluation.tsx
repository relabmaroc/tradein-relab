import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/auth/auth-provider";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useRepairCosts } from "@/hooks/use-repair-costs";
import { useGradeDiscounts } from "@/hooks/use-grade-discounts";
import { useDevicePricing } from "@/hooks/use-device-pricing";
import { usePricingRules, PricingRulesUtil } from "@/hooks/use-pricing-rules";
import { ChevronLeft, ChevronRight } from "lucide-react";

import ProgressTracker from "@/components/evaluation/progress-tracker";
import PhotoCapture from "@/components/evaluation/photo-capture";
import GuidedPhotoCapture from "@/components/evaluation/guided-photo-capture";
import PhotoReport from "@/components/evaluation/photo-report-generation";
import ReportAnalysis from "@/components/evaluation/report-analysis";
import FeatureTest from "@/components/evaluation/feature-test";
import SequentialFeatureTest from "@/components/evaluation/sequential-feature-test";
import EvaluationResults from "@/components/evaluation/evaluation-results";
import DocumentGeneration from "@/components/evaluation/document-generation";
import DeviceScanAnalysis from "@/components/device-verification/device-scan-analysis";
import { DeviceReport } from "@/types/report";

// Define types for our evaluation flow
interface DeviceInfo {
  deviceType: string;
  deviceModel: string;
  serialNumber: string;
  specifications: Record<string, string>;
  condition: string;
}

interface ValueRange {
  min: number;
  max: number;
}

// Type pour les résultats de test individuels
interface TestResult {
  name: string;
  status: 'pending' | 'success' | 'failure';
  details?: string;
  score?: number;
  grade?: string; // A, B, C, etc.
}

// Type pour les résultats d'analyse par partie/composant
interface PartAnalysis {
  partType: string; // 'screen', 'back', 'frame', etc.
  grade: string;
  score: number;
  defects: string[];
  scratches?: number;
  hasDirt?: boolean;
  hasProtector?: boolean;
  details?: string;
  photoUrl?: string;
}

// Type des analyses groupées par catégorie
interface CategoryAnalysis {
  category: string; // 'Cosmetic', 'Functional', 'Technical'
  score: number;
  grade: string;
  weightInPricing: number; // Pourcentage d'influence sur le prix final
  parts: PartAnalysis[];
}

interface TradeInData {
  photoFile?: File;
  photoUrl?: string;
  ocrText?: string;
  deviceInfo?: DeviceInfo;
  valueRange?: ValueRange;
  description?: string;
  checklist?: Record<string, boolean>;
  evaluationValue?: number;
  tradeInId?: number;
  // Résultats de test et d'analyses
  testResults?: TestResult[];
  structuredTestResults?: Record<string, TestResult[]>;
  partAnalysis?: PartAnalysis[];
  categoryAnalysis?: CategoryAnalysis[];
  reportData?: any; // Données brutes du rapport diagnostic
  pricingFactors?: {
    basePrice: number;
    adjustments: Array<{
      factor: string;
      impact: number; // décote en pourcentage ou valeur absolue
      isPercentage: boolean; // true si l'impact est un pourcentage, false si c'est une valeur absolue
      description: string;
      category: string; // 'cosmetic', 'functional', 'technical', 'repair'
    }>;
    repairCosts: Array<{
      part: string;
      cost: number;
      needsReplacement: boolean;
    }>;
    finalPrice: number;
  };
  // Pour la saisie guidée des photos
  multiplePhotos?: { label: string; file: File; preview: string }[];
  useGuidedCapture?: boolean;
  captureMode?: 'photo' | 'sequential';
  // Pour le diagnostic vidéo
  diagnosticData?: {
    testResults: Array<{
      name: string;
      status: 'pending' | 'success' | 'failure';
      details?: string;
    }>;
    score?: number;
  };
}

export default function Evaluation() {
  const { isAuthenticated, openLoginModal } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [tradeInData, setTradeInData] = useState<TradeInData>({});
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  
  // Utilisation des hooks pour les prix, décotes et coûts de réparation
  const { getDefaultRepairCost } = useRepairCosts();
  const { getDiscountForGrade, getDefaultDiscountForGrade } = useGradeDiscounts();
  const { calculateTotalPrice, getBasePrice } = useDevicePricing();
  
  // Hook pour les règles de pricing configurables
  const { data: pricingRules, isLoading: isPricingRulesLoading, error: pricingRulesError } = usePricingRules();

  // Calcule les facteurs d'évaluation basés sur les données de l'appareil et son état
  const calculateValuationFactors = () => {
    if (!tradeInData.deviceInfo) return undefined;
    
    const deviceInfo = tradeInData.deviceInfo;
    
    // Calculer le prix de base en utilisant notre hook
    const basePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      deviceInfo.deviceType, // Utiliser deviceType comme brand si non spécifié
      deviceInfo.deviceModel,
      deviceInfo.specifications
    );
    
    // Définir la fourchette de prix si elle n'existe pas déjà
    if (!tradeInData.valueRange) {
      setTradeInData(prev => ({
        ...prev,
        valueRange: {
          min: Math.floor(basePrice * 0.8),
          max: Math.ceil(basePrice * 1.2)
        }
      }));
    }
    
    const adjustments = [];
    
    // Ajouter des ajustements basés sur la RAM si spécifiée
    if (deviceInfo.specifications?.RAM) {
      const ramMatch = deviceInfo.specifications.RAM.match(/(\d+)GB/);
      if (ramMatch && parseInt(ramMatch[1]) >= 16) {
        adjustments.push({
          factor: 'RAM étendue (16GB+)',
          impact: 50,
          isPercentage: false,
          description: 'Supplément pour mémoire vive étendue',
          category: 'technical'
        });
      }
    }
    
    // Ajouter des ajustements basés sur le checklist
    if (tradeInData.checklist) {
      // Condition de la coque
      if (tradeInData.checklist['case-good'] === false) {
        adjustments.push({
          factor: 'Usure de la coque',
          impact: 5,
          isPercentage: true,
          description: 'Décote pour usure visible de la coque',
          category: 'cosmetic'
        });
      }
      
      // Condition de l'écran
      if (tradeInData.checklist['screen-working'] === false) {
        // Récupérer le coût de réparation de l'écran
        const screenRepairCost = getDefaultRepairCost('screen');
        adjustments.push({
          factor: 'Problèmes d\'écran',
          impact: screenRepairCost,
          isPercentage: false,
          description: 'Coût de réparation de l\'écran',
          category: 'repair'
        });
      }
      
      // Condition de la batterie
      if (tradeInData.checklist['holds-charge'] === false) {
        // Récupérer le coût de remplacement de la batterie
        const batteryRepairCost = getDefaultRepairCost('battery');
        adjustments.push({
          factor: 'Problèmes de batterie',
          impact: batteryRepairCost,
          isPercentage: false,
          description: 'Coût de remplacement de la batterie',
          category: 'repair'
        });
      }
    }
    
    // Calculer le prix final après ajustements
    let finalPrice = basePrice;
    for (const adjustment of adjustments) {
      if (adjustment.isPercentage) {
        finalPrice -= (basePrice * adjustment.impact) / 100;
      } else {
        finalPrice -= adjustment.impact;
      }
    }
    
    // Arrondir le prix final à la dizaine la plus proche
    finalPrice = Math.round(finalPrice / 10) * 10;
    
    return {
      basePrice,
      adjustments,
      repairCosts: adjustments
        .filter(adj => adj.category === 'repair')
        .map(adj => ({
          part: adj.factor,
          cost: adj.impact,
          needsReplacement: true
        })),
      finalPrice
    };
  };

  /**
   * Organise les résultats d'analyse en catégories structurées
   * @returns Données d'analyse organisées par catégorie
   */
  const organizeAnalysisData = () => {
    // Structure pour contenir les données organisées
    const categorizedData: CategoryAnalysis[] = [
      {
        category: 'Cosmétique',
        score: 0,
        grade: 'N/A',
        weightInPricing: 0.3, // 30% d'influence sur le prix
        parts: []
      },
      {
        category: 'Fonctionnel',
        score: 0,
        grade: 'N/A',
        weightInPricing: 0.4, // 40% d'influence sur le prix
        parts: []
      },
      {
        category: 'Technique',
        score: 0,
        grade: 'N/A',
        weightInPricing: 0.3, // 30% d'influence sur le prix
        parts: []
      }
    ];

    // 1. Organiser les analyses cosmétiques (partAnalysis)
    if (tradeInData.partAnalysis && tradeInData.partAnalysis.length > 0) {
      const cosmeticCategory = categorizedData.find(cat => cat.category === 'Cosmétique');
      if (cosmeticCategory) {
        cosmeticCategory.parts = [...tradeInData.partAnalysis];
        
        // Calculer le score moyen et attribuer un grade
        const avgScore = cosmeticCategory.parts.reduce((sum, part) => sum + part.score, 0) / cosmeticCategory.parts.length;
        cosmeticCategory.score = Math.round(avgScore);
        cosmeticCategory.grade = getGradeFromScore(avgScore);
      }
    }
    
    // 2. Organiser les analyses fonctionnelles (testResults)
    if (tradeInData.testResults && tradeInData.testResults.length > 0) {
      const functionalCategory = categorizedData.find(cat => cat.category === 'Fonctionnel');
      
      if (functionalCategory) {
        // Convertir les testResults en format PartAnalysis pour uniformité
        functionalCategory.parts = tradeInData.testResults.map(test => ({
          partType: test.name,
          grade: test.status === 'success' ? 'A' : (test.status === 'failure' ? 'E' : 'C'),
          score: test.status === 'success' ? 100 : (test.status === 'failure' ? 0 : 50),
          defects: test.status === 'failure' ? [test.details || 'Défectueux'] : [],
          details: test.details || ''
        }));
        
        // Calculer le score moyen et attribuer un grade
        const successCount = tradeInData.testResults.filter(test => test.status === 'success').length;
        const functionalScore = (successCount / tradeInData.testResults.length) * 100;
        functionalCategory.score = Math.round(functionalScore);
        functionalCategory.grade = getGradeFromScore(functionalScore);
      }
    }
    
    // 3. Organiser les analyses techniques (reportData)
    if (tradeInData.reportData) {
      const technicalCategory = categorizedData.find(cat => cat.category === 'Technique');
      const reportData = tradeInData.reportData;
      
      // Créer des analyses techniques à partir des données du rapport
      const technicalParts: PartAnalysis[] = [];
      
      // Batterie
      if (reportData.batteryCapacity !== undefined) {
        technicalParts.push({
          partType: 'Batterie',
          grade: getGradeFromScore(reportData.batteryCapacity),
          score: reportData.batteryCapacity,
          defects: reportData.batteryCapacity < 80 ? [`Capacité réduite (${reportData.batteryCapacity}%)`] : [],
          details: `Capacité: ${reportData.batteryCapacity}%, Cycles: ${reportData.batteryCycles || 'N/A'}`
        });
      }
      
      // Composants authentiques
      if (reportData.componentAuthenticity) {
        const auth = reportData.componentAuthenticity;
        
        // Écran
        technicalParts.push({
          partType: 'Écran original',
          grade: auth.display === 'Original' ? 'A' : 'E',
          score: auth.display === 'Original' ? 100 : 0,
          defects: auth.display !== 'Original' ? ['Composant non original'] : [],
          details: `État: ${auth.display}`
        });
        
        // Caméra frontale
        technicalParts.push({
          partType: 'Caméra frontale',
          grade: auth.frontCamera === 'Original' ? 'A' : 'E',
          score: auth.frontCamera === 'Original' ? 100 : 0,
          defects: auth.frontCamera !== 'Original' ? ['Composant non original'] : [],
          details: `État: ${auth.frontCamera}`
        });
        
        // Caméra arrière
        technicalParts.push({
          partType: 'Caméra arrière',
          grade: auth.rearCamera === 'Original' ? 'A' : 'E',
          score: auth.rearCamera === 'Original' ? 100 : 0,
          defects: auth.rearCamera !== 'Original' ? ['Composant non original'] : [],
          details: `État: ${auth.rearCamera}`
        });
        
        // Batterie (origine)
        technicalParts.push({
          partType: 'Batterie originale',
          grade: auth.battery === 'Original' ? 'A' : 'E',
          score: auth.battery === 'Original' ? 100 : 0,
          defects: auth.battery !== 'Original' ? ['Composant non original'] : [],
          details: `État: ${auth.battery}`
        });
      }
      
      // Sécurité
      if (reportData.securityStatus) {
        const sec = reportData.securityStatus;
        
        technicalParts.push({
          partType: 'Sécurité iCloud',
          grade: sec.iCloudLock === 'Unlocked' ? 'A' : 'E',
          score: sec.iCloudLock === 'Unlocked' ? 100 : 0,
          defects: sec.iCloudLock !== 'Unlocked' ? ['Appareil verrouillé'] : [],
          details: `État: ${sec.iCloudLock}`
        });
        
        technicalParts.push({
          partType: 'Find My iPhone',
          grade: sec.findMyiPhone === 'Disabled' ? 'A' : 'C',
          score: sec.findMyiPhone === 'Disabled' ? 100 : 50,
          defects: sec.findMyiPhone !== 'Disabled' ? ['Service activé'] : [],
          details: `État: ${sec.findMyiPhone}`
        });
      }
      
      // Stockage
      if (reportData.storagePercentage !== undefined) {
        const storageScore = 100 - reportData.storagePercentage;
        technicalParts.push({
          partType: 'Espace disponible',
          grade: getGradeFromScore(storageScore),
          score: storageScore,
          defects: storageScore < 60 ? ['Stockage très utilisé'] : [],
          details: `${reportData.storageAvailable}GB libres sur ${reportData.storageTotal}GB`
        });
      }
      
      // Ajouter les analyses techniques à la catégorie
      if (technicalCategory) {
        technicalCategory.parts = technicalParts;
        
        // Calculer le score moyen et attribuer un grade
        const avgScore = technicalParts.reduce((sum, part) => sum + part.score, 0) / technicalParts.length;
        technicalCategory.score = Math.round(avgScore);
        technicalCategory.grade = getGradeFromScore(avgScore);
      }
    }
    
    return categorizedData;
  };
  
  /**
   * Convertit un score numérique en grade alphabétique
   */
  const getGradeFromScore = (score: number): string => {
    if (score >= 97) return 'A+';
    if (score >= 93) return 'A';
    if (score >= 90) return 'A-';
    if (score >= 87) return 'B+';
    if (score >= 83) return 'B';
    if (score >= 80) return 'B-';
    if (score >= 77) return 'C+';
    if (score >= 73) return 'C';
    if (score >= 70) return 'C-';
    if (score >= 67) return 'D+';
    if (score >= 63) return 'D';
    if (score >= 60) return 'D-';
    return 'E';
  };

  /**
   * Calcule le prix en fonction des analyses structurées
   * Utilise le modèle de décote avec un prix de base maximal
   */
  const calculateEvaluationValue = () => {
    if (!tradeInData.deviceInfo) return 0;
    
    // Obtenir le prix de base maximal pour l'appareil en utilisant le hook
    const deviceInfo = tradeInData.deviceInfo;
    
    // Calculer le prix de base en utilisant le hook
    const basePrice = calculateTotalPrice(
      deviceInfo.deviceType,
      deviceInfo.deviceType, // Utiliser deviceType comme brand si non spécifié
      deviceInfo.deviceModel,
      deviceInfo.specifications
    );
    
    let finalPrice = basePrice;
    
    // Liste des décotes à appliquer
    const adjustments: Array<{
      factor: string;
      impact: number;
      isPercentage: boolean;
      description: string;
      category: string;
    }> = [];
    
    // Liste des coûts de réparation
    const repairCosts: Array<{
      part: string;
      cost: number;
      needsReplacement: boolean;
    }> = [];
    
    // Obtenir les données d'analyse organisées
    const categoryAnalyses = organizeAnalysisData();
    
    // 1. Appliquer les décotes par grade cosmétique (écran et coque séparément)
    const cosmeticCategory = categoryAnalyses.find(cat => cat.category === 'Cosmétique');
    if (cosmeticCategory && cosmeticCategory.parts) {
      // Traiter l'écran et la coque séparément
      cosmeticCategory.parts.forEach(part => {
        let partType: 'screen' | 'back' | undefined;
        let partName = '';
        
        if (part.partType.toLowerCase().includes('screen') || part.partType.toLowerCase().includes('écran')) {
          partType = 'screen';
          partName = 'Écran';
        } else if (part.partType.toLowerCase().includes('back') || part.partType.toLowerCase().includes('coque') || part.partType.toLowerCase().includes('dos')) {
          partType = 'back';
          partName = 'Coque';
        }
        
        if (partType) {
          // Obtenir la décote spécifique depuis la base de données
          const decote = getDiscountForGrade(part.grade, partType);
          
          if (decote > 0) {
            const decoteValue = (basePrice * decote) / 100;
            finalPrice -= decoteValue;
            
            adjustments.push({
              factor: `Grade ${partName} ${part.grade}`,
              impact: decote,
              isPercentage: true,
              description: `Décote de ${decote}% pour l'état cosmétique du ${partName.toLowerCase()}`,
              category: 'cosmetic'
            });
          }
        }
      });
    }
    
    // Vérifier s'il y a des défauts spécifiques qui nécessitent des coûts de réparation
    if (cosmeticCategory?.parts) {
      cosmeticCategory.parts.forEach(part => {
        // Utiliser le seuil configurable pour l'écran
        const screenThreshold = pricingRules ? PricingRulesUtil.getRepairThreshold(pricingRules, 'Écran') : 60;
        if (part.partType === 'screen' && part.score < screenThreshold) {
          // L'écran est gravement endommagé et nécessite un remplacement
          const screenRepairCost = pricingRules ? PricingRulesUtil.getRepairCost(pricingRules, 'screen') : getRepairCostSync('screen', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
          repairCosts.push({
            part: 'Écran',
            cost: screenRepairCost,
            needsReplacement: true
          });
          
          adjustments.push({
            factor: 'Écran endommagé',
            impact: screenRepairCost,
            isPercentage: false,
            description: 'Coût de remplacement de l\'écran',
            category: 'repair'
          });
          
          finalPrice -= screenRepairCost;
        }
        
        // Utiliser le seuil configurable pour le dos
        const backThreshold = pricingRules ? PricingRulesUtil.getRepairThreshold(pricingRules, 'Dos') : 70;
        if (part.partType === 'back' && part.score < backThreshold) {
          // Le dos de l'appareil est endommagé
          const backRepairCost = pricingRules ? PricingRulesUtil.getRepairCost(pricingRules, 'back_glass') : getRepairCostSync('back', tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
          repairCosts.push({
            part: 'Coque arrière',
            cost: backRepairCost,
            needsReplacement: true
          });
          
          adjustments.push({
            factor: 'Coque arrière endommagée',
            impact: backRepairCost,
            isPercentage: false,
            description: 'Coût de remplacement de la coque arrière',
            category: 'repair'
          });
          
          finalPrice -= backRepairCost;
        }
      });
    }
    
    // 2. Appliquer les décotes pour les problèmes fonctionnels
    const functionalCategory = categoryAnalyses.find(cat => cat.category === 'Fonctionnel');
    if (functionalCategory?.grade) {
      const grade = functionalCategory.grade;
      
      // Utiliser les règles configurables pour la décote fonctionnelle
      let functionalDecote = 0;
      
      if (pricingRules) {
        // Utiliser les règles configurables
        functionalDecote = PricingRulesUtil.getFunctionalDiscount(pricingRules, grade);
      } else {
        // Valeurs par défaut si les règles ne sont pas encore chargées
        switch(grade) {
          case 'A+':
          case 'A':
          case 'A-':
            functionalDecote = 0;
            break;
          case 'B+':
          case 'B':
          case 'B-':
            functionalDecote = 15;
            break;
          case 'C+':
          case 'C':
          case 'C-':
            functionalDecote = 30;
            break;
          case 'D+':
          case 'D':
          case 'D-':
            functionalDecote = 50;
            break;
          case 'E':
            functionalDecote = 70;
            break;
          default:
            functionalDecote = 20;
        }
      }
      
      if (functionalDecote > 0) {
        // Appliquer la décote fonctionnelle en pourcentage
        const decoteValue = (basePrice * functionalDecote) / 100;
        finalPrice -= decoteValue;
        
        adjustments.push({
          factor: `Grade fonctionnel ${grade}`,
          impact: functionalDecote,
          isPercentage: true,
          description: `Décote de ${functionalDecote}% pour les problèmes fonctionnels`,
          category: 'functional'
        });
      }
      
      // Vérifier les défauts spécifiques des fonctionnalités qui nécessitent réparation
      functionalCategory.parts?.forEach(part => {
        if (part.score < 50) {
          let componentType = '';
          let componentName = '';
          
          // Déterminer le type de composant
          if (part.partType.includes('Caméra')) {
            componentType = 'camera';
            componentName = part.partType;
          } else if (part.partType.includes('Batterie')) {
            componentType = 'battery';
            componentName = 'Batterie';
          } else if (part.partType.includes('Bouton') || part.partType.includes('Port')) {
            componentType = 'button';
            componentName = part.partType;
          }
          
          if (componentType) {
            const repairCost = getRepairCostSync(componentType, tradeInData.deviceInfo?.deviceType, tradeInData.deviceInfo?.deviceModel);
            if (repairCost > 0) {
              repairCosts.push({
                part: componentName,
                cost: repairCost,
                needsReplacement: true
              });
              
              // Pour éviter les doubles pénalités, nous n'appliquons pas le coût de réparation
              // si nous avons déjà appliqué une décote fonctionnelle significative
              if (functionalDecote < 30) {
                finalPrice -= repairCost;
                
                adjustments.push({
                  factor: `${componentName} défectueux`,
                  impact: repairCost,
                  isPercentage: false,
                  description: `Coût de réparation de ${componentName}`,
                  category: 'repair'
                });
              }
            }
          }
        }
      });
    }
    
    // 3. Appliquer les décotes techniques
    const technicalCategory = categoryAnalyses.find(cat => cat.category === 'Technique');
    if (technicalCategory) {
      // Vérifier les verrous de sécurité - condition d'éligibilité
      const securityPart = technicalCategory.parts.find(part => part.partType === 'Sécurité iCloud');
      if (securityPart && securityPart.score < 50) {
        // L'appareil est verrouillé iCloud - action requise du client
        adjustments.push({
          factor: 'iCloud activé - Désactivation requise',
          impact: 0,
          isPercentage: false,
          description: 'Le client devra désactiver iCloud avant la finalisation de la reprise',
          category: 'security_requirement'
        });
        
        // Marquer cette évaluation comme nécessitant une action client
        setTradeInData(prev => ({
          ...prev,
          securityRequirements: {
            iCloudDisableRequired: true,
            iCloudCurrentStatus: 'ACTIVE',
            clientActionRequired: true
          }
        }));
      }
      
      // Batterie
      const batteryPart = technicalCategory.parts.find(part => part.partType === 'Batterie');
      if (batteryPart && batteryPart.score < 80) {
        // Déterminer la décote en fonction de la capacité de la batterie
        const batteryCapacity = batteryPart.score;
        let batteryDecote = 0;
        
        if (batteryCapacity < 50) {
          batteryDecote = 20; // 20% de décote pour une batterie très dégradée
        } else if (batteryCapacity < 65) {
          batteryDecote = 15; // 15% de décote
        } else if (batteryCapacity < 80) {
          batteryDecote = 10; // 10% de décote
        }
        
        if (batteryDecote > 0) {
          const decoteValue = (basePrice * batteryDecote) / 100;
          finalPrice -= decoteValue;
          
          adjustments.push({
            factor: 'Batterie dégradée',
            impact: batteryDecote,
            isPercentage: true,
            description: `Batterie à ${batteryCapacity}% de capacité, décote de ${batteryDecote}%`,
            category: 'technical'
          });
        }
      }
      
      // Composants non originaux
      technicalCategory.parts.forEach(part => {
        if (part.partType.includes('original') && part.score < 50) {
          // Composant non original, appliquer une décote
          const componentName = part.partType.replace(' original', '');
          const decote = 5; // 5% de décote par composant non original
          
          const decoteValue = (basePrice * decote) / 100;
          finalPrice -= decoteValue;
          
          adjustments.push({
            factor: `${componentName} non original`,
            impact: decote,
            isPercentage: true,
            description: `Composant de remplacement non authentique`,
            category: 'technical'
          });
        }
      });
    }
    
    // Aucun prix minimum - juste s'assurer que le prix ne soit pas négatif
    finalPrice = Math.max(0, finalPrice);
    
    // Arrondi configurable ou par défaut à 10€
    if (pricingRules && pricingRules.roundingInterval) {
      finalPrice = Math.round(finalPrice / pricingRules.roundingInterval) * pricingRules.roundingInterval;
    } else {
      // Arrondi par défaut à la dizaine
      finalPrice = Math.round(finalPrice / 10) * 10;
    }
    
    // Mettre à jour les facteurs de prix
    const pricingFactors = {
      basePrice: basePrice,
      adjustments: adjustments,
      repairCosts: repairCosts,
      finalPrice: finalPrice
    };
    
    // Stocker les facteurs de prix dans les données
    setTradeInData(prev => ({
      ...prev,
      pricingFactors,
      evaluationValue: finalPrice
    }));
    
    return finalPrice;
  };
  
  /**
   * Récupère le coût de réparation pour un composant spécifique 
   * depuis l'API des coûts de réparation
   */
  const getRepairCost = async (componentType: string, deviceType?: string, deviceModel?: string): Promise<number> => {
    try {
      // Récupérer les coûts de réparation depuis l'API
      const response = await apiRequest('GET', '/api/admin/pricing/repairs');
      const repairCosts = await response.json();
      
      // Rechercher le coût correspondant au type d'appareil et au type de composant
      const matchingRepair = repairCosts.find((repair: any) => {
        return (
          (!deviceType || repair.deviceType === deviceType || repair.deviceType === 'All') &&
          (!deviceModel || repair.deviceModel === deviceModel || repair.deviceModel === 'All') &&
          repair.repairType.toLowerCase().includes(componentType.toLowerCase())
        );
      });
      
      if (matchingRepair) {
        return matchingRepair.cost;
      }
      
      // Valeurs par défaut si aucun coût n'est trouvé dans l'API
      const defaultCosts: Record<string, number> = {
        screen: 150,
        back: 80,
        camera: 100,
        battery: 70,
        button: 40,
        speaker: 50
      };
      
      return defaultCosts[componentType] || 0;
      
    } catch (error) {
      console.error('Erreur lors de la récupération des coûts de réparation:', error);
      
      // Valeurs par défaut en cas d'erreur
      const fallbackCosts: Record<string, number> = {
        screen: 150,
        back: 80,
        camera: 100,
        battery: 70,
        button: 40,
        speaker: 50
      };
      
      return fallbackCosts[componentType] || 0;
    }
  };
  
  /**
   * Version synchrone pour le calcul immédiat
   * Utilise le hook getDefaultRepairCost pour obtenir les valeurs
   */
  const getRepairCostSync = (componentType: string, deviceType?: string, deviceModel?: string): number => {
    // Utiliser notre hook pour obtenir le coût de réparation
    return getDefaultRepairCost(componentType);
  };

  // Upload photo mutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      
      const response = await fetch('/api/trade-ins/upload-photo', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to upload photo');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setTradeInData(prev => ({
        ...prev,
        photoUrl: data.photoUrl,
        ocrText: data.ocrText,
        deviceInfo: data.deviceInfo,
        valueRange: data.valueRange,
        description: data.description
      }));
      
      toast({
        title: "Photo analyzed",
        description: "We've analyzed your device photo successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message || "There was an error analyzing your photo. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Create trade-in mutation
  const createTradeInMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/trade-ins', data);
      return response.json();
    },
    onSuccess: (data) => {
      setTradeInData(prev => ({
        ...prev,
        tradeInId: data.id
      }));
      
      toast({
        title: "Trade-in created",
        description: "Your trade-in has been submitted successfully.",
      });
      
      // Move to the next step (document generation)
      setCurrentStep(4);
    },
    onError: (error: Error) => {
      toast({
        title: "Submission failed",
        description: error.message || "There was an error submitting your trade-in. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Check authentication when component mounts
  useEffect(() => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to continue with the evaluation.",
      });
      openLoginModal();
    }
  }, [isAuthenticated]);

  // Handle photo capture (single photo method)
  const handlePhotoCapture = (file: File) => {
    setTradeInData(prev => ({
      ...prev,
      photoFile: file,
      useGuidedCapture: false
    }));
    
    // Upload and process the photo
    uploadMutation.mutate(file);
  };
  
  // Handle multiple photos capture
  const handleMultiplePhotoCapture = (photos: { label: string; file: File; preview: string }[]) => {
    // Détecter si c'est du mode séquentiel ou photo standard
    const isSequentialMode = photos.some(photo => 
      photo.label.includes('Test') || 
      photo.label.includes('diagnostic') || 
      photo.label.includes('connectivité')
    );
  
    setTradeInData(prev => ({
      ...prev,
      multiplePhotos: photos,
      useGuidedCapture: true,
      // Ajouter une propriété pour identifier le mode utilisé
      captureMode: isSequentialMode ? 'sequential' : 'photo'
    }));
    
    // Afficher un toast de succès
    toast({
      title: isSequentialMode ? "Tests complétés" : "Photos capturées",
      description: `${photos.length} ${isSequentialMode ? 'tests effectués' : 'photos prises'} avec succès`,
      variant: "default"
    });
    
    // Get the main photo (first one) for OCR and device detection
    if (photos.length > 0) {
      // Use the first photo (screen photo) for device detection
      uploadMutation.mutate(photos[0].file);
    }
    
    // Move to photo report generation
    setCurrentStep(1.5);
  };
  
  // Handle photo report completion
  const handlePhotoReportComplete = () => {
    // Move to regular flow
    setCurrentStep(2);
  };
  
  // Handle diagnostic video capture completion
  const handleDiagnosticComplete = (diagnosticData: any) => {
    setTradeInData(prev => ({
      ...prev,
      diagnosticData
    }));
    
    toast({
      title: "Diagnostic terminé",
      description: `Score de diagnostic: ${diagnosticData.score}/100`,
      variant: "default"
    });
    
    // Si le diagnostic est bon, ajoutez un bonus à l'évaluation
    if (diagnosticData.score && diagnosticData.score > 80) {
      setTradeInData(prev => ({
        ...prev,
        evaluationValue: (prev.evaluationValue || 0) + 50
      }));
    }
    
    // Continuez au prochain step
    setCurrentStep(tradeInData.tradeInId ? 4 : 3);
  };

  // Handle feature checklist submission
  const handleFeatureSubmit = (checklist: Record<string, boolean>) => {
    // Structurer les données de test pour l'affichage
    const testResults: TestResult[] = [
      { name: 'État de l\'écran', status: checklist['screen-working'] ? 'success' : 'failure', details: checklist['screen-working'] ? 'Fonctionnel' : 'Défectueux' },
      { name: 'Tactile', status: checklist['touchscreen-working'] ? 'success' : 'failure', details: checklist['touchscreen-working'] ? 'Fonctionnel' : 'Défectueux' },
      { name: 'Boutons physiques', status: checklist['buttons-working'] ? 'success' : 'failure', details: checklist['buttons-working'] ? 'Fonctionnels' : 'Défectueux' },
      { name: 'État général', status: checklist['case-good'] ? 'success' : 'failure', details: checklist['case-good'] ? 'Bon état' : 'Endommagé' },
      { name: 'Caméra', status: checklist['camera-working'] ? 'success' : 'failure', details: checklist['camera-working'] ? 'Fonctionnelle' : 'Défectueuse' },
      { name: 'Batterie', status: checklist['holds-charge'] ? 'success' : 'failure', details: checklist['holds-charge'] ? 'Bonne autonomie' : 'Faible autonomie' },
      { name: 'Démarrage', status: checklist['powers-on'] ? 'success' : 'failure', details: checklist['powers-on'] ? 'Normal' : 'Problématique' }
    ];
    
    // Grouper les tests par catégorie
    const structuredTestResults: Record<string, TestResult[]> = {
      "Écran": testResults.filter(t => t.name.includes('écran') || t.name.includes('Tactile')),
      "Boutons et ports": [testResults.find(t => t.name.includes('Boutons'))].filter((t): t is TestResult => t !== undefined),
      "Caméras": [testResults.find(t => t.name.includes('Caméra'))].filter((t): t is TestResult => t !== undefined),
      "Batterie et système": [
        testResults.find(t => t.name.includes('Batterie')),
        testResults.find(t => t.name.includes('Démarrage'))
      ].filter((t): t is TestResult => t !== undefined),
      "État général": [testResults.find(t => t.name.includes('État général'))].filter((t): t is TestResult => t !== undefined)
    };
    
    setTradeInData(prev => ({
      ...prev,
      checklist,
      testResults: testResults,
      structuredTestResults: structuredTestResults
    }));
    
    // Calculate evaluation value based on checklist and device info
    const evaluationValue = calculateEvaluationValue();
    
    setTradeInData(prev => ({
      ...prev,
      evaluationValue
    }));
    
    // Aller directement à l'étape d'évaluation
    setCurrentStep(3);
  };

  /**
   * Re-vérifie le statut iCloud après que le client l'ait désactivé
   */
  const handleReVerifyiCloud = async () => {
    if (!tradeInData.deviceInfo?.serialNumber && !tradeInData.deviceInfo?.imei) {
      toast({
        title: "Erreur",
        description: "Impossible de vérifier iCloud : aucun identifiant d'appareil disponible",
        variant: "destructive"
      });
      return;
    }

    try {
      toast({
        title: "Vérification en cours...",
        description: "Nous vérifions si iCloud a été désactivé"
      });

      // Appeler l'API de vérification iCloud
      const identifier = tradeInData.deviceInfo?.imei || tradeInData.deviceInfo?.serialNumber;
      const response = await apiRequest('POST', '/api/check-icloud-status', {
        identifier: identifier,
        type: tradeInData.deviceInfo?.imei ? 'imei' : 'serial'
      });

      const result = await response.json();

      if (result.success && !result.isLocked) {
        // iCloud a été désactivé avec succès
        setTradeInData(prev => ({
          ...prev,
          securityRequirements: {
            ...prev.securityRequirements,
            iCloudDisableRequired: false,
            iCloudCurrentStatus: 'DISABLED',
            clientActionRequired: false
          }
        }));

        toast({
          title: "✅ iCloud désactivé !",
          description: "Parfait ! iCloud a été désactivé. Vous pouvez maintenant finaliser votre reprise."
        });

        // Recalculer l'évaluation sans la pénalité iCloud
        calculateEvaluationValue();

      } else {
        // iCloud est toujours actif
        toast({
          title: "⚠️ iCloud toujours actif",
          description: "iCloud semble encore être activé. Veuillez vérifier que vous avez bien désactivé 'Localiser mon iPhone' dans les réglages.",
          variant: "destructive"
        });
      }

    } catch (error) {
      console.error('Erreur lors de la vérification iCloud:', error);
      toast({
        title: "Erreur de vérification",
        description: "Impossible de vérifier le statut iCloud. Veuillez réessayer dans quelques instants.",
        variant: "destructive"
      });
    }
  };

  // Handle evaluation acceptance
  const handleAcceptOffer = () => {
    // Vérifier si iCloud doit être désactivé avant de permettre la finalisation
    if ((tradeInData as any).securityRequirements?.iCloudDisableRequired) {
      toast({
        title: "Action requise",
        description: "Vous devez d'abord désactiver iCloud avant de pouvoir finaliser cette reprise.",
        variant: "destructive"
      });
      return;
    }
    if (!isAuthenticated) {
      toast({
        title: "Authentication required",
        description: "Please sign in to accept your offer.",
      });
      openLoginModal();
      return;
    }
    
    // Submit the trade-in to the server
    const { deviceInfo, evaluationValue, checklist, photoUrl, ocrText } = tradeInData;
    
    if (!deviceInfo || !evaluationValue) {
      toast({
        title: "Missing information",
        description: "Required information is missing. Please start again.",
        variant: "destructive",
      });
      return;
    }
    
    createTradeInMutation.mutate({
      deviceType: deviceInfo.deviceType || 'unknown',
      deviceModel: deviceInfo.deviceModel || 'Unknown Device',
      serialNumber: deviceInfo.serialNumber,
      photoUrl: photoUrl,
      ocrResults: {
        text: ocrText,
        specifications: deviceInfo.specifications,
        condition: deviceInfo.condition
      },
      featureChecklist: checklist,
      evaluationValue: evaluationValue,
      status: 'pending'
    });
  };

  // Handle evaluation rejection
  const handleDeclineOffer = () => {
    toast({
      title: "Offer declined",
      description: "You have declined the trade-in offer.",
    });
    
    // Return to home page
    setLocation('/');
  };

  return (
    <div id="evaluation-page" className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-gray-900">Trade-In Evaluation</h1>
        
        {/* Progress Tracker */}
        <ProgressTracker
          currentStep={currentStep}
          totalSteps={6}
          labels={["Rapport", "Photo", "Analysis", "Features", "Valuation", "Document"]}
          onStepClick={(step) => {
            // En mode démo, on permet d'accéder directement à n'importe quelle étape
            console.log(`Navigation directe vers l'étape ${step}`);
            
            // Si l'étape 0.5 (rapport de photos) est active, on doit gérer ce cas spécial
            const adjustedStep = step >= 1 ? step : (step === 0 ? 0 : 0.5);
            
            // En mode démo, on précharge des données fictives si nécessaire pour chaque étape
            if (adjustedStep >= 1 && !tradeInData.deviceInfo) {
              setTradeInData(prev => ({
                ...prev,
                deviceInfo: {
                  deviceType: 'Apple',
                  deviceModel: 'iPhone 13 Pro',
                  serialNumber: 'DEMO12345XYZ',
                  specifications: {
                    RAM: '16GB',
                    Storage: '256GB',
                    Processor: 'A15 Bionic'
                  },
                  condition: 'Good'
                },
                valueRange: { min: 450, max: 650 },
                description: "Apple iPhone 13 Pro en très bon état général. Quelques micro-rayures sur l'écran visibles uniquement sous certains angles.",
                photoUrl: '/demo-assets/iphone-demo.svg'
              }));
            }
            
            // Si on accède à l'étape 3 (feature test) ou plus, on précharge le checklist
            if (adjustedStep >= 3 && !tradeInData.checklist) {
              const checklist = {
                'screen-working': true,
                'touchscreen-working': true,
                'buttons-working': true,
                'case-good': true,
                'camera-working': true,
                'holds-charge': true,
                'powers-on': true,
                'resets-completed': true
              };
              
              setTradeInData(prev => ({
                ...prev,
                checklist,
                evaluationValue: 545
              }));
            }
            
            // Si on accède à l'étape 4 (document), on précharge un ID fictif
            if (adjustedStep >= 4 && !tradeInData.tradeInId) {
              setTradeInData(prev => ({
                ...prev,
                tradeInId: 99999
              }));
            }
            
            setCurrentStep(adjustedStep);
          }}
        />
      </div>

      <Card className="shadow overflow-hidden">
        <CardContent className="px-4 py-5 sm:p-6">
          {/* Report Analysis */}
          {currentStep === 0 && (
            <div className="space-y-6">
              <ReportAnalysis
                onAnalysisComplete={(reportData) => {
                  console.log("Rapport analysé:", reportData);
                  
                  // Création des données de test pour l'évaluation finale avec nouvelles informations
                  const testResults: TestResult[] = [
                    { name: 'Niveau batterie', status: reportData.batteryCapacity > 80 ? 'success' : 'failure', details: `${reportData.batteryCapacity}% (Battery Life)` },
                    { name: 'Écran original', status: reportData.componentAuthenticity?.ecran === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.ecran || 'Non vérifié' },
                    { name: 'Caméra arrière', status: reportData.componentAuthenticity?.cameraArriere === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.cameraArriere || 'Non vérifié' },
                    { name: 'Caméra avant', status: reportData.componentAuthenticity?.cameraAvant === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.cameraAvant || 'Non vérifié' },
                    { name: 'Batterie originale', status: reportData.componentAuthenticity?.batterie === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.batterie || 'Non vérifié' },
                    { name: 'Bluetooth', status: reportData.componentAuthenticity?.bluetooth === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.bluetooth || 'Non vérifié' },
                    { name: 'WiFi', status: reportData.componentAuthenticity?.wifi === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.wifi || 'Non vérifié' },
                    { name: 'Cellular', status: reportData.componentAuthenticity?.cellular === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.cellular || 'Non vérifié' },
                    { name: 'Carte mère', status: reportData.componentAuthenticity?.carteMere === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.carteMere || 'Non vérifié' },
                    { name: 'Serial Number', status: reportData.componentAuthenticity?.serialNumber === 'Original' ? 'success' : 'failure', details: reportData.componentAuthenticity?.serialNumber || 'Non vérifié' },
                    { name: 'Stockage disponible', status: reportData.storagePercentage < 90 ? 'success' : 'failure', details: `${reportData.storageAvailable}GB libre` },
                    { name: 'Verrou iCloud', status: reportData.securityStatus?.iCloudLock === 'Unlocked' ? 'success' : 'failure', details: reportData.securityStatus?.iCloudLock || 'Non vérifié' }
                  ];
                  
                  // Organisation des tests par catégorie avec nouvelles informations
                  const structuredTestResults = {
                    "Batterie": [
                      testResults.find(t => t.name === 'Niveau batterie'),
                      testResults.find(t => t.name === 'Batterie originale')
                    ].filter((test): test is TestResult => test !== undefined),
                    "Écran": [
                      testResults.find(t => t.name === 'Écran original')
                    ].filter((test): test is TestResult => test !== undefined),
                    "Caméras": [
                      testResults.find(t => t.name === 'Caméra arrière'),
                      testResults.find(t => t.name === 'Caméra avant')
                    ].filter((test): test is TestResult => test !== undefined),
                    "Connectivité": [
                      testResults.find(t => t.name === 'Bluetooth'),
                      testResults.find(t => t.name === 'WiFi'),
                      testResults.find(t => t.name === 'Cellular')
                    ].filter((test): test is TestResult => test !== undefined),
                    "Composants": [
                      testResults.find(t => t.name === 'Carte mère'),
                      testResults.find(t => t.name === 'Serial Number')
                    ].filter((test): test is TestResult => test !== undefined),
                    "Stockage": [
                      testResults.find(t => t.name === 'Stockage disponible')
                    ].filter((test): test is TestResult => test !== undefined),
                    "Sécurité": [
                      testResults.find(t => t.name === 'Verrou iCloud')
                    ].filter((test): test is TestResult => test !== undefined)
                  };
                  
                  // Calcul du score global basé sur les résultats des tests
                  const successCount = testResults.filter(test => test.status === 'success').length;
                  const evaluationValue = Math.round(successCount / testResults.length * 500) + 200;
                  
                  setTradeInData(prev => ({
                    ...prev,
                    deviceInfo: {
                      deviceType: 'Apple',
                      deviceModel: reportData.model || '',
                      serialNumber: reportData.serial || '',
                      specifications: {
                        ...prev.deviceInfo?.specifications,
                        'Modèle': reportData.model || '',
                        'Couleur': reportData.color || '',
                        'Capacité': reportData.capacity || '',
                        'Sales Model': reportData.salesModel || '',
                        'Sales Area': reportData.salesArea || '',
                        'Model Number': reportData.modelNumber || '',
                        'iOS Version': reportData.ios || '',
                        'Batterie': reportData.batteryHealth || '',
                        'Niveau batterie': `${reportData.batteryCapacity}%`,
                        'Stockage': `${reportData.storageTotal}GB (${reportData.storagePercentage}% utilisé)`,
                        'IMEI': reportData.imei || ''
                      },
                      condition: 'Good'
                    },
                    valueRange: { min: 350, max: 650 },
                    reportData: reportData,
                    testResults: testResults,
                    structuredTestResults: structuredTestResults,
                    evaluationValue: evaluationValue
                  }));
                }}
                onContinue={() => {
                  // Passer à l'étape de photographie de l'appareil (tests cosmétiques)
                  setCurrentStep(1);
                  
                  toast({
                    title: "Prochaine étape",
                    description: "Veuillez prendre des photos de l'appareil pour l'évaluation cosmétique",
                  });
                }}
                onSkip={() => setCurrentStep(1)}
              />
            </div>
          )}
          
          {/* Suppression du doublon Guided Photo Capture */}
          
          {/* Photo Report Generation (after guided capture) */}
          {currentStep === 1.5 && (
            <div>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Récapitulatif des photos et tests</h2>
                <Button
                  onClick={handlePhotoReportComplete}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Continuer vers l'analyse
                </Button>
              </div>
              
              <PhotoReport
                photos={tradeInData.multiplePhotos || []}
                deviceInfo={{
                  manufacturer: tradeInData.deviceInfo?.deviceType,
                  model: tradeInData.deviceInfo?.deviceModel,
                  serialNumber: tradeInData.deviceInfo?.serialNumber,
                  condition: tradeInData.deviceInfo?.condition
                }}
                mode={tradeInData.captureMode || 'photo'}
                testResults={tradeInData.captureMode === 'sequential' ? 
                  tradeInData.multiplePhotos?.reduce((acc, photo, idx) => {
                    acc[photo.label] = {
                      passed: true,
                      confidence: 0.8,
                      elementName: photo.label.split(' ').pop() || 'élément'
                    };
                    return acc;
                  }, {} as Record<string, any>) : 
                  {}
                }
                tradeInId={tradeInData.tradeInId}
              />
              
              <div className="flex justify-between mt-6">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep(0)}
                  className="flex items-center"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Revenir à la capture
                </Button>
                <Button
                  onClick={handlePhotoReportComplete}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Continuer
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Étape 1: Photographie de l'appareil - Remplace 'ReportAnalysis' dupliqué */}
          {currentStep === 1 && (
            <GuidedPhotoCapture
              onBack={() => setCurrentStep(0.5)}
              onContinue={(photos) => {
                setTradeInData(prev => ({
                  ...prev,
                  multiplePhotos: photos,
                }));
                setCurrentStep(2);
              }}
              deviceType={tradeInData.deviceInfo?.deviceType}
              deviceModel={tradeInData.deviceInfo?.deviceModel}
            />
          )}

          {/* Step 3: Feature Test (Séquentiel) */}
          {currentStep === 2 && (
            <SequentialFeatureTest
              onBack={() => setCurrentStep(1)}
              onContinue={handleFeatureSubmit}
              deviceInfo={tradeInData.deviceInfo}
            />
          )}

          {/* On supprime l'étape 2.5 qui créait un doublon */}

          {/* Step 4: Evaluation */}
          {currentStep === 3 && (
            <div className="space-y-6">
              {/* Message d'alerte si iCloud doit être désactivé */}
              {(tradeInData as any).securityRequirements?.iCloudDisableRequired && (
                <div className="bg-orange-50 border-l-4 border-orange-400 p-4 mb-6">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-orange-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-orange-800">
                        Action requise : Désactivation iCloud
                      </h3>
                      <div className="mt-2 text-sm text-orange-700">
                        <p>Votre appareil a iCloud activé. Pour finaliser la reprise, vous devez :</p>
                        <ol className="mt-2 ml-4 list-decimal">
                          <li>Aller dans Réglages → [Votre nom] → Localiser</li>
                          <li>Désactiver "Localiser mon iPhone"</li>
                          <li>Entrer votre mot de passe Apple ID</li>
                          <li>Revenir ici et cliquer sur "Vérifier la désactivation"</li>
                        </ol>
                      </div>
                      <div className="mt-4">
                        <Button 
                          onClick={() => {
                            handleReVerifyiCloud();
                          }}
                          className="bg-orange-600 hover:bg-orange-700 text-white"
                        >
                          Vérifier la désactivation iCloud
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              <EvaluationResults
                deviceInfo={tradeInData.deviceInfo || {
                  deviceType: '',
                  deviceModel: '',
                  serialNumber: '',
                  specifications: {},
                  condition: ''
                }}
                evaluationValue={tradeInData.evaluationValue || 0}
                valuationFactors={calculateValuationFactors()}
                onBack={() => setCurrentStep(2)}
                onAccept={handleAcceptOffer}
                onDecline={handleDeclineOffer}
                tradeInId={tradeInData.tradeInId}
                testResults={tradeInData.testResults}
                structuredTestResults={tradeInData.structuredTestResults}
                iCloudDisableRequired={(tradeInData as any).securityRequirements?.iCloudDisableRequired || false}
              />
              
              {/* Afficher le bouton de diagnostic si on a un trade-in ID */}
              {tradeInData.tradeInId && !tradeInData.diagnosticData && (
                <div className="mt-8 border-t pt-6">
                  <div className="text-center">
                    <h3 className="text-lg font-medium mb-2">Test de diagnostic avancé</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Améliorez votre évaluation en effectuant un test de diagnostic vidéo complet de votre appareil.
                      Cela peut augmenter la valeur de reprise proposée.
                    </p>
                    <Button 
                      variant="outline"
                      className="mt-2"
                      onClick={() => {
                        // Ouvrir le composant de diagnostic dans une modal ou directement dans la page
                        toast({
                          title: "Préparation du diagnostic",
                          description: "Veuillez patienter pendant que nous préparons l'outil de diagnostic vidéo..."
                        });
                        setCurrentStep(3.5);
                      }}
                    >
                      Commencer le diagnostic vidéo
                    </Button>
                  </div>
                </div>
              )}
              
              {/* Afficher le résultat du diagnostic s'il a été réalisé */}
              {tradeInData.diagnosticData && (
                <div className="mt-8 border-t pt-6">
                  <h3 className="text-lg font-medium mb-2">Résultats du diagnostic vidéo</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="bg-gray-50 p-4 rounded-md">
                      <div className="text-2xl font-bold text-center">
                        {tradeInData.diagnosticData.score} / 100
                      </div>
                      <div className="text-center text-sm text-gray-600">Score de diagnostic</div>
                    </div>
                    <div className="bg-gray-50 p-4 rounded-md">
                      <ul className="space-y-2">
                        {tradeInData.diagnosticData.testResults.map((test, idx) => (
                          <li key={idx} className="flex items-center text-sm">
                            {test.status === 'success' ? (
                              <span className="h-4 w-4 bg-green-500 rounded-full mr-2"></span>
                            ) : test.status === 'failure' ? (
                              <span className="h-4 w-4 bg-red-500 rounded-full mr-2"></span>
                            ) : (
                              <span className="h-4 w-4 bg-gray-300 rounded-full mr-2"></span>
                            )}
                            {test.name}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          
          {/* Diagnostic par scan d'image comme étape intermédiaire */}
          {currentStep === 3.5 && tradeInData.tradeInId && (
            <DeviceScanAnalysis
              tradeInId={tradeInData.tradeInId}
              onComplete={handleDiagnosticComplete}
            />
          )}

          {/* Step 5: Document Generation */}
          {currentStep === 4 && (
            <DocumentGeneration
              tradeInId={tradeInData.tradeInId || 0}
              deviceModel={tradeInData.deviceInfo?.deviceModel || 'Unknown Device'}
              evaluationValue={tradeInData.evaluationValue || 0}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
