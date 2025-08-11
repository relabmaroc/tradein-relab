import { storage } from './storage';

/**
 * Service d'évaluation et de pricing étape par étape
 * Structure la logique d'estimation de prix selon chaque phase du test
 */

export interface DeviceEvaluationStep {
  stepId: string;
  stepName: string;
  weight: number; // Poids dans le calcul final (0-1)
  completed: boolean;
  result?: any;
  impact: {
    priceDeduction: number;
    percentage: boolean;
    reason: string;
  };
}

export interface StepByStepEvaluation {
  deviceModel: string;
  basePrice: number;
  steps: DeviceEvaluationStep[];
  currentStep: number;
  finalPrice: number;
  confidence: number; // 0-100, basé sur le nombre d'étapes complétées
}

export class StepByStepPricingService {
  private static readonly EVALUATION_STEPS = [
    {
      stepId: 'device_identification',
      stepName: 'Identification de l\'appareil',
      weight: 0.05, // 5% du processus
      requiredData: ['model', 'capacity', 'color']
    },
    {
      stepId: 'report_analysis',
      stepName: 'Analyse du rapport de diagnostic',
      weight: 0.20, // 20% du processus
      requiredData: ['batteryHealth', 'storageInfo', 'componentAuthenticity']
    },
    {
      stepId: 'security_checks',
      stepName: 'Vérifications de sécurité',
      weight: 0.15, // 15% du processus
      requiredData: ['iCloudStatus', 'carrierLock', 'imeiStatus']
    },
    {
      stepId: 'cosmetic_screen',
      stepName: 'État cosmétique - Écran',
      weight: 0.25, // 25% du processus
      requiredData: ['screenGrade', 'cracks', 'scratches']
    },
    {
      stepId: 'cosmetic_body',
      stepName: 'État cosmétique - Coque et côtés',
      weight: 0.20, // 20% du processus
      requiredData: ['backGrade', 'sideGrades', 'bottomGrade']
    },
    {
      stepId: 'functional_tests',
      stepName: 'Tests fonctionnels',
      weight: 0.15, // 15% du processus
      requiredData: ['touchTest', 'cameraTest', 'audioTest', 'connectivityTest']
    }
  ];

  /**
   * Initialise une nouvelle évaluation étape par étape
   */
  static initializeEvaluation(deviceModel: string): StepByStepEvaluation {
    const basePrice = this.getBasePrice(deviceModel);
    
    const steps: DeviceEvaluationStep[] = this.EVALUATION_STEPS.map(stepConfig => ({
      stepId: stepConfig.stepId,
      stepName: stepConfig.stepName,
      weight: stepConfig.weight,
      completed: false,
      impact: {
        priceDeduction: 0,
        percentage: false,
        reason: 'Étape non complétée'
      }
    }));

    return {
      deviceModel,
      basePrice,
      steps,
      currentStep: 0,
      finalPrice: basePrice,
      confidence: 0
    };
  }

  /**
   * Met à jour une étape spécifique avec les résultats
   */
  static updateStep(
    evaluation: StepByStepEvaluation, 
    stepId: string, 
    result: any
  ): StepByStepEvaluation {
    const stepIndex = evaluation.steps.findIndex(step => step.stepId === stepId);
    if (stepIndex === -1) {
      throw new Error(`Étape "${stepId}" non trouvée`);
    }

    const updatedSteps = [...evaluation.steps];
    const step = updatedSteps[stepIndex];

    // Analyser le résultat et calculer l'impact sur le prix
    const impact = this.calculateStepImpact(stepId, result, evaluation.basePrice);
    
    updatedSteps[stepIndex] = {
      ...step,
      completed: true,
      result,
      impact
    };

    // Recalculer le prix final et la confiance
    const updatedEvaluation = {
      ...evaluation,
      steps: updatedSteps
    };

    return {
      ...updatedEvaluation,
      finalPrice: this.calculateFinalPrice(updatedEvaluation),
      confidence: this.calculateConfidence(updatedEvaluation),
      currentStep: this.findNextIncompleteStep(updatedEvaluation)
    };
  }

  /**
   * Calcule l'impact d'une étape sur le prix
   */
  private static calculateStepImpact(
    stepId: string, 
    result: any, 
    basePrice: number
  ): { priceDeduction: number; percentage: boolean; reason: string } {
    switch (stepId) {
      case 'device_identification':
        return this.evaluateDeviceIdentification(result);
        
      case 'report_analysis':
        return this.evaluateReportAnalysis(result, basePrice);
        
      case 'security_checks':
        return this.evaluateSecurityChecks(result);
        
      case 'cosmetic_screen':
        return this.evaluateCosmeticScreen(result, basePrice);
        
      case 'cosmetic_body':
        return this.evaluateCosmeticBody(result, basePrice);
        
      case 'functional_tests':
        return this.evaluateFunctionalTests(result, basePrice);
        
      default:
        return { priceDeduction: 0, percentage: false, reason: 'Étape inconnue' };
    }
  }

  /**
   * Évalue l'impact de l'identification de l'appareil
   */
  private static evaluateDeviceIdentification(result: any) {
    // Généralement pas d'impact négatif, mais peut confirmer le modèle
    if (!result.model) {
      return {
        priceDeduction: 0,
        percentage: false,
        reason: 'Modèle non identifié - évaluation à confirmer'
      };
    }
    
    return {
      priceDeduction: 0,
      percentage: false,
      reason: `Modèle confirmé: ${result.model}`
    };
  }

  /**
   * Évalue l'impact de l'analyse du rapport
   */
  private static evaluateReportAnalysis(result: any, basePrice: number) {
    let totalDeduction = 0;
    const reasons: string[] = [];

    // Analyse de la batterie
    if (result.batteryCapacity) {
      const batteryHealth = parseInt(result.batteryCapacity);
      if (batteryHealth < 80) {
        const deduction = this.getBatteryDeduction(batteryHealth);
        totalDeduction += (basePrice * deduction) / 100;
        reasons.push(`Batterie ${batteryHealth}% (-${deduction}%)`);
      }
    }

    // Analyse des composants non authentiques
    if (result.componentAuthenticity) {
      const nonAuthenticComponents = Object.entries(result.componentAuthenticity)
        .filter(([_, status]) => status === 'Non authentique' || status === 'User decision needed')
        .map(([component]) => component);

      if (nonAuthenticComponents.length > 0) {
        const deduction = nonAuthenticComponents.length * 3; // 3% par composant non authentique
        totalDeduction += (basePrice * deduction) / 100;
        reasons.push(`Composants non authentiques: ${nonAuthenticComponents.join(', ')} (-${deduction}%)`);
      }
    }

    return {
      priceDeduction: totalDeduction,
      percentage: false,
      reason: reasons.length > 0 ? reasons.join('; ') : 'Rapport normal'
    };
  }

  /**
   * Évalue l'impact des vérifications de sécurité
   */
  private static evaluateSecurityChecks(result: any) {
    // iCloud Lock = disqualification
    if (result.iCloudLock === 'Locked' || result.findMyiPhone === 'Enabled') {
      return {
        priceDeduction: 100,
        percentage: true,
        reason: 'iCloud Lock activé - appareil non éligible'
      };
    }

    // Carrier Lock = forte décote
    if (result.carrierLock === 'Locked') {
      return {
        priceDeduction: 40,
        percentage: true,
        reason: 'Appareil bloqué opérateur (-40%)'
      };
    }

    return {
      priceDeduction: 0,
      percentage: false,
      reason: 'Vérifications de sécurité passées'
    };
  }

  /**
   * Évalue l'impact de l'état cosmétique de l'écran
   */
  private static evaluateCosmeticScreen(result: any, basePrice: number) {
    const grade = result.overall_grade || result.grade || 'C';
    const deduction = this.getGradeDeduction(grade, 'screen');
    
    let reason = `Grade écran: ${grade}`;
    if (result.screen_cracks_present || result.cracks_present) {
      reason += ' (fissures détectées)';
    } else if (result.screen_scratch_count > 0) {
      reason += ` (${result.screen_scratch_count} rayures)`;
    }

    return {
      priceDeduction: (basePrice * deduction) / 100,
      percentage: false,
      reason: `${reason} (-${deduction}%)`
    };
  }

  /**
   * Évalue l'impact de l'état cosmétique du corps
   */
  private static evaluateCosmeticBody(result: any, basePrice: number) {
    // Moyenne des grades dos, côtés, bas
    const grades = [
      result.backGrade || 'C',
      result.leftGrade || 'C',
      result.rightGrade || 'C',
      result.bottomGrade || 'C'
    ];

    const averageScore = grades.reduce((sum, grade) => sum + this.gradeToScore(grade), 0) / grades.length;
    const averageGrade = this.scoreToGrade(averageScore);
    const deduction = this.getGradeDeduction(averageGrade, 'back');

    return {
      priceDeduction: (basePrice * deduction) / 100,
      percentage: false,
      reason: `Grade coque moyenne: ${averageGrade} (-${deduction}%)`
    };
  }

  /**
   * Évalue l'impact des tests fonctionnels
   */
  private static evaluateFunctionalTests(result: any, basePrice: number) {
    const failedTests = result.failedTests || [];
    let totalDeduction = 0;
    const reasons: string[] = [];

    failedTests.forEach((test: string) => {
      const repairCost = this.getRepairCost(test);
      totalDeduction += repairCost;
      reasons.push(`${test}: +${repairCost}€ réparation`);
    });

    return {
      priceDeduction: totalDeduction,
      percentage: false,
      reason: reasons.length > 0 ? reasons.join('; ') : 'Tous les tests fonctionnels passés'
    };
  }

  /**
   * Calcule le prix final en appliquant tous les impacts
   */
  private static calculateFinalPrice(evaluation: StepByStepEvaluation): number {
    let finalPrice = evaluation.basePrice;

    evaluation.steps.forEach(step => {
      if (step.completed && step.impact) {
        if (step.impact.percentage) {
          finalPrice *= (100 - step.impact.priceDeduction) / 100;
        } else {
          finalPrice -= step.impact.priceDeduction;
        }
      }
    });

    return Math.max(0, Math.round(finalPrice));
  }

  /**
   * Calcule le niveau de confiance basé sur les étapes complétées
   */
  private static calculateConfidence(evaluation: StepByStepEvaluation): number {
    const completedSteps = evaluation.steps.filter(step => step.completed);
    const totalWeight = completedSteps.reduce((sum, step) => sum + step.weight, 0);
    return Math.round(totalWeight * 100);
  }

  /**
   * Trouve la prochaine étape non complétée
   */
  private static findNextIncompleteStep(evaluation: StepByStepEvaluation): number {
    const nextStep = evaluation.steps.findIndex(step => !step.completed);
    return nextStep === -1 ? evaluation.steps.length : nextStep;
  }

  // Méthodes utilitaires
  private static getBasePrice(deviceModel: string): number {
    // TODO: Récupérer depuis la base de données
    const basePrices: Record<string, number> = {
      'iPhone 14': 650,
      'iPhone 13': 500,
      'iPhone 12': 400,
      'iPhone 11': 300,
      'Samsung Galaxy S23': 600,
      'Samsung Galaxy S22': 450
    };
    
    return basePrices[deviceModel] || 200;
  }

  private static getBatteryDeduction(batteryHealth: number): number {
    if (batteryHealth >= 80) return 0;
    if (batteryHealth >= 70) return 5;
    if (batteryHealth >= 60) return 10;
    if (batteryHealth >= 50) return 15;
    return 25;
  }

  private static getGradeDeduction(grade: string, partType: 'screen' | 'back'): number {
    const deductions: Record<string, Record<string, number>> = {
      screen: { 'A+': 0, 'A': 2, 'B': 8, 'C': 15, 'D': 30 },
      back: { 'A+': 0, 'A': 1, 'B': 5, 'C': 10, 'D': 20 }
    };
    
    return deductions[partType]?.[grade] || 15;
  }

  private static getRepairCost(component: string): number {
    const repairCosts: Record<string, number> = {
      'screen': 80,
      'camera': 50,
      'audio': 30,
      'connectivity': 40,
      'touch': 60,
      'battery': 40
    };
    
    return repairCosts[component] || 25;
  }

  private static gradeToScore(grade: string): number {
    const scores: Record<string, number> = {
      'A+': 100, 'A': 90, 'B': 75, 'C': 60, 'D': 40, 'E': 20
    };
    return scores[grade] || 50;
  }

  private static scoreToGrade(score: number): string {
    if (score >= 95) return 'A+';
    if (score >= 85) return 'A';
    if (score >= 70) return 'B';
    if (score >= 55) return 'C';
    if (score >= 35) return 'D';
    return 'E';
  }

  /**
   * Génère un rapport détaillé de l'évaluation
   */
  static generateEvaluationReport(evaluation: StepByStepEvaluation): string {
    const completedSteps = evaluation.steps.filter(step => step.completed);
    const totalDeduction = evaluation.basePrice - evaluation.finalPrice;
    
    let report = `## Rapport d'évaluation - ${evaluation.deviceModel}\n\n`;
    report += `**Prix de base**: ${evaluation.basePrice}€\n`;
    report += `**Prix final**: ${evaluation.finalPrice}€\n`;
    report += `**Décote totale**: -${totalDeduction}€\n`;
    report += `**Confiance**: ${evaluation.confidence}%\n\n`;
    
    report += `### Détail par étape:\n\n`;
    
    completedSteps.forEach(step => {
      report += `**${step.stepName}**\n`;
      report += `- Impact: ${step.impact.percentage ? '-' + step.impact.priceDeduction + '%' : '-' + step.impact.priceDeduction + '€'}\n`;
      report += `- Raison: ${step.impact.reason}\n\n`;
    });
    
    if (evaluation.currentStep < evaluation.steps.length) {
      const nextStep = evaluation.steps[evaluation.currentStep];
      report += `### Prochaine étape:\n${nextStep.stepName}\n`;
    }
    
    return report;
  }
}

export const stepByStepPricingService = new StepByStepPricingService();