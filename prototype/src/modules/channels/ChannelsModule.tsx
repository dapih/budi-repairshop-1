import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Laptop,
  Mail,
  MapPin,
  MessageSquare,
  PackageCheck,
  Plus,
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
  Button,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormSheet,
  Modal,
  RoleGateBanner,
  SectionHeader,
  Select,
  Toast,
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

type ChannelOrderType = ChannelOrder['type'];

const DEFAULT_STATUS_BY_TYPE: Record<ChannelOrderType, string> = {
  mail_in: 'inbound_scanned',
  on_site: 'dispatched',
  trade_in_refurb: '80pt_checked',
  b2b_batch: 'batch_received',
  loaner: 'checked_out',
  outsource: 'dispatched_to_vendor',
};

const STATUS_OPTIONS_BY_TYPE: Record<ChannelOrderType, string[]> = {
  mail_in: ['inbound_scanned', 'unboxing_video_verified', 'in_bench_repair', 'return_shipped'],
  on_site: ['dispatched', 'en_route', 'on_site_repair', 'otp_handover_done'],
  trade_in_refurb: ['80pt_checked', 'wiped_certified', 'refurb_retail_listed', 'donor_harvested'],
  b2b_batch: ['batch_received', 'in_progress', 'net30_invoiced', 'settled'],
  loaner: ['checked_out', 'return_pending', 'returned'],
  outsource: ['dispatched_to_vendor', 'at_vendor', 'returned_from_vendor'],
};

const CHANNEL_STATUS_LABELS: Record<string, { en: string; id: string }> = {
  inbound_scanned: { en: 'Inbound Scanned', id: 'Scan Paket Masuk' },
  unboxing_video_verified: { en: 'Unboxing Verified', id: 'Video Unboxing Terverifikasi' },
  in_bench_repair: { en: 'In Repair', id: 'Sedang Diperbaiki' },
  return_shipped: { en: 'Return Shipped', id: 'Dikirim Kembali' },
  dispatched: { en: 'Dispatched', id: 'Dikirim' },
  en_route: { en: 'En Route', id: 'Dalam Perjalanan' },
  on_site_repair: { en: 'Repairing On-Site', id: 'Perbaikan di Lokasi' },
  otp_handover_done: { en: 'Handed Over (OTP)', id: 'Diserahkan (OTP)' },
  '80pt_checked': { en: '80-Point Checked', id: 'Cek 80 Poin Selesai' },
  wiped_certified: { en: 'NIST Wiped & Certified', id: 'Data Dihapus (NIST)' },
  refurb_retail_listed: { en: 'Listed for Retail', id: 'Siap Jual Ritel' },
  donor_harvested: { en: 'Donor Harvested', id: 'Unit Kanibal' },
  batch_received: { en: 'Batch Received', id: 'Batch Diterima' },
  in_progress: { en: 'In Progress', id: 'Sedang Diproses' },
  net30_invoiced: { en: 'NET-30 Invoiced', id: 'Faktur NET-30 Terbit' },
  settled: { en: 'Settled', id: 'Lunas' },
  checked_out: { en: 'Checked Out', id: 'Dipinjamkan' },
  return_pending: { en: 'Return Pending', id: 'Menunggu Pengembalian' },
  returned: { en: 'Returned', id: 'Dikembalikan' },
  dispatched_to_vendor: { en: 'Sent to Vendor', id: 'Dikirim ke Vendor' },
  at_vendor: { en: 'At Vendor Lab', id: 'Di Lab Vendor' },
  returned_from_vendor: { en: 'Returned from Vendor', id: 'Kembali dari Vendor' },
};

function formatChannelStatus(status: string, lang: 'en' | 'id'): string {
  return CHANNEL_STATUS_LABELS[status]?.[lang] ?? status;
}

const CHANNEL_TYPE_LABELS: Record<ChannelOrderType, { en: string; id: string }> = {
  mail_in: { en: 'Mail-In Repair', id: 'Servis Kirim (Mail-In)' },
  on_site: { en: 'On-Site Dispatch', id: 'Kunjungan Teknisi (On-Site)' },
  trade_in_refurb: { en: 'Trade-In & Refurb', id: 'Tukar Tambah & Refurb' },
  b2b_batch: { en: 'B2B Fleet & Insurance', id: 'Armada B2B & Asuransi' },
  loaner: { en: 'Loaner Unit', id: 'Unit Pinjaman (Loaner)' },
  outsource: { en: 'L3/L4 Outsource', id: 'Outsource L3/L4' },
};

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
    branchId,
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
    createChannelOrder,
    updateChannelOrder,
    archiveChannelOrder,
    updateChannelOrderStatus,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<ChannelTab>('portal');
  const [showArchived, setShowArchived] = useState(false);

  // Channel Order CRUD modal states
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [createType, setCreateType] = useState<ChannelOrderType>('mail_in');
  const [createRef, setCreateRef] = useState('');
  const [createTitle, setCreateTitle] = useState('');
  const [createStatus, setCreateStatus] = useState('inbound_scanned');
  const [createLinkedTicket, setCreateLinkedTicket] = useState('');
  const [createMetaField1, setCreateMetaField1] = useState('');
  const [createMetaField2, setCreateMetaField2] = useState('');
  const [createErr, setCreateErr] = useState('');

  const [editingOrder, setEditingOrder] = useState<ChannelOrder | null>(null);
  const [editRef, setEditRef] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editErr, setEditErr] = useState('');

  const [archivingOrder, setArchivingOrder] = useState<ChannelOrder | null>(null);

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

  // Per-order channel helper readers (stored in order.meta instead of shared component state)
  const [channelWarning, setChannelWarning] = useState<Record<string, string>>({});
  const [declineQuoteConfirmOpen, setDeclineQuoteConfirmOpen] = useState(false);
  const [showNistCertModal, setShowNistCertModal] = useState<ChannelOrder | null>(null);
  const [showB2bPackModal, setShowB2bPackModal] = useState<ChannelOrder | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const getOrderUnboxingChecks = (order: ChannelOrder): Record<string, boolean> => {
    const raw = order.meta.unboxingChecksJson;
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as Record<string, boolean>;
      } catch {
        // fallback below
      }
    }
    return {
      sealIntact: order.meta.unboxingVideoOk !== false,
      videoRecorded: order.meta.unboxingVideoOk !== false,
      imeiMatched: true,
      noShippingDamage: true,
    };
  };

  const toggleOrderUnboxingCheck = (order: ChannelOrder, key: string, checked: boolean) => {
    const current = getOrderUnboxingChecks(order);
    const next = { ...current, [key]: checked };
    const allChecked = Object.values(next).every(Boolean);
    updateChannelOrder(order.id, {
      meta: {
        unboxingChecksJson: JSON.stringify(next),
        unboxingVideoOk: allChecked,
      },
    });
    if (allChecked) {
      setChannelWarning((prev) => ({ ...prev, [order.id]: '' }));
    }
  };

  const getOrderVanStock = (order: ChannelOrder): Record<string, boolean> => {
    const raw = order.meta.vanStockJson;
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as Record<string, boolean>;
      } catch {
        // fallback below
      }
    }
    return {
      'SKU-IP15-BAT': order.meta.vanStockVerified !== false,
      'Adhesive Pre-cut': true,
      'ESD Mat & Driver': true,
    };
  };

  const toggleOrderVanStock = (order: ChannelOrder, item: string, checked: boolean) => {
    const current = getOrderVanStock(order);
    const next = { ...current, [item]: checked };
    updateChannelOrder(order.id, {
      meta: {
        vanStockJson: JSON.stringify(next),
        vanStockVerified: Object.values(next).every(Boolean),
      },
    });
  };

  const getOrderRefurbRoute = (order: ChannelOrder): 'retail_sku' | 'donor_harvest' =>
    order.meta.refurbRoute === 'donor_harvest' ? 'donor_harvest' : 'retail_sku';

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

  const openCreateOrderModal = (presetType?: ChannelOrderType) => {
    const defaultType: ChannelOrderType =
      presetType ??
      (activeTab === 'portal'
        ? 'mail_in'
        : activeTab === 'loaner_outsource'
          ? 'loaner'
          : activeTab);
    setCreateType(defaultType);
    setCreateRef('');
    setCreateTitle('');
    setCreateStatus(DEFAULT_STATUS_BY_TYPE[defaultType]);
    setCreateLinkedTicket('');
    setCreateMetaField1('');
    setCreateMetaField2('');
    setCreateErr('');
    setCreateOrderOpen(true);
  };

  const handleCreateOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createRef.trim() || !createTitle.trim()) {
      setCreateErr('Reference code and order title are required.');
      return;
    }
    const ref = createRef.trim();
    const meta: Record<string, string | number | boolean> =
      createType === 'mail_in'
        ? { courier: createMetaField1.trim() || 'JNE YES', resi: createMetaField2.trim() || ref, unboxingVideoOk: true }
        : createType === 'on_site'
          ? { tech: createMetaField1.trim() || 'Andi (L2)', otp: createMetaField2.trim() || '4821', vanStockVerified: true }
          : createType === 'trade_in_refurb'
            ? {
                checksPassed: 80,
                grade: createMetaField1.trim() || 'A',
                nist80088Cert: createMetaField2.trim() || `CERT-NIST-${Date.now().toString().slice(-4)}`,
                buybackIdr: 3500000,
              }
            : createType === 'b2b_batch'
              ? {
                  org: createMetaField1.trim() || 'PT Partner Fleet',
                  units: Number(createMetaField2) || 5,
                  invoiceTerms: 'NET-30',
                  totalIdr: 4500000,
                }
              : createType === 'loaner'
                ? { imei: createMetaField1.trim() || '351112223339999', returned: false, depositIdr: 0 }
                : {
                    vendor: createMetaField1.trim() || 'Bandung MicroLab L4',
                    slaHours: Number(createMetaField2) || 48,
                    costIdr: 1200000,
                  };

    createChannelOrder({
      type: createType,
      referenceCode: ref,
      title: createTitle.trim(),
      status: createStatus.trim() || DEFAULT_STATUS_BY_TYPE[createType],
      branchId,
      linkedTicketId: createLinkedTicket.trim() || undefined,
      meta,
    });
    setCreateOrderOpen(false);
    setToastMessage(
      lang === 'en'
        ? `Created channel order ${ref}.`
        : `Order kanal ${ref} dibuat.`
    );
    setActiveTab(
      createType === 'loaner' || createType === 'outsource' ? 'loaner_outsource' : createType
    );
  };

  const openEditOrderModal = (order: ChannelOrder) => {
    setEditingOrder(order);
    setEditRef(order.referenceCode);
    setEditTitle(order.title);
    setEditStatus(order.status);
    setEditErr('');
  };

  const handleEditOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    if (!editRef.trim() || !editTitle.trim()) {
      setEditErr('Reference code and title are required.');
      return;
    }
    updateChannelOrder(editingOrder.id, {
      referenceCode: editRef.trim(),
      title: editTitle.trim(),
      status: editStatus.trim() || editingOrder.status,
    });
    setToastMessage(
      lang === 'en'
        ? `Updated ${editRef.trim()}.`
        : `Order ${editRef.trim()} diperbarui.`
    );
    setEditingOrder(null);
  };

  const renderOrderCrudActions = (order: ChannelOrder) => (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
      <button
        type="button"
        onClick={() => openEditOrderModal(order)}
        aria-label={`Edit ${order.referenceCode}`}
        className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        <Edit3 className="h-3.5 w-3.5" />
        {lang === 'en' ? 'Edit' : 'Ubah'}
      </button>
      {!order.archivedAt && (
        <button
          type="button"
          onClick={() => setArchivingOrder(order)}
          aria-label={`Archive ${order.referenceCode}`}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          <Archive className="h-3.5 w-3.5" />
          {lang === 'en' ? 'Archive' : 'Arsipkan'}
        </button>
      )}
    </div>
  );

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

  const archivedCount = channelOrders.filter((o) => Boolean(o.archivedAt)).length;
  const visibleChannelOrders = showArchived
    ? channelOrders
    : channelOrders.filter((o) => !o.archivedAt);

  const mailInOrders = visibleChannelOrders.filter((o) => o.type === 'mail_in');
  const onSiteOrders = visibleChannelOrders.filter((o) => o.type === 'on_site');
  const refurbOrders = visibleChannelOrders.filter((o) => o.type === 'trade_in_refurb');
  const b2bOrders = visibleChannelOrders.filter((o) => o.type === 'b2b_batch');
  const loanerOrders = visibleChannelOrders.filter((o) => o.type === 'loaner');
  const outsourceOrders = visibleChannelOrders.filter((o) => o.type === 'outsource');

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
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="blue">
              {lang === 'en' ? 'Comms Policy:' : 'Kebijakan Kanal:'} {policy.commsChannel}
            </Badge>
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-medium ${
                showArchived
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {showArchived
                ? lang === 'en'
                  ? `Hide Archived (${archivedCount})`
                  : `Sembunyikan Arsip (${archivedCount})`
                : lang === 'en'
                  ? `Show Archived (${archivedCount})`
                  : `Tampilkan Arsip (${archivedCount})`}
            </button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => openCreateOrderModal()}
            >
              <Plus className="h-3.5 w-3.5" />
              {lang === 'en' ? 'New Channel Order' : 'Order Kanal Baru'}
            </Button>
          </div>
        }
      />

      {/* Sub-navigation tabs (horizontally scrollable pill bar on mobile) */}
      <div className="flex gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-1">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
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
            <Card className="mx-auto w-full max-w-sm overflow-hidden border-2 border-slate-800 bg-slate-900 p-3">
              {/* Mobile Top Notch / Selector */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Smartphone className="h-3.5 w-3.5 text-blue-400" />
                  {lang === 'en' ? 'Customer Portal Preview' : 'Pratinjau Portal Pelanggan'}
                </span>
                <select
                  aria-label={lang === 'en' ? 'Portal Ticket' : 'Tiket Portal'}
                  value={portalTicket.id}
                  onChange={(e) => handlePortalTicketChange(e.target.value)}
                  className="min-h-[36px] max-w-full rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-white"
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
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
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
                      <div className="flex flex-wrap items-center justify-between gap-2">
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
                              className="mt-1 min-h-[40px] w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                            />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={handleApprovePortalQuote}
                              disabled={!selectedOptionId || !signatureInput.trim()}
                              className="min-h-[40px] flex-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                            >
                              {lang === 'en' ? 'Approve & E-Sign' : 'Setujui & Tanda Tangan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeclineQuoteConfirmOpen(true)}
                              className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
                      className="mt-2 min-h-[40px] w-full rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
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
                      className={`inline-flex min-h-[40px] items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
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

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setOutboxMessage(
                        buildDefaultMessage(portalTicket, policy.commsChannel, lang)
                      )
                    }
                    className="min-h-[40px] text-xs font-medium text-blue-600 hover:underline"
                  >
                    {lang === 'en' ? 'Reset Policy Template' : 'Reset Template Kebijakan'}
                  </button>
                  <button
                    type="submit"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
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
                      <div className="flex flex-wrap items-center gap-2">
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
              action={
                <button
                  type="button"
                  onClick={() => openCreateOrderModal('mail_in')}
                  className="min-h-[40px] rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  {lang === 'en' ? 'Create Mail-In Order' : 'Buat Order Mail-In'}
                </button>
              }
            />
          ) : (
            mailInOrders.map((order) => (
              <Card key={order.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="indigo">{order.referenceCode}</Badge>
                      <Badge variant="green">{formatChannelStatus(order.status, lang)}</Badge>
                      {order.archivedAt && <Badge variant="red">Archived</Badge>}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {lang === 'en' ? 'Courier:' : 'Kurir:'} {String(order.meta.courier ?? '-')} •{' '}
                      {lang === 'en' ? 'Resi:' : 'No. Resi:'} {String(order.meta.resi ?? order.referenceCode)}
                    </p>
                    {order.archiveReason && (
                      <p className="mt-1 text-xs text-red-600">Archive reason: {order.archiveReason}</p>
                    )}
                  </div>
                  <Truck className="h-5 w-5 shrink-0 text-slate-400" />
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
                    ].map((chk) => {
                      const orderChecks = getOrderUnboxingChecks(order);
                      return (
                        <label key={chk.key} className="flex items-center gap-2 text-slate-700">
                          <input
                            type="checkbox"
                            checked={Boolean(orderChecks[chk.key])}
                            onChange={(e) =>
                              toggleOrderUnboxingCheck(order, chk.key, e.target.checked)
                            }
                          />
                          <span>{lang === 'en' ? chk.en : chk.id}</span>
                        </label>
                      );
                    })}
                  </div>
                  {channelWarning[order.id] && (
                    <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
                      {channelWarning[order.id]}
                    </p>
                  )}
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
                      onClick={() => {
                        if (st === 'unboxing_video_verified') {
                          const checks = getOrderUnboxingChecks(order);
                          if (!Object.values(checks).every(Boolean)) {
                            setChannelWarning((prev) => ({
                              ...prev,
                              [order.id]:
                                lang === 'en'
                                  ? 'Complete all 4 mandatory unboxing checks before verifying.'
                                  : 'Lengkapi 4 pemeriksaan unboxing wajib sebelum verifikasi.',
                            }));
                            return;
                          }
                        }
                        setChannelWarning((prev) => ({ ...prev, [order.id]: '' }));
                        updateChannelOrderStatus(order.id, st);
                      }}
                      className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                        order.status === st
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatChannelStatus(st, lang)}
                    </button>
                  ))}
                </div>

                {renderOrderCrudActions(order)}
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 3: ON-SITE DISPATCH */}
      {activeTab === 'on_site' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {onSiteOrders.length === 0 ? (
            <EmptyState
              title={lang === 'en' ? 'No On-Site Dispatches' : 'Tidak Ada Kunjungan Teknisi'}
              description="No on-site dispatch orders recorded."
              action={
                <button
                  type="button"
                  onClick={() => openCreateOrderModal('on_site')}
                  className="min-h-[40px] rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  {lang === 'en' ? 'Create On-Site Dispatch' : 'Buat Kunjungan Teknisi'}
                </button>
              }
            />
          ) : (
            onSiteOrders.map((order) => (
              <Card key={order.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="indigo">{order.referenceCode}</Badge>
                      <Badge variant="amber">{formatChannelStatus(order.status, lang)}</Badge>
                      {order.archivedAt && <Badge variant="red">Archived</Badge>}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {lang === 'en' ? 'Assigned Tech:' : 'Teknisi:'} {String(order.meta.tech ?? '-')} •
                      Handover OTP: <span className="font-mono font-semibold">{String(order.meta.otp ?? '-')}</span>
                    </p>
                  </div>
                  <MapPin className="h-5 w-5 shrink-0 text-blue-600" />
                </div>

                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="mb-2 text-xs font-semibold text-slate-800">
                    {lang === 'en'
                      ? 'Mobile Van Inventory & GPS/OTP Handover'
                      : 'Inventaris Van & Serah Terima GPS/OTP'}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {Object.entries(getOrderVanStock(order)).map(([item, checked]) => (
                      <label key={item} className="flex items-center gap-2 text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(checked)}
                          onChange={(e) => toggleOrderVanStock(order, item, e.target.checked)}
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500">
                    GPS: -6.225014, 106.809645 (SCBD Jakarta) • OTP Gate: {String(order.meta.otp ?? '-')}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {['dispatched', 'en_route', 'on_site_repair', 'otp_handover_done'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateChannelOrderStatus(order.id, st)}
                      className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                        order.status === st
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatChannelStatus(st, lang)}
                    </button>
                  ))}
                </div>

                {renderOrderCrudActions(order)}
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 4: TRADE-IN & REFURBISHMENT */}
      {activeTab === 'trade_in_refurb' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {refurbOrders.length === 0 ? (
            <EmptyState
              title={lang === 'en' ? 'No Trade-In Orders' : 'Tidak Ada Order Trade-In'}
              description="No trade-in or refurbish units recorded."
              action={
                <button
                  type="button"
                  onClick={() => openCreateOrderModal('trade_in_refurb')}
                  className="min-h-[40px] rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  {lang === 'en' ? 'Create Trade-In Order' : 'Buat Order Trade-In'}
                </button>
              }
            />
          ) : (
            refurbOrders.map((order) => (
              <Card key={order.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="purple">{order.referenceCode}</Badge>
                      <Badge variant="green">{formatChannelStatus(order.status, lang)}</Badge>
                      {order.archivedAt && <Badge variant="red">Archived</Badge>}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      80-Pt Diagnostic: {String(order.meta.checksPassed ?? 80)}/80 Passed • Grade{' '}
                      <strong>{String(order.meta.grade ?? 'A')}</strong> •{' '}
                      {formatIdr(Number(order.meta.buybackIdr ?? 0))}
                    </p>
                  </div>
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
                </div>

                {/* NIST SP 800-88 Wipe Certificate Preview */}
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-900">
                      NIST SP 800-88 Wipe Certificate: {String(order.meta.nist80088Cert ?? 'PENDING')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNistCertModal(order)}
                      className="min-h-[40px] font-semibold text-emerald-700 underline"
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
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateChannelOrder(order.id, { meta: { refurbRoute: 'retail_sku' } })
                      }
                      className={`min-h-[40px] rounded px-2.5 py-1.5 font-medium ${
                        getOrderRefurbRoute(order) === 'retail_sku'
                          ? 'bg-indigo-700 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {lang === 'en' ? 'Refurbish Retail SKU' : 'SKU Ritel Refurbish'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateChannelOrder(order.id, { meta: { refurbRoute: 'donor_harvest' } })
                      }
                      className={`min-h-[40px] rounded px-2.5 py-1.5 font-medium ${
                        getOrderRefurbRoute(order) === 'donor_harvest'
                          ? 'bg-amber-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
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
                      className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                        order.status === st
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatChannelStatus(st, lang)}
                    </button>
                  ))}
                </div>

                {renderOrderCrudActions(order)}
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 5: B2B FLEET & INSURANCE */}
      {activeTab === 'b2b_batch' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {b2bOrders.length === 0 ? (
            <EmptyState
              title={lang === 'en' ? 'No B2B Fleet Orders' : 'Tidak Ada Order B2B'}
              description="No B2B fleet batches recorded."
              action={
                <button
                  type="button"
                  onClick={() => openCreateOrderModal('b2b_batch')}
                  className="min-h-[40px] rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  {lang === 'en' ? 'Create B2B Batch' : 'Buat Batch B2B'}
                </button>
              }
            />
          ) : (
            b2bOrders.map((order) => (
              <Card key={order.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="indigo">{order.referenceCode}</Badge>
                      <Badge variant="amber">{formatChannelStatus(order.status, lang)}</Badge>
                      {order.archivedAt && <Badge variant="red">Archived</Badge>}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {String(order.meta.org ?? '-')} • {String(order.meta.units ?? 1)} units •{' '}
                      {String(order.meta.invoiceTerms ?? 'NET-30')} •{' '}
                      <strong>{formatIdr(Number(order.meta.totalIdr ?? 0))}</strong>
                    </p>
                  </div>
                  <Building2 className="h-5 w-5 shrink-0 text-slate-400" />
                </div>

                <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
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
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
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
                      className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                        order.status === st
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatChannelStatus(st, lang)}
                    </button>
                  ))}
                </div>

                {renderOrderCrudActions(order)}
              </Card>
            ))
          )}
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
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="purple">{order.referenceCode}</Badge>
                    <Badge variant={order.status === 'returned' ? 'green' : 'amber'}>
                      {formatChannelStatus(order.status, lang)}
                    </Badge>
                    {order.archivedAt && <Badge variant="red">Archived</Badge>}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    IMEI: <span className="font-mono">{String(order.meta.imei ?? '-')}</span> •{' '}
                    {lang === 'en' ? 'Linked Ticket:' : 'Tiket Terkait:'}{' '}
                    {order.linkedTicketId ?? '-'}
                  </p>
                </div>
                <Laptop className="h-5 w-5 shrink-0 text-purple-600" />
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
                    className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                      order.status === st
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {formatChannelStatus(st, lang)}
                  </button>
                ))}
              </div>

              {renderOrderCrudActions(order)}
            </Card>
          ))}

          {/* L3/L4 Outsource Tracker */}
          {outsourceOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">{order.referenceCode}</Badge>
                    <Badge variant={order.status === 'returned_from_vendor' ? 'green' : 'amber'}>
                      {formatChannelStatus(order.status, lang)}
                    </Badge>
                    {order.archivedAt && <Badge variant="red">Archived</Badge>}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{order.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lang === 'en' ? 'Vendor:' : 'Vendor:'} {String(order.meta.vendor ?? '-')} • SLA:{' '}
                    {String(order.meta.slaHours ?? 48)}h •{' '}
                    {formatIdr(Number(order.meta.costIdr ?? 0))}
                  </p>
                </div>
                <PackageCheck className="h-5 w-5 shrink-0 text-blue-600" />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {['dispatched_to_vendor', 'at_vendor', 'returned_from_vendor'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateChannelOrderStatus(order.id, st)}
                    className={`min-h-[40px] rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                      order.status === st
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {formatChannelStatus(st, lang)}
                  </button>
                ))}
              </div>

              {renderOrderCrudActions(order)}
            </Card>
          ))}
        </div>
      )}

      {/* Create Channel Order FormSheet */}
      <FormSheet
        open={createOrderOpen}
        onClose={() => setCreateOrderOpen(false)}
        title={lang === 'en' ? 'Create Channel Order' : 'Buat Order Kanal Baru'}
        subtitle={
          lang === 'en'
            ? 'Mail-In, On-Site, Trade-In, B2B Fleet, Loaner, or Outsource order'
            : 'Order Mail-In, On-Site, Trade-In, Armada B2B, Loaner, atau Outsource'
        }
        onSubmit={handleCreateOrderSubmit}
        submitLabel={lang === 'en' ? 'Create Order' : 'Buat Order'}
      >
        {createErr && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {createErr}
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Channel Type
          </label>
          <select
            aria-label="Channel order type"
            value={createType}
            onChange={(e) => {
              const nextType = e.target.value as ChannelOrderType;
              setCreateType(nextType);
              setCreateStatus(DEFAULT_STATUS_BY_TYPE[nextType]);
            }}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {(Object.keys(CHANNEL_TYPE_LABELS) as ChannelOrderType[]).map((t) => (
              <option key={t} value={t}>
                {CHANNEL_TYPE_LABELS[t][lang]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Reference Code
            </label>
            <input
              type="text"
              value={createRef}
              onChange={(e) => setCreateRef(e.target.value)}
              placeholder="e.g. JNE-991002"
              aria-label="Order reference code"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Initial Status
            </label>
            <Select
              value={createStatus}
              onChange={(e) => setCreateStatus(e.target.value)}
              aria-label="Order initial status"
            >
              {STATUS_OPTIONS_BY_TYPE[createType].map((st) => (
                <option key={st} value={st}>
                  {formatChannelStatus(st, lang)}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Order Title
          </label>
          <input
            type="text"
            value={createTitle}
            onChange={(e) => setCreateTitle(e.target.value)}
            placeholder="e.g. Mail-In: iPhone 15 Pro (Bandung -> JKT Pusat)"
            aria-label="Order title"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {createType === 'mail_in'
                ? 'Courier'
                : createType === 'on_site'
                  ? 'Assigned Tech'
                  : createType === 'trade_in_refurb'
                    ? 'Grade'
                    : createType === 'b2b_batch'
                      ? 'Organization'
                      : createType === 'loaner'
                        ? 'Loaner IMEI'
                        : 'Vendor Name'}
            </label>
            <input
              type="text"
              value={createMetaField1}
              onChange={(e) => setCreateMetaField1(e.target.value)}
              aria-label="Order detail primary"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="create-channel-meta2"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {createType === 'mail_in'
                ? 'Tracking / Resi'
                : createType === 'on_site'
                  ? 'Handover OTP'
                  : createType === 'trade_in_refurb'
                    ? 'NIST Wipe Cert ID'
                    : createType === 'b2b_batch'
                      ? 'Device Unit Count'
                      : createType === 'loaner'
                        ? 'Deposit Note'
                        : 'SLA Hours'}
            </label>
            <input
              id="create-channel-meta2"
              type="text"
              value={createMetaField2}
              onChange={(e) => setCreateMetaField2(e.target.value)}
              aria-label="Order detail secondary"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Linked Ticket (Optional)
            </label>
            <select
              aria-label="Linked ticket"
              value={createLinkedTicket}
              onChange={(e) => setCreateLinkedTicket(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">None</option>
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.device.model}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FormSheet>

      <ConfirmActionModal
        open={declineQuoteConfirmOpen}
        onClose={() => setDeclineQuoteConfirmOpen(false)}
        title={lang === 'en' ? 'Decline Repair Quotation?' : 'Tolak Penawaran Perbaikan?'}
        description={
          lang === 'en'
            ? `Declining this quotation will assess the diagnostic fee (${formatIdr(
                portalTicket?.quotation?.diagnosticFeeIdr ?? 100000
              )}) and mark the device ready for pickup.`
            : `Menolak penawaran ini akan mengenakan biaya diagnosis (${formatIdr(
                portalTicket?.quotation?.diagnosticFeeIdr ?? 100000
              )}) dan menandai perangkat siap diambil.`
        }
        confirmLabel={lang === 'en' ? 'Confirm Decline' : 'Konfirmasi Tolak'}
        requireReason={true}
        onConfirm={() => {
          if (!portalTicket) return;
          declineQuotation(
            portalTicket.id,
            portalTicket.quotation?.diagnosticFeeIdr ?? 100000
          );
        }}
      />

      {/* Edit Channel Order FormSheet */}
      <FormSheet
        open={Boolean(editingOrder)}
        onClose={() => setEditingOrder(null)}
        title={lang === 'en' ? 'Edit Channel Order' : 'Ubah Order Kanal'}
        subtitle={editingOrder ? `${editingOrder.id} (${editingOrder.type})` : ''}
        onSubmit={handleEditOrderSubmit}
        submitLabel={lang === 'en' ? 'Save Changes' : 'Simpan Perubahan'}
      >
        {editErr && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {editErr}
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Reference Code
          </label>
          <input
            type="text"
            value={editRef}
            onChange={(e) => setEditRef(e.target.value)}
            aria-label="Edit reference code"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Order Title
          </label>
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            aria-label="Edit order title"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Status
          </label>
          <Select
            value={editStatus}
            onChange={(e) => setEditStatus(e.target.value)}
            aria-label="Edit order status"
          >
            {(editingOrder
              ? STATUS_OPTIONS_BY_TYPE[editingOrder.type]
              : [editStatus]
            ).map((st) => (
              <option key={st} value={st}>
                {formatChannelStatus(st, lang)}
              </option>
            ))}
          </Select>
        </div>
      </FormSheet>

      {/* Archive Channel Order ConfirmActionModal */}
      <ConfirmActionModal
        open={Boolean(archivingOrder)}
        onClose={() => setArchivingOrder(null)}
        title={lang === 'en' ? 'Archive Channel Order' : 'Arsipkan Order Kanal'}
        description={
          archivingOrder
            ? `Archive ${archivingOrder.referenceCode} (${archivingOrder.title})? Archived orders are hidden by default.`
            : ''
        }
        confirmLabel={lang === 'en' ? 'Archive Order' : 'Arsipkan Order'}
        requireReason={true}
        reasonLabel={lang === 'en' ? 'Archive Reason' : 'Alasan Arsip'}
        onConfirm={(reason) => {
          if (archivingOrder) {
            archiveChannelOrder(archivingOrder.id, reason);
          }
        }}
      />

      {/* NIST SP 800-88 Certificate Modal */}
      <Modal
        open={Boolean(showNistCertModal)}
        onClose={() => setShowNistCertModal(null)}
        title="NIST SP 800-88 Rev. 1 Media Sanitization Certificate"
        footer={
          <button
            type="button"
            onClick={() => setShowNistCertModal(null)}
            className="min-h-[40px] rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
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
            className="min-h-[40px] rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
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
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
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
