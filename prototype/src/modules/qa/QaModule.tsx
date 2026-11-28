import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Card,
  EmptyState,
  RoleGateBanner,
  SectionHeader,
} from '../../components/UiPrimitives';
import { STAGE_LABELS } from '../../i18n/translations';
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
  { value: 'PART_DEFECT', labelEn: 'PART_DEFECT — Defective Part', labelId: 'PART_DEFECT — Suku Cadang Cacat' },
  { value: 'WORKMANSHIP', labelEn: 'WORKMANSHIP — Assembly / Soldering', labelId: 'WORKMANSHIP — Pengerjaan / Solder' },
  { value: 'MISDIAGNOSIS', labelEn: 'MISDIAGNOSIS — Root Cause Missed', labelId: 'MISDIAGNOSIS — Salah Diagnosis' },
  { value: 'NEW_DAMAGE', labelEn: 'NEW_DAMAGE — Bench / Handling', labelId: 'NEW_DAMAGE — Kerusakan Baru' },
  { value: 'SOFTWARE_OS', labelEn: 'SOFTWARE_OS — Firmware / Calibration', labelId: 'SOFTWARE_OS — Firmware / Kalibrasi' },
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
    role,
    policy,
    tickets,
    selectedTicket,
    setSelectedTicketId,
    partInstances,
    setQualityCheckOutcome,
    submitQaSignoff,
    sendToInternalRework,
    completeCalibration,
  } = useShopStore();

  const ticket = selectedTicket ?? tickets[0];
  const primaryIssue = ticket?.issues[0];

  // Draft editing state for unable_to_test / not_applicable blockReason validation
  const [pendingBlockEdit, setPendingBlockEdit] = useState<{
    key: string;
    outcome: 'unable_to_test' | 'not_applicable';
    reason: string;
  } | null>(null);
  const [blockReasonError, setBlockReasonError] = useState<string | null>(null);

  // Rework state
  const [reworkCause, setReworkCause] = useState<ReworkCauseCode>('WORKMANSHIP');
  const [reworkNotes, setReworkNotes] = useState<string>('');
  const [reworkMessage, setReworkMessage] = useState<string | null>(null);

  // Manager exception waiver
  const [exceptionNote, setExceptionNote] = useState<string>('');
  const canApproveException = role === 'owner' || policy.shopMode === 'solo_counter';

  // 3-tier signoff & hygiene/legal gate
  const [qc1Approver, setQc1Approver] = useState<string>('Andi (Tech L2)');
  const [qc2Approver, setQc2Approver] = useState<string>('Budi (Lead)');
  const [qc3Approver, setQc3Approver] = useState<string>(ticket?.customer.name ?? 'Customer');
  const [lciChecked, setLciChecked] = useState<boolean>(true);
  const [tamperSealId, setTamperSealId] = useState<string>('SEAL-2026-006');
  const [ipDisclosureChecked, setIpDisclosureChecked] = useState<boolean>(false);
  const [nonOemDisclosureChecked, setNonOemDisclosureChecked] = useState<boolean>(false);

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

  const requiresCalibration =
    calibrationOverride?.ticketId === ticket?.id && calibrationOverride.requires !== undefined
      ? calibrationOverride.requires
      : derivedRequiresCalibration;

  const calibrationVerified =
    calibrationOverride?.ticketId === ticket?.id && calibrationOverride.verified !== undefined
      ? calibrationOverride.verified
      : derivedCalibrationDone;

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
      qaOutcome: intakeBaseline,
    }));
  }, [ticket, primaryIssue]);

  useEffect(() => {
    setPendingBlockEdit(null);
    setBlockReasonError(null);
    setReworkMessage(null);
    setGateError(null);
    setGateSuccess(null);
    setQc3Approver(ticket?.customer.name ?? 'Customer');
    setTamperSealId(ticket?.qaSignoff?.tamperSealId ?? `SEAL-${ticket?.id ?? '2026'}`);
    setIpDisclosureChecked(Boolean(ticket?.qaSignoff?.ipDisclosureSigned));
  }, [ticket?.id]);

  if (!ticket) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-10 w-10" />}
        title={lang === 'en' ? 'No Repair Tickets Found' : 'Tidak Ada Tiket Perbaikan'}
        description={
          lang === 'en'
            ? 'Create or select a repair ticket to run 4-valued QA/QC.'
            : 'Buat atau pilih tiket perbaikan untuk menjalankan QA/QC 4-nilai.'
        }
      />
    );
  }

  const regressions = qualityChecks.filter(
    (qc) => qc.intakeBaseline === 'pass' && qc.qaOutcome === 'fail'
  );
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
          ? `blockReason is required when setting "${pendingBlockEdit.outcome}" (chk_block_reason_required).`
          : `blockReason wajib diisi saat memilih "${pendingBlockEdit.outcome}" (chk_block_reason_required).`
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
  };

  const handleSignoff = (tier: 'qc1' | 'qc2' | 'qc3', useException = false) => {
    setGateError(null);
    setGateSuccess(null);

    if (policy.workflowEnforcement === 'hard_gates' && requiresCalibration && !calibrationVerified) {
      setGateError(
        lang === 'en'
          ? 'Release blocked: requiresCalibration is active and calibration is unverified.'
          : 'Rilis diblokir: requiresCalibration aktif dan kalibrasi belum diverifikasi.'
      );
      return;
    }

    const approver =
      tier === 'qc1' ? qc1Approver : tier === 'qc2' ? qc2Approver : qc3Approver;
    const noteToUse = useException ? exceptionNote.trim() : ticket.qaSignoff?.managerExceptionNote;

    if (useException && !noteToUse) {
      setGateError(
        lang === 'en'
          ? 'Customer disclosure note is required for a Manager-Approved Pre-Existing Exception.'
          : 'Catatan pengungkapan pelanggan wajib diisi untuk Pengecualian Pra-Ada Manajer.'
      );
      return;
    }

    const result = submitQaSignoff(
      ticket.id,
      tier,
      approver.trim() || role,
      noteToUse || undefined
    );

    if (!result.ok) {
      setGateError(result.error ?? 'QA sign-off blocked.');
      return;
    }

    setGateSuccess(
      lang === 'en'
        ? `${tier.toUpperCase()} signed off. Ticket moved to Ready for Pickup.`
        : `${tier.toUpperCase()} disetujui. Tiket dipindahkan ke Siap Diambil.`
    );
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
        ? `Sent ${ticket.id} to Internal Rework (${reworkCause}) — stage is now In Repair.`
        : `Mengirim ${ticket.id} ke Pengerjaan Ulang Internal (${reworkCause}) — tahap kini Dalam Perbaikan.`
    );
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title={
          lang === 'en' ? '4-Valued QA / QC & Rework' : 'QA / QC 4-Nilai & Pengerjaan Ulang'
        }
        subtitle={
          lang === 'en'
            ? 'Intake-vs-QA Baseline Diff Engine, 4-valued checkpoint matrix, 3-tier sign-off, and coded Internal Rework.'
            : 'Mesin Diff Baseline Intake-vs-QA, matriks 4-nilai, persetujuan 3-tingkat, dan Pengerjaan Ulang Internal berkode.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-medium text-slate-600" htmlFor="qa-ticket-select">
              {lang === 'en' ? 'Ticket:' : 'Tiket:'}
            </label>
            <select
              id="qa-ticket-select"
              aria-label={lang === 'en' ? 'Select QA Ticket' : 'Pilih Tiket QA'}
              value={ticket.id}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-xs"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                </option>
              ))}
            </select>
            {ticket.id !== 'TKT-2026-006' &&
              tickets.some((t) => t.id === 'TKT-2026-006') && (
                <button
                  type="button"
                  onClick={() => setSelectedTicketId('TKT-2026-006')}
                  className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                >
                  {lang === 'en' ? 'Jump to TKT-2026-006 (QA)' : 'Buka TKT-2026-006 (QA)'}
                </button>
              )}
          </div>
        }
      />

      <RoleGateBanner
        allowedRoles={['owner', 'tech_l1', 'tech_l2', 'tech_l3', 'tech_l4']}
        messageEn="QA sign-off and rework routing are restricted to Technicians and Owner/Manager."
        messageId="Persetujuan QA dan rute pengerjaan ulang terbatas untuk Teknisi dan Pemilik/Manajer."
      />

      {/* Ticket Summary Strip */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">{ticket.id}</span>
              <Badge variant={ticket.stage === 'qa_qc' ? 'blue' : ticket.stage === 'ready_for_pickup' ? 'green' : 'amber'}>
                {STAGE_LABELS[ticket.stage][lang]}
              </Badge>
              {primaryIssue && (
                <Badge variant="purple">
                  {primaryIssue.kbId} · {primaryIssue.requiredSkill}
                </Badge>
              )}
              {primaryIssue && primaryIssue.reworkCount > 0 && (
                <Badge variant="red">
                  {lang === 'en'
                    ? `Rework #${primaryIssue.reworkCount} (${primaryIssue.lastReworkCause})`
                    : `Rework #${primaryIssue.reworkCount} (${primaryIssue.lastReworkCause})`}
                </Badge>
              )}
            </div>
            <p className="text-sm text-slate-600">
              {ticket.device.brand} {ticket.device.model} · {ticket.customer.name}
              {primaryIssue ? ` — ${lang === 'en' ? primaryIssue.titleEn : primaryIssue.titleId}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant={hasRegression ? 'red' : 'green'}>
              {hasRegression
                ? `${regressions.length} ${lang === 'en' ? 'Regression(s)' : 'Regresi'}`
                : lang === 'en'
                ? '0 Regressions'
                : '0 Regresi'}
            </Badge>
            {hasInvalidatedChecks && (
              <Badge variant="amber">
                {lang === 'en' ? 'Prior QC Invalidated' : 'QC Sebelumnya Dibatalkan'}
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {/* REGRESSION HARD BLOCK Banner */}
      {hasRegression && (
        <div
          role="alert"
          className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-red-900 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div className="flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold tracking-wide uppercase text-red-800">
                  REGRESSION HARD BLOCK
                </h3>
                {hasExceptionWaiver && (
                  <Badge variant="amber">
                    {lang === 'en' ? 'Exception Waiver Recorded' : 'Pengecualian Tercatat'}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-red-800">
                {lang === 'en'
                  ? 'Intake-passing feature(s) failed in Post-Repair QA. Release to ready_for_pickup is blocked:'
                  : 'Fitur yang lulus saat Intake gagal pada QA Pasca-Perbaikan. Rilis ke Siap Diambil diblokir:'}
              </p>
              <ul className="list-disc pl-5 text-xs font-medium text-red-900">
                {regressions.map((r) => (
                  <li key={r.key}>
                    {lang === 'en' ? r.labelEn : r.labelId} ({r.intakeBaseline} → {r.qaOutcome})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Alerts */}
      {blockReasonError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <XCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{blockReasonError}</span>
        </div>
      )}

      {gateError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <XCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{gateError}</span>
        </div>
      )}

      {gateSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{gateSuccess}</span>
        </div>
      )}

      {reworkMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
        >
          <RotateCcw className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{reworkMessage}</span>
        </div>
      )}

      {/* 4-Valued QC Matrix & Intake-vs-QA Baseline Diff Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'en'
                ? 'Intake-vs-QA Baseline Diff & 4-Valued QC Matrix'
                : 'Diff Baseline Intake-vs-QA & Matriks QC 4-Nilai'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? 'Select pass, fail, unable_to_test, or not_applicable. blockReason is mandatory for unable_to_test / not_applicable.'
                : 'Pilih pass, fail, unable_to_test, atau not_applicable. blockReason wajib untuk unable_to_test / not_applicable.'}
            </p>
          </div>
          <Badge variant="neutral">{qualityChecks.length} checkpoints</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-semibold text-slate-600">
                <th className="px-4 py-2.5">{lang === 'en' ? 'Checkpoint' : 'Titik Uji'}</th>
                <th className="px-4 py-2.5">{lang === 'en' ? 'Intake Baseline' : 'Baseline Intake'}</th>
                <th className="px-4 py-2.5">{lang === 'en' ? 'Post-Repair QA' : 'QA Pasca-Perbaikan'}</th>
                <th className="px-4 py-2.5">{lang === 'en' ? 'Diff / Status' : 'Diff / Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {qualityChecks.map((qc) => {
                const isRegression = qc.intakeBaseline === 'pass' && qc.qaOutcome === 'fail';
                const isFixed = qc.intakeBaseline === 'fail' && qc.qaOutcome === 'pass';
                const isEditingBlock = pendingBlockEdit?.key === qc.key;

                return (
                  <tr
                    key={qc.key}
                    className={isRegression ? 'bg-red-50/60' : 'hover:bg-slate-50/70'}
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">
                        {lang === 'en' ? qc.labelEn : qc.labelId}
                      </div>
                      <div className="font-mono text-xs text-slate-400">{qc.key}</div>
                      {qc.blockReason && !isEditingBlock && (
                        <div className="mt-1 text-xs text-amber-800">
                          {lang === 'en' ? 'Reason:' : 'Alasan:'} {qc.blockReason}
                        </div>
                      )}
                      {isEditingBlock && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Block reason for ${qc.key}`}
                            placeholder={
                              lang === 'en'
                                ? 'Enter mandatory blockReason...'
                                : 'Masukkan blockReason wajib...'
                            }
                            value={pendingBlockEdit.reason}
                            onChange={(e) =>
                              setPendingBlockEdit({
                                ...pendingBlockEdit,
                                reason: e.target.value,
                              })
                            }
                            className="w-60 rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={handleSaveBlockReason}
                            className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700"
                          >
                            {lang === 'en' ? 'Save Outcome' : 'Simpan Hasil'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPendingBlockEdit(null);
                              setBlockReasonError(null);
                            }}
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                          >
                            {lang === 'en' ? 'Cancel' : 'Batal'}
                          </button>
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-2.5">
                      <Badge variant={outcomeBadgeVariant(qc.intakeBaseline)}>
                        {outcomeLabel(qc.intakeBaseline, lang)}
                      </Badge>
                    </td>

                    <td className="px-4 py-2.5">
                      <select
                        aria-label={`QA outcome for ${qc.key}`}
                        value={isEditingBlock ? pendingBlockEdit.outcome : qc.qaOutcome}
                        onChange={(e) => handleOutcomeChange(qc, e.target.value as TestOutcome)}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                      >
                        {OUTCOME_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'en' ? opt.labelEn : opt.labelId}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isRegression && (
                          <Badge variant="red">
                            <AlertTriangle className="h-3 w-3" />
                            REGRESSION (pass → fail)
                          </Badge>
                        )}
                        {isFixed && (
                          <Badge variant="green">
                            <CheckCircle2 className="h-3 w-3" />
                            FIXED (fail → pass)
                          </Badge>
                        )}
                        {!isRegression && !isFixed && (
                          <Badge variant={outcomeBadgeVariant(qc.qaOutcome)}>
                            {qc.intakeBaseline === qc.qaOutcome
                              ? lang === 'en'
                                ? 'Unchanged'
                                : 'Tetap'
                              : `${qc.intakeBaseline} → ${qc.qaOutcome}`}
                          </Badge>
                        )}
                        {qc.invalidatedByActionId && (
                          <Badge variant="amber">
                            {lang === 'en'
                              ? `Invalidated (${qc.invalidatedByActionId})`
                              : `Dibatalkan (${qc.invalidatedByActionId})`}
                          </Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Bottom Grid: Internal Rework + Exception Waiver & 3-Tier Sign-off / Hygiene Gate */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Coded Internal Rework & Manager Exception Waiver */}
        <div className="space-y-5">
          <Card className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'en' ? 'Coded Internal Rework Loop' : 'Loop Pengerjaan Ulang Internal'}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? 'Bounces the ServiceIssue back to in_repair with a coded root cause and logs an audit event.'
                : 'Mengembalikan ServiceIssue ke in_repair dengan kode penyebab dan mencatat log audit.'}
            </p>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700" htmlFor="rework-cause-select">
                {lang === 'en' ? 'Rework Cause Code' : 'Kode Penyebab Rework'}
              </label>
              <select
                id="rework-cause-select"
                aria-label={lang === 'en' ? 'Rework Cause Code' : 'Kode Penyebab Rework'}
                value={reworkCause}
                onChange={(e) => setReworkCause(e.target.value as ReworkCauseCode)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                {REWORK_CAUSES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {lang === 'en' ? c.labelEn : c.labelId}
                  </option>
                ))}
              </select>

              <label className="block text-xs font-medium text-slate-700" htmlFor="rework-notes-input">
                {lang === 'en' ? 'Rework Bench Instructions' : 'Instruksi Meja Kerja Rework'}
              </label>
              <textarea
                id="rework-notes-input"
                rows={2}
                value={reworkNotes}
                onChange={(e) => setReworkNotes(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'e.g., Reseat bottom sub-board mic flex and re-test audio...'
                    : 'mis. Pasang ulang fleksibel mic sub-board dan uji ulang audio...'
                }
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800"
              />

              <button
                type="button"
                onClick={handleSendRework}
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Send to Internal Rework' : 'Kirim ke Internal Rework'}
              </button>
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-purple-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Manager-Approved Pre-Existing Exception'
                    : 'Pengecualian Pra-Ada Disetujui Manajer'}
                </h3>
              </div>
              <Badge variant={canApproveException ? 'green' : 'neutral'}>
                {canApproveException ? 'Authorized' : 'Owner / Solo Only'}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? 'Overrides a Regression Hard Block only when the customer acknowledges a pre-existing defect.'
                : 'Mengesampingkan Blokir Keras Regresi hanya jika pelanggan menyetujui cacat pra-ada.'}
            </p>
            <textarea
              rows={2}
              aria-label="Customer disclosure note"
              value={exceptionNote}
              onChange={(e) => setExceptionNote(e.target.value)}
              disabled={!canApproveException}
              placeholder={
                lang === 'en'
                  ? 'Customer disclosure note (required for waiver)...'
                  : 'Catatan pengungkapan pelanggan (wajib untuk pengecualian)...'
              }
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 disabled:bg-slate-100"
            />
            <button
              type="button"
              disabled={!canApproveException}
              onClick={() => handleSignoff('qc2', true)}
              className="rounded-md bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {lang === 'en'
                ? 'Approve Exception & Release (QC-2)'
                : 'Setujui Pengecualian & Rilis (QC-2)'}
            </button>
          </Card>
        </div>

        {/* Right: Hygiene/Legal Release Gate & 3-Tier Sign-Off */}
        <Card className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'en'
                ? '3-Tier Sign-Off & Hygiene / Legal Release Gate'
                : 'Persetujuan 3-Tingkat & Gerbang Rilis Kebersihan / Hukum'}
            </h3>
          </div>

          {/* Hygiene, Seal, Calibration & Legal Checklist */}
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <label className="flex items-center gap-2 text-slate-800">
              <input
                type="checkbox"
                checked={lciChecked}
                onChange={(e) => setLciChecked(e.target.checked)}
              />
              <span>
                {lang === 'en'
                  ? 'LCI sticker inspected & intact post-repair'
                  : 'Stiker LCI diperiksa & utuh pasca-perbaikan'}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <label className="font-medium text-slate-700" htmlFor="tamper-seal-input">
                {lang === 'en' ? 'Tamper-Evident Warranty Seal:' : 'Segel Garansi Anti-Rusak:'}
              </label>
              <input
                id="tamper-seal-input"
                type="text"
                value={tamperSealId}
                onChange={(e) => setTamperSealId(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
              <div className="space-y-1">
                <label className="flex items-center gap-2 font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={requiresCalibration}
                    onChange={(e) =>
                      setCalibrationOverride((prev) => ({
                        ticketId: ticket.id,
                        requires: e.target.checked,
                        verified: prev?.ticketId === ticket.id ? prev.verified : calibrationVerified,
                      }))
                    }
                  />
                  <span>requiresCalibration</span>
                </label>
                {requiresCalibration && (
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={calibrationVerified}
                      onChange={(e) =>
                        setCalibrationOverride((prev) => ({
                          ticketId: ticket.id,
                          requires:
                            prev?.ticketId === ticket.id ? prev.requires : requiresCalibration,
                          verified: e.target.checked,
                        }))
                      }
                    />
                    <span>
                      {lang === 'en'
                        ? 'Calibration & OEM pairing verified'
                        : 'Kalibrasi & pairing OEM terverifikasi'}
                    </span>
                  </label>
                )}
              </div>
              {requiresCalibration && !calibrationVerified && (
                <button
                  type="button"
                  onClick={handleVerifyCalibration}
                  className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {lang === 'en' ? 'Verify Calibration' : 'Verifikasi Kalibrasi'}
                </button>
              )}
            </div>

            <label className="flex items-start gap-2 border-t border-slate-200 pt-2 text-slate-800">
              <input
                type="checkbox"
                checked={ipDisclosureChecked}
                onChange={(e) => setIpDisclosureChecked(e.target.checked)}
              />
              <span>
                {lang === 'en'
                  ? 'Mandatory IP water-resistance non-recertification disclosure acknowledged'
                  : 'Pengungkapan wajib non-resertifikasi ketahanan air IP disetujui'}
              </span>
            </label>

            <label className="flex items-start gap-2 text-slate-800">
              <input
                type="checkbox"
                checked={nonOemDisclosureChecked}
                onChange={(e) => setNonOemDisclosureChecked(e.target.checked)}
              />
              <span>
                {lang === 'en'
                  ? 'Non-OEM / aftermarket part disclosure (if applicable) acknowledged'
                  : 'Pengungkapan suku cadang non-OEM / aftermarket (jika ada) disetujui'}
              </span>
            </label>
          </div>

          {/* 3-Tier QC-1 / QC-2 / QC-3 Sign-Off Controls */}
          <div className="space-y-3">
            {/* QC-1 */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  QC-1 · {lang === 'en' ? 'Technician Self-Check' : 'Pemeriksaan Mandiri Teknisi'}
                </div>
                {ticket.qaSignoff?.qc1By && (
                  <div className="text-xs text-emerald-700">
                    Signed: {ticket.qaSignoff.qc1By}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="QC-1 Approver"
                  value={qc1Approver}
                  onChange={(e) => setQc1Approver(e.target.value)}
                  className="w-32 rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSignoff('qc1')}
                  className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Sign Off QC-1
                </button>
              </div>
            </div>

            {/* QC-2 */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <span>
                    QC-2 · {lang === 'en' ? 'Four-Eyes Peer / Lead Check' : 'Pemeriksaan Rekan / Lead'}
                  </span>
                  {policy.shopMode === 'solo_counter' && (
                    <Badge variant="amber">Self-QC Fallback</Badge>
                  )}
                </div>
                {ticket.qaSignoff?.qc2By && (
                  <div className="text-xs text-emerald-700">
                    Signed: {ticket.qaSignoff.qc2By}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="QC-2 Approver"
                  value={qc2Approver}
                  onChange={(e) => setQc2Approver(e.target.value)}
                  className="w-32 rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSignoff('qc2')}
                  className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Sign Off QC-2
                </button>
              </div>
            </div>

            {/* QC-3 */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  QC-3 · {lang === 'en' ? 'Customer Co-Test at Handover' : 'Uji Bersama Pelanggan'}
                </div>
                {ticket.qaSignoff?.qc3By && (
                  <div className="text-xs text-emerald-700">
                    Signed: {ticket.qaSignoff.qc3By}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="QC-3 Approver"
                  value={qc3Approver}
                  onChange={(e) => setQc3Approver(e.target.value)}
                  className="w-32 rounded border border-slate-300 px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSignoff('qc3')}
                  className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  Sign Off QC-3
                </button>
              </div>
            </div>
          </div>
        </Card>
      </div>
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
