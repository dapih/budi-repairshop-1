import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  ApprovalDecisionModal,
  Badge,
  Button,
  Card,
  EmptyState,
  FormSheet,
  InlineAlert,
  RoleGateBanner,
  SectionHeader,
  StatusBadge,
  StepperWizard,
  Toast,
} from '../../components/UiPrimitives';
import { ROLE_LABELS, STAGE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
  ModuleDescriptor,
  QualityCheckItem,
  ReworkCauseCode,
  TestOutcome,
} from '../../types/domain';

const OUTCOME_OPTIONS: {
  value: TestOutcome;
  labelEn: string;
  labelId: string;
}[] = [
  { value: 'pass', labelEn: 'Pass', labelId: 'Lulus' },
  { value: 'fail', labelEn: 'Fail', labelId: 'Gagal' },
  { value: 'unable_to_test', labelEn: 'Unable to Test', labelId: 'Tidak Dapat Diuji' },
  { value: 'not_applicable', labelEn: 'Not Applicable', labelId: 'Tidak Berlaku' },
];

const REWORK_CAUSES: {
  value: ReworkCauseCode;
  labelEn: string;
  labelId: string;
}[] = [
  {
    value: 'PART_DEFECT',
    labelEn: 'Defective Replacement Part (PART_DEFECT)',
    labelId: 'Suku Cadang Pengganti Cacat (PART_DEFECT)',
  },
  {
    value: 'WORKMANSHIP',
    labelEn: 'Assembly / Soldering Issue (WORKMANSHIP)',
    labelId: 'Masalah Pemasangan / Solder (WORKMANSHIP)',
  },
  {
    value: 'MISDIAGNOSIS',
    labelEn: 'Root Cause Missed (MISDIAGNOSIS)',
    labelId: 'Akar Masalah Terlewat (MISDIAGNOSIS)',
  },
  {
    value: 'NEW_DAMAGE',
    labelEn: 'Bench Handling Damage (NEW_DAMAGE)',
    labelId: 'Kerusakan Baru di Meja Kerja (NEW_DAMAGE)',
  },
  {
    value: 'SOFTWARE_OS',
    labelEn: 'Firmware / Calibration Issue (SOFTWARE_OS)',
    labelId: 'Masalah Firmware / Kalibrasi (SOFTWARE_OS)',
  },
];

function outcomeBadgeVariant(outcome: TestOutcome): 'green' | 'red' | 'amber' | 'neutral' {
  switch (outcome) {
    case 'pass':
      return 'green';
    case 'fail':
      return 'red';
    case 'unable_to_test':
      return 'amber';
    case 'not_applicable':
      return 'neutral';
  }
}

function outcomeLabel(outcome: TestOutcome, lang: 'en' | 'id'): string {
  const found = OUTCOME_OPTIONS.find((o) => o.value === outcome);
  return found ? (lang === 'en' ? found.labelEn : found.labelId) : outcome;
}

export const QaModule: React.FC = () => {
  const {
    lang,
    currentUser,
    effectiveRole,
    policy,
    tickets,
    selectedTicket,
    setSelectedTicketId,
    setActiveModule,
    partInstances,
    approvalRequests,
    setQualityCheckOutcome,
    submitQaSignoff,
    sendToInternalRework,
    completeCalibration,
    requestApproval,
    decideApproval,
  } = useShopStore();

  const activeTickets = useMemo(() => tickets.filter((t) => !t.archivedAt), [tickets]);
  const ticket = selectedTicket && !selectedTicket.archivedAt ? selectedTicket : activeTickets[0];
  const primaryIssue = ticket?.issues[0];

  const [wizardStep, setWizardStep] = useState(0);

  // Draft editing state for unable_to_test / not_applicable blockReason validation
  const [pendingBlockEdit, setPendingBlockEdit] = useState<{
    key: string;
    outcome: 'unable_to_test' | 'not_applicable';
    reason: string;
  } | null>(null);
  const [blockReasonError, setBlockReasonError] = useState<string | null>(null);

  // Rework state (single clean form in Step 2)
  const [reworkCause, setReworkCause] = useState<ReworkCauseCode>('WORKMANSHIP');
  const [reworkNotes, setReworkNotes] = useState<string>('');
  const [reworkMessage, setReworkMessage] = useState<string | null>(null);

  // Manager / Lead Tech exception waiver & approval workflow
  const [exceptionNote, setExceptionNote] = useState<string>('');
  const canApproveException =
    effectiveRole === 'lead_tech' ||
    effectiveRole === 'owner' ||
    effectiveRole === 'superadmin' ||
    policy.shopMode === 'solo_counter';
  const isQcTester = effectiveRole === 'qc_tester';
  const canSignQc1 = !isQcTester;
  const canSignQc2 =
    isQcTester ||
    effectiveRole === 'lead_tech' ||
    effectiveRole === 'owner' ||
    effectiveRole === 'superadmin' ||
    policy.shopMode === 'solo_counter';

  const [exceptionSheetOpen, setExceptionSheetOpen] = useState(false);
  const [exceptionRequestNotes, setExceptionRequestNotes] = useState('');
  const [exceptionRequestError, setExceptionRequestError] = useState<string | null>(null);
  const [decisionModalOpen, setDecisionModalOpen] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Step 3: Persisted & validated legal disclosures + seal
  const [lciChecked, setLciChecked] = useState<boolean>(
    Boolean(ticket?.qaSignoff?.lciChecked ?? true)
  );
  const [tamperSealId, setTamperSealId] = useState<string>(
    ticket?.qaSignoff?.tamperSealId ?? `SEAL-${ticket?.id ?? '2026'}`
  );
  const [ipDisclosureChecked, setIpDisclosureChecked] = useState<boolean>(
    Boolean(ticket?.qaSignoff?.ipDisclosureSigned)
  );
  const [nonOemDisclosureChecked, setNonOemDisclosureChecked] = useState<boolean>(
    Boolean(ticket?.qaSignoff?.nonOemDisclosureSigned)
  );

  // Calibration verification state
  const derivedRequiresCalibration = useMemo(() => {
    if (!ticket) return false;
    const assignedParts = partInstances.filter((p) => p.assignedTicketId === ticket.id);
    const hasPairingPart = assignedParts.some((p) => p.pairingRequired);
    const hasUncalibratedAction =
      primaryIssue?.repairActions.some((a) => a.calibrationDone === false) ?? false;
    return hasPairingPart || hasUncalibratedAction;
  }, [ticket, partInstances, primaryIssue]);

  const derivedCalibrationDone = useMemo(() => {
    if (!ticket) return false;
    const assignedParts = partInstances.filter((p) => p.assignedTicketId === ticket.id);
    const allPartsPaired =
      assignedParts.length > 0 &&
      assignedParts.every((p) => !p.pairingRequired || p.pairedOk === true);
    const anyActionCalibrated =
      primaryIssue?.repairActions.some((a) => a.calibrationDone === true) ?? false;
    return allPartsPaired || anyActionCalibrated;
  }, [ticket, partInstances, primaryIssue]);

  const [calibrationOverride, setCalibrationOverride] = useState<{
    ticketId: string;
    requires?: boolean;
    verified?: boolean;
  } | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateSuccess, setGateSuccess] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const requiresCalibration =
    calibrationOverride?.ticketId === ticket?.id && calibrationOverride.requires !== undefined
      ? calibrationOverride.requires
      : derivedRequiresCalibration;

  const calibrationVerified =
    calibrationOverride?.ticketId === ticket?.id && calibrationOverride.verified !== undefined
      ? calibrationOverride.verified
      : derivedCalibrationDone;

  // Fix auto-passed fallback: untouched fallback checks default to 'unable_to_test' until verified
  const qualityChecks: QualityCheckItem[] = useMemo(() => {
    if (!ticket) return [];
    if (primaryIssue && primaryIssue.qualityChecks.length > 0) {
      return primaryIssue.qualityChecks;
    }
    return Object.entries(ticket.snapshot.intakeChecklist).map(([key, intakeBaseline]) => ({
      key,
      labelEn: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      labelId: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      intakeBaseline,
      qaOutcome: 'unable_to_test',
    }));
  }, [ticket, primaryIssue]);

  useEffect(() => {
    setWizardStep(0);
    setPendingBlockEdit(null);
    setBlockReasonError(null);
    setReworkMessage(null);
    setGateError(null);
    setGateSuccess(null);
    setLciChecked(ticket?.qaSignoff?.lciChecked ?? true);
    setTamperSealId(ticket?.qaSignoff?.tamperSealId ?? `SEAL-${ticket?.id ?? '2026'}`);
    setIpDisclosureChecked(Boolean(ticket?.qaSignoff?.ipDisclosureSigned));
    setNonOemDisclosureChecked(Boolean(ticket?.qaSignoff?.nonOemDisclosureSigned));
  }, [
    ticket?.id,
    ticket?.qaSignoff?.lciChecked,
    ticket?.qaSignoff?.tamperSealId,
    ticket?.qaSignoff?.ipDisclosureSigned,
    ticket?.qaSignoff?.nonOemDisclosureSigned,
  ]);

  if (!ticket) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-10 w-10" />}
        title={lang === 'en' ? 'No Repair Tickets Found' : 'Tidak Ada Tiket Perbaikan'}
        description={
          lang === 'en'
            ? 'Create or select a repair ticket to run quality inspection.'
            : 'Buat atau pilih tiket perbaikan untuk menjalankan uji kualitas.'
        }
      />
    );
  }

  const authenticatedActorName = currentUser?.displayName ?? ROLE_LABELS[effectiveRole][lang];

  const regressions = qualityChecks.filter(
    (qc) => qc.intakeBaseline === 'pass' && qc.qaOutcome === 'fail'
  );
  const failedChecks = qualityChecks.filter((qc) => qc.qaOutcome === 'fail');
  const passCount = qualityChecks.filter((qc) => qc.qaOutcome === 'pass').length;
  const unableCount = qualityChecks.filter((qc) => qc.qaOutcome === 'unable_to_test').length;
  const hasRegression = regressions.length > 0;
  const hasExceptionWaiver = Boolean(ticket.qaSignoff?.managerExceptionNote);
  const hasInvalidatedChecks = qualityChecks.some((qc) => Boolean(qc.invalidatedByActionId));

  const handleOutcomeChange = (qc: QualityCheckItem, nextOutcome: TestOutcome) => {
    setBlockReasonError(null);
    setGateError(null);
    setGateSuccess(null);

    if (nextOutcome === 'unable_to_test' || nextOutcome === 'not_applicable') {
      setPendingBlockEdit({
        key: qc.key,
        outcome: nextOutcome,
        reason: qc.blockReason ?? '',
      });
      return;
    }

    if (pendingBlockEdit?.key === qc.key) {
      setPendingBlockEdit(null);
    }
    setQualityCheckOutcome(ticket.id, qc.key, nextOutcome);
  };

  const handleSaveBlockReason = () => {
    if (!pendingBlockEdit) return;
    const trimmed = pendingBlockEdit.reason.trim();
    if (!trimmed) {
      setBlockReasonError(
        lang === 'en'
          ? 'Please enter why this check could not be tested.'
          : 'Mohon tulis alasan mengapa pemeriksaan ini tidak dapat diuji.'
      );
      return;
    }
    setQualityCheckOutcome(ticket.id, pendingBlockEdit.key, pendingBlockEdit.outcome, trimmed);
    setPendingBlockEdit(null);
    setBlockReasonError(null);
  };

  const handleVerifyCalibration = () => {
    completeCalibration(ticket.id, 'QA calibration & pairing verified');
    setCalibrationOverride((prev) => ({
      ticketId: ticket.id,
      requires: prev?.ticketId === ticket.id ? prev.requires : requiresCalibration,
      verified: true,
    }));
    setGateError(null);
    setToastMsg(
      lang === 'en' ? 'OEM calibration verified.' : 'Kalibrasi OEM terverifikasi.'
    );
  };

  const handleSignoff = (tier: 'qc1' | 'qc2', useException = false) => {
    setGateError(null);
    setGateSuccess(null);

    if (policy.workflowEnforcement === 'hard_gates' && requiresCalibration && !calibrationVerified) {
      setGateError(
        lang === 'en'
          ? 'Release blocked: OEM calibration is required and has not been verified yet.'
          : 'Rilis diblokir: Kalibrasi OEM diperlukan dan belum diverifikasi.'
      );
      return;
    }

    if (policy.workflowEnforcement === 'hard_gates' && tier === 'qc2' && !ipDisclosureChecked) {
      setGateError(
        lang === 'en'
          ? 'Acknowledge the water-resistance disclosure before completing QC-2 release.'
          : 'Setujui pernyataan ketahanan air sebelum menyelesaikan rilis QC-2.'
      );
      return;
    }

    if (!tamperSealId.trim()) {
      setGateError(
        lang === 'en'
          ? 'Enter the warranty tamper seal ID before signing off.'
          : 'Masukkan ID segel garansi sebelum menyetujui.'
      );
      return;
    }

    const noteToUse = useException ? exceptionNote.trim() : ticket.qaSignoff?.managerExceptionNote;

    if (useException && !noteToUse) {
      setGateError(
        lang === 'en'
          ? 'Customer disclosure note is required when approving a pre-existing exception.'
          : 'Catatan pengungkapan pelanggan wajib diisi saat menyetujui pengecualian.'
      );
      return;
    }

    const result = submitQaSignoff(
      ticket.id,
      tier,
      authenticatedActorName,
      noteToUse || undefined,
      {
        lciChecked,
        tamperSealId: tamperSealId.trim(),
        ipDisclosureSigned: ipDisclosureChecked,
        nonOemDisclosureSigned: nonOemDisclosureChecked,
      }
    );

    if (!result.ok) {
      setGateError(result.error ?? 'QA sign-off blocked.');
      return;
    }

    const msg =
      lang === 'en'
        ? `${tier.toUpperCase()} signed off by ${authenticatedActorName}. Ticket moved to Ready for Pickup.`
        : `${tier.toUpperCase()} disetujui oleh ${authenticatedActorName}. Tiket dipindahkan ke Siap Diambil.`;
    setGateSuccess(msg);
    setToastMsg(msg);
  };

  const handleSendRework = () => {
    const notes =
      reworkNotes.trim() ||
      `QA regression detected on ${regressions.map((r) => r.key).join(', ') || 'checkpoint'}`;
    sendToInternalRework(ticket.id, reworkCause, notes);
    setReworkNotes('');
    setGateError(null);
    setGateSuccess(null);
    setReworkMessage(
      lang === 'en'
        ? `Sent ${ticket.id} to Internal Rework (${reworkCause}) — returned to In Repair.`
        : `Mengirim ${ticket.id} ke Perbaikan Ulang Internal (${reworkCause}) — kembali ke Dalam Perbaikan.`
    );
  };

  const handleRequestQaException = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = exceptionRequestNotes.trim();
    if (!trimmed) {
      setExceptionRequestError(
        lang === 'en'
          ? 'Pre-existing defect / disclosure justification is required.'
          : 'Justifikasi cacat pra-ada / pengungkapan wajib diisi.'
      );
      return;
    }
    const req = requestApproval({
      kind: 'qa_exception',
      targetId: ticket.id,
      title: `QA Pre-Existing Exception Request: ${ticket.id} (${ticket.device.model})`,
      approverRoles: ['lead_tech', 'owner', 'superadmin'],
      notes: trimmed,
    });
    setExceptionRequestNotes('');
    setExceptionRequestError(null);
    setExceptionSheetOpen(false);
    setApprovalFeedback({
      ok: true,
      text:
        lang === 'en'
          ? `Submitted QA Exception Request (${req.id}) for Lead Tech / Owner review.`
          : `Permintaan Pengecualian QA (${req.id}) dikirim untuk tinjauan Kepala Teknisi / Pemilik.`,
    });
  };

  const ticketExceptions = approvalRequests.filter(
    (a) => a.kind === 'qa_exception' && a.targetId === ticket.id
  );
  const pendingException = ticketExceptions.find((a) => a.status === 'pending');

  const qaSteps = [
    { id: 'inspection', title: lang === 'en' ? '4-State Checks' : 'Pemeriksaan 4-Status' },
    { id: 'disposition', title: lang === 'en' ? 'Disposition & Calibration' : 'Disposisi & Kalibrasi' },
    { id: 'signoff', title: lang === 'en' ? 'Seal & Sign-Off' : 'Segel & Persetujuan' },
  ];

  return (
    <div className="space-y-5">
      <RoleGateBanner
        allowedRoles={['owner', 'lead_tech', 'qc_tester', 'tech_l1', 'tech_l2', 'tech_l3', 'tech_l4']}
        messageEn="Quality checks and sign-off are handled by QC Testers, Technicians, Lead Tech, and Owner."
        messageId="Uji kualitas dan persetujuan dijalankan oleh Penguji QC, Teknisi, Kepala Teknisi, dan Pemilik."
      />

      <SectionHeader
        title={lang === 'en' ? 'Quality Check & Release' : 'Uji Kualitas & Rilis'}
        subtitle={
          lang === 'en'
            ? 'Verify repaired functions against check-in condition, resolve regressions, and seal for pickup.'
            : 'Periksa fungsi terhadap kondisi awal, tangani regresi, dan segel untuk serah terima.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-slate-700" htmlFor="qa-ticket-select">
              {lang === 'en' ? 'Ticket:' : 'Tiket:'}
            </label>
            <select
              id="qa-ticket-select"
              aria-label={lang === 'en' ? 'Select QA Ticket' : 'Pilih Tiket QA'}
              value={ticket.id}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow-xs"
            >
              {activeTickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Compact Four-Eyes Authority & Active Ticket Strip */}
      <div data-testid="four-eyes-banner">
        <Card className="border-slate-200 bg-white p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
              <UserCheck className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              <span className="font-semibold text-slate-900">
                {lang === 'en' ? 'Four-Eyes Authority:' : 'Otoritas Empat-Mata:'}
              </span>
              <span>
                {isQcTester
                  ? lang === 'en'
                    ? 'QC / Tester owns independent QC-2 sign-off.'
                    : 'Penguji QC memegang persetujuan QC-2 independen.'
                  : canApproveException
                    ? lang === 'en'
                      ? 'Lead Tech / Owner can approve exceptions and complete QC-2.'
                      : 'Kepala Teknisi / Pemilik dapat menyetujui pengecualian dan QC-2.'
                    : lang === 'en'
                      ? 'Technician completes QC-1 self-check before independent QC-2.'
                      : 'Teknisi menyelesaikan uji mandiri QC-1 sebelum QC-2 independen.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span translate="no" className="font-mono text-xs font-semibold text-slate-900">
                {ticket.id}
              </span>
              <StatusBadge stage={ticket.stage} lang={lang} />
              {primaryIssue && primaryIssue.reworkCount > 0 && (
                <Badge variant="amber">
                  Rework #{primaryIssue.reworkCount} ({primaryIssue.lastReworkCause})
                </Badge>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Pending QA Exception Approval Card */}
      {pendingException && (
        <div data-testid="pending-qa-exception-card">
          <Card className="border-amber-200 bg-amber-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? `Pending QA Exception (${pendingException.id})`
                      : `Menunggu Pengecualian QA (${pendingException.id})`}
                  </span>
                </div>
                <p className="mt-1 text-sm text-amber-950">{pendingException.notes}</p>
              </div>
              {canApproveException ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setDecisionModalOpen(true)}
                >
                  {lang === 'en' ? 'Review & Decide Exception' : 'Tinjau & Putuskan'}
                </Button>
              ) : (
                <Badge variant="amber">
                  {lang === 'en' ? 'Awaiting Lead Tech / Owner' : 'Menunggu Kepala Teknisi / Pemilik'}
                </Badge>
              )}
            </div>
          </Card>
        </div>
      )}

      {approvalFeedback && (
        <InlineAlert tone={approvalFeedback.ok ? 'success' : 'danger'}>
          {approvalFeedback.text}
        </InlineAlert>
      )}

      {/* 3-Step QA Release Wizard */}
      <StepperWizard
        steps={qaSteps}
        currentStep={wizardStep}
        onStepSelect={(idx) => setWizardStep(idx)}
        onBack={() => setWizardStep((s) => Math.max(0, s - 1))}
        onNext={() => setWizardStep((s) => Math.min(2, s + 1))}
        onFinish={() => setActiveModule('pos')}
        finishLabel={
          ticket.stage === 'ready_for_pickup'
            ? lang === 'en'
              ? 'Proceed to POS Checkout →'
              : 'Lanjut ke Kasir & Serah Terima →'
            : lang === 'en'
              ? 'Open POS Queue'
              : 'Buka Antrean Kasir'
        }
      >
        {/* STEP 1: Functional Verification */}
        {wizardStep === 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Step 1 · 4-Valued Functional Inspection'
                    : 'Langkah 1 · Pemeriksaan Fungsi 4-Status'}
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
                <Badge variant="green">
                  {passCount} {lang === 'en' ? 'Pass' : 'Lulus'}
                </Badge>
                <Badge variant={failedChecks.length > 0 ? 'red' : 'neutral'}>
                  {failedChecks.length} {lang === 'en' ? 'Fail' : 'Gagal'}
                </Badge>
                <Badge variant={unableCount > 0 ? 'amber' : 'neutral'}>
                  {unableCount} {lang === 'en' ? 'Blocked' : 'Tertunda'}
                </Badge>
              </div>
            </div>

            {hasInvalidatedChecks && (
              <InlineAlert tone="warning">
                {lang === 'en'
                  ? 'A recent repair action invalidated previous checks — please re-verify each function.'
                  : 'Tindakan perbaikan baru membatalkan uji sebelumnya — mohon uji ulang setiap fungsi.'}
              </InlineAlert>
            )}

            {hasRegression && (
              <InlineAlert
                tone={hasExceptionWaiver ? 'warning' : 'danger'}
                title={hasExceptionWaiver ? 'REGRESSION WAIVED' : 'REGRESSION HARD BLOCK'}
              >
                <p className="text-xs">
                  {regressions.map((r) => (lang === 'en' ? r.labelEn : r.labelId)).join(', ')} —{' '}
                  {hasExceptionWaiver
                    ? `${ticket.qaSignoff?.managerExceptionNote}`
                    : lang === 'en'
                      ? 'Item passed at check-in but fails in QA. Route to Internal Rework or request an exception waiver in Step 2.'
                      : 'Berfungsi saat masuk namun gagal di QA. Arahkan ke Perbaikan Ulang atau ajukan pengecualian di Langkah 2.'}
                </p>
              </InlineAlert>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {qualityChecks.map((qc) => {
                const isRegression =
                  qc.intakeBaseline === 'pass' && qc.qaOutcome === 'fail';
                const isEditingBlock = pendingBlockEdit?.key === qc.key;

                return (
                  <div
                    key={qc.key}
                    data-testid={`qc-checkpoint-${qc.key}`}
                    className={`rounded-xl border p-3.5 ${
                      isRegression
                        ? 'border-rose-300 bg-rose-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {lang === 'en' ? qc.labelEn : qc.labelId}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                          <span>
                            {lang === 'en' ? 'Check-in:' : 'Awal:'}{' '}
                            <strong>{outcomeLabel(qc.intakeBaseline, lang)}</strong>
                          </span>
                          {isRegression && (
                            <Badge variant="red">
                              {`REGRESSION (${qc.intakeBaseline} → ${qc.qaOutcome})`}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <Badge variant={outcomeBadgeVariant(qc.qaOutcome)}>
                        {outcomeLabel(qc.qaOutcome, lang)}
                      </Badge>
                    </div>

                    {qc.blockReason && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                        {lang === 'en' ? 'Note:' : 'Catatan:'} {qc.blockReason}
                      </p>
                    )}

                    {/* Single 4-Button Outcome Grid (replaces duplicate select) */}
                    <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {OUTCOME_OPTIONS.map((opt) => {
                        const active = qc.qaOutcome === opt.value;
                        const activeCls =
                          opt.value === 'pass'
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : opt.value === 'fail'
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : opt.value === 'unable_to_test'
                                ? 'border-amber-700 bg-amber-700 text-white'
                                : 'border-slate-700 bg-slate-700 text-white';

                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => handleOutcomeChange(qc, opt.value)}
                            className={`min-h-[40px] rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                              active
                                ? activeCls
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {lang === 'en' ? opt.labelEn : opt.labelId}
                          </button>
                        );
                      })}
                    </div>

                    {/* Inline Block Reason Box right underneath active row */}
                    {isEditingBlock && pendingBlockEdit && (
                      <div className="mt-3 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <label
                          htmlFor={`block-reason-${qc.key}`}
                          className="block text-xs font-semibold text-amber-950"
                        >
                          {lang === 'en'
                            ? 'Why can this item not be tested?'
                            : 'Mengapa bagian ini tidak dapat diuji?'}
                        </label>
                        <input
                          id={`block-reason-${qc.key}`}
                          type="text"
                          aria-label={`Block reason for ${qc.key}`}
                          value={pendingBlockEdit.reason}
                          onChange={(e) => {
                            setPendingBlockEdit({ ...pendingBlockEdit, reason: e.target.value });
                            if (blockReasonError) setBlockReasonError(null);
                          }}
                          placeholder={
                            lang === 'en'
                              ? 'e.g. Customer declined cleaning, biometric hardware absent…'
                              : 'mis. Pelanggan menolak pembersihan, sensor tidak ada…'
                          }
                          className="min-h-[42px] w-full rounded-lg border border-amber-300 bg-white px-3 text-base text-slate-900 sm:text-sm"
                        />
                        {blockReasonError && (
                          <p role="alert" className="text-xs font-medium text-rose-700">
                            {blockReasonError}
                          </p>
                        )}
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setPendingBlockEdit(null);
                              setBlockReasonError(null);
                            }}
                          >
                            {lang === 'en' ? 'Cancel' : 'Batal'}
                          </Button>
                          <Button variant="primary" size="sm" onClick={handleSaveBlockReason}>
                            {lang === 'en' ? 'Save Outcome' : 'Simpan Status'}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: Disposition & Calibration */}
        {wizardStep === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                {lang === 'en'
                  ? 'Step 2 · Issue Disposition & OEM Calibration'
                  : 'Langkah 2 · Disposisi Kendala & Kalibrasi OEM'}
              </h2>
            </div>

            {!hasRegression && failedChecks.length === 0 && !requiresCalibration && (
              <InlineAlert tone="success">
                {lang === 'en'
                  ? 'All checks passed with no regressions or pending calibration. Proceed to Step 3 to seal and sign off.'
                  : 'Semua pemeriksaan lulus tanpa regresi atau kalibrasi tertunda. Lanjut ke Langkah 3 untuk segel & rilis.'}
              </InlineAlert>
            )}

            {reworkMessage && <InlineAlert tone="info">{reworkMessage}</InlineAlert>}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Coded Internal Rework */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-rose-700" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Send Back for Internal Rework' : 'Kirim untuk Perbaikan Ulang'}
                  </h3>
                </div>
                <div>
                  <label
                    htmlFor="qa-rework-cause"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {lang === 'en' ? 'Rework Cause Code' : 'Kode Penyebab'}
                  </label>
                  <select
                    id="qa-rework-cause"
                    aria-label="Rework Cause Code"
                    value={reworkCause}
                    onChange={(e) => setReworkCause(e.target.value as ReworkCauseCode)}
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm"
                  >
                    {REWORK_CAUSES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {lang === 'en' ? c.labelEn : c.labelId}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="qa-rework-notes"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    {lang === 'en' ? 'Rework Bench Instructions' : 'Instruksi Meja Teknisi'}
                  </label>
                  <textarea
                    id="qa-rework-notes"
                    aria-label="Rework Bench Instructions"
                    rows={2}
                    value={reworkNotes}
                    onChange={(e) => setReworkNotes(e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'Describe failing function and bench correction needed…'
                        : 'Jelaskan kendala dan perbaikan ulang yang diperlukan…'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-base sm:text-sm"
                  />
                </div>
                <Button variant="danger" onClick={handleSendRework}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {lang === 'en' ? 'Send to Internal Rework' : 'Kirim ke Internal Rework'}
                </Button>
              </div>

              {/* Pre-Existing Defect Exception */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Pre-Existing Defect Exception' : 'Pengecualian Cacat Pra-Ada'}
                  </h3>
                </div>

                {isQcTester && !canApproveException ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-600">
                      {lang === 'en'
                        ? 'Request Lead Tech or Owner approval if a failure existed prior to repair.'
                        : 'Ajukan persetujuan Kepala Teknisi atau Pemilik jika kerusakan sudah ada sebelum servis.'}
                    </p>
                    <Button variant="secondary" onClick={() => setExceptionSheetOpen(true)}>
                      {lang === 'en' ? 'Request QA Exception' : 'Ajukan Pengecualian QA'}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div>
                      <label
                        htmlFor="qa-exception-note"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        {lang === 'en'
                          ? 'Customer Disclosure Waiver Note'
                          : 'Catatan Persetujuan Pelanggan'}
                      </label>
                      <textarea
                        id="qa-exception-note"
                        rows={2}
                        value={exceptionNote}
                        onChange={(e) => setExceptionNote(e.target.value)}
                        placeholder={
                          lang === 'en'
                            ? 'Customer confirmed pre-existing defect…'
                            : 'Pelanggan menyetujui kondisi pra-ada…'
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-base sm:text-sm"
                      />
                    </div>
                    <Button
                      variant="secondary"
                      disabled={!canApproveException || !hasRegression}
                      onClick={() => handleSignoff('qc2', true)}
                    >
                      {lang === 'en'
                        ? 'Approve Exception & Release (QC-2)'
                        : 'Setujui Pengecualian & Rilis (QC-2)'}
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* OEM Calibration Gate */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'OEM Part Calibration & Pairing' : 'Kalibrasi & Pairing OEM'}
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                    <label className="flex min-h-[40px] cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={requiresCalibration}
                        onChange={(e) =>
                          setCalibrationOverride({
                            ticketId: ticket.id,
                            requires: e.target.checked,
                            verified: calibrationVerified,
                          })
                        }
                        className="h-4 w-4 rounded accent-indigo-700"
                      />
                      <span>
                        {lang === 'en'
                          ? 'OEM calibration required for this repair'
                          : 'Perlu kalibrasi OEM untuk perbaikan ini'}
                      </span>
                    </label>
                    <label className="flex min-h-[40px] cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={calibrationVerified}
                        onChange={(e) =>
                          setCalibrationOverride({
                            ticketId: ticket.id,
                            requires: requiresCalibration,
                            verified: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded accent-emerald-700"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Calibration & OEM pairing verified'
                          : 'Kalibrasi & pairing OEM terverifikasi'}
                      </span>
                    </label>
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={handleVerifyCalibration}>
                  {lang === 'en' ? 'Verify Calibration' : 'Verifikasi Kalibrasi'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Seal, Legal Disclosures & Sign-Off */}
        {wizardStep === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                {lang === 'en'
                  ? 'Step 3 · Seal, Disclosures & Final Sign-Off'
                  : 'Langkah 3 · Segel, Pengungkapan & Persetujuan Akhir'}
              </h2>
            </div>

            {gateError && <InlineAlert tone="danger">{gateError}</InlineAlert>}
            {gateSuccess && (
              <InlineAlert tone="success">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{gateSuccess}</span>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveModule('pos')}
                  >
                    {lang === 'en' ? 'Go to Checkout' : 'Lanjut ke Kasir'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </InlineAlert>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <label
                    htmlFor="qa-tamper-seal"
                    className="mb-1.5 block text-xs font-semibold text-slate-800"
                  >
                    {lang === 'en' ? 'Warranty Tamper Seal ID' : 'ID Segel Garansi'}
                  </label>
                  <input
                    id="qa-tamper-seal"
                    type="text"
                    spellCheck={false}
                    value={tamperSealId}
                    onChange={(e) => setTamperSealId(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-base sm:text-sm"
                  />
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={lciChecked}
                    onChange={(e) => setLciChecked(e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-700"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Internal Liquid Indicator (LCI) verified intact'
                      : 'Indikator cairan internal (LCI) dipastikan utuh'}
                  </span>
                </label>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={ipDisclosureChecked}
                    onChange={(e) => setIpDisclosureChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-indigo-700"
                  />
                  <span>
                    {lang === 'en'
                      ? 'IP water-resistance non-recertification disclosure confirmed (Required for QC-2)'
                      : 'Pernyataan ketahanan air IP tidak disertifikasi ulang (Wajib untuk QC-2)'}
                  </span>
                </label>

                <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={nonOemDisclosureChecked}
                    onChange={(e) => setNonOemDisclosureChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-indigo-700"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Non-OEM part pairing notice disclosed if applicable (Optional)'
                      : 'Pemberitahuan komponen non-OEM disampaikan bila relevan (Opsional)'}
                  </span>
                </label>
              </div>

              <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-white p-4">
                <div className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {lang === 'en' ? 'Authenticated Inspector' : 'Pemeriksa Terautentikasi'}
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900">
                    {authenticatedActorName}{' '}
                    <span className="ml-1 text-xs font-normal text-slate-600">
                      ({ROLE_LABELS[effectiveRole][lang]})
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-slate-600">
                    <div>
                      QC-1: <strong>{ticket.qaSignoff?.qc1By ?? '—'}</strong>
                    </div>
                    <div>
                      QC-2: <strong>{ticket.qaSignoff?.qc2By ?? '—'}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Button
                    variant="secondary"
                    disabled={!canSignQc1}
                    onClick={() => handleSignoff('qc1')}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {lang === 'en' ? 'Sign Off QC-1' : 'Setujui QC-1'}
                  </Button>
                  <Button
                    variant="primary"
                    disabled={!canSignQc2}
                    onClick={() => handleSignoff('qc2')}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    {lang === 'en' ? 'Sign Off QC-2' : 'Setujui QC-2'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </StepperWizard>

      {/* Request QA Exception FormSheet (qc_tester) */}
      <FormSheet
        open={exceptionSheetOpen}
        onClose={() => setExceptionSheetOpen(false)}
        title={lang === 'en' ? 'Request QA Exception' : 'Ajukan Pengecualian QA'}
        subtitle={`${ticket.id} — ${ticket.device.model}`}
        onSubmit={handleRequestQaException}
        submitLabel={lang === 'en' ? 'Submit Exception Request' : 'Kirim Permintaan'}
      >
        <div>
          <label
            htmlFor="qa-exception-request-notes"
            className="mb-1.5 block text-xs font-medium text-slate-800"
          >
            {lang === 'en'
              ? 'Pre-Existing Defect & Disclosure Notes'
              : 'Catatan Cacat Pra-Ada & Pengungkapan'}
          </label>
          <textarea
            id="qa-exception-request-notes"
            rows={3}
            value={exceptionRequestNotes}
            onChange={(e) => {
              setExceptionRequestNotes(e.target.value);
              setExceptionRequestError(null);
            }}
            placeholder={
              lang === 'en'
                ? 'Document why this pre-existing issue should be waived…'
                : 'Jelaskan mengapa kendala pra-ada ini layak dikecualikan…'
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
          />
          {exceptionRequestError && (
            <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
              {exceptionRequestError}
            </p>
          )}
        </div>
      </FormSheet>

      {/* ApprovalDecisionModal: Pending QA Exception */}
      {pendingException && (
        <ApprovalDecisionModal
          open={decisionModalOpen}
          onClose={() => setDecisionModalOpen(false)}
          title={
            lang === 'en'
              ? 'Decide QA Pre-Existing Exception'
              : 'Putuskan Pengecualian QA Pra-Ada'
          }
          summary={`${pendingException.title} — ${pendingException.notes}`}
          onDecide={(decision, reason) => {
            const res = decideApproval(pendingException.id, decision, reason);
            if (!res.ok) {
              setApprovalFeedback({ ok: false, text: res.error ?? 'Decision failed.' });
            } else {
              setApprovalFeedback({
                ok: true,
                text:
                  decision === 'approved'
                    ? lang === 'en'
                      ? `Approved ${pendingException.id}: ${ticket.id} released to Ready for Pickup.`
                      : `Disetujui ${pendingException.id}: ${ticket.id} dirilis ke Siap Diambil.`
                    : lang === 'en'
                      ? `Rejected ${pendingException.id}: ${ticket.id} returned to In Repair.`
                      : `Ditolak ${pendingException.id}: ${ticket.id} dikembalikan ke Dalam Perbaikan.`,
              });
            }
          }}
        />
      )}

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'qa',
  order: 5,
  titleEn: '4-Valued QA / QC & Rework',
  titleId: 'QA / QC 4-Nilai & Pengerjaan Ulang',
  shortTitleEn: 'QA / QC',
  shortTitleId: 'QA / QC',
  iconName: 'ShieldCheck',
  Component: QaModule,
};
