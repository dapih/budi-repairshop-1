import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Globe,
  LogOut,
  MessageSquare,
  QrCode,
  ShieldAlert,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { STAGE_LABELS, formatDateTime, formatIdr } from '../i18n/translations';
import { useShopStore } from '../store/shopStore';
import type { Quotation, TicketStage } from '../types/domain';
import { ImpersonationBar } from './ImpersonationBar';
import { EmptyState, Modal, StatusBadge, Toast } from './UiPrimitives';

const TIMELINE_STEPS = [
  { stage: 'intake', en: 'Checked In & Inspected', id: 'Diterima & Diperiksa' },
  { stage: 'diagnosis', en: 'Technician Diagnosis', id: 'Diagnosis Teknisi' },
  { stage: 'awaiting_approval', en: 'Quote Ready for Review', id: 'Penawaran Siap Ditinjau' },
  { stage: 'in_repair', en: 'Repair in Progress', id: 'Sedang Diperbaiki' },
  { stage: 'qa_qc', en: 'Final Quality Check', id: 'Uji Kualitas Akhir' },
  { stage: 'ready_for_pickup', en: 'Ready for Pickup', id: 'Siap Diambil' },
  { stage: 'closed', en: 'Handed Over & Warranty Active', id: 'Diserahkan & Garansi Aktif' },
] as const;

function resolveTimelinePosition(stage: TicketStage): {
  stepIndex: number;
  subStatusEn?: string;
  subStatusId?: string;
} {
  if (stage === 'triage_hold') {
    return {
      stepIndex: 0,
      subStatusEn: 'Safety or ownership verification needed before power-on',
      subStatusId: 'Perlu pemeriksaan keamanan atau kepemilikan sebelum dinyalakan',
    };
  }
  if (stage === 'awaiting_parts') {
    return {
      stepIndex: 3,
      subStatusEn: 'Waiting for ordered spare parts to arrive',
      subStatusId: 'Menunggu suku cadang yang dipesan tiba',
    };
  }
  const idx = TIMELINE_STEPS.findIndex((s) => s.stage === stage);
  return { stepIndex: Math.max(0, idx) };
}

const QUOTE_STATUS_LABELS: Record<Quotation['status'], { en: string; id: string }> = {
  draft: { en: 'Preparing Quote', id: 'Menyiapkan Penawaran' },
  sent: { en: 'Waiting for Your Approval', id: 'Menunggu Persetujuan Anda' },
  approved: { en: 'Approved', id: 'Disetujui' },
  declined: { en: 'Declined', id: 'Ditolak' },
};

export const CustomerPortalShell: React.FC = () => {
  const {
    tickets,
    selectedTicketId,
    setSelectedTicketId,
    lang,
    setLang,
    currentUser,
    logout,
    approveQuotation,
    rejectQuotation,
    processPosCheckout,
    sendChannelNotification,
    outbox,
  } = useShopStore();

  const activeTickets = tickets.filter((t) => !t.archivedAt);
  const scopedCustomerTickets = currentUser?.linkedCustomerId
    ? activeTickets.filter((t) => t.customer.id === currentUser.linkedCustomerId)
    : activeTickets;
  const portalTickets =
    scopedCustomerTickets.length > 0 ? scopedCustomerTickets : activeTickets;
  const ticket =
    portalTickets.find((t) => t.id === selectedTicketId) ??
    portalTickets.find((t) => t.id === 'TKT-2026-003') ??
    portalTickets[0];

  const [selectedOptId, setSelectedOptId] = useState<string>(
    ticket?.quotation?.selectedOptionId ?? ticket?.quotation?.options[0]?.id ?? ''
  );
  const [signature, setSignature] = useState(
    ticket?.customer.name ?? currentUser?.displayName ?? ''
  );
  const [signError, setSignError] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [waMessage, setWaMessage] = useState('');

  const ticketId = ticket?.id;
  const ticketCustomerName = ticket?.customer.name;
  const quoteVersion = ticket?.quotation?.version;
  const quoteSelectedOptionId = ticket?.quotation?.selectedOptionId;
  const quoteFirstOptionId = ticket?.quotation?.options[0]?.id ?? '';
  const currentUserDisplayName = currentUser?.displayName;

  useEffect(() => {
    setSelectedOptId(quoteSelectedOptionId ?? quoteFirstOptionId);
  }, [ticketId, quoteVersion, quoteSelectedOptionId, quoteFirstOptionId]);

  useEffect(() => {
    setSignature(ticketCustomerName ?? currentUserDisplayName ?? '');
    setSignError('');
    setRejectOpen(false);
    setRejectReason('');
    setRejectError('');
    setQrisModalOpen(false);
    setWaMessage('');
    setFeedbackMsg(null);
  }, [ticketId, ticketCustomerName, currentUserDisplayName]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'en' ? 'Repair Tracker — Budi Repair Shop' : 'Pelacak Servis — Budi Repair Shop';
  }, [lang]);

  const quote = ticket?.quotation;
  const ticketMessages = ticket ? outbox.filter((m) => m.ticketId === ticket.id) : [];
  const chosenOption =
    quote?.options.find((o) => o.id === (quote.selectedOptionId ?? selectedOptId)) ??
    quote?.options[0];
  const payableTotal = chosenOption?.totalIdr ?? ticket?.snapshot.estimatedMinIdr ?? 0;

  const handleApprove = () => {
    if (!ticket || !quote) return;
    if (!signature.trim()) {
      setSignError(
        lang === 'en'
          ? 'Please type your full name to confirm approval.'
          : 'Mohon ketik nama lengkap Anda untuk menyetujui penawaran.'
      );
      return;
    }
    const optId = selectedOptId || quote.options[0]?.id;
    if (!optId) return;
    setSignError('');
    approveQuotation(ticket.id, optId, `Customer Portal (${signature.trim()})`);
    setFeedbackMsg(
      lang === 'en'
        ? 'Quote approved — our workshop team has started your repair.'
        : 'Penawaran disetujui — tim teknisi kami langsung memproses perbaikan.'
    );
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    if (!rejectReason.trim()) {
      setRejectError(
        lang === 'en'
          ? 'Please let us know why you are declining this quote.'
          : 'Mohon beri tahu alasan Anda menolak penawaran ini.'
      );
      return;
    }
    setRejectError('');
    rejectQuotation(ticket.id, rejectReason.trim());
    setRejectOpen(false);
    setRejectReason('');
    setFeedbackMsg(
      lang === 'en'
        ? 'Quote declined. Your device is marked ready for pickup.'
        : 'Penawaran ditolak. Perangkat Anda siap diambil kembali.'
    );
  };

  const handleConfirmQris = () => {
    if (!ticket) return;
    processPosCheckout(ticket.id, [
      {
        method: 'qris',
        amountIdr: payableTotal,
        reference: `QRIS-PORTAL-${Date.now().toString().slice(-4)}`,
      },
    ]);
    setQrisModalOpen(false);
    setFeedbackMsg(
      lang === 'en'
        ? `QRIS payment of ${formatIdr(payableTotal)} confirmed.`
        : `Pembayaran QRIS sebesar ${formatIdr(payableTotal)} berhasil dicatat.`
    );
  };

  return (
    <div className="min-h-dvh bg-slate-50 pb-12 text-slate-900">
      <ImpersonationBar />

      {/* Warm Light Consumer Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              translate="no"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-700 text-xs font-bold text-white"
            >
              BR
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900">
                {lang === 'en' ? 'Budi Repair Tracker' : 'Pelacak Servis Budi'}
              </h1>
              <div className="truncate text-xs text-slate-600">
                {currentUser?.displayName ?? ticket?.customer.name}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
              aria-label={
                lang === 'en' ? 'Switch language to Indonesian' : 'Ganti bahasa ke Inggris'
              }
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
              <span>{lang.toUpperCase()}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'en' ? 'Sign Out' : 'Keluar'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {!ticket ? (
          <EmptyState
            icon={<Smartphone className="h-10 w-10" />}
            title={lang === 'en' ? 'No Repair Tickets Yet' : 'Belum Ada Tiket Servis'}
            description={
              lang === 'en'
                ? 'Your account does not have an active repair order right now.'
                : 'Akun Anda belum memiliki pesanan perbaikan aktif saat ini.'
            }
          />
        ) : (
          <>
            {/* Ticket Summary / Selector */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              {portalTickets.length > 1 ? (
                <div className="mb-3">
                  <label
                    htmlFor="portal-ticket-select"
                    className="mb-1.5 block text-xs font-semibold text-slate-600"
                  >
                    {lang === 'en' ? 'Your Repair Ticket' : 'Tiket Perbaikan Anda'}
                  </label>
                  <select
                    id="portal-ticket-select"
                    value={ticket.id}
                    onChange={(e) => {
                      setSelectedTicketId(e.target.value);
                      setFeedbackMsg(null);
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-base font-semibold text-slate-900 sm:text-sm"
                  >
                    {portalTickets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} · {t.device.brand} {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="mb-2 text-xs font-medium text-slate-600">
                  {lang === 'en' ? 'Your Repair Ticket' : 'Tiket Perbaikan Anda'}:{' '}
                  <span translate="no" className="font-mono font-semibold text-slate-900">
                    {ticket.id}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-base font-semibold text-slate-900">
                    {ticket.device.brand} {ticket.device.model}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    <span translate="no">IMEI: ••••{ticket.device.imei1.slice(-4)}</span> ·{' '}
                    {ticket.custody.photosCaptured}{' '}
                    {lang === 'en' ? 'check-in photos on file' : 'foto serah terima tercatat'}
                  </div>
                </div>
                <StatusBadge stage={ticket.stage} lang={lang} />
              </div>
            </section>

            {/* Safety / Ownership Hold Notice */}
            {(ticket.triage.safetyHoldActive || ticket.triage.lockHoldActive) && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                <div>
                  <div className="font-semibold">
                    {ticket.triage.safetyHoldActive
                      ? lang === 'en'
                        ? 'Safety Check in Progress'
                        : 'Pemeriksaan Keamanan Berjalan'
                      : lang === 'en'
                        ? 'Ownership Verification Needed'
                        : 'Verifikasi Kepemilikan Diperlukan'}
                  </div>
                  <p className="mt-1 leading-relaxed">
                    {ticket.triage.safetyHoldActive
                      ? lang === 'en'
                        ? 'We are handling a battery or liquid safety check before powering on your device.'
                        : 'Kami sedang menangani pemeriksaan keamanan baterai atau cairan sebelum perangkat dinyalakan.'
                      : lang === 'en'
                        ? 'Please share proof of purchase or ID at the counter so we can verify device lock status.'
                        : 'Mohon tunjukkan bukti pembelian atau identitas di konter agar kunci akun perangkat dapat diproses.'}
                  </p>
                </div>
              </div>
            )}

            {/* Fixed 9-Stage Live Repair Timeline */}
            {(() => {
              const { stepIndex, subStatusEn, subStatusId } = resolveTimelinePosition(ticket.stage);
              const isTerminalClosed = ticket.stage === 'closed';
              return (
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <h2 className="mb-3.5 text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Repair Progress' : 'Progres Perbaikan'}
                  </h2>
                  <ol className="space-y-0">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const isCompleted = isTerminalClosed ? idx <= stepIndex : idx < stepIndex;
                      const isCurrent = !isTerminalClosed && idx === stepIndex;
                      const isLast = idx === TIMELINE_STEPS.length - 1;

                      return (
                        <li key={step.stage} className="relative flex gap-3 pb-4 last:pb-0">
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className={`absolute top-6 bottom-0 left-3 w-0.5 -translate-x-1/2 ${
                                isCompleted ? 'bg-emerald-300' : 'bg-slate-200'
                              }`}
                            />
                          )}
                          <div
                            className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                              isCompleted
                                ? 'bg-emerald-700 text-white'
                                : isCurrent
                                  ? 'border-2 border-indigo-700 bg-indigo-50 text-indigo-700 ring-4 ring-indigo-50'
                                  : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isCompleted ? '✓' : idx + 1}
                          </div>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xs ${
                                  isCurrent
                                    ? 'font-semibold text-indigo-700'
                                    : isCompleted
                                      ? 'font-medium text-slate-900'
                                      : 'font-medium text-slate-600'
                                }`}
                              >
                                {lang === 'en' ? step.en : step.id}
                              </span>
                              {isCurrent && (
                                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                                  {lang === 'en' ? 'Current Step' : 'Tahap Saat Ini'}
                                </span>
                              )}
                            </div>
                            {isCurrent && (subStatusEn || subStatusId) && (
                              <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                                {lang === 'en' ? subStatusEn : subStatusId}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })()}

            {/* Multi-Tier Quote Review & Approval */}
            {quote && (
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {lang === 'en'
                      ? `Repair Quote (v${quote.version})`
                      : `Penawaran Biaya (v${quote.version})`}
                  </h2>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      quote.status === 'approved'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : quote.status === 'declined'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {QUOTE_STATUS_LABELS[quote.status][lang]}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {quote.options.map((opt) => {
                    const chosen = (quote.selectedOptionId ?? selectedOptId) === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                          chosen
                            ? 'border-indigo-600 bg-indigo-50/70'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name="portal-quote-opt"
                            checked={chosen}
                            disabled={quote.status === 'approved'}
                            onChange={() => setSelectedOptId(opt.id)}
                            className="mt-1 h-4 w-4 accent-indigo-700"
                          />
                          <div>
                            <div className="text-sm font-semibold text-slate-900">
                              {lang === 'en' ? opt.labelEn : opt.labelId}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-600">
                              {lang === 'en'
                                ? `${opt.warrantyDays} days warranty · ~${opt.etaHours} hr estimate`
                                : `${opt.warrantyDays} hari garansi · estimasi ~${opt.etaHours} jam`}
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 text-sm font-bold text-indigo-700 tabular-nums">
                          {formatIdr(opt.totalIdr)}
                        </div>
                      </label>
                    );
                  })}
                </div>

                {quote.status === 'sent' && (
                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                    <div>
                      <label
                        htmlFor="portal-esign"
                        className="mb-1.5 block text-xs font-medium text-slate-800"
                      >
                        {lang === 'en'
                          ? 'Your Full Name (Digital Approval)'
                          : 'Nama Lengkap Anda (Persetujuan Digital)'}
                      </label>
                      <input
                        id="portal-esign"
                        type="text"
                        name="signature"
                        value={signature}
                        onChange={(e) => {
                          setSignature(e.target.value);
                          if (signError) setSignError('');
                        }}
                        placeholder={
                          lang === 'en'
                            ? 'Type full name to e-sign'
                            : 'Ketik nama lengkap untuk tanda tangan'
                        }
                        aria-invalid={Boolean(signError)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-base text-slate-900 placeholder:text-slate-500 focus-visible:border-indigo-600 focus-visible:ring-2 focus-visible:ring-indigo-600/20 sm:text-sm"
                      />
                      {signError && (
                        <p role="alert" className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-700">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{signError}</span>
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectOpen((v) => !v);
                          setRejectError('');
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>{lang === 'en' ? 'Decline' : 'Tolak'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleApprove}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800 tabular-nums"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {lang === 'en'
                            ? `Approve · ${formatIdr(payableTotal)}`
                            : `Setujui · ${formatIdr(payableTotal)}`}
                        </span>
                      </button>
                    </div>

                    {rejectOpen && (
                      <form
                        onSubmit={handleReject}
                        className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5"
                      >
                        <div>
                          <label
                            htmlFor="portal-decline-reason"
                            className="mb-1 block text-xs font-medium text-rose-900"
                          >
                            {lang === 'en' ? 'Reason for Declining' : 'Alasan Penolakan'}
                          </label>
                          <textarea
                            id="portal-decline-reason"
                            rows={2}
                            value={rejectReason}
                            onChange={(e) => {
                              setRejectReason(e.target.value);
                              if (rejectError) setRejectError('');
                            }}
                            placeholder={
                              lang === 'en' ? 'Reason for declining…' : 'Alasan penolakan…'
                            }
                            aria-invalid={Boolean(rejectError)}
                            className="w-full rounded-lg border border-rose-200 bg-white p-2.5 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                          />
                          {rejectError && (
                            <p role="alert" className="mt-1 text-xs font-medium text-rose-800">
                              {rejectError}
                            </p>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setRejectOpen(false);
                              setRejectReason('');
                              setRejectError('');
                            }}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {lang === 'en' ? 'Cancel' : 'Batal'}
                          </button>
                          <button
                            type="submit"
                            className="min-h-[40px] rounded-lg bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            {lang === 'en' ? 'Confirm Decline' : 'Konfirmasi Tolak'}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Payment & Digital Warranty */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Payment & Digital Warranty' : 'Pembayaran & Kartu Garansi'}
                  </h2>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    ticket.posInvoiceId
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {ticket.posInvoiceId
                    ? lang === 'en'
                      ? 'Paid'
                      : 'Lunas'
                    : lang === 'en'
                      ? 'Unpaid'
                      : 'Belum Lunas'}
                </span>
              </div>

              {(ticket.handoverOtp || ticket.qaSignoff?.tamperSealId) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {ticket.handoverOtp && (
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                      {lang === 'en' ? 'Pickup OTP' : 'OTP Pengambilan'}:{' '}
                      <span translate="no">{ticket.handoverOtp}</span>
                    </span>
                  )}
                  {ticket.qaSignoff?.tamperSealId && (
                    <span className="rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-800">
                      {lang === 'en' ? 'Warranty Seal' : 'Segel Garansi'}:{' '}
                      <span translate="no">{ticket.qaSignoff.tamperSealId}</span>
                    </span>
                  )}
                </div>
              )}

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                {ticket.posInvoiceId
                  ? lang === 'en'
                    ? `Digital Warranty active (${ticket.posInvoiceId}). Note: original factory water resistance cannot be re-certified after opening.`
                    : `Garansi Digital aktif (${ticket.posInvoiceId}). Catatan: ketahanan air pabrikan tidak dapat disertifikasi ulang setelah perangkat dibuka.`
                  : quote?.status === 'sent'
                    ? lang === 'en'
                      ? 'Please approve a repair option above first before paying with QRIS.'
                      : 'Silakan setujui salah satu opsi penawaran di atas terlebih dahulu sebelum membayar via QRIS.'
                    : lang === 'en'
                      ? 'Ready to settle your repair bill securely via QRIS.'
                      : 'Siap melunasi tagihan servis dengan cepat melalui QRIS.'}
              </p>

              {!ticket.posInvoiceId && quote?.status !== 'sent' && (
                <button
                  type="button"
                  onClick={() => setQrisModalOpen(true)}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 text-sm font-semibold text-white hover:bg-indigo-800 tabular-nums"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? `Pay with QRIS · ${formatIdr(payableTotal)}`
                      : `Bayar via QRIS · ${formatIdr(payableTotal)}`}
                  </span>
                </button>
              )}
            </section>

            {/* WhatsApp Updates */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {lang === 'en' ? 'WhatsApp Updates' : 'Pembaruan WhatsApp'}
                </h2>
              </div>
              <div className="space-y-2.5">
                {ticketMessages.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    {lang === 'en'
                      ? 'No messages for this ticket yet.'
                      : 'Belum ada pesan untuk tiket ini.'}
                  </p>
                ) : (
                  ticketMessages.map((m) => {
                    const isCustomer = m.message.startsWith('[Customer Reply]');
                    const cleanMsg = isCustomer
                      ? m.message.replace(/^\[Customer Reply\]\s*/, '')
                      : m.message;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                            isCustomer
                              ? 'bg-indigo-700 text-white'
                              : 'border border-emerald-200 bg-emerald-50 text-slate-900'
                          }`}
                        >
                          <p>{cleanMsg}</p>
                        </div>
                        <span className="mt-1 text-[11px] text-slate-600">
                          {isCustomer
                            ? lang === 'en'
                              ? 'You'
                              : 'Anda'
                            : 'Budi CS'}{' '}
                          · {formatDateTime(m.sentAt, lang)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!waMessage.trim()) return;
                  sendChannelNotification(
                    ticket.id,
                    'whatsapp',
                    `[Customer Reply] ${waMessage.trim()}`
                  );
                  setWaMessage('');
                }}
                className="mt-3 flex gap-2"
              >
                <label htmlFor="portal-wa-input" className="sr-only">
                  {lang === 'en' ? 'Message to Budi CS' : 'Pesan ke CS Budi'}
                </label>
                <input
                  id="portal-wa-input"
                  type="text"
                  name="whatsappReply"
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  placeholder={lang === 'en' ? 'Reply to Budi CS…' : 'Balas CS Budi…'}
                  className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  {lang === 'en' ? 'Send' : 'Kirim'}
                </button>
              </form>
            </section>
          </>
        )}
      </main>

      {/* QRIS Confirmation Modal */}
      <Modal
        open={qrisModalOpen}
        onClose={() => setQrisModalOpen(false)}
        title={lang === 'en' ? 'Confirm QRIS Payment' : 'Konfirmasi Pembayaran QRIS'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setQrisModalOpen(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:min-h-[40px]"
            >
              {lang === 'en' ? 'Cancel' : 'Batal'}
            </button>
            <button
              type="button"
              onClick={handleConfirmQris}
              className="min-h-[44px] rounded-lg bg-indigo-700 px-4 text-sm font-semibold text-white hover:bg-indigo-800 tabular-nums sm:min-h-[40px]"
            >
              {lang === 'en'
                ? `Confirm Payment · ${formatIdr(payableTotal)}`
                : `Konfirmasi Bayar · ${formatIdr(payableTotal)}`}
            </button>
          </>
        }
      >
        <div className="flex flex-col items-center space-y-3 text-center">
          <div className="flex h-36 w-36 items-center justify-center rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700">
            <QrCode className="h-20 w-20" aria-hidden="true" />
          </div>
          <div className="text-sm font-medium text-slate-700">
            {lang === 'en'
              ? 'Scan or confirm this demo QRIS payment for ticket'
              : 'Pindai atau konfirmasi pembayaran demo QRIS untuk tiket'}{' '}
            <span translate="no" className="font-mono font-semibold text-slate-900">
              {ticket?.id}
            </span>
          </div>
          <div className="text-2xl font-bold text-indigo-700 tabular-nums">
            {formatIdr(payableTotal)}
          </div>
        </div>
      </Modal>

      <Toast message={feedbackMsg} onDismiss={() => setFeedbackMsg(null)} />
    </div>
  );
};
