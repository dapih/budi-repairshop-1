import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Laptop,
  Mail,
  MapPin,
  MessageSquare,
  PackageCheck,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  RoleGateBanner,
  SectionHeader,
  formatIdr,
} from '../../components/UiPrimitives';
import { STAGE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
  ChannelOrder,
  ModuleDescriptor,
  NotificationOutboxItem,
  PartGrade,
  RepairTicket,
  TicketStage,
} from '../../types/domain';

type ChannelTab =
  | 'portal'
  | 'mail_in'
  | 'on_site'
  | 'trade_in_refurb'
  | 'b2b_batch'
  | 'loaner_outsource';

const TIMELINE_STAGES: TicketStage[] = [
  'intake',
  'diagnosis',
  'awaiting_approval',
  'in_repair',
  'qa_qc',
  'ready_for_pickup',
  'closed',
];

const PART_GRADE_LABELS: Record<PartGrade, { en: string; id: string }> = {
  oem_new: { en: 'Genuine OEM', id: 'OEM Asli' },
  oem_pull: { en: 'OEM Pulled', id: 'OEM Copotan' },
  oem_refurbished: { en: 'Refurbished OEM', id: 'OEM Refurbished' },
  aftermarket_high: { en: 'Aftermarket High', id: 'Aftermarket High' },
  aftermarket_std: { en: 'Aftermarket Std', id: 'Aftermarket Std' },
};

function getHoldReason(
  ticket: RepairTicket,
  lang: 'en' | 'id'
): { title: string; detail: string; variant: 'amber' | 'red' | 'blue' | 'green' } {
  if (ticket.triage.safetyHoldActive) {
    return {
      title: lang === 'en' ? 'Safety Hold Active' : 'Tahan Keamanan Aktif',
      detail:
        lang === 'en'
          ? 'Device flagged for battery/liquid hazard mitigation before bench power-on.'
          : 'Perangkat ditahan untuk mitigasi bahaya baterai/cairan sebelum dinyalakan.',
      variant: 'red',
    };
  }
  if (ticket.triage.lockHoldActive) {
    return {
      title: lang === 'en' ? 'Ownership / Lock Hold' : 'Tahan Verifikasi Kepemilikan',
      detail:
        lang === 'en'
          ? 'Awaiting ownership & stolen-device verification (KB-C10-02).'
          : 'Menunggu verifikasi kepemilikan & cek perangkat hilang (KB-C10-02).',
      variant: 'red',
    };
  }
  if (ticket.stage === 'awaiting_approval') {
    return {
      title: lang === 'en' ? 'Awaiting Customer Approval' : 'Menunggu Persetujuan Pelanggan',
      detail:
        lang === 'en'
          ? 'SLA timer paused. Please select a repair tier and e-sign below to start.'
          : 'Timer SLA dijeda. Silakan pilih opsi perbaikan dan tanda tangan di bawah.',
      variant: 'amber',
    };
  }
  if (ticket.stage === 'awaiting_parts') {
    return {
      title: lang === 'en' ? 'Awaiting Spare Parts' : 'Menunggu Suku Cadang',
      detail:
        lang === 'en'
          ? 'Required component is reserved or in transit from supplier.'
          : 'Komponen yang dibutuhkan sedang dipesan atau dalam pengiriman.',
      variant: 'amber',
    };
  }
  if (ticket.stage === 'ready_for_pickup') {
    return {
      title: lang === 'en' ? 'Ready for Pickup' : 'Siap Diambil',
      detail:
        lang === 'en'
          ? 'QC passed! Complete QRIS payment or present OTP at counter.'
          : 'Lulus QC! Selesaikan pembayaran QRIS atau tunjukkan OTP di konter.',
      variant: 'green',
    };
  }
  return {
    title: STAGE_LABELS[ticket.stage][lang],
    detail:
      lang === 'en'
        ? 'Your device is actively progressing through our certified workbench.'
        : 'Perangkat Anda sedang diproses di meja kerja teknisi tersertifikasi.',
    variant: 'blue',
  };
}

function buildDefaultMessage(
  ticket: RepairTicket,
  commsChannel: 'whatsapp_first' | 'sms_email_first' | 'manual_receipt',
  lang: 'en' | 'id'
): string {
  const stageLabel = STAGE_LABELS[ticket.stage][lang];
  if (commsChannel === 'whatsapp_first') {
    return lang === 'en'
      ? `[Budi Repair Shop] Hi ${ticket.customer.name}, update for ${ticket.device.model} (${ticket.id}): Status is now "${stageLabel}". Track & approve in your Customer Portal.`
      : `[Budi Repair Shop] Halo ${ticket.customer.name}, update untuk ${ticket.device.model} (${ticket.id}): Status saat ini "${stageLabel}". Pantau & setujui di Portal Pelanggan.`;
  }
  if (commsChannel === 'sms_email_first') {
    return lang === 'en'
      ? `Budi Repair Shop: Ticket ${ticket.id} (${ticket.device.model}) is ${stageLabel}. Portal token: QR-${ticket.id}.`
      : `Budi Repair Shop: Tiket ${ticket.id} (${ticket.device.model}) berstatus ${stageLabel}. Token portal: QR-${ticket.id}.`;
  }
  return lang === 'en'
    ? `[Manual Receipt Copy] ${ticket.id} — ${ticket.customer.name} (${ticket.device.model}) — Status: ${stageLabel}.`
    : `[Salinan Struk Manual] ${ticket.id} — ${ticket.customer.name} (${ticket.device.model}) — Status: ${stageLabel}.`;
}

export const ChannelsModule: React.FC = () => {
  const {
    lang,
    policy,
    tickets,
    selectedTicketId,
    setSelectedTicketId,
    outbox,
    channelOrders,
    approveQuotation,
    declineQuotation,
    processPosCheckout,
    sendChannelNotification,
    updateChannelOrderStatus,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<ChannelTab>('portal');

  // Default Customer Portal preview cleanly to TKT-2026-003 if store is still on initial TKT-2026-001
  const [portalTicketId, setPortalTicketId] = useState<string>(() =>
    selectedTicketId === 'TKT-2026-001' ? 'TKT-2026-003' : selectedTicketId
  );

  useEffect(() => {
    if (selectedTicketId !== 'TKT-2026-001') {
      setPortalTicketId(selectedTicketId);
    }
  }, [selectedTicketId]);

  const portalTicket = useMemo(
    () =>
      tickets.find((t) => t.id === portalTicketId) ??
      tickets.find((t) => t.id === 'TKT-2026-003') ??
      tickets[0],
    [tickets, portalTicketId]
  );

  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [signatureInput, setSignatureInput] = useState<string>('');
  const [portalFeedback, setPortalFeedback] = useState<string>('');

  useEffect(() => {
    if (!portalTicket) return;
    const defaultOpt =
      portalTicket.quotation?.selectedOptionId ?? portalTicket.quotation?.options[0]?.id ?? '';
    setSelectedOptionId(defaultOpt);
    setSignatureInput(portalTicket.customer.name);
    setPortalFeedback('');
  }, [portalTicket?.id]);

  // Notification Outbox composer state
  const preferredChannel: NotificationOutboxItem['channel'] =
    policy.commsChannel === 'whatsapp_first'
      ? 'whatsapp'
      : policy.commsChannel === 'sms_email_first'
        ? 'sms'
        : 'email';

  const [outboxChannel, setOutboxChannel] =
    useState<NotificationOutboxItem['channel']>(preferredChannel);
  const [outboxMessage, setOutboxMessage] = useState<string>(() =>
    portalTicket ? buildDefaultMessage(portalTicket, policy.commsChannel, lang) : ''
  );

  useEffect(() => {
    setOutboxChannel(preferredChannel);
  }, [preferredChannel]);

  useEffect(() => {
    if (portalTicket) {
      setOutboxMessage(buildDefaultMessage(portalTicket, policy.commsChannel, lang));
    }
  }, [portalTicket?.id, portalTicket?.stage, policy.commsChannel, lang]);

  // Extended channel interactive local states
  const [unboxingChecks, setUnboxingChecks] = useState<Record<string, boolean>>({
    sealIntact: true,
    videoRecorded: true,
    imeiMatched: true,
    noShippingDamage: true,
  });
  const [vanStockChecked, setVanStockChecked] = useState<Record<string, boolean>>({
    'SKU-IP15-BAT': true,
    'Adhesive Pre-cut': true,
    'ESD Mat & Driver': true,
  });
  const [refurbRoute, setRefurbRoute] = useState<'retail_sku' | 'donor_harvest'>('retail_sku');
  const [showNistCertModal, setShowNistCertModal] = useState<ChannelOrder | null>(null);
  const [showB2bPackModal, setShowB2bPackModal] = useState<ChannelOrder | null>(null);

  const handlePortalTicketChange = (id: string) => {
    setPortalTicketId(id);
    setSelectedTicketId(id);
  };

  const handleApprovePortalQuote = () => {
    if (!portalTicket || !portalTicket.quotation || !selectedOptionId) return;
    approveQuotation(portalTicket.id, selectedOptionId, 'customer_portal');
    setPortalFeedback(
      lang === 'en'
        ? `Approved ${selectedOptionId} via Customer Portal E-Sign! Ticket moved to In Repair.`
        : `Opsi ${selectedOptionId} disetujui via Portal Pelanggan! Tiket masuk tahap Perbaikan.`
    );
  };

  const handleSimulateQrisPayment = () => {
    if (!portalTicket) return;
    const chosenOpt =
      portalTicket.quotation?.options.find(
        (o) => o.id === (portalTicket.quotation?.selectedOptionId ?? selectedOptionId)
      ) ?? portalTicket.quotation?.options[0];
    const amount = chosenOpt?.totalIdr ?? portalTicket.snapshot.estimatedMinIdr;
    const inv = processPosCheckout(portalTicket.id, [
      {
        method: 'qris',
        amountIdr: amount,
        reference: `QRIS-PORTAL-${portalTicket.id}`,
      },
    ]);
    if (inv) {
      setPortalFeedback(
        lang === 'en'
          ? `QRIS payment ${formatIdr(amount)} confirmed (${inv.id}).`
          : `Pembayaran QRIS ${formatIdr(amount)} terkonfirmasi (${inv.id}).`
      );
    }
  };

  const handleSendOutbox = (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalTicket || !outboxMessage.trim()) return;
    sendChannelNotification(portalTicket.id, outboxChannel, outboxMessage.trim());
  };

  const tabs: { id: ChannelTab; labelEn: string; labelId: string; icon: React.ReactNode }[] = [
    {
      id: 'portal',
      labelEn: 'Customer Portal & Outbox',
      labelId: 'Portal Pelanggan & Outbox',
      icon: <Smartphone className="h-4 w-4" />,
    },
    {
      id: 'mail_in',
      labelEn: 'Mail-In Repair',
      labelId: 'Servis Kirim (Mail-In)',
      icon: <Truck className="h-4 w-4" />,
    },
    {
      id: 'on_site',
      labelEn: 'On-Site Dispatch',
      labelId: 'Kunjungan Teknisi',
      icon: <MapPin className="h-4 w-4" />,
    },
    {
      id: 'trade_in_refurb',
      labelEn: 'Trade-In & Refurb',
      labelId: 'Tukar Tambah & Refurb',
      icon: <RefreshCw className="h-4 w-4" />,
    },
    {
      id: 'b2b_batch',
      labelEn: 'B2B Fleet & Insurance',
      labelId: 'Armada B2B & Asuransi',
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: 'loaner_outsource',
      labelEn: 'Loaner & L3/L4 Outsource',
      labelId: 'Unit Pinjaman & Outsource',
      icon: <Wrench className="h-4 w-4" />,
    },
  ];

  const mailInOrders = channelOrders.filter((o) => o.type === 'mail_in');
  const onSiteOrders = channelOrders.filter((o) => o.type === 'on_site');
  const refurbOrders = channelOrders.filter((o) => o.type === 'trade_in_refurb');
  const b2bOrders = channelOrders.filter((o) => o.type === 'b2b_batch');
  const loanerOrders = channelOrders.filter((o) => o.type === 'loaner');
  const outsourceOrders = channelOrders.filter((o) => o.type === 'outsource');

  return (
    <div className="space-y-4">
      <RoleGateBanner allowedRoles={['owner', 'front_desk', 'customer_portal']} />

      <SectionHeader
        title={
          lang === 'en'
            ? 'Extended Channels & Customer Portal'
            : 'Kanal Lanjutan & Portal Pelanggan'
        }
        subtitle={
          lang === 'en'
            ? 'Live mobile tracking & e-sign approval, omnichannel notifications, Mail-In, On-Site, Trade-In NIST wipe, B2B Fleet, Loaners & Outsource.'
            : 'Pelacakan & persetujuan seluler langsung, notifikasi omnikanal, Mail-In, On-Site, Trade-In sertifikat NIST, Armada B2B, Pinjaman & Outsource.'
        }
        actions={
          <Badge variant="blue">
            {lang === 'en' ? 'Comms Policy:' : 'Kebijakan Kanal:'} {policy.commsChannel}
          </Badge>
        }
      />

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xs">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{lang === 'en' ? tab.labelEn : tab.labelId}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CUSTOMER PORTAL & NOTIFICATION OUTBOX */}
      {activeTab === 'portal' && portalTicket && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Mobile-Frame Customer Portal */}
          <div className="lg:col-span-5">
            <Card className="overflow-hidden border-2 border-slate-800 bg-slate-900 p-3">
              {/* Mobile Top Notch / Selector */}
              <div className="mb-2.5 flex items-center justify-between px-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Smartphone className="h-3.5 w-3.5 text-blue-400" />
                  {lang === 'en' ? 'Customer Portal Preview' : 'Pratinjau Portal Pelanggan'}
                </span>
                <select
                  aria-label={lang === 'en' ? 'Portal Ticket' : 'Tiket Portal'}
                  value={portalTicket.id}
                  onChange={(e) => handlePortalTicketChange(e.target.value)}
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-white"
                >
                  {tickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.device.model}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mobile Screen Surface */}
              <div className="space-y-3 rounded-xl bg-slate-50 p-3.5 text-slate-900">
                {/* Brand + Tokenized QR Header */}
                <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-blue-700">
                      Budi Repair Shop
                    </div>
                    <div className="text-base font-bold text-slate-900">
                      {portalTicket.device.brand} {portalTicket.device.model}
                    </div>
                    <div className="text-xs text-slate-500">
                      {portalTicket.id} • {portalTicket.customer.name}
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white">
                      <QrCode className="h-6 w-6 text-slate-800" />
                    </div>
                    <span className="mt-1 font-mono text-[10px] text-slate-500">
                      QR-{portalTicket.id}
                    </span>
                  </div>
                </div>

                {/* Transparent Hold / Stage Banner */}
                {(() => {
                  const hold = getHoldReason(portalTicket, lang);
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          {lang === 'en' ? 'Current Status' : 'Status Saat Ini'}
                        </span>
                        <Badge variant={hold.variant}>{hold.title}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{hold.detail}</p>
                    </div>
                  );
                })()}

                {/* Tokenized Tracking Timeline */}
                <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    {lang === 'en' ? 'Live Repair Timeline' : 'Linimasa Perbaikan Langsung'}
                  </div>
                  <div className="space-y-1.5">
                    {TIMELINE_STAGES.map((stg) => {
                      const currentIdx = TIMELINE_STAGES.indexOf(
                        portalTicket.stage === 'triage_hold'
                          ? 'intake'
                          : portalTicket.stage === 'awaiting_parts'
                            ? 'awaiting_approval'
                            : portalTicket.stage
                      );
                      const idx = TIMELINE_STAGES.indexOf(stg);
                      const isDone = idx < currentIdx;
                      const isCurrent = idx === currentIdx;
                      return (
                        <div key={stg} className="flex items-center gap-2 text-xs">
                          {isDone ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : isCurrent ? (
                            <Clock className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          ) : (
                            <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300" />
                          )}
                          <span
                            className={
                              isCurrent
                                ? 'font-semibold text-blue-700'
                                : isDone
                                  ? 'text-slate-700'
                                  : 'text-slate-400'
                            }
                          >
                            {STAGE_LABELS[stg][lang]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Multi-Tier Quote Selector + 1-Click E-Signature */}
                {portalTicket.quotation && (
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        {lang === 'en'
                          ? `Quotation v${portalTicket.quotation.version}`
                          : `Penawaran v${portalTicket.quotation.version}`}
                      </span>
                      <Badge
                        variant={
                          portalTicket.quotation.status === 'approved'
                            ? 'green'
                            : portalTicket.quotation.status === 'declined'
                              ? 'red'
                              : 'amber'
                        }
                      >
                        {portalTicket.quotation.status.toUpperCase()}
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      {portalTicket.quotation.options.map((opt) => {
                        const isSelected =
                          (portalTicket.quotation?.selectedOptionId ?? selectedOptionId) === opt.id;
                        return (
                          <label
                            key={opt.id}
                            className={`block cursor-pointer rounded-lg border p-2.5 transition-colors ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50/70'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <input
                                type="radio"
                                name={`quote-opt-${portalTicket.id}`}
                                checked={isSelected}
                                disabled={portalTicket.quotation?.status === 'approved'}
                                onChange={() => setSelectedOptionId(opt.id)}
                                className="mt-0.5"
                              />
                              <div className="flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-900">
                                    {lang === 'en' ? opt.labelEn : opt.labelId}
                                  </span>
                                  <span className="text-xs font-bold text-blue-700">
                                    {formatIdr(opt.totalIdr)}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500">
                                  <span>{PART_GRADE_LABELS[opt.partGrade][lang]}</span>
                                  <span>•</span>
                                  <span>
                                    {opt.warrantyDays}d {lang === 'en' ? 'warranty' : 'garansi'}
                                  </span>
                                  <span>•</span>
                                  <span>ETA {opt.etaHours}h</span>
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>

                    {portalTicket.quotation.status !== 'approved' &&
                      portalTicket.quotation.status !== 'declined' && (
                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600">
                              {lang === 'en'
                                ? 'Digital E-Signature (Full Name)'
                                : 'Tanda Tangan Digital (Nama Lengkap)'}
                            </label>
                            <input
                              type="text"
                              value={signatureInput}
                              onChange={(e) => setSignatureInput(e.target.value)}
                              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={handleApprovePortalQuote}
                              disabled={!selectedOptionId || !signatureInput.trim()}
                              className="flex-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {lang === 'en' ? 'Approve & E-Sign' : 'Setujui & Tanda Tangan'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                declineQuotation(
                                  portalTicket.id,
                                  portalTicket.quotation?.diagnosticFeeIdr ?? 100000
                                )
                              }
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {lang === 'en' ? 'Decline' : 'Tolak'}
                            </button>
                          </div>
                        </div>
                      )}

                    {portalTicket.quotation.status === 'approved' && (
                      <div className="mt-2.5 rounded bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800">
                        {lang === 'en'
                          ? `Approved via ${portalTicket.quotation.approvedVia ?? 'portal'} (${portalTicket.quotation.selectedOptionId})`
                          : `Disetujui via ${portalTicket.quotation.approvedVia ?? 'portal'} (${portalTicket.quotation.selectedOptionId})`}
                      </div>
                    )}
                  </div>
                )}

                {/* Simulated QRIS Payment */}
                <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <CreditCard className="h-3.5 w-3.5 text-blue-600" />
                      {lang === 'en' ? 'QRIS Instant Payment' : 'Pembayaran Instan QRIS'}
                    </span>
                    {portalTicket.posInvoiceId ? (
                      <Badge variant="green">{portalTicket.posInvoiceId}</Badge>
                    ) : (
                      <Badge variant="neutral">
                        {lang === 'en' ? 'Unpaid' : 'Belum Bayar'}
                      </Badge>
                    )}
                  </div>
                  {!portalTicket.posInvoiceId ? (
                    <button
                      type="button"
                      onClick={handleSimulateQrisPayment}
                      className="mt-2 w-full rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      {lang === 'en' ? 'Simulate QRIS Payment' : 'Simulasikan Bayar QRIS'}
                    </button>
                  ) : (
                    <p className="mt-1 text-xs text-emerald-700">
                      {lang === 'en'
                        ? 'Payment settled via QRIS. Digital receipt issued.'
                        : 'Pembayaran lunas via QRIS. Struk digital diterbitkan.'}
                    </p>
                  )}
                </div>

                {/* Digital Warranty Card */}
                <div className="rounded-lg border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-800 p-3 text-white">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300">
                      <Award className="h-3.5 w-3.5" />
                      {lang === 'en' ? 'Digital Warranty Card' : 'Kartu Garansi Digital'}
                    </span>
                    <span className="font-mono text-[10px] text-slate-300">
                      {portalTicket.qaSignoff?.tamperSealId ?? 'SEAL-PENDING'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-slate-200">
                    IMEI: <span className="font-mono">{portalTicket.device.imei1}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {lang === 'en'
                      ? 'Covers replaced components & workmanship. Tamper seal must remain intact.'
                      : 'Menjamin suku cadang & pengerjaan. Segel garansi harus tetap utuh.'}
                  </div>
                </div>

                {portalFeedback && (
                  <div
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs font-medium text-emerald-800"
                  >
                    {portalFeedback}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right: Notification Outbox (respecting policy.commsChannel) */}
          <div className="space-y-4 lg:col-span-7">
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'en'
                      ? 'Omnichannel Notification Composer'
                      : 'Komposer Notifikasi Omnikanal'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'en'
                      ? `Active policy.commsChannel: ${policy.commsChannel}`
                      : `Kebijakan aktif policy.commsChannel: ${policy.commsChannel}`}
                  </p>
                </div>
                <Badge variant="purple">
                  {policy.commsChannel === 'whatsapp_first'
                    ? 'WhatsApp Business'
                    : policy.commsChannel === 'sms_email_first'
                      ? 'SMS / Email'
                      : 'Manual Receipt'}
                </Badge>
              </div>

              <form onSubmit={handleSendOutbox} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {lang === 'en' ? 'Channel:' : 'Kanal:'}
                  </span>
                  {(['whatsapp', 'sms', 'email'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setOutboxChannel(ch)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                        outboxChannel === ch
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {ch === 'whatsapp' && <MessageSquare className="h-3.5 w-3.5" />}
                      {ch === 'sms' && <Smartphone className="h-3.5 w-3.5" />}
                      {ch === 'email' && <Mail className="h-3.5 w-3.5" />}
                      <span className="uppercase">{ch}</span>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {lang === 'en'
                      ? `Template Message to ${portalTicket.customer.name} (${portalTicket.customer.whatsapp})`
                      : `Pesan Template ke ${portalTicket.customer.name} (${portalTicket.customer.whatsapp})`}
                  </label>
                  <textarea
                    rows={3}
                    value={outboxMessage}
                    onChange={(e) => setOutboxMessage(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setOutboxMessage(
                        buildDefaultMessage(portalTicket, policy.commsChannel, lang)
                      )
                    }
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {lang === 'en' ? 'Reset Policy Template' : 'Reset Template Kebijakan'}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {lang === 'en' ? 'Send Notification' : 'Kirim Notifikasi'}
                  </button>
                </div>
              </form>
            </Card>

            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en' ? 'Notification Outbox Log' : 'Log Outbox Notifikasi'}
                </h3>
                <Badge variant="neutral">{outbox.length}</Badge>
              </div>
              <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {outbox.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            item.channel === 'whatsapp'
                              ? 'green'
                              : item.channel === 'sms'
                                ? 'blue'
                                : 'purple'
                          }
                        >
                          {item.channel.toUpperCase()}
                        </Badge>
                        <span className="font-mono font-semibold text-slate-700">
                          {item.ticketId}
                        </span>
                        <span className="text-slate-500">→ {item.recipient}</span>
                      </div>
                      <Badge variant={item.status === 'sent' ? 'green' : 'amber'}>
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-slate-700">{item.message}</p>
                    <div className="mt-1 text-[11px] text-slate-400">{item.sentAt}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: MAIL-IN REPAIR */}
      {activeTab === 'mail_in' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {mailInOrders.length === 0 ? (
            <EmptyState
              title={lang === 'en' ? 'No Mail-In Orders' : 'Tidak Ada Order Mail-In'}
              description="No mail-in shipments recorded."
            />
          ) : (
            mailInOrders.map((order) => (
              <Card key={order.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="blue">{order.referenceCode}</Badge>
                      <Badge variant="green">{order.status}</Badge>
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {lang === 'en' ? 'Courier:' : 'Kurir:'} {String(order.meta.courier)} •{' '}
                      {lang === 'en' ? 'Resi:' : 'No. Resi:'} {String(order.meta.resi)}
                    </p>
                  </div>
                  <Truck className="h-5 w-5 text-slate-400" />
                </div>

                {/* Mandatory Unboxing Video & Discrepancy Checklist */}
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-2 text-xs font-semibold text-slate-800">
                    {lang === 'en'
                      ? 'Mandatory Inbound Scan & Unboxing Video Checklist'
                      : 'Daftar Periksa Scan Masuk & Video Unboxing Wajib'}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {[
                      {
                        key: 'sealIntact',
                        en: 'Courier security seal intact upon arrival',
                        id: 'Segel keamanan kurir utuh saat tiba',
                      },
                      {
                        key: 'videoRecorded',
                        en: 'Continuous 1080p unboxing video archived',
                        id: 'Video unboxing 1080p tanpa jeda diarsipkan',
                      },
                      {
                        key: 'imeiMatched',
                        en: 'Device IMEI matches customer declaration',
                        id: 'IMEI perangkat sesuai deklarasi pelanggan',
                      },
                      {
                        key: 'noShippingDamage',
                        en: 'Zero transit discrepancy / parcel crush',
                        id: 'Tidak ada selisih isi / kerusakan pengiriman',
                      },
                    ].map((chk) => (
                      <label key={chk.key} className="flex items-center gap-2 text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(unboxingChecks[chk.key])}
                          onChange={(e) =>
                            setUnboxingChecks((prev) => ({
                              ...prev,
                              [chk.key]: e.target.checked,
                            }))
                          }
                        />
                        <span>{lang === 'en' ? chk.en : chk.id}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    'inbound_scanned',
                    'unboxing_video_verified',
                    'in_bench_repair',
                    'return_shipped',
                  ].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateChannelOrderStatus(order.id, st)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        order.status === st
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 3: ON-SITE DISPATCH */}
      {activeTab === 'on_site' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {onSiteOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="blue">{order.referenceCode}</Badge>
                    <Badge variant="amber">{order.status}</Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lang === 'en' ? 'Assigned Tech:' : 'Teknisi:'} {String(order.meta.tech)} •
                    Handover OTP: <span className="font-mono font-semibold">{String(order.meta.otp)}</span>
                  </p>
                </div>
                <MapPin className="h-5 w-5 text-blue-600" />
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 text-xs font-semibold text-slate-800">
                  {lang === 'en'
                    ? 'Mobile Van Inventory & GPS/OTP Handover'
                    : 'Inventaris Van & Serah Terima GPS/OTP'}
                </div>
                <div className="space-y-1.5 text-xs">
                  {Object.keys(vanStockChecked).map((item) => (
                    <label key={item} className="flex items-center gap-2 text-slate-700">
                      <input
                        type="checkbox"
                        checked={vanStockChecked[item]}
                        onChange={(e) =>
                          setVanStockChecked((prev) => ({
                            ...prev,
                            [item]: e.target.checked,
                          }))
                        }
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
                <div className="mt-2 text-[11px] text-slate-500">
                  GPS: -6.225014, 106.809645 (SCBD Jakarta) • OTP Gate: {String(order.meta.otp)}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {['dispatched', 'en_route', 'on_site_repair', 'otp_handover_done'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateChannelOrderStatus(order.id, st)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      order.status === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 4: TRADE-IN & REFURBISHMENT */}
      {activeTab === 'trade_in_refurb' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {refurbOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="purple">{order.referenceCode}</Badge>
                    <Badge variant="green">{order.status}</Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    80-Pt Diagnostic: {String(order.meta.checksPassed)}/80 Passed • Grade{' '}
                    <strong>{String(order.meta.grade)}</strong> •{' '}
                    {formatIdr(Number(order.meta.buybackIdr ?? 0))}
                  </p>
                </div>
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              </div>

              {/* NIST SP 800-88 Wipe Certificate Preview */}
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-900">
                    NIST SP 800-88 Wipe Certificate: {String(order.meta.nist80088Cert)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNistCertModal(order)}
                    className="font-semibold text-emerald-700 underline"
                  >
                    {lang === 'en' ? 'Preview Certificate' : 'Pratinjau Sertifikat'}
                  </button>
                </div>
                <p className="mt-1 text-emerald-800">
                  {lang === 'en'
                    ? 'Cryptographic Erase + Verification Pass completed. Zero PII residual.'
                    : 'Cryptographic Erase + Verifikasi selesai. Nol sisa data PII.'}
                </p>
              </div>

              {/* Routing Decision */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <span className="font-medium text-slate-700">
                  {lang === 'en' ? 'Disposition Route:' : 'Rute Disposisi:'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRefurbRoute('retail_sku')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      refurbRoute === 'retail_sku'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {lang === 'en' ? 'Refurbish Retail SKU' : 'SKU Ritel Refurbish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRefurbRoute('donor_harvest')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      refurbRoute === 'donor_harvest'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    {lang === 'en' ? 'Donor Part Harvesting' : 'Panen Suku Cadang Donor'}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  '80pt_checked',
                  'wiped_certified',
                  'refurb_retail_listed',
                  'donor_harvested',
                ].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateChannelOrderStatus(order.id, st)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      order.status === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 5: B2B FLEET & INSURANCE */}
      {activeTab === 'b2b_batch' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {b2bOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="blue">{order.referenceCode}</Badge>
                    <Badge variant="amber">{order.status}</Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {String(order.meta.org)} • {String(order.meta.units)} units •{' '}
                    {String(order.meta.invoiceTerms)} •{' '}
                    <strong>{formatIdr(Number(order.meta.totalIdr ?? 0))}</strong>
                  </p>
                </div>
                <Building2 className="h-5 w-5 text-slate-400" />
              </div>

              <div className="mt-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-800">
                    {lang === 'en'
                      ? 'NET-30 Consolidated Invoice & Evidence Pack'
                      : 'Faktur Konsolidasi NET-30 & Paket Bukti'}
                  </div>
                  <div className="text-slate-500">
                    {lang === 'en'
                      ? 'Includes IMEI manifest, before/after QC logs, and tax invoice.'
                      : 'Mencakup manifes IMEI, log QC sebelum/sesudah, dan faktur pajak.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowB2bPackModal(order)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  <FileText className="h-3.5 w-3.5" />
                  PDF Preview
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {['batch_received', 'in_progress', 'net30_invoiced', 'settled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateChannelOrderStatus(order.id, st)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      order.status === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* TAB 6: LOANER DEVICES & L3/L4 OUTSOURCE */}
      {activeTab === 'loaner_outsource' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Loaner Devices */}
          {loanerOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="purple">{order.referenceCode}</Badge>
                    <Badge variant={order.status === 'returned' ? 'green' : 'amber'}>
                      {order.status}
                    </Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    IMEI: <span className="font-mono">{String(order.meta.imei)}</span> •{' '}
                    {lang === 'en' ? 'Linked Ticket:' : 'Tiket Terkait:'}{' '}
                    {order.linkedTicketId ?? '-'}
                  </p>
                </div>
                <Laptop className="h-5 w-5 text-purple-600" />
              </div>

              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  {lang === 'en' ? 'Loaner Return Gate' : 'Gerbang Pengembalian Pinjaman'}
                </div>
                <p className="mt-0.5">
                  {order.status === 'returned'
                    ? lang === 'en'
                      ? 'Loaner device returned & wiped. Customer handover unlocked.'
                      : 'Unit pinjaman dikembalikan & dihapus data. Serah terima dibuka.'
                    : lang === 'en'
                      ? 'Customer must return courtesy loaner before final repaired device handover.'
                      : 'Pelanggan wajib mengembalikan unit pinjaman sebelum serah terima unit utama.'}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {['checked_out', 'return_pending', 'returned'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateChannelOrderStatus(order.id, st)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      order.status === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Card>
          ))}

          {/* L3/L4 Outsource Tracker */}
          {outsourceOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="blue">{order.referenceCode}</Badge>
                    <Badge variant={order.status === 'returned_from_vendor' ? 'green' : 'amber'}>
                      {order.status}
                    </Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lang === 'en' ? 'Vendor:' : 'Vendor:'} {String(order.meta.vendor)} • SLA:{' '}
                    {String(order.meta.slaHours)}h •{' '}
                    {formatIdr(Number(order.meta.costIdr ?? 0))}
                  </p>
                </div>
                <PackageCheck className="h-5 w-5 text-blue-600" />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {['dispatched_to_vendor', 'at_vendor', 'returned_from_vendor'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateChannelOrderStatus(order.id, st)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      order.status === st
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* NIST SP 800-88 Certificate Modal */}
      <Modal
        open={Boolean(showNistCertModal)}
        onClose={() => setShowNistCertModal(null)}
        title="NIST SP 800-88 Rev. 1 Media Sanitization Certificate"
        footer={
          <button
            type="button"
            onClick={() => setShowNistCertModal(null)}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            {lang === 'en' ? 'Close' : 'Tutup'}
          </button>
        }
      >
        {showNistCertModal && (
          <div className="space-y-3 text-xs text-slate-700">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <div className="font-bold text-emerald-900">
                Certificate ID: {String(showNistCertModal.meta.nist80088Cert)}
              </div>
              <div className="mt-1">Order: {showNistCertModal.title}</div>
              <div>Method: Cryptographic Erase + NVMe/UFS Block Verification</div>
              <div>Result: PASS (0 residual user partitions)</div>
            </div>
          </div>
        )}
      </Modal>

      {/* B2B Evidence Pack PDF Modal */}
      <Modal
        open={Boolean(showB2bPackModal)}
        onClose={() => setShowB2bPackModal(null)}
        title="B2B Consolidated NET-30 Invoice & Evidence Pack"
        footer={
          <button
            type="button"
            onClick={() => setShowB2bPackModal(null)}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
          >
            {lang === 'en' ? 'Close' : 'Tutup'}
          </button>
        }
      >
        {showB2bPackModal && (
          <div className="space-y-2 text-xs text-slate-700">
            <div className="font-semibold text-slate-900">{showB2bPackModal.title}</div>
            <div>Organization: {String(showB2bPackModal.meta.org)}</div>
            <div>Terms: {String(showB2bPackModal.meta.invoiceTerms)}</div>
            <div>
              Total Consolidated: {formatIdr(Number(showB2bPackModal.meta.totalIdr ?? 0))}
            </div>
            <div className="rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px]">
              [PDF MANIFEST] 12x IMEI Intake Photos • 12x QC Sign-offs • PPN 11% Tax Invoice Ready
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'channels',
  order: 8,
  titleEn: 'Extended Channels & Portal',
  titleId: 'Kanal Lanjutan & Portal Pelanggan',
  shortTitleEn: 'Channels',
  shortTitleId: 'Kanal',
  iconName: 'Smartphone',
  Component: ChannelsModule,
};
