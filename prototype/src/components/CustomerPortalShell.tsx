import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Globe,
  LogOut,
  MessageSquare,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { STAGE_LABELS, formatIdr } from '../i18n/translations';
import { useShopStore } from '../store/shopStore';
import type { Quotation } from '../types/domain';

const TIMELINE_STEPS = [
  { stage: 'intake', en: 'Checked In & Custody Verified', id: 'Diterima & Kondisi Tercatat' },
  { stage: 'diagnosis', en: 'Technician Diagnosis', id: 'Diagnosa Teknisi' },
  { stage: 'awaiting_approval', en: 'Quotation Sent', id: 'Penawaran Dikirim' },
  { stage: 'in_repair', en: 'Bench Repair & Calibration', id: 'Perbaikan & Kalibrasi' },
  { stage: 'qa_qc', en: '4-Valued Quality Check', id: 'Uji Kualitas 4-Nilai' },
  { stage: 'ready_for_pickup', en: 'Ready for Pickup', id: 'Siap Diambil' },
  { stage: 'closed', en: 'Handed Over & Warranty Active', id: 'Diserahkan & Garansi Aktif' },
] as const;

const QUOTE_STATUS_LABELS: Record<Quotation['status'], { en: string; id: string }> = {
  draft: { en: 'Draft', id: 'Draf' },
  sent: { en: 'Pending Approval', id: 'Menunggu Persetujuan' },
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
    impersonatedRole,
    setImpersonatedRole,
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
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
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
    setRejectOpen(false);
    setRejectReason('');
    setWaMessage('');
    setFeedbackMsg('');
  }, [ticketId, ticketCustomerName, currentUserDisplayName]);

  if (!ticket) return null;

  const activeStageIndex = Math.max(
    0,
    TIMELINE_STEPS.findIndex((s) => s.stage === ticket.stage)
  );
  const ticketMessages = outbox.filter((m) => m.ticketId === ticket.id);
  const quote = ticket.quotation;

  const handleApprove = () => {
    if (!quote) return;
    const optId = selectedOptId || quote.options[0]?.id;
    if (!optId) return;
    approveQuotation(ticket.id, optId, `Customer Portal (${signature || ticket.customer.name})`);
    setFeedbackMsg(
      lang === 'en'
        ? 'Quotation approved! Workshop queue updated immediately.'
        : 'Penawaran disetujui! Antrean bengkel langsung diperbarui.'
    );
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) return;
    rejectQuotation(ticket.id, rejectReason.trim());
    setRejectOpen(false);
    setRejectReason('');
    setFeedbackMsg(
      lang === 'en'
        ? 'Quotation declined. Device moved to Ready for Pickup.'
        : 'Penawaran ditolak. Perangkat siap diambil kembali.'
    );
  };

  const handlePayQris = () => {
    const chosen =
      quote?.options.find((o) => o.id === (quote.selectedOptionId ?? selectedOptId)) ??
      quote?.options[0];
    const total = chosen?.totalIdr ?? ticket.snapshot.estimatedMinIdr;
    processPosCheckout(ticket.id, [
      { method: 'qris', amountIdr: total, reference: `QRIS-PORTAL-${Date.now().toString().slice(-4)}` },
    ]);
    setFeedbackMsg(
      lang === 'en'
        ? `QRIS payment of ${formatIdr(total)} recorded.`
        : `Pembayaran QRIS ${formatIdr(total)} tercatat.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-10 text-slate-900">
      {/* Superadmin Impersonation Strip */}
      {impersonatedRole === 'customer_portal' && (
        <div className="flex items-center justify-between bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950">
          <span>
            {lang === 'en'
              ? 'Superadmin View-As: Customer Portal'
              : 'Simulasi Superadmin: Portal Pelanggan'}
          </span>
          <button
            type="button"
            onClick={() => setImpersonatedRole(null)}
            className="rounded bg-slate-900 px-2.5 py-1 text-white"
          >
            {lang === 'en' ? 'Exit View-As' : 'Tutup Simulasi'}
          </button>
        </div>
      )}

      {/* Standalone Mobile Consumer Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-[#0f172a] px-4 py-3 text-white shadow-sm">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold">
              BR
            </div>
            <div>
              <div className="text-sm font-bold">
                {lang === 'en' ? 'Budi Repair Tracker' : 'Pelacak Servis Budi'}
              </div>
              <div className="text-[11px] text-slate-300">
                {currentUser?.displayName ?? ticket.customer.name}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'id' : 'en')}
              className="flex min-h-[34px] items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 text-xs font-semibold"
            >
              <Globe className="h-3.5 w-3.5 text-emerald-400" />
              {lang.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex min-h-[34px] items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-medium text-slate-200 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{lang === 'en' ? 'Sign Out' : 'Keluar'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {/* Ticket Selector */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <label
            htmlFor="portal-ticket-select"
            className="mb-1 block text-xs font-semibold text-slate-500"
          >
            {lang === 'en' ? 'Your Repair Ticket' : 'Tiket Perbaikan Anda'}
          </label>
          <select
            id="portal-ticket-select"
            value={ticket.id}
            onChange={(e) => {
              setSelectedTicketId(e.target.value);
              setFeedbackMsg('');
            }}
            className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
          >
            {portalTickets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} · {t.device.brand} {t.device.model} ({STAGE_LABELS[t.stage][lang]})
              </option>
            ))}
          </select>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div>
              <div className="text-sm font-bold text-slate-900">
                {ticket.device.brand} {ticket.device.model}
              </div>
              <div className="text-xs text-slate-500">
                IMEI: ••••{ticket.device.imei1.slice(-4)} · {ticket.custody.photosCaptured}{' '}
                {lang === 'en' ? 'intake photos stored' : 'foto kondisi tersimpan'}
              </div>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              {STAGE_LABELS[ticket.stage][lang]}
            </span>
          </div>
        </div>

        {feedbackMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {/* Safety / Lock Hold Notice */}
        {(ticket.triage.safetyHoldActive || ticket.triage.lockHoldActive) && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <div className="font-bold">
                {ticket.triage.safetyHoldActive
                  ? lang === 'en'
                    ? 'Safety Hold Active'
                    : 'Penahanan Keamanan Aktif'
                  : lang === 'en'
                    ? 'Ownership / Lock Hold'
                    : 'Penahanan Kepemilikan / Kunci'}
              </div>
              <p className="mt-0.5">
                {ticket.triage.safetyHoldActive
                  ? lang === 'en'
                    ? 'Swollen battery / liquid safety protocol in progress before power-on.'
                    : 'Protokol keamanan baterai kembung / cairan sedang berjalan sebelum perangkat dinyalakan.'
                  : lang === 'en'
                    ? 'Please present proof of purchase / ID at counter to unlock FRP / Activation Lock.'
                    : 'Harap tunjukkan bukti pembelian / KTP di konter untuk membuka FRP / Activation Lock.'}
              </p>
            </div>
          </div>
        )}

        {/* Live Repair Timeline */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            {lang === 'en' ? 'Live Repair Timeline' : 'Linimasa Perbaikan'}
          </h2>
          <ol className="space-y-2.5">
            {TIMELINE_STEPS.map((step, idx) => {
              const done = idx <= activeStageIndex;
              return (
                <li key={step.stage} className="flex items-center gap-3">
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {done ? '✓' : idx + 1}
                  </div>
                  <span
                    className={`text-xs ${done ? 'font-semibold text-slate-900' : 'text-slate-400'}`}
                  >
                    {lang === 'en' ? step.en : step.id}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Interactive Multi-Tier Quote Approval / Rejection */}
        {quote && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                {lang === 'en' ? `Quotation v${quote.version}` : `Penawaran v${quote.version}`}
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                {QUOTE_STATUS_LABELS[quote.status][lang]}
              </span>
            </div>

            <div className="space-y-2">
              {quote.options.map((opt) => {
                const chosen = (quote.selectedOptionId ?? selectedOptId) === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-start justify-between gap-2 rounded-lg border p-3 ${
                      chosen ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="portal-quote-opt"
                        checked={chosen}
                        disabled={quote.status === 'approved'}
                        onChange={() => setSelectedOptId(opt.id)}
                        className="mt-1"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {lang === 'en' ? opt.labelEn : opt.labelId}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {lang === 'en'
                            ? `${opt.warrantyDays}d warranty · ~${opt.etaHours}h ETA`
                            : `${opt.warrantyDays}h garansi · ~${opt.etaHours}j estimasi`}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-xs font-bold text-blue-700">
                      {formatIdr(opt.totalIdr)}
                    </div>
                  </label>
                );
              })}
            </div>

            {quote.status === 'sent' && (
              <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
                <input
                  type="text"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? 'Type full name to e-sign'
                      : 'Ketik nama lengkap untuk tanda tangan'
                  }
                  className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectOpen((v) => !v)}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 text-xs font-semibold text-red-700"
                  >
                    <XCircle className="h-4 w-4" />
                    {lang === 'en' ? 'Decline' : 'Tolak'}
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {lang === 'en' ? 'Approve Quote' : 'Setujui'}
                  </button>
                </div>

                {rejectOpen && (
                  <form onSubmit={handleReject} className="space-y-2 rounded-lg bg-red-50 p-3">
                    <textarea
                      rows={2}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={
                        lang === 'en' ? 'Reason for declining...' : 'Alasan penolakan...'
                      }
                      className="w-full rounded border border-red-200 bg-white p-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRejectOpen(false);
                          setRejectReason('');
                        }}
                        className="min-h-[36px] rounded border border-red-200 bg-white text-xs font-semibold text-slate-700"
                      >
                        {lang === 'en' ? 'Cancel' : 'Batal'}
                      </button>
                      <button
                        type="submit"
                        className="min-h-[36px] rounded bg-red-600 text-xs font-semibold text-white"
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

        {/* QRIS Payment & Warranty Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                {lang === 'en' ? 'Payment & Digital Warranty' : 'Pembayaran & Kartu Garansi'}
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                ticket.posInvoiceId
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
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
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ticket.handoverOtp && (
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {lang === 'en' ? 'Handover OTP' : 'OTP Serah Terima'}: {ticket.handoverOtp}
                </span>
              )}
              {ticket.qaSignoff?.tamperSealId && (
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  {lang === 'en' ? 'Tamper Seal' : 'Segel Garansi'}: {ticket.qaSignoff.tamperSealId}
                </span>
              )}
            </div>
          )}

          <p className="mt-2 text-xs text-slate-500">
            {ticket.posInvoiceId
              ? lang === 'en'
                ? `Digital Warranty Card active (${ticket.posInvoiceId}). IP water-resistance not recertified.`
                : `Kartu Garansi Digital aktif (${ticket.posInvoiceId}). Ketahanan air IP tidak disertifikasi ulang.`
              : lang === 'en'
                ? 'Pay instantly via QRIS once repair is approved or ready for pickup.'
                : 'Bayar instan via QRIS setelah penawaran disetujui atau perangkat siap diambil.'}
          </p>
          {!ticket.posInvoiceId && (
            <button
              type="button"
              onClick={handlePayQris}
              className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <CreditCard className="h-4 w-4" />
              {lang === 'en' ? 'Simulate QRIS Payment' : 'Simulasi Bayar QRIS'}
            </button>
          )}
        </section>

        {/* WhatsApp / Notification Thread */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-2 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">
              {lang === 'en' ? 'WhatsApp Updates' : 'Pembaruan WhatsApp'}
            </h2>
          </div>
          <div className="space-y-2">
            {ticketMessages.length === 0 ? (
              <p className="text-xs text-slate-400">
                {lang === 'en'
                  ? 'No messages for this ticket yet.'
                  : 'Belum ada pesan untuk tiket ini.'}
              </p>
            ) : (
              ticketMessages.map((m) => (
                <div key={m.id} className="rounded-lg bg-emerald-50 p-2.5 text-xs text-slate-800">
                  <div className="font-semibold text-emerald-800">{m.channel.toUpperCase()}</div>
                  <p className="mt-0.5">{m.message}</p>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!waMessage.trim()) return;
              sendChannelNotification(ticket.id, 'whatsapp', `[Customer Reply] ${waMessage.trim()}`);
              setWaMessage('');
            }}
            className="mt-3 flex gap-2"
          >
            <input
              type="text"
              value={waMessage}
              onChange={(e) => setWaMessage(e.target.value)}
              placeholder={lang === 'en' ? 'Reply to Budi CS...' : 'Balas CS Budi...'}
              className="min-h-[40px] flex-1 rounded-lg border border-slate-300 px-3 text-xs"
            />
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white"
            >
              {lang === 'en' ? 'Send' : 'Kirim'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};
