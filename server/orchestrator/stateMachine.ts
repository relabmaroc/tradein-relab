import { z } from 'zod';
import {
  BusinessStep,
  businessStepSchema,
  OrchestratorResponse,
  OrchestratorDecision,
  OrchestratorRequirement,
  OrchestratorError,
  BusinessMeta,
  RepairComponent,
  PartsAvailabilityItem,
  CannibalizationOption,
  RepairAction,
  businessStepValues
} from '@shared/schema';

// ===== STATE MACHINE CONFIGURATION =====

// State graph definition
interface StateTransition {
  from: BusinessStep;
  to: BusinessStep[];
  guards?: string[];
  required?: string[];
}

const stateGraph: StateTransition[] = [
  // Initial states
  { from: "pending" as BusinessStep, to: ["internal.check_parts", "external.awaiting_validation_quote"] },
  
  // Internal workflow
  { from: "internal.check_parts", to: ["internal.repair_in_progress", "internal.awaiting_validation_purchase"] },
  { from: "internal.awaiting_validation_purchase", to: ["internal.purchase_order_created"], required: ["purchaseRequest"] },
  { from: "internal.purchase_order_created", to: ["internal.awaiting_delivery"] },
  { from: "internal.awaiting_delivery", to: ["internal.repair_in_progress"] },
  { from: "internal.repair_in_progress", to: ["internal.packaging"] },
  { from: "internal.packaging", to: ["internal.available"], required: ["packagingInfo"] },
  { from: "internal.available", to: [] }, // Terminal state
  
  // External workflow
  { from: "external.awaiting_validation_quote", to: ["external.logistics_pre_deposit"], required: ["repairCost", "externalProviderName"] },
  { from: "external.logistics_pre_deposit", to: ["external.deposited_at_provider"], required: ["logistics"] },
  { from: "external.deposited_at_provider", to: ["external.payment_in_progress"] },
  { from: "external.payment_in_progress", to: ["external.pickup_scheduled"], required: ["payment"] },
  { from: "external.pickup_scheduled", to: ["external.received_qc"] },
  { from: "external.received_qc", to: ["external.available"], required: ["qcResult"] },
  { from: "external.available", to: [] }, // Terminal state
];

// Required fields by step
const stepRequirements: Record<string, string[]> = {
  "internal.check_parts": ["repairComponents"],
  "internal.awaiting_validation_purchase": ["purchaseRequest.unitPrice", "purchaseRequest.supplier", "purchaseRequest.etaDays"],
  "internal.repair_in_progress": ["partsAvailability"],
  "internal.packaging": ["packagingInfo.date", "packagingInfo.operator"],
  "external.awaiting_validation_quote": ["repairCost", "externalProviderName"],
  "external.logistics_pre_deposit": ["logistics.carrier"],
  "external.payment_in_progress": ["payment.amount", "payment.method"],
  "external.received_qc": ["qcResult.status"]
};

// ===== ORCHESTRATOR ENGINE =====

export interface OrchestrationContext {
  tradeInId: number;
  currentStep: BusinessStep;
  repairComponents?: RepairComponent[];
  partsAvailability?: PartsAvailabilityItem[];
  cannibalizationOptions?: CannibalizationOption[];
  repairActions?: RepairAction[];
  businessMeta?: BusinessMeta;
  repairCost?: number;
  externalProviderName?: string;
}

export interface OrchestrationIntent {
  userInput: string;
  targetStep?: BusinessStep;
  payload?: any;
}

export class RepairOrchestrator {
  
  /**
   * Main orchestration function - classifies intent and returns plan
   */
  static orchestrate(context: OrchestrationContext, intent: OrchestrationIntent): OrchestratorResponse {
    try {
      // 1. Parse user intent and classify case
      const decision = this.classifyIntent(intent, context);
      
      // 2. Validate transition
      const validationResult = this.validateTransition(context.currentStep, decision.businessStep, context, intent.payload);
      
      // 3. Generate patch payload
      const patchPayload = this.generatePatchPayload(decision, context, intent.payload);
      
      // 4. Generate requirements and checklist
      const requirements = this.generateRequirements(decision.businessStep, context);
      const checklist = this.generateChecklist(decision.businessStep);
      
      return {
        decision,
        patchPayload,
        requirements,
        nextChecklist: checklist,
        errors: validationResult.errors,
        meta: intent.payload?.businessMeta || context.businessMeta || {}
      };
      
    } catch (error) {
      return {
        decision: {
          case: "internal",
          businessStep: context.currentStep,
          explanation: "Erreur lors de l'orchestration"
        },
        patchPayload: this.getDefaultPatchPayload(context),
        requirements: [],
        nextChecklist: [],
        errors: [{
          code: "VALIDATION",
          message: error instanceof Error ? error.message : "Erreur inconnue",
          hint: "Vérifiez les données d'entrée"
        }],
        meta: {}
      };
    }
  }
  
  /**
   * Classify user intent into business decision
   */
  private static classifyIntent(intent: OrchestrationIntent, context: OrchestrationContext): OrchestratorDecision {
    const input = intent.userInput.toLowerCase();
    
    // Rule-based classification (can be replaced by AI later)
    if (input.includes("interne") || input.includes("internal")) {
      if (input.includes("pièce") && input.includes("disponible")) {
        return {
          case: "internal",
          businessStep: "internal.repair_in_progress",
          explanation: "Pièce disponible, on peut démarrer la réparation en interne."
        };
      } else if (input.includes("manque") || input.includes("pas de")) {
        return {
          case: "internal", 
          businessStep: "internal.awaiting_validation_purchase",
          explanation: "Pièce manquante. Demande d'achat requise avant réparation."
        };
      } else {
        return {
          case: "internal",
          businessStep: "internal.check_parts",
          explanation: "Démarrage du processus de réparation interne avec vérification des pièces."
        };
      }
    } else if (input.includes("externe") || input.includes("external") || input.includes("prestataire")) {
      return {
        case: "external",
        businessStep: "external.awaiting_validation_quote",
        explanation: "Cas non réalisable en interne. Devis externe à valider."
      };
    } else if (intent.targetStep) {
      // Direct step transition
      const isInternal = intent.targetStep.startsWith("internal.");
      return {
        case: isInternal ? "internal" : "external",
        businessStep: intent.targetStep,
        explanation: `Transition directe vers ${intent.targetStep}`
      };
    } else {
      // Default to internal check
      return {
        case: "internal",
        businessStep: "internal.check_parts", 
        explanation: "Démarrage du processus par défaut avec vérification des pièces."
      };
    }
  }
  
  /**
   * Validate state transition and requirements
   */
  private static validateTransition(from: BusinessStep, to: BusinessStep, context: OrchestrationContext, payload?: any): {
    valid: boolean;
    errors: OrchestratorError[];
  } {
    const errors: OrchestratorError[] = [];
    
    // Find valid transitions
    const transition = stateGraph.find(t => t.from === from);
    if (!transition) {
      errors.push({
        code: "VALIDATION",
        message: `État source invalide: ${from}`,
        hint: "Vérifiez l'état actuel du trade-in"
      });
      return { valid: false, errors };
    }
    
    if (!transition.to.includes(to)) {
      errors.push({
        code: "VALIDATION", 
        message: `Transition invalide de ${from} vers ${to}`,
        hint: `Transitions valides: ${transition.to.join(', ')}`
      });
      return { valid: false, errors };
    }
    
    // Validate step requirements
    const requiredFields = stepRequirements[to] || [];
    for (const field of requiredFields) {
      if (!this.validateRequiredField(field, context, payload)) {
        errors.push({
          code: "MISSING",
          message: `Champ requis manquant: ${field}`,
          hint: this.getFieldWhy(field.split('.').pop() || field)
        });
      }
    }
    
    return { valid: errors.length === 0, errors };
  }
  
  /**
   * Validate a required field is present
   */
  private static validateRequiredField(field: string, context: OrchestrationContext, payload?: any): boolean {
    // Check in context first
    if (field === "repairComponents" && context.repairComponents && context.repairComponents.length > 0) {
      return true;
    }
    if (field === "repairCost" && context.repairCost && context.repairCost > 0) {
      return true;
    }
    if (field === "externalProviderName" && context.externalProviderName) {
      return true;
    }
    if (field === "partsAvailability" && context.partsAvailability && context.partsAvailability.length > 0) {
      return true;
    }
    
    // Check in payload
    if (!payload) return false;
    
    if (field.startsWith("purchaseRequest.")) {
      const subField = field.replace("purchaseRequest.", "");
      return payload.businessMeta?.purchaseRequest?.[subField] !== undefined;
    }
    if (field.startsWith("logistics.")) {
      const subField = field.replace("logistics.", "");
      return payload.businessMeta?.logistics?.[subField] !== undefined;
    }
    if (field.startsWith("payment.")) {
      const subField = field.replace("payment.", "");
      return payload.businessMeta?.payment?.[subField] !== undefined;
    }
    if (field.startsWith("qcResult.")) {
      const subField = field.replace("qcResult.", "");
      return payload.businessMeta?.qcResult?.[subField] !== undefined;
    }
    if (field.startsWith("packagingInfo.")) {
      const subField = field.replace("packagingInfo.", "");
      return payload.businessMeta?.packagingInfo?.[subField] !== undefined;
    }
    
    // Direct payload fields
    if (field === "repairCost") return payload.repairCost !== undefined;
    if (field === "externalProviderName") return payload.externalProviderName !== undefined;
    
    return false;
  }
  
  /**
   * Generate patch payload for PATCH request
   */
  private static generatePatchPayload(decision: OrchestratorDecision, context: OrchestrationContext, payload?: any): any {
    const basePayload: any = {
      needsRepair: true,
      repairProvider: decision.case,
      repairStatus: this.mapBusinessStepToRepairStatus(decision.businessStep),
      businessFlow: decision.case,
      businessStep: decision.businessStep,
      repairComponents: context.repairComponents || [],
      partsAvailability: context.partsAvailability || [],
      cannibalizationOptions: context.cannibalizationOptions || [],
      repairActions: [
        ...(context.repairActions || []),
        {
          action: decision.businessStep.replace('.', '_'),
          timestamp: new Date().toISOString(),
          details: decision.explanation
        }
      ]
    };
    
    // Add specific fields based on step
    if (decision.case === "external") {
      basePayload.externalProviderName = payload?.externalProviderName || context.externalProviderName;
      basePayload.repairCost = payload?.repairCost || context.repairCost || 0;
    }
    
    if (payload?.businessMeta) {
      basePayload.businessMeta = payload.businessMeta;
    }
    
    // Always include repairDetails if available
    if (payload?.repairDetails) {
      basePayload.repairDetails = payload.repairDetails;
    }
    
    return basePayload;
  }
  
  /**
   * Map business step to legacy repair status
   */
  private static mapBusinessStepToRepairStatus(step: BusinessStep | "pending"): string {
    const stepStr = step.toString();
    if (stepStr.includes("awaiting") || stepStr.includes("pending") || stepStr === "pending") {
      return "pending";
    } else if (stepStr.includes("in_progress") || stepStr.includes("repair") || stepStr.includes("packaging")) {
      return "in_progress";
    } else if (stepStr.includes("waiting") || stepStr.includes("awaiting_delivery")) {
      return "waiting_parts";
    } else if (stepStr.includes("available") || stepStr.includes("completed")) {
      return "completed";
    } else {
      return "pending";
    }
  }
  
  /**
   * Generate requirements for current step
   */
  private static generateRequirements(step: BusinessStep, context: OrchestrationContext): OrchestratorRequirement[] {
    const requirements: OrchestratorRequirement[] = [];
    const requiredFields = stepRequirements[step] || [];
    
    requiredFields.forEach(field => {
      if (field.startsWith("purchaseRequest.")) {
        const subField = field.replace("purchaseRequest.", "");
        requirements.push({
          field: `meta.purchaseRequest.${subField}`,
          why: this.getFieldWhy(subField),
          example: this.getFieldExample(subField)
        });
      } else if (field.startsWith("logistics.")) {
        const subField = field.replace("logistics.", "");
        requirements.push({
          field: `meta.logistics.${subField}`,
          why: this.getFieldWhy(subField),
          example: this.getFieldExample(subField)
        });
      } else {
        requirements.push({
          field,
          why: this.getFieldWhy(field),
          example: this.getFieldExample(field)
        });
      }
    });
    
    return requirements;
  }
  
  /**
   * Generate next steps checklist
   */
  private static generateChecklist(step: BusinessStep): string[] {
    const checklists: Record<string, string[]> = {
      "internal.check_parts": [
        "Vérifier la disponibilité des pièces requises",
        "Si disponible → passer à 'internal.repair_in_progress'",
        "Si manquant → passer à 'internal.awaiting_validation_purchase'"
      ],
      "internal.awaiting_validation_purchase": [
        "Valider la demande d'achat (prix, fournisseur, délai)",
        "Créer le PO et passer en 'internal.purchase_order_created'",
        "Attendre la livraison puis relancer 'internal.repair_in_progress'"
      ],
      "internal.repair_in_progress": [
        "Effectuer la réparation",
        "Passer à l'étape 'internal.packaging' puis 'internal.available'",
        "Mettre à jour 'repairStatus=completed' une fois terminé"
      ],
      "external.awaiting_validation_quote": [
        "Valider le devis externe (prix, prestataire, délai)",
        "Organiser la logistique de dépôt",
        "Passer à 'external.logistics_pre_deposit'"
      ],
      "external.logistics_pre_deposit": [
        "Organiser le transport vers le prestataire",
        "Renseigner les informations de transporteur",
        "Passer à 'external.deposited_at_provider'"
      ]
    };
    
    return checklists[step] || [`Poursuivre le workflow pour l'étape ${step}`];
  }
  
  /**
   * Helper methods for field descriptions
   */
  private static getFieldWhy(field: string): string {
    const descriptions: Record<string, string> = {
      "unitPrice": "Nécessaire pour la validation d'achat",
      "supplier": "Identifier le fournisseur",
      "etaDays": "Prévoir le délai",
      "carrier": "Identifier le transporteur",
      "repairCost": "Coût de la réparation externe",
      "externalProviderName": "Nom du prestataire externe"
    };
    return descriptions[field] || `Champ requis pour l'étape`;
  }
  
  private static getFieldExample(field: string): string {
    const examples: Record<string, string> = {
      "unitPrice": "39.00",
      "supplier": "SupplierX",
      "etaDays": "3",
      "carrier": "DHL Express",
      "repairCost": "120.00",
      "externalProviderName": "Prestataire A+"
    };
    return examples[field] || "valeur_exemple";
  }
  
  /**
   * Default patch payload fallback
   */
  private static getDefaultPatchPayload(context: OrchestrationContext): any {
    return {
      needsRepair: true,
      repairProvider: "internal",
      repairStatus: "pending",
      businessFlow: "internal",
      businessStep: context.currentStep,
      repairComponents: context.repairComponents || [],
      partsAvailability: context.partsAvailability || [],
      cannibalizationOptions: context.cannibalizationOptions || [],
      repairActions: context.repairActions || []
    };
  }
}