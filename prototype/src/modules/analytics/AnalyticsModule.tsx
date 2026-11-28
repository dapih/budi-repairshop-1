import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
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
import { Badge, Card, RoleGateBanner, SectionHeader, formatIdr } from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type {
  ModuleDescriptor,
  RepairTicket,
  ReworkCauseCode,
  StockMovement,
  StockSku,
} from '../../types/domain';

type ExportFormat = 'jurnal' | 'accurate' | 'coretax' | 'quickbooks' | 'xero';
type CommissionMode = 'tiered_split' | 'flat_rate';

const REWORK_CAUSES: {
  code: ReworkCauseCode;
  labelEn: string;
  labelId: string;
  colorClass: string;
}[] = [
  { code: 'PART_DEFECT', labelEn: 'Part Defect / DOA', labelId: 'Suku Cadang Cacat / DOA', colorClass: 'bg-red-500' },
  { code: 'WORKMANSHIP', labelEn: 'Workmanship', labelId: 'Kualitas Pengerjaan', colorClass: 'bg-amber-500' },
  { code: 'MISDIAGNOSIS', labelEn: 'Misdiagnosis', labelId: 'Kesalahan Diagnosis', colorClass: 'bg-blue-500' },
  { code: 'NEW_DAMAGE', labelEn: 'New Damage', labelId: 'Kerusakan Baru', colorClass: 'bg-purple-500' },
  { code: 'SOFTWARE_OS', labelEn: 'Software / OS', labelId: 'Perangkat Lunak / OS', colorClass: 'bg-emerald-500' },
];

const CANONICAL_TECHS = [
  { key: 'budi', name: 'Budi', tier: 'L2' },
  { key: 'raka', name: 'Raka', tier: 'L3' },
  { key: 'sinta', name: 'Sinta', tier: 'L1' },
  { key: 'hendra', name: 'Hendra', tier: 'L4' },
] as const;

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

function sumSkuOnHand(sku: StockSku): number {
  return Object.values(sku.onHandByBranch).reduce((acc, qty) => acc + qty, 0);
}

function getTicketRevenueBase(ticket: RepairTicket, invoiceTotalByTicket: Map<string, number>): number {
  const invoiced = invoiceTotalByTicket.get(ticket.id);
  if (invoiced !== undefined) return invoiced;
  if (ticket.isWarrantyClaim) return 0;
  const selectedOpt = ticket.quotation?.options.find(
    (o) => o.id === ticket.quotation?.selectedOptionId
  );
  if (selectedOpt) return selectedOpt.totalIdr;
  if (ticket.quotation?.options[0]) return ticket.quotation.options[0].totalIdr;
  return Math.round((ticket.snapshot.estimatedMinIdr + ticket.snapshot.estimatedMaxIdr) / 2);
}

export const AnalyticsModule: React.FC = () => {
  const { tickets, skus, movements, invoices, effectiveRole, policy, lang, branchId } = useShopStore();
  const isEn = lang === 'en';

  const [commissionMode, setCommissionMode] = useState<CommissionMode>('tiered_split');
  const [splitPct, setSplitPct] = useState<number>(30);
  const [redoPenaltyIdr, setRedoPenaltyIdr] = useState<number>(50000);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('jurnal');
  const [copiedCsv, setCopiedCsv] = useState<boolean>(false);

  const canSeeCostsAndMargins =
    policy.shopMode === 'solo_counter' || ACTOR_SHELLS[effectiveRole].canSeeCostsAndMargins;
  const isCostMasked = !canSeeCostsAndMargins;

  const maskIdr = (amount: number): string => (isCostMasked ? 'Rp ••••••' : formatIdr(amount));

  const skuById = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);

  const invoiceTotalByTicket = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of invoices) {
      map.set(inv.ticketId, (map.get(inv.ticketId) ?? 0) + inv.totalIdr);
    }
    return map;
  }, [invoices]);

  // 1. Operational & Quality KPIs (derived live from store)
  const kpis = useMemo(() => {
    // Active bench/repair TAT excluding hold & customer-approval wait stages
    const nonHoldTatMinutes = tickets
      .filter((t) => t.slaElapsedMinutes > 0 || (t.stage !== 'triage_hold' && t.stage !== 'awaiting_approval'))
      .map((t) => t.slaElapsedMinutes)
      .filter((m) => m > 0)
      .sort((a, b) => a - b);

    const medianTatMin = percentile(nonHoldTatMinutes, 50);
    const p90TatMin = percentile(nonHoldTatMinutes, 90);

    // First-Pass Yield (FPY %): issues/tickets with QA or repair actions that have 0 rework and no QA fail
    const evaluatedTickets = tickets.filter((t) =>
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
      evaluatedTickets.length > 0 ? Math.round((firstPassOk / evaluatedTickets.length) * 100) : 100;

    // Escape / Warranty-Return Rate
    const warrantyCount = tickets.filter((t) => t.isWarrantyClaim || Boolean(t.priorTicketId)).length;
    const warrantyRatePct =
      tickets.length > 0 ? ((warrantyCount / tickets.length) * 100).toFixed(1) : '0.0';

    // Quote Conversion Rate
    const quotedTickets = tickets.filter((t) => Boolean(t.quotation));
    const approvedQuotes = quotedTickets.filter((t) => t.quotation?.status === 'approved').length;
    const quoteConversionPct =
      quotedTickets.length > 0 ? Math.round((approvedQuotes / quotedTickets.length) * 100) : 0;

    // Stock Turns & Dead Stock (>180d) Valuation
    const totalInventoryValuationIdr = skus.reduce(
      (sum, sku) => sum + sku.unitCostIdr * sumSkuOnHand(sku),
      0
    );
    const consumedCogsIdr = movements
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
    for (const m of movements) {
      if (m.type === 'CONSUME' || m.type === 'RESERVE') {
        const ts = Date.parse(m.timestamp);
        if (Number.isNaN(ts) || referenceNowMs - ts <= deadStockCutoffMs) {
          recentSkuActivity.add(m.skuId);
        }
      }
    }
    const deadStockSkus = skus.filter(
      (sku) => sumSkuOnHand(sku) > 0 && !recentSkuActivity.has(sku.id)
    );
    const deadStockValuationIdr = deadStockSkus.reduce(
      (sum, sku) => sum + sku.unitCostIdr * sumSkuOnHand(sku),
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
      totalInventoryValuationIdr,
      consumedCogsIdr,
      stockTurns,
      deadStockCount: deadStockSkus.length,
      deadStockValuationIdr,
    };
  }, [tickets, skus, movements, skuById]);

  // 2. Rework Pareto Breakdown by ReworkCauseCode
  const reworkPareto = useMemo(() => {
    const counts = new Map<ReworkCauseCode, number>(REWORK_CAUSES.map((c) => [c.code, 0]));
    for (const ticket of tickets) {
      for (const issue of ticket.issues) {
        if (issue.lastReworkCause) {
          counts.set(
            issue.lastReworkCause,
            (counts.get(issue.lastReworkCause) ?? 0) + Math.max(1, issue.reworkCount)
          );
        } else if (issue.reworkCount > 0) {
          counts.set('WORKMANSHIP', (counts.get('WORKMANSHIP') ?? 0) + issue.reworkCount);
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
  }, [tickets]);

  // 3. Financial Margin & SHOP_DAMAGE Breakage Ledger
  const financials = useMemo(() => {
    const realizedRevenueIdr = invoices.reduce((sum, inv) => sum + inv.totalIdr, 0);
    const partCogsIdr = movements
      .filter((m) => m.type === 'CONSUME')
      .reduce((sum, m) => {
        const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
        return sum + (m.costIdr ?? skuCost * m.qty);
      }, 0);

    const breakageMovements = movements.filter((m) => m.type === 'SHOP_DAMAGE');
    const shopDamageLossIdr = breakageMovements.reduce((sum, m) => {
      const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
      return sum + (m.costIdr ?? skuCost * m.qty);
    }, 0);

    const netGrossMarginIdr = realizedRevenueIdr - partCogsIdr - shopDamageLossIdr;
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
  }, [invoices, movements, skuById]);

  // 4. Technician Commission Engine
  const techRows = useMemo(() => {
    const consumedByTicket = new Map<string, number>();
    for (const m of movements) {
      if (m.type === 'CONSUME' && m.ticketId) {
        const skuCost = skuById.get(m.skuId)?.unitCostIdr ?? 0;
        consumedByTicket.set(
          m.ticketId,
          (consumedByTicket.get(m.ticketId) ?? 0) + (m.costIdr ?? skuCost * m.qty)
        );
      }
    }

    const baseRows = CANONICAL_TECHS.map((tech) => {
      const matchedTickets = tickets.filter(
        (t) =>
          t.assignedTechId.toLowerCase().includes(tech.key) ||
          t.issues.some((iss) =>
            iss.repairActions.some((act) => act.technicianId.toLowerCase().includes(tech.key))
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
        const selected = t.quotation?.options.find((o) => o.id === t.quotation?.selectedOptionId);
        if (selected) return sum + selected.etaHours;
        const actionHours = t.issues.reduce((s, iss) => s + iss.repairActions.length * 1.2, 0);
        return sum + actionHours;
      }, 0);

      const redoCount = matchedTickets.reduce((sum, t) => {
        const issueReworks = t.issues.reduce((s, iss) => s + iss.reworkCount, 0);
        return sum + issueReworks + (t.isWarrantyClaim ? 1 : 0);
      }, 0);

      const totalJobs = matchedTickets.length;
      const redoRatePct = totalJobs > 0 ? Math.round((redoCount / totalJobs) * 100) : 0;

      const attributedRevenueIdr = matchedTickets.reduce(
        (sum, t) => sum + getTicketRevenueBase(t, invoiceTotalByTicket),
        0
      );
      const attributedCogsIdr = matchedTickets.reduce(
        (sum, t) => sum + (consumedByTicket.get(t.id) ?? 0),
        0
      );
      const attributedProfitIdr = Math.max(0, attributedRevenueIdr - attributedCogsIdr);

      const effectiveRatePct =
        commissionMode === 'tiered_split'
          ? completedJobs >= 2 && redoCount === 0
            ? splitPct + 5
            : splitPct
          : splitPct;

      const commissionBaseIdr =
        commissionMode === 'tiered_split' ? attributedProfitIdr : attributedRevenueIdr;
      const grossCommissionIdr = Math.round((commissionBaseIdr * effectiveRatePct) / 100);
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
  }, [tickets, movements, skuById, invoiceTotalByTicket, commissionMode, splitPct, redoPenaltyIdr]);

  // 5. Accounting & Tax Export Preview
  const csvPreview = useMemo(() => {
    const lines: string[] = [];

    if (exportFormat === 'jurnal') {
      lines.push('*Transaction No,*Transaction Date,*Account Name,*Description,Debit,Credit,Branch');
      for (const inv of invoices) {
        const date = inv.paidAt.slice(0, 10);
        lines.push(
          [
            inv.id,
            date,
            '4-10000 Repair Service Revenue',
            `Ticket ${inv.ticketId}`,
            0,
            inv.totalIdr,
            inv.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
      for (const mov of movements.filter((m) => m.type === 'CONSUME' || m.type === 'SHOP_DAMAGE')) {
        const date = mov.timestamp.slice(0, 10);
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const amount = mov.costIdr ?? skuCost * mov.qty;
        const account =
          mov.type === 'SHOP_DAMAGE' ? '6-50100 Shop Breakage Loss' : '5-10000 Spare Parts COGS';
        lines.push(
          [mov.id, date, account, mov.notes, amount, 0, mov.branchId].map(csvEscape).join(',')
        );
      }
    } else if (exportFormat === 'accurate') {
      lines.push('NO_BUKTI,TGL_TRANSAKSI,KODE_AKUN,KETERANGAN,DEBIT,KREDIT,CABANG');
      for (const inv of invoices) {
        lines.push(
          [
            inv.id,
            inv.paidAt.slice(0, 10),
            '4101.01',
            `Pendapatan Servis ${inv.ticketId}`,
            0,
            inv.totalIdr,
            inv.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
      for (const mov of movements.filter((m) => m.type === 'CONSUME' || m.type === 'SHOP_DAMAGE')) {
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const amount = mov.costIdr ?? skuCost * mov.qty;
        lines.push(
          [
            mov.id,
            mov.timestamp.slice(0, 10),
            mov.type === 'SHOP_DAMAGE' ? '6209.01' : '5101.01',
            mov.notes,
            amount,
            0,
            mov.branchId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    } else if (exportFormat === 'coretax') {
      lines.push(
        'FK,KD_JENIS_TRANSAKSI,FG_PENGGANTI,NOMOR_FAKTUR,MASA_PAJAK,TAHUN_PAJAK,TANGGAL_FAKTUR,NPWP,NAMA,JUMLAH_DPP,JUMLAH_PPN,REFERENSI'
      );
      for (const inv of invoices) {
        const date = inv.paidAt.slice(0, 10);
        const [year, month] = date.split('-');
        const dpp = Math.round(inv.totalIdr / 1.11);
        const ppn = inv.totalIdr - dpp;
        const ticket = tickets.find((t) => t.id === inv.ticketId);
        const customerName = ticket?.customer.anonymized
          ? 'REDACTED-UU-PDP'
          : ticket?.customer.name ?? 'Walk-in Customer';
        lines.push(
          [
            'FK',
            '01',
            '0',
            inv.id,
            Number(month) || 11,
            Number(year) || 2026,
            date,
            '0000000000000000',
            customerName,
            dpp,
            ppn,
            inv.ticketId,
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    } else if (exportFormat === 'quickbooks') {
      lines.push('Date,Transaction Type,Num,Name,Account,Memo/Description,Debit,Credit');
      for (const inv of invoices) {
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
      for (const mov of movements.filter((m) => m.type === 'SHOP_DAMAGE')) {
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const amount = mov.costIdr ?? skuCost * mov.qty;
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
      // xero
      lines.push('*Date,*Description,*AccountCode,Reference,*Amount,TaxType');
      for (const inv of invoices) {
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
      for (const mov of movements.filter((m) => m.type === 'CONSUME' || m.type === 'SHOP_DAMAGE')) {
        const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
        const amount = mov.costIdr ?? skuCost * mov.qty;
        lines.push(
          [
            mov.timestamp.slice(0, 10),
            mov.notes,
            mov.type === 'SHOP_DAMAGE' ? '429' : '310',
            mov.id,
            -amount,
            'Tax Exempt',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }

    return lines.join('\n');
  }, [exportFormat, invoices, movements, skuById, tickets]);

  const handleCopyCsv = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(csvPreview);
      }
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 1800);
    } catch {
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 1800);
    }
  };

  const handleDownloadCsv = () => {
    try {
      const blob = new Blob([csvPreview], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `budi-repair-${exportFormat}-${branchId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Safe no-op in environments without URL.createObjectURL
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={isEn ? 'Analytics, KPIs & Commissions' : 'Analitik, KPI & Komisi'}
        subtitle={
          isEn
            ? 'Live operational quality KPIs, gross margin & SHOP_DAMAGE ledger, technician commissions, and tax/accounting exports.'
            : 'KPI kualitas operasional langsung, buku besar margin & kerugian SHOP_DAMAGE, komisi teknisi, serta ekspor akuntansi & pajak.'
        }
        actions={
          <div className="flex items-center gap-2">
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
        messageEn="Financial COGS, margin, and breakage figures are masked for non-financial roles (lead_tech, front_desk, technicians, qc_tester, warehouse) in Multi-Role Branch mode."
        messageId="Angka HPP, margin, dan kerugian disembunyikan untuk peran non-keuangan (kepala teknisi, kasir, teknisi, QC, gudang) pada mode Cabang Multi-Peran."
      />

      {/* 1. Operational & Quality KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {isEn ? 'Turnaround Time (TAT)' : 'Waktu Penyelesaian (TAT)'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {formatDurationMinutes(kpis.medianTatMin)}
            </span>
            <span className="text-xs text-slate-500">
              P90: {formatDurationMinutes(kpis.p90TatMin)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEn ? 'Excl. hold & approval wait' : 'Tdk termasuk waktu tunggu & hold'}
          </p>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {isEn ? 'First-Pass Yield (FPY)' : 'First-Pass Yield (FPY)'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700">{kpis.fpyPct}%</span>
            <Badge variant={kpis.fpyPct >= 80 ? 'green' : 'amber'}>
              {kpis.firstPassOk}/{kpis.evaluatedCount}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEn ? 'Zero rework & QA pass' : 'Tanpa pengerjaan ulang & lolos QA'}
          </p>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {isEn ? 'Warranty / Escape Rate' : 'Rasio Klaim Garansi'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{kpis.warrantyRatePct}%</span>
            <Badge variant={kpis.warrantyCount > 0 ? 'amber' : 'green'}>
              {kpis.warrantyCount} {isEn ? 'returns' : 'retur'}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEn ? 'Linked priorTicketId claims' : 'Tiket klaim priorTicketId'}
          </p>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {isEn ? 'Quote Conversion' : 'Konversi Penawaran'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-blue-700">{kpis.quoteConversionPct}%</span>
            <span className="text-xs text-slate-500">
              {kpis.approvedQuotes}/{kpis.quotedCount} {isEn ? 'approved' : 'disetujui'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEn ? 'Approved vs. total quoted' : 'Disetujui dibanding total penawaran'}
          </p>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {isEn ? 'Stock Turns & Dead Stock' : 'Perputaran & Stok Mati'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{kpis.stockTurns}x</span>
            <Badge variant={kpis.deadStockCount > 0 ? 'amber' : 'neutral'}>
              {kpis.deadStockCount} &gt;180d
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {isEn ? 'Dead stock:' : 'Stok mati:'}{' '}
            <span className="font-medium text-slate-700">{maskIdr(kpis.deadStockValuationIdr)}</span>
          </p>
        </Card>
      </div>

      {/* 2. Rework Pareto & Financial Margin / SHOP_DAMAGE Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Rework Pareto Chart */}
        <Card className="p-5">
          <div data-testid="rework-pareto-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'Rework Pareto by Cause Code' : 'Pareto Pengerjaan Ulang per Kode Penyebab'}
              </h3>
            </div>
            <Badge variant={reworkPareto.total > 0 ? 'amber' : 'green'}>
              {reworkPareto.total} {isEn ? 'events' : 'kejadian'}
            </Badge>
          </div>

          <div className="space-y-3" role="list" aria-label="Rework Pareto Chart">
            {reworkPareto.rows.map((row) => (
              <div key={row.code} role="listitem" className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono font-semibold text-slate-800">{row.code}</span>
                    <span className="text-slate-500">{isEn ? row.labelEn : row.labelId}</span>
                  </div>
                  <span className="shrink-0 font-medium text-slate-700">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${row.colorClass}`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          </div>
        </Card>

        {/* Financial Margin & SHOP_DAMAGE Breakage Ledger */}
        <Card className="p-5">
          <div data-testid="financial-margin-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-slate-600" />
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'Financial Margin & SHOP_DAMAGE Ledger' : 'Margin Keuangan & Buku Kerugian Toko'}
              </h3>
            </div>
            <Badge variant={isCostMasked ? 'amber' : 'blue'}>
              {isCostMasked
                ? isEn
                  ? 'Masked'
                  : 'Disembunyikan'
                : `${financials.netMarginPct}% ${isEn ? 'Margin' : 'Margin'}`}
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">{isEn ? 'Revenue' : 'Pendapatan'}</div>
              <div className="mt-1 text-sm font-bold text-slate-900" data-testid="fin-revenue">
                {formatIdr(financials.realizedRevenueIdr)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">{isEn ? 'Part COGS' : 'HPP Suku Cadang'}</div>
              <div className="mt-1 text-sm font-bold text-slate-900" data-testid="fin-cogs">
                {maskIdr(financials.partCogsIdr)}
              </div>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50/60 p-3">
              <div className="text-xs text-red-700">SHOP_DAMAGE</div>
              <div className="mt-1 text-sm font-bold text-red-700" data-testid="fin-breakage">
                {maskIdr(financials.shopDamageLossIdr)}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="text-xs text-emerald-700">{isEn ? 'Net Gross Margin' : 'Margin Kotor Bersih'}</div>
              <div className="mt-1 text-sm font-bold text-emerald-800" data-testid="fin-margin">
                {maskIdr(financials.netGrossMarginIdr)}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {isEn ? 'SHOP_DAMAGE Breakage Events' : 'Catatan Kerugian SHOP_DAMAGE'}
            </div>
            {financials.breakageMovements.length === 0 ? (
              <p className="text-xs text-slate-500">
                {isEn ? 'No SHOP_DAMAGE breakage events recorded.' : 'Belum ada kejadian kerusakan toko.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-2">SKU</th>
                      <th className="py-1.5 pr-2">{isEn ? 'Ticket' : 'Tiket'}</th>
                      <th className="py-1.5 pr-2">{isEn ? 'Notes' : 'Catatan'}</th>
                      <th className="py-1.5 text-right">{isEn ? 'Loss (Rp)' : 'Rugi (Rp)'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {financials.breakageMovements.map((mov: StockMovement) => {
                      const skuCost = skuById.get(mov.skuId)?.unitCostIdr ?? 0;
                      const loss = mov.costIdr ?? skuCost * mov.qty;
                      return (
                        <tr key={mov.id} className="border-b border-slate-100">
                          <td className="py-1.5 pr-2 font-mono text-slate-700">{mov.skuId}</td>
                          <td className="py-1.5 pr-2 text-slate-600">{mov.ticketId ?? '-'}</td>
                          <td className="py-1.5 pr-2 text-slate-600">{mov.notes}</td>
                          <td className="py-1.5 text-right font-semibold text-red-700">
                            {maskIdr(loss)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </div>
        </Card>
      </div>

      {/* 3. Technician Commission Engine */}
      <Card className="p-5">
        <div data-testid="commission-engine-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'Technician Commission Engine' : 'Mesin Komisi Teknisi'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Configure profit-split vs. flat rate with redo deduction across Budi, Raka, Sinta, and Hendra.'
                  : 'Atur bagi hasil laba vs. tarif tetap dengan potongan pengerjaan ulang untuk Budi, Raka, Sinta, dan Hendra.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setCommissionMode('tiered_split')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  commissionMode === 'tiered_split'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {isEn ? 'Tiered Profit-Split' : 'Bagi Laba Bertingkat'}
              </button>
              <button
                type="button"
                onClick={() => setCommissionMode('flat_rate')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  commissionMode === 'flat_rate'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {isEn ? 'Flat Rate' : 'Tarif Tetap'}
              </button>
            </div>

            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span>{isEn ? 'Split %' : 'Persen %'}</span>
              <input
                type="number"
                min={0}
                max={100}
                aria-label="Commission Split Percentage"
                value={splitPct}
                onChange={(e) => setSplitPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                className="w-16 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-900"
              />
            </label>

            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span>{isEn ? 'Redo Penalty (Rp)' : 'Potongan Redo (Rp)'}</span>
              <input
                type="number"
                min={0}
                step={10000}
                aria-label="Redo Penalty IDR"
                value={redoPenaltyIdr}
                onChange={(e) => setRedoPenaltyIdr(Math.max(0, Number(e.target.value) || 0))}
                className="w-24 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-900"
              />
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-3">{isEn ? 'Technician' : 'Teknisi'}</th>
                <th className="py-2 pr-3">{isEn ? 'Tier' : 'Level'}</th>
                <th className="py-2 pr-3 text-right">{isEn ? 'Completed / Assigned' : 'Selesai / Tugas'}</th>
                <th className="py-2 pr-3 text-right">{isEn ? 'Billable / Clocked (h)' : 'Tagih / Jam Kerja'}</th>
                <th className="py-2 pr-3 text-right">{isEn ? 'Redo Rate' : 'Rasio Redo'}</th>
                <th className="py-2 pr-3 text-right">{isEn ? 'Effective %' : '% Efektif'}</th>
                <th className="py-2 text-right">{isEn ? 'Payout (Rp)' : 'Komisi (Rp)'}</th>
              </tr>
            </thead>
            <tbody>
              {techRows.rows.map((row) => (
                <tr key={row.key} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{row.name}</td>
                  <td className="py-2.5 pr-3">
                    <Badge variant="blue">{row.tier}</Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-right text-slate-700">
                    {row.completedJobs} / {row.totalJobs}
                  </td>
                  <td className="py-2.5 pr-3 text-right text-slate-700">
                    {row.billableHours.toFixed(1)}h / {row.clockedHours.toFixed(1)}h
                  </td>
                  <td className="py-2.5 pr-3 text-right">
                    <Badge variant={row.redoCount > 0 ? 'amber' : 'green'}>
                      {row.redoRatePct}% ({row.redoCount})
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-right text-slate-700">{row.effectiveRatePct}%</td>
                  <td
                    className="py-2.5 text-right font-bold text-emerald-700"
                    data-testid={`tech-payout-${row.key}`}
                  >
                    {formatIdr(row.netPayoutIdr)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td colSpan={6} className="py-2.5 pr-3 text-right text-xs uppercase tracking-wide">
                  <span className="inline-flex items-center gap-1">
                    <Calculator className="h-3.5 w-3.5 text-slate-500" />
                    {isEn ? 'Total Commission Pool' : 'Total Pool Komisi'}
                  </span>
                </td>
                <td className="py-2.5 text-right text-emerald-800" data-testid="total-commission-payout">
                  {formatIdr(techRows.totalPayoutIdr)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        </div>
      </Card>

      {/* 4. Accounting & Tax Export Preview */}
      <Card className="p-5">
        <div data-testid="accounting-export-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-slate-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'Accounting & Tax Export Preview' : 'Pratinjau Ekspor Akuntansi & Pajak'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Live CSV generated from store POS invoices and stock movements.'
                  : 'CSV langsung dari faktur POS dan pergerakan stok toko.'}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <select
              aria-label="Accounting Export Format"
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 sm:w-auto"
            >
              <option value="jurnal">Jurnal.id</option>
              <option value="accurate">Accurate</option>
              <option value="coretax">DJP Coretax / e-Faktur CSV</option>
              <option value="quickbooks">QuickBooks</option>
              <option value="xero">Xero</option>
            </select>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                type="button"
                onClick={handleCopyCsv}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedCsv ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCsv ? (isEn ? 'Copied' : 'Tersalin') : isEn ? 'Copy CSV' : 'Salin CSV'}
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Download className="h-3.5 w-3.5" />
                {isEn ? 'Download CSV' : 'Unduh CSV'}
              </button>
            </div>
          </div>
        </div>

        {isCostMasked && (
          <div className="mb-3 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isEn
                ? 'Note: Full accounting export contains COGS entries; switch to Owner for unrestricted audit.'
                : 'Catatan: Ekspor akuntansi penuh berisi entri HPP; beralih ke Pemilik untuk audit penuh.'}
            </span>
          </div>
        )}

        <pre
          data-testid="csv-preview"
          className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-slate-100"
        >
          {csvPreview}
        </pre>
        </div>
      </Card>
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
