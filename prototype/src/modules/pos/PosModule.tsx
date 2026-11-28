import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  EyeOff,
  FileText,
  KeyRound,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  ApprovalDecisionModal,
  Badge,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormSheet,
  Modal,
  RoleGateBanner,
  SectionHeader,
  formatIdr,
} from '../../components/UiPrimitives';
import { STAGE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
  ApprovalRequest,
  ModuleDescriptor,
  PartGrade,
  PosInvoice,
  PosPaymentSplit,
  QuotationOption,
  RepairTicket,
} from '../../types/domain';

type PosTab = 'quoting' | 'pos' | 'handover' | 'aging';

interface RetailAccessory {
  id: string;
  labelEn: string;
  labelId: string;
  priceIdr: number;
}

const RETAIL_ACCESSORIES: RetailAccessory[] = [
  {
    id: 'ACC-TG-CERAMIC',
    labelEn: 'Ceramic Tempered Glass',
    labelId: 'Tempered Glass Keramik',
    priceIdr: 120000,
  },
  {
    id: 'ACC-PD-20W',
    labelEn: '20W USB-C PD Fast Charger',
    labelId: 'Charger Cepat USB-C PD 20W',
    priceIdr: 250000,
  },
  {
    id: 'ACC-CASE-MAG',
    labelEn: 'MagSafe Shockproof Case',
    labelId: 'Casing Shockproof MagSafe',
    priceIdr: 150000,
  },
];

const PART_GRADE_LABELS: Record<PartGrade, { en: string; id: string }> = {
  oem_new: { en: 'Genuine OEM', id: 'OEM Asli (Baru)' },
  oem_pull: { en: 'OEM Pulled', id: 'OEM Cabutan' },
  oem_refurbished: { en: 'Refurbished OEM', id: 'OEM Rekondisi' },
  aftermarket_high: { en: 'Aftermarket High', id: 'Aftermarket Tinggi' },
  aftermarket_std: { en: 'Aftermarket Standard', id: 'Aftermarket Standar' },
};

const PAYMENT_METHOD_LABELS: Record<
  PosPaymentSplit['method'],
  { en: string; id: string }
> = {
  cash: { en: 'Cash', id: 'Tunai' },
  qris: { en: 'QRIS', id: 'QRIS' },
  bank_transfer: { en: 'Bank Transfer', id: 'Transfer Bank' },
  midtrans_xendit: { en: 'Midtrans / Xendit Link', id: 'Tautan Midtrans / Xendit' },
};

function computeTicketRepairCost(ticket: RepairTicket): number {
  if (ticket.isWarrantyClaim) return 0;
  const q = ticket.quotation;
  if (q) {
    if (q.status === 'declined') return q.diagnosticFeeIdr;
    const selected = q.options.find((o) => o.id === q.selectedOptionId);
    if (selected) return selected.totalIdr;
    if (q.options.length > 0) return q.options[0].totalIdr;
  }
  return ticket.snapshot.estimatedMaxIdr || 0;
}

function createDefaultTierOptions(ticket: RepairTicket, secondaryFaultFee: number): QuotationOption[] {
  const base = Math.max(500000, ticket.snapshot.estimatedMaxIdr || 1500000);
  return [
    {
      id: `OPT-${ticket.id}-OEM`,
      labelEn: 'Genuine OEM',
      labelId: 'OEM Asli',
      partGrade: 'oem_new',
      partsCostIdr: Math.round(base * 0.78),
      laborFeeIdr: Math.round(base * 0.22) + secondaryFaultFee,
      totalIdr: base + secondaryFaultFee,
      warrantyDays: 180,
      etaHours: 4,
    },
    {
      id: `OPT-${ticket.id}-PULL`,
      labelEn: 'OEM Pulled',
      labelId: 'OEM Cabutan',
      partGrade: 'oem_pull',
      partsCostIdr: Math.round(base * 0.52),
      laborFeeIdr: Math.round(base * 0.2) + secondaryFaultFee,
      totalIdr: Math.round(base * 0.72) + secondaryFaultFee,
      warrantyDays: 90,
      etaHours: 6,
    },
    {
      id: `OPT-${ticket.id}-AMH`,
      labelEn: 'Aftermarket High',
      labelId: 'Aftermarket Tinggi',
      partGrade: 'aftermarket_high',
      partsCostIdr: Math.round(base * 0.35),
      laborFeeIdr: Math.round(base * 0.15) + secondaryFaultFee,
      totalIdr: Math.round(base * 0.5) + secondaryFaultFee,
      warrantyDays: 30,
      etaHours: 3,
    },
  ];
}

export const PosModule: React.FC = () => {
  const {
    lang,
    effectiveRole,
    branchId,
    policy,
    tickets,
    selectedTicket,
    setSelectedTicketId,
    invoices,
    cashUps,
    approvalRequests,
    createOrReviseQuotation,
    approveQuotation,
    rejectQuotation,
    deleteDraftQuotation,
    declineQuotation,
    processPosCheckout,
    completeHandover,
    createWarrantyReturn,
    recordShiftCashUp,
    sendChannelNotification,
    requestApproval,
    decideApproval,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<PosTab>('quoting');

  // Quoting & BER states
  const [includeSecondaryFault, setIncludeSecondaryFault] = useState(false);
  const secondaryFaultFee = 250000;
  const [preApprovedCeiling, setPreApprovedCeiling] = useState(2000000);
  const [reconsentNote, setReconsentNote] = useState(
    'Found corroded Face ID flex under EMI shield — requires microsoldering'
  );
  const [reconsentExtraIdr, setReconsentExtraIdr] = useState(450000);
  const [diagFeeInput, setDiagFeeInput] = useState(100000);
  const [singlePartsIdr, setSinglePartsIdr] = useState(1450000);
  const [singleLaborIdr, setSingleLaborIdr] = useState(400000);
  const [singleWarrantyDays, setSingleWarrantyDays] = useState(90);
  const [showEuQuoteModal, setShowEuQuoteModal] = useState(false);
  const [berNotice, setBerNotice] = useState<string | null>(null);

  // Quote CRUD modal states
  const [quoteSheetOpen, setQuoteSheetOpen] = useState(false);
  const [draftQuoteOptions, setDraftQuoteOptions] = useState<QuotationOption[]>([]);
  const [quoteFormError, setQuoteFormError] = useState('');
  const [rejectQuoteOpen, setRejectQuoteOpen] = useState(false);
  const [deleteQuoteOpen, setDeleteQuoteOpen] = useState(false);
  const [quoteActionNotice, setQuoteActionNotice] = useState<string | null>(null);

  // POS & Shift Cash-Up states
  const [retailCart, setRetailCart] = useState<{ id: string; label: string; qty: number; priceIdr: number }[]>([]);
  const [discountIdr, setDiscountIdr] = useState(0);
  const [depositCreditIdr, setDepositCreditIdr] = useState(0);
  const [cashAmount, setCashAmount] = useState(0);
  const [qrisAmount, setQrisAmount] = useState(0);
  const [transferAmount, setTransferAmount] = useState(0);
  const [midtransAmount, setMidtransAmount] = useState(0);
  const [lastInvoice, setLastInvoice] = useState<PosInvoice | null>(null);
  const [posError, setPosError] = useState<string | null>(null);
  const [showThermalModal, setShowThermalModal] = useState(false);
  const [showFormalInvoiceModal, setShowFormalInvoiceModal] = useState(false);

  // Blind Shift Cash-Up
  const [countedCashInput, setCountedCashInput] = useState('');
  const [cashUpNotes, setCashUpNotes] = useState('');
  const [latestCashUp, setLatestCashUp] = useState(cashUps[0] ?? null);

  // Handover & Warranty states
  const [coTests, setCoTests] = useState({
    displayTouch: true,
    charging: true,
    audioMic: true,
    biometricsCamera: true,
  });
  const [otpInput, setOtpInput] = useState('');
  const [handoverFeedback, setHandoverFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [warrantyReason, setWarrantyReason] = useState('Intermittent touch response after repair');
  const [activeWarrantyApproval, setActiveWarrantyApproval] = useState<ApprovalRequest | null>(null);
  const [warrantyApprovalNotice, setWarrantyApprovalNotice] = useState<string | null>(null);

  // Abandoned aging simulation
  const [simulatedAgingBoostDays, setSimulatedAgingBoostDays] = useState(0);
  const [agingNotice, setAgingNotice] = useState<string | null>(null);

  const ticket = selectedTicket ?? tickets[0];

  const canSeeCosts =
    ACTOR_SHELLS[effectiveRole].canSeeCostsAndMargins || policy.shopMode === 'solo_counter';

  const currentOptions: QuotationOption[] = useMemo(() => {
    if (!ticket) return [];
    if (ticket.quotation && ticket.quotation.options.length > 0) {
      return ticket.quotation.options;
    }
    return createDefaultTierOptions(ticket, includeSecondaryFault ? secondaryFaultFee : 0);
  }, [ticket, includeSecondaryFault, secondaryFaultFee]);

  // Aging calculation
  const agingRows = useMemo(() => {
    const nowMs = Date.now();
    return tickets.map((t) => {
      const baseDays = Math.max(
        0,
        Math.floor((nowMs - new Date(t.updatedAt).getTime()) / (1000 * 60 * 60 * 24))
      );
      const effectiveDays = baseDays + simulatedAgingBoostDays;
      let bucket: 'current' | '30d' | '60d' | '90d' = 'current';
      if (effectiveDays >= 90) bucket = '90d';
      else if (effectiveDays >= 60) bucket = '60d';
      else if (effectiveDays >= 30) bucket = '30d';
      return { ticket: t, effectiveDays, bucket };
    });
  }, [tickets, simulatedAgingBoostDays]);

  const warrantyApprovals = useMemo(
    () => approvalRequests.filter((a) => a.kind === 'warranty_claim'),
    [approvalRequests]
  );

  if (!ticket) {
    return (
      <EmptyState
        icon={<Receipt className="h-10 w-10" />}
        title={lang === 'en' ? 'No Tickets Found' : 'Tidak Ada Tiket'}
        description={
          lang === 'en'
            ? 'Create or select a repair ticket to use Quoting, POS & Handover.'
            : 'Buat atau pilih tiket perbaikan untuk menggunakan Penawaran, Kasir & Serah Terima.'
        }
      />
    );
  }

  const stageLabel = STAGE_LABELS[ticket.stage]?.[lang] ?? ticket.stage;
  const repairBaseCost = computeTicketRepairCost(ticket);
  const berRatioPct =
    ticket.device.marketValueIdr > 0
      ? Math.round((repairBaseCost / ticket.device.marketValueIdr) * 100)
      : 0;
  const isBer = berRatioPct > 65;

  // POS totals
  const retailSubtotal = retailCart.reduce((sum, item) => sum + item.qty * item.priceIdr, 0);
  const canApplyDiscount =
    policy.shopMode === 'solo_counter' ||
    effectiveRole === 'superadmin' ||
    effectiveRole === 'owner' ||
    effectiveRole === 'front_desk';
  const maxDiscountAllowed =
    policy.shopMode === 'solo_counter' || effectiveRole === 'owner' || effectiveRole === 'superadmin'
      ? repairBaseCost + retailSubtotal
      : effectiveRole === 'front_desk'
      ? Math.round((repairBaseCost + retailSubtotal) * 0.15)
      : 0;
  const effectiveDiscount = canApplyDiscount
    ? Math.min(Math.max(0, discountIdr), maxDiscountAllowed)
    : 0;
  const posGross = repairBaseCost + retailSubtotal;
  const posTotalDue = Math.max(0, posGross - effectiveDiscount - Math.max(0, depositCreditIdr));
  const ppnTaxPortion = Math.round((posTotalDue * 11) / 111);
  const paymentSum = cashAmount + qrisAmount + transferAmount + midtransAmount;

  const ticketInvoice =
    lastInvoice?.ticketId === ticket.id
      ? lastInvoice
      : invoices.find((inv) => inv.id === ticket.posInvoiceId || inv.ticketId === ticket.id) ?? null;

  const openQuoteSheet = () => {
    const seed = currentOptions.map((o) => ({ ...o }));
    setDraftQuoteOptions(
      seed.length > 0 ? seed : createDefaultTierOptions(ticket, includeSecondaryFault ? secondaryFaultFee : 0)
    );
    setQuoteFormError('');
    setQuoteSheetOpen(true);
  };

  const handleUpdateDraftOption = (
    idx: number,
    patch: Partial<QuotationOption>
  ) => {
    setDraftQuoteOptions((prev) =>
      prev.map((opt, i) => {
        if (i !== idx) return opt;
        const next = { ...opt, ...patch };
        if (patch.partsCostIdr !== undefined || patch.laborFeeIdr !== undefined) {
          next.totalIdr = Math.max(0, next.partsCostIdr) + Math.max(0, next.laborFeeIdr);
        } else if (patch.totalIdr !== undefined) {
          const total = Math.max(0, patch.totalIdr);
          next.partsCostIdr = Math.round(total * 0.7);
          next.laborFeeIdr = total - next.partsCostIdr;
        }
        return next;
      })
    );
  };

  const handleAddDraftTier = () => {
    const idx = draftQuoteOptions.length + 1;
    setDraftQuoteOptions((prev) => [
      ...prev,
      {
        id: `OPT-${ticket.id}-T${idx}-${Date.now().toString().slice(-3)}`,
        labelEn: `Custom Tier ${idx}`,
        labelId: `Opsi Kustom ${idx}`,
        partGrade: 'oem_refurbished',
        partsCostIdr: 500000,
        laborFeeIdr: 250000,
        totalIdr: 750000,
        warrantyDays: 60,
        etaHours: 4,
      },
    ]);
  };

  const handleRemoveDraftTier = (idx: number) => {
    setDraftQuoteOptions((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmitQuoteSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftQuoteOptions.length === 0) {
      setQuoteFormError('At least one quotation option is required.');
      return;
    }
    const invalid = draftQuoteOptions.some((o) => !o.labelEn.trim() || o.totalIdr <= 0);
    if (invalid) {
      setQuoteFormError('Every option needs a label and total greater than Rp 0.');
      return;
    }
    createOrReviseQuotation(ticket.id, draftQuoteOptions);
    setQuoteSheetOpen(false);
    setQuoteActionNotice(
      lang === 'en'
        ? `Saved quotation for ${ticket.id} (${draftQuoteOptions.length} option(s)).`
        : `Penawaran untuk ${ticket.id} disimpan (${draftQuoteOptions.length} opsi).`
    );
  };

  const handleAddRetail = (acc: RetailAccessory) => {
    setRetailCart((prev) => {
      const existing = prev.find((i) => i.id === acc.id);
      if (existing) {
        return prev.map((i) => (i.id === acc.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          id: acc.id,
          label: lang === 'en' ? acc.labelEn : acc.labelId,
          qty: 1,
          priceIdr: acc.priceIdr,
        },
      ];
    });
  };

  const handleSendSingleQuote = () => {
    const extra = includeSecondaryFault ? secondaryFaultFee : 0;
    const opt: QuotationOption = {
      id: `OPT-${ticket.id}-SINGLE`,
      labelEn: 'Single Itemized Quote',
      labelId: 'Penawaran Rincian Tunggal',
      partGrade: 'oem_new',
      partsCostIdr: singlePartsIdr,
      laborFeeIdr: singleLaborIdr + extra,
      totalIdr: singlePartsIdr + singleLaborIdr + extra,
      warrantyDays: singleWarrantyDays,
      etaHours: 5,
    };
    createOrReviseQuotation(ticket.id, [opt]);
  };

  const handleMidRepairReconsent = () => {
    const baseOpts = currentOptions.map((o) => ({
      ...o,
      laborFeeIdr: o.laborFeeIdr + reconsentExtraIdr,
      totalIdr: o.totalIdr + reconsentExtraIdr,
    }));
    createOrReviseQuotation(ticket.id, baseOpts);
    sendChannelNotification(
      ticket.id,
      policy.commsChannel === 'sms_email_first' ? 'sms' : 'whatsapp',
      `Mid-repair photo re-consent (${reconsentNote}): +${formatIdr(reconsentExtraIdr)}`
    );
  };

  const handleOfferTradeIn = () => {
    sendChannelNotification(
      ticket.id,
      policy.commsChannel === 'sms_email_first' ? 'sms' : 'whatsapp',
      `BER (${berRatioPct}% > 65%) Trade-In / Refurbish offer sent for ${ticket.device.brand} ${ticket.device.model}.`
    );
    setBerNotice(
      lang === 'en'
        ? `Trade-In / Refurbish offer queued for ${ticket.customer.name} (${berRatioPct}% BER).`
        : `Penawaran Tukar Tambah / Rekondisi dikirim ke ${ticket.customer.name} (${berRatioPct}% BER).`
    );
  };

  const handleSplitCheckout = () => {
    setPosError(null);
    const legs: PosPaymentSplit[] = [];
    if (cashAmount > 0) legs.push({ method: 'cash', amountIdr: cashAmount });
    if (qrisAmount > 0) legs.push({ method: 'qris', amountIdr: qrisAmount, reference: 'QRIS-BUDI-01' });
    if (transferAmount > 0)
      legs.push({ method: 'bank_transfer', amountIdr: transferAmount, reference: 'BCA-882910' });
    if (midtransAmount > 0)
      legs.push({
        method: 'midtrans_xendit',
        amountIdr: midtransAmount,
        reference: `https://pay.budi.id/${ticket.id}`,
      });

    if (legs.length === 0 && posTotalDue > 0) {
      setPosError(
        lang === 'en'
          ? 'Enter at least one payment amount before checkout.'
          : 'Masukkan minimal satu nominal pembayaran sebelum checkout.'
      );
      return;
    }

    if (paymentSum < posTotalDue) {
      setPosError(
        lang === 'en'
          ? `Payment total (${formatIdr(paymentSum)}) is less than Total Due (${formatIdr(posTotalDue)}).`
          : `Total bayar (${formatIdr(paymentSum)}) kurang dari Total Tagihan (${formatIdr(posTotalDue)}).`
      );
      return;
    }

    const inv = processPosCheckout(
      ticket.id,
      legs.length > 0 ? legs : [{ method: 'cash', amountIdr: 0 }]
    );
    if (inv) {
      setLastInvoice(inv);
    }
  };

  const handleBlindCashUp = (e: React.FormEvent) => {
    e.preventDefault();
    const counted = Number(countedCashInput.replace(/\D/g, '') || '0');
    const entry = recordShiftCashUp(counted, cashUpNotes || 'End-of-day blind cash-up');
    setLatestCashUp(entry);
    setCountedCashInput('');
    setCashUpNotes('');
  };

  const handleCompleteHandover = () => {
    const allCoTested =
      coTests.displayTouch && coTests.charging && coTests.audioMic && coTests.biometricsCamera;
    if (!allCoTested) {
      setHandoverFeedback({
        ok: false,
        message:
          lang === 'en'
            ? 'All customer co-test checkboxes must be confirmed before handover.'
            : 'Semua kotak uji bersama pelanggan harus dikonfirmasi sebelum serah terima.',
      });
      return;
    }
    const res = completeHandover(ticket.id, otpInput);
    if (!res.ok) {
      setHandoverFeedback({
        ok: false,
        message: res.error ?? 'OTP verification failed',
      });
      return;
    }
    setHandoverFeedback({
      ok: true,
      message:
        lang === 'en'
          ? 'Handover verified! DeviceAccess passcode purged and Digital Warranty Card issued.'
          : 'Serah terima terverifikasi! Kode sandi DeviceAccess dihapus dan Kartu Garansi Digital diterbitkan.',
    });
  };

  const handleCreateWarrantyReturn = () => {
    const created = createWarrantyReturn(ticket.id, warrantyReason);
    if (created) {
      requestApproval({
        kind: 'warranty_claim',
        targetId: created.id,
        title: `Warranty Return Rp 0 Coverage: ${created.id} (prior ${ticket.id})`,
        approverRoles: ['owner', 'superadmin'],
        amountIdr: 0,
        notes: warrantyReason,
      });
      setHandoverFeedback({
        ok: true,
        message:
          lang === 'en'
            ? `Created linked Warranty Return ${created.id} (Rp 0) referencing ${ticket.id}.`
            : `Membuat Klaim Garansi ${created.id} (Rp 0) yang terhubung ke ${ticket.id}.`,
      });
    }
  };

  const handleDecideWarrantyApproval = (decision: 'approved' | 'rejected', reason: string) => {
    if (!activeWarrantyApproval) return;
    const res = decideApproval(activeWarrantyApproval.id, decision, reason);
    if (!res.ok) {
      setWarrantyApprovalNotice(res.error ?? 'Approval decision failed.');
      return;
    }
    setWarrantyApprovalNotice(
      lang === 'en'
        ? `Warranty claim ${activeWarrantyApproval.targetId} ${decision}.`
        : `Klaim garansi ${activeWarrantyApproval.targetId} ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`
    );
  };

  return (
    <div className="space-y-4">
      <RoleGateBanner
        allowedRoles={['owner', 'front_desk']}
        messageEn="Quoting, POS Checkout & Handover are operated by Front Desk / Owner (or any role in Solo-Counter mode)."
        messageId="Penawaran, Kasir & Serah Terima dioperasikan oleh Kasir / Pemilik (atau peran apa pun di mode Konter Tunggal)."
      />

      <SectionHeader
        title={lang === 'en' ? 'Quoting, POS & Handover' : 'Penawaran, Kasir & Serah Terima'}
        subtitle={
          lang === 'en'
            ? `Active Ticket: ${ticket.id} (${ticket.device.brand} ${ticket.device.model}) • Stage: ${stageLabel}`
            : `Tiket Aktif: ${ticket.id} (${ticket.device.brand} ${ticket.device.model}) • Tahap: ${stageLabel}`
        }
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {(['TKT-2026-003', 'TKT-2026-009', 'TKT-2026-007', 'TKT-2026-008'] as const).map(
              (id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedTicketId(id)}
                  className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                    ticket.id === id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {id}
                </button>
              )
            )}
          </div>
        }
      />

      {/* Sub-tabs (horizontally scrollable on 375px mobile) */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2">
        {(
          [
            {
              id: 'quoting',
              labelEn: '1. Quoting & BER',
              labelId: '1. Penawaran & BER',
              icon: FileText,
            },
            {
              id: 'pos',
              labelEn: '2. Unified POS & Cash-Up',
              labelId: '2. Kasir & Tutup Shift',
              icon: CreditCard,
            },
            {
              id: 'handover',
              labelEn: '3. Handover & Warranty',
              labelId: '3. Serah Terima & Garansi',
              icon: KeyRound,
            },
            {
              id: 'aging',
              labelEn: '4. Abandoned Aging (>30/60/90d)',
              labelId: '4. Usia Barang (>30/60/90h)',
              icon: Clock,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {lang === 'en' ? tab.labelEn : tab.labelId}
            </button>
          );
        })}
      </div>

      {/* TAB 1: QUOTING & BER */}
      {activeTab === 'quoting' && (
        <div className="space-y-4">
          {/* BER EconomicDeath Warning Banner */}
          <Card className={`p-4 ${isBer ? 'border-red-300 bg-red-50/70' : 'border-slate-200'}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Calculator className={`h-5 w-5 ${isBer ? 'text-red-600' : 'text-slate-600'}`} />
                  <h3 className="text-sm font-semibold text-slate-900">
                    EconomicDeath (BER) Check — {ticket.device.brand} {ticket.device.model}
                  </h3>
                  {isBer ? (
                    <Badge variant="red">BER Alert: {berRatioPct}% &gt; 65%</Badge>
                  ) : (
                    <Badge variant="green">Economical: {berRatioPct}% ≤ 65%</Badge>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  {lang === 'en'
                    ? `Estimated/Quoted Repair: ${formatIdr(repairBaseCost)} vs. Market Value: ${formatIdr(
                        ticket.device.marketValueIdr
                      )} (${berRatioPct}% ratio, threshold 65%).`
                    : `Estimasi/Penawaran Perbaikan: ${formatIdr(
                        repairBaseCost
                      )} vs. Nilai Pasar: ${formatIdr(
                        ticket.device.marketValueIdr
                      )} (rasio ${berRatioPct}%, batas 65%).`}
                </p>
                {berNotice && (
                  <p className="text-xs font-medium text-emerald-700">{berNotice}</p>
                )}
              </div>
              {isBer && (
                <button
                  type="button"
                  onClick={handleOfferTradeIn}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Sparkles className="h-4 w-4" />
                  {lang === 'en' ? 'Offer Trade-In / Refurbish' : 'Tawarkan Tukar Tambah / Rekondisi'}
                </button>
              )}
            </div>
          </Card>

          {/* Policy & Quotation Header + CRUD Actions */}
          <Card className="p-4">
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">
                  {policy.pricingPolicy === 'multi_tier_quote'
                    ? lang === 'en'
                      ? 'Policy: Multi-Tier Quote'
                      : 'Kebijakan: Penawaran Multi-Tingkat'
                    : lang === 'en'
                    ? 'Policy: Single Itemized'
                    : 'Kebijakan: Rincian Tunggal'}
                </Badge>
                {ticket.quotation ? (
                  <Badge
                    variant={
                      ticket.quotation.status === 'approved'
                        ? 'green'
                        : ticket.quotation.status === 'declined'
                        ? 'red'
                        : 'amber'
                    }
                  >
                    Quotation v{ticket.quotation.version} • {ticket.quotation.status.toUpperCase()}
                  </Badge>
                ) : (
                  <Badge variant="neutral">
                    {lang === 'en' ? 'Estimate Only (Non-Binding)' : 'Hanya Estimasi'}
                  </Badge>
                )}
                {!canSeeCosts && (
                  <Badge variant="neutral">
                    <EyeOff className="h-3 w-3" />
                    {lang === 'en' ? 'Cost/Margin Hidden' : 'Biaya/Margin Disembunyikan'}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeSecondaryFault}
                    onChange={(e) => setIncludeSecondaryFault(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  {lang === 'en'
                    ? `Include Secondary Fault (+${formatIdr(secondaryFaultFee)})`
                    : `Sertakan Kerusakan Sekunder (+${formatIdr(secondaryFaultFee)})`}
                </label>
                <button
                  type="button"
                  onClick={() => setShowEuQuoteModal(true)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'EU Quote Form Preview' : 'Pratinjau Form Penawaran EU'}
                </button>
                <button
                  type="button"
                  onClick={openQuoteSheet}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  {ticket.quotation
                    ? lang === 'en'
                      ? 'Create / Revise Quote'
                      : 'Buat / Revisi Penawaran'
                    : lang === 'en'
                    ? 'Create Quote'
                    : 'Buat Penawaran'}
                </button>
                {ticket.quotation &&
                  ticket.quotation.status !== 'approved' &&
                  ticket.quotation.status !== 'declined' && (
                    <button
                      type="button"
                      onClick={() => setRejectQuoteOpen(true)}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      {lang === 'en' ? 'Reject Quote' : 'Tolak Penawaran'}
                    </button>
                  )}
                {ticket.quotation && ticket.quotation.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => setDeleteQuoteOpen(true)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {lang === 'en' ? 'Delete Quote' : 'Hapus Penawaran'}
                  </button>
                )}
              </div>
            </div>

            {quoteActionNotice && (
              <div
                role="status"
                className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-800"
              >
                {quoteActionNotice}
              </div>
            )}

            {/* Pre-Approved Cost Ceiling */}
            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-xs font-semibold text-slate-700">
                {lang === 'en' ? 'Pre-Approved Cost Ceiling:' : 'Batas Biaya Pra-Persetujuan:'}
              </span>
              <input
                type="number"
                value={preApprovedCeiling}
                onChange={(e) => setPreApprovedCeiling(Number(e.target.value) || 0)}
                className="min-h-[40px] w-36 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                aria-label="Pre-approved cost ceiling"
              />
              <span className="text-xs text-slate-600">{formatIdr(preApprovedCeiling)}</span>
              {currentOptions.some((o) => o.totalIdr <= preApprovedCeiling) ? (
                <Badge variant="green">
                  {lang === 'en' ? 'Within Pre-Approved Ceiling' : 'Dalam Batas Pra-Persetujuan'}
                </Badge>
              ) : (
                <Badge variant="amber">
                  {lang === 'en' ? 'Exceeds Ceiling — Consent Required' : 'Melebihi Batas — Butuh Persetujuan'}
                </Badge>
              )}
            </div>

            {/* Multi-Tier vs Single Itemized */}
            {policy.pricingPolicy === 'multi_tier_quote' ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {currentOptions.map((opt) => {
                  const isSelected = ticket.quotation?.selectedOptionId === opt.id;
                  const effectiveTotal = opt.totalIdr;
                  return (
                    <div
                      key={opt.id}
                      className={`flex flex-col justify-between rounded-lg border p-4 ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-semibold text-slate-900">
                            {lang === 'en' ? opt.labelEn : opt.labelId}
                          </h4>
                          <Badge variant={opt.partGrade === 'oem_new' ? 'blue' : 'neutral'}>
                            {PART_GRADE_LABELS[opt.partGrade][lang]}
                          </Badge>
                        </div>
                        <div className="mt-3 text-xl font-bold text-slate-900">
                          {formatIdr(effectiveTotal)}
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-slate-600">
                          {canSeeCosts ? (
                            <>
                              <div className="flex justify-between">
                                <span>{lang === 'en' ? 'Parts Cost' : 'Biaya Suku Cadang'}:</span>
                                <span>{formatIdr(opt.partsCostIdr)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>{lang === 'en' ? 'Labor / Margin' : 'Jasa / Margin'}:</span>
                                <span>{formatIdr(opt.laborFeeIdr)}</span>
                              </div>
                            </>
                          ) : (
                            <div className="text-[11px] italic text-slate-400">
                              {lang === 'en'
                                ? 'Internal cost & margin breakdown restricted'
                                : 'Rincian biaya & margin dibatasi'}
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>{lang === 'en' ? 'Warranty' : 'Garansi'}:</span>
                            <span>{opt.warrantyDays} {lang === 'en' ? 'days' : 'hari'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>ETA:</span>
                            <span>{opt.etaHours}h</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!ticket.quotation) {
                            createOrReviseQuotation(ticket.id, currentOptions);
                          }
                          approveQuotation(ticket.id, opt.id, policy.commsChannel);
                        }}
                        className={`mt-4 min-h-[40px] w-full rounded-md px-3 py-2 text-xs font-semibold transition ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {isSelected
                          ? lang === 'en'
                            ? 'Approved'
                            : 'Disetujui'
                          : lang === 'en'
                          ? `Approve ${opt.labelEn}`
                          : `Setujui ${opt.labelId}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en' ? 'Single Itemized Quotation Builder' : 'Pembuat Penawaran Rincian Tunggal'}
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {canSeeCosts ? (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          {lang === 'en' ? 'Parts Cost (IDR)' : 'Biaya Suku Cadang (IDR)'}
                        </label>
                        <input
                          type="number"
                          value={singlePartsIdr}
                          onChange={(e) => setSinglePartsIdr(Number(e.target.value) || 0)}
                          className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          {lang === 'en' ? 'Labor Fee (IDR)' : 'Biaya Jasa (IDR)'}
                        </label>
                        <input
                          type="number"
                          value={singleLaborIdr}
                          onChange={(e) => setSingleLaborIdr(Number(e.target.value) || 0)}
                          className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600">
                        {lang === 'en' ? 'Total Quote Price (IDR)' : 'Total Harga Penawaran (IDR)'}
                      </label>
                      <input
                        type="number"
                        value={singlePartsIdr + singleLaborIdr}
                        onChange={(e) => {
                          const total = Number(e.target.value) || 0;
                          const parts = Math.round(total * 0.7);
                          setSinglePartsIdr(parts);
                          setSingleLaborIdr(total - parts);
                        }}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Warranty (Days)' : 'Garansi (Hari)'}
                    </label>
                    <input
                      type="number"
                      value={singleWarrantyDays}
                      onChange={(e) => setSingleWarrantyDays(Number(e.target.value) || 0)}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="text-sm font-bold text-slate-900">
                    Total:{' '}
                    {formatIdr(
                      singlePartsIdr +
                        singleLaborIdr +
                        (includeSecondaryFault ? secondaryFaultFee : 0)
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleSendSingleQuote}
                      className="min-h-[40px] rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      {lang === 'en' ? 'Send Itemized Quote' : 'Kirim Penawaran Rincian'}
                    </button>
                    {ticket.quotation?.options[0] && (
                      <button
                        type="button"
                        onClick={() =>
                          approveQuotation(
                            ticket.id,
                            ticket.quotation!.options[0].id,
                            policy.commsChannel
                          )
                        }
                        className="min-h-[40px] rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        {lang === 'en' ? 'Approve Quote' : 'Setujui Penawaran'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* Mid-Repair Photo Re-Consent & Declined Path */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en' ? 'Mid-Repair Photo Re-Consent' : 'Persetujuan Ulang Foto Tengah Perbaikan'}
                </h4>
                <Badge variant="purple">Creates v{(ticket.quotation?.version ?? 1) + 1}</Badge>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Pauses work & SLA, creates immutable new quotation version, and sends photo evidence to customer.'
                  : 'Menjeda pekerjaan & SLA, membuat versi penawaran baru, dan mengirim bukti foto ke pelanggan.'}
              </p>
              <input
                type="text"
                value={reconsentNote}
                onChange={(e) => setReconsentNote(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                aria-label="Mid-repair finding note"
              />
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="number"
                  value={reconsentExtraIdr}
                  onChange={(e) => setReconsentExtraIdr(Number(e.target.value) || 0)}
                  className="min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs sm:w-32"
                  aria-label="Additional cost IDR"
                />
                <button
                  type="button"
                  onClick={handleMidRepairReconsent}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Send Re-Consent (v+1)' : 'Kirim Persetujuan Ulang'}
                </button>
              </div>
            </Card>

            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en' ? 'Declined / Unrepairable Path' : 'Jalur Ditolak / Tidak Dapat Diperbaiki'}
                </h4>
                <Badge variant="red">Release Reserved Parts</Badge>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Logs customer decline, charges diagnostic fee, releases reserved parts, and moves ticket to Ready for Pickup.'
                  : 'Mencatat penolakan pelanggan, mengenakan biaya diagnosis, melepas suku cadang, dan memindahkan tiket ke Siap Diambil.'}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="number"
                  value={diagFeeInput}
                  onChange={(e) => setDiagFeeInput(Number(e.target.value) || 0)}
                  className="min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs sm:w-32"
                  aria-label="Diagnostic fee IDR"
                />
                <button
                  type="button"
                  onClick={() => declineQuotation(ticket.id, diagFeeInput)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Decline & Charge Diag Fee' : 'Tolak & Kenakan Biaya Cek'}
                </button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: UNIFIED POS & SHIFT CASH-UP */}
      {activeTab === 'pos' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card className="space-y-4 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? `Unified Repair + Retail POS (${ticket.id})`
                    : `Kasir Terpadu Perbaikan + Ritel (${ticket.id})`}
                </h3>
                {ticketInvoice && <Badge variant="green">Paid • {ticketInvoice.id}</Badge>}
              </div>

              {/* Ticket Repair Line */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">
                      {ticket.issues[0]?.titleEn ?? 'Repair Service'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {ticket.isWarrantyClaim
                        ? 'Warranty Claim (Rp 0)'
                        : ticket.quotation?.status === 'declined'
                        ? 'Diagnostic Fee (Quote Declined)'
                        : 'Approved Repair Service'}
                    </div>
                  </div>
                  <div className="font-semibold text-slate-900">{formatIdr(repairBaseCost)}</div>
                </div>
              </div>

              {/* Direct Retail Accessories */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Add Retail Accessories' : 'Tambah Aksesori Ritel'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {RETAIL_ACCESSORIES.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => handleAddRetail(acc)}
                      className="min-h-[40px] rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      + {lang === 'en' ? acc.labelEn : acc.labelId} ({formatIdr(acc.priceIdr)})
                    </button>
                  ))}
                </div>
                {retailCart.length > 0 && (
                  <div className="mt-2 space-y-1 rounded-md border border-slate-200 p-2 text-xs">
                    {retailCart.map((item) => (
                      <div key={item.id} className="flex items-center justify-between">
                        <span>
                          {item.label} × {item.qty}
                        </span>
                        <span className="font-medium">{formatIdr(item.qty * item.priceIdr)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Permissioned Discount & Deposit Credit */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      {lang === 'en' ? 'Discount (IDR)' : 'Diskon (IDR)'}
                    </label>
                    {!canApplyDiscount && <Badge variant="amber">Blocked for {effectiveRole}</Badge>}
                  </div>
                  <input
                    type="number"
                    disabled={!canApplyDiscount}
                    value={canApplyDiscount ? discountIdr : 0}
                    onChange={(e) => setDiscountIdr(Number(e.target.value) || 0)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    aria-label="Discount IDR"
                  />
                </div>
                <div className="rounded-md border border-slate-200 p-3">
                  <label className="text-xs font-semibold text-slate-700">
                    {lang === 'en' ? 'Deposit / Credit Applied (IDR)' : 'Potongan Deposit / Kredit (IDR)'}
                  </label>
                  <input
                    type="number"
                    value={depositCreditIdr}
                    onChange={(e) => setDepositCreditIdr(Number(e.target.value) || 0)}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                    aria-label="Deposit credit IDR"
                  />
                </div>
              </div>

              {/* Totals Summary */}
              <div className="rounded-lg bg-slate-900 p-3 text-white">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>{lang === 'en' ? 'Subtotal' : 'Subtotal'}</span>
                  <span>{formatIdr(posGross)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-300">
                  <span>{lang === 'en' ? 'PPN (11% included)' : 'PPN (11% termasuk)'}</span>
                  <span>{formatIdr(ppnTaxPortion)}</span>
                </div>
                <div className="mt-1 flex justify-between border-t border-slate-700 pt-1 text-base font-bold">
                  <span>{lang === 'en' ? 'Total Due' : 'Total Tagihan'}</span>
                  <span>{formatIdr(posTotalDue)}</span>
                </div>
              </div>

              {/* Split Payment Inputs */}
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {lang === 'en' ? 'Split Payment Methods' : 'Metode Pembayaran Terpisah'}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const half = Math.floor(posTotalDue / 2);
                        setCashAmount(half);
                        setQrisAmount(posTotalDue - half);
                        setTransferAmount(0);
                        setMidtransAmount(0);
                      }}
                      className="min-h-[40px] rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                    >
                      50% Cash + 50% QRIS
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCashAmount(posTotalDue);
                        setQrisAmount(0);
                        setTransferAmount(0);
                        setMidtransAmount(0);
                      }}
                      className="min-h-[40px] rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                    >
                      Full Cash
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <div>
                    <label className="block text-xs text-slate-600">
                      {PAYMENT_METHOD_LABELS.cash[lang]} (IDR)
                    </label>
                    <input
                      type="number"
                      value={cashAmount}
                      onChange={(e) => setCashAmount(Number(e.target.value) || 0)}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      aria-label="Cash payment IDR"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600">
                      {PAYMENT_METHOD_LABELS.qris[lang]} (IDR)
                    </label>
                    <input
                      type="number"
                      value={qrisAmount}
                      onChange={(e) => setQrisAmount(Number(e.target.value) || 0)}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      aria-label="QRIS payment IDR"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600">
                      {PAYMENT_METHOD_LABELS.bank_transfer[lang]} (IDR)
                    </label>
                    <input
                      type="number"
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(Number(e.target.value) || 0)}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      aria-label="Bank transfer payment IDR"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600">
                      {PAYMENT_METHOD_LABELS.midtrans_xendit[lang]} (IDR)
                    </label>
                    <input
                      type="number"
                      value={midtransAmount}
                      onChange={(e) => setMidtransAmount(Number(e.target.value) || 0)}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      aria-label="Midtrans Xendit payment IDR"
                    />
                  </div>
                </div>

                {posError && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {posError}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={handleSplitCheckout}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    <CreditCard className="h-4 w-4" />
                    {lang === 'en' ? 'Process Split Checkout' : 'Proses Pembayaran Terpisah'}
                  </button>

                  {ticketInvoice && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShowThermalModal(true)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {lang === 'en' ? 'Thermal Receipt (80mm)' : 'Struk Termal (80mm)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFormalInvoiceModal(true)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {lang === 'en' ? 'Formal Invoice PDF' : 'Faktur Resmi PDF'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Blind Shift Cash-Up */}
          <Card className="h-fit space-y-3 p-4">
            <div className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-emerald-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'en' ? 'End-of-Day Blind Shift Cash-Up' : 'Tutup Shift Kasir (Buta)'}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? `Branch ${branchId}: enter physical drawer count before seeing expected cash.`
                : `Cabang ${branchId}: masukkan jumlah uang fisik laci sebelum melihat ekspektasi sistem.`}
            </p>
            <form onSubmit={handleBlindCashUp} className="space-y-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'en' ? 'Counted Cash (IDR)' : 'Uang Tunai Terhitung (IDR)'}
                </label>
                <input
                  type="number"
                  required
                  value={countedCashInput}
                  onChange={(e) => setCountedCashInput(e.target.value)}
                  placeholder="e.g. 1500000"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  aria-label="Counted cash IDR"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'en' ? 'Shift Notes' : 'Catatan Shift'}
                </label>
                <input
                  type="text"
                  value={cashUpNotes}
                  onChange={(e) => setCashUpNotes(e.target.value)}
                  placeholder="Evening shift close"
                  className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  aria-label="Shift notes"
                />
              </div>
              <button
                type="submit"
                className="min-h-[40px] w-full rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {lang === 'en' ? 'Submit Blind Cash-Up' : 'Kirim Tutup Shift'}
              </button>
            </form>

            {latestCashUp && (
              <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="font-semibold text-slate-900">Latest: {latestCashUp.id}</div>
                <div className="flex justify-between">
                  <span>Expected Cash:</span>
                  <span>{formatIdr(latestCashUp.expectedCashIdr)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Counted Cash:</span>
                  <span>{formatIdr(latestCashUp.countedCashIdr)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Variance:</span>
                  <span
                    className={
                      latestCashUp.varianceIdr === 0 ? 'text-emerald-700' : 'text-red-700'
                    }
                  >
                    {formatIdr(latestCashUp.varianceIdr)}
                  </span>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: VERIFIED HANDOVER & WARRANTY */}
      {activeTab === 'handover' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? `Verified OTP / QR Handover (${ticket.id})`
                    : `Serah Terima Terverifikasi OTP / QR (${ticket.id})`}
                </h3>
              </div>
              {ticket.handoverOtp && (
                <Badge variant="blue">OTP: {ticket.handoverOtp}</Badge>
              )}
            </div>

            {/* Customer Co-Test Confirmation */}
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-semibold text-slate-700">
                {lang === 'en' ? 'Customer Co-Test Confirmation' : 'Konfirmasi Uji Bersama Pelanggan'}
              </div>
              {(
                [
                  { key: 'displayTouch', labelEn: 'Display & Touch Verified', labelId: 'Layar & Sentuh Terverifikasi' },
                  { key: 'charging', labelEn: 'Charging & Battery Verified', labelId: 'Pengisian & Baterai Terverifikasi' },
                  { key: 'audioMic', labelEn: 'Speaker & Mic Verified', labelId: 'Speaker & Mikrofon Terverifikasi' },
                  { key: 'biometricsCamera', labelEn: 'Biometrics & Camera Verified', labelId: 'Biometrik & Kamera Terverifikasi' },
                ] as const
              ).map((item) => (
                <label key={item.key} className="flex min-h-[32px] items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={coTests[item.key]}
                    onChange={(e) =>
                      setCoTests((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                  />
                  {lang === 'en' ? item.labelEn : item.labelId}
                </label>
              ))}
            </div>

            {/* Passcode Vault Status */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs">
              <span className="font-medium text-slate-700">
                {lang === 'en' ? 'DeviceAccess Passcode Vault:' : 'Brankas Sandi DeviceAccess:'}
              </span>
              {ticket.snapshot.passcodeVaultToken ? (
                <Badge variant="amber">Stored ({ticket.snapshot.passcodeVaultToken})</Badge>
              ) : (
                <Badge variant="green">Purged / Cleared</Badge>
              )}
            </div>

            {/* OTP Verification Input */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder={
                  ticket.handoverOtp
                    ? `Enter OTP (e.g. ${ticket.handoverOtp})`
                    : 'Enter 6-digit Pickup OTP'
                }
                className="min-h-[40px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
                aria-label="Handover OTP code"
              />
              <button
                type="button"
                onClick={handleCompleteHandover}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                {lang === 'en' ? 'Complete Handover' : 'Selesaikan Serah Terima'}
              </button>
            </div>

            {handoverFeedback && (
              <div
                className={`rounded-md border px-3 py-2 text-xs ${
                  handoverFeedback.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {handoverFeedback.message}
              </div>
            )}
          </Card>

          {/* Digital Warranty Card + Linked Warranty Return + Approvals */}
          <div className="space-y-4">
            <Card className="space-y-3 border-blue-200 bg-gradient-to-br from-white to-blue-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-blue-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Digital Warranty Card' : 'Kartu Garansi Digital'}
                  </h3>
                </div>
                <Badge variant={ticket.handoverCompletedAt ? 'green' : 'neutral'}>
                  {ticket.handoverCompletedAt ? 'ISSUED / ACTIVE' : 'PREVIEW'}
                </Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-500">Ticket:</span>{' '}
                  <span className="font-semibold">{ticket.id}</span>
                </div>
                <div>
                  <span className="text-slate-500">IMEI:</span>{' '}
                  <span className="font-mono">{ticket.device.imei1}</span>
                </div>
                <div>
                  <span className="text-slate-500">Device:</span>{' '}
                  <span>{ticket.device.brand} {ticket.device.model}</span>
                </div>
                <div>
                  <span className="text-slate-500">Term:</span>{' '}
                  <span>
                    {ticket.quotation?.options.find(
                      (o) => o.id === ticket.quotation?.selectedOptionId
                    )?.warrantyDays ?? 90}{' '}
                    days
                  </span>
                </div>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                <p className="font-semibold">
                  {lang === 'en'
                    ? 'Exclusions & IP Non-Recertification Notice'
                    : 'Pengecualian & Pemberitahuan Non-Resertifikasi IP'}
                </p>
                <p className="mt-0.5">
                  {lang === 'en'
                    ? 'Excludes liquid ingress, physical impact, and broken tamper seal. Factory IP67/IP68 water-resistance is NOT recertified after opening.'
                    : 'Tidak mencakup masuknya cairan, benturan fisik, dan segel rusak. Ketahanan air IP67/IP68 pabrik TIDAK disertifikasi ulang setelah dibuka.'}
                </p>
              </div>
            </Card>

            <Card className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-slate-700" />
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Open Linked Warranty Return (Rp 0)'
                    : 'Buka Klaim Garansi Terhubung (Rp 0)'}
                </h4>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Never mutates the closed ticket; creates a new RepairTicket linked via priorTicketId at Rp 0 and requests Owner/Superadmin approval.'
                  : 'Tidak pernah mengubah tiket selesai; membuat RepairTicket baru yang terhubung melalui priorTicketId dengan biaya Rp 0 serta meminta persetujuan Pemilik.'}
              </p>
              <input
                type="text"
                value={warrantyReason}
                onChange={(e) => setWarrantyReason(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                aria-label="Warranty return reason"
              />
              <button
                type="button"
                onClick={handleCreateWarrantyReturn}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Open Linked Warranty Return (Rp 0)' : 'Buka Klaim Garansi (Rp 0)'}
              </button>
            </Card>

            {/* Warranty Rp 0 Coverage Approvals */}
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Rp 0 Warranty Coverage Approvals'
                    : 'Persetujuan Garansi Rp 0'}
                </h4>
                <Badge variant="amber">
                  {warrantyApprovals.filter((a) => a.status === 'pending').length}{' '}
                  {lang === 'en' ? 'Pending' : 'Menunggu'}
                </Badge>
              </div>
              {warrantyApprovalNotice && (
                <div
                  role="status"
                  className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800"
                >
                  {warrantyApprovalNotice}
                </div>
              )}
              {warrantyApprovals.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'en'
                    ? 'No warranty claim approval requests yet.'
                    : 'Belum ada permintaan persetujuan klaim garansi.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {warrantyApprovals.map((req) => {
                    const canDecide =
                      effectiveRole === 'superadmin' ||
                      req.approverRoles.includes(effectiveRole);
                    return (
                      <div
                        key={req.id}
                        className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">{req.title}</span>
                            <Badge
                              variant={
                                req.status === 'approved'
                                  ? 'green'
                                  : req.status === 'rejected'
                                  ? 'red'
                                  : 'amber'
                              }
                            >
                              {req.status.toUpperCase()}
                            </Badge>
                          </div>
                          <p className="text-slate-600">{req.notes}</p>
                          {req.decidedBy && (
                            <p className="text-[11px] text-slate-500">
                              Decided by {req.decidedBy}: {req.decisionReason}
                            </p>
                          )}
                        </div>
                        {req.status === 'pending' && canDecide && (
                          <button
                            type="button"
                            onClick={() => setActiveWarrantyApproval(req)}
                            className="min-h-[40px] shrink-0 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            {lang === 'en' ? 'Review Rp 0 Warranty' : 'Tinjau Garansi Rp 0'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: ABANDONED DEVICE AGING */}
      {activeTab === 'aging' && (
        <Card className="space-y-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'en'
                  ? 'Abandoned Device Aging Queue (>30 / 60 / 90 Days)'
                  : 'Antrean Usia Perangkat Terbengkalai (>30 / 60 / 90 Hari)'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Monitors uncollected devices for Hibernation EOL state & storage fee reminders.'
                  : 'Memantau perangkat belum diambil untuk status EOL Hibernation & pengingat biaya simpan.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 35, 65, 95].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setSimulatedAgingBoostDays(days)}
                  className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                    simulatedAgingBoostDays === days
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {days === 0 ? 'Live Age' : `+${days}d Sim`}
                </button>
              ))}
            </div>
          </div>

          {agingNotice && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {agingNotice}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Ticket</th>
                  <th className="py-2 pr-3">Device / Customer</th>
                  <th className="py-2 pr-3">Stage</th>
                  <th className="py-2 pr-3">Age</th>
                  <th className="py-2 pr-3">Bucket</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agingRows.map(({ ticket: t, effectiveDays, bucket }) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-3 font-semibold text-slate-900">{t.id}</td>
                    <td className="py-2 pr-3">
                      {t.device.brand} {t.device.model} • {t.customer.name}
                    </td>
                    <td className="py-2 pr-3">{STAGE_LABELS[t.stage][lang]}</td>
                    <td className="py-2 pr-3">{effectiveDays}d</td>
                    <td className="py-2 pr-3">
                      {bucket === '90d' ? (
                        <Badge variant="red">&gt;90d (Hibernation EOL)</Badge>
                      ) : bucket === '60d' ? (
                        <Badge variant="amber">&gt;60d (Storage Fee)</Badge>
                      ) : bucket === '30d' ? (
                        <Badge variant="blue">&gt;30d (Reminder)</Badge>
                      ) : (
                        <Badge variant="neutral">&lt;30d</Badge>
                      )}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        onClick={() => {
                          sendChannelNotification(
                            t.id,
                            'whatsapp',
                            `Pickup reminder (${effectiveDays}d aging) for ${t.device.brand} ${t.device.model}.`
                          );
                          setAgingNotice(`Sent WhatsApp aging notice for ${t.id} (${effectiveDays}d).`);
                        }}
                        className="min-h-[40px] whitespace-nowrap rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Send Notice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create / Revise Quotation FormSheet */}
      <FormSheet
        open={quoteSheetOpen}
        onClose={() => setQuoteSheetOpen(false)}
        title={
          lang === 'en'
            ? `Create / Revise Quotation (${ticket.id})`
            : `Buat / Revisi Penawaran (${ticket.id})`
        }
        subtitle={
          lang === 'en'
            ? `Version ${(ticket.quotation?.version ?? 0) + 1} • ${ticket.device.brand} ${ticket.device.model}`
            : `Versi ${(ticket.quotation?.version ?? 0) + 1} • ${ticket.device.brand} ${ticket.device.model}`
        }
        onSubmit={handleSubmitQuoteSheet}
        submitLabel={lang === 'en' ? 'Save Quotation' : 'Simpan Penawaran'}
      >
        {quoteFormError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {quoteFormError}
          </div>
        )}
        <div className="space-y-3">
          {draftQuoteOptions.map((opt, idx) => (
            <div
              key={opt.id}
              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Option #{idx + 1} ({formatIdr(opt.totalIdr)})
                </span>
                {draftQuoteOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveDraftTier(idx)}
                    className="min-h-[36px] rounded px-2 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Tier Label
                  </label>
                  <input
                    type="text"
                    value={opt.labelEn}
                    onChange={(e) =>
                      handleUpdateDraftOption(idx, {
                        labelEn: e.target.value,
                        labelId: e.target.value,
                      })
                    }
                    aria-label={`Tier ${idx + 1} label`}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Part Grade
                  </label>
                  <select
                    value={opt.partGrade}
                    onChange={(e) =>
                      handleUpdateDraftOption(idx, {
                        partGrade: e.target.value as PartGrade,
                      })
                    }
                    aria-label={`Tier ${idx + 1} grade`}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {(Object.keys(PART_GRADE_LABELS) as PartGrade[]).map((grade) => (
                      <option key={grade} value={grade}>
                        {PART_GRADE_LABELS[grade][lang]}
                      </option>
                    ))}
                  </select>
                </div>
                {canSeeCosts ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Parts Cost (IDR)
                      </label>
                      <input
                        type="number"
                        value={opt.partsCostIdr}
                        onChange={(e) =>
                          handleUpdateDraftOption(idx, {
                            partsCostIdr: Number(e.target.value) || 0,
                          })
                        }
                        aria-label={`Tier ${idx + 1} parts cost IDR`}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Labor Fee (IDR)
                      </label>
                      <input
                        type="number"
                        value={opt.laborFeeIdr}
                        onChange={(e) =>
                          handleUpdateDraftOption(idx, {
                            laborFeeIdr: Number(e.target.value) || 0,
                          })
                        }
                        aria-label={`Tier ${idx + 1} labor fee IDR`}
                        className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600">
                      Total Price (IDR)
                    </label>
                    <input
                      type="number"
                      value={opt.totalIdr}
                      onChange={(e) =>
                        handleUpdateDraftOption(idx, {
                          totalIdr: Number(e.target.value) || 0,
                        })
                      }
                      aria-label={`Tier ${idx + 1} total IDR`}
                      className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Warranty (Days)
                  </label>
                  <input
                    type="number"
                    value={opt.warrantyDays}
                    onChange={(e) =>
                      handleUpdateDraftOption(idx, {
                        warrantyDays: Number(e.target.value) || 0,
                      })
                    }
                    aria-label={`Tier ${idx + 1} warranty days`}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    ETA (Hours)
                  </label>
                  <input
                    type="number"
                    value={opt.etaHours}
                    onChange={(e) =>
                      handleUpdateDraftOption(idx, {
                        etaHours: Number(e.target.value) || 0,
                      })
                    }
                    aria-label={`Tier ${idx + 1} ETA hours`}
                    className="mt-1 min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={handleAddDraftTier}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {lang === 'en' ? 'Add Quotation Tier' : 'Tambah Tingkat Penawaran'}
          </button>
        </div>
      </FormSheet>

      {/* Reject Quotation ConfirmActionModal */}
      <ConfirmActionModal
        open={rejectQuoteOpen}
        onClose={() => setRejectQuoteOpen(false)}
        title={lang === 'en' ? 'Reject Quotation' : 'Tolak Penawaran'}
        description={
          lang === 'en'
            ? `Reject active quotation v${ticket.quotation?.version ?? 1} for ${ticket.id} and move ticket to Ready for Pickup.`
            : `Tolak penawaran v${ticket.quotation?.version ?? 1} untuk ${ticket.id} dan pindahkan tiket ke Siap Diambil.`
        }
        confirmLabel={lang === 'en' ? 'Confirm Reject' : 'Konfirmasi Tolak'}
        requireReason={true}
        reasonLabel={lang === 'en' ? 'Rejection Reason' : 'Alasan Penolakan'}
        onConfirm={(reason) => {
          rejectQuotation(ticket.id, reason);
          setQuoteActionNotice(
            lang === 'en'
              ? `Quotation rejected for ${ticket.id}: ${reason}`
              : `Penawaran ditolak untuk ${ticket.id}: ${reason}`
          );
        }}
      />

      {/* Delete Unapproved Quotation ConfirmActionModal */}
      <ConfirmActionModal
        open={deleteQuoteOpen}
        onClose={() => setDeleteQuoteOpen(false)}
        title={lang === 'en' ? 'Delete Unapproved Quotation' : 'Hapus Penawaran Belum Disetujui'}
        description={
          lang === 'en'
            ? `Remove the unapproved quotation from ${ticket.id}? Approved quotations cannot be deleted.`
            : `Hapus penawaran yang belum disetujui dari ${ticket.id}? Penawaran yang disetujui tidak dapat dihapus.`
        }
        confirmLabel={lang === 'en' ? 'Delete Quote' : 'Hapus Penawaran'}
        requireReason={false}
        onConfirm={() => {
          deleteDraftQuotation(ticket.id);
          setQuoteActionNotice(
            lang === 'en'
              ? `Deleted unapproved quotation from ${ticket.id}.`
              : `Penawaran yang belum disetujui dihapus dari ${ticket.id}.`
          );
        }}
      />

      {/* Warranty Coverage ApprovalDecisionModal */}
      <ApprovalDecisionModal
        open={Boolean(activeWarrantyApproval)}
        onClose={() => setActiveWarrantyApproval(null)}
        title={
          lang === 'en'
            ? 'Approve / Reject Rp 0 Warranty Coverage'
            : 'Setujui / Tolak Garansi Rp 0'
        }
        summary={
          activeWarrantyApproval
            ? `${activeWarrantyApproval.title} — ${activeWarrantyApproval.notes}`
            : ''
        }
        onDecide={handleDecideWarrantyApproval}
      />

      {/* EU-Style Standardized Quote Form Modal */}
      <Modal
        open={showEuQuoteModal}
        onClose={() => setShowEuQuoteModal(false)}
        title="EU-Style Standardized Repair Quotation Form"
        footer={
          <button
            type="button"
            onClick={() => setShowEuQuoteModal(false)}
            className="min-h-[40px] rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Close
          </button>
        }
      >
        <div className="space-y-3 text-xs text-slate-700">
          <div className="grid grid-cols-1 gap-2 rounded border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
            <div>
              <strong>Repairer:</strong> Budi Repair Shop ({branchId})
            </div>
            <div>
              <strong>Ticket / Quote v:</strong> {ticket.id} (v{ticket.quotation?.version ?? 1})
            </div>
            <div>
              <strong>Device:</strong> {ticket.device.brand} {ticket.device.model}
            </div>
            <div>
              <strong>IMEI:</strong> {ticket.device.imei1}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="py-1.5">Option / Grade</th>
                  {canSeeCosts && <th className="py-1.5">Parts</th>}
                  {canSeeCosts && <th className="py-1.5">Labor</th>}
                  <th className="py-1.5">Total</th>
                  <th className="py-1.5">Warranty</th>
                </tr>
              </thead>
              <tbody>
                {currentOptions.map((o) => (
                  <tr key={o.id} className="border-b border-slate-100">
                    <td className="py-1.5 font-medium">{o.labelEn}</td>
                    {canSeeCosts && <td className="py-1.5">{formatIdr(o.partsCostIdr)}</td>}
                    {canSeeCosts && <td className="py-1.5">{formatIdr(o.laborFeeIdr)}</td>}
                    <td className="py-1.5 font-semibold">{formatIdr(o.totalIdr)}</td>
                    <td className="py-1.5">{o.warrantyDays}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-slate-500">
            Diagnostic fee if declined: {formatIdr(ticket.quotation?.diagnosticFeeIdr ?? diagFeeInput)}.
            Customer retains full right to decline prior to binding approval.
          </p>
        </div>
      </Modal>

      {/* Thermal Receipt 80mm ESC/POS Modal */}
      <Modal
        open={showThermalModal}
        onClose={() => setShowThermalModal(false)}
        title="ESC/POS 80mm Thermal Receipt Preview"
        footer={
          <button
            type="button"
            onClick={() => setShowThermalModal(false)}
            className="min-h-[40px] rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Close
          </button>
        }
      >
        {ticketInvoice && (
          <pre className="mx-auto w-full max-w-xs overflow-x-auto rounded border border-slate-300 bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-900">
{`================================
       BUDI REPAIR SHOP
    Branch: ${branchId}
================================
Invoice : ${ticketInvoice.id}
Ticket  : ${ticketInvoice.ticketId}
Date    : ${ticketInvoice.paidAt.slice(0, 10)}
--------------------------------
${ticketInvoice.items
  .map((i) => `${i.label.slice(0, 20).padEnd(20)} ${formatIdr(i.unitPriceIdr)}`)
  .join('\n')}
--------------------------------
TOTAL   : ${formatIdr(ticketInvoice.totalIdr)}
${ticketInvoice.payments
  .map((p) => `${p.method.toUpperCase().padEnd(10)}: ${formatIdr(p.amountIdr)}`)
  .join('\n')}
================================
 Terima kasih / Thank you!`}
          </pre>
        )}
      </Modal>

      {/* Formal Invoice PDF Preview Modal */}
      <Modal
        open={showFormalInvoiceModal}
        onClose={() => setShowFormalInvoiceModal(false)}
        title="Formal Invoice (PPN 11%) Preview"
        footer={
          <button
            type="button"
            onClick={() => setShowFormalInvoiceModal(false)}
            className="min-h-[40px] rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Close
          </button>
        }
      >
        {ticketInvoice && (
          <div className="space-y-3 text-xs text-slate-700">
            <div className="flex flex-col gap-2 border-b border-slate-200 pb-2 sm:flex-row sm:justify-between">
              <div>
                <div className="text-sm font-bold text-slate-900">PT Budi Repair Indonesia</div>
                <div>Invoice #{ticketInvoice.id}</div>
              </div>
              <div className="sm:text-right">
                <div>Customer: {ticket.customer.name}</div>
                <div>Ticket: {ticket.id}</div>
              </div>
            </div>
            <div className="space-y-1">
              {ticketInvoice.payments.map((p, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>Payment ({PAYMENT_METHOD_LABELS[p.method][lang]})</span>
                  <span>{formatIdr(p.amountIdr)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
              <span>Total Paid (incl. PPN 11%)</span>
              <span>{formatIdr(ticketInvoice.totalIdr)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'pos',
  order: 4,
  titleEn: 'Quoting, POS & Handover',
  titleId: 'Penawaran, Kasir & Serah Terima',
  shortTitleEn: 'Quoting & POS',
  shortTitleId: 'Kasir & Penawaran',
  iconName: 'CreditCard',
  Component: PosModule,
};
