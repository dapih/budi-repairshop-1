import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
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
  Button,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormField,
  FormSheet,
  InlineAlert,
  Input,
  Modal,
  RoleGateBanner,
  SectionHeader,
  Select,
  SlideOverDrawer,
  StatCard,
  StatusBadge,
  StepperWizard,
  Tabs,
  Textarea,
  Toast,
  formatIdr,
} from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type {
  ApprovalRequest,
  ModuleDescriptor,
  NotificationOutboxItem,
  PartGrade,
  PosInvoice,
  PosPaymentSplit,
  QuotationOption,
  RepairTicket,
} from '../../types/domain';

type PosTab = 'quoting' | 'pos' | 'warranty' | 'aging';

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
  midtrans_xendit: { en: 'Card / Payment Link', id: 'Kartu / Tautan Bayar' },
};

function getEstimatedMidpointIdr(ticket: RepairTicket): number {
  const min = ticket.snapshot.estimatedMinIdr || 0;
  const max = ticket.snapshot.estimatedMaxIdr || 0;
  if (min > 0 && max > 0) return Math.round((min + max) / 2);
  return max || min || 850000;
}

function computeTicketRepairCost(ticket: RepairTicket): number {
  if (ticket.isWarrantyClaim) return 0;
  if (ticket.quotation) {
    if (ticket.quotation.status === 'declined') {
      return ticket.quotation.diagnosticFeeIdr || 75000;
    }
    const sel =
      ticket.quotation.options.find(
        (o) => o.id === ticket.quotation?.selectedOptionId
      ) ?? ticket.quotation.options[0];
    return sel?.totalIdr ?? getEstimatedMidpointIdr(ticket);
  }
  return getEstimatedMidpointIdr(ticket);
}

function createDefaultTierOptions(
  ticket: RepairTicket,
  secondaryFaultFee: number
): QuotationOption[] {
  const base = getEstimatedMidpointIdr(ticket);
  const partsBase = Math.round(base * 0.65);
  const laborBase = base - partsBase + secondaryFaultFee;
  return [
    {
      id: `${ticket.id}-opt-eco`,
      labelEn: 'Economy (Aftermarket)',
      labelId: 'Ekonomi (Aftermarket)',
      partGrade: 'aftermarket_high',
      partsCostIdr: Math.round(partsBase * 0.7),
      laborFeeIdr: Math.round(laborBase * 0.85),
      totalIdr: Math.round(partsBase * 0.7) + Math.round(laborBase * 0.85),
      warrantyDays: 30,
      etaHours: 3,
    },
    {
      id: `${ticket.id}-opt-std`,
      labelEn: 'Recommended (Refurbished OEM)',
      labelId: 'Rekomendasi (OEM Rekondisi)',
      partGrade: 'oem_refurbished',
      partsCostIdr: partsBase,
      laborFeeIdr: laborBase,
      totalIdr: partsBase + laborBase,
      warrantyDays: 90,
      etaHours: 4,
    },
    {
      id: `${ticket.id}-opt-prem`,
      labelEn: 'Premium (Genuine OEM)',
      labelId: 'Premium (OEM Asli)',
      partGrade: 'oem_new',
      partsCostIdr: Math.round(partsBase * 1.35),
      laborFeeIdr: Math.round(laborBase * 1.15),
      totalIdr: Math.round(partsBase * 1.35) + Math.round(laborBase * 1.15),
      warrantyDays: 180,
      etaHours: 24,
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
    selectedTicketId,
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
    recordShiftCashUp,
    completeHandover,
    createWarrantyReturn,
    decideApproval,
    sendChannelNotification,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<PosTab>('quoting');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const ticket =
    tickets.find((t) => t.id === selectedTicketId) ?? tickets[0] ?? null;

  const canSeeCosts = ACTOR_SHELLS[effectiveRole].canSeeCostsAndMargins;
  const canApplyDiscount =
    policy.shopMode === 'solo_counter' ||
    effectiveRole === 'superadmin' ||
    effectiveRole === 'owner';

  const notifChannel: NotificationOutboxItem['channel'] =
    policy.commsChannel === 'sms_email_first' ? 'sms' : 'whatsapp';

  // Quoting & BER state
  const [includeSecondaryFault, setIncludeSecondaryFault] = useState(false);
  const [preApprovedCeiling, setPreApprovedCeiling] = useState(1500000);
  const [singlePartsIdr, setSinglePartsIdr] = useState(900000);
  const [singleLaborIdr, setSingleLaborIdr] = useState(350000);
  const [singleWarrantyDays, setSingleWarrantyDays] = useState(90);
  const [reconsentNote, setReconsentNote] = useState(
    'Sub-frame flex cable corrosion discovered during disassembly (photo attached).'
  );
  const [reconsentExtraIdr, setReconsentExtraIdr] = useState(250000);
  const [diagFeeInput, setDiagFeeInput] = useState(75000);
  const [berNotice, setBerNotice] = useState<string | null>(null);

  // Unified Decline / Reject Quote modal state
  const [quoteActionMode, setQuoteActionMode] = useState<
    'revise_reject' | 'customer_decline'
  >('customer_decline');
  const [quoteDeclineOpen, setQuoteDeclineOpen] = useState(false);
  const [quoteDeclineReason, setQuoteDeclineReason] = useState('');
  const [quoteDeclineError, setQuoteDeclineError] = useState<string | null>(
    null
  );
  const [deleteQuoteOpen, setDeleteQuoteOpen] = useState(false);
  const [quoteActionNotice, setQuoteActionNotice] = useState<string | null>(
    null
  );

  // Quote CRUD Sheet state
  const [quoteSheetOpen, setQuoteSheetOpen] = useState(false);
  const [draftOptions, setDraftOptions] = useState<QuotationOption[]>([]);
  const [quoteFormError, setQuoteFormError] = useState<string | null>(null);

  // Checkout & Handover 3-Step Wizard state
  const [checkoutStep, setCheckoutStep] = useState(0);
  const [retailCart, setRetailCart] = useState<
    { id: string; label: string; qty: number; priceIdr: number }[]
  >([]);
  const [discountPctInput, setDiscountPctInput] = useState(0);
  const [depositCreditIdr, setDepositCreditIdr] = useState(0);
  const [cashAmount, setCashAmount] = useState(0);
  const [qrisAmount, setQrisAmount] = useState(0);
  const [transferAmount, setTransferAmount] = useState(0);
  const [midtransAmount, setMidtransAmount] = useState(0);
  const [posError, setPosError] = useState<string | null>(null);

  // Step 3 Handover state (Co-Tests strictly unchecked by default)
  const [coTests, setCoTests] = useState({
    displayTouch: false,
    charging: false,
    audioMic: false,
    biometricsCamera: false,
  });
  const [otpInput, setOtpInput] = useState('');
  const [showOtpValue, setShowOtpValue] = useState(false);
  const [handoverFeedback, setHandoverFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // End-of-Shift Cash Count SlideOverDrawer
  const [cashDrawerOpen, setCashDrawerOpen] = useState(false);
  const [countedCashInput, setCountedCashInput] = useState('');
  const [cashUpNotes, setCashUpNotes] = useState('');

  // Receipt & Quotation Preview Modals
  const [showStdQuoteModal, setShowStdQuoteModal] = useState(false);
  const [showThermalModal, setShowThermalModal] = useState(false);
  const [showFormalInvoiceModal, setShowFormalInvoiceModal] = useState(false);

  // Warranty Return 2-Step Wizard state
  const [warrantyStep, setWarrantyStep] = useState(0);
  const [warrantySourceId, setWarrantySourceId] = useState<string>(
    ticket?.id ?? ''
  );
  const [warrantyReason, setWarrantyReason] = useState(
    'Intermittent touch dead-zone along left edge after 18 days'
  );
  const [warrantyApprovalNotice, setWarrantyApprovalNotice] = useState<
    string | null
  >(null);
  const [activeWarrantyApproval, setActiveWarrantyApproval] =
    useState<ApprovalRequest | null>(null);

  // Abandoned Aging + Demo Preview toggle
  const [showAgingSimControls, setShowAgingSimControls] = useState(false);
  const [simulatedAgingBoostDays, setSimulatedAgingBoostDays] = useState(0);
  const [agingNotice, setAgingNotice] = useState<string | null>(null);

  // Reset ticket-scoped POS & handover form state when switching active ticket
  useEffect(() => {
    setRetailCart([]);
    setDiscountPctInput(0);
    setDepositCreditIdr(0);
    setCashAmount(0);
    setQrisAmount(0);
    setTransferAmount(0);
    setMidtransAmount(0);
    setPosError(null);
    setCheckoutStep(0);
    setCoTests({
      displayTouch: false,
      charging: false,
      audioMic: false,
      biometricsCamera: false,
    });
    setOtpInput('');
    setShowOtpValue(false);
    setHandoverFeedback(null);
    setBerNotice(null);
    setQuoteActionNotice(null);
    if (ticket) {
      setWarrantySourceId(ticket.id);
    }
  }, [ticket?.id]);

  // Derived Quotation & BER values
  const secondaryFaultFee = ticket?.issues[1] ? 225000 : 175000;
  const repairBaseCost = ticket ? computeTicketRepairCost(ticket) : 0;
  const berRatioPct =
    ticket && ticket.device.marketValueIdr > 0
      ? Math.round((repairBaseCost / ticket.device.marketValueIdr) * 100)
      : 0;
  const isBer = berRatioPct > 65;

  const currentOptions: QuotationOption[] = useMemo(() => {
    if (!ticket) return [];
    if (ticket.quotation && ticket.quotation.options.length > 0) {
      return ticket.quotation.options;
    }
    return createDefaultTierOptions(
      ticket,
      includeSecondaryFault ? secondaryFaultFee : 0
    );
  }, [ticket, includeSecondaryFault, secondaryFaultFee]);

  // Derived Checkout Cart & Totals
  const cartItemsForInvoice: PosInvoice['items'] = useMemo(() => {
    if (!ticket) return [];
    const repairLabel = ticket.isWarrantyClaim
      ? `${ticket.device.brand} ${ticket.device.model} — Warranty Repair (Rp 0)`
      : ticket.quotation?.status === 'declined'
      ? `${ticket.device.brand} ${ticket.device.model} — Diagnostic Check Fee`
      : `${ticket.device.brand} ${ticket.device.model} — ${
          ticket.issues[0]?.titleEn ?? 'Repair Service'
        }`;
    return [
      {
        label: repairLabel,
        qty: 1,
        unitPriceIdr: repairBaseCost,
      },
      ...retailCart.map((item) => ({
        label: item.label,
        qty: item.qty,
        unitPriceIdr: item.priceIdr,
      })),
    ];
  }, [ticket, repairBaseCost, retailCart]);

  const retailSubtotal = retailCart.reduce(
    (sum, item) => sum + item.qty * item.priceIdr,
    0
  );
  const posGross = repairBaseCost + retailSubtotal;
  const appliedDiscountPct = canApplyDiscount
    ? Math.max(0, Math.min(100, discountPctInput))
    : 0;
  const computedDiscountIdr = Math.round((posGross * appliedDiscountPct) / 100);
  const posAfterDiscount = Math.max(0, posGross - computedDiscountIdr);
  const posTotalDue = Math.max(0, posAfterDiscount - depositCreditIdr);
  const ppnTaxPortion = Math.round(posTotalDue - posTotalDue / 1.11);

  const totalTendered =
    cashAmount + qrisAmount + transferAmount + midtransAmount;
  const remainingOrChange = totalTendered - posTotalDue;

  const ticketInvoice = useMemo(() => {
    if (!ticket) return null;
    const matches = invoices.filter((inv) => inv.ticketId === ticket.id);
    return matches[matches.length - 1] ?? null;
  }, [invoices, ticket]);

  const latestCashUp = cashUps[cashUps.length - 1] ?? null;

  const warrantyApprovals = useMemo(
    () => approvalRequests.filter((r) => r.kind === 'warranty_claim'),
    [approvalRequests]
  );

  const agingRows = useMemo(() => {
    const nowMs = Date.now();
    return tickets
      .filter(
        (t) =>
          t.stage === 'ready_for_pickup' ||
          t.stage === 'awaiting_parts' ||
          t.stage === 'closed' ||
          t.snapshot.eolState === 'Hibernation'
      )
      .map((t) => {
        const parsed = Date.parse(t.updatedAt);
        const liveDays = Number.isNaN(parsed)
          ? 0
          : Math.max(0, Math.floor((nowMs - parsed) / 86400000));
        const effectiveDays = liveDays + simulatedAgingBoostDays;
        const bucket: 'current' | '30d' | '60d' | '90d' =
          effectiveDays >= 90
            ? '90d'
            : effectiveDays >= 60
            ? '60d'
            : effectiveDays >= 30
            ? '30d'
            : 'current';
        return { ticket: t, effectiveDays, bucket };
      });
  }, [tickets, simulatedAgingBoostDays]);

  if (!ticket) {
    return (
      <EmptyState
        icon={<Receipt className="h-6 w-6" />}
        title={
          lang === 'en' ? 'No Tickets in Queue' : 'Belum Ada Tiket di Antrean'
        }
        description={
          lang === 'en'
            ? 'Create or select an active repair ticket to prepare quotes, process payments, or verify pickup handover.'
            : 'Buat atau pilih tiket perbaikan aktif untuk menyusun penawaran, memproses pembayaran, atau memverifikasi serah terima.'
        }
      />
    );
  }

  // Handlers
  const openQuoteSheet = () => {
    const baseOpts =
      ticket.quotation && ticket.quotation.options.length > 0
        ? ticket.quotation.options.map((o) => ({ ...o }))
        : createDefaultTierOptions(
            ticket,
            includeSecondaryFault ? secondaryFaultFee : 0
          );
    setDraftOptions(baseOpts);
    setQuoteFormError(null);
    setQuoteSheetOpen(true);
  };

  const handleUpdateDraftOption = (
    idx: number,
    patch: Partial<QuotationOption>
  ) => {
    setDraftOptions((prev) =>
      prev.map((opt, i) => {
        if (i !== idx) return opt;
        const nextParts = patch.partsCostIdr ?? opt.partsCostIdr;
        const nextLabor = patch.laborFeeIdr ?? opt.laborFeeIdr;
        return {
          ...opt,
          ...patch,
          partsCostIdr: nextParts,
          laborFeeIdr: nextLabor,
          totalIdr: nextParts + nextLabor,
        };
      })
    );
  };

  const handleAddDraftTier = () => {
    setDraftOptions((prev) => [
      ...prev,
      {
        id: `${ticket.id}-opt-custom-${prev.length + 1}`,
        labelEn: `Option ${prev.length + 1}`,
        labelId: `Opsi ${prev.length + 1}`,
        partGrade: 'oem_refurbished',
        partsCostIdr: 500000,
        laborFeeIdr: 200000,
        totalIdr: 700000,
        warrantyDays: 90,
        etaHours: 6,
      },
    ]);
  };

  const handleRemoveDraftTier = (idx: number) => {
    setDraftOptions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmitQuoteSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftOptions.length === 0) {
      setQuoteFormError(
        lang === 'en'
          ? 'At least one quotation option is required.'
          : 'Minimal satu opsi penawaran wajib diisi.'
      );
      return;
    }
    const invalid = draftOptions.some(
      (o) => !o.labelEn.trim() || o.totalIdr <= 0
    );
    if (invalid) {
      setQuoteFormError(
        lang === 'en'
          ? 'Every tier needs a clear name and total price above Rp 0.'
          : 'Setiap paket harus memiliki nama dan total harga lebih dari Rp 0.'
      );
      return;
    }
    createOrReviseQuotation(ticket.id, draftOptions);
    setQuoteSheetOpen(false);
    const msg =
      lang === 'en'
        ? `Quotation saved and sent for ${ticket.id} (${draftOptions.length} option(s)).`
        : `Penawaran disimpan untuk ${ticket.id} (${draftOptions.length} opsi).`;
    setQuoteActionNotice(msg);
    setToastMessage(msg);
  };

  const handleConfirmUnifiedDecline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteDeclineReason.trim()) {
      setQuoteDeclineError(
        lang === 'en'
          ? 'Please enter an audit reason.'
          : 'Masukkan alasan audit.'
      );
      return;
    }
    if (quoteActionMode === 'customer_decline') {
      declineQuotation(ticket.id, diagFeeInput);
      const msg = `Customer declined repair for ${ticket.id}; charged ${formatIdr(
        diagFeeInput
      )} diagnostic fee (${quoteDeclineReason.trim()}).`;
      setQuoteActionNotice(msg);
      setToastMessage(msg);
    } else {
      rejectQuotation(ticket.id, quoteDeclineReason.trim());
      const msg = `Rejected quotation for ${ticket.id}: ${quoteDeclineReason.trim()}`;
      setQuoteActionNotice(msg);
      setToastMessage(msg);
    }
    setQuoteDeclineReason('');
    setQuoteDeclineError(null);
    setQuoteDeclineOpen(false);
  };

  const handleAddRetail = (acc: RetailAccessory) => {
    setRetailCart((prev) => {
      const existing = prev.find((i) => i.id === acc.id);
      if (existing) {
        return prev.map((i) =>
          i.id === acc.id ? { ...i, qty: i.qty + 1 } : i
        );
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

  const handleAdjustRetailQty = (id: string, delta: number) => {
    setRetailCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveRetailItem = (id: string) => {
    setRetailCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSendSingleQuote = () => {
    const extra = includeSecondaryFault ? secondaryFaultFee : 0;
    const opt: QuotationOption = {
      id: `${ticket.id}-single-v${(ticket.quotation?.version ?? 0) + 1}`,
      labelEn: 'Standard Itemized Repair',
      labelId: 'Perbaikan Standar Rincian Tunggal',
      partGrade: 'oem_refurbished',
      partsCostIdr: singlePartsIdr,
      laborFeeIdr: singleLaborIdr + extra,
      totalIdr: singlePartsIdr + singleLaborIdr + extra,
      warrantyDays: singleWarrantyDays,
      etaHours: 4,
    };
    createOrReviseQuotation(ticket.id, [opt]);
    const msg =
      lang === 'en'
        ? `Itemized quotation sent for ${ticket.id}.`
        : `Penawaran rincian tunggal dikirim untuk ${ticket.id}.`;
    setQuoteActionNotice(msg);
    setToastMessage(msg);
  };

  const handleMidRepairReconsent = () => {
    const baseOpts = currentOptions.map((o, idx) => ({
      ...o,
      id: `${o.id}-rev${Date.now()}-${idx}`,
      laborFeeIdr: o.laborFeeIdr + reconsentExtraIdr,
      totalIdr: o.totalIdr + reconsentExtraIdr,
    }));
    createOrReviseQuotation(ticket.id, baseOpts);
    sendChannelNotification(
      ticket.id,
      notifChannel,
      `Mid-repair photo finding: ${reconsentNote} (+${formatIdr(
        reconsentExtraIdr
      )}). Please approve revised quote.`
    );
    const msg =
      lang === 'en'
        ? `Revised quotation sent to customer with photo evidence (+${formatIdr(
            reconsentExtraIdr
          )}).`
        : `Revisi penawaran dikirim ke pelanggan dengan bukti foto (+${formatIdr(
            reconsentExtraIdr
          )}).`;
    setQuoteActionNotice(msg);
    setToastMessage(msg);
  };

  const handleOfferTradeIn = () => {
    const tradeInValue = Math.round(ticket.device.marketValueIdr * 0.45);
    sendChannelNotification(
      ticket.id,
      notifChannel,
      `Repair cost (${formatIdr(
        repairBaseCost
      )}) exceeds 65% of device value. Trade-in offer: ${formatIdr(
        tradeInValue
      )} credit toward a certified replacement unit.`
    );
    const msg =
      lang === 'en'
        ? `Sent trade-in / refurbishment offer (${formatIdr(
            tradeInValue
          )} credit) to ${ticket.customer.name}.`
        : `Penawaran tukar tambah (${formatIdr(
            tradeInValue
          )}) dikirim ke ${ticket.customer.name}.`;
    setBerNotice(msg);
    setToastMessage(msg);
  };

  const handleSplitCheckout = () => {
    setPosError(null);
    const splits: PosPaymentSplit[] = [];
    if (cashAmount > 0) splits.push({ method: 'cash', amountIdr: cashAmount });
    if (qrisAmount > 0) splits.push({ method: 'qris', amountIdr: qrisAmount });
    if (transferAmount > 0)
      splits.push({ method: 'bank_transfer', amountIdr: transferAmount });
    if (midtransAmount > 0)
      splits.push({ method: 'midtrans_xendit', amountIdr: midtransAmount });

    if (splits.length === 0 && posTotalDue > 0) {
      setPosError(
        lang === 'en'
          ? 'Enter at least one payment amount before completing checkout.'
          : 'Masukkan minimal satu metode pembayaran sebelum memproses.'
      );
      return;
    }

    if (totalTendered < posTotalDue) {
      setPosError(
        lang === 'en'
          ? `Payment is short by ${formatIdr(
              posTotalDue - totalTendered
            )}. Total due is ${formatIdr(posTotalDue)}.`
          : `Pembayaran kurang ${formatIdr(
              posTotalDue - totalTendered
            )}. Total tagihan ${formatIdr(posTotalDue)}.`
      );
      return;
    }

    const inv = processPosCheckout(
      ticket.id,
      splits.length > 0 ? splits : [{ method: 'cash', amountIdr: 0 }],
      {
        items: cartItemsForInvoice,
        discountPct: appliedDiscountPct,
        depositCreditIdr,
      }
    );
    if (!inv) {
      setPosError(
        lang === 'en'
          ? 'Unable to issue invoice for this ticket.'
          : 'Tidak dapat menerbitkan faktur untuk tiket ini.'
      );
      return;
    }
    setToastMessage(
      lang === 'en'
        ? `Payment recorded — Invoice ${inv.id} issued.`
        : `Pembayaran berhasil — Faktur ${inv.id} diterbitkan.`
    );
  };

  const handleBlindCashUp = (e: React.FormEvent) => {
    e.preventDefault();
    const counted = Number(countedCashInput);
    if (Number.isNaN(counted) || counted < 0 || countedCashInput.trim() === '') {
      return;
    }
    const record = recordShiftCashUp(
      counted,
      cashUpNotes || 'End-of-shift cash count'
    );
    setCountedCashInput('');
    setCashUpNotes('');
    setToastMessage(
      lang === 'en'
        ? `Shift cash count submitted (${record.id}).`
        : `Hitung kas shift terkirim (${record.id}).`
    );
  };

  const handleCompleteHandover = () => {
    const allCoTestsVerified =
      coTests.displayTouch &&
      coTests.charging &&
      coTests.audioMic &&
      coTests.biometricsCamera;

    if (!allCoTestsVerified) {
      setHandoverFeedback({
        ok: false,
        message:
          lang === 'en'
            ? 'Verify all 4 customer co-test checks with the customer before releasing the device.'
            : 'Pastikan ke-4 uji fungsi bersama pelanggan dicentang sebelum menyerahkan perangkat.',
      });
      return;
    }

    const res = completeHandover(ticket.id, otpInput);
    if (!res.ok) {
      setHandoverFeedback({
        ok: false,
        message: res.error ?? 'Handover verification failed.',
      });
      return;
    }
    setHandoverFeedback({
      ok: true,
      message:
        lang === 'en'
          ? `Handover complete for ${ticket.id}. Digital warranty activated and temporary passcode cleared.`
          : `Serah terima ${ticket.id} selesai. Garansi digital aktif dan sandi sementara dihapus.`,
    });
    setToastMessage(
      lang === 'en'
        ? `Handover completed for ${ticket.id}.`
        : `Serah terima selesai untuk ${ticket.id}.`
    );
  };

  const handleCreateWarrantyReturn = () => {
    const sourceTicket =
      tickets.find((t) => t.id === warrantySourceId) ?? ticket;
    if (!warrantyReason.trim()) {
      setWarrantyApprovalNotice(
        lang === 'en'
          ? 'Please describe the returning fault symptom.'
          : 'Harap isi gejala kerusakan untuk klaim garansi.'
      );
      return;
    }
    const created = createWarrantyReturn(
      sourceTicket.id,
      warrantyReason.trim()
    );
    if (created) {
      setSelectedTicketId(created.id);
      const msg =
        lang === 'en'
          ? `Opened Rp 0 warranty return ${created.id} linked to ${sourceTicket.id}. Pending Owner/Manager review.`
          : `Klaim garansi Rp 0 (${created.id}) dibuka untuk ${sourceTicket.id}. Menunggu tinjauan Pemilik/Manajer.`;
      setWarrantyApprovalNotice(msg);
      setToastMessage(msg);
      setWarrantyStep(0);
    }
  };

  const handleDecideWarrantyApproval = (
    decision: 'approved' | 'rejected',
    reason: string
  ) => {
    if (!activeWarrantyApproval) return;
    const res = decideApproval(activeWarrantyApproval.id, decision, reason);
    if (!res.ok) {
      setWarrantyApprovalNotice(res.error ?? 'Approval decision failed.');
      return;
    }
    const msg =
      lang === 'en'
        ? `Warranty claim ${activeWarrantyApproval.targetId} ${decision}.`
        : `Klaim garansi ${activeWarrantyApproval.targetId} ${
            decision === 'approved' ? 'disetujui' : 'ditolak'
          }.`;
    setWarrantyApprovalNotice(msg);
    setToastMessage(msg);
  };

  const warrantyEligibleTicket =
    tickets.find((t) => t.id === warrantySourceId) ?? ticket;

  return (
    <div className="space-y-4">
      <RoleGateBanner
        allowedRoles={['owner', 'front_desk']}
        messageEn="Quoting, Checkout & Handover are handled by Front Desk / Owner (or any role in Solo-Counter mode)."
        messageId="Penawaran, Kasir & Serah Terima ditangani oleh Kasir / Pemilik (atau peran apa pun di mode Konter Tunggal)."
      />

      <SectionHeader
        title={
          lang === 'en'
            ? 'Quoting, Checkout & Handover'
            : 'Penawaran, Kasir & Serah Terima'
        }
        subtitle={`${ticket.id} • ${ticket.device.brand} ${ticket.device.model} • ${ticket.customer.name}`}
        actions={
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[240px]">
              <FormField
                id="pos-ticket-select"
                label={lang === 'en' ? 'Active Ticket' : 'Tiket Aktif'}
              >
                <Select
                  id="pos-ticket-select"
                  aria-label="Select ticket for POS"
                  value={ticket.id}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                >
                  {tickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.device.brand} {t.device.model} (
                      {t.customer.name})
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>
            <Button
              variant="secondary"
              onClick={() => setCashDrawerOpen(true)}
            >
              <Banknote className="h-4 w-4 text-emerald-700" />
              {lang === 'en'
                ? 'End-of-Shift Cash Count'
                : 'Hitung Kas Akhir Shift'}
            </Button>
          </div>
        }
      />

      <Tabs
        ariaLabel={lang === 'en' ? 'POS sections' : 'Bagian Kasir'}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as PosTab)}
        items={[
          {
            id: 'quoting',
            label:
              lang === 'en'
                ? '1. Quotes & Repair Value'
                : '1. Penawaran & Kelayakan',
          },
          {
            id: 'pos',
            label:
              lang === 'en'
                ? '2. Checkout & Handover'
                : '2. Pembayaran & Serah Terima',
          },
          {
            id: 'warranty',
            label: lang === 'en' ? '3. Warranty Claims' : '3. Klaim Garansi',
            count: warrantyApprovals.filter((a) => a.status === 'pending')
              .length,
          },
          {
            id: 'aging',
            label:
              lang === 'en'
                ? '4. Uncollected Devices'
                : '4. Perangkat Belum Diambil',
            count: agingRows.filter((r) => r.bucket !== 'current').length,
          },
        ]}
      />

      {/* TAB 1: QUOTES & REPAIR VALUE */}
      {activeTab === 'quoting' && (
        <div className="space-y-4">
          <InlineAlert
            tone={isBer ? 'danger' : 'success'}
            title={
              isBer
                ? lang === 'en'
                  ? `Repair Exceeds 65% of Device Value (${berRatioPct}% ratio)`
                  : `Biaya Perbaikan Melebihi 65% Nilai Perangkat (rasio ${berRatioPct}%)`
                : lang === 'en'
                ? `Economical to Repair (${berRatioPct}% of Device Value)`
                : `Layak Diperbaiki (${berRatioPct}% dari Nilai Perangkat)`
            }
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="tabular-nums">
                  {lang === 'en'
                    ? `Quoted/estimated repair ${formatIdr(
                        repairBaseCost
                      )} vs. current market value ${formatIdr(
                        ticket.device.marketValueIdr
                      )} (recommended 65% threshold).`
                    : `Estimasi/penawaran ${formatIdr(
                        repairBaseCost
                      )} vs. nilai pasar ${formatIdr(
                        ticket.device.marketValueIdr
                      )} (batas anjuran 65%).`}
                </p>
                {berNotice && (
                  <p className="font-medium text-emerald-800">{berNotice}</p>
                )}
              </div>
              {isBer && (
                <Button variant="danger" size="sm" onClick={handleOfferTradeIn}>
                  <Sparkles className="h-4 w-4" />
                  {lang === 'en'
                    ? 'Offer Trade-In / Refurbish'
                    : 'Tawarkan Tukar Tambah'}
                </Button>
              )}
            </div>
          </InlineAlert>

          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge stage={ticket.stage} lang={lang} />
                <Badge variant="indigo">
                  {policy.pricingPolicy === 'multi_tier_quote'
                    ? lang === 'en'
                      ? 'Multi-Tier Options'
                      : 'Penawaran Multi-Paket'
                    : lang === 'en'
                    ? 'Single Itemized Quote'
                    : 'Penawaran Rincian Tunggal'}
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
                    v{ticket.quotation.version} •{' '}
                    {ticket.quotation.status.toUpperCase()}
                  </Badge>
                ) : (
                  <Badge variant="neutral">
                    {lang === 'en'
                      ? 'Estimate Only (Non-Binding)'
                      : 'Estimasi Awal'}
                  </Badge>
                )}
                {!canSeeCosts && (
                  <Badge variant="neutral">
                    <EyeOff className="h-3 w-3" />
                    {lang === 'en'
                      ? 'Cost & Margin Hidden'
                      : 'Biaya & Margin Disembunyikan'}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="pos-secondary-fault"
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <input
                    id="pos-secondary-fault"
                    type="checkbox"
                    checked={includeSecondaryFault}
                    onChange={(e) => setIncludeSecondaryFault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="tabular-nums">
                    {lang === 'en'
                      ? `Include Secondary Fault (+${formatIdr(secondaryFaultFee)})`
                      : `Tambah Kerusakan Sekunder (+${formatIdr(
                          secondaryFaultFee
                        )})`}
                  </span>
                </label>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowStdQuoteModal(true)}
                >
                  <FileText className="h-3.5 w-3.5" />
                  {lang === 'en'
                    ? 'Standardized Repair Quotation'
                    : 'Ringkasan Penawaran Resmi'}
                </Button>
                <Button variant="primary" size="sm" onClick={openQuoteSheet}>
                  <Edit3 className="h-3.5 w-3.5" />
                  {ticket.quotation
                    ? lang === 'en'
                      ? 'Create / Revise Quote'
                      : 'Buat / Revisi Penawaran'
                    : lang === 'en'
                    ? 'Create Quote'
                    : 'Buat Penawaran'}
                </Button>
                {ticket.quotation && ticket.quotation.status !== 'approved' && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setQuoteActionMode('customer_decline');
                        setQuoteDeclineReason('');
                        setQuoteDeclineError(null);
                        setQuoteDeclineOpen(true);
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5 text-amber-600" />
                      {lang === 'en'
                        ? 'Decline / Reject Quote'
                        : 'Tolak / Batalkan Penawaran'}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setDeleteQuoteOpen(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {lang === 'en' ? 'Delete Quote' : 'Hapus'}
                    </Button>
                  </>
                )}
              </div>
            </div>

            {quoteActionNotice && (
              <div className="mb-4">
                <InlineAlert tone="info">{quoteActionNotice}</InlineAlert>
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <label
                htmlFor="pos-ceiling-input"
                className="text-xs font-semibold text-slate-700"
              >
                {lang === 'en'
                  ? 'Customer Pre-Approved Ceiling (IDR):'
                  : 'Batas Biaya Pra-Persetujuan Pelanggan (IDR):'}
              </label>
              <Input
                id="pos-ceiling-input"
                type="number"
                value={preApprovedCeiling}
                onChange={(e) =>
                  setPreApprovedCeiling(Number(e.target.value) || 0)
                }
                className="w-40 font-mono tabular-nums"
                aria-label="Pre-approved cost ceiling"
              />
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                {formatIdr(preApprovedCeiling)}
              </span>
              {currentOptions.some((o) => o.totalIdr <= preApprovedCeiling) ? (
                <Badge variant="green">
                  {lang === 'en'
                    ? 'Within Pre-Approved Ceiling'
                    : 'Dalam Batas Persetujuan'}
                </Badge>
              ) : (
                <Badge variant="amber">
                  {lang === 'en'
                    ? 'Exceeds Ceiling — Approval Needed'
                    : 'Melebihi Batas — Perlu Persetujuan'}
                </Badge>
              )}
            </div>

            {policy.pricingPolicy === 'multi_tier_quote' ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {currentOptions.map((opt) => {
                  const isSelected = ticket.quotation?.selectedOptionId === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 transition ${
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
                          <Badge
                            variant={
                              opt.partGrade === 'oem_new' ? 'indigo' : 'neutral'
                            }
                          >
                            {PART_GRADE_LABELS[opt.partGrade][lang]}
                          </Badge>
                        </div>
                        <div className="mt-3 text-xl font-bold text-slate-900 tabular-nums">
                          {formatIdr(opt.totalIdr)}
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-slate-600 tabular-nums">
                          {canSeeCosts ? (
                            <>
                              <div className="flex justify-between">
                                <span>
                                  {lang === 'en' ? 'Parts' : 'Suku Cadang'}:
                                </span>
                                <span>{formatIdr(opt.partsCostIdr)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>
                                  {lang === 'en' ? 'Labor & Margin' : 'Jasa'}:
                                </span>
                                <span>{formatIdr(opt.laborFeeIdr)}</span>
                              </div>
                            </>
                          ) : (
                            <p className="text-[11px] italic text-slate-400">
                              {lang === 'en'
                                ? 'Internal cost breakdown hidden for this role'
                                : 'Rincian biaya internal disembunyikan'}
                            </p>
                          )}
                          <div className="flex justify-between">
                            <span>
                              {lang === 'en' ? 'Warranty' : 'Garansi'}:
                            </span>
                            <span>
                              {opt.warrantyDays}{' '}
                              {lang === 'en' ? 'days' : 'hari'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>
                              {lang === 'en' ? 'Est. Time' : 'Estimasi'}:
                            </span>
                            <span>{opt.etaHours}h</span>
                          </div>
                        </div>
                      </div>

                      <Button
                        variant={isSelected ? 'success' : 'primary'}
                        className="mt-4 w-full"
                        onClick={() => {
                          if (!ticket.quotation) {
                            createOrReviseQuotation(ticket.id, currentOptions);
                          }
                          approveQuotation(
                            ticket.id,
                            opt.id,
                            policy.commsChannel
                          );
                          setToastMessage(
                            lang === 'en'
                              ? `Approved ${opt.labelEn} for ${ticket.id}.`
                              : `Menyetujui ${opt.labelId} untuk ${ticket.id}.`
                          );
                        }}
                      >
                        {isSelected
                          ? lang === 'en'
                            ? 'Approved'
                            : 'Disetujui'
                          : lang === 'en'
                          ? `Approve ${opt.labelEn}`
                          : `Setujui ${opt.labelId}`}
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Single Itemized Quotation Builder'
                    : 'Pembuat Penawaran Rincian Tunggal'}
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {canSeeCosts ? (
                    <>
                      <FormField
                        id="pos-single-parts"
                        label={
                          lang === 'en'
                            ? 'Parts Cost (IDR)'
                            : 'Biaya Suku Cadang (IDR)'
                        }
                      >
                        <Input
                          id="pos-single-parts"
                          type="number"
                          value={singlePartsIdr}
                          onChange={(e) =>
                            setSinglePartsIdr(Number(e.target.value) || 0)
                          }
                          className="tabular-nums"
                        />
                      </FormField>
                      <FormField
                        id="pos-single-labor"
                        label={
                          lang === 'en' ? 'Labor Fee (IDR)' : 'Biaya Jasa (IDR)'
                        }
                      >
                        <Input
                          id="pos-single-labor"
                          type="number"
                          value={singleLaborIdr}
                          onChange={(e) =>
                            setSingleLaborIdr(Number(e.target.value) || 0)
                          }
                          className="tabular-nums"
                        />
                      </FormField>
                    </>
                  ) : (
                    <div className="sm:col-span-2">
                      <FormField
                        id="pos-single-total"
                        label={
                          lang === 'en'
                            ? 'Total Quote Price (IDR)'
                            : 'Total Harga Penawaran (IDR)'
                        }
                      >
                        <Input
                          id="pos-single-total"
                          type="number"
                          value={singlePartsIdr + singleLaborIdr}
                          onChange={(e) => {
                            const total = Number(e.target.value) || 0;
                            const parts = Math.round(total * 0.7);
                            setSinglePartsIdr(parts);
                            setSingleLaborIdr(total - parts);
                          }}
                          className="tabular-nums"
                        />
                      </FormField>
                    </div>
                  )}
                  <FormField
                    id="pos-single-warranty"
                    label={
                      lang === 'en' ? 'Warranty (Days)' : 'Garansi (Hari)'
                    }
                  >
                    <Input
                      id="pos-single-warranty"
                      type="number"
                      value={singleWarrantyDays}
                      onChange={(e) =>
                        setSingleWarrantyDays(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                    />
                  </FormField>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="text-sm font-bold text-slate-900 tabular-nums">
                    Total:{' '}
                    {formatIdr(
                      singlePartsIdr +
                        singleLaborIdr +
                        (includeSecondaryFault ? secondaryFaultFee : 0)
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={handleSendSingleQuote}>
                      {lang === 'en'
                        ? 'Send Itemized Quote'
                        : 'Kirim Penawaran'}
                    </Button>
                    {ticket.quotation?.options[0] && (
                      <Button
                        variant="success"
                        onClick={() =>
                          approveQuotation(
                            ticket.id,
                            ticket.quotation!.options[0].id,
                            policy.commsChannel
                          )
                        }
                      >
                        {lang === 'en' ? 'Approve Quote' : 'Setujui Penawaran'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Mid-Repair Finding & Re-Consent'
                    : 'Temuan Tengah Perbaikan & Persetujuan Ulang'}
                </h4>
                <Badge variant="indigo">
                  v{(ticket.quotation?.version ?? 1) + 1}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Pauses SLA timer, creates a new quotation version, and sends photo evidence to the customer.'
                  : 'Menjeda SLA, membuat versi penawaran baru, dan mengirim foto temuan ke pelanggan.'}
              </p>
              <FormField
                id="pos-reconsent-note"
                label={lang === 'en' ? 'Finding Note' : 'Catatan Temuan'}
              >
                <Input
                  id="pos-reconsent-note"
                  type="text"
                  value={reconsentNote}
                  onChange={(e) => setReconsentNote(e.target.value)}
                  aria-label="Mid-repair finding note"
                />
              </FormField>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="sm:w-40">
                  <FormField
                    id="pos-reconsent-cost"
                    label={
                      lang === 'en' ? 'Additional Cost (IDR)' : 'Tambahan (IDR)'
                    }
                  >
                    <Input
                      id="pos-reconsent-cost"
                      type="number"
                      value={reconsentExtraIdr}
                      onChange={(e) =>
                        setReconsentExtraIdr(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                      aria-label="Additional cost IDR"
                    />
                  </FormField>
                </div>
                <Button variant="primary" onClick={handleMidRepairReconsent}>
                  <Send className="h-3.5 w-3.5" />
                  {lang === 'en'
                    ? 'Send Re-Consent'
                    : 'Kirim Persetujuan Ulang'}
                </Button>
              </div>
            </Card>

            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Customer Declined Repair'
                    : 'Pelanggan Menolak Perbaikan'}
                </h4>
                <Badge variant="red">
                  {lang === 'en'
                    ? 'Releases Reserved Parts'
                    : 'Melepas Suku Cadang'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Closes the quote as declined, charges the diagnostic check fee, releases reserved parts, and readies the device for pickup.'
                  : 'Mencatat penolakan, mengenakan biaya cek diagnosis, melepas stok suku cadang, dan menyiapkan perangkat untuk diambil.'}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="sm:w-40">
                  <FormField
                    id="pos-diag-fee"
                    label={
                      lang === 'en'
                        ? 'Diagnostic Fee (IDR)'
                        : 'Biaya Cek (IDR)'
                    }
                  >
                    <Input
                      id="pos-diag-fee"
                      type="number"
                      value={diagFeeInput}
                      onChange={(e) =>
                        setDiagFeeInput(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                      aria-label="Diagnostic fee IDR"
                    />
                  </FormField>
                </div>
                <Button
                  variant="danger"
                  onClick={() => {
                    setQuoteActionMode('customer_decline');
                    setQuoteDeclineReason('');
                    setQuoteDeclineError(null);
                    setQuoteDeclineOpen(true);
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {lang === 'en'
                    ? 'Decline & Charge Check Fee'
                    : 'Tolak & Kenakan Biaya Cek'}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: 3-STEP CHECKOUT & HANDOVER WIZARD */}
      {activeTab === 'pos' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label={lang === 'en' ? 'Total Due' : 'Total Tagihan'}
              value={formatIdr(posTotalDue)}
              subtext={
                appliedDiscountPct > 0
                  ? `${appliedDiscountPct}% discount applied`
                  : lang === 'en'
                  ? 'Includes 11% PPN'
                  : 'Termasuk PPN 11%'
              }
            />
            <StatCard
              label={lang === 'en' ? 'Payment Status' : 'Status Pembayaran'}
              value={
                ticketInvoice
                  ? lang === 'en'
                    ? 'Paid'
                    : 'Lunas'
                  : lang === 'en'
                  ? 'Unpaid'
                  : 'Belum Dibayar'
              }
              subtext={ticketInvoice?.id ?? ticket.id}
            />
            <StatCard
              label={lang === 'en' ? 'Handover Status' : 'Status Serah Terima'}
              value={
                ticket.handoverCompletedAt
                  ? lang === 'en'
                    ? 'Completed'
                    : 'Selesai'
                  : lang === 'en'
                  ? 'Awaiting Pickup'
                  : 'Menunggu Diambil'
              }
              subtext={
                ticket.handoverCompletedAt
                  ? lang === 'en'
                    ? 'Digital warranty active'
                    : 'Garansi digital aktif'
                  : lang === 'en'
                  ? 'Requires co-test & pickup PIN'
                  : 'Butuh uji bersama & PIN'
              }
            />
          </div>

          <StepperWizard
            currentStep={checkoutStep}
            onStepSelect={setCheckoutStep}
            onBack={() => setCheckoutStep((s) => Math.max(0, s - 1))}
            onNext={() => setCheckoutStep((s) => Math.min(2, s + 1))}
            backLabel={lang === 'en' ? 'Back' : 'Kembali'}
            nextLabel={
              checkoutStep === 0
                ? lang === 'en'
                  ? 'Next: Payment'
                  : 'Lanjut: Pembayaran'
                : lang === 'en'
                ? 'Next: Handover'
                : 'Lanjut: Serah Terima'
            }
            steps={[
              {
                id: 'bill',
                title: lang === 'en' ? 'Bill & Add-Ons' : 'Tagihan & Aksesori',
                subtitle:
                  lang === 'en'
                    ? 'Review repair line & accessories'
                    : 'Cek layanan & tambah aksesori',
              },
              {
                id: 'payment',
                title:
                  lang === 'en' ? 'Split Payment & Receipt' : 'Bayar & Struk',
                subtitle:
                  lang === 'en'
                    ? 'Collect payment & print receipt'
                    : 'Terima pembayaran & cetak struk',
              },
              {
                id: 'handover',
                title:
                  lang === 'en'
                    ? 'Co-Test & Pickup PIN'
                    : 'Uji Bersama & PIN',
                subtitle:
                  lang === 'en'
                    ? 'Verify device & activate warranty'
                    : 'Uji fungsi & aktifkan garansi',
              },
            ]}
          >
            {/* STEP 1: BILL & ADD-ONS */}
            {checkoutStep === 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'en'
                      ? `1. Repair Bill & Retail Add-Ons (${ticket.id})`
                      : `1. Rincian Perbaikan & Aksesori (${ticket.id})`}
                  </h3>
                  {ticketInvoice && (
                    <Badge variant="green">Paid • {ticketInvoice.id}</Badge>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {ticket.issues[0]?.titleEn ?? 'Repair Service'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ticket.isWarrantyClaim
                          ? lang === 'en'
                            ? 'Warranty Claim (Rp 0)'
                            : 'Klaim Garansi (Rp 0)'
                          : ticket.quotation?.status === 'declined'
                          ? lang === 'en'
                            ? 'Diagnostic Check Fee (Quote Declined)'
                            : 'Biaya Cek Diagnosis (Penawaran Ditolak)'
                          : lang === 'en'
                          ? 'Approved Repair Service'
                          : 'Layanan Perbaikan Disetujui'}
                      </div>
                    </div>
                    <div className="font-bold text-slate-900 tabular-nums">
                      {formatIdr(repairBaseCost)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <ShoppingBag className="h-3.5 w-3.5" />
                    {lang === 'en'
                      ? 'Add Retail Accessories'
                      : 'Tambah Aksesori Ritel'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {RETAIL_ACCESSORIES.map((acc) => (
                      <Button
                        key={acc.id}
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAddRetail(acc)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {lang === 'en' ? acc.labelEn : acc.labelId} (
                        <span className="tabular-nums">
                          {formatIdr(acc.priceIdr)}
                        </span>
                        )
                      </Button>
                    ))}
                  </div>

                  {retailCart.length > 0 && (
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                      {retailCart.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {item.label}
                            </div>
                            <div className="text-slate-500 tabular-nums">
                              {formatIdr(item.priceIdr)} × {item.qty} ={' '}
                              {formatIdr(item.qty * item.priceIdr)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${item.label}`}
                              onClick={() => handleAdjustRetailQty(item.id, -1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center font-semibold tabular-nums">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${item.label}`}
                              onClick={() => handleAdjustRetailQty(item.id, 1)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${item.label}`}
                              onClick={() => handleRemoveRetailItem(item.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {lang === 'en' ? 'Remove' : 'Hapus'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="pos-discount-pct"
                        className="text-xs font-semibold text-slate-700"
                      >
                        {lang === 'en' ? 'Discount (%)' : 'Diskon (%)'}
                      </label>
                      {!canApplyDiscount && (
                        <Badge variant="amber">
                          Restricted for {effectiveRole}
                        </Badge>
                      )}
                    </div>
                    <Input
                      id="pos-discount-pct"
                      type="number"
                      min={0}
                      max={100}
                      disabled={!canApplyDiscount}
                      value={canApplyDiscount ? discountPctInput : 0}
                      onChange={(e) =>
                        setDiscountPctInput(
                          Math.max(0, Math.min(100, Number(e.target.value) || 0))
                        )
                      }
                      className="tabular-nums"
                      aria-label="Discount percentage"
                    />
                    {computedDiscountIdr > 0 && (
                      <p className="mt-1 text-xs text-emerald-700 tabular-nums">
                        - {formatIdr(computedDiscountIdr)}
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3">
                    <FormField
                      id="pos-deposit-credit"
                      label={
                        lang === 'en'
                          ? 'Deposit / Credit Applied (IDR)'
                          : 'Potongan Deposit / Kredit (IDR)'
                      }
                    >
                      <Input
                        id="pos-deposit-credit"
                        type="number"
                        min={0}
                        value={depositCreditIdr}
                        onChange={(e) =>
                          setDepositCreditIdr(
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        }
                        className="tabular-nums"
                        aria-label="Deposit credit IDR"
                      />
                    </FormField>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-white tabular-nums">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>{lang === 'en' ? 'Subtotal' : 'Subtotal'}</span>
                    <span>{formatIdr(posGross)}</span>
                  </div>
                  {computedDiscountIdr > 0 && (
                    <div className="flex justify-between text-xs text-emerald-300">
                      <span>
                        {lang === 'en' ? 'Discount' : 'Diskon'} (
                        {appliedDiscountPct}%)
                      </span>
                      <span>-{formatIdr(computedDiscountIdr)}</span>
                    </div>
                  )}
                  {depositCreditIdr > 0 && (
                    <div className="flex justify-between text-xs text-emerald-300">
                      <span>{lang === 'en' ? 'Deposit Credit' : 'Deposit'}</span>
                      <span>-{formatIdr(depositCreditIdr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>
                      {lang === 'en' ? 'PPN (11% included)' : 'PPN (11% termasuk)'}
                    </span>
                    <span>{formatIdr(ppnTaxPortion)}</span>
                  </div>
                  <div className="mt-2 flex justify-between border-t border-slate-700 pt-2 text-base font-bold">
                    <span>{lang === 'en' ? 'Total Due' : 'Total Tagihan'}</span>
                    <span>{formatIdr(posTotalDue)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: SPLIT PAYMENT & RECEIPT */}
            {checkoutStep === 1 && (
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {lang === 'en'
                        ? '2. Collect Payment & Issue Receipt'
                        : '2. Terima Pembayaran & Terbitkan Struk'}
                    </h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {lang === 'en'
                        ? `Total due: ${formatIdr(posTotalDue)}`
                        : `Total tagihan: ${formatIdr(posTotalDue)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const half = Math.floor(posTotalDue / 2);
                        setCashAmount(half);
                        setQrisAmount(posTotalDue - half);
                        setTransferAmount(0);
                        setMidtransAmount(0);
                      }}
                    >
                      50% Cash + 50% QRIS
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setCashAmount(posTotalDue);
                        setQrisAmount(0);
                        setTransferAmount(0);
                        setMidtransAmount(0);
                      }}
                    >
                      Full Cash
                    </Button>
                  </div>
                </div>

                {/* Live Remaining / Change summary */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium tabular-nums ${
                    remainingOrChange < 0
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <span>
                    {lang === 'en'
                      ? `Entered: ${formatIdr(totalTendered)} / Due: ${formatIdr(
                          posTotalDue
                        )}`
                      : `Masuk: ${formatIdr(totalTendered)} / Tagihan: ${formatIdr(
                          posTotalDue
                        )}`}
                  </span>
                  <span className="font-bold">
                    {remainingOrChange < 0
                      ? lang === 'en'
                        ? `Remaining: ${formatIdr(Math.abs(remainingOrChange))}`
                        : `Sisa Kurang: ${formatIdr(Math.abs(remainingOrChange))}`
                      : remainingOrChange === 0
                      ? lang === 'en'
                        ? 'Exact Amount Ready'
                        : 'Jumlah Pas Siap Diproses'
                      : lang === 'en'
                      ? `Change Due: ${formatIdr(remainingOrChange)}`
                      : `Kembalian: ${formatIdr(remainingOrChange)}`}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <FormField
                    id="pos-pay-cash"
                    label={`${PAYMENT_METHOD_LABELS.cash[lang]} (IDR)`}
                  >
                    <Input
                      id="pos-pay-cash"
                      type="number"
                      min={0}
                      value={cashAmount}
                      onChange={(e) =>
                        setCashAmount(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                      aria-label="Cash payment IDR"
                    />
                  </FormField>
                  <FormField
                    id="pos-pay-qris"
                    label={`${PAYMENT_METHOD_LABELS.qris[lang]} (IDR)`}
                  >
                    <Input
                      id="pos-pay-qris"
                      type="number"
                      min={0}
                      value={qrisAmount}
                      onChange={(e) =>
                        setQrisAmount(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                      aria-label="QRIS payment IDR"
                    />
                  </FormField>
                  <FormField
                    id="pos-pay-transfer"
                    label={`${PAYMENT_METHOD_LABELS.bank_transfer[lang]} (IDR)`}
                  >
                    <Input
                      id="pos-pay-transfer"
                      type="number"
                      min={0}
                      value={transferAmount}
                      onChange={(e) =>
                        setTransferAmount(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                      aria-label="Bank transfer payment IDR"
                    />
                  </FormField>
                  <FormField
                    id="pos-pay-midtrans"
                    label={`${PAYMENT_METHOD_LABELS.midtrans_xendit[lang]} (IDR)`}
                  >
                    <Input
                      id="pos-pay-midtrans"
                      type="number"
                      min={0}
                      value={midtransAmount}
                      onChange={(e) =>
                        setMidtransAmount(Number(e.target.value) || 0)
                      }
                      className="tabular-nums"
                      aria-label="Midtrans Xendit payment IDR"
                    />
                  </FormField>
                </div>

                {posError && (
                  <InlineAlert tone="danger">{posError}</InlineAlert>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <Button variant="primary" onClick={handleSplitCheckout}>
                    <CreditCard className="h-4 w-4" />
                    {lang === 'en'
                      ? 'Process Split Checkout'
                      : 'Proses Pembayaran Terpisah'}
                  </Button>

                  {ticketInvoice && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowThermalModal(true)}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        {lang === 'en'
                          ? 'Thermal Receipt (80mm)'
                          : 'Struk Termal (80mm)'}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowFormalInvoiceModal(true)}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {lang === 'en'
                          ? 'Formal Invoice PDF'
                          : 'Faktur Resmi PDF'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: CO-TEST, MASKED OTP & DIGITAL WARRANTY */}
            {checkoutStep === 2 && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-5 w-5 text-indigo-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      {lang === 'en'
                        ? `3. Co-Test & Verified Pickup Handover (${ticket.id})`
                        : `3. Uji Bersama & Serah Terima PIN (${ticket.id})`}
                    </h3>
                  </div>

                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <div className="text-xs font-semibold text-slate-800">
                      {lang === 'en'
                        ? 'Customer Co-Test Verification (All 4 Required)'
                        : 'Konfirmasi Uji Bersama Pelanggan (Ke-4 Wajib Dicek)'}
                    </div>
                    {(
                      [
                        {
                          key: 'displayTouch',
                          labelEn: 'Display & Touch Verified',
                          labelId: 'Layar & Sentuh Terverifikasi',
                        },
                        {
                          key: 'charging',
                          labelEn: 'Charging & Battery Verified',
                          labelId: 'Pengisian & Baterai Terverifikasi',
                        },
                        {
                          key: 'audioMic',
                          labelEn: 'Speaker & Mic Verified',
                          labelId: 'Speaker & Mikrofon Terverifikasi',
                        },
                        {
                          key: 'biometricsCamera',
                          labelEn: 'Biometrics & Camera Verified',
                          labelId: 'Biometrik & Kamera Terverifikasi',
                        },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        htmlFor={`cotest-${item.key}`}
                        className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-slate-700"
                      >
                        <input
                          id={`cotest-${item.key}`}
                          type="checkbox"
                          checked={coTests[item.key]}
                          onChange={(e) =>
                            setCoTests((prev) => ({
                              ...prev,
                              [item.key]: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        {lang === 'en' ? item.labelEn : item.labelId}
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs">
                    <span className="font-medium text-slate-700">
                      {lang === 'en'
                        ? 'Temporary Passcode Storage:'
                        : 'Penyimpanan Sandi Sementara:'}
                    </span>
                    {ticket.snapshot.passcodeVaultToken ? (
                      <Badge variant="amber">
                        {lang === 'en'
                          ? 'Active — Purges on Handover'
                          : 'Aktif — Dihapus Saat Serah Terima'}
                      </Badge>
                    ) : (
                      <Badge variant="green">
                        {lang === 'en' ? 'Purged / Cleared' : 'Sudah Dihapus'}
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="pos-handover-otp"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      {lang === 'en'
                        ? 'Customer Pickup PIN / OTP'
                        : 'PIN / OTP Pengambilan dari Pelanggan'}
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="relative flex-1">
                        <Input
                          id="pos-handover-otp"
                          type={showOtpValue ? 'text' : 'password'}
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value)}
                          placeholder={
                            lang === 'en'
                              ? 'Ask customer for 6-digit pickup PIN'
                              : 'Minta PIN pengambilan 6 digit dari pelanggan'
                          }
                          className="pr-10 font-mono tracking-wider"
                          aria-label="Handover OTP code"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOtpValue((v) => !v)}
                          aria-label={
                            showOtpValue ? 'Hide PIN input' : 'Show PIN input'
                          }
                          className="absolute inset-y-0 right-2 flex items-center text-slate-400 hover:text-slate-600"
                        >
                          {showOtpValue ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      <Button variant="success" onClick={handleCompleteHandover}>
                        <CheckCircle2 className="h-4 w-4" />
                        {lang === 'en'
                          ? 'Complete Handover'
                          : 'Selesaikan Serah Terima'}
                      </Button>
                    </div>
                  </div>

                  {handoverFeedback && (
                    <InlineAlert
                      tone={handoverFeedback.ok ? 'success' : 'danger'}
                    >
                      {handoverFeedback.message}
                    </InlineAlert>
                  )}
                </div>

                {/* Digital Warranty Card Preview */}
                <Card className="h-fit space-y-3 border-indigo-200 bg-indigo-50/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-indigo-600" />
                      <h4 className="text-sm font-semibold text-slate-900">
                        {lang === 'en'
                          ? 'Digital Warranty Card'
                          : 'Kartu Garansi Digital'}
                      </h4>
                    </div>
                    <Badge
                      variant={
                        ticket.handoverCompletedAt ? 'green' : 'neutral'
                      }
                    >
                      {ticket.handoverCompletedAt ? 'ISSUED / ACTIVE' : 'PREVIEW'}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">Ticket:</span>{' '}
                      <span className="font-semibold text-slate-900">
                        {ticket.id}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">IMEI:</span>{' '}
                      <span className="font-mono">{ticket.device.imei1}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Device:</span>{' '}
                      <span>
                        {ticket.device.brand} {ticket.device.model}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Coverage:</span>{' '}
                      <span className="tabular-nums">
                        {ticket.quotation?.options.find(
                          (o) => o.id === ticket.quotation?.selectedOptionId
                        )?.warrantyDays ?? 90}{' '}
                        {lang === 'en' ? 'days' : 'hari'}
                      </span>
                    </div>
                  </div>
                  <InlineAlert
                    tone="warning"
                    title={
                      lang === 'en'
                        ? 'Warranty Exclusions & Water-Resistance Notice'
                        : 'Pengecualian & Pemberitahuan Ketahanan Air'
                    }
                  >
                    {lang === 'en'
                      ? 'Excludes liquid damage, impact/drops, and broken tamper seals. Factory IP67/IP68 water-resistance is not restored after opening.'
                      : 'Tidak mencakup kerusakan cairan, benturan, dan segel rusak. Ketahanan air IP67/IP68 pabrik tidak dipulihkan setelah dibuka.'}
                  </InlineAlert>
                </Card>
              </div>
            )}
          </StepperWizard>
        </div>
      )}

      {/* TAB 3: 2-STEP WARRANTY RETURN WIZARD & APPROVALS */}
      {activeTab === 'warranty' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <StepperWizard
            currentStep={warrantyStep}
            onStepSelect={setWarrantyStep}
            onBack={() => setWarrantyStep(0)}
            onNext={() => setWarrantyStep(1)}
            onFinish={handleCreateWarrantyReturn}
            backLabel={lang === 'en' ? 'Back' : 'Kembali'}
            nextLabel={lang === 'en' ? 'Next: Return Symptom' : 'Lanjut: Keluhan'}
            finishLabel={
              lang === 'en'
                ? 'Open Linked Warranty Return (Rp 0)'
                : 'Buka Klaim Garansi (Rp 0)'
            }
            steps={[
              {
                id: 'eligibility',
                title:
                  lang === 'en'
                    ? 'Original Repair & Eligibility'
                    : 'Tiket Asal & Kelayakan',
                subtitle:
                  lang === 'en'
                    ? 'Select prior repair & check exclusions'
                    : 'Pilih tiket sebelumnya & cek aturan',
              },
              {
                id: 'symptom',
                title:
                  lang === 'en' ? 'Return Symptom (Rp 0)' : 'Keluhan Ulang (Rp 0)',
                subtitle:
                  lang === 'en'
                    ? 'Submit for Manager Rp 0 approval'
                    : 'Ajukan persetujuan Rp 0 Manajer',
              },
            ]}
          >
            {warrantyStep === 0 && (
              <div className="space-y-3">
                <FormField
                  id="pos-warranty-prior-ticket"
                  label={
                    lang === 'en'
                      ? 'Prior Repair Ticket'
                      : 'Tiket Perbaikan Sebelumnya'
                  }
                  hint={
                    lang === 'en'
                      ? 'Opening a warranty return never edits the closed ticket — it links a new Rp 0 ticket via priorTicketId.'
                      : 'Membuka klaim garansi tidak mengubah tiket lama — sistem membuat tiket baru Rp 0 yang terhubung.'
                  }
                >
                  <Select
                    id="pos-warranty-prior-ticket"
                    value={warrantySourceId}
                    onChange={(e) => setWarrantySourceId(e.target.value)}
                  >
                    {tickets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} — {t.device.brand} {t.device.model} (
                        {t.customer.name})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="font-semibold text-slate-900">
                    {warrantyEligibleTicket.device.brand}{' '}
                    {warrantyEligibleTicket.device.model} •{' '}
                    {warrantyEligibleTicket.customer.name}
                  </div>
                  <div className="text-slate-600">
                    Original Fault:{' '}
                    {warrantyEligibleTicket.issues[0]?.titleEn ?? 'Repair'}
                  </div>
                  <div className="text-slate-600">
                    Tamper Seal:{' '}
                    {warrantyEligibleTicket.qaSignoff?.tamperSealId ??
                      'Verify physical seal at desk'}
                  </div>
                </div>

                {!warrantyEligibleTicket.handoverCompletedAt && (
                  <InlineAlert tone="warning">
                    {lang === 'en'
                      ? 'Note: This ticket has not completed handover yet, so warranty coverage typically starts after pickup.'
                      : 'Catatan: Tiket ini belum serah terima. Pastikan kelayakan garansi sebelum mengajukan.'}
                  </InlineAlert>
                )}
              </div>
            )}

            {warrantyStep === 1 && (
              <div className="space-y-3">
                <FormField
                  id="pos-warranty-reason"
                  label={
                    lang === 'en'
                      ? 'Returning Symptom Description'
                      : 'Deskripsi Gejala Kerusakan Kembali'
                  }
                >
                  <Input
                    id="pos-warranty-reason"
                    type="text"
                    value={warrantyReason}
                    onChange={(e) => setWarrantyReason(e.target.value)}
                    aria-label="Warranty return reason"
                  />
                </FormField>
                <InlineAlert tone="info">
                  {lang === 'en'
                    ? `Creates a linked Rp 0 claim under ${warrantyEligibleTicket.id} and routes an Owner / Superadmin coverage approval request.`
                    : `Membuat tiket klaim Rp 0 di bawah ${warrantyEligibleTicket.id} dan mengirim permintaan persetujuan ke Pemilik.`}
                </InlineAlert>
              </div>
            )}
          </StepperWizard>

          {/* Warranty Approvals Queue */}
          <Card className="h-fit space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'en'
                  ? 'Rp 0 Warranty Coverage Approvals'
                  : 'Persetujuan Garansi Rp 0'}
              </h3>
              <Badge variant="amber">
                {warrantyApprovals.filter((a) => a.status === 'pending').length}{' '}
                {lang === 'en' ? 'Pending' : 'Menunggu'}
              </Badge>
            </div>
            {warrantyApprovalNotice && (
              <InlineAlert tone="info">{warrantyApprovalNotice}</InlineAlert>
            )}
            {warrantyApprovals.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-6 w-6" />}
                title={
                  lang === 'en'
                    ? 'No Pending Warranty Approvals'
                    : 'Tidak Ada Persetujuan Garansi'
                }
                description={
                  lang === 'en'
                    ? 'Warranty return claims opened on the left will appear here for Owner review.'
                    : 'Klaim garansi yang dibuka di sebelah kiri akan muncul di sini.'
                }
              />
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
                          <span className="font-semibold text-slate-900">
                            {req.title}
                          </span>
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
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setActiveWarrantyApproval(req)}
                        >
                          {lang === 'en'
                            ? 'Review Rp 0 Warranty'
                            : 'Tinjau Garansi Rp 0'}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: UNCOLLECTED DEVICES (>30/60/90 DAYS) */}
      {activeTab === 'aging' && (
        <Card className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'en'
                  ? 'Uncollected Devices Aging Queue (>30 / 60 / 90 Days)'
                  : 'Antrean Perangkat Belum Diambil (>30 / 60 / 90 Hari)'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Tracks pickup reminders (>30d), storage fee notices (>60d), and long-term unclaimed escalation (>90d).'
                  : 'Memantau pengingat ambil (>30 hari), pemberitahuan biaya simpan (>60 hari), dan perangkat terbengkalai jangka panjang (>90 hari).'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAgingSimControls((v) => !v)}
              >
                <Clock className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Demo Aging Preview' : 'Simulasi Usia Demo'}
              </Button>
              {showAgingSimControls &&
                [0, 35, 65, 95].map((days) => (
                  <Button
                    key={days}
                    size="sm"
                    variant={
                      simulatedAgingBoostDays === days ? 'primary' : 'secondary'
                    }
                    onClick={() => setSimulatedAgingBoostDays(days)}
                  >
                    {days === 0 ? 'Live Age' : `+${days}d Preview`}
                  </Button>
                ))}
            </div>
          </div>

          {agingNotice && <InlineAlert tone="success">{agingNotice}</InlineAlert>}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Ticket</th>
                  <th className="py-2 pr-3">Device / Customer</th>
                  <th className="py-2 pr-3">Stage</th>
                  <th className="py-2 pr-3">Age</th>
                  <th className="py-2 pr-3">Status Bucket</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agingRows.map(({ ticket: t, effectiveDays, bucket }) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {t.id}
                    </td>
                    <td className="py-2.5 pr-3">
                      {t.device.brand} {t.device.model} • {t.customer.name}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge stage={t.stage} lang={lang} />
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">
                      {effectiveDays}d
                    </td>
                    <td className="py-2.5 pr-3">
                      {bucket === '90d' ? (
                        <Badge variant="red">
                          &gt;90d (Long-Term Unclaimed)
                        </Badge>
                      ) : bucket === '60d' ? (
                        <Badge variant="amber">&gt;60d (Storage Fee)</Badge>
                      ) : bucket === '30d' ? (
                        <Badge variant="indigo">&gt;30d (Reminder)</Badge>
                      ) : (
                        <Badge variant="neutral">&lt;30d (Current)</Badge>
                      )}
                    </td>
                    <td className="py-2.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          sendChannelNotification(
                            t.id,
                            'whatsapp',
                            `Pickup reminder (${effectiveDays}d aging) for ${t.device.brand} ${t.device.model}.`
                          );
                          const msg = `Sent WhatsApp pickup notice for ${t.id} (${effectiveDays}d).`;
                          setAgingNotice(msg);
                          setToastMessage(msg);
                        }}
                      >
                        {lang === 'en' ? 'Send Notice' : 'Kirim Pengingat'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* END-OF-SHIFT CASH COUNT SLIDE-OVER DRAWER */}
      <SlideOverDrawer
        open={cashDrawerOpen}
        onClose={() => setCashDrawerOpen(false)}
        title={
          lang === 'en'
            ? 'End-of-Shift Cash Count'
            : 'Hitung Kas Akhir Shift'
        }
        subtitle={
          lang === 'en'
            ? `Branch ${branchId}: count drawer cash before viewing system total.`
            : `Cabang ${branchId}: hitung uang laci fisik sebelum melihat total sistem.`
        }
      >
        <div className="space-y-4">
          <form onSubmit={handleBlindCashUp} className="space-y-3">
            <FormField
              id="cashup-counted-input"
              label={
                lang === 'en'
                  ? 'Counted Drawer Cash (IDR)'
                  : 'Uang Tunai Terhitung (IDR)'
              }
            >
              <Input
                id="cashup-counted-input"
                type="number"
                required
                value={countedCashInput}
                onChange={(e) => setCountedCashInput(e.target.value)}
                placeholder="e.g. 1500000"
                className="tabular-nums"
                aria-label="Counted cash IDR"
              />
            </FormField>

            <FormField
              id="cashup-notes-input"
              label={lang === 'en' ? 'Shift Notes' : 'Catatan Shift'}
            >
              <Input
                id="cashup-notes-input"
                type="text"
                value={cashUpNotes}
                onChange={(e) => setCashUpNotes(e.target.value)}
                placeholder="Evening shift close"
                aria-label="Shift notes"
              />
            </FormField>

            <Button type="submit" variant="primary" className="w-full">
              {lang === 'en' ? 'Submit Cash Count' : 'Simpan Hitung Kas'}
            </Button>
          </form>

          {latestCashUp && (
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs tabular-nums">
              <div className="font-semibold text-slate-900">
                Latest Reconciliation: {latestCashUp.id}
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Expected Cash:</span>
                <span>{formatIdr(latestCashUp.expectedCashIdr)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Counted Cash:</span>
                <span>{formatIdr(latestCashUp.countedCashIdr)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold">
                <span>Variance:</span>
                <span
                  className={
                    latestCashUp.varianceIdr === 0
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }
                >
                  {formatIdr(latestCashUp.varianceIdr)}
                </span>
              </div>
            </div>
          )}
        </div>
      </SlideOverDrawer>

      {/* QUOTE BUILDER FORMSHEET */}
      <FormSheet
        open={quoteSheetOpen}
        onClose={() => setQuoteSheetOpen(false)}
        title={
          lang === 'en'
            ? `Create / Revise Quotation — ${ticket.id}`
            : `Buat / Revisi Penawaran — ${ticket.id}`
        }
        subtitle={
          lang === 'en'
            ? 'Configure transparent tier options, part grades, and warranty coverage.'
            : 'Atur opsi paket perbaikan, kualitas suku cadang, dan garansi.'
        }
        onSubmit={handleSubmitQuoteSheet}
        submitLabel={lang === 'en' ? 'Save Quotation' : 'Simpan Penawaran'}
      >
        <div className="space-y-4">
          {quoteFormError && (
            <InlineAlert tone="danger">{quoteFormError}</InlineAlert>
          )}
          <div className="space-y-3">
            {draftOptions.map((opt, idx) => (
              <div
                key={opt.id}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Tier #{idx + 1}
                  </span>
                  {draftOptions.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveDraftTier(idx)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <FormField
                    id={`draft-opt-name-${idx}`}
                    label="Option Name (EN)"
                  >
                    <Input
                      id={`draft-opt-name-${idx}`}
                      value={opt.labelEn}
                      onChange={(e) =>
                        handleUpdateDraftOption(idx, {
                          labelEn: e.target.value,
                          labelId: e.target.value,
                        })
                      }
                    />
                  </FormField>
                  <FormField
                    id={`draft-opt-grade-${idx}`}
                    label="Part Grade"
                  >
                    <Select
                      id={`draft-opt-grade-${idx}`}
                      value={opt.partGrade}
                      onChange={(e) =>
                        handleUpdateDraftOption(idx, {
                          partGrade: e.target.value as PartGrade,
                        })
                      }
                    >
                      {(Object.keys(PART_GRADE_LABELS) as PartGrade[]).map(
                        (grade) => (
                          <option key={grade} value={grade}>
                            {PART_GRADE_LABELS[grade][lang]}
                          </option>
                        )
                      )}
                    </Select>
                  </FormField>
                  <FormField
                    id={`draft-opt-parts-${idx}`}
                    label="Parts Cost (IDR)"
                  >
                    <Input
                      id={`draft-opt-parts-${idx}`}
                      type="number"
                      value={opt.partsCostIdr}
                      onChange={(e) =>
                        handleUpdateDraftOption(idx, {
                          partsCostIdr: Number(e.target.value) || 0,
                        })
                      }
                      className="tabular-nums"
                    />
                  </FormField>
                  <FormField
                    id={`draft-opt-labor-${idx}`}
                    label="Labor Fee (IDR)"
                  >
                    <Input
                      id={`draft-opt-labor-${idx}`}
                      type="number"
                      value={opt.laborFeeIdr}
                      onChange={(e) =>
                        handleUpdateDraftOption(idx, {
                          laborFeeIdr: Number(e.target.value) || 0,
                        })
                      }
                      className="tabular-nums"
                    />
                  </FormField>
                </div>
                <div className="text-right text-xs font-bold text-slate-900 tabular-nums">
                  Total: {formatIdr(opt.totalIdr)}
                </div>
              </div>
            ))}
          </div>
          <div className="pt-1">
            <Button variant="secondary" size="sm" onClick={handleAddDraftTier}>
              <Plus className="h-3.5 w-3.5" />
              {lang === 'en' ? 'Add Option' : 'Tambah Opsi'}
            </Button>
          </div>
        </div>
      </FormSheet>

      {/* UNIFIED DECLINE / REJECT QUOTE MODAL */}
      <Modal
        open={quoteDeclineOpen}
        onClose={() => setQuoteDeclineOpen(false)}
        title={
          lang === 'en'
            ? `Decline / Reject Quote — ${ticket.id}`
            : `Tolak Penawaran — ${ticket.id}`
        }
      >
        <form onSubmit={handleConfirmUnifiedDecline} className="space-y-4">
          <p className="text-xs text-slate-600">
            {lang === 'en'
              ? `Choose whether to mark ${ticket.id}'s quote version rejected or record a customer decline with diagnostic fee (${formatIdr(
                  diagFeeInput
                )}).`
              : `Pilih apakah menolak versi penawaran ${ticket.id} atau mencatat penolakan pelanggan beserta biaya cek (${formatIdr(
                  diagFeeInput
                )}).`}
          </p>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="font-semibold text-slate-800">
              {lang === 'en' ? 'Decline Outcome' : 'Hasil Penolakan'}
            </div>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="quote-decline-mode"
                checked={quoteActionMode === 'customer_decline'}
                onChange={() => setQuoteActionMode('customer_decline')}
              />
              <span>
                {lang === 'en'
                  ? `Customer declined repair — charge ${formatIdr(
                      diagFeeInput
                    )} check fee & move to Ready for Pickup`
                  : `Pelanggan menolak perbaikan — kenakan biaya cek ${formatIdr(
                      diagFeeInput
                    )}`}
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="quote-decline-mode"
                checked={quoteActionMode === 'revise_reject'}
                onChange={() => setQuoteActionMode('revise_reject')}
              />
              <span>
                {lang === 'en'
                  ? 'Reject quote version only (keep ticket open for revision)'
                  : 'Tolak versi penawaran saja (tiket tetap dibuka untuk revisi)'}
              </span>
            </label>
          </div>

          <FormField
            id="pos-quote-decline-reason"
            label={lang === 'en' ? 'Audit Reason' : 'Alasan Audit'}
          >
            <Textarea
              id="pos-quote-decline-reason"
              rows={2}
              value={quoteDeclineReason}
              onChange={(e) => setQuoteDeclineReason(e.target.value)}
              placeholder={
                lang === 'en' ? 'Enter audit reason…' : 'Masukkan alasan audit…'
              }
            />
          </FormField>

          {quoteDeclineError && (
            <InlineAlert tone="danger">{quoteDeclineError}</InlineAlert>
          )}

          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setQuoteDeclineOpen(false)}
            >
              {lang === 'en' ? 'Cancel' : 'Batal'}
            </Button>
            <Button type="submit" variant="danger">
              {quoteActionMode === 'customer_decline'
                ? lang === 'en'
                  ? 'Confirm Decline & Check Fee'
                  : 'Konfirmasi Tolak & Biaya Cek'
                : lang === 'en'
                ? 'Confirm Reject Version'
                : 'Konfirmasi Tolak Versi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* DELETE QUOTE CONFIRM MODAL */}
      <ConfirmActionModal
        open={deleteQuoteOpen}
        onClose={() => setDeleteQuoteOpen(false)}
        title={
          lang === 'en'
            ? `Delete Draft Quotation — ${ticket.id}`
            : `Hapus Draf Penawaran — ${ticket.id}`
        }
        description={
          lang === 'en'
            ? 'Permanently removes the unapproved quotation draft from this ticket.'
            : 'Menghapus draf penawaran yang belum disetujui dari tiket ini.'
        }
        confirmLabel={lang === 'en' ? 'Delete Quote' : 'Hapus Penawaran'}
        requireReason
        onConfirm={(reason) => {
          deleteDraftQuotation(ticket.id);
          const msg = `Deleted quotation draft for ${ticket.id} (${reason}).`;
          setQuoteActionNotice(msg);
          setToastMessage(msg);
        }}
      />

      {/* STANDARDIZED REPAIR QUOTATION MODAL */}
      <Modal
        open={showStdQuoteModal}
        onClose={() => setShowStdQuoteModal(false)}
        title={
          lang === 'en'
            ? `Standardized Repair Quotation — ${ticket.id}`
            : `Ringkasan Penawaran Resmi — ${ticket.id}`
        }
      >
        <div className="space-y-3 text-xs text-slate-700">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div>
              <span className="text-slate-500">Customer:</span>{' '}
              <span className="font-semibold">{ticket.customer.name}</span>
            </div>
            <div>
              <span className="text-slate-500">Device:</span>{' '}
              <span className="font-semibold">
                {ticket.device.brand} {ticket.device.model}
              </span>
            </div>
            <div>
              <span className="text-slate-500">IMEI:</span>{' '}
              <span className="font-mono">{ticket.device.imei1}</span>
            </div>
            <div>
              <span className="text-slate-500">Issue:</span>{' '}
              <span>{ticket.issues[0]?.titleEn}</span>
            </div>
          </div>
          <div className="space-y-2">
            {currentOptions.map((opt) => (
              <div
                key={opt.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 tabular-nums"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {lang === 'en' ? opt.labelEn : opt.labelId}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {PART_GRADE_LABELS[opt.partGrade][lang]} •{' '}
                    {opt.warrantyDays}d warranty • ETA {opt.etaHours}h
                  </div>
                </div>
                <div className="font-bold text-slate-900">
                  {formatIdr(opt.totalIdr)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* THERMAL RECEIPT 80MM MODAL */}
      <Modal
        open={showThermalModal}
        onClose={() => setShowThermalModal(false)}
        title="Thermal Receipt (80mm Preview)"
      >
        {ticketInvoice && (
          <div className="mx-auto max-w-[300px] space-y-2 rounded-lg border border-dashed border-slate-300 bg-white p-4 font-mono text-xs text-slate-800 tabular-nums">
            <div className="text-center font-bold">BUDI REPAIR SHOP</div>
            <div className="text-center text-[11px] text-slate-500">
              Invoice {ticketInvoice.id} • {ticket.id}
            </div>
            <div className="space-y-1 border-t border-dashed border-slate-300 pt-2">
              {ticketInvoice.items.map((item, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span className="truncate">
                    {item.qty}x {item.label}
                  </span>
                  <span>{formatIdr(item.qty * item.unitPriceIdr)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-dashed border-slate-300 pt-2 font-bold">
              <span>TOTAL (incl. 11% PPN)</span>
              <span>{formatIdr(ticketInvoice.totalIdr)}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* FORMAL INVOICE PDF MODAL */}
      <Modal
        open={showFormalInvoiceModal}
        onClose={() => setShowFormalInvoiceModal(false)}
        title={`Formal Tax Invoice — ${ticketInvoice?.id ?? ticket.id}`}
      >
        {ticketInvoice && (
          <div className="space-y-3 text-xs text-slate-700 tabular-nums">
            <div className="flex justify-between border-b border-slate-200 pb-2">
              <div>
                <div className="font-bold text-slate-900">Budi Repair Shop</div>
                <div>Branch: {ticket.branchId}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">{ticketInvoice.id}</div>
                <div>Customer: {ticket.customer.name}</div>
              </div>
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5">Description</th>
                  <th className="py-1.5 text-right">Qty</th>
                  <th className="py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ticketInvoice.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5">{it.label}</td>
                    <td className="py-1.5 text-right">{it.qty}</td>
                    <td className="py-1.5 text-right font-medium">
                      {formatIdr(it.qty * it.unitPriceIdr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="space-y-1 border-t border-slate-200 pt-2 text-right">
              <div>
                PPN (11% incl.):{' '}
                {formatIdr(
                  Math.round(
                    ticketInvoice.totalIdr - ticketInvoice.totalIdr / 1.11
                  )
                )}
              </div>
              <div className="text-sm font-bold text-slate-900">
                Total Paid: {formatIdr(ticketInvoice.totalIdr)}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* WARRANTY COVERAGE APPROVAL MODAL */}
      <ApprovalDecisionModal
        open={!!activeWarrantyApproval}
        onClose={() => setActiveWarrantyApproval(null)}
        title={
          activeWarrantyApproval?.title ??
          (lang === 'en' ? 'Review Warranty Claim' : 'Tinjau Klaim Garansi')
        }
        summary={activeWarrantyApproval?.notes ?? ''}
        onDecide={handleDecideWarrantyApproval}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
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

export default PosModule;
