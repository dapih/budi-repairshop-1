import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  PackageX,
  RotateCcw,
  ShieldAlert,
  Sliders,
  SplitSquareHorizontal,
  Stethoscope,
  Terminal,
  Zap,
} from 'lucide-react';
import {
  Badge,
  Card,
  RoleGateBanner,
  SectionHeader,
  formatIdr,
} from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type { DiagnosticTelemetry, ModuleDescriptor } from '../../types/domain';
import {
  DCPS_STAGES,
  SCREW_MAP_POINTS,
  classifyDiodeReading,
  computeBayesianHypotheses,
  computeShannonEntropy,
  getRankedTestCatalog,
  getSopStepsForIssue,
  getSroArticle,
  scrubPiiFromLog,
} from './benchHelpers';

const DEFAULT_PANIC_LOG = `panic(cpu 0 caller 0xfffffff012a4): I2C0 PMIC_U3300 NACK timeout
IMEI: 356789101234567 | Contact: +6281234567890 | owner@budirepair.id
thermal_state: nominal | reset_reason: 0x04_VDD_MAIN_OVP`;

export const BenchModule: React.FC = () => {
  const {
    lang,
    role,
    policy,
    tickets,
    selectedTicket,
    setSelectedTicketId,
    reservations,
    partInstances,
    skus,
    vendorRmas,
    movements,
    addTelemetryReading,
    completePreflight,
    toggleSopStep,
    recordRepairAction,
    triggerDoaSwap,
    recordShopBreakage,
    completeCalibration,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<'diagnosis' | 'execution'>('diagnosis');
  const [splitView, setSplitView] = useState(false);

  // Telemetry input state
  const [telKind, setTelKind] = useState<DiagnosticTelemetry['kind']>('diode_mode');
  const [telLabel, setTelLabel] = useState('VDD_MAIN (U3300)');
  const [telValue, setTelValue] = useState('0.002V');
  const [telRedOnGround, setTelRedOnGround] = useState(true);

  // Panic/ADB log simulator state
  const [rawLog, setRawLog] = useState(DEFAULT_PANIC_LOG);
  const [parsedLogResult, setParsedLogResult] = useState<{
    scrubbed: string;
    redactedCount: number;
    detectedFault: string;
  } | null>(null);

  // Timebox & NFF Soak Timer state
  const [timeboxMinutes, setTimeboxMinutes] = useState(25);
  const timeboxLimit = 30;
  const [soakSeconds, setSoakSeconds] = useState(0);
  const [soakRunning, setSoakRunning] = useState(false);

  // Screw Map & Milestone photos
  const [selectedScrewId, setSelectedScrewId] = useState<string>('S1');
  const [milestonePhotos, setMilestonePhotos] = useState<Record<string, boolean>>({
    disassembly: true,
    mid_repair: false,
    post_seal: false,
  });

  // Part Swap & Calibration state
  const [selectedPartId, setSelectedPartId] = useState<string>('');
  const [calibrationType, setCalibrationType] = useState<'True Tone' | 'Repair Assistant' | 'BMS'>(
    'True Tone'
  );
  const [calibrationNotes, setCalibrationNotes] = useState(
    'True Tone & ambient light serials synced'
  );
  const [actionDesc, setActionDesc] = useState('Installed calibrated replacement module');

  // DOA / Breakage modal-free inline inputs
  const [doaReason, setDoaReason] = useState('Dead touch IC on initial bench boot');
  const [breakageNotes, setBreakageNotes] = useState('Flex torn during frame separation');

  const ticket = selectedTicket ?? tickets[0];
  const issue = ticket?.issues[0];

  const sroArticle = useMemo(
    () => (issue ? getSroArticle(issue.kbId) : undefined),
    [issue]
  );

  const hypotheses = useMemo(
    () => (issue ? computeBayesianHypotheses(issue) : []),
    [issue]
  );
  const entropy = useMemo(() => computeShannonEntropy(hypotheses), [hypotheses]);
  const rankedTests = useMemo(() => getRankedTestCatalog(), []);
  const sopSteps = useMemo(
    () => (issue ? getSopStepsForIssue(issue, lang) : []),
    [issue, lang]
  );

  if (!ticket || !issue) {
    return (
      <Card className="p-6 text-sm text-slate-600">
        {lang === 'en' ? 'No active ticket selected.' : 'Belum ada tiket aktif dipilih.'}
      </Card>
    );
  }

  // Preflight checks
  const quoteApproved =
    ticket.quotation?.status === 'approved' || Boolean(ticket.isWarrantyClaim);
  const hasReservation = reservations.some((r) => r.ticketId === ticket.id && r.active);
  const hazmatRequired =
    ticket.safety.swollenBattery ||
    ticket.safety.heatGunProhibited ||
    issue.kbId === 'KB-C02-02';
  const hazmatCleared = !hazmatRequired || ticket.safety.b3HazmatDisposalLogged;
  const hazardClear = !ticket.triage.safetyHoldActive && hazmatCleared;
  const consentOk = ticket.consent.backupAcknowledged;
  const allPreflightReady = quoteApproved && hasReservation && hazardClear && consentOk;

  const isBoardShortKb =
    issue.kbId === 'KB-C04-02' ||
    issue.kbId === 'KB-C11-01' ||
    ticket.safety.voltageInjectionCapped;
  const isDeadBoardDrKb = issue.kbId === 'KB-C12-03';

  const ticketPartInstances = partInstances.filter(
    (p) => p.assignedTicketId === ticket.id || p.status === 'available'
  );
  const activePartInstanceId =
    selectedPartId || ticketPartInstances[0]?.id || 'PI-IP13-OLED-01';
  const defaultSku = skus[0];

  const ticketRmas = vendorRmas.filter((r) => r.ticketId === ticket.id);
  const ticketBreakages = movements.filter(
    (m) => m.ticketId === ticket.id && m.type === 'SHOP_DAMAGE'
  );
  const hasInvalidatedQa =
    issue.repairActions.length > 0 ||
    issue.qualityChecks.some((qc) => Boolean(qc.invalidatedByActionId));

  const handleAddTelemetry = (e: React.FormEvent) => {
    e.preventDefault();
    const isDiodeAbnormal =
      telKind === 'diode_mode' && classifyDiodeReading(telValue).status !== 'NOMINAL';
    const isDcpsAbnormal =
      telKind === 'dcps_rail' &&
      (/short|ovp|latch|0\.00/i.test(telValue) || parseFloat(telValue) > 1.5);
    addTelemetryReading(ticket.id, {
      kind: telKind,
      label: telLabel,
      value: telValue,
      redOnGround: telKind === 'diode_mode' ? telRedOnGround : undefined,
      abnormal: isDiodeAbnormal || isDcpsAbnormal || telKind === 'usb_pd',
    });
  };

  const handleParseLog = () => {
    const res = scrubPiiFromLog(rawLog);
    setParsedLogResult(res);
  };

  const handleLogParsedTelemetry = () => {
    const res = parsedLogResult ?? scrubPiiFromLog(rawLog);
    setParsedLogResult(res);
    addTelemetryReading(ticket.id, {
      kind: 'panic_log',
      label: 'panic-full / adb (PII-scrubbed)',
      value: res.detectedFault,
      abnormal: true,
    });
  };

  const handleRecordRepairAction = () => {
    recordRepairAction(ticket.id, {
      technicianId: ticket.assignedTechId || role,
      skillTier: issue.requiredSkill,
      description: actionDesc,
      partInstanceId: activePartInstanceId,
      skuId: defaultSku?.id,
    });
  };

  const handleCompleteCalibration = () => {
    if (issue.repairActions.length === 0) {
      recordRepairAction(ticket.id, {
        technicianId: ticket.assignedTechId || role,
        skillTier: issue.requiredSkill,
        description: `${calibrationType} calibration prep`,
        partInstanceId: activePartInstanceId,
        skuId: defaultSku?.id,
      });
    }
    completeCalibration(ticket.id, `[${calibrationType}] ${calibrationNotes}`);
  };

  const diodeReadings = issue.telemetry.filter((t) => t.kind === 'diode_mode');
  const usbPdReadings = issue.telemetry.filter((t) => t.kind === 'usb_pd');

  const diagnosisPanel = (
    <div className="space-y-4">
      {/* Safety / SRO Regulatory Banners */}
      {isBoardShortKb && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-semibold">KB-C04-02:</span>{' '}
            {lang === 'en'
              ? 'Voltage injection MUST be current-limited & voltage-capped (voltageInjectionCapped) ONLY after redOnGround Diode Mode screening.'
              : 'Injeksi tegangan WAJIB dibatasi arus & tegangan (voltageInjectionCapped) HANYA setelah skrining Mode Dioda redOnGround.'}
          </div>
        </div>
      )}

      {isDeadBoardDrKb && (
        <div className="flex items-start gap-2.5 rounded-lg border border-purple-300 bg-purple-50 p-3 text-sm text-purple-950">
          <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-purple-600" />
          <div>
            <span className="font-semibold">KB-C12-03:</span>{' '}
            {lang === 'en'
              ? 'Android FBE / Apple Cryptographic Quartet keys are bound to the SoC. Chip-off NAND alone is unreadable without SoC key pairing.'
              : 'Kunci Android FBE / Apple Cryptographic Quartet terikat pada SoC. Chip-off NAND saja tidak dapat dibaca tanpa SoC.'}
          </div>
        </div>
      )}

      {/* Timebox + NFF Soak Timer */}
      <div className="grid gap-3 md:grid-cols-2">
        <Card className="p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              {lang === 'en' ? 'Diagnosis Timebox' : 'Batas Waktu Diagnosa'}
            </span>
            <Badge variant={timeboxMinutes / timeboxLimit >= 0.8 ? 'red' : 'blue'}>
              {timeboxMinutes} / {timeboxLimit} min ({Math.round((timeboxMinutes / timeboxLimit) * 100)}%)
            </Badge>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={40}
              value={timeboxMinutes}
              onChange={(e) => setTimeboxMinutes(Number(e.target.value))}
              aria-label="Diagnosis timebox minutes"
              className="w-full accent-blue-600"
            />
          </div>
          {timeboxMinutes / timeboxLimit >= 0.8 && (
            <p className="mt-2 flex items-center gap-1 text-xs font-medium text-red-700">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {lang === 'en'
                ? '80% Timebox Warning: Escalate to L3/L4 specialist or Outsource.'
                : 'Peringatan 80% Batas Waktu: Eskalasi ke spesialis L3/L4 atau Outsource.'}
            </p>
          )}
        </Card>

        <Card className="p-3.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Activity className="h-3.5 w-3.5" />
              {lang === 'en' ? 'NFF Soak Timer' : 'Timer Soak NFF'}
            </span>
            <Badge variant={soakRunning ? 'amber' : 'neutral'}>
              {Math.floor(soakSeconds / 60)}m {String(soakSeconds % 60).padStart(2, '0')}s
            </Badge>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSoakRunning((v) => !v);
                setSoakSeconds((s) => s + 15);
              }}
              className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
            >
              {soakRunning
                ? lang === 'en'
                  ? 'Pause (+15s)'
                  : 'Jeda (+15d)'
                : lang === 'en'
                  ? 'Start Soak (+15s)'
                  : 'Mulai Soak (+15d)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSoakRunning(false);
                setSoakSeconds(0);
              }}
              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {lang === 'en' ? 'Reset' : 'Reset'}
            </button>
          </div>
        </Card>
      </div>

      {/* Bayesian Fault Probabilities & VoI TestCatalog */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Stethoscope className="h-4 w-4 text-blue-600" />
              {lang === 'en' ? 'Bayesian Fault Probabilities' : 'Probabilitas Kerusakan Bayesian'}
            </h3>
            <Badge variant="purple">H = {entropy.toFixed(2)} bits</Badge>
          </div>
          <div className="space-y-2.5">
            {hypotheses.map((h) => {
              const pct = Math.round(h.probability * 100);
              return (
                <div key={h.id}>
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{lang === 'en' ? h.labelEn : h.labelId}</span>
                    <span className="font-mono font-semibold">{pct}%</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'en' ? 'VoI-Ranked TestCatalog' : 'Katalog Uji Peringkat VoI'}
            </h3>
            <span className="text-[11px] text-slate-500">ΔH / (min × inv × risk)</span>
          </div>
          <div className="space-y-2">
            {rankedTests.map((tc) => (
              <div
                key={tc.id}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-200 p-2 text-xs"
              >
                <div>
                  <div className="font-medium text-slate-800">
                    {lang === 'en' ? tc.nameEn : tc.nameId}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    VoI: <span className="font-mono font-semibold text-blue-700">{tc.voiScore}</span>{' '}
                    · {tc.minutes}m
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    addTelemetryReading(ticket.id, {
                      kind: tc.kind,
                      label: tc.sampleLabel,
                      value: tc.sampleValue,
                      redOnGround: tc.redOnGround,
                      abnormal: tc.abnormal,
                    })
                  }
                  className="shrink-0 rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {lang === 'en' ? 'Run Test' : 'Jalankan'}
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 5-Stage DCPS Boot Cascade + Inline USB-PD Ammeter */}
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'en'
              ? '5-Stage DCPS Boot Cascade & USB-PD Ammeter'
              : 'Kaskade Boot DCPS 5-Tahap & Ammeter USB-PD'}
          </h3>
          <Badge variant={usbPdReadings.some((u) => u.abnormal) ? 'amber' : 'blue'}>
            USB-PD:{' '}
            {usbPdReadings[usbPdReadings.length - 1]?.value ?? '5.0V / 0.00A (Idle)'}
          </Badge>
        </div>
        <div className="grid gap-2 sm:grid-cols-5">
          {DCPS_STAGES.map((st) => {
            const match = issue.telemetry.find(
              (t) =>
                t.kind === 'dcps_rail' &&
                t.label.toUpperCase().includes(st.key)
            );
            const abnormal = match?.abnormal ?? false;
            return (
              <div
                key={st.stage}
                className={`rounded-md border p-2.5 text-xs ${
                  abnormal
                    ? 'border-red-300 bg-red-50'
                    : match
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="font-semibold text-slate-800">
                  {lang === 'en' ? st.labelEn : st.labelId}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-700">
                  {match ? match.value : lang === 'en' ? 'Pending' : 'Menunggu'}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* redOnGround Diode Mode Table + Add Telemetry Form */}
      <Card className="p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          {lang === 'en'
            ? 'Diode Mode (redOnGround) & Telemetry Log'
            : 'Tabel Mode Dioda (redOnGround) & Log Telemetri'}
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5 pr-3">{lang === 'en' ? 'Rail / Probe' : 'Jalur / Probe'}</th>
                <th className="py-1.5 pr-3">{lang === 'en' ? 'Reading' : 'Nilai'}</th>
                <th className="py-1.5 pr-3">redOnGround</th>
                <th className="py-1.5">{lang === 'en' ? 'Classification' : 'Klasifikasi'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {diodeReadings.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-slate-400">
                    {lang === 'en'
                      ? 'No diode mode readings logged yet.'
                      : 'Belum ada pembacaan mode dioda.'}
                  </td>
                </tr>
              ) : (
                diodeReadings.map((d) => {
                  const cls = classifyDiodeReading(d.value);
                  return (
                    <tr key={d.id}>
                      <td className="py-2 pr-3 font-medium text-slate-800">{d.label}</td>
                      <td className="py-2 pr-3 font-mono">{d.value}</td>
                      <td className="py-2 pr-3">{d.redOnGround ? 'Yes' : 'No'}</td>
                      <td className="py-2">
                        <Badge variant={cls.variant}>
                          {lang === 'en' ? cls.labelEn : cls.labelId}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleAddTelemetry}
          className="mt-4 grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-5"
        >
          <select
            value={telKind}
            onChange={(e) => setTelKind(e.target.value as DiagnosticTelemetry['kind'])}
            aria-label="Telemetry kind"
            className="rounded-md border border-slate-300 px-2 py-1.5 text-xs"
          >
            <option value="diode_mode">diode_mode</option>
            <option value="dcps_rail">dcps_rail</option>
            <option value="usb_pd">usb_pd</option>
            <option value="panic_log">panic_log</option>
            <option value="adb_log">adb_log</option>
          </select>
          <input
            type="text"
            value={telLabel}
            onChange={(e) => setTelLabel(e.target.value)}
            placeholder="Rail / Label"
            aria-label="Telemetry label"
            className="rounded-md border border-slate-300 px-2 py-1.5 text-xs"
          />
          <input
            type="text"
            value={telValue}
            onChange={(e) => setTelValue(e.target.value)}
            placeholder="e.g. 0.002V / OL"
            aria-label="Telemetry value"
            className="rounded-md border border-slate-300 px-2 py-1.5 text-xs"
          />
          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={telRedOnGround}
              onChange={(e) => setTelRedOnGround(e.target.checked)}
            />
            redOnGround
          </label>
          <button
            type="submit"
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            {lang === 'en' ? 'Add Telemetry' : 'Tambah Telemetri'}
          </button>
        </form>
      </Card>

      {/* panic-full / adb Log Parser Simulator */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Terminal className="h-4 w-4 text-slate-700" />
            {lang === 'en'
              ? 'panic-full / adb Log Parser (PII-Scrubbed)'
              : 'Parser Log panic-full / adb (Sensor PII)'}
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleParseLog}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {lang === 'en' ? 'Parse & Scrub PII' : 'Urai & Sensor PII'}
            </button>
            <button
              type="button"
              onClick={handleLogParsedTelemetry}
              className="rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
            >
              {lang === 'en' ? 'Log to Telemetry' : 'Simpan ke Telemetri'}
            </button>
          </div>
        </div>
        <textarea
          rows={3}
          value={rawLog}
          onChange={(e) => setRawLog(e.target.value)}
          aria-label="Panic or ADB log input"
          className="w-full rounded-md border border-slate-300 bg-slate-50 p-2 font-mono text-xs text-slate-800"
        />
        {parsedLogResult && (
          <div className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs">
            <div className="font-semibold text-emerald-900">
              {lang === 'en' ? 'Detected Signature:' : 'Tanda Kerusakan:'}{' '}
              {parsedLogResult.detectedFault} ({parsedLogResult.redactedCount}{' '}
              {lang === 'en' ? 'PII tokens scrubbed' : 'token PII disensor'})
            </div>
            <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-slate-700">
              {parsedLogResult.scrubbed}
            </pre>
          </div>
        )}
      </Card>
    </div>
  );

  const executionPanel = (
    <div className="space-y-4">
      {/* KB-C02-02 HEAT GUN PROHIBITED + B3 Hazmat Banner */}
      {hazmatRequired && (
        <div className="flex items-start gap-3 rounded-lg border-2 border-red-400 bg-red-50 p-3.5 text-sm text-red-950">
          <Flame className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div className="space-y-1">
            <div className="font-bold tracking-wide text-red-800">
              HEAT GUN PROHIBITED — KB-C02-02 (Swollen Li-ion)
            </div>
            <p className="text-xs text-red-900">
              {lang === 'en'
                ? 'Use IPA + plastic spudger only. Resolution blocked until B3 Hazmat disposal is logged.'
                : 'Gunakan IPA + spudger plastik saja. Penyelesaian diblokir hingga pembuangan limbah B3 dicatat.'}
            </p>
            <div className="pt-1">
              <Badge variant={ticket.safety.b3HazmatDisposalLogged ? 'green' : 'red'}>
                {ticket.safety.b3HazmatDisposalLogged
                  ? 'B3 Hazmat Disposal Logged'
                  : 'B3 Hazmat Disposal Pending'}
              </Badge>
            </div>
          </div>
        </div>
      )}

      {/* QA Invalidation Alert */}
      {hasInvalidatedQa && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-semibold">
              {lang === 'en'
                ? 'Prior QualityCheck Items Invalidated:'
                : 'Item QualityCheck Sebelumnya Dibatalkan:'}
            </span>{' '}
            {lang === 'en'
              ? 'Recording a RepairAction invalidated prior QA checks on this ServiceIssue. Re-run 4-Valued QA before handover.'
              : 'Mencatat RepairAction membatalkan pemeriksaan QA sebelumnya pada ServiceIssue ini. Jalankan ulang QA 4-Nilai.'}
          </div>
        </div>
      )}

      {/* Preflight Hard Gate */}
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'en' ? 'Preflight Hard Gate' : 'Gerbang Ketat Pra-Eksekusi'}
          </h3>
          <Badge variant={issue.preflightDone ? 'green' : allPreflightReady ? 'blue' : 'red'}>
            {issue.preflightDone
              ? lang === 'en'
                ? 'Preflight Passed'
                : 'Pra-Eksekusi Lulus'
              : allPreflightReady
                ? lang === 'en'
                  ? 'Ready to Confirm'
                  : 'Siap Konfirmasi'
                : lang === 'en'
                  ? 'Gate Blocked'
                  : 'Gerbang Terblokir'}
          </Badge>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              ok: quoteApproved,
              labelEn: 'Quote Approved',
              labelId: 'Penawaran Disetujui',
            },
            {
              ok: hasReservation,
              labelEn: 'Parts Reserved',
              labelId: 'Suku Cadang Direservasi',
            },
            {
              ok: hazardClear,
              labelEn: 'Hazard / B3 Clear',
              labelId: 'Bebas Bahaya / B3',
            },
            {
              ok: consentOk,
              labelEn: 'Backup & Access Consent',
              labelId: 'Persetujuan Cadangan & Akses',
            },
          ].map((gate, i) => (
            <div
              key={i}
              className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs ${
                gate.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  gate.ok ? 'text-emerald-600' : 'text-red-500'
                }`}
              />
              <span>{lang === 'en' ? gate.labelEn : gate.labelId}</span>
            </div>
          ))}
        </div>

        {!issue.preflightDone && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={policy.workflowEnforcement === 'hard_gates' && !allPreflightReady}
              onClick={() => completePreflight(ticket.id)}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {lang === 'en' ? 'Confirm Preflight Gate' : 'Konfirmasi Gerbang Pra-Eksekusi'}
            </button>
          </div>
        )}
      </Card>

      {/* Step-Gated SOP & Milestone Photos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'en' ? 'Step-Gated SOP Checklist' : 'Daftar Periksa SOP Bertahap'}
            </h3>
            <Badge variant="blue">
              {issue.sopStepsCompleted.length} / {sopSteps.length}
            </Badge>
          </div>
          <div className="space-y-2">
            {sopSteps.map((step, idx) => {
              const checked = issue.sopStepsCompleted.includes(idx);
              return (
                <label
                  key={idx}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2 text-xs transition-colors ${
                    checked
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSopStep(ticket.id, idx)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-mono font-semibold text-slate-500">
                      #{idx + 1}{' '}
                    </span>
                    {step}
                  </span>
                </label>
              );
            })}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Camera className="h-4 w-4 text-slate-600" />
            {lang === 'en' ? 'Bench Milestone Photos' : 'Foto Tonggak Meja Teknisi'}
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'disassembly', labelEn: 'Disassembly', labelId: 'Bongkar' },
              { key: 'mid_repair', labelEn: 'Mid-Repair', labelId: 'Tengah Kerja' },
              { key: 'post_seal', labelEn: 'Post-Seal', labelId: 'Pasca-Segel' },
            ].map((slot) => {
              const captured = milestonePhotos[slot.key];
              return (
                <button
                  key={slot.key}
                  type="button"
                  onClick={() =>
                    setMilestonePhotos((prev) => ({
                      ...prev,
                      [slot.key]: !prev[slot.key],
                    }))
                  }
                  className={`flex flex-col items-center justify-center rounded-lg border p-3 text-xs ${
                    captured
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-dashed border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Camera className="mb-1 h-4 w-4" />
                  <span className="font-medium">
                    {lang === 'en' ? slot.labelEn : slot.labelId}
                  </span>
                  <span className="mt-0.5 text-[10px]">
                    {captured
                      ? lang === 'en'
                        ? 'Captured'
                        : 'Terekam'
                      : lang === 'en'
                        ? 'Tap to log'
                        : 'Ketuk rekam'}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Part Serial Swap + Calibration */}
      <Card className="p-4">
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <Sliders className="h-4 w-4 text-blue-600" />
          {lang === 'en'
            ? 'Part Serial Swap & Calibration'
            : 'Tukar Serial Suku Cadang & Kalibrasi'}
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              {lang === 'en' ? 'Serialized PartInstance' : 'PartInstance Berseri'}
            </label>
            <select
              value={activePartInstanceId}
              onChange={(e) => setSelectedPartId(e.target.value)}
              aria-label="Serialized PartInstance"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            >
              {ticketPartInstances.map((pi) => (
                <option key={pi.id} value={pi.id}>
                  {pi.id} — {pi.serialCode} ({pi.status})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={actionDesc}
              onChange={(e) => setActionDesc(e.target.value)}
              aria-label="Repair action description"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleRecordRepairAction}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              {lang === 'en' ? 'Record Repair Action' : 'Catat Tindakan Perbaikan'}
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              {lang === 'en' ? 'Calibration Act' : 'Tindakan Kalibrasi'}
            </label>
            <div className="flex gap-2">
              {(['True Tone', 'Repair Assistant', 'BMS'] as const).map((cal) => (
                <button
                  key={cal}
                  type="button"
                  onClick={() => setCalibrationType(cal)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    calibrationType === cal
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {cal}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={calibrationNotes}
              onChange={(e) => setCalibrationNotes(e.target.value)}
              aria-label="Calibration notes"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleCompleteCalibration}
              className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              {lang === 'en' ? 'Complete Calibration' : 'Selesaikan Kalibrasi'}
            </button>
          </div>
        </div>

        {issue.repairActions.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-3">
            {issue.repairActions.map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <span className="font-medium text-slate-800">{act.description}</span>
                <div className="flex items-center gap-2">
                  {act.partInstanceId && <Badge variant="neutral">{act.partInstanceId}</Badge>}
                  <Badge variant={act.calibrationDone ? 'green' : 'amber'}>
                    {act.calibrationDone
                      ? `Calibrated: ${act.calibrationNotes ?? 'OK'}`
                      : 'Calibration Pending'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Mid-Repair Exception Actions: DOA RMA & Shop Breakage */}
      <Card className="p-4">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          {lang === 'en' ? 'Mid-Repair Exception Actions' : 'Tindakan Pengecualian Tengah Perbaikan'}
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
            <div className="text-xs font-semibold text-amber-900">
              {lang === 'en' ? 'Vendor RMA (Defective Part)' : 'RMA Vendor (Suku Cadang Cacat)'}
            </div>
            <input
              type="text"
              value={doaReason}
              onChange={(e) => setDoaReason(e.target.value)}
              aria-label="DOA defect reason"
              className="w-full rounded border border-amber-200 bg-white px-2 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() => triggerDoaSwap(ticket.id, activePartInstanceId, doaReason)}
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lang === 'en' ? 'Flag Part DOA → Vendor RMA' : 'Tandai Part DOA → RMA Vendor'}
            </button>
            {ticketRmas.length > 0 && (
              <div className="text-[11px] text-amber-900">
                RMA: {ticketRmas.map((r) => `${r.id} (${r.status})`).join(', ')}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-lg border border-red-200 bg-red-50/50 p-3">
            <div className="text-xs font-semibold text-red-900">
              {lang === 'en'
                ? 'Shop Breakage Ledger (Never billed to customer)'
                : 'Buku Rusak Toko (Tidak pernah ditagih ke pelanggan)'}
            </div>
            <input
              type="text"
              value={breakageNotes}
              onChange={(e) => setBreakageNotes(e.target.value)}
              aria-label="Shop breakage notes"
              className="w-full rounded border border-red-200 bg-white px-2 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                recordShopBreakage(
                  ticket.id,
                  defaultSku?.id ?? 'SKU-IP13-OLED',
                  defaultSku?.unitCostIdr ?? 450000,
                  breakageNotes
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              <PackageX className="h-3.5 w-3.5" />
              {lang === 'en'
                ? 'Log Shop Damage → Breakage Ledger'
                : 'Catat Kerusakan Toko → Buku Rusak'}
            </button>
            {ticketBreakages.length > 0 && (
              <div className="text-[11px] text-red-900">
                {ticketBreakages.length} {lang === 'en' ? 'logged' : 'tercatat'} (
                {formatIdr(ticketBreakages.reduce((s, m) => s + (m.costIdr ?? 0), 0))})
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );

  const selectedScrew =
    SCREW_MAP_POINTS.find((s) => s.id === selectedScrewId) ?? SCREW_MAP_POINTS[0];

  const referenceSidebar = (
    <div className="space-y-4">
      {/* SRO KB Guide */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <Badge variant="blue">{issue.kbId}</Badge>
          <span className="text-xs text-slate-500">
            {sroArticle?.tech_level.en ?? issue.requiredSkill}
          </span>
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          {sroArticle
            ? lang === 'en'
              ? sroArticle.title_en
              : sroArticle.title_id
            : lang === 'en'
              ? issue.titleEn
              : issue.titleId}
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          {sroArticle
            ? lang === 'en'
              ? sroArticle.symptom_en
              : sroArticle.symptom_id
            : issue.symptomSummary}
        </p>
        {sroArticle && (
          <div className="mt-2.5 border-t border-slate-100 pt-2 text-xs">
            <div className="font-semibold text-slate-700">
              {lang === 'en' ? 'Required Tools:' : 'Alat Wajib:'}
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {(lang === 'en' ? sroArticle.tools_en : sroArticle.tools_id).map((tool, idx) => (
                <Badge key={idx} variant="neutral">
                  {tool}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Interactive SVG Screw Map */}
      <Card className="p-4">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          {lang === 'en' ? 'Interactive SVG Screw Map' : 'Peta Sekrup SVG Interaktif'}
        </h3>
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <svg
            viewBox="0 0 180 230"
            className="h-48 w-36 shrink-0 rounded-lg border border-slate-200 bg-slate-50"
            role="img"
            aria-label="Smartphone Screw Map"
          >
            <rect
              x="20"
              y="12"
              width="140"
              height="206"
              rx="18"
              fill="#ffffff"
              stroke="#94a3b8"
              strokeWidth="2"
            />
            <rect x="40" y="34" width="100" height="80" rx="6" fill="#e2e8f0" />
            <rect x="40" y="122" width="100" height="70" rx="6" fill="#f1f5f9" />
            {SCREW_MAP_POINTS.map((pt) => {
              const active = pt.id === selectedScrew.id;
              return (
                <g
                  key={pt.id}
                  onClick={() => setSelectedScrewId(pt.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={active ? 10 : 7}
                    fill={active ? '#2563eb' : '#475569'}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 3}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="8"
                    fontWeight="bold"
                  >
                    {pt.id}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="w-full space-y-1.5 text-xs">
            <div className="font-semibold text-blue-700">
              {selectedScrew.id}: {selectedScrew.type} ({selectedScrew.lengthMm})
            </div>
            <p className="text-slate-600">
              {lang === 'en' ? selectedScrew.noteEn : selectedScrew.noteId}
            </p>
            <div className="flex flex-wrap gap-1 pt-1">
              {SCREW_MAP_POINTS.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => setSelectedScrewId(pt.id)}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    pt.id === selectedScrew.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {pt.id}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* DCPS & Diode Mode Reference */}
      <Card className="p-4 text-xs">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          {lang === 'en' ? 'Diode Mode Reference' : 'Referensi Mode Dioda'}
        </h3>
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <span>0.000 – 0.015V</span>
            <Badge variant="red">SHORT</Badge>
          </div>
          <div className="flex justify-between">
            <span>0.300 – 0.750V</span>
            <Badge variant="green">NOMINAL</Badge>
          </div>
          <div className="flex justify-between">
            <span>OL</span>
            <Badge variant="amber">OPEN</Badge>
          </div>
        </div>
      </Card>
    </div>
  );

  return (
    <div className="space-y-4">
      <RoleGateBanner allowedRoles={['owner', 'tech_l1', 'tech_l2', 'tech_l3', 'tech_l4']} />

      <SectionHeader
        title={lang === 'en' ? 'Diagnosis & Bench Execution' : 'Diagnosa & Eksekusi Meja'}
        subtitle={`${ticket.id} · ${ticket.device.brand} ${ticket.device.model} · ${issue.kbId} (${issue.requiredSkill})`}
        actions={
          <>
            <select
              value={ticket.id}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              aria-label="Select bench ticket"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.device.model} ({t.issues[0]?.kbId ?? ''})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSplitView((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium ${
                splitView
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" />
              {splitView
                ? lang === 'en'
                  ? '10" Tablet Split-View: ON'
                  : 'Split-View Tablet 10": AKTIF'
                : lang === 'en'
                  ? '10" Tablet Split-View'
                  : 'Split-View Tablet 10"'}
            </button>
          </>
        }
      />

      {/* Mode Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('diagnosis')}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
            activeTab === 'diagnosis'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {lang === 'en' ? 'Hypothesis & Telemetry' : 'Hipotesis & Telemetri'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('execution')}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
            activeTab === 'execution'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {lang === 'en' ? 'Preflight & Bench Execution' : 'Pra-Eksekusi & Meja Kerja'}
        </button>
      </div>

      {splitView ? (
        <div
          data-testid="tablet-split-view"
          className="grid gap-4 lg:grid-cols-12"
        >
          <div className="lg:col-span-7">
            {activeTab === 'diagnosis' ? diagnosisPanel : executionPanel}
          </div>
          <div className="lg:col-span-5">{referenceSidebar}</div>
        </div>
      ) : (
        <div className="space-y-4">
          {activeTab === 'diagnosis' ? diagnosisPanel : executionPanel}
          {referenceSidebar}
        </div>
      )}
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'bench',
  order: 3,
  titleEn: 'Diagnosis & Bench Execution',
  titleId: 'Diagnosa & Eksekusi Meja',
  shortTitleEn: 'Bench',
  shortTitleId: 'Meja Teknisi',
  iconName: 'Wrench',
  Component: BenchModule,
};
