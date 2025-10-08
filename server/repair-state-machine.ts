// Machine d'états pour le workflow de réparation

export const RepairStatus = {
  RECEIVED: 'RECEIVED',
  DIAGNOSIS: 'DIAGNOSIS',
  NO_ISSUE_VERIFY: 'NO_ISSUE_VERIFY',
  DATA_WIPE: 'DATA_WIPE',
  CLEANING: 'CLEANING',
  PACKAGING: 'PACKAGING',
  READY_FOR_SALE: 'READY_FOR_SALE',
  NEEDS_REPAIR: 'NEEDS_REPAIR',
  INTERNAL_IN_PROGRESS: 'INTERNAL_IN_PROGRESS',
  EXTERNAL_QUOTED: 'EXTERNAL_QUOTED',
  EXTERNAL_AWAIT_APPROVAL: 'EXTERNAL_AWAIT_APPROVAL',
  EXTERNAL_IN_PROGRESS: 'EXTERNAL_IN_PROGRESS',
  QA_CHECK: 'QA_CHECK',
  CLOSED: 'CLOSED',
  CANCELLED: 'CANCELLED',
} as const;

export type RepairStatusType = typeof RepairStatus[keyof typeof RepairStatus];

// Table de transitions valides
export const VALID_TRANSITIONS: Record<string, string[]> = {
  [RepairStatus.RECEIVED]: [RepairStatus.DIAGNOSIS, RepairStatus.CANCELLED],
  [RepairStatus.DIAGNOSIS]: [
    RepairStatus.NO_ISSUE_VERIFY,
    RepairStatus.NEEDS_REPAIR,
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.NO_ISSUE_VERIFY]: [RepairStatus.DATA_WIPE, RepairStatus.CANCELLED],
  [RepairStatus.DATA_WIPE]: [RepairStatus.CLEANING, RepairStatus.CANCELLED],
  [RepairStatus.CLEANING]: [RepairStatus.PACKAGING, RepairStatus.CANCELLED],
  [RepairStatus.PACKAGING]: [RepairStatus.READY_FOR_SALE, RepairStatus.CANCELLED],
  [RepairStatus.READY_FOR_SALE]: [RepairStatus.CLOSED],
  [RepairStatus.NEEDS_REPAIR]: [
    RepairStatus.INTERNAL_IN_PROGRESS,
    RepairStatus.EXTERNAL_QUOTED,
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.INTERNAL_IN_PROGRESS]: [
    RepairStatus.QA_CHECK,
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.EXTERNAL_QUOTED]: [
    RepairStatus.EXTERNAL_AWAIT_APPROVAL,
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.EXTERNAL_AWAIT_APPROVAL]: [
    RepairStatus.EXTERNAL_IN_PROGRESS,
    RepairStatus.NEEDS_REPAIR, // Rejected - back to needs repair
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.EXTERNAL_IN_PROGRESS]: [
    RepairStatus.QA_CHECK,
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.QA_CHECK]: [
    RepairStatus.DATA_WIPE,
    RepairStatus.NEEDS_REPAIR, // Failed QA - back to needs repair
    RepairStatus.CANCELLED,
  ],
  [RepairStatus.CLOSED]: [],
  [RepairStatus.CANCELLED]: [],
};

// Vérifier si une transition est valide
export function isValidTransition(from: string, to: string): boolean {
  const validNextStates = VALID_TRANSITIONS[from];
  if (!validNextStates) return false;
  return validNextStates.includes(to);
}

// Vérifier si un statut est valide
export function isValidStatus(status: string): boolean {
  return Object.values(RepairStatus).includes(status as RepairStatusType);
}

// Préconditions pour les actions métier
export const ACTION_PRECONDITIONS = {
  ASSIGN_INTERNAL: [RepairStatus.NEEDS_REPAIR],
  REQUEST_EXTERNAL: [RepairStatus.NEEDS_REPAIR],
  APPROVE_EXTERNAL: [RepairStatus.EXTERNAL_AWAIT_APPROVAL],
  DATA_WIPE: [
    RepairStatus.NO_ISSUE_VERIFY,
    RepairStatus.QA_CHECK,
  ],
};

export function canPerformAction(
  currentStatus: string,
  action: keyof typeof ACTION_PRECONDITIONS
): boolean {
  const allowedStatuses = ACTION_PRECONDITIONS[action];
  return allowedStatuses.includes(currentStatus);
}
