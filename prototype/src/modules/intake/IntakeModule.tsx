import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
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
  Card,
  FormSheet,
  RoleGateBanner,
  SectionHeader,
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
  { id: 'bottom_screws', labelEn: 'Bottom Pentalobe/Torx', labelId: 'Baut Bawah' },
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
  { key: 'OEM Charger', en: 'OEM Charger & Cable', id: 'Charger & Kabel Asli' },
  { key: 'Retail Box / Invoice', en: 'Box / Invoice', id: 'Dus / Nota Asli' },
];

const QUICK_SYMPTOM_CHIPS = [
  { label: 'mati total', kbHint: 'KB-C02-05' },
  { label: 'sentuh hantu', kbHint: 'KB-C01-03' },
  { label: 'baterai kembung', kbHint: 'KB-C02-02' },
  { label: 'kena air', kbHint: 'KB-C11-01' },
  { label: 'tidak mengisi', kbHint: 'KB-C03-01' },
  { label: 'FRP / terkunci', kbHint: 'KB-C10-02' },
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

export const IntakeModule: React.FC = () => {
  const {
    lang,
    role,
    branchId,
    policy,
    tickets,
    selectedTicket,
    setSelectedTicketId,
    createIntakeTicket,
    updateTicket,
    updateTriageStep,
    mitigateSafetyHold,
    verifyOwnershipLockGate,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<'walkin' | 'triage'>('walkin');

  // Walk-in Wizard State
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [brand, setBrand] = useState('Samsung');
  const [model, setModel] = useState('Galaxy A54 5G');
  const [imei1, setImei1] = useState('354829104829118');
  const [imeiUnverified, setImeiUnverified] = useState(false);
  const [gsmaChecked, setGsmaChecked] = useState<'idle' | 'clean' | 'flagged'>('idle');
  const [symptomQuery, setSymptomQuery] = useState('');
  const [selectedKbId, setSelectedKbId] = useState('KB-C01-01');
  const [swollenBattery, setSwollenBattery] = useState(false);
  const [liquidIngress, setLiquidIngress] = useState(false);

  // Cosmetic Wireframe & Custody
  const [zones, setZones] = useState<Record<WireframeZoneId, ZoneCondition>>({
    front_glass: 'clean',
    front_frame: 'clean',
    back_glass: 'clean',
    camera_bump: 'clean',
    usb_port: 'clean',
    bottom_screws: 'clean',
  });
  const [lciTriggered, setLciTriggered] = useState(false);
  const [accessories, setAccessories] = useState<string[]>(['SIM Tray']);
  const [photoSlots, setPhotoSlots] = useState<boolean[]>([
    true,
    true,
    true,
    true,
    false,
    false,
  ]);

  // 15-pt Adaptive Checklist
  const [deviceBootable, setDeviceBootable] = useState(true);
  const [checklist, setChecklist] = useState<Record<string, TestOutcome>>(() =>
    Object.fromEntries(CHECKLIST_15_ITEMS.map((item) => [item.key, 'pass']))
  );

  // ConsentGate & DeviceAccess
  const [backupAck, setBackupAck] = useState(true);
  const [wipeWaiver, setWipeWaiver] = useState(false);
  const [liquidWaiver, setLiquidWaiver] = useState(false);
  const [ownershipVerified, setOwnershipVerified] = useState(true);
  const [stolenCheckPassed, setStolenCheckPassed] = useState(true);
  const [signatureName, setSignatureName] = useState('');
  const [deviceAccessMode, setDeviceAccessMode] = useState<DeviceAccessMode>('repair_mode');
  const [vaultPasscode, setVaultPasscode] = useState('');

  // Created Ticket Slip Preview
  const [createdSlipTicket, setCreatedSlipTicket] = useState<RepairTicket | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit Customer / Device Info FormSheet State
  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editCosmeticNotes, setEditCosmeticNotes] = useState('');
  const [editSymptomSummary, setEditSymptomSummary] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // Triage Tab State
  const [mitigationNotes, setMitigationNotes] = useState(
    'Swollen cell safely isolated with IPA + plastic spudger; logged to B3 hazmat bin.'
  );
  const [triageFeedback, setTriageFeedback] = useState<string | null>(null);
  const [lockOwnerCheck, setLockOwnerCheck] = useState(false);
  const [lockStolenCheck, setLockStolenCheck] = useState(false);

  // IMEI Checks
  const imeiValid = useMemo(() => isValidImeiLuhn(imei1), [imei1]);
  const duplicateImeiTicket = useMemo(() => {
    const clean = imei1.replace(/\D/g, '');
    if (clean.length < 10) return undefined;
    return tickets.find((t) => t.device.imei1.replace(/\D/g, '') === clean);
  }, [imei1, tickets]);

  // Two-Layer Layman Symptom Mapper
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
    if (!bootable) {
      setChecklist(
        Object.fromEntries(CHECKLIST_15_ITEMS.map((item) => [item.key, 'unable_to_test']))
      );
    } else {
      setChecklist(
        Object.fromEntries(CHECKLIST_15_ITEMS.map((item) => [item.key, 'pass']))
      );
    }
  };

  const handleApplySymptomChip = (label: string, kbHint: string) => {
    setSymptomQuery(label);
    setSelectedKbId(kbHint);
    if (kbHint === 'KB-C02-02') setSwollenBattery(true);
    if (kbHint === 'KB-C11-01') {
      setLiquidIngress(true);
      setLciTriggered(true);
    }
  };

  const handleCreateWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!customerName.trim() || !customerPhone.trim()) {
      setFormError(
        lang === 'en'
          ? 'Customer name and phone number are required.'
          : 'Nama pelanggan dan nomor HP wajib diisi.'
      );
      return;
    }
    if (!imeiUnverified && !imeiValid) {
      setFormError(
        lang === 'en'
          ? 'IMEI must pass 15-digit Luhn validation or toggle IMEI_UNVERIFIED for dead phones.'
          : 'IMEI harus lolos validasi Luhn 15 digit atau aktifkan IMEI_UNVERIFIED untuk HP mati.'
      );
      return;
    }

    const ticket = createIntakeTicket({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      brand: brand.trim() || 'Generic',
      model: model.trim() || 'Smartphone',
      imei1: imeiUnverified ? 'IMEI_UNVERIFIED' : imei1.replace(/\D/g, ''),
      symptomSummary:
        symptomQuery.trim() ||
        (lang === 'en' ? selectedArticle.title_en : selectedArticle.title_id),
      kbId: selectedArticle.kb_id,
      estimatedMinIdr: estMin,
      estimatedMaxIdr: estMax,
      swollenBattery,
      liquidIngress,
    });
    setCreatedSlipTicket(ticket);
    setSelectedTicketId(ticket.id);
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

    // If user explicitly clears both T01 and T02 to 'no', clear SafetyHold so T03 unlocks
    if ((stepId === 'T01' || stepId === 'T02') && answer === 'no') {
      const otherStep = stepId === 'T01' ? 'T02' : 'T01';
      const otherAnswer = selectedTicket.triage.answers[otherStep];
      if (otherAnswer === 'no' && selectedTicket.triage.safetyHoldActive) {
        mitigateSafetyHold(
          selectedTicket.id,
          'Layer 0.5 cleared: both T01 (liquid) and T02 (swollen battery) answered NO.'
        );
      }
    }
  };

  const isPasscodeBlocked = policy.passcodePolicy === 'repair_mode_only';
  const isPasscodeMaskedForRole =
    policy.passcodePolicy === 'owner_only_vault' && role !== 'owner';

  const t01Answer = selectedTicket?.triage.answers.T01 ?? null;
  const t02Answer = selectedTicket?.triage.answers.T02 ?? null;
  const isT03Locked = Boolean(
    selectedTicket &&
      policy.workflowEnforcement === 'hard_gates' &&
      (selectedTicket.triage.safetyHoldActive ||
        t01Answer === 'yes' ||
        t02Answer === 'yes')
  );

  const showLockGate = Boolean(
    selectedTicket &&
      (selectedTicket.triage.lockHoldActive ||
        selectedTicket.snapshot.activationLock !== 'none' ||
        selectedTicket.issues.some((i) => i.kbId === 'KB-C10-02'))
  );

  return (
    <div className="space-y-4">
      <RoleGateBanner
        allowedRoles={['owner', 'front_desk', 'tech_l1', 'tech_l2']}
        messageEn="Walk-in intake and Layer 0.5 triage are operated by Front Desk / CS and L1/L2 technicians."
        messageId="Penerimaan walk-in dan triase Layer 0.5 dijalankan oleh Kasir/CS dan teknisi L1/L2."
      />

      <SectionHeader
        title={
          lang === 'en'
            ? 'Walk-In Intake, Custody & Layer 0.5 Triage'
            : 'Penerimaan Walk-In, Kustodi & Triase Layer 0.5'
        }
        subtitle={
          lang === 'en'
            ? 'SRO v2.1.0 <90s check-in, Luhn/Kemenperin IMEI gate, 2D wireframe, ConsentGate & hard-locked T01–T08 triage.'
            : 'Check-in <90 detik SRO v2.1.0, validasi IMEI Luhn/Kemenperin, wireframe 2D, ConsentGate & triase terkunci T01–T08.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={lang === 'en' ? 'Select Ticket for Triage' : 'Pilih Tiket untuk Triase'}
              value={selectedTicket?.id ?? ''}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="min-h-[44px] rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.device.brand} {t.device.model} ({STAGE_LABELS[t.stage][lang]})
                </option>
              ))}
            </select>

            {selectedTicket && (
              <button
                type="button"
                onClick={openEditCustomerDeviceSheet}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5 text-blue-600" />
                {lang === 'en' ? 'Edit Customer / Device Info' : 'Edit Info Pelanggan / Perangkat'}
              </button>
            )}

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('walkin')}
                className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-semibold transition ${
                  activeTab === 'walkin'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'en' ? 'Walk-In Intake & Custody' : 'Penerimaan Walk-In'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('triage')}
                className={`min-h-[44px] rounded-md px-3 py-2 text-xs font-semibold transition ${
                  activeTab === 'triage'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'en' ? 'Layer 0.5 Triage (T01–T08)' : 'Triase Layer 0.5 (T01–T08)'}
              </button>
            </div>
          </div>
        }
      />

      {activeTab === 'walkin' ? (
        <form onSubmit={handleCreateWalkIn} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Left Column: Customer, IMEI, Symptom Mapper & 15-pt Checklist */}
          <div className="space-y-4">
            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <UserPlus className="h-4 w-4 text-blue-600" />
                  {lang === 'en'
                    ? '1. Customer CRM & Device Registry'
                    : '1. CRM Pelanggan & Registrasi Perangkat'}
                </h3>
                <Badge variant="blue">{branchId}</Badge>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'en' ? 'Customer Name *' : 'Nama Pelanggan *'}
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Budi Santoso"
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'en' ? 'Phone / WhatsApp *' : 'No. HP / WhatsApp *'}
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0812-3456-7890"
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'en' ? 'Device Brand' : 'Merek Perangkat'}
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  {lang === 'en' ? 'Device Model' : 'Model Perangkat'}
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </label>
              </div>

              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    IMEI 1 (15-digit Luhn & Kemenperin CEIR)
                  </label>
                  <label className="flex min-h-[44px] items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={imeiUnverified}
                      onChange={(e) => setImeiUnverified(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>IMEI_UNVERIFIED ({lang === 'en' ? 'Dead phone' : 'HP Mati'})</span>
                  </label>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={imei1}
                    disabled={imeiUnverified}
                    onChange={(e) => setImei1(e.target.value)}
                    placeholder="15-digit IMEI"
                    className="min-h-[44px] min-w-[200px] flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs disabled:bg-slate-100"
                  />
                  {!imeiUnverified && (
                    <Badge variant={imeiValid ? 'green' : 'red'}>
                      {imeiValid ? 'Luhn Valid' : 'Invalid Luhn'}
                    </Badge>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setGsmaChecked(imei1.endsWith('0') ? 'flagged' : 'clean')
                    }
                    className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {lang === 'en' ? 'Check GSMA / Kemenperin' : 'Cek GSMA / Kemenperin'}
                  </button>
                  {gsmaChecked === 'clean' && (
                    <Badge variant="green">CEIR Registered • GSMA Clean</Badge>
                  )}
                  {gsmaChecked === 'flagged' && (
                    <Badge variant="red">GSMA / CEIR Alert</Badge>
                  )}
                </div>

                {duplicateImeiTicket && !imeiUnverified && (
                  <div className="mt-2 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>
                      {lang === 'en'
                        ? `Duplicate IMEI found on ${duplicateImeiTicket.id} (${duplicateImeiTicket.stage}) — check Warranty Return eligibility.`
                        : `IMEI duplikat ditemukan pada ${duplicateImeiTicket.id} (${duplicateImeiTicket.stage}) — cek kelayakan Retur Garansi.`}
                    </span>
                  </div>
                )}
              </div>
            </Card>

            {/* Two-Layer Layman Symptom Mapper */}
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  {lang === 'en'
                    ? '2. Two-Layer Layman Symptom Mapper (SRO v2.1.0)'
                    : '2. Pemetaan Keluhan Awam 2-Lapis (SRO v2.1.0)'}
                </h3>
                <Badge variant="purple">
                  {selectedArticle?.kb_id} • {skillFromArticle(selectedArticle)}
                </Badge>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={symptomQuery}
                  onChange={(e) => setSymptomQuery(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? 'Describe complaint (e.g. "mati total", "sentuh hantu", "baterai kembung", "no charging")'
                      : 'Tulis keluhan pelanggan (mis. "mati total", "sentuh hantu", "baterai kembung")'
                  }
                  className="min-h-[44px] w-full rounded-md border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_SYMPTOM_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => handleApplySymptomChip(chip.label, chip.kbHint)}
                    className="min-h-[44px] rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {symptomMatches.glossary.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {symptomMatches.glossary.map((g) => (
                    <span
                      key={g.term_id}
                      className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-700"
                    >
                      <strong>{lang === 'en' ? g.term_en_label : g.term_id_label}</strong>
                      <span className="text-slate-400">({g.mapped_sro_iri})</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-3 space-y-2">
                {symptomMatches.articles.map((art) => {
                  const active = art.kb_id === selectedKbId;
                  const [p50, p90] = estimateRangeFromCostBand(art.cost_band?.code);
                  return (
                    <button
                      key={art.kb_id}
                      type="button"
                      onClick={() => setSelectedKbId(art.kb_id)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition ${
                        active
                          ? 'border-blue-500 bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          <span className="font-mono text-blue-700">{art.kb_id}</span> —{' '}
                          {lang === 'en' ? art.title_en : art.title_id}
                        </div>
                        <div className="text-slate-500">
                          {lang === 'en' ? art.category_name_en : art.category_name_id} •{' '}
                          {skillFromArticle(art)} • {art.estimated_time_label ?? '30-60m'}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono text-[11px] font-semibold text-slate-800">
                        {formatIdr(p50)} – {formatIdr(p90)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold text-blue-900">
                    {lang === 'en' ? 'Non-binding Estimate (P50–P90):' : 'Estimasi Non-Mengikat (P50–P90):'}
                  </span>{' '}
                  <span className="font-mono font-bold text-blue-800">
                    {formatIdr(estMin)} – {formatIdr(estMax)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex min-h-[44px] items-center gap-1.5 text-amber-900">
                    <input
                      type="checkbox"
                      checked={liquidIngress}
                      onChange={(e) => {
                        setLiquidIngress(e.target.checked);
                        if (e.target.checked) setLciTriggered(true);
                      }}
                      className="h-4 w-4 rounded"
                    />
                    <span>{lang === 'en' ? 'Liquid (T01)' : 'Cairan (T01)'}</span>
                  </label>
                  <label className="flex min-h-[44px] items-center gap-1.5 text-red-900">
                    <input
                      type="checkbox"
                      checked={swollenBattery}
                      onChange={(e) => setSwollenBattery(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>{lang === 'en' ? 'Swollen Batt (T02)' : 'Baterai Kembung (T02)'}</span>
                  </label>
                </div>
              </div>
            </Card>

            {/* 15-Point Adaptive Pre-Repair Checklist */}
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? '3. 15-Point Adaptive Pre-Repair Checklist'
                    : '3. Checklist Pra-Servis Adaptif 15-Titik'}
                </h3>
                <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleBootableMode(true)}
                    className={`min-h-[44px] rounded px-3 py-2 font-medium ${
                      deviceBootable ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {lang === 'en' ? 'Bootable' : 'Menyala'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBootableMode(false)}
                    className={`min-h-[44px] rounded px-3 py-2 font-medium ${
                      !deviceBootable ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {lang === 'en' ? 'Dead / Locked' : 'Mati / Terkunci'}
                  </button>
                </div>
              </div>

              {!deviceBootable && (
                <div className="mb-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
                  blockReason: <code>unable_to_test</code> —{' '}
                  {lang === 'en'
                    ? 'Device dead or locked at intake; functional tests deferred until post-triage.'
                    : 'Perangkat mati atau terkunci saat masuk; tes fungsi ditunda.'}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {CHECKLIST_15_ITEMS.map((item) => (
                  <div
                    key={item.key}
                    className="flex min-h-[44px] items-center justify-between gap-2 rounded border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate text-slate-700">
                      {lang === 'en' ? item.en : item.id}
                    </span>
                    <select
                      aria-label={item.en}
                      value={checklist[item.key]}
                      disabled={!deviceBootable}
                      onChange={(e) =>
                        setChecklist((prev) => ({
                          ...prev,
                          [item.key]: e.target.value as TestOutcome,
                        }))
                      }
                      className="min-h-[44px] rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
                    >
                      <option value="pass">pass</option>
                      <option value="fail">fail</option>
                      <option value="unable_to_test">unable_to_test</option>
                    </select>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right Column: 2D Wireframe, ConsentGate, DeviceAccess & Submit */}
          <div className="space-y-4">
            <Card className="p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Smartphone className="h-4 w-4 text-blue-600" />
                {lang === 'en'
                  ? '4. 2D Cosmetic Wireframe & Custody'
                  : '4. Wireframe Kosmetik 2D & Kustodi'}
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                {lang === 'en'
                  ? 'Tap any zone to cycle: Clean → Scratch → Crack → Dent → Missing Screw.'
                  : 'Ketuk zona untuk ubah kondisi: Mulus → Goresan → Retak → Penyok → Baut Hilang.'}
              </p>

              <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-2">
                <div className="flex justify-center">
                  <svg
                    viewBox="0 0 180 200"
                    className="h-48 w-44 shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-2"
                    aria-label="2D Device Cosmetic Wireframe"
                  >
                    {/* Front phone */}
                    <rect
                      x="14"
                      y="16"
                      width="64"
                      height="120"
                      rx="10"
                      fill="#ffffff"
                      stroke={CONDITION_META[zones.front_frame].color}
                      strokeWidth="4"
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('front_frame')}
                    />
                    <rect
                      x="20"
                      y="24"
                      width="52"
                      height="104"
                      rx="5"
                      fill={CONDITION_META[zones.front_glass].color}
                      fillOpacity="0.22"
                      stroke={CONDITION_META[zones.front_glass].color}
                      strokeWidth="1.5"
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('front_glass')}
                    />
                    {/* Back phone */}
                    <rect
                      x="98"
                      y="16"
                      width="64"
                      height="120"
                      rx="10"
                      fill={CONDITION_META[zones.back_glass].color}
                      fillOpacity="0.18"
                      stroke={CONDITION_META[zones.back_glass].color}
                      strokeWidth="2"
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('back_glass')}
                    />
                    <rect
                      x="105"
                      y="23"
                      width="24"
                      height="24"
                      rx="5"
                      fill={CONDITION_META[zones.camera_bump].color}
                      fillOpacity="0.35"
                      stroke={CONDITION_META[zones.camera_bump].color}
                      strokeWidth="1.5"
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('camera_bump')}
                    />
                    {/* USB-C & Bottom screws */}
                    <rect
                      x="36"
                      y="150"
                      width="20"
                      height="10"
                      rx="3"
                      fill={CONDITION_META[zones.usb_port].color}
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('usb_port')}
                    />
                    <circle
                      cx="26"
                      cy="155"
                      r="4"
                      fill={CONDITION_META[zones.bottom_screws].color}
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('bottom_screws')}
                    />
                    <circle
                      cx="66"
                      cy="155"
                      r="4"
                      fill={CONDITION_META[zones.bottom_screws].color}
                      className="cursor-pointer"
                      onClick={() => cycleZoneCondition('bottom_screws')}
                    />
                    <text x="26" y="185" fontSize="10" fill="#475569">
                      Front
                    </text>
                    <text x="115" y="185" fontSize="10" fill="#475569">
                      Back
                    </text>
                  </svg>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {WIREFRAME_ZONES.map((z) => {
                    const meta = CONDITION_META[zones[z.id]];
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => cycleZoneCondition(z.id)}
                        className="flex min-h-[44px] items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                      >
                        <span className="text-left text-slate-700">
                          {lang === 'en' ? z.labelEn : z.labelId}
                        </span>
                        <Badge variant={meta.badge}>
                          {lang === 'en' ? meta.en : meta.id}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                <label className="flex min-h-[44px] items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={lciTriggered}
                    onChange={(e) => setLciTriggered(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>
                    LCI {lang === 'en' ? 'Triggered (Red)' : 'Merah (Terkena Cairan)'}
                  </span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-slate-600">
                    {photoSlots.filter(Boolean).length}/6 {lang === 'en' ? 'photos' : 'foto'}
                  </span>
                  {photoSlots.map((filled, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setPhotoSlots((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                      }
                      className={`min-h-[44px] min-w-[44px] rounded text-xs font-bold ${
                        filled
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-2">
                {ACCESSORIES_OPTIONS.map((acc) => {
                  const checked = accessories.includes(acc.key);
                  return (
                    <label
                      key={acc.key}
                      className="flex min-h-[44px] items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setAccessories((prev) =>
                            e.target.checked
                              ? [...prev, acc.key]
                              : prev.filter((x) => x !== acc.key)
                          )
                        }
                        className="h-4 w-4 rounded"
                      />
                      <span>{lang === 'en' ? acc.en : acc.id}</span>
                    </label>
                  );
                })}
              </div>
            </Card>

            {/* ConsentGate & DeviceAccess */}
            <Card className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Lock className="h-4 w-4 text-blue-600" />
                  {lang === 'en'
                    ? '5. ConsentGate & DeviceAccess'
                    : '5. ConsentGate & Akses Perangkat'}
                </h3>
                <Badge variant="amber">{policy.passcodePolicy}</Badge>
              </div>

              <div className="space-y-1 text-xs text-slate-700">
                <label className="flex min-h-[44px] items-center gap-2">
                  <input
                    type="checkbox"
                    checked={backupAck}
                    onChange={(e) => setBackupAck(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Customer acknowledged data backup responsibility'
                      : 'Pelanggan memahami tanggung jawab backup data'}
                  </span>
                </label>
                <label className="flex min-h-[44px] items-center gap-2">
                  <input
                    type="checkbox"
                    checked={wipeWaiver}
                    onChange={(e) => setWipeWaiver(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Factory-wipe / OS reflash risk waiver'
                      : 'Persetujuan risiko factory-wipe / flash ulang'}
                  </span>
                </label>
                <label className="flex min-h-[44px] items-center gap-2">
                  <input
                    type="checkbox"
                    checked={liquidWaiver}
                    onChange={(e) => setLiquidWaiver(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span>
                    {lang === 'en'
                      ? 'Liquid ingress zero-warranty waiver'
                      : 'Persetujuan tanpa garansi untuk perangkat kena cairan'}
                  </span>
                </label>
                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="flex min-h-[44px] items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={ownershipVerified}
                      onChange={(e) => setOwnershipVerified(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>ownershipVerified</span>
                  </label>
                  <label className="flex min-h-[44px] items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={stolenCheckPassed}
                      onChange={(e) => setStolenCheckPassed(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>stolenCheckPassed</span>
                  </label>
                </div>
              </div>

              {/* DeviceAccess honoring policy.passcodePolicy */}
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div className="mb-1.5 flex items-center justify-between font-semibold text-slate-800">
                  <span>DeviceAccess</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    policy: {policy.passcodePolicy}
                  </span>
                </div>

                {isPasscodeBlocked ? (
                  <div className="rounded border border-blue-200 bg-blue-50 px-2.5 py-2 text-blue-900">
                    {lang === 'en'
                      ? 'repair_mode_only active: Raw customer passcode collection is disabled. Use OEM Repair/Maintenance Mode or Limited-Test Waiver.'
                      : 'repair_mode_only aktif: Input passcode pelanggan dinonaktifkan. Gunakan Mode Perbaikan OEM atau Limited-Test Waiver.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <select
                      aria-label="Device Access Mode"
                      value={deviceAccessMode}
                      onChange={(e) =>
                        setDeviceAccessMode(e.target.value as DeviceAccessMode)
                      }
                      className="min-h-[44px] w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="repair_mode">OEM Repair / Maintenance Mode</option>
                      <option value="vault_passcode">AES-256 Passcode Vault</option>
                      <option value="limited_test_waiver">Limited-Test Waiver</option>
                    </select>
                    <label className="block">
                      <span className="text-slate-600">
                        {lang === 'en' ? 'AES-256 Vault Passcode' : 'Passcode Vault AES-256'}
                      </span>
                      <input
                        type={isPasscodeMaskedForRole ? 'password' : 'text'}
                        value={vaultPasscode}
                        disabled={isPasscodeMaskedForRole}
                        onChange={(e) => setVaultPasscode(e.target.value)}
                        placeholder={
                          isPasscodeMaskedForRole
                            ? 'Masked (owner_only_vault)'
                            : 'PIN / Pattern token'
                        }
                        className="mt-1 min-h-[44px] w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs disabled:bg-slate-100"
                      />
                    </label>
                  </div>
                )}
              </div>

              <label className="mt-3 block text-xs font-medium text-slate-700">
                {lang === 'en' ? 'Customer E-Signature' : 'Tanda Tangan Elektronik Pelanggan'}
                <input
                  type="text"
                  value={signatureName}
                  onChange={(e) => setSignatureName(e.target.value)}
                  placeholder={customerName || 'Full name / Nama lengkap'}
                  className="mt-1 min-h-[44px] w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </label>

              {formError && (
                <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-800">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <ClipboardList className="h-4 w-4" />
                {lang === 'en'
                  ? 'Create Walk-In Ticket & Generate QR Slip'
                  : 'Buat Tiket Walk-In & Cetak Slip QR'}
              </button>
            </Card>

            {createdSlipTicket && (
              <div data-testid="qr-custody-slip">
                <Card className="border-emerald-300 bg-emerald-50/40 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                        <QrCode className="h-4 w-4" />
                        {lang === 'en'
                          ? 'Custody & Triple QR Claim Slip Preview'
                          : 'Pratinjau Slip Kustodi & Label QR'}
                      </div>
                      <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                        {createdSlipTicket.id}
                      </div>
                      <div className="text-xs text-slate-700">
                        {createdSlipTicket.customer.name} • {createdSlipTicket.device.brand}{' '}
                        {createdSlipTicket.device.model}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                        <Badge variant="blue">Bin: ESD-{createdSlipTicket.branchId.toUpperCase()}-04</Badge>
                        <Badge variant="neutral">
                          SIM-Tray: {createdSlipTicket.id}-SIM
                        </Badge>
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-600">
                        Est: {formatIdr(createdSlipTicket.snapshot.estimatedMinIdr)} –{' '}
                        {formatIdr(createdSlipTicket.snapshot.estimatedMaxIdr)}
                      </div>
                    </div>
                    <div className="flex flex-col items-center rounded border border-slate-300 bg-white p-2">
                      <QrCode className="h-12 w-12 text-slate-900" />
                      <span className="mt-1 flex items-center gap-1 text-[10px] font-medium text-slate-500">
                        <Printer className="h-3 w-3" /> Thermal 58mm
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            )}
          </div>
        </form>
      ) : (
        /* Layer 0.5 Safety-Patched Triage (T01-T08) */
        <div className="space-y-4">
          {selectedTicket ? (
            <>
              <div data-testid="selected-ticket-summary">
                <Card className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-bold text-slate-900">
                        {selectedTicket.id}
                      </span>
                      <Badge variant="blue">
                        {STAGE_LABELS[selectedTicket.stage][lang]}
                      </Badge>
                      {selectedTicket.triage.safetyHoldActive && (
                        <Badge variant="red">SafetyHold ACTIVE</Badge>
                      )}
                      {selectedTicket.triage.lockHoldActive && (
                        <Badge variant="amber">LOCK_HOLD ACTIVE</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {selectedTicket.customer.name} ({selectedTicket.customer.phone}) •{' '}
                      {selectedTicket.device.brand} {selectedTicket.device.model} (IMEI:{' '}
                      {selectedTicket.device.imei1})
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {lang === 'en' ? 'Cosmetic:' : 'Kosmetik:'} {selectedTicket.custody.cosmeticNotes}
                    </p>
                    {selectedTicket.issues[0]?.symptomSummary && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {lang === 'en' ? 'Symptom:' : 'Keluhan:'}{' '}
                        {selectedTicket.issues[0].symptomSummary}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <div>
                      {lang === 'en' ? 'Workflow Enforcement:' : 'Penegakan Alur:'}{' '}
                      <strong className="text-slate-800">{policy.workflowEnforcement}</strong>
                    </div>
                    <div>
                      {lang === 'en' ? 'Primary KB:' : 'KB Utama:'}{' '}
                      <span className="font-mono font-semibold text-blue-700">
                        {selectedTicket.issues[0]?.kbId ?? '—'}
                      </span>
                    </div>
                  </div>
                </div>
                </Card>
              </div>

              {selectedTicket.triage.safetyHoldActive && (
                <div role="alert">
                  <Card className="border-red-300 bg-red-50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                        <div>
                          <h4 className="text-sm font-bold text-red-900">
                            SafetyHold: {lang === 'en' ? 'T03 Power-On / Charging Hard-Locked' : 'T03 Daya / Pengisian Terkunci Keras'}
                          </h4>
                          <p className="mt-0.5 text-xs text-red-800">
                            {lang === 'en'
                              ? 'T01 (Liquid) or T02 (Swollen Battery) is flagged. Heat gun is prohibited; isolate battery with IPA + plastic spudger & log B3 hazmat disposal, or clear both T01 & T02 to NO.'
                              : 'T01 (Cairan) atau T02 (Baterai Kembung) terdeteksi. Dilarang heat gun; isolasi dengan IPA + spudger plastik & catat limbah B3, atau ubah T01 & T02 ke TIDAK.'}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={mitigationNotes}
                        onChange={(e) => setMitigationNotes(e.target.value)}
                        aria-label="SafetyHold mitigation notes"
                        className="min-h-[44px] min-w-[240px] flex-1 rounded-md border border-red-200 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => mitigateSafetyHold(selectedTicket.id, mitigationNotes)}
                        className="min-h-[44px] rounded-md bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
                      >
                        {lang === 'en'
                          ? 'Mitigate SafetyHold & Log B3 Hazmat'
                          : 'Mitigasi SafetyHold & Catat Limbah B3'}
                      </button>
                    </div>
                  </Card>
                </div>
              )}

              {showLockGate && (
                <Card className="border-amber-300 bg-amber-50 p-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                    <div className="flex-1">
                      <h4 className="text-sm font-bold text-amber-950">
                        {lang === 'en'
                          ? 'KB-C10-02 Ownership & Stolen-Check Gate (LOCK_HOLD)'
                          : 'Gerbang Kepemilikan & Cek Curian KB-C10-02 (LOCK_HOLD)'}
                      </h4>
                      <p className="mt-0.5 text-xs text-amber-900">
                        {lang === 'en'
                          ? 'Activation Lock / Google FRP requires verified KTP + original purchase invoice and clean IMEI check before advancing.'
                          : 'Kunci Aktivasi / Google FRP wajib verifikasi KTP + nota pembelian asli dan cek IMEI bersih sebelum lanjut.'}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs font-medium text-amber-950">
                        <label className="flex min-h-[44px] items-center gap-2">
                          <input
                            type="checkbox"
                            checked={lockOwnerCheck}
                            onChange={(e) => setLockOwnerCheck(e.target.checked)}
                            className="h-4 w-4 rounded"
                          />
                          <span>
                            {lang === 'en'
                              ? 'Ownership Verified (KTP + Invoice)'
                              : 'Kepemilikan Terverifikasi (KTP + Nota)'}
                          </span>
                        </label>
                        <label className="flex min-h-[44px] items-center gap-2">
                          <input
                            type="checkbox"
                            checked={lockStolenCheck}
                            onChange={(e) => setLockStolenCheck(e.target.checked)}
                            className="h-4 w-4 rounded"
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
                          className="min-h-[44px] rounded-md bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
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
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {triageFeedback}
                </div>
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
                          ? 'border-red-200 bg-slate-50 opacity-85'
                          : ans === 'yes' && step.is_safety_hold
                            ? 'border-red-300 bg-red-50/40'
                            : ''
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-blue-700">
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
                          className={`min-h-[44px] rounded-md px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            ans === 'yes'
                              ? 'bg-amber-600 text-white'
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
                          className={`min-h-[44px] rounded-md px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            ans === 'no'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {lang === 'en' ? 'NO' : 'TIDAK'}
                        </button>
                      </div>

                      {ans === 'yes' && (
                        <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-950">
                          <div className="font-semibold">
                            {lang === 'en' ? step.ya.label_en : step.ya.label_id}
                          </div>
                          <div className="mt-1 text-[11px] text-amber-800">
                            Route: <strong>{step.ya.route}</strong> •{' '}
                            {lang === 'en' ? step.ya.note_en : step.ya.note_id}
                          </div>
                        </div>
                      )}

                      {ans === 'no' && (
                        <div className="mt-2 flex items-center gap-1 text-xs text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{lang === 'en' ? step.lanjut_en : step.lanjut_id}</span>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Edit Customer / Device Info FormSheet */}
      <FormSheet
        open={editSheetOpen && Boolean(selectedTicket)}
        onClose={() => setEditSheetOpen(false)}
        title={
          lang === 'en'
            ? 'Edit Customer / Device Info'
            : 'Edit Info Pelanggan / Perangkat'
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
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {lang === 'en' ? 'Customer Name *' : 'Nama Pelanggan *'}
            </label>
            <input
              id="intake-edit-customer-name"
              type="text"
              value={editCustomerName}
              onChange={(e) => setEditCustomerName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="intake-edit-customer-phone"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {lang === 'en' ? 'Phone / WhatsApp *' : 'No. HP / WhatsApp *'}
            </label>
            <input
              id="intake-edit-customer-phone"
              type="text"
              value={editCustomerPhone}
              onChange={(e) => setEditCustomerPhone(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="intake-edit-cosmetic-notes"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {lang === 'en' ? 'Cosmetic Notes' : 'Catatan Kosmetik'}
            </label>
            <textarea
              id="intake-edit-cosmetic-notes"
              rows={2}
              value={editCosmeticNotes}
              onChange={(e) => setEditCosmeticNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="intake-edit-symptom-summary"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {lang === 'en' ? 'Symptom Summary' : 'Ringkasan Keluhan'}
            </label>
            <textarea
              id="intake-edit-symptom-summary"
              rows={2}
              value={editSymptomSummary}
              onChange={(e) => setEditSymptomSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          {editError && (
            <p className="text-xs font-medium text-red-600">{editError}</p>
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
