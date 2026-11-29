import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  Check,
  Copy,
  Download,
  EyeOff,
  FileSpreadsheet,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InlineAlert,
  Input,
  RoleGateBanner,
  SectionHeader,
  Select,
  StatCard,
  Tabs,
  Toast,
  formatIdr,
} from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type {
  BranchId,
  ModuleDescriptor,
  RepairTicket,
  ReworkCauseCode,
  StockMovement,
  StockSku,
} from '../../types/domain';

type AnalyticsTab = 'overview' | 'commissions' | 'export';
type ExportFormat = 'jurnal' | 'accurate' | 'coretax' | 'quickbooks' | 'xero';
type CommissionMode = 'tiered_split' | 'flat_rate';
type DateRangeFilter = 'all' | '30d' | '7d';

const REWORK_CAUSES: {
  code: ReworkCauseCode;
  labelEn: string;
  labelId: string;
  colorClass: string;
}[] = [
  {
    code: 'PART_DEFECT',
    labelEn: 'Part Defect / DOA',
    labelId: 'Suku Cadang Cacat / DOA',
    colorClass: 'bg-rose-500',
  },
  {
    code: 'WORKMANSHIP',
    labelEn: 'Workmanship',
    labelId: 'Kualitas Pengerjaan',
    colorClass: 'bg-amber-500',
  },
  {
    code: 'MISDIAGNOSIS',
    labelEn: 'Misdiagnosis',
    labelId: 'Kesalahan Diagnosis',
    colorClass: 'bg-indigo-500',
  },
  {
    code: 'NEW_DAMAGE',
    labelEn: 'New Damage',
    labelId: 'Kerusakan Baru',
    colorClass: 'bg-purple-500',
  },
  {
    code: 'SOFTWARE_OS',
    labelEn: 'Software / OS',
    labelId: 'Perangkat Lunak / OS',
    colorClass: 'bg-emerald-500',
  },
];

const SEEDED_FALLBACK_TECHS = [
  { key: 'budi', name: 'Budi', tier: 'L2' },
  { key: 'raka', name: 'Raka', tier: 'L3' },
  { key: 'sinta', name: 'Sinta', tier: 'L1' },
  { key: 'hendra', name: 'Hendra', tier: 'L4' },
];

function percentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sortedValues.length) - 1;
  return sortedValues[Math.max(0, Math.min(sortedValues.length - 1, idx))];
}

function formatDurationMinutes(minutes: number): string {
  if (minutes <= 0) return '0m';
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = minutes / 60;
  return `${hours.toFixed(1)}h`;
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

function sumSkuOnHand(sku: StockSku, branchFilter: 'all' | BranchId): number {
  if (branchFilter !== 'all') {
    return sku.onHandByBranch[branchFilter] ?? 0;
  }
  return Object.values(sku.onHandByBranch).reduce((acc, qty) => acc + qty, 0);
}

function getTicketRevenueBase(
  ticket: RepairTicket,
  invoiceTotalByTicket: Map<string, number>
): number {
  const invoiced = invoiceTotalByTicket.get(ticket.id);
  if (invoiced !== undefined) return invoiced;
  if (ticket.isWarrantyClaim) return 0;
  const selectedOpt = ticket.quotation?.options.find(
    (o) => o.id === ticket.quotation?.selectedOptionId
  );
  if (selectedOpt) return selectedOpt.totalIdr;
  if (ticket.quotation?.options[0]) return ticket.quotation.options[0].totalIdr;
  return Math.round(
    (ticket.snapshot.estimatedMinIdr + ticket.snapshot.estimatedMaxIdr) / 2
  );
}

function tierFromRole(role: string): string {
  if (role === 'tech_l1') return 'L1';
  if (role === 'tech_l2') return 'L2';
  if (role === 'tech_l3') return 'L3';
  if (role === 'tech_l4') return 'L4';
  if (role === 'lead_tech') return 'Lead';
  return 'L2';
}

export const AnalyticsModule: React.FC = () => {
  const {
    tickets,
    skus,
    movements,
    invoices,
    users,
    branches,
    effectiveRole,
    policy,
    lang,
    branchId,
  } = useShopStore();
  const isEn = lang === 'en';

  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [branchFilter, setBranchFilter] = useState<'all' | BranchId>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');

  const [commissionMode, setCommissionMode] =
    useState<CommissionMode>('tiered_split');
  const [splitPct, setSplitPct] = useState<number>(30);
  const [redoPenaltyIdr, setRedoPenaltyIdr] = useState<number>(50000);

  const [exportFormat, setExportFormat] = useState<ExportFormat>('jurnal');
  const [showRawCsv, setShowRawCsv] = useState<boolean>(false);
  const [copiedCsv, setCopiedCsv] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const canSeeCostsAndMargins =
    policy.shopMode === 'solo_counter' ||
    ACTOR_SHELLS[effectiveRole].canSeeCostsAndMargins;
  const isCostMasked = !canSeeCostsAndMargins;

  const maskIdr = (amount: number): string =>
    isCostMasked ? 'Rp ••••••' : formatIdr(amount);

  const skuById = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);

  const dateCutoffMs = useMemo(() => {
    if (dateRange === 'all') return null;
    const days = dateRange === '7d' ? 7 : 30;
    return Date.now() - days * 86400000;
  }, [dateRange]);

  const scopedTickets = useMemo(
    () =>
      tickets.filter((t) => {
        if (branchFilter !== 'all' && t.branchId !== branchFilter) return false;
        if (dateCutoffMs !== null) {
          const ts = Date.parse(t.updatedAt || t.createdAt);
          if (!Number.isNaN(ts) && ts < dateCutoffMs) return false;
        }
        return true;
      }),
    [tickets, branchFilter, dateCutoffMs]
  );

  const scopedInvoices = useMemo(
    () =>
      invoices.filter((inv) => {
        if (branchFilter !== 'all' && inv.branchId !== branchFilter)
          return false;
        if (dateCutoffMs !== null) {
          const ts = Date.parse(inv.paidAt);
          if (!Number.isNaN(ts) && ts < dateCutoffMs) return false;
        }
        return true;
      }),
    [invoices, branchFilter, dateCutoffMs]
  );

  const scopedMovements = useMemo(
    () =>
      movements.filter((mov) => {
        if (branchFilter !== 'all' && mov.branchId !== branchFilter)
          return false;
        if (dateCutoffMs !== null) {
          const ts = Date.parse(mov.timestamp);
          if (!Number.isNaN(ts) && ts < dateCutoffMs) return false;
        }
        return true;
      }),
    [movements, branchFilter, dateCutoffMs]
  );

  const invoiceTotalByTicket = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of scopedInvoices) {
      map.set(inv.ticketId, (map.get(inv.ticketId) ?? 0) + inv.totalIdr);
    }
    return map;
  }, [scopedInvoices]);

  // 1. Operational & Quality KPIs (derived live from scoped records)
  const kpis = useMemo(() => {
    const nonHoldTatMinutes = scopedTickets
      .filter(
        (t) =>
          t.slaElapsedMinutes > 0 ||
          (t.stage !== 'triage_hold' && t.stage !== 'awaiting_approval')
      )
      .map((t) => t.slaElapsedMinutes)
      .filter((m) => m > 0)
      .sort((a, b) => a - b);

    const medianTatMin = percentile(nonHoldTatMinutes, 50);
    const p90TatMin = percentile(nonHoldTatMinutes, 90);

    const evaluatedTickets = scopedTickets.filter((t) =>
      t.issues.some(
        (iss) =>
          iss.qualityChecks.length > 0 ||
          iss.repairActions.length > 0 ||
          t.stage === 'ready_for_pickup' ||
          t.stage === 'closed'
      )
    );
    const firstPassOk = evaluatedTickets.filter((t) =>
      t.issues.every(
        (iss) =>
          iss.reworkCount === 0 &&
          !iss.qualityChecks.some((qc) => qc.qaOutcome === 'fail')
      )
    ).length;
    const fpyPct =
      evaluatedTickets.length > 0
        ? Math.round((firstPassOk / evaluatedTickets.length) * 100)
        : 100;

    const warrantyCount = scopedTickets.filter(
      (t) => t.isWarrantyClaim || Boolean(t.priorTicketId)
    ).length;
    const warrantyRatePct =
      scopedTickets.length > 0
        ? ((warrantyCount / scopedTickets.length) * 100).toFixed(1)
        : '0.0';

    const quotedTickets = scopedTickets.filter((t) => Boolean(t.quotation));
    const approvedQuotes = quotedTickets.filter(
      (t) => t.quotation?.status === 'approved'
    ).length;
    const quoteConversionPct =
      quotedTickets.length > 0
        ? Math.round((approvedQuotes / quotedTickets.length) * 100)
        : 0;

    const totalInventoryValuationIdr = skus.reduce(
      (sum, sku) => sum + sku.unitCostIdr * sumSkuOnHand(sku, branchFilter),
      0
    );
    const consumedCogsIdr = scopedMovements
      .filter((m) => m.type === 'CONSUME')
      .reduce((sum, m) => {
        const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
        return sum + (m.costIdr ?? skuCost * m.qty);
      }, 0);
    const stockTurns =
      totalInventoryValuationIdr > 0
        ? (consumedCogsIdr / totalInventoryValuationIdr).toFixed(2)
        : '0.00';

    const referenceNowMs = Date.now();
    const deadStockCutoffMs = 180 * 24 * 60 * 60 * 1000;
    const recentSkuActivity = new Set<string>();
    for (const m of scopedMovements) {
      if (m.type === 'CONSUME' || m.type === 'RESERVE') {
        const ts = Date.parse(m.timestamp);
        if (Number.isNaN(ts) || referenceNowMs - ts <= deadStockCutoffMs) {
          recentSkuActivity.add(m.skuId);
        }
      }
    }
    const deadStockSkus = skus.filter(
      (sku) =>
        sumSkuOnHand(sku, branchFilter) > 0 && !recentSkuActivity.has(sku.id)
    );
    const deadStockValuationIdr = deadStockSkus.reduce(
      (sum, sku) => sum + sku.unitCostIdr * sumSkuOnHand(sku, branchFilter),
      0
    );

    return {
      medianTatMin,
      p90TatMin,
      fpyPct,
      firstPassOk,
      evaluatedCount: evaluatedTickets.length,
      warrantyCount,
      warrantyRatePct,
      approvedQuotes,
      quotedCount: quotedTickets.length,
      quoteConversionPct,
      stockTurns,
      deadStockCount: deadStockSkus.length,
      deadStockValuationIdr,
    };
  }, [scopedTickets, skus, scopedMovements, skuById, branchFilter]);

  // 2. Rework Pareto Breakdown by ReworkCauseCode
  const reworkPareto = useMemo(() => {
    const counts = new Map<ReworkCauseCode, number>(
      REWORK_CAUSES.map((c) => [c.code, 0])
    );
    for (const ticket of scopedTickets) {
      for (const issue of ticket.issues) {
        if (issue.lastReworkCause) {
          counts.set(
            issue.lastReworkCause,
            (counts.get(issue.lastReworkCause) ?? 0) +
              Math.max(1, issue.reworkCount)
          );
        } else if (issue.reworkCount > 0) {
          counts.set(
            'WORKMANSHIP',
            (counts.get('WORKMANSHIP') ?? 0) + issue.reworkCount
          );
        }
      }
    }
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
    const rows = REWORK_CAUSES.map((cause) => {
      const count = counts.get(cause.code) ?? 0;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { ...cause, count, pct };
    }).sort((a, b) => b.count - a.count);

    return { rows, total };
  }, [scopedTickets]);

  // 3. Financial Margin & SHOP_DAMAGE Breakage Ledger
  const financials = useMemo(() => {
    const realizedRevenueIdr = scopedInvoices.reduce(
      (sum, inv) => sum + inv.totalIdr,
      0
    );
    const partCogsIdr = scopedMovements
      .filter((m) => m.type === 'CONSUME')
      .reduce((sum, m) => {
        const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
        return sum + (m.costIdr ?? skuCost * m.qty);
      }, 0);

    const breakageMovements = scopedMovements.filter(
      (m) => m.type === 'SHOP_DAMAGE'
    );
    const shopDamageLossIdr = breakageMovements.reduce((sum, m) => {
      const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
      return sum + (m.costIdr ?? skuCost * m.qty);
    }, 0);

    const netGrossMarginIdr =
      realizedRevenueIdr - partCogsIdr - shopDamageLossIdr;
    const netMarginPct =
      realizedRevenueIdr > 0
        ? ((netGrossMarginIdr / realizedRevenueIdr) * 100).toFixed(1)
        : '0.0';

    return {
      realizedRevenueIdr,
      partCogsIdr,
      shopDamageLossIdr,
      netGrossMarginIdr,
      netMarginPct,
      breakageMovements,
    };
  }, [scopedInvoices, scopedMovements, skuById]);

  // 4. Dynamic Technician Roster + Commission Engine
  const dynamicTechRoster = useMemo(() => {
    const map = new Map<string, { key: string; name: string; tier: string }>();
    for (const seed of SEEDED_FALLBACK_TECHS) {
      map.set(seed.key, seed);
    }
    for (const u of users) {
      if (u.active && (u.role.startsWith('tech_') || u.role === 'lead_tech')) {
        const firstToken = u.displayName.split(' ')[0]?.toLowerCase() ?? u.id;
        if (!map.has(firstToken)) {
          map.set(firstToken, {
            key: firstToken,
            name: u.displayName.split(' ')[0] ?? u.displayName,
            tier: tierFromRole(u.role),
          });
        }
      }
    }
    return Array.from(map.values());
  }, [users]);

  const techRows = useMemo(() => {
    const consumedByTicket = new Map<string, number>();
    for (const m of scopedMovements) {
      if (m.type === 'CONSUME' && m.ticketId) {
        const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
        consumedByTicket.set(
          m.ticketId,
          (consumedByTicket.get(m.ticketId) ?? 0) + (m.costIdr ?? skuCost * m.qty)
        );
      }
    }

    const baseRows = dynamicTechRoster.map((tech) => {
      const matchedTickets = scopedTickets.filter(
        (t) =>
          t.assignedTechId.toLowerCase().includes(tech.key) ||
          t.issues.some((iss) =>
            iss.repairActions.some((act) =>
              act.technicianId.toLowerCase().includes(tech.key)
            )
          )
      );

      const completedJobs = matchedTickets.filter(
        (t) =>
          t.stage === 'ready_for_pickup' ||
          t.stage === 'closed' ||
          t.issues.some((iss) => iss.repairActions.length > 0)
      ).length;

      const clockedHours =
        matchedTickets.reduce((sum, t) => sum + t.slaElapsedMinutes, 0) / 60;
      const billableHours = matchedTickets.reduce((sum, t) => {
        const selected = t.quotation?.options.find(
          (o) => o.id === t.quotation?.selectedOptionId
        );
        if (selected) return sum + selected.etaHours;
        const actionHours = t.issues.reduce(
          (s, iss) => s + iss.repairActions.length * 1.2,
          0
        );
        return sum + actionHours;
      }, 0);

      const redoCount = matchedTickets.reduce((sum, t) => {
        const issueReworks = t.issues.reduce((s, iss) => s + iss.reworkCount, 0);
        return sum + issueReworks + (t.isWarrantyClaim ? 1 : 0);
      }, 0);

      const totalJobs = matchedTickets.length;
      const redoRatePct =
        totalJobs > 0 ? Math.round((redoCount / totalJobs) * 100) : 0;

      const attributedRevenueIdr = matchedTickets.reduce(
        (sum, t) => sum + getTicketRevenueBase(t, invoiceTotalByTicket),
        0
      );
      const attributedCogsIdr = matchedTickets.reduce(
        (sum, t) => sum + (consumedByTicket.get(t.id) ?? 0),
        0
      );
      const attributedProfitIdr = Math.max(
        0,
        attributedRevenueIdr - attributedCogsIdr
      );

      const effectiveRatePct =
        commissionMode === 'tiered_split'
          ? completedJobs >= 2 && redoCount === 0
            ? splitPct + 5
            : splitPct
          : splitPct;

      const commissionBaseIdr =
        commissionMode === 'tiered_split'
          ? attributedProfitIdr
          : attributedRevenueIdr;
      const grossCommissionIdr = Math.round(
        (commissionBaseIdr * effectiveRatePct) / 100
      );
      const penaltyIdr = redoCount * redoPenaltyIdr;
      const netPayoutIdr = Math.max(0, grossCommissionIdr - penaltyIdr);

      return {
        ...tech,
        totalJobs,
        completedJobs,
        clockedHours,
        billableHours,
        redoCount,
        redoRatePct,
        attributedProfitIdr,
        effectiveRatePct,
        netPayoutIdr,
      };
    });

    const totalPayoutIdr = baseRows.reduce((sum, r) => sum + r.netPayoutIdr, 0);
    return { rows: baseRows, totalPayoutIdr };
  }, [
    dynamicTechRoster,
    scopedTickets,
    scopedMovements,
    skuById,
    invoiceTotalByTicket,
    commissionMode,
    splitPct,
    redoPenaltyIdr,
  ]);

  // 5. Tax & Accounting Export CSV Generator
  const csvPreview = useMemo(() => {
    const lines: string[] = [];

    if (exportFormat === 'jurnal') {
      lines.push(
        '*Transaction No,*Transaction Date,*Account Name,*Description,Debit,Credit,Branch'
      );
      for (const inv of scopedInvoices) {
        const dpp = Math.round(inv.totalIdr / 1.11);
        const ppn = inv.totalIdr - dpp;
        const dt = inv.paidAt.slice(0, 10);
        const payDesc = inv.payments
          .map((p) => `${p.method}:${p.amountIdr}`)
          .join('+');
        lines.push(
          [
            inv.id,
            dt,
            'Kas & Bank',
            `Repair ${inv.ticketId} (${payDesc})`,
            inv.totalIdr,
            0,
            inv.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
        lines.push(
          [
            inv.id,
            dt,
            'Pendapatan Jasa Perbaikan',
            `DPP Jasa ${inv.ticketId}`,
            0,
            dpp,
            inv.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
        lines.push(
          [
            inv.id,
            dt,
            'PPN Keluaran 11%',
            `VAT 11% ${inv.ticketId}`,
            0,
            ppn,
            inv.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
      for (const mov of scopedMovements.filter(
        (m) => m.type === 'CONSUME' || m.type === 'SHOP_DAMAGE'
      )) {
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const costVal = isCostMasked
          ? 'REDACTED'
          : mov.costIdr ?? skuCost * mov.qty;
        const acct =
          mov.type === 'SHOP_DAMAGE'
            ? 'Beban Kerugian Kerusakan Toko (SHOP_DAMAGE)'
            : 'HPP Suku Cadang Perbaikan';
        lines.push(
          [
            mov.id,
            mov.timestamp.slice(0, 10),
            acct,
            `${mov.skuId} (${mov.notes})`,
            costVal,
            0,
            mov.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
      if (isCostMasked) {
        lines.push(
          '# Cost/COGS values masked for non-financial role in Multi-Role Branch mode'
        );
      }
    } else if (exportFormat === 'accurate') {
      lines.push(
        'VOUCHER_NO,TRANS_DATE,ACCOUNT_NO,ACCOUNT_NAME,DEBIT_IDR,CREDIT_IDR,DEPT,MEMO'
      );
      for (const inv of scopedInvoices) {
        lines.push(
          [
            inv.id,
            inv.paidAt.slice(0, 10),
            '1101.01',
            'Kas Operasional',
            inv.totalIdr,
            0,
            inv.branchId,
            `Invoice ${inv.ticketId}`,
          ]
            .map(csvEscape)
            .join(',')
        );
        lines.push(
          [
            inv.id,
            inv.paidAt.slice(0, 10),
            '4101.01',
            'Pendapatan Jasa Servis',
            0,
            inv.totalIdr,
            inv.branchId,
            `Service ${inv.ticketId}`,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    } else if (exportFormat === 'coretax') {
      lines.push(
        'FK,KD_JENIS_TRANSAKSI,FG_PENGGANTI,NOMOR_FAKTUR,MASA_PAJAK,TAHUN_PAJAK,TANGGAL_FAKTUR,NPWP,NAMA,JUMLAH_DPP,JUMLAH_PPN,REFERENSI'
      );
      for (const inv of scopedInvoices) {
        const ticket = scopedTickets.find((t) => t.id === inv.ticketId);
        const dpp = Math.round(inv.totalIdr / 1.11);
        const ppn = inv.totalIdr - dpp;
        const dt = inv.paidAt.slice(0, 10);
        const [yr, mo, dy] = dt.split('-');
        lines.push(
          [
            'FK',
            '01',
            '0',
            inv.id,
            Number(mo || '11'),
            yr || '2026',
            `${dy}/${mo}/${yr}`,
            '0000000000000000',
            ticket?.customer.name ?? 'Walk-in Customer',
            dpp,
            ppn,
            inv.ticketId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    } else if (exportFormat === 'quickbooks') {
      lines.push(
        'Date,Transaction Type,Num,Name,Account,Memo/Description,Debit,Credit'
      );
      for (const inv of scopedInvoices) {
        lines.push(
          [
            inv.paidAt.slice(0, 10),
            'Invoice',
            inv.id,
            inv.ticketId,
            'Repair Revenue',
            `POS Checkout ${inv.ticketId}`,
            0,
            inv.totalIdr,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
      for (const mov of scopedMovements.filter(
        (m) => m.type === 'SHOP_DAMAGE'
      )) {
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const amount = isCostMasked
          ? 'REDACTED'
          : mov.costIdr ?? skuCost * mov.qty;
        lines.push(
          [
            mov.timestamp.slice(0, 10),
            'Journal Entry',
            mov.id,
            mov.branchId,
            'Shop Breakage Expense',
            mov.notes,
            amount,
            0,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    } else {
      lines.push('*Date,*Description,*AccountCode,Reference,*Amount,TaxType');
      for (const inv of scopedInvoices) {
        lines.push(
          [
            inv.paidAt.slice(0, 10),
            `Repair Service ${inv.ticketId}`,
            '200',
            inv.id,
            inv.totalIdr,
            'PPN 11%',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
      for (const mov of scopedMovements.filter(
        (m) => m.type === 'CONSUME' || m.type === 'SHOP_DAMAGE'
      )) {
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const amount = isCostMasked
          ? 'REDACTED'
          : -(mov.costIdr ?? skuCost * mov.qty);
        lines.push(
          [
            mov.timestamp.slice(0, 10),
            mov.notes,
            mov.type === 'SHOP_DAMAGE' ? '429' : '310',
            mov.id,
            amount,
            'Tax Exempt',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }

    return lines.join('\n');
  }, [
    exportFormat,
    scopedInvoices,
    scopedMovements,
    skuById,
    scopedTickets,
    isCostMasked,
  ]);

  const parsedCsvTable = useMemo(() => {
    const rawLines = csvPreview
      .split('\n')
      .filter((line) => line.trim() && !line.startsWith('#'));
    const headers = rawLines[0] ? parseCsvRow(rawLines[0]) : [];
    const rows = rawLines.slice(1).map(parseCsvRow);
    const commentLines = csvPreview
      .split('\n')
      .filter((line) => line.startsWith('#'));
    return { headers, rows, commentLines };
  }, [csvPreview]);

  const handleCopyCsv = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(csvPreview);
        setCopiedCsv(true);
        setToastMessage(
          isEn ? 'CSV copied to clipboard.' : 'CSV disalin ke papan klip.'
        );
        setTimeout(() => setCopiedCsv(false), 1800);
      }
    } catch {
      setCopiedCsv(false);
    }
  };

  const handleDownloadCsv = () => {
    try {
      const blob = new Blob([csvPreview], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `budi-repair-${exportFormat}-${
        branchFilter === 'all' ? branchId : branchFilter
      }.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setToastMessage(
        isEn
          ? `Downloaded ${exportFormat.toUpperCase()} export CSV.`
          : `CSV ekspor ${exportFormat.toUpperCase()} diunduh.`
      );
    } catch {
      // Safe no-op in non-browser DOM
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={
          isEn ? 'Analytics, KPIs & Commissions' : 'Analitik, KPI & Komisi'
        }
        subtitle={
          isEn
            ? 'Operational quality KPIs, net margin & breakage tracking, technician commissions, and accounting exports.'
            : 'KPI kualitas operasional, margin bersih & kerugian, komisi teknisi, serta ekspor akuntansi.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={isEn ? 'Filter Branch' : 'Filter Cabang'}
              value={branchFilter}
              onChange={(e) =>
                setBranchFilter(e.target.value as 'all' | BranchId)
              }
              className="w-auto min-w-[140px]"
            >
              <option value="all">{isEn ? 'All Branches' : 'Semua Cabang'}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label={isEn ? 'Filter Date Range' : 'Rentang Tanggal'}
              value={dateRange}
              onChange={(e) =>
                setDateRange(e.target.value as DateRangeFilter)
              }
              className="w-auto min-w-[130px]"
            >
              <option value="all">{isEn ? 'All Time' : 'Semua Waktu'}</option>
              <option value="30d">{isEn ? 'Last 30 Days' : '30 Hari Terakhir'}</option>
              <option value="7d">{isEn ? 'Last 7 Days' : '7 Hari Terakhir'}</option>
            </Select>
            {isCostMasked ? (
              <Badge variant="amber">
                <EyeOff className="h-3.5 w-3.5" />
                {isEn ? 'Cost & Margin Masked' : 'Biaya & Margin Disembunyikan'}
              </Badge>
            ) : (
              <Badge variant="green">
                <TrendingUp className="h-3.5 w-3.5" />
                {isEn ? 'Full Financial Visibility' : 'Visibilitas Keuangan Penuh'}
              </Badge>
            )}
          </div>
        }
      />

      <RoleGateBanner
        allowedRoles={['owner', 'procurement', 'lead_tech']}
        messageEn="Financial COGS, margin, and breakage figures are masked for non-financial roles in Multi-Role Branch mode."
        messageId="Angka HPP, margin, dan kerugian disembunyikan untuk peran non-keuangan pada mode Cabang Multi-Peran."
      />

      <Tabs
        ariaLabel={isEn ? 'Analytics Sections' : 'Bagian Analitik'}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as AnalyticsTab)}
        items={[
          { id: 'overview', label: isEn ? 'Overview' : 'Ringkasan' },
          { id: 'commissions', label: isEn ? 'Commissions' : 'Komisi' },
          {
            id: 'export',
            label: isEn ? 'Tax & Accounting Export' : 'Ekspor Akuntansi & Pajak',
          },
        ]}
      />

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Symmetric 4-Card Operational KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={
                isEn ? 'Turnaround Time (TAT)' : 'Waktu Penyelesaian (TAT)'
              }
              value={formatDurationMinutes(kpis.medianTatMin)}
              subtext={`P90: ${formatDurationMinutes(kpis.p90TatMin)} · ${
                isEn ? 'Excl. hold & wait' : 'Tdk termasuk hold'
              }`}
              tone="indigo"
            />
            <StatCard
              label={isEn ? 'First-Pass Yield (FPY)' : 'First-Pass Yield (FPY)'}
              value={`${kpis.fpyPct}%`}
              subtext={`${kpis.firstPassOk}/${kpis.evaluatedCount} ${
                isEn ? 'zero rework & QA pass' : 'tanpa rework & lolos QA'
              }`}
              tone={kpis.fpyPct >= 80 ? 'emerald' : 'amber'}
            />
            <StatCard
              label={
                isEn ? 'Warranty / Escape Rate' : 'Rasio Klaim Garansi'
              }
              value={`${kpis.warrantyRatePct}%`}
              subtext={`${kpis.warrantyCount} ${
                isEn ? 'linked warranty claims' : 'klaim garansi terhubung'
              }`}
              tone={kpis.warrantyCount > 0 ? 'amber' : 'emerald'}
            />
            <StatCard
              label={isEn ? 'Quote Conversion' : 'Konversi Penawaran'}
              value={`${kpis.quoteConversionPct}%`}
              subtext={`${kpis.approvedQuotes}/${kpis.quotedCount} ${
                isEn ? 'approved quotes' : 'penawaran disetujui'
              }`}
              tone="indigo"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Rework Pareto */}
            <Card className="p-5">
              <div data-testid="rework-pareto-card">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-slate-600" />
                    <h3 className="text-base font-semibold text-slate-900">
                      {isEn
                        ? 'Rework Pareto by Cause Code'
                        : 'Pareto Pengerjaan Ulang'}
                    </h3>
                  </div>
                  <Badge variant={reworkPareto.total > 0 ? 'amber' : 'green'}>
                    {reworkPareto.total} {isEn ? 'events' : 'kejadian'}
                  </Badge>
                </div>

                <div
                  className="space-y-3"
                  role="list"
                  aria-label="Rework Pareto Chart"
                >
                  {reworkPareto.rows.map((row) => (
                    <div key={row.code} role="listitem" className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                          <span className="font-mono font-semibold text-slate-800">
                            {row.code}
                          </span>
                          <span className="text-slate-500">
                            {isEn ? row.labelEn : row.labelId}
                          </span>
                        </div>
                        <span className="shrink-0 font-medium text-slate-700 tabular-nums">
                          {row.count} ({row.pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-[width] ${row.colorClass}`}
                          style={{ width: `${row.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Financial Margin & Stock Efficiency */}
            <Card className="p-5">
              <div data-testid="financial-margin-card" className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-slate-600" />
                    <h3 className="text-base font-semibold text-slate-900">
                      {isEn
                        ? 'Financial Margin & Stock Efficiency'
                        : 'Margin Keuangan & Efisiensi Stok'}
                    </h3>
                  </div>
                  <Badge variant={isCostMasked ? 'amber' : 'indigo'}>
                    {isCostMasked
                      ? isEn
                        ? 'Masked'
                        : 'Disembunyikan'
                      : `${financials.netMarginPct}% Margin`}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 tabular-nums">
                    <div className="text-xs text-slate-500">
                      {isEn ? 'Revenue' : 'Pendapatan'}
                    </div>
                    <div
                      className="mt-1 text-sm font-bold text-slate-900"
                      data-testid="fin-revenue"
                    >
                      {formatIdr(financials.realizedRevenueIdr)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 tabular-nums">
                    <div className="text-xs text-slate-500">
                      {isEn ? 'Part COGS' : 'HPP Suku Cadang'}
                    </div>
                    <div
                      className="mt-1 text-sm font-bold text-slate-900"
                      data-testid="fin-cogs"
                    >
                      {maskIdr(financials.partCogsIdr)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3 tabular-nums">
                    <div className="text-xs text-rose-700">
                      {isEn ? 'Workshop Breakage' : 'Kerusakan Meja Teknisi'}
                    </div>
                    <div
                      className="mt-1 text-sm font-bold text-rose-700"
                      data-testid="fin-breakage"
                    >
                      {maskIdr(financials.shopDamageLossIdr)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 tabular-nums">
                    <div className="text-xs text-emerald-700">
                      {isEn ? 'Net Gross Margin' : 'Margin Kotor Bersih'}
                    </div>
                    <div
                      className="mt-1 text-sm font-bold text-emerald-800"
                      data-testid="fin-margin"
                    >
                      {maskIdr(financials.netGrossMarginIdr)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs tabular-nums">
                  <div>
                    <span className="font-semibold text-slate-800">
                      {isEn
                        ? 'Stock Turns & Dead Stock'
                        : 'Perputaran & Stok Mati'}
                      :
                    </span>{' '}
                    <span className="font-bold text-indigo-700">
                      {kpis.stockTurns}x
                    </span>
                  </div>
                  <span className="text-slate-600">
                    {kpis.deadStockCount} &gt;180d ({maskIdr(kpis.deadStockValuationIdr)})
                  </span>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {isEn
                      ? 'Workshop Breakage Events'
                      : 'Catatan Kerusakan Meja Teknisi'}
                  </div>
                  {financials.breakageMovements.length === 0 ? (
                    <EmptyState
                      title={
                        isEn
                          ? 'No Breakage Events'
                          : 'Belum Ada Kerusakan Meja Teknisi'
                      }
                      description={
                        isEn
                          ? 'Zero shop-damage write-offs recorded for the selected filters.'
                          : 'Tidak ada kerugian kerusakan meja pada filter ini.'
                      }
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-1.5 pr-2">SKU</th>
                            <th className="py-1.5 pr-2">
                              {isEn ? 'Ticket' : 'Tiket'}
                            </th>
                            <th className="py-1.5 pr-2">
                              {isEn ? 'Notes' : 'Catatan'}
                            </th>
                            <th className="py-1.5 text-right">
                              {isEn ? 'Loss (Rp)' : 'Rugi (Rp)'}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {financials.breakageMovements.map(
                            (mov: StockMovement) => {
                              const skuCost =
                                skuById.get(mov.skuId)?.unitCostIdr ?? 0;
                              const loss = mov.costIdr ?? skuCost * mov.qty;
                              return (
                                <tr
                                  key={mov.id}
                                  className="border-b border-slate-100"
                                >
                                  <td className="py-1.5 pr-2 font-mono text-slate-700">
                                    {mov.skuId}
                                  </td>
                                  <td className="py-1.5 pr-2 text-slate-600">
                                    {mov.ticketId ?? '-'}
                                  </td>
                                  <td className="py-1.5 pr-2 text-slate-600">
                                    {mov.notes}
                                  </td>
                                  <td className="py-1.5 text-right font-semibold text-rose-700 tabular-nums">
                                    {maskIdr(loss)}
                                  </td>
                                </tr>
                              );
                            }
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: COMMISSIONS */}
      {activeTab === 'commissions' && (
        <Card className="p-5">
          <div data-testid="commission-engine-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-600" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {isEn
                      ? 'Technician Commission Engine'
                      : 'Mesin Komisi Teknisi'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isEn
                      ? 'Live payout estimation across active store technicians with redo deduction.'
                      : 'Estimasi komisi langsung seluruh teknisi toko dengan potongan rework.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setCommissionMode('tiered_split')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      commissionMode === 'tiered_split'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isEn ? 'Tiered Profit-Split' : 'Bagi Laba Bertingkat'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommissionMode('flat_rate')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      commissionMode === 'flat_rate'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {isEn ? 'Flat Rate' : 'Tarif Tetap'}
                  </button>
                </div>

                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <span>{isEn ? 'Split %' : 'Persen %'}</span>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    aria-label="Commission Split Percentage"
                    value={splitPct}
                    onChange={(e) =>
                      setSplitPct(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      )
                    }
                    className="w-20 tabular-nums"
                  />
                </label>

                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <span>
                    {isEn ? 'Redo Penalty (Rp)' : 'Potongan Redo (Rp)'}
                  </span>
                  <Input
                    type="number"
                    min={0}
                    step={10000}
                    aria-label="Redo Penalty IDR"
                    value={redoPenaltyIdr}
                    onChange={(e) =>
                      setRedoPenaltyIdr(
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-28 tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">
                      {isEn ? 'Technician' : 'Teknisi'}
                    </th>
                    <th className="py-2 pr-3">{isEn ? 'Tier' : 'Level'}</th>
                    <th className="py-2 pr-3 text-right">
                      {isEn ? 'Completed / Assigned' : 'Selesai / Tugas'}
                    </th>
                    <th className="py-2 pr-3 text-right">
                      {isEn ? 'Billable / Clocked' : 'Tagih / Jam'}
                    </th>
                    <th className="py-2 pr-3 text-right">
                      {isEn ? 'Redo Rate' : 'Rasio Redo'}
                    </th>
                    <th className="py-2 pr-3 text-right">
                      {isEn ? 'Effective %' : '% Efektif'}
                    </th>
                    <th className="py-2 text-right">
                      {isEn ? 'Payout (Rp)' : 'Komisi (Rp)'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {techRows.rows.map((row) => (
                    <tr key={row.key} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {row.name}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="indigo">{row.tier}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-700 tabular-nums">
                        {row.completedJobs} / {row.totalJobs}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-700 tabular-nums">
                        {row.billableHours.toFixed(1)}h /{' '}
                        {row.clockedHours.toFixed(1)}h
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <Badge variant={row.redoCount > 0 ? 'amber' : 'green'}>
                          {row.redoRatePct}% ({row.redoCount})
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-right text-slate-700 tabular-nums">
                        {row.effectiveRatePct}%
                      </td>
                      <td
                        className="py-2.5 text-right font-bold text-emerald-700 tabular-nums"
                        data-testid={`tech-payout-${row.key}`}
                      >
                        {isCostMasked && commissionMode === 'tiered_split'
                          ? 'Rp ••••••'
                          : formatIdr(row.netPayoutIdr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-semibold text-slate-900">
                    <td
                      colSpan={6}
                      className="py-2.5 pr-3 text-right text-xs uppercase tracking-wide"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Calculator className="h-3.5 w-3.5 text-slate-500" />
                        {isEn ? 'Total Commission Pool' : 'Total Pool Komisi'}
                      </span>
                    </td>
                    <td
                      className="py-2.5 text-right text-emerald-800 tabular-nums"
                      data-testid="total-commission-payout"
                    >
                      {isCostMasked && commissionMode === 'tiered_split'
                        ? 'Rp ••••••'
                        : formatIdr(techRows.totalPayoutIdr)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </Card>
      )}

      {/* TAB 3: TAX & ACCOUNTING EXPORT */}
      {activeTab === 'export' && (
        <Card className="p-5">
          <div data-testid="accounting-export-card" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-slate-600" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {isEn
                      ? 'Tax & Accounting Export Preview'
                      : 'Pratinjau Ekspor Akuntansi & Pajak'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isEn
                      ? 'Formatted ledger preview generated from POS invoices and stock movements.'
                      : 'Pratinjau tabel dari faktur POS dan pergerakan stok.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Accounting Export Format"
                  value={exportFormat}
                  onChange={(e) =>
                    setExportFormat(e.target.value as ExportFormat)
                  }
                  className="w-auto min-w-[180px]"
                >
                  <option value="jurnal">Jurnal.id</option>
                  <option value="accurate">Accurate</option>
                  <option value="coretax">DJP Coretax / e-Faktur CSV</option>
                  <option value="quickbooks">QuickBooks</option>
                  <option value="xero">Xero</option>
                </Select>

                <Button
                  size="sm"
                  variant={showRawCsv ? 'primary' : 'secondary'}
                  onClick={() => setShowRawCsv((v) => !v)}
                >
                  {showRawCsv
                    ? isEn
                      ? 'Formatted Table'
                      : 'Tabel Rapi'
                    : isEn
                    ? 'Raw CSV Text'
                    : 'Teks CSV Mentah'}
                </Button>

                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleCopyCsv}
                >
                  {copiedCsv ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedCsv
                    ? isEn
                      ? 'Copied'
                      : 'Tersalin'
                    : isEn
                    ? 'Copy CSV'
                    : 'Salin CSV'}
                </Button>

                <Button size="sm" variant="primary" onClick={handleDownloadCsv}>
                  <Download className="h-3.5 w-3.5" />
                  {isEn ? 'Download CSV' : 'Unduh CSV'}
                </Button>
              </div>
            </div>

            {isCostMasked && (
              <InlineAlert tone="warning">
                {isEn
                  ? 'Cost/COGS figures are masked in this export preview for your current role.'
                  : 'Nilai HPP/biaya disamarkan pada pratinjau ekspor untuk peran Anda saat ini.'}
              </InlineAlert>
            )}

            {showRawCsv ? (
              <pre
                data-testid="csv-preview"
                className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-slate-100"
              >
                {csvPreview}
              </pre>
            ) : (
              <div
                data-testid="csv-preview-table"
                className="overflow-x-auto rounded-lg border border-slate-200"
              >
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      {parsedCsvTable.headers.map((hdr, idx) => (
                        <th key={idx} className="px-3 py-2 font-semibold">
                          {hdr}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedCsvTable.rows.map((cells, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50">
                        {cells.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-3 py-2 font-mono text-slate-800 tabular-nums"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedCsvTable.commentLines.length > 0 && (
                  <div className="border-t border-slate-200 bg-amber-50 px-3 py-2 font-mono text-[11px] text-amber-800">
                    {parsedCsvTable.commentLines.join(' ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      )}

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'analytics',
  order: 9,
  titleEn: 'Analytics, KPIs & Commissions',
  titleId: 'Analitik, KPI & Komisi',
  shortTitleEn: 'Analytics',
  shortTitleId: 'Analitik',
  iconName: 'BarChart3',
  Component: AnalyticsModule,
};
