import * as XLSX from 'xlsx';
import type { TradeIn } from '@shared/schema';

interface ExportOptions {
  tradeIns: any[];
  shopName?: string;
  dateFrom?: string;
  dateTo?: string;
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatCurrency(amount: number | null | undefined, currency = 'MAD'): string {
  if (amount == null) return '';
  return `${Number(amount).toFixed(2)} ${currency}`;
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: 'En attente',
    approved: 'Approuvé',
    rejected: 'Rejeté',
    completed: 'Terminé',
    signed: 'Signé',
    pending_review: 'En révision',
    validated: 'Validé',
  };
  return labels[status] || status;
}

function getConditionLabel(condition: string): string {
  const labels: Record<string, string> = {
    excellent: 'Excellent',
    good: 'Bon',
    fair: 'Passable',
    poor: 'Mauvais',
  };
  return labels[condition] || condition;
}

export function generateTradeInsExcel(options: ExportOptions): Buffer {
  const { tradeIns, shopName, dateFrom, dateTo } = options;

  const wb = XLSX.utils.book_new();

  // ── Sheet 1: Summary ──────────────────────────────────────────────────────
  const totalValue = tradeIns.reduce((sum, t) => sum + (t.finalPrice || t.evaluationValue || 0), 0);
  const approved = tradeIns.filter(t => ['approved', 'completed', 'signed'].includes(t.status));
  const rejected = tradeIns.filter(t => t.status === 'rejected');
  const pending = tradeIns.filter(t => ['pending', 'pending_review'].includes(t.status));

  const summaryData = [
    ['RAPPORT DE REPRISES', ''],
    ['', ''],
    ['Boutique', shopName || 'Toutes'],
    ['Période', dateFrom && dateTo ? `${dateFrom} - ${dateTo}` : 'Toute la période'],
    ['Généré le', new Date().toLocaleDateString('fr-FR')],
    ['', ''],
    ['STATISTIQUES', ''],
    ['Total des dossiers', tradeIns.length],
    ['Dossiers approuvés', approved.length],
    ['Dossiers rejetés', rejected.length],
    ['Dossiers en attente', pending.length],
    ['', ''],
    ['Valeur totale des reprises', formatCurrency(totalValue)],
    ['Valeur moyenne', formatCurrency(approved.length ? totalValue / approved.length : 0)],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  wsSummary['!cols'] = [{ wch: 30 }, { wch: 25 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Résumé');

  // ── Sheet 2: All Trade-Ins ────────────────────────────────────────────────
  const headers = [
    'N° Dossier',
    'Date de création',
    'Marque',
    'Modèle',
    'Stockage',
    'Couleur',
    'IMEI',
    'État cosmétique',
    'Prix d\'évaluation',
    'Prix final',
    'Statut',
    'Nom client',
    'Prénom client',
    'Téléphone client',
    'N° CIN',
    'RIB',
    'Orange Money',
    'Vendeur (POS)',
    'Code magasin',
    'Raison du rejet',
  ];

  const rows = tradeIns.map(t => {
    const ci = (t.customerInfo || {}) as any;
    const bp = (t.buyerProfile || {}) as any;
    return [
      t.id,
      formatDate(t.createdAt),
      t.deviceBrand || '',
      t.deviceModel || '',
      t.deviceStorage || '',
      t.deviceColor || '',
      t.imei || '',
      getConditionLabel(t.deviceCondition || ''),
      t.evaluationValue != null ? Number(t.evaluationValue) : '',
      t.finalPrice != null ? Number(t.finalPrice) : '',
      getStatusLabel(t.status || ''),
      ci.lastName || '',
      ci.firstName || '',
      ci.phone || '',
      ci.idNumber || '',
      ci.rib || '',
      ci.orangeMoneyNumber || '',
      bp.posSellerCode || '',
      bp.storeCode || '',
      t.rejectionReason || '',
    ];
  });

  const wsData = [headers, ...rows];
  const wsTradeIns = XLSX.utils.aoa_to_sheet(wsData);
  
  // Column widths
  wsTradeIns['!cols'] = [
    { wch: 10 }, { wch: 14 }, { wch: 14 }, { wch: 22 }, { wch: 10 },
    { wch: 12 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
    { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 14 },
    { wch: 34 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 30 },
  ];

  // Style header row bold
  wsTradeIns['!rows'] = [{ hpt: 18 }];

  XLSX.utils.book_append_sheet(wb, wsTradeIns, 'Toutes les reprises');

  // ── Sheet 3: Approved only ────────────────────────────────────────────────
  const approvedRows = approved.map(t => {
    const ci = (t.customerInfo || {}) as any;
    const bp = (t.buyerProfile || {}) as any;
    return [
      t.id,
      formatDate(t.createdAt),
      t.deviceBrand || '',
      t.deviceModel || '',
      t.deviceStorage || '',
      t.imei || '',
      t.finalPrice != null ? Number(t.finalPrice) : (t.evaluationValue != null ? Number(t.evaluationValue) : ''),
      ci.lastName || '',
      ci.firstName || '',
      ci.phone || '',
      ci.rib || '',
      ci.orangeMoneyNumber || '',
      bp.posSellerCode || '',
    ];
  });

  const approvedHeaders = [
    'N° Dossier', 'Date', 'Marque', 'Modèle', 'Stockage', 'IMEI',
    'Prix final', 'Nom', 'Prénom', 'Téléphone', 'RIB', 'Orange Money', 'POS Vendeur'
  ];

  const wsApproved = XLSX.utils.aoa_to_sheet([approvedHeaders, ...approvedRows]);
  wsApproved['!cols'] = approvedHeaders.map(() => ({ wch: 16 }));
  XLSX.utils.book_append_sheet(wb, wsApproved, 'Reprises approuvées');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return buffer;
}
