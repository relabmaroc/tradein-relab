// Couche d'adaptation pour compatibilité avec vocabulaire existant
import { RepairStatus } from "./repair-state-machine";

// Mapping des statuts existants vers les nouveaux statuts
export const StatusMap: Record<string, string> = {
  // Statuts existants (vocabulaire ancien) -> Nouveaux statuts
  "RECU": RepairStatus.RECEIVED,
  "DIAGNOSTIC": RepairStatus.DIAGNOSIS,
  "SANS_SOUCI": RepairStatus.NO_ISSUE_VERIFY,
  "A_REPARER": RepairStatus.NEEDS_REPAIR,
  "AVEC_SOUCI": RepairStatus.NEEDS_REPAIR,
  "REPARATION_NECESSAIRE": RepairStatus.NEEDS_REPAIR,
  "REPARATION_INTERNE": RepairStatus.INTERNAL_IN_PROGRESS,
  "REPARATION_EXTERNE": RepairStatus.EXTERNAL_IN_PROGRESS,
  "DEVIS_EXTERNE": RepairStatus.EXTERNAL_QUOTED,
  "VALIDATION_DEVIS": RepairStatus.EXTERNAL_AWAIT_APPROVAL,
  "EFFACEMENT_DONNEES": RepairStatus.DATA_WIPE,
  "NETTOYAGE": RepairStatus.CLEANING,
  "EMBALLAGE": RepairStatus.PACKAGING,
  "PRET_REVENTE": RepairStatus.READY_FOR_SALE,
  "CONTROLE_QUALITE": RepairStatus.QA_CHECK,
  "CLOTURE": RepairStatus.CLOSED,
  "ANNULE": RepairStatus.CANCELLED,
};

// Mapping inverse (nouveaux statuts -> vocabulaire ancien)
export const ReverseStatusMap: Record<string, string> = {
  [RepairStatus.RECEIVED]: "RECU",
  [RepairStatus.DIAGNOSIS]: "DIAGNOSTIC",
  [RepairStatus.NO_ISSUE_VERIFY]: "SANS_SOUCI",
  [RepairStatus.NEEDS_REPAIR]: "A_REPARER",
  [RepairStatus.INTERNAL_IN_PROGRESS]: "REPARATION_INTERNE",
  [RepairStatus.EXTERNAL_QUOTED]: "DEVIS_EXTERNE",
  [RepairStatus.EXTERNAL_AWAIT_APPROVAL]: "VALIDATION_DEVIS",
  [RepairStatus.EXTERNAL_IN_PROGRESS]: "REPARATION_EXTERNE",
  [RepairStatus.DATA_WIPE]: "EFFACEMENT_DONNEES",
  [RepairStatus.CLEANING]: "NETTOYAGE",
  [RepairStatus.PACKAGING]: "EMBALLAGE",
  [RepairStatus.READY_FOR_SALE]: "PRET_REVENTE",
  [RepairStatus.QA_CHECK]: "CONTROLE_QUALITE",
  [RepairStatus.CLOSED]: "CLOTURE",
  [RepairStatus.CANCELLED]: "ANNULE",
};

// Mapping pour l'origine des pièces
export const PartOriginMap: Record<string, string> = {
  "NEUF": "NEW",
  "RECONDITIONNE": "REFURBISHED",
  "CANNIBALISE": "CANNIBALIZED",
};

export const ReversePartOriginMap: Record<string, string> = {
  "NEW": "NEUF",
  "REFURBISHED": "RECONDITIONNE",
  "CANNIBALIZED": "CANNIBALISE",
};

// Fonction pour convertir un statut ancien vers nouveau
export function toModuleStatus(oldStatus: string): string {
  const normalized = oldStatus.toUpperCase().replace(/[- ]/g, "_");
  return StatusMap[normalized] || oldStatus;
}

// Fonction pour convertir un statut nouveau vers ancien
export function fromModuleStatus(newStatus: string): string {
  return ReverseStatusMap[newStatus] || newStatus;
}

// Fonction pour convertir l'origine d'une pièce ancien -> nouveau
export function toModulePartOrigin(oldOrigin: string): string {
  const normalized = oldOrigin.toUpperCase();
  return PartOriginMap[normalized] || oldOrigin;
}

// Fonction pour convertir l'origine d'une pièce nouveau -> ancien
export function fromModulePartOrigin(newOrigin: string): string {
  return ReversePartOriginMap[newOrigin] || newOrigin;
}

// Fonction pour adapter la sortie d'un repair order vers le vocabulaire ancien
export function adaptRepairOrderOut(repairOrder: any): any {
  return {
    ...repairOrder,
    statut: fromModuleStatus(repairOrder.status),
    type_reparation: repairOrder.repairType === "INTERNAL" ? "INTERNE" : 
                      repairOrder.repairType === "EXTERNAL" ? "EXTERNE" : 
                      repairOrder.repairType,
    priorite: repairOrder.priority?.toLowerCase(),
    cout_total: repairOrder.totalCost,
    jours_estimes: repairOrder.estimatedDays,
    entrepot_id: repairOrder.assignedWarehouseId,
    notes: repairOrder.notes,
    date_creation: repairOrder.createdAt,
    date_maj: repairOrder.updatedAt,
  };
}

// Fonction pour adapter les pièces vers le vocabulaire ancien
export function adaptPartOut(part: any): any {
  return {
    ...part,
    origine: fromModulePartOrigin(part.origin),
    quantite: part.quantity,
    cout_unitaire: part.unitCost,
    statut: part.status?.toLowerCase(),
  };
}

// Fonction pour adapter une réparation externe vers le vocabulaire ancien
export function adaptExternalRepairOut(externalRepair: any): any {
  return {
    ...externalRepair,
    fournisseur_id: externalRepair.vendorId,
    montant_devis: externalRepair.quoteAmount,
    document_devis: externalRepair.quoteDocument,
    date_devis: externalRepair.quotedAt,
    approuve_par: externalRepair.approvedBy,
    date_approbation: externalRepair.approvedAt,
    approuve: externalRepair.approved,
    raison_rejet: externalRepair.rejectionReason,
    envoye_fournisseur: externalRepair.sentToVendorAt,
    retour: externalRepair.returnedAt,
    montant_facture: externalRepair.invoiceAmount,
    document_facture: externalRepair.invoiceDocument,
    statut_paiement: externalRepair.paymentStatus?.toLowerCase(),
  };
}
