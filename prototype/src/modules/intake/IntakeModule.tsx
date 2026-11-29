import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Edit3,
  Lock,
  Printer,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  FormSheet,
  InlineAlert,
  RoleGateBanner,
  SectionHeader,
  StatusBadge,
  StepperWizard,
  Tabs,
} from '../../components/UiPrimitives';
import sroCanonical from '../../data/sroCanonical.json';
import { formatIdr, STAGE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
  DeviceAccessMode,
  ModuleDescriptor,
  RepairTicket,
  SkillTier,
  TestOutcome,
} from '../../types/domain';

interface SroTriageStep {
  step_id: string;
  order: number;
  layer: string;
  is_safety_hold: boolean;
  gated_by?: string[];
  q_id: string;
  q_en: string;
  ya: {
    label_id: string;
    label_en: string;
    route: string;
    channel_code: string;
    channel_id: string;
    note_id: string;
    note_en: string;
  };
  lanjut_id: string;
  lanjut_en: string;
}

interface SroGlossaryTerm {
  term_id: string;
  term_id_label: string;
  term_en_label: string;
  def_id: string;
  def_en: string;
  synonyms_id?: string[];
  mapped_sro_iri?: string;
  term_kind?: string;
}

interface SroArticle {
  kb_id: string;
  category_code: string;
  category_name_id: string;
  category_name_en: string;
  title_id: string;
  title_en: string;
  symptom_id: string;
  symptom_en: string;
  cost_band?: { code: string; en: string };
  tech_level?: { code: string; repair_tier?: number; en: string };
  estimated_time_label?: string;
}

const TRIAGE_STEPS = sroCanonical.triage_steps as SroTriageStep[];
const GLOSSARY_TERMS = sroCanonical.glossary as SroGlossaryTerm[];
const SRO_ARTICLES = sroCanonical.articles as SroArticle[];

type WireframeZoneId =
  | 'front_glass'
  | 'front_frame'
  | 'back_glass'
  | 'camera_bump'
  | 'usb_port'
  | 'bottom_screws';

type ZoneCondition = 'clean' | 'scratch' | 'crack' | 'dent' | 'missing_screw';

const CONDITION_CYCLE: ZoneCondition[] = [
  'clean',
  'scratch',
  'crack',
  'dent',
  'missing_screw',
];

const CONDITION_META: Record<
  ZoneCondition,
  { en: string; id: string; color: string; badge: 'green' | 'amber' | 'red' | 'purple' }
> = {
  clean: { en: 'Clean', id: 'Mulus', color: '#10b981', badge: 'green' },
  scratch: { en: 'Scratch', id: 'Goresan', color: '#f59e0b', badge: 'amber' },
  crack: { en: 'Crack', id: 'Retak', color: '#ef4444', badge: 'red' },
  dent: { en: 'Dent', id: 'Penyok', color: '#f97316', badge: 'amber' },
  missing_screw: { en: 'Missing Screw', id: 'Baut Hilang', color: '#8b5cf6', badge: 'purple' },
};

const WIREFRAME_ZONES: Array<{ id: WireframeZoneId; labelEn: string; labelId: string }> = [
  { id: 'front_glass', labelEn: 'Front Glass / OLED', labelId: 'Kaca Depan / OLED' },
  { id: 'front_frame', labelEn: 'Mid-Frame / Bezel', labelId: 'Rangka / Bezel' },
  { id: 'back_glass', labelEn: 'Back Cover', labelId: 'Tutup Belakang' },
  { id: 'camera_bump', labelEn: 'Camera Housing', labelId: 'Modul Kamera' },
  { id: 'usb_port', labelEn: 'USB-C Port Cavity', labelId: 'Lubang Port USB-C' },
  { id: 'bottom_screws', labelEn: 'Bottom Screws', labelId: 'Baut Bawah' },
];

const CHECKLIST_15_ITEMS: Array<{ key: string; en: string; id: string }> = [
  { key: 'display', en: 'Display Output', id: 'Tampilan Layar' },
  { key: 'touch', en: 'Touch / Digitizer', id: 'Sentuh / Digitizer' },
  { key: 'speaker', en: 'Loudspeaker', id: 'Speaker Utama' },
  { key: 'earpiece', en: 'Earpiece Receiver', id: 'Speaker Telepon' },
  { key: 'mic', en: 'Primary Microphone', id: 'Mikrofon Utama' },
  { key: 'charging', en: 'USB-C Charging', id: 'Pengisian USB-C' },
  { key: 'biometrics', en: 'Face ID / Fingerprint', id: 'Face ID / Sidik Jari' },
  { key: 'camera_rear', en: 'Rear Camera & OIS', id: 'Kamera Belakang & OIS' },
  { key: 'camera_front', en: 'Front Selfie Camera', id: 'Kamera Depan' },
  { key: 'wifi_bt', en: 'Wi-Fi & Bluetooth', id: 'Wi-Fi & Bluetooth' },
  { key: 'cellular', en: 'Cellular / SIM Signal', id: 'Sinyal Seluler / SIM' },
  { key: 'buttons', en: 'Power & Volume Buttons', id: 'Tombol Power & Volume' },
  { key: 'haptics', en: 'Vibration / Haptics', id: 'Getar / Haptic' },
  { key: 'proximity', en: 'Proximity & Ambient', id: 'Sensor Proximity' },
  { key: 'flashlight', en: 'LED Flashlight', id: 'Lampu Flash' },
];

const ACCESSORIES_OPTIONS = [
  { key: 'SIM Tray', en: 'SIM Tray', id: 'Tray SIM' },
  { key: 'Phone Case', en: 'Phone Case', id: 'Casing' },
  { key: 'OEM Charger', en: 'Charger & Cable', id: 'Charger & Kabel' },
  { key: 'Retail Box / Invoice', en: 'Box / Invoice', id: 'Dus / Nota' },
];

const QUICK_SYMPTOM_CHIPS = [
  { labelEn: "Won't turn on", labelId: 'mati total', kbHint: 'KB-C02-05' },
  { labelEn: 'Ghost touch', labelId: 'sentuh hantu', kbHint: 'KB-C01-03' },
  { labelEn: 'Swollen battery', labelId: 'baterai kembung', kbHint: 'KB-C02-02' },
  { labelEn: 'Water damage', labelId: 'kena air', kbHint: 'KB-C11-01' },
  { labelEn: 'Not charging', labelId: 'tidak mengisi', kbHint: 'KB-C03-01' },
  { labelEn: 'Screen / FRP locked', labelId: 'FRP / terkunci', kbHint: 'KB-C10-02' },
];

export function isValidImeiLuhn(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 15) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let n = Number(digits[14 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

function estimateRangeFromCostBand(code?: string): [number, number] {
  switch (code) {
    case 'LOW':
      return [150000, 300000];
    case 'MEDIUM':
      return [350000, 750000];
    case 'HIGH':
      return [850000, 1850000];
    case 'VERY_HIGH':
    case 'CRITICAL':
      return [1500000, 3200000];
    default:
      return [350000, 750000];
  }
}

function skillFromArticle(article?: SroArticle): SkillTier {
  const tier = article?.tech_level?.repair_tier;
  if (tier === 1) return 'L1';
  if (tier === 2) return 'L2';
  if (tier === 3) return 'L3';
  if (tier === 4) return 'L4';
  return 'L2';
}

const INITIAL_ZONES: Record<WireframeZoneId, ZoneCondition> = {
  front_glass: 'clean',
  front_frame: 'clean',
  back_glass: 'clean',
  camera_bump: 'clean',
  usb_port: 'clean',
  bottom_screws: 'clean',
};

export const IntakeModule: React.FC = () => {
  const {
    lang,
    effectiveRole,
    branchId,
    policy,
    tickets,
    selectedTicket,
    setSelectedTicketId,
    setActiveModule,
    createIntakeTicket,
    updateTicket,
    updateTriageStep,
    mitigateSafetyHold,
    verifyOwnershipLockGate,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<'walkin' | 'triage'>('walkin');
  const [wizardStep, setWizardStep] = useState(0);

  // Walk-In Wizard Step 1: Customer & Device (clean defaults — no fake pre-filled customer/IMEI)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [imei1, setImei1] = useState('');
  const [imeiUnverified, setImeiUnverified] = useState(false);
  const [gsmaChecked, setGsmaChecked] = useState<'idle' | 'clean' | 'flagged'>('idle');

  // Step 2: Safety First & Problem
  const [symptomQuery, setSymptomQuery] = useState('');
  const [selectedKbId, setSelectedKbId] = useState('KB-C01-01');
  const [swollenBattery, setSwollenBattery] = useState(false);
  const [liquidIngress, setLiquidIngress] = useState(false);
  const [lockReported, setLockReported] = useState(false);

  // Step 3: Physical Condition & Quick Check
  const [zones, setZones] = useState<Record<WireframeZoneId, ZoneCondition>>(INITIAL_ZONES);
  const [cosmeticNotes, setCosmeticNotes] = useState('');
  const [lciTriggered, setLciTriggered] = useState(false);
  const [accessories, setAccessories] = useState<string[]>([]);
  const [photoSlots, setPhotoSlots] = useState<boolean[]>([false, false, false, false, false, false]);
  const [deviceBootable, setDeviceBootable] = useState(true);
  const [checklist, setChecklist] = useState<Record<string, TestOutcome>>(() =>
    Object.fromEntries(CHECKLIST_15_ITEMS.map((item) => [item.key, 'pass']))
  );

  // Step 4: Device Access & Customer Consent (unchecked by default)
  const [backupAck, setBackupAck] = useState(false);
  const [wipeWaiver, setWipeWaiver] = useState(false);
  const [liquidWaiver, setLiquidWaiver] = useState(false);
  const [ownershipVerified, setOwnershipVerified] = useState(false);
  const [stolenCheckPassed, setStolenCheckPassed] = useState(false);
  const [signatureName, setSignatureName] = useState('');
  const [deviceAccessMode, setDeviceAccessMode] = useState<DeviceAccessMode>('repair_mode');
  const [vaultPasscode, setVaultPasscode] = useState('');

  // Step 5: Review & Claim Slip
  const [createdSlipTicket, setCreatedSlipTicket] = useState<RepairTicket | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);

  // Edit Customer / Device Info FormSheet (for existing tickets in Triage tab)
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editCosmeticNotes, setEditCosmeticNotes] = useState('');
  const [editSymptomSummary, setEditSymptomSummary] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Existing Ticket Triage Tab State (empty mitigation note by default)
  const [mitigationNotes, setMitigationNotes] = useState('');
  const [triageFeedback, setTriageFeedback] = useState<string | null>(null);
  const [lockOwnerCheck, setLockOwnerCheck] = useState(false);
  const [lockStolenCheck, setLockStolenCheck] = useState(false);

  const activeTickets = useMemo(() => tickets.filter((t) => !t.archivedAt), [tickets]);

  const imeiValid = useMemo(() => isValidImeiLuhn(imei1), [imei1]);
  const duplicateImeiTicket = useMemo(() => {
    const clean = imei1.replace(/\D/g, '');
    if (clean.length < 10) return undefined;
    return activeTickets.find((t) => t.device.imei1.replace(/\D/g, '') === clean);
  }, [imei1, activeTickets]);

  const symptomMatches = useMemo(() => {
    const q = symptomQuery.trim().toLowerCase();
    if (!q) {
      return {
        glossary: GLOSSARY_TERMS.slice(0, 3),
        articles: SRO_ARTICLES.slice(0, 4),
      };
    }
    const matchedGlossary = GLOSSARY_TERMS.filter(
      (g) =>
        g.term_id_label.toLowerCase().includes(q) ||
        g.term_en_label.toLowerCase().includes(q) ||
        g.def_id.toLowerCase().includes(q) ||
        g.def_en.toLowerCase().includes(q) ||
        (g.synonyms_id ?? []).some((s) => s.toLowerCase().includes(q))
    ).slice(0, 4);

    const matchedArticles = SRO_ARTICLES.filter(
      (a) =>
        a.kb_id.toLowerCase().includes(q) ||
        a.title_id.toLowerCase().includes(q) ||
        a.title_en.toLowerCase().includes(q) ||
        a.symptom_id.toLowerCase().includes(q) ||
        a.symptom_en.toLowerCase().includes(q) ||
        a.category_name_id.toLowerCase().includes(q) ||
        a.category_name_en.toLowerCase().includes(q)
    ).slice(0, 5);

    return {
      glossary: matchedGlossary,
      articles: matchedArticles.length > 0 ? matchedArticles : SRO_ARTICLES.slice(0, 3),
    };
  }, [symptomQuery]);

  const selectedArticle = useMemo(
    () => SRO_ARTICLES.find((a) => a.kb_id === selectedKbId) ?? SRO_ARTICLES[0],
    [selectedKbId]
  );
  const [estMin, estMax] = estimateRangeFromCostBand(selectedArticle?.cost_band?.code);

  const cycleZoneCondition = (zoneId: WireframeZoneId) => {
    setZones((prev) => {
      const idx = CONDITION_CYCLE.indexOf(prev[zoneId]);
      const next = CONDITION_CYCLE[(idx + 1) % CONDITION_CYCLE.length];
      return { ...prev, [zoneId]: next };
    });
  };

  const toggleBootableMode = (bootable: boolean) => {
    setDeviceBootable(bootable);
    setChecklist(
      Object.fromEntries(
        CHECKLIST_15_ITEMS.map((item) => [item.key, bootable ? 'pass' : 'unable_to_test'])
      )
    );
  };

  const handleApplySymptomChip = (label: string, kbHint: string) => {
    setSymptomQuery(label);
    setSelectedKbId(kbHint);
    if (kbHint === 'KB-C02-02') setSwollenBattery(true);
    if (kbHint === 'KB-C11-01') {
      setLiquidIngress(true);
      setLciTriggered(true);
    }
    if (kbHint === 'KB-C10-02') setLockReported(true);
  };

  const resetWalkInWizard = () => {
    setWizardStep(0);
    setCustomerName('');
    setCustomerPhone('');
    setBrand('');
    setModel('');
    setImei1('');
    setImeiUnverified(false);
    setGsmaChecked('idle');
    setSymptomQuery('');
    setSelectedKbId('KB-C01-01');
    setSwollenBattery(false);
    setLiquidIngress(false);
    setLockReported(false);
    setZones(INITIAL_ZONES);
    setCosmeticNotes('');
    setLciTriggered(false);
    setAccessories([]);
    setPhotoSlots([false, false, false, false, false, false]);
    setDeviceBootable(true);
    setChecklist(Object.fromEntries(CHECKLIST_15_ITEMS.map((item) => [item.key, 'pass'])));
    setBackupAck(false);
    setWipeWaiver(false);
    setLiquidWaiver(false);
    setOwnershipVerified(false);
    setStolenCheckPassed(false);
    setSignatureName('');
    setDeviceAccessMode('repair_mode');
    setVaultPasscode('');
    setStepError(null);
  };

  const validateAndAdvance = () => {
    setStepError(null);
    if (wizardStep === 0) {
      if (!customerName.trim() || !customerPhone.trim()) {
        setStepError(
          lang === 'en'
            ? 'Enter customer name and phone number before continuing.'
            : 'Masukkan nama pelanggan dan nomor HP sebelum melanjutkan.'
        );
        return;
      }
      if (!brand.trim() || !model.trim()) {
        setStepError(
          lang === 'en'
            ? 'Enter device brand and model before continuing.'
            : 'Masukkan merek dan model perangkat sebelum melanjutkan.'
        );
        return;
      }
      if (!imeiUnverified && !imeiValid) {
        setStepError(
          lang === 'en'
            ? 'Enter a valid 15-digit IMEI or check "Device cannot power on / IMEI unreadable".'
            : 'Masukkan IMEI 15 digit yang valid atau centang "HP mati / IMEI tidak terbaca".'
        );
        return;
      }
    }
    if (wizardStep === 3) {
      if (!backupAck) {
        setStepError(
          lang === 'en'
            ? 'Customer must acknowledge data backup responsibility.'
            : 'Pelanggan harus menyetujui catatan pencadangan data.'
        );
        return;
      }
      if (liquidIngress && !liquidWaiver) {
        setStepError(
          lang === 'en'
            ? 'Liquid-damage risk disclosure must be acknowledged.'
            : 'Pernyataan risiko kerusakan cairan wajib disetujui.'
        );
        return;
      }
      if (!signatureName.trim()) {
        setStepError(
          lang === 'en'
            ? 'Customer full-name signature is required.'
            : 'Tanda tangan nama lengkap pelanggan wajib diisi.'
        );
        return;
      }
    }
    setWizardStep((s) => Math.min(4, s + 1));
  };

  const handleFinishWalkIn = () => {
    setStepError(null);
    const zoneSummary = WIREFRAME_ZONES.filter((z) => zones[z.id] !== 'clean')
      .map((z) => `${lang === 'en' ? z.labelEn : z.labelId}: ${CONDITION_META[zones[z.id]][lang]}`)
      .join(', ');
    const combinedCosmetic = [cosmeticNotes.trim(), zoneSummary].filter(Boolean).join(' · ');

    const ticket = createIntakeTicket({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      brand: brand.trim(),
      model: model.trim(),
      imei1: imeiUnverified ? 'IMEI_UNVERIFIED' : imei1.replace(/\D/g, ''),
      symptomSummary:
        symptomQuery.trim() ||
        (lang === 'en' ? selectedArticle.title_en : selectedArticle.title_id),
      kbId: selectedArticle.kb_id,
      estimatedMinIdr: estMin,
      estimatedMaxIdr: estMax,
      swollenBattery,
      liquidIngress,
      cosmeticNotes: combinedCosmetic || undefined,
      lciTriggered,
      accessoriesLeft: accessories,
      photosCaptured: photoSlots.filter(Boolean).length,
      intakeChecklist: checklist,
      ownershipVerified: lockReported ? ownershipVerified : true,
      stolenCheckPassed: lockReported ? stolenCheckPassed : true,
      backupAcknowledged: backupAck,
      wipeRiskAccepted: wipeWaiver,
      liquidRiskWaived: liquidWaiver,
      signatureName: signatureName.trim(),
      deviceAccessMode,
      passcodeVaultToken:
        deviceAccessMode === 'vault_passcode' && vaultPasscode.trim()
          ? vaultPasscode.trim()
          : undefined,
      lockReported,
    });

    setCreatedSlipTicket(ticket);
    setSelectedTicketId(ticket.id);
    resetWalkInWizard();
  };

  const openEditCustomerDeviceSheet = () => {
    if (!selectedTicket) return;
    setEditCustomerName(selectedTicket.customer.name);
    setEditCustomerPhone(selectedTicket.customer.phone);
    setEditCosmeticNotes(selectedTicket.custody.cosmeticNotes);
    setEditSymptomSummary(selectedTicket.issues[0]?.symptomSummary ?? '');
    setEditError(null);
    setEditSheetOpen(true);
  };

  const handleSaveCustomerDeviceEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    if (!editCustomerName.trim() || !editCustomerPhone.trim()) {
      setEditError(
        lang === 'en'
          ? 'Customer name and phone number are required.'
          : 'Nama pelanggan dan nomor HP wajib diisi.'
      );
      return;
    }
    updateTicket(selectedTicket.id, {
      customerName: editCustomerName.trim(),
      customerPhone: editCustomerPhone.trim(),
      cosmeticNotes: editCosmeticNotes.trim(),
      symptomSummary: editSymptomSummary.trim(),
    });
    setEditSheetOpen(false);
    setEditError(null);
  };

  const handleTriageAnswer = (stepId: string, answer: 'yes' | 'no') => {
    if (!selectedTicket) return;
    setTriageFeedback(null);
    const res = updateTriageStep(selectedTicket.id, stepId, answer);
    if (!res.ok) {
      setTriageFeedback(res.error ?? 'Blocked by SafetyHold');
      return;
    }

    if ((stepId === 'T01' || stepId === 'T02') && answer === 'no') {
      const otherStep = stepId === 'T01' ? 'T02' : 'T01';
      const otherAnswer = selectedTicket.triage.answers[otherStep];
      if (otherAnswer === 'no' && selectedTicket.triage.safetyHoldActive) {
        mitigateSafetyHold(
          selectedTicket.id,
          'Safety triage cleared: both T01 (liquid) and T02 (swollen battery) answered NO.'
        );
      }
    }
  };

  const isPasscodeBlocked = policy.passcodePolicy === 'repair_mode_only';
  const isPasscodeMaskedForRole =
    policy.passcodePolicy === 'owner_only_vault' &&
    effectiveRole !== 'owner' &&
    effectiveRole !== 'superadmin';

  const t01Answer = selectedTicket?.triage.answers.T01 ?? null;
  const t02Answer = selectedTicket?.triage.answers.T02 ?? null;
  const isT03Locked = Boolean(
    selectedTicket &&
      policy.workflowEnforcement === 'hard_gates' &&
      (selectedTicket.triage.safetyHoldActive || t01Answer === 'yes' || t02Answer === 'yes')
  );

  const showLockGate = Boolean(
    selectedTicket &&
      (selectedTicket.triage.lockHoldActive ||
        selectedTicket.snapshot.activationLock !== 'none' ||
        selectedTicket.issues.some((i) => i.kbId === 'KB-C10-02'))
  );

  const wizardSteps = [
    {
      id: 'customer',
      title: lang === 'en' ? 'Customer & Device' : 'Pelanggan & Perangkat',
    },
    {
      id: 'safety',
      title: lang === 'en' ? 'Safety & Problem' : 'Keamanan & Keluhan',
    },
    {
      id: 'condition',
      title: lang === 'en' ? 'Condition Check' : 'Kondisi Fisik',
    },
    {
      id: 'consent',
      title: lang === 'en' ? 'Access & Consent' : 'Akses & Persetujuan',
    },
    {
      id: 'review',
      title: lang === 'en' ? 'Review & QR Slip' : 'Tinjau & Slip QR',
    },
  ];

  const exceptionCount = Object.values(checklist).filter((v) => v !== 'pass').length;

  return (
    <div className="space-y-5">
      <RoleGateBanner
        allowedRoles={['owner', 'front_desk', 'tech_l1', 'tech_l2']}
        messageEn="Walk-in check-in and safety triage are handled by Front Desk / CS and L1/L2 technicians."
        messageId="Penerimaan walk-in dan triase keamanan dijalankan oleh Kasir/CS dan teknisi L1/L2."
      />

      <SectionHeader
        title={
          lang === 'en' ? 'Walk-In Intake & Safety Triage' : 'Penerimaan Walk-In & Triase Keamanan'
        }
        subtitle={
          lang === 'en'
            ? 'Guided check-in with safety gating, physical condition record, and customer claim slip.'
            : 'Penerimaan terpandu dengan pemeriksaan keamanan, catatan fisik, dan slip klaim pelanggan.'
        }
        actions={
          <Tabs
            ariaLabel={lang === 'en' ? 'Intake workspace mode' : 'Mode penerimaan'}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'walkin' | 'triage')}
            items={[
              {
                id: 'walkin',
                label: lang === 'en' ? 'New Walk-In Check-In' : 'Penerimaan Baru',
              },
              {
                id: 'triage',
                label: lang === 'en' ? 'Layer 0.5 Safety Triage' : 'Triase Keamanan (Tiket Aktif)',
              },
            ]}
          />
        }
      />

      {activeTab === 'walkin' ? (
        <div className="space-y-5">
          {/* Created Ticket Claim Slip Banner */}
          {createdSlipTicket && (
            <div data-testid="qr-custody-slip">
              <Card className="border-emerald-300 bg-emerald-50/70 p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-emerald-200 bg-white text-emerald-700 shadow-xs">
                      <QrCode className="h-9 w-9" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          translate="no"
                          className="font-mono text-base font-bold text-slate-900"
                        >
                          {createdSlipTicket.id}
                        </span>
                        <StatusBadge stage={createdSlipTicket.stage} lang={lang} />
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {createdSlipTicket.customer.name} ({createdSlipTicket.customer.phone})
                      </p>
                      <p className="mt-0.5 text-xs text-slate-700">
                        {createdSlipTicket.device.brand} {createdSlipTicket.device.model} ·{' '}
                        <span translate="no" className="font-mono">
                          {createdSlipTicket.device.imei1}
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-medium text-emerald-900 tabular-nums">
                        {lang === 'en' ? 'Estimate:' : 'Estimasi:'}{' '}
                        {formatIdr(createdSlipTicket.snapshot.estimatedMinIdr)} –{' '}
                        {formatIdr(createdSlipTicket.snapshot.estimatedMaxIdr)} ·{' '}
                        {createdSlipTicket.custody.photosCaptured}{' '}
                        {lang === 'en' ? 'photos' : 'foto'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {createdSlipTicket.stage === 'triage_hold' ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setActiveTab('triage')}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        {lang === 'en' ? 'Open Safety Triage' : 'Buka Triase Keamanan'}
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setActiveModule('bench')}
                      >
                        {lang === 'en' ? 'Start Bench Diagnosis' : 'Mulai Diagnosis Meja'}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveModule('ops')}
                    >
                      {lang === 'en' ? 'View Queue' : 'Lihat Antrean'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCreatedSlipTicket(null)}
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      {lang === 'en' ? 'New Check-In' : 'Terima Lagi'}
                    </Button>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* 5-Step Walk-In Intake Wizard */}
          <StepperWizard
            steps={wizardSteps}
            currentStep={wizardStep}
            onStepSelect={(idx) => {
              setStepError(null);
              setWizardStep(idx);
            }}
            onBack={() => {
              setStepError(null);
              setWizardStep((s) => Math.max(0, s - 1));
            }}
            onNext={validateAndAdvance}
            onFinish={handleFinishWalkIn}
            finishLabel={
              lang === 'en'
                ? 'Create Walk-In Ticket & Generate QR Slip'
                : 'Buat Tiket Walk-In & Cetak Slip QR'
            }
          >
            {stepError && (
              <InlineAlert tone="danger" className="mb-4">
                {stepError}
              </InlineAlert>
            )}

            {/* STEP 1: Customer & Device */}
            {wizardStep === 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {lang === 'en'
                      ? 'Step 1 · Customer & Device Details'
                      : 'Langkah 1 · Data Pelanggan & Perangkat'}
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="intake-customer-name"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      {lang === 'en' ? 'Customer Name' : 'Nama Pelanggan'}
                    </label>
                    <input
                      id="intake-customer-name"
                      name="customerName"
                      type="text"
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Dewi Lestari"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="intake-customer-phone"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      {lang === 'en' ? 'Phone / WhatsApp' : 'No. HP / WhatsApp'}
                    </label>
                    <input
                      id="intake-customer-phone"
                      name="customerPhone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0812-3456-7890"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="intake-device-brand"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      {lang === 'en' ? 'Device Brand' : 'Merek Perangkat'}
                    </label>
                    <input
                      id="intake-device-brand"
                      name="brand"
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Samsung, Apple, Xiaomi…"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="intake-device-model"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      {lang === 'en' ? 'Model' : 'Model'}
                    </label>
                    <input
                      id="intake-device-model"
                      name="model"
                      type="text"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder="Galaxy A54 5G, iPhone 14 Pro…"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                    />
                  </div>
                </div>

                {/* IMEI Validation & Kemenperin Check */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="intake-imei"
                      className="text-sm font-medium text-slate-800"
                    >
                      {lang === 'en'
                        ? 'IMEI Number (15 digits)'
                        : 'Nomor IMEI (15 digit)'}
                    </label>
                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={imeiUnverified}
                        onChange={(e) => setImeiUnverified(e.target.checked)}
                        className="h-4 w-4 rounded accent-indigo-700"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Device dead / IMEI unreadable'
                          : 'HP mati / IMEI tidak terbaca'}
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="intake-imei"
                      name="imei1"
                      type="text"
                      inputMode="numeric"
                      spellCheck={false}
                      autoComplete="off"
                      disabled={imeiUnverified}
                      value={imeiUnverified ? 'IMEI_UNVERIFIED' : imei1}
                      onChange={(e) => {
                        setImei1(e.target.value);
                        setGsmaChecked('idle');
                      }}
                      placeholder="354829104829118"
                      className="min-h-[44px] min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-base text-slate-900 disabled:bg-slate-100 sm:text-sm"
                    />
                    {!imeiUnverified && imei1.trim().length > 0 && (
                      <Badge variant={imeiValid ? 'green' : 'red'}>
                        {imeiValid
                          ? lang === 'en'
                            ? 'Valid 15-Digit IMEI'
                            : 'IMEI 15 Digit Valid'
                          : lang === 'en'
                            ? 'Check IMEI Digits'
                            : 'Periksa Digit IMEI'}
                      </Badge>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={imeiUnverified || !imeiValid}
                      onClick={() =>
                        setGsmaChecked(imei1.endsWith('0') ? 'flagged' : 'clean')
                      }
                    >
                      {lang === 'en' ? 'Check CEIR / GSMA' : 'Cek CEIR / GSMA'}
                    </Button>
                  </div>

                  {gsmaChecked !== 'idle' && (
                    <div className="mt-2">
                      <Badge variant={gsmaChecked === 'clean' ? 'green' : 'red'}>
                        {gsmaChecked === 'clean'
                          ? lang === 'en'
                            ? 'Kemenperin CEIR Registered · Clean'
                            : 'Terdaftar CEIR Kemenperin · Bersih'
                          : lang === 'en'
                            ? 'Warning: Blacklist Flag Found'
                            : 'Peringatan: Terdeteksi Daftar Hitam'}
                      </Badge>
                    </div>
                  )}

                  {duplicateImeiTicket && !imeiUnverified && (
                    <InlineAlert tone="warning" className="mt-3">
                      <span className="text-xs">
                        {lang === 'en'
                          ? `Existing visit found for this IMEI (${duplicateImeiTicket.id} — ${STAGE_LABELS[duplicateImeiTicket.stage][lang]}). Consider opening a Warranty Return if still under warranty.`
                          : `Ditemukan tiket sebelumnya untuk IMEI ini (${duplicateImeiTicket.id} — ${STAGE_LABELS[duplicateImeiTicket.stage][lang]}). Pertimbangkan Klaim Garansi jika masih berlaku.`}
                      </span>
                    </InlineAlert>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: Safety Screening & Reported Problem */}
            {wizardStep === 1 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {lang === 'en'
                      ? 'Step 2 · Safety Screening & Reported Problem'
                      : 'Langkah 2 · Pemeriksaan Keamanan & Keluhan'}
                  </h2>
                </div>

                {/* Mandatory Safety Check BEFORE Power-On */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-900">
                    {lang === 'en'
                      ? 'Safety Check (Complete Before Powering On)'
                      : 'Cek Keamanan (Lakukan Sebelum Menyalakan Perangkat)'}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        checked={liquidIngress}
                        onChange={(e) => {
                          setLiquidIngress(e.target.checked);
                          if (e.target.checked) setLciTriggered(true);
                        }}
                        className="h-4 w-4 rounded accent-rose-600"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Liquid / Water Exposure (T01)'
                          : 'Kena Cairan / Air (T01)'}
                      </span>
                    </label>

                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-slate-800">
                      <input
                        type="checkbox"
                        checked={swollenBattery}
                        onChange={(e) => setSwollenBattery(e.target.checked)}
                        className="h-4 w-4 rounded accent-rose-600"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Swollen / Damaged Battery (T02)'
                          : 'Baterai Kembung / Rusak (T02)'}
                      </span>
                    </label>
                  </div>

                  {(liquidIngress || swollenBattery) && (
                    <InlineAlert tone="danger" className="mt-3">
                      <span className="text-xs font-medium">
                        {lang === 'en'
                          ? 'SafetyHold active: Do NOT power on or apply heat gun. Ticket will enter Safety Hold for isolation.'
                          : 'SafetyHold aktif: JANGAN nyalakan perangkat atau gunakan heat gun. Tiket akan masuk tahap Tahan Triase untuk isolasi aman.'}
                      </span>
                    </InlineAlert>
                  )}
                </div>

                {/* Reported Problem & Quick Chips */}
                <div>
                  <label
                    htmlFor="intake-symptom-query"
                    className="mb-1.5 block text-sm font-medium text-slate-800"
                  >
                    {lang === 'en'
                      ? 'What issue is the customer experiencing?'
                      : 'Keluhan apa yang dialami pelanggan?'}
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                    <input
                      id="intake-symptom-query"
                      name="symptomSummary"
                      type="text"
                      value={symptomQuery}
                      onChange={(e) => setSymptomQuery(e.target.value)}
                      placeholder={
                        lang === 'en'
                          ? 'Describe symptom (e.g. ghost touch, cracked screen, no charging)…'
                          : 'Jelaskan keluhan (mis. sentuh hantu, layar retak, tidak mengisi)…'
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {QUICK_SYMPTOM_CHIPS.map((chip) => {
                      const chipText = lang === 'en' ? chip.labelEn : chip.labelId;
                      return (
                        <button
                          key={chip.kbHint}
                          type="button"
                          onClick={() => handleApplySymptomChip(chipText, chip.kbHint)}
                          className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            selectedKbId === chip.kbHint
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {chipText}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Matching Repair Guides & Price Range */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-600">
                    {lang === 'en' ? 'Matching Repair Guides' : 'Panduan Perbaikan yang Cocok'}
                  </div>
                  <div className="space-y-1.5">
                    {symptomMatches.articles.map((art) => {
                      const selected = selectedKbId === art.kb_id;
                      const [minP, maxP] = estimateRangeFromCostBand(art.cost_band?.code);
                      return (
                        <button
                          key={art.kb_id}
                          type="button"
                          onClick={() => setSelectedKbId(art.kb_id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900">
                              {lang === 'en' ? art.title_en : art.title_id}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                              <span translate="no" className="font-mono text-slate-500">
                                {art.kb_id}
                              </span>
                              <span>·</span>
                              <span>
                                {lang === 'en' ? 'Tier' : 'Tingkat'} {skillFromArticle(art)}
                              </span>
                              {art.estimated_time_label && (
                                <>
                                  <span>·</span>
                                  <span>{art.estimated_time_label}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-xs font-semibold text-indigo-700 tabular-nums">
                            {formatIdr(minP)} – {formatIdr(maxP)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">
                  <input
                    type="checkbox"
                    checked={lockReported}
                    onChange={(e) => setLockReported(e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-700"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Device shows an account / activation lock (Google FRP, iCloud, Mi Account)'
                      : 'Perangkat memiliki kunci akun / aktivasi (Google FRP, iCloud, Mi Account)'}
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
                  <span className="text-xs font-medium text-indigo-900">
                    {lang === 'en'
                      ? 'Estimated Price Range (Non-Binding):'
                      : 'Perkiraan Biaya Awal (Belum Mengikat):'}
                  </span>
                  <span className="text-sm font-bold text-indigo-700 tabular-nums">
                    {formatIdr(estMin)} – {formatIdr(estMax)}
                  </span>
                </div>
              </div>
            )}

            {/* STEP 3: Physical Condition & Quick Check */}
            {wizardStep === 2 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {lang === 'en'
                      ? 'Step 3 · Physical Condition & Quick Check'
                      : 'Langkah 3 · Kondisi Fisik & Pemeriksaan Cepat'}
                  </h2>
                </div>

                {/* 2D Wireframe + Zones */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-5">
                    <svg
                      viewBox="0 0 180 280"
                      className="h-56 w-40 select-none"
                      role="img"
                      aria-label={
                        lang === 'en'
                          ? 'Interactive 2D smartphone cosmetic inspection diagram'
                          : 'Diagram inspeksi fisik smartphone 2D interaktif'
                      }
                    >
                      <rect
                        x="25"
                        y="12"
                        width="130"
                        height="256"
                        rx="20"
                        fill="#ffffff"
                        stroke={CONDITION_META[zones.front_frame].color}
                        strokeWidth="6"
                        tabIndex={0}
                        role="button"
                        aria-label={`${WIREFRAME_ZONES[1].labelEn}: ${CONDITION_META[zones.front_frame][lang]}`}
                        onClick={() => cycleZoneCondition('front_frame')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            cycleZoneCondition('front_frame');
                          }
                        }}
                        className="cursor-pointer"
                      />
                      <rect
                        x="34"
                        y="24"
                        width="112"
                        height="218"
                        rx="12"
                        fill={`${CONDITION_META[zones.front_glass].color}18`}
                        stroke={CONDITION_META[zones.front_glass].color}
                        strokeWidth="2.5"
                        tabIndex={0}
                        role="button"
                        aria-label={`${WIREFRAME_ZONES[0].labelEn}: ${CONDITION_META[zones.front_glass][lang]}`}
                        onClick={() => cycleZoneCondition('front_glass')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            cycleZoneCondition('front_glass');
                          }
                        }}
                        className="cursor-pointer"
                      />
                      <rect
                        x="98"
                        y="32"
                        width="38"
                        height="42"
                        rx="8"
                        fill={`${CONDITION_META[zones.camera_bump].color}22`}
                        stroke={CONDITION_META[zones.camera_bump].color}
                        strokeWidth="2"
                        tabIndex={0}
                        role="button"
                        aria-label={`${WIREFRAME_ZONES[3].labelEn}: ${CONDITION_META[zones.camera_bump][lang]}`}
                        onClick={() => cycleZoneCondition('camera_bump')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            cycleZoneCondition('camera_bump');
                          }
                        }}
                        className="cursor-pointer"
                      />
                      <rect
                        x="72"
                        y="252"
                        width="36"
                        height="10"
                        rx="4"
                        fill={CONDITION_META[zones.usb_port].color}
                        tabIndex={0}
                        role="button"
                        aria-label={`${WIREFRAME_ZONES[4].labelEn}: ${CONDITION_META[zones.usb_port][lang]}`}
                        onClick={() => cycleZoneCondition('usb_port')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            cycleZoneCondition('usb_port');
                          }
                        }}
                        className="cursor-pointer"
                      />
                      <circle
                        cx="54"
                        cy="257"
                        r="5"
                        fill={CONDITION_META[zones.bottom_screws].color}
                        tabIndex={0}
                        role="button"
                        aria-label={`${WIREFRAME_ZONES[5].labelEn}: ${CONDITION_META[zones.bottom_screws][lang]}`}
                        onClick={() => cycleZoneCondition('bottom_screws')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            cycleZoneCondition('bottom_screws');
                          }
                        }}
                        className="cursor-pointer"
                      />
                      <circle
                        cx="126"
                        cy="257"
                        r="5"
                        fill={CONDITION_META[zones.bottom_screws].color}
                      />
                    </svg>
                    <p className="mt-2 text-center text-xs text-slate-600">
                      {lang === 'en'
                        ? 'Tap any area to cycle condition'
                        : 'Ketuk area untuk ubah kondisi'}
                    </p>
                  </div>

                  <div className="space-y-2 md:col-span-7">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {WIREFRAME_ZONES.map((z) => {
                        const cond = zones[z.id];
                        const meta = CONDITION_META[cond];
                        return (
                          <button
                            key={z.id}
                            type="button"
                            onClick={() => cycleZoneCondition(z.id)}
                            className="flex min-h-[44px] items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-50"
                          >
                            <span className="font-medium text-slate-800">
                              {lang === 'en' ? z.labelEn : z.labelId}
                            </span>
                            <Badge variant={meta.badge}>
                              {lang === 'en' ? meta.en : meta.id}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>

                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={lciTriggered}
                        onChange={(e) => setLciTriggered(e.target.checked)}
                        className="h-4 w-4 rounded accent-rose-600"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Liquid Indicator (LCI) Triggered / Red'
                          : 'Indikator Cairan (LCI) Merah / Terpicu'}
                      </span>
                    </label>

                    <div>
                      <label
                        htmlFor="intake-cosmetic-notes"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        {lang === 'en' ? 'Cosmetic Notes (Optional)' : 'Catatan Fisik (Opsional)'}
                      </label>
                      <input
                        id="intake-cosmetic-notes"
                        type="text"
                        value={cosmeticNotes}
                        onChange={(e) => setCosmeticNotes(e.target.value)}
                        placeholder={
                          lang === 'en'
                            ? 'e.g. Fine hairline scratch near speaker grille…'
                            : 'mis. Gores halus dekat lubang speaker…'
                        }
                        className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Photos & Accessories */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
                      <span className="flex items-center gap-1.5">
                        <Camera className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                        {lang === 'en' ? 'Check-In Photos (Optional)' : 'Foto Kondisi (Opsional)'}
                      </span>
                      <span className="tabular-nums text-slate-600">
                        {photoSlots.filter(Boolean).length}/6
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {photoSlots.map((captured, idx) => (
                        <button
                          key={idx}
                          type="button"
                          aria-label={
                            lang === 'en' ? `Photo slot ${idx + 1}` : `Slot foto ${idx + 1}`
                          }
                          aria-pressed={captured}
                          onClick={() =>
                            setPhotoSlots((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                          }
                          className={`min-h-[44px] rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                            captured
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="mb-2 text-xs font-semibold text-slate-800">
                      {lang === 'en' ? 'Accessories Left with Shop' : 'Aksesoris yang Dititipkan'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ACCESSORIES_OPTIONS.map((acc) => {
                        const checked = accessories.includes(acc.key);
                        return (
                          <button
                            key={acc.key}
                            type="button"
                            aria-pressed={checked}
                            onClick={() =>
                              setAccessories((prev) =>
                                checked ? prev.filter((a) => a !== acc.key) : [...prev, acc.key]
                              )
                            }
                            className={`min-h-[38px] rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              checked
                                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {lang === 'en' ? acc.en : acc.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Streamlined 15-pt Quick Check */}
                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {lang === 'en'
                          ? 'Baseline Functional Check (15 Points)'
                          : 'Pemeriksaan Fungsi Awal (15 Poin)'}
                      </div>
                      <p className="text-xs text-slate-600">
                        {lang === 'en'
                          ? `${exceptionCount} marked faulty/untested · Tap only exceptions to speed up check-in.`
                          : `${exceptionCount} ditandai bermasalah/tidak diuji · Ketuk pengecualian saja untuk check-in cepat.`}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleBootableMode(true)}
                        className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold ${
                          deviceBootable
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {lang === 'en' ? 'Powers On (Normal)' : 'Menyala (Normal)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBootableMode(false)}
                        className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold ${
                          !deviceBootable
                            ? 'border-amber-700 bg-amber-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {lang === 'en' ? 'Dead / Unsafe' : 'Mati / Tahan'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {CHECKLIST_15_ITEMS.map((item) => {
                      const val = checklist[item.key] ?? 'pass';
                      const nextVal: TestOutcome =
                        val === 'pass' ? 'fail' : val === 'fail' ? 'unable_to_test' : 'pass';
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() =>
                            setChecklist((prev) => ({ ...prev, [item.key]: nextVal }))
                          }
                          className={`flex min-h-[42px] items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                            val === 'pass'
                              ? 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                              : val === 'fail'
                                ? 'border-rose-300 bg-rose-50 text-rose-800'
                                : 'border-amber-300 bg-amber-50 text-amber-900'
                          }`}
                        >
                          <span className="truncate font-medium">
                            {lang === 'en' ? item.en : item.id}
                          </span>
                          <span className="shrink-0 font-semibold">
                            {val === 'pass'
                              ? lang === 'en'
                                ? 'OK'
                                : 'Normal'
                              : val === 'fail'
                                ? lang === 'en'
                                  ? 'Faulty'
                                  : 'Rusak'
                                : lang === 'en'
                                  ? 'Untested'
                                  : 'Tunda'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: Device Access & Customer Consent */}
            {wizardStep === 3 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {lang === 'en'
                      ? 'Step 4 · Screen Unlock & Customer Consent'
                      : 'Langkah 4 · Akses Layar & Persetujuan Pelanggan'}
                  </h2>
                </div>

                {/* Device Access Policy Box */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {lang === 'en' ? 'Device Access Method' : 'Metode Akses Perangkat'}
                    </span>
                    <Badge variant="indigo">
                      {isPasscodeBlocked ? 'repair_mode_only active' : policy.passcodePolicy}
                    </Badge>
                  </div>

                  {isPasscodeBlocked ? (
                    <p className="text-xs leading-relaxed text-slate-700">
                      {lang === 'en'
                        ? 'Shop policy uses OEM Repair / Maintenance Mode only — customer passcodes are not collected at the counter.'
                        : 'Kebijakan toko hanya menggunakan Mode Perbaikan OEM — kata sandi pelanggan tidak dicatat di konter.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            {
                              id: 'repair_mode',
                              en: 'OEM Repair Mode',
                              idLabel: 'Mode Perbaikan OEM',
                            },
                            {
                              id: 'vault_passcode',
                              en: 'Encrypted Passcode Vault',
                              idLabel: 'Brankas Sandi Terenkripsi',
                            },
                            {
                              id: 'limited_test_waiver',
                              en: 'No Unlock (Limited Testing)',
                              idLabel: 'Tanpa Buka Sandi (Uji Terbatas)',
                            },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setDeviceAccessMode(mode.id)}
                            className={`min-h-[40px] rounded-lg border px-3 text-xs font-semibold ${
                              deviceAccessMode === mode.id
                                ? 'border-indigo-700 bg-indigo-700 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {lang === 'en' ? mode.en : mode.idLabel}
                          </button>
                        ))}
                      </div>

                      {deviceAccessMode === 'vault_passcode' && !isPasscodeMaskedForRole && (
                        <div>
                          <label
                            htmlFor="intake-vault-passcode"
                            className="mb-1 block text-xs font-medium text-slate-800"
                          >
                            {lang === 'en'
                              ? 'AES-256 Vault Passcode (Purged on Handover)'
                              : 'Sandi Brankas AES-256 (Dihapus saat Serah Terima)'}
                          </label>
                          <input
                            id="intake-vault-passcode"
                            type="password"
                            autoComplete="off"
                            spellCheck={false}
                            value={vaultPasscode}
                            onChange={(e) => setVaultPasscode(e.target.value)}
                            placeholder="••••••"
                            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-base sm:text-sm"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Plain-Language Consent Waivers */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Customer Agreements' : 'Persetujuan Pelanggan'}
                  </div>

                  <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={backupAck}
                      onChange={(e) => setBackupAck(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded accent-indigo-700"
                    />
                    <span>
                      {lang === 'en'
                        ? 'I acknowledge data backup is my responsibility before service.'
                        : 'Saya memahami pencadangan data adalah tanggung jawab pemilik sebelum servis.'}
                    </span>
                  </label>

                  <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={wipeWaiver}
                      onChange={(e) => setWipeWaiver(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded accent-indigo-700"
                    />
                    <span>
                      {lang === 'en'
                        ? 'I consent to OS reset / data wipe if required for software repair (Optional).'
                        : 'Saya menyetujui reset OS / hapus data jika diperlukan untuk perbaikan sistem (Opsional).'}
                    </span>
                  </label>

                  {liquidIngress && (
                    <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">
                      <input
                        type="checkbox"
                        checked={liquidWaiver}
                        onChange={(e) => setLiquidWaiver(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded accent-rose-600"
                      />
                      <span>
                        {lang === 'en'
                          ? 'Liquid damage progressive-failure disclosure acknowledged.'
                          : 'Saya memahami risiko kerusakan lanjutan akibat cairan.'}
                      </span>
                    </label>
                  )}

                  {lockReported && (
                    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-medium text-amber-950">
                        <input
                          type="checkbox"
                          checked={ownershipVerified}
                          onChange={(e) => setOwnershipVerified(e.target.checked)}
                          className="h-4 w-4 rounded accent-amber-700"
                        />
                        <span>
                          {lang === 'en'
                            ? 'Ownership Verified (ID + Proof of Purchase)'
                            : 'Kepemilikan Terverifikasi (KTP + Nota Asli)'}
                        </span>
                      </label>
                      <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-medium text-amber-950">
                        <input
                          type="checkbox"
                          checked={stolenCheckPassed}
                          onChange={(e) => setStolenCheckPassed(e.target.checked)}
                          className="h-4 w-4 rounded accent-amber-700"
                        />
                        <span>
                          {lang === 'en'
                            ? 'Stolen / Blacklist Check Passed'
                            : 'Lolos Cek Daftar Hitam / Curian'}
                        </span>
                      </label>
                    </div>
                  )}

                  <div className="pt-2">
                    <label
                      htmlFor="intake-signature"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      {lang === 'en'
                        ? 'Customer Full Name Signature'
                        : 'Tanda Tangan Nama Lengkap Pelanggan'}
                    </label>
                    <input
                      id="intake-signature"
                      type="text"
                      value={signatureName}
                      onChange={(e) => setSignatureName(e.target.value)}
                      placeholder={
                        lang === 'en'
                          ? `Type "${customerName || 'customer full name'}"…`
                          : `Ketik "${customerName || 'nama lengkap pelanggan'}"…`
                      }
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-base text-slate-900 placeholder:text-slate-500 sm:text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: Final Review & Claim Slip Generation */}
            {wizardStep === 4 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {lang === 'en'
                      ? 'Step 5 · Review & Generate Claim Slip'
                      : 'Langkah 5 · Tinjau & Buat Slip Klaim'}
                  </h2>
                </div>

                <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Customer' : 'Pelanggan'}
                    </dt>
                    <dd className="font-semibold text-slate-900">
                      {customerName} · {customerPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Device & IMEI' : 'Perangkat & IMEI'}
                    </dt>
                    <dd className="font-semibold text-slate-900">
                      {brand} {model} (
                      <span translate="no" className="font-mono text-xs">
                        {imeiUnverified ? 'IMEI_UNVERIFIED' : imei1}
                      </span>
                      )
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Reported Issue & Estimate' : 'Keluhan & Estimasi'}
                    </dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      {symptomQuery.trim() ||
                        (lang === 'en' ? selectedArticle.title_en : selectedArticle.title_id)}{' '}
                      ({formatIdr(estMin)} – {formatIdr(estMax)})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Safety & Condition' : 'Keamanan & Kondisi'}
                    </dt>
                    <dd className="font-medium text-slate-900">
                      {swollenBattery || liquidIngress
                        ? lang === 'en'
                          ? 'Safety Hold Required'
                          : 'Perlu Penahanan Keamanan'
                        : lang === 'en'
                          ? 'Clear for Diagnosis'
                          : 'Aman untuk Diagnosis'}{' '}
                      · {photoSlots.filter(Boolean).length}{' '}
                      {lang === 'en' ? 'photos' : 'foto'} ·{' '}
                      {accessories.length} {lang === 'en' ? 'accessories' : 'aksesoris'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Signed By' : 'Ditandatangani Oleh'}
                    </dt>
                    <dd className="font-semibold text-slate-900">{signatureName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-600">
                      {lang === 'en' ? 'Branch' : 'Cabang'}
                    </dt>
                    <dd translate="no" className="font-mono text-xs font-semibold text-slate-800">
                      {branchId}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </StepperWizard>
        </div>
      ) : (
        /* Layer 0.5 Safety Triage (Existing Tickets) */
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="triage-ticket-select"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {lang === 'en' ? 'Select Ticket for Triage' : 'Pilih Tiket untuk Triase'}
                </label>
                <select
                  id="triage-ticket-select"
                  aria-label={
                    lang === 'en' ? 'Select Ticket for Triage' : 'Pilih Tiket untuk Triase'
                  }
                  value={selectedTicket?.id ?? ''}
                  onChange={(e) => setSelectedTicketId(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-medium text-slate-900 sm:text-sm"
                >
                  {activeTickets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.device.brand} {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                    </option>
                  ))}
                </select>
              </div>

              {selectedTicket && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={openEditCustomerDeviceSheet}>
                    <Edit3 className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                    {lang === 'en'
                      ? 'Edit Customer / Device Info'
                      : 'Edit Info Pelanggan / Perangkat'}
                  </Button>
                  {selectedTicket.stage === 'diagnosis' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveModule('bench')}
                    >
                      {lang === 'en' ? 'Send to Bench Diagnosis' : 'Lanjut ke Diagnosis Meja'}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          </Card>

          {selectedTicket && (
            <>
              <div data-testid="selected-ticket-summary">
                <Card className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          translate="no"
                          className="font-mono text-base font-bold text-slate-900"
                        >
                          {selectedTicket.id}
                        </span>
                        <StatusBadge stage={selectedTicket.stage} lang={lang} />
                        {selectedTicket.triage.safetyHoldActive && (
                          <Badge variant="red">SafetyHold ACTIVE</Badge>
                        )}
                        {selectedTicket.triage.lockHoldActive && (
                          <Badge variant="amber">LOCK_HOLD ACTIVE</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-700">
                        {selectedTicket.customer.name} ({selectedTicket.customer.phone}) ·{' '}
                        {selectedTicket.device.brand} {selectedTicket.device.model} (IMEI:{' '}
                        <span translate="no" className="font-mono">
                          {selectedTicket.device.imei1}
                        </span>
                        )
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {lang === 'en' ? 'Condition:' : 'Fisik:'}{' '}
                        {selectedTicket.custody.cosmeticNotes}
                      </p>
                      {selectedTicket.issues[0]?.symptomSummary && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {lang === 'en' ? 'Symptom:' : 'Keluhan:'}{' '}
                          {selectedTicket.issues[0].symptomSummary}
                        </p>
                      )}
                    </div>
                    <div className="text-right text-xs text-slate-600">
                      <div>
                        {lang === 'en' ? 'Gate Policy:' : 'Kebijakan:'}{' '}
                        <strong className="text-slate-900">
                          {policy.workflowEnforcement === 'hard_gates'
                            ? lang === 'en'
                              ? 'Strict Safety Gates'
                              : 'Pemeriksaan Ketat'
                            : lang === 'en'
                              ? 'Flexible Board'
                              : 'Papan Fleksibel'}
                        </strong>
                      </div>
                      <div className="mt-0.5">
                        {lang === 'en' ? 'Guide:' : 'Panduan:'}{' '}
                        <span translate="no" className="font-mono font-semibold text-indigo-700">
                          {selectedTicket.issues[0]?.kbId ?? '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>

              {selectedTicket.triage.safetyHoldActive && (
                <div role="alert">
                  <Card className="border-rose-300 bg-rose-50 p-4">
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
                      <div>
                        <h3 className="text-sm font-bold text-rose-900">
                          SafetyHold:{' '}
                          {lang === 'en'
                            ? 'T03 Power-On / Charging Hard-Locked'
                            : 'T03 Daya / Pengisian Terkunci Keras'}
                        </h3>
                        <p className="mt-0.5 text-xs text-rose-800">
                          {lang === 'en'
                            ? 'T01 (Liquid) or T02 (Swollen Battery) is flagged. Heat gun is prohibited; isolate battery with IPA + plastic spudger & log B3 hazmat disposal, or clear both T01 & T02 to NO.'
                            : 'T01 (Cairan) atau T02 (Baterai Kembung) terdeteksi. Dilarang heat gun; isolasi dengan IPA + spudger plastik & catat limbah B3, atau ubah T01 & T02 ke TIDAK.'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={mitigationNotes}
                        onChange={(e) => setMitigationNotes(e.target.value)}
                        aria-label="SafetyHold mitigation notes"
                        placeholder={
                          lang === 'en'
                            ? 'Record safety isolation / B3 disposal action…'
                            : 'Catat tindakan isolasi / pembuangan B3…'
                        }
                        className="min-h-[44px] min-w-[240px] flex-1 rounded-lg border border-rose-200 bg-white px-3 py-2 text-base sm:text-sm"
                      />
                      <Button
                        variant="danger"
                        disabled={!mitigationNotes.trim()}
                        onClick={() => mitigateSafetyHold(selectedTicket.id, mitigationNotes.trim())}
                      >
                        {lang === 'en'
                          ? 'Mitigate SafetyHold & Log B3 Hazmat'
                          : 'Mitigasi SafetyHold & Catat Limbah B3'}
                      </Button>
                    </div>
                  </Card>
                </div>
              )}

              {showLockGate && (
                <Card className="border-amber-300 bg-amber-50 p-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-amber-950">
                        {lang === 'en'
                          ? 'Ownership & Blacklist Gate (LOCK_HOLD)'
                          : 'Gerbang Kepemilikan & Cek Curian (LOCK_HOLD)'}
                      </h3>
                      <p className="mt-0.5 text-xs text-amber-900">
                        {lang === 'en'
                          ? 'Activation Lock / Google FRP requires verified ID + original purchase invoice and clean IMEI check before advancing.'
                          : 'Kunci Aktivasi / Google FRP wajib verifikasi KTP + nota pembelian asli dan cek IMEI bersih sebelum lanjut.'}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-medium text-amber-950">
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={lockOwnerCheck}
                            onChange={(e) => setLockOwnerCheck(e.target.checked)}
                            className="h-4 w-4 rounded accent-amber-700"
                          />
                          <span>
                            {lang === 'en'
                              ? 'Ownership Verified (ID + Invoice)'
                              : 'Kepemilikan Terverifikasi (KTP + Nota)'}
                          </span>
                        </label>
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={lockStolenCheck}
                            onChange={(e) => setLockStolenCheck(e.target.checked)}
                            className="h-4 w-4 rounded accent-amber-700"
                          />
                          <span>
                            {lang === 'en'
                              ? 'Stolen / Blacklist Check Passed'
                              : 'Lolos Cek Daftar Hitam / Curian'}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            verifyOwnershipLockGate(
                              selectedTicket.id,
                              lockOwnerCheck,
                              lockStolenCheck
                            )
                          }
                          className="min-h-[44px] rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
                        >
                          {lang === 'en'
                            ? 'Verify Ownership & Unlock Gate'
                            : 'Verifikasi Kepemilikan & Buka Gerbang'}
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {triageFeedback && (
                <InlineAlert tone="danger">{triageFeedback}</InlineAlert>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {TRIAGE_STEPS.map((step) => {
                  const ans = selectedTicket.triage.answers[step.step_id] ?? null;
                  const locked = step.step_id === 'T03' && isT03Locked;

                  return (
                    <Card
                      key={step.step_id}
                      className={`p-4 ${
                        locked
                          ? 'border-rose-200 bg-slate-50 opacity-90'
                          : ans === 'yes' && step.is_safety_hold
                            ? 'border-rose-300 bg-rose-50/40'
                            : ''
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            translate="no"
                            className="font-mono text-xs font-bold text-indigo-700"
                          >
                            {step.step_id}
                          </span>
                          <Badge variant={step.layer === '0.5' ? 'red' : 'neutral'}>
                            Layer {step.layer}
                          </Badge>
                          {locked && <Badge variant="red">LOCKED by SafetyHold</Badge>}
                        </div>
                        {ans && (
                          <Badge variant={ans === 'yes' ? 'amber' : 'green'}>
                            {ans.toUpperCase()}
                          </Badge>
                        )}
                      </div>

                      <p className="text-sm font-medium text-slate-900">
                        {lang === 'en' ? step.q_en : step.q_id}
                      </p>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={locked}
                          aria-label={`${step.step_id} YES`}
                          onClick={() => handleTriageAnswer(step.step_id, 'yes')}
                          className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            ans === 'yes'
                              ? 'bg-amber-700 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {lang === 'en' ? 'YES' : 'YA'}
                        </button>
                        <button
                          type="button"
                          disabled={locked}
                          aria-label={`${step.step_id} NO`}
                          onClick={() => handleTriageAnswer(step.step_id, 'no')}
                          className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            ans === 'no'
                              ? 'bg-emerald-700 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {lang === 'en' ? 'NO' : 'TIDAK'}
                        </button>
                      </div>

                      {ans === 'yes' && (
                        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">
                          <div className="font-semibold">
                            {lang === 'en' ? step.ya.label_en : step.ya.label_id}
                          </div>
                          <div className="mt-1 text-xs text-amber-900">
                            Route: <strong>{step.ya.route}</strong> ·{' '}
                            {lang === 'en' ? step.ya.note_en : step.ya.note_id}
                          </div>
                        </div>
                      )}

                      {ans === 'no' && (
                        <div className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{lang === 'en' ? step.lanjut_en : step.lanjut_id}</span>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Edit Customer / Device Info FormSheet */}
      <FormSheet
        open={editSheetOpen && Boolean(selectedTicket)}
        onClose={() => setEditSheetOpen(false)}
        title={
          lang === 'en' ? 'Edit Customer / Device Info' : 'Edit Info Pelanggan / Perangkat'
        }
        subtitle={
          selectedTicket
            ? `${selectedTicket.id} — ${selectedTicket.device.brand} ${selectedTicket.device.model}`
            : undefined
        }
        onSubmit={handleSaveCustomerDeviceEdit}
        submitLabel={lang === 'en' ? 'Save Info' : 'Simpan Info'}
      >
        <div data-testid="edit-intake-ticket-form" className="space-y-3">
          <div>
            <label
              htmlFor="intake-edit-customer-name"
              className="mb-1.5 block text-xs font-medium text-slate-800"
            >
              {lang === 'en' ? 'Customer Name' : 'Nama Pelanggan'}
            </label>
            <input
              id="intake-edit-customer-name"
              type="text"
              value={editCustomerName}
              onChange={(e) => setEditCustomerName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="intake-edit-customer-phone"
              className="mb-1.5 block text-xs font-medium text-slate-800"
            >
              {lang === 'en' ? 'Phone / WhatsApp' : 'No. HP / WhatsApp'}
            </label>
            <input
              id="intake-edit-customer-phone"
              type="tel"
              value={editCustomerPhone}
              onChange={(e) => setEditCustomerPhone(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="intake-edit-cosmetic-notes"
              className="mb-1.5 block text-xs font-medium text-slate-800"
            >
              {lang === 'en' ? 'Cosmetic Notes' : 'Catatan Kosmetik'}
            </label>
            <textarea
              id="intake-edit-cosmetic-notes"
              rows={2}
              value={editCosmeticNotes}
              onChange={(e) => setEditCosmeticNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="intake-edit-symptom-summary"
              className="mb-1.5 block text-xs font-medium text-slate-800"
            >
              {lang === 'en' ? 'Symptom Summary' : 'Ringkasan Keluhan'}
            </label>
            <textarea
              id="intake-edit-symptom-summary"
              rows={2}
              value={editSymptomSummary}
              onChange={(e) => setEditSymptomSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
            />
          </div>

          {editError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {editError}
            </p>
          )}
        </div>
      </FormSheet>
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'intake',
  order: 2,
  titleEn: 'Intake & Layer 0.5 Triage',
  titleId: 'Penerimaan & Triase Layer 0.5',
  shortTitleEn: 'Intake',
  shortTitleId: 'Penerimaan',
  iconName: 'ClipboardList',
  Component: IntakeModule,
};
