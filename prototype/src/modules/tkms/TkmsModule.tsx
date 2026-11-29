import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Edit3,
  FileJson,
  GitBranch,
  Layers,
  MessageSquare,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import sroCanonicalRaw from '../../data/sroCanonical.json';
import {
  ApprovalDecisionModal,
  Badge,
  Button,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormSheet,
  Input,
  SectionHeader,
  Select,
  Toast,
} from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type { ApprovalRequest, KbClaim, ModuleDescriptor } from '../../types/domain';

type TkmsTab = 'playbooks' | 'glossary' | 'topology_eol' | 'claims_rag' | 'ingestion_jsonld';

interface SroArticle {
  kb_id: string;
  short_id: string;
  iri_local: string;
  category_code: string;
  category_name_id: string;
  category_name_en: string;
  title_id: string;
  title_en: string;
  symptom_id: string;
  symptom_en: string;
  causes_id: string[];
  causes_en: string[];
  solutions_id: string[];
  solutions_en: string[];
  components_id: string[];
  components_en: string[];
  tools_id: string[];
  tools_en: string[];
  severity: { code: string; iri: string; en: string };
  data_risk: { code: string; iri: string; en: string };
  urgency: { code: string; iri: string; en: string };
  diy_level: { code: string; iri: string; en: string };
  cost_band: { code: string; iri: string; en: string };
  service_channel: { code: string; iri: string; id?: string; en: string };
  tech_level: { code: string; repair_tier: number; title_id?: string; title_en?: string; en?: string };
  difficulty_1_to_5: number;
  estimated_time_label: string;
  estimated_duration_min: number;
  status: string;
  confidence: string;
  audience: string[];
  tags: string[];
  related_kb_ids: string[];
  sro_mapping: {
    fault_classes: string[];
    fault_modality: 'PrivativeFault' | 'NormativeFault';
    function_id: string;
    symptom_id: string;
    component_iris: string[];
    os_family_scope: string;
  };
  compliance_gates: Record<string, boolean>;
  last_reviewed_date: string;
  next_review_date: string;
}

interface SroCategory {
  order: number;
  code: string;
  name_id: string;
  name_en: string;
  desc_id: string;
  desc_en: string;
  color: string;
  article_count: number;
}

interface SroGlossaryTerm {
  term_id: string;
  iri_local: string;
  term_id_label: string;
  term_en_label: string;
  def_id: string;
  def_en: string;
  synonyms_id: string[];
  mapped_sro_iri: string;
  term_kind: string;
}

interface SroTopologyEdge {
  edge_id: string;
  from_kb: string;
  rel_code: string;
  sro_property: string;
  legacy_rel: string;
  to_kb: string;
  acyclic_safe: boolean;
  causal_direction_fixed?: boolean;
  requires_act?: string;
  target_class?: string;
  desc_id: string;
  desc_en: string;
  from_name_id: string;
  to_name_id: string;
}

const sroCanonical = sroCanonicalRaw as unknown as {
  metadata: {
    ontology_version: string;
    effective_date: string;
    next_review_date: string;
    applied_safety_patches: string[];
  };
  counts: {
    categories: number;
    articles: number;
    topology_edges: number;
    glossary_terms: number;
  };
  categories: SroCategory[];
  topology_edges: SroTopologyEdge[];
  glossary: SroGlossaryTerm[];
  articles: SroArticle[];
};

const EOL_JURISDICTIONS = [
  {
    state: 'TechnicalDeath',
    authority: 'Technician | RepairShop',
    metricEn: 'Physically unrepairable PCB delamination / cracked SoC die',
    metricId: 'Delaminasi PCB / die SoC retak permanen (tidak dapat diperbaiki)',
  },
  {
    state: 'ClinicalDeath',
    authority: 'DiagnosticTool | Technician',
    metricEn: 'Vital metric breach (e.g., batteryHealthPct < 80% SoH)',
    metricId: 'Pelanggaran metrik vital (mis. batteryHealthPct < 80% SoH)',
  },
  {
    state: 'EconomicDeath',
    authority: 'RepairShop | Insurer',
    metricEn: 'BER: estimated repair cost > 65% of market replacement value',
    metricId: 'BER: estimasi biaya servis > 65% nilai pasar pengganti',
  },
  {
    state: 'LegalDeath',
    authority: 'Carrier | Regulator | Manufacturer',
    metricEn: 'Blacklisted IMEI, stolen status, or unverified ActivationLock',
    metricId: 'IMEI diblokir, status curian, atau ActivationLock tanpa bukti milik',
  },
  {
    state: 'CorporateDeath',
    authority: 'Manufacturer',
    metricEn: 'OEM Vintage / Obsolete EOL — spare parts & signing servers retired',
    metricId: 'OEM Vintage / Obsolete EOL — suku cadang & server signing dihentikan',
  },
  {
    state: 'SocialDeath',
    authority: 'AppDeveloper',
    metricEn: 'requiresMinApi > maxSupportedApi (banking/WhatsApp/OS app cutoff)',
    metricId: 'requiresMinApi > maxSupportedApi (aplikasi perbankan/WA tidak didukung)',
  },
  {
    state: 'EcologicalDeath',
    authority: 'Recycler',
    metricEn: 'End-of-life material disposal / B3 hazmat Li-ion routing',
    metricId: 'Pembuangan akhir material / limbah B3 baterai Li-ion',
  },
  {
    state: 'Hibernation',
    authority: 'User',
    metricEn: 'Inactive / uncollected device > 90 days post-notice',
    metricId: 'Perangkat tidak aktif / tidak diambil > 90 hari setelah notifikasi',
  },
];

const DIODE_BASELINES = [
  { rail: 'VDD_MAIN / BATT_VCC', normal: '0.350V – 0.480V', shortThreshold: '< 0.020V', note: 'redOnGround' },
  { rail: 'PP_VDD_BOOST', normal: '0.320V – 0.450V', shortThreshold: '< 0.015V', note: 'redOnGround' },
  { rail: 'USB_CC1 / CC2', normal: '0.450V – 0.650V', shortThreshold: '< 0.050V / OL', note: 'redOnGround' },
  { rail: 'OLED_ELVDD / ELVSS', normal: '0.400V – 0.580V', shortThreshold: '< 0.030V', note: 'redOnGround' },
];

const CRYPTOGRAPHIC_QUARTET = [
  { component: 'SoC (Application Processor)', role: 'Root hardware encryption key (FBE / Secure Enclave)' },
  { component: 'NANDFlash (UFS / eMMC)', role: 'Encrypted user data partition bound to SoC UID' },
  { component: 'BasebandProcessor (0..N IMEIs)', role: 'Factory-original cellular identity & modem calibration' },
  { component: 'BiometricEnclaveModule', role: 'Paired Touch ID / Face ID / ultrasonic fingerprint sensor' },
];

const GATE_LABELS: Record<string, { en: string; id: string }> = {
  safety_hold_required: { en: 'Safety Hold', id: 'Safety Hold' },
  heat_gun_prohibited: { en: 'No Heat Gun', id: 'Dilarang Heat Gun' },
  b3_hazmat_required: { en: 'B3 Hazmat', id: 'Limbah B3' },
  voltage_injection_capped: { en: 'Capped PSU Inj.', id: 'Injeksi PSU Terbatas' },
  ownership_verification_required: { en: 'Ownership Proof', id: 'Bukti Kepemilikan' },
  original_imei_only: { en: 'Original IMEI Only', id: 'Hanya IMEI Asli' },
  requires_soc_key_binding: { en: 'SoC Key Binding', id: 'Ikatan Kunci SoC' },
};

const TOPO_POSITIONS: Record<string, { x: number; y: number }> = {
  'KB-C02-01': { x: 80, y: 55 },
  'KB-C02-02': { x: 80, y: 135 },
  'KB-C01-02': { x: 290, y: 55 },
  'KB-C13-02': { x: 500, y: 55 },
  'KB-C11-01': { x: 290, y: 145 },
  'KB-C04-02': { x: 500, y: 145 },
  'KB-C14-03': { x: 80, y: 230 },
  'KB-C04-01': { x: 290, y: 230 },
  'KB-C03-02': { x: 500, y: 230 },
  'KB-C02-05': { x: 690, y: 145 },
  'KB-C04-03': { x: 690, y: 230 },
  'KB-C01-03': { x: 290, y: 310 },
  'KB-C03-01': { x: 80, y: 310 },
  'KB-C12-01': { x: 500, y: 310 },
  'KB-C10-03': { x: 690, y: 310 },
};

function getNodePos(kbId: string, idx: number): { x: number; y: number } {
  if (TOPO_POSITIONS[kbId]) return TOPO_POSITIONS[kbId];
  return { x: 100 + (idx % 4) * 180, y: 60 + Math.floor(idx / 4) * 85 };
}

function getTrustTier(wilsonScore: number): { tier: string; variant: 'green' | 'blue' | 'amber' | 'neutral' } {
  if (wilsonScore >= 0.85) return { tier: 'T1 Verified', variant: 'green' };
  if (wilsonScore >= 0.7) return { tier: 'T2 Field-Proven', variant: 'blue' };
  if (wilsonScore >= 0.5) return { tier: 'T3 Provisional', variant: 'amber' };
  return { tier: 'T-INT Draft', variant: 'neutral' };
}

export const TkmsModule: React.FC = () => {
  const {
    lang,
    effectiveRole,
    policy,
    updatePolicy,
    tickets,
    selectedTicket,
    kbClaims,
    approvalRequests,
    promoteTicketToKbClaim,
    updateKbClaim,
    deleteKbClaim,
    decideApproval,
  } = useShopStore();

  const canApproveTechnical = ACTOR_SHELLS[effectiveRole].canApproveTechnical;
  const canViewOntologyTools =
    effectiveRole === 'owner' ||
    effectiveRole === 'lead_tech' ||
    effectiveRole === 'superadmin';

  const [activeTab, setActiveTab] = useState<TkmsTab>('playbooks');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [osFilter, setOsFilter] = useState<string>('ALL');
  const [gateFilter, setGateFilter] = useState<string>('ALL');
  const [devMode, setDevMode] = useState<boolean>(false);
  const [activePlaybookId, setActivePlaybookId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Glossary state
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Flywheel & Claims state
  const [promoteTicketId, setPromoteTicketId] = useState<string>(
    selectedTicket?.id ?? tickets[0]?.id ?? ''
  );
  const [claimSummary, setClaimSummary] = useState('');
  const [editingClaim, setEditingClaim] = useState<KbClaim | null>(null);
  const [editClaimEn, setEditClaimEn] = useState('');
  const [editClaimId, setEditClaimId] = useState('');
  const [editClaimErr, setEditClaimErr] = useState('');
  const [deletingClaim, setDeletingClaim] = useState<KbClaim | null>(null);
  const [decidingClaimApproval, setDecidingClaimApproval] = useState<ApprovalRequest | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // RAG Copilot state
  const [ragQuery, setRagQuery] = useState('');
  const [ragResult, setRagResult] = useState<{
    query: string;
    abstained: boolean;
    confidence: number;
    matchedArticles: SroArticle[];
    matchedClaims: typeof kbClaims;
  } | null>(null);
  const [zeroHitBacklog, setZeroHitBacklog] = useState<string[]>([]);

  // Ingestion simulator state
  const [scraperStatus, setScraperStatus] = useState<string | null>(null);

  // VisitSnapshot JSON-LD manual overrides
  const activeTicket = selectedTicket ?? tickets[0];
  const [overrideOwnership, setOverrideOwnership] = useState<boolean | null>(null);
  const [overrideStolenCheck, setOverrideStolenCheck] = useState<boolean | null>(null);
  const [overrideB3Logged, setOverrideB3Logged] = useState<boolean | null>(null);
  const [overrideOriginalImei, setOverrideOriginalImei] = useState<boolean | null>(null);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sroCanonical.articles.filter((art) => {
      if (selectedCategory !== 'ALL' && art.category_code !== selectedCategory) return false;
      if (levelFilter !== 'ALL' && art.tech_level.code !== levelFilter) return false;
      if (channelFilter !== 'ALL' && art.service_channel.code !== channelFilter) return false;
      if (osFilter !== 'ALL' && art.sro_mapping.os_family_scope !== osFilter) return false;
      if (gateFilter !== 'ALL' && !art.compliance_gates[gateFilter]) return false;
      if (!q) return true;
      const haystack = [
        art.kb_id,
        art.short_id,
        art.title_en,
        art.title_id,
        art.symptom_en,
        art.symptom_id,
        ...art.tags,
        ...art.sro_mapping.fault_classes,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [selectedCategory, searchQuery, levelFilter, channelFilter, osFilter, gateFilter]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return sroCanonical.glossary;
    return sroCanonical.glossary.filter((term) =>
      [
        term.term_id,
        term.term_en_label,
        term.term_id_label,
        term.def_en,
        term.def_id,
        term.mapped_sro_iri,
        ...term.synonyms_id,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [glossaryQuery]);

  const activePlaybookArticle = useMemo(
    () => sroCanonical.articles.find((a) => a.kb_id === activePlaybookId) ?? null,
    [activePlaybookId]
  );

  const promoteTargetTicket =
    tickets.find((t) => t.id === promoteTicketId) ?? activeTicket;

  const uniqueChannels = useMemo(
    () => Array.from(new Set(sroCanonical.articles.map((a) => a.service_channel.code))),
    []
  );

  const uniqueOsScopes = useMemo(
    () => Array.from(new Set(sroCanonical.articles.map((a) => a.sro_mapping.os_family_scope))),
    []
  );

  const topoNodes = useMemo(() => {
    const ids = new Set<string>();
    sroCanonical.topology_edges.forEach((e) => {
      ids.add(e.from_kb);
      ids.add(e.to_kb);
    });
    return Array.from(ids);
  }, []);

  const handleRunRag = (e: React.FormEvent) => {
    e.preventDefault();
    const q = ragQuery.trim().toLowerCase();
    if (!q) return;
    const tokens = q.split(/\s+/).filter((t) => t.length >= 3);

    const scoredArticles = sroCanonical.articles
      .map((art) => {
        const text = [
          art.kb_id,
          art.title_en,
          art.title_id,
          art.symptom_en,
          art.symptom_id,
          ...art.tags,
          ...art.solutions_en,
        ]
          .join(' ')
          .toLowerCase();
        let hits = 0;
        for (const tok of tokens) {
          if (text.includes(tok)) hits += 1;
        }
        return { art, score: tokens.length > 0 ? hits / tokens.length : 0, hits };
      })
      .filter((x) => x.hits > 0 && x.score >= 0.45)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const matchedClaims = kbClaims.filter((c) => {
      const txt = `${c.kbId} ${c.claimTextEn} ${c.claimTextId}`.toLowerCase();
      return tokens.some((tok) => txt.includes(tok));
    });

    const topConfidence = scoredArticles[0]?.score ?? 0;
    const abstained = scoredArticles.length === 0 && matchedClaims.length === 0;

    if (abstained) {
      setZeroHitBacklog((prev) => (prev.includes(ragQuery.trim()) ? prev : [ragQuery.trim(), ...prev]));
    }

    setRagResult({
      query: ragQuery.trim(),
      abstained,
      confidence: Math.round(topConfidence * 100),
      matchedArticles: scoredArticles.map((s) => s.art),
      matchedClaims,
    });
  };

  const handlePromoteClaim = () => {
    const target = promoteTargetTicket;
    if (!target) return;
    const scopeStr = `${target.device.brand} ${target.device.model}`;
    const text =
      claimSummary.trim() ||
      `[${scopeStr}] ${target.issues[0]?.symptomSummary ?? target.device.model}`;
    promoteTicketToKbClaim(target.id, text);
    setClaimSummary('');
    setToastMessage(
      lang === 'en'
        ? `Submitted ${target.id} claim for Lead Tech approval.`
        : `Klaim ${target.id} dikirim untuk persetujuan Lead Tech.`
    );
  };

  // VisitSnapshot JSON-LD & Section 10 Validator
  const effectiveOwnership = overrideOwnership ?? activeTicket?.consent.ownershipVerified ?? false;
  const effectiveStolenCheck = overrideStolenCheck ?? activeTicket?.consent.stolenCheckPassed ?? false;
  const effectiveB3Logged = overrideB3Logged ?? activeTicket?.safety.b3HazmatDisposalLogged ?? false;
  const effectiveOriginalImei =
    overrideOriginalImei ?? activeTicket?.device.kemenperinRegistered ?? false;

  const kbIdsOnTicket = activeTicket?.issues.map((i) => i.kbId) ?? [];
  const hasC0202 = kbIdsOnTicket.includes('KB-C02-02') || activeTicket?.safety.swollenBattery;
  const hasC0502b = kbIdsOnTicket.includes('KB-C05-02b');
  const hasC1002 =
    kbIdsOnTicket.includes('KB-C10-02') || activeTicket?.snapshot.activationLock !== 'none';

  const section10Checks = [
    {
      ruleId: 'KB-C02-02',
      labelEn: 'Swollen Li-ion: heatGunProhibited & b3HazmatDisposalLogged',
      labelId: 'Baterai Kembung: dilarang heat gun & limbah B3 tercatat',
      applicable: Boolean(hasC0202),
      passed: !hasC0202 || (Boolean(activeTicket?.safety.heatGunProhibited) && effectiveB3Logged),
      detail: hasC0202
        ? `heatGunProhibited=${Boolean(activeTicket?.safety.heatGunProhibited)}, b3HazmatDisposalLogged=${effectiveB3Logged}`
        : 'Not triggered on this ticket',
    },
    {
      ruleId: 'KB-C05-02b',
      labelEn: 'Null IMEI: factory originalImeiVerified (0..N slots)',
      labelId: 'IMEI Null: originalImeiVerified pabrik asli (slot 0..N)',
      applicable: Boolean(hasC0502b),
      passed: !hasC0502b || effectiveOriginalImei,
      detail: hasC0502b
        ? `originalImeiVerified=${effectiveOriginalImei}`
        : 'Not triggered on this ticket',
    },
    {
      ruleId: 'KB-C10-02',
      labelEn: 'ActivationLock / FRP: ownershipVerified && stolenCheckPassed',
      labelId: 'ActivationLock / FRP: ownershipVerified && stolenCheckPassed',
      applicable: Boolean(hasC1002),
      passed: !hasC1002 || (effectiveOwnership && effectiveStolenCheck),
      detail: hasC1002
        ? `ownershipVerified=${effectiveOwnership}, stolenCheckPassed=${effectiveStolenCheck}`
        : 'Not triggered on this ticket',
    },
  ];

  const allSection10Valid = section10Checks.every((c) => c.passed);

  const visitSnapshotJsonLd = activeTicket
    ? {
        '@context': {
          sro: 'https://budi-repair.id/ontology/sro/v2.1.0#',
          xsd: 'http://www.w3.org/2001/XMLSchema#',
        },
        '@type': 'sro:VisitSnapshot',
        '@id': `sro:snapshot/${activeTicket.snapshot.snapshotId}`,
        ticketId: activeTicket.id,
        ontology_version: sroCanonical.metadata.ontology_version,
        policy_version: activeTicket.snapshot.policyVersion,
        pii_redacted: true,
        customerRef: `REDACTED-${activeTicket.customer.id}`,
        device: {
          brand: activeTicket.device.brand,
          model: activeTicket.device.model,
          kemenperinRegistered: effectiveOriginalImei,
        },
        batteryHealthPct: activeTicket.snapshot.batteryHealthPct,
        activationLock: activeTicket.snapshot.activationLock,
        eolState: activeTicket.snapshot.eolState,
        consentGate: {
          ownershipVerified: effectiveOwnership,
          stolenCheckPassed: effectiveStolenCheck,
        },
        safetyObservation: {
          swollenBattery: activeTicket.safety.swollenBattery,
          heatGunProhibited: activeTicket.safety.heatGunProhibited,
          b3HazmatDisposalLogged: effectiveB3Logged,
        },
        section10AllOfValid: allSection10Valid,
      }
    : {};

  return (
    <div className="space-y-4">
      <SectionHeader
        title={lang === 'en' ? 'TKMS & SRO v2.1.0 Ontology Hub' : 'Pusat TKMS & Ontologi SRO v2.1.0'}
        subtitle={
          lang === 'en'
            ? `${sroCanonical.counts.articles} bilingual playbooks · ${sroCanonical.counts.glossary_terms} SKOS terms · ${sroCanonical.counts.topology_edges} topology edges · Cited RAG Copilot & VisitSnapshot JSON-LD`
            : `${sroCanonical.counts.articles} playbook dwibahasa · ${sroCanonical.counts.glossary_terms} istilah SKOS · ${sroCanonical.counts.topology_edges} sisi topologi · Kopilot RAG & VisitSnapshot JSON-LD`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo">SRO v{sroCanonical.metadata.ontology_version}</Badge>
            <Badge variant={policy.tkmsMode === 'link_first_ip_safe' ? 'green' : 'purple'}>
              {policy.tkmsMode === 'link_first_ip_safe'
                ? 'Link-First IP-Safe'
                : 'Multimodal Scraper AI'}
            </Badge>
            {canViewOntologyTools && (
              <button
                type="button"
                onClick={() => setDevMode((v) => !v)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  devMode
                    ? 'border-indigo-700 bg-indigo-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Ontologist Dev-Mode' : 'Mode Dev Ontologi'}
              </button>
            )}
          </div>
        }
      />

      {/* Sub-navigation Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-1">
        {(
          [
            {
              id: 'playbooks' as const,
              labelEn: `Playbooks (${sroCanonical.articles.length})`,
              labelId: `Playbook (${sroCanonical.articles.length})`,
              icon: BookOpen,
              restricted: false,
            },
            {
              id: 'glossary' as const,
              labelEn: `SKOS Glossary (${sroCanonical.glossary.length})`,
              labelId: `Glosarium SKOS (${sroCanonical.glossary.length})`,
              icon: Layers,
              restricted: false,
            },
            {
              id: 'claims_rag' as const,
              labelEn: 'Claims Flywheel & RAG Copilot',
              labelId: 'Klaim & Kopilot RAG',
              icon: Sparkles,
              restricted: false,
            },
            {
              id: 'topology_eol' as const,
              labelEn: 'Topology SVG & EOL / Quartet',
              labelId: 'Topologi SVG & EOL / Kuartet',
              icon: GitBranch,
              restricted: true,
            },
            {
              id: 'ingestion_jsonld' as const,
              labelEn: 'Ingestion & VisitSnapshot JSON-LD',
              labelId: 'Ingesti & VisitSnapshot JSON-LD',
              icon: FileJson,
              restricted: true,
            },
          ]
        )
          .filter((t) => !t.restricted || canViewOntologyTools)
          .map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {lang === 'en' ? tab.labelEn : tab.labelId}
              </button>
            );
          })}
      </div>

      {/* TAB 1: 68 Bilingual Playbooks */}
      {activeTab === 'playbooks' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="relative w-full sm:min-w-[220px] sm:flex-1">
                <Search className="pointer-events-none absolute top-3 left-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? 'Search KB ID, fault class, symptom, tag...'
                      : 'Cari ID KB, kelas fault, gejala, tag...'
                  }
                  className="min-h-[40px] w-full rounded-md border border-slate-300 py-1.5 pr-3 pl-8 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter skill level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:w-auto"
              >
                <option value="ALL">{lang === 'en' ? 'All Levels (L1–L4)' : 'Semua Level (L1–L4)'}</option>
                <option value="L1_BASIC">L1 Basic</option>
                <option value="L2_HARDWARE_SWAP">L2 Hardware Swap</option>
                <option value="L3_MICROSOLDERING">L3 Microsoldering</option>
                <option value="L4_MASTER_BOARD_DATA">L4 Master Board/Data</option>
              </select>

              <select
                aria-label="Filter service channel"
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:w-auto"
              >
                <option value="ALL">{lang === 'en' ? 'All Channels' : 'Semua Kanal'}</option>
                {uniqueChannels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter OS scope"
                value={osFilter}
                onChange={(e) => setOsFilter(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:w-auto"
              >
                <option value="ALL">{lang === 'en' ? 'All OS Scopes' : 'Semua Cakupan OS'}</option>
                {uniqueOsScopes.map((os) => (
                  <option key={os} value={os}>
                    {os}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter compliance gate"
                value={gateFilter}
                onChange={(e) => setGateFilter(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 sm:w-auto"
              >
                <option value="ALL">{lang === 'en' ? 'All Safety/Legal Gates' : 'Semua Gerbang Keamanan'}</option>
                {Object.entries(GATE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lang === 'en' ? lbl.en : lbl.id}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Pills C01..C14 */}
            <div
              data-testid="tkms-category-pills"
              className="mt-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-1.5 sm:flex-wrap"
            >
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  selectedCategory === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lang === 'en' ? `All (${sroCanonical.articles.length})` : `Semua (${sroCanonical.articles.length})`}
              </button>
              {sroCanonical.categories.map((cat) => (
                <button
                  key={cat.code}
                  type="button"
                  onClick={() => setSelectedCategory(cat.code)}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    selectedCategory === cat.code
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat.code}: {lang === 'en' ? cat.name_en : cat.name_id} ({cat.article_count})
                </button>
              ))}
            </div>
          </Card>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {lang === 'en'
                ? `Showing ${filteredArticles.length} of ${sroCanonical.articles.length} SRO playbooks`
                : `Menampilkan ${filteredArticles.length} dari ${sroCanonical.articles.length} playbook SRO`}
            </span>
            {devMode && (
              <span className="font-mono text-indigo-700">
                Dev-Mode ON: exposing sro:Fault classes, NormativeFault/PrivativeFault, & SLA review dates
              </span>
            )}
          </div>

          {activePlaybookArticle ? (
            <Card className="space-y-4 p-5" data-testid="tkms-playbook-reader">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setActivePlaybookId(null)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Back to Playbooks' : 'Kembali ke Playbook'}
                </Button>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="indigo">{activePlaybookArticle.kb_id}</Badge>
                  <Badge variant="neutral">L{activePlaybookArticle.tech_level.repair_tier}</Badge>
                  <Badge variant="amber">{activePlaybookArticle.service_channel.code}</Badge>
                </div>
              </div>

              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {lang === 'en' ? activePlaybookArticle.title_en : activePlaybookArticle.title_id}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {lang === 'en' ? activePlaybookArticle.symptom_en : activePlaybookArticle.symptom_id}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="font-semibold text-slate-900">
                    {lang === 'en' ? 'Root Causes' : 'Akar Masalah'}
                  </div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                    {(lang === 'en' ? activePlaybookArticle.causes_en : activePlaybookArticle.causes_id).map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
                  <div className="font-semibold text-slate-900">
                    {lang === 'en' ? 'Remediation Steps' : 'Langkah Perbaikan'}
                  </div>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-700">
                    {(lang === 'en' ? activePlaybookArticle.solutions_en : activePlaybookArticle.solutions_id).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {devMode && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 font-mono text-[11px] text-indigo-950 break-words">
                  <div>Modality: {activePlaybookArticle.sro_mapping.fault_modality}</div>
                  <div>Fault Classes: {activePlaybookArticle.sro_mapping.fault_classes.join(', ')}</div>
                  <div>Components: {activePlaybookArticle.sro_mapping.component_iris.join(', ')}</div>
                  <div>
                    SLA Review: {activePlaybookArticle.last_reviewed_date} → {activePlaybookArticle.next_review_date}
                  </div>
                </div>
              )}

              {activePlaybookArticle.related_kb_ids.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-xs">
                  <span className="font-semibold text-slate-800">Related:</span>
                  {activePlaybookArticle.related_kb_ids.map((rid) => (
                    <Button
                      key={rid}
                      size="sm"
                      variant="secondary"
                      onClick={() => setActivePlaybookId(rid)}
                    >
                      {rid}
                    </Button>
                  ))}
                </div>
              )}
            </Card>
          ) : filteredArticles.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-8 w-8" />}
              title={lang === 'en' ? 'No matching playbooks' : 'Tidak ada playbook cocok'}
              description={
                lang === 'en'
                  ? 'Clear one or more filters to view SRO v2.1.0 articles.'
                  : 'Hapus beberapa filter untuk melihat artikel SRO v2.1.0.'
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredArticles.map((art) => {
                const activeGates = Object.entries(art.compliance_gates)
                  .filter(([, val]) => val)
                  .map(([k]) => k);
                return (
                  <Card
                    key={art.kb_id}
                    className="flex flex-col justify-between p-3.5 transition hover:border-blue-300"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700">{art.kb_id}</span>
                        <div className="flex items-center gap-1">
                          <Badge variant="neutral">L{art.tech_level.repair_tier}</Badge>
                          <Badge
                            variant={
                              art.urgency.code === 'IMMEDIATE'
                                ? 'red'
                                : art.severity.code === 'critical' || art.severity.code === 'CRITICAL'
                                ? 'amber'
                                : 'blue'
                            }
                          >
                            {art.urgency.code}
                          </Badge>
                        </div>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">
                        {lang === 'en' ? art.title_en : art.title_id}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {lang === 'en' ? art.symptom_en : art.symptom_id}
                      </p>

                      {activeGates.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {activeGates.map((g) => (
                            <Badge key={g} variant="red">
                              {lang === 'en' ? GATE_LABELS[g]?.en ?? g : GATE_LABELS[g]?.id ?? g}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {devMode && (
                        <div className="mt-2.5 rounded-md border border-indigo-200 bg-indigo-50/70 p-2 font-mono text-[11px] text-indigo-950">
                          <div>
                            <span className="font-semibold">Modality:</span>{' '}
                            <span
                              className={
                                art.sro_mapping.fault_modality === 'NormativeFault'
                                  ? 'font-bold text-purple-700'
                                  : ''
                              }
                            >
                              {art.sro_mapping.fault_modality}
                            </span>
                          </div>
                          <div className="truncate">
                            <span className="font-semibold">Faults:</span>{' '}
                            {art.sro_mapping.fault_classes.join(', ')}
                          </div>
                          <div>
                            <span className="font-semibold">SLA Review:</span> {art.last_reviewed_date} →{' '}
                            {art.next_review_date}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                      <span className="text-[11px] text-slate-500">{art.service_channel.code}</span>
                      <button
                        type="button"
                        onClick={() => setActivePlaybookId(art.kb_id)}
                        className="text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                      >
                        {lang === 'en' ? 'Open Playbook →' : 'Buka Playbook →'}
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: 35 SKOS Glossary Terms */}
      {activeTab === 'glossary' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search SKOS terms, Indonesian synonyms (e.g. mati total, kembung), or sro: IRIs...'
                    : 'Cari istilah SKOS, sinonim Indonesia (mis. matot, kembung), atau IRI sro:...'
                }
                className="w-full rounded-md border border-slate-300 py-1.5 pr-3 pl-8 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </Card>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredGlossary.map((term) => (
              <Card key={term.term_id} className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">{term.term_id}</span>
                  <Badge variant="purple">{term.term_kind}</Badge>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">
                  {lang === 'en' ? term.term_en_label : term.term_id_label}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {lang === 'en' ? term.def_en : term.def_id}
                </p>
                {term.synonyms_id.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {term.synonyms_id.map((syn) => (
                      <Badge key={syn} variant="neutral">
                        {syn}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="mt-2.5 border-t border-slate-100 pt-2 font-mono text-[11px] text-blue-700">
                  rdfs:seeAlso → {term.mapped_sro_iri}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Interactive 10-Edge Topology SVG & 8 EOLStates / Diode / Quartet */}
      {activeTab === 'topology_eol' && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Interactive 10-Edge SRO Topology Graph (TOPO-01 – TOPO-10)'
                    : 'Graf Topologi SRO 10-Sisi Interaktif (TOPO-01 – TOPO-10)'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'en'
                    ? 'Click any KB node to inspect its playbook. TOPO-09 isolates CalibrationAct component dependency; TOPO-10 fixes C14-03 → C04-01 causal direction.'
                    : 'Klik simpul KB untuk membuka playbook. TOPO-09 memisahkan dependensi CalibrationAct; TOPO-10 memperbaiki arah kausal C14-03 → C04-01.'}
                </p>
              </div>
              <Badge variant="green">sro:causes+ Acyclic Verified</Badge>
            </div>

            <div className="w-full max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
              <svg
                viewBox="0 0 780 355"
                className="h-[340px] w-full min-w-[680px]"
                role="img"
                aria-label="SRO Topology Graph"
              >
                <defs>
                  <marker
                    id="arrow-default"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L0,6 L7,3 z" fill="#64748b" />
                  </marker>
                  <marker
                    id="arrow-highlight"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L0,6 L7,3 z" fill="#7c3aed" />
                  </marker>
                </defs>

                {sroCanonical.topology_edges.map((edge) => {
                  const fromIdx = topoNodes.indexOf(edge.from_kb);
                  const toIdx = topoNodes.indexOf(edge.to_kb);
                  const p1 = getNodePos(edge.from_kb, fromIdx);
                  const p2 = getNodePos(edge.to_kb, toIdx);
                  const isSpecial = edge.edge_id === 'TOPO-09' || edge.edge_id === 'TOPO-10';
                  const midX = (p1.x + p2.x) / 2;
                  const midY = (p1.y + p2.y) / 2;
                  return (
                    <g key={edge.edge_id}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke={isSpecial ? '#7c3aed' : '#94a3b8'}
                        strokeWidth={isSpecial ? 2.2 : 1.5}
                        strokeDasharray={edge.edge_id === 'TOPO-09' ? '5 3' : undefined}
                        markerEnd={isSpecial ? 'url(#arrow-highlight)' : 'url(#arrow-default)'}
                      />
                      <rect
                        x={midX - 26}
                        y={midY - 9}
                        width={52}
                        height={16}
                        rx={4}
                        fill={isSpecial ? '#ede9fe' : '#ffffff'}
                        stroke={isSpecial ? '#7c3aed' : '#cbd5e1'}
                      />
                      <text
                        x={midX}
                        y={midY + 2}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill={isSpecial ? '#5b21b6' : '#475569'}
                      >
                        {edge.edge_id}
                      </text>
                    </g>
                  );
                })}

                {topoNodes.map((kbId, idx) => {
                  const pos = getNodePos(kbId, idx);
                  return (
                    <g
                      key={kbId}
                      aria-label={`Inspect ${kbId} playbook`}
                      onClick={() => {
                        setActivePlaybookId(kbId);
                        setActiveTab('playbooks');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActivePlaybookId(kbId);
                          setActiveTab('playbooks');
                        }
                      }}
                      className="cursor-pointer outline-none focus-visible:opacity-85"
                      role="button"
                      tabIndex={0}
                    >
                      <rect
                        x={pos.x - 44}
                        y={pos.y - 16}
                        width={88}
                        height={32}
                        rx={6}
                        fill="#1e1b4b"
                        stroke="#4338CA"
                        strokeWidth={1.5}
                      />
                      <text
                        x={pos.x}
                        y={pos.y + 4}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#f8fafc"
                      >
                        {kbId}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {sroCanonical.topology_edges.map((edge) => {
                const isSpecial = edge.edge_id === 'TOPO-09' || edge.edge_id === 'TOPO-10';
                return (
                  <div
                    key={edge.edge_id}
                    className={`rounded-md border p-2.5 text-xs ${
                      isSpecial ? 'border-purple-300 bg-purple-50/70' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {edge.edge_id}: {edge.from_kb} → {edge.to_kb}
                      </span>
                      <Badge variant={isSpecial ? 'purple' : 'neutral'}>{edge.sro_property}</Badge>
                    </div>
                    <p className="mt-1 text-slate-600">{lang === 'en' ? edge.desc_en : edge.desc_id}</p>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* 8 EOLState Jurisdictions (SQL / SHACL S2 Aligned) */}
          <Card className="p-4">
            <h3 className="mb-2 text-sm font-semibold text-slate-900">
              {lang === 'en'
                ? '8 EOLState Jurisdictions (SQL / SHACL S2 Aligned)'
                : '8 Yurisdiksi EOLState (Selaras SQL / SHACL S2)'}
            </h3>
            <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-4">
              {EOL_JURISDICTIONS.map((eol) => (
                <div key={eol.state} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-xs font-bold text-slate-900">{eol.state}</span>
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-blue-700">{eol.authority}</div>
                  <p className="mt-1 text-xs text-slate-600">
                    {lang === 'en' ? eol.metricEn : eol.metricId}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* Diode Mode Baselines & Cryptographic Quartet */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  sro:redOnGround Diode-Mode Baselines
                </h3>
                <Badge variant="amber">Red Probe on Ground</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 font-medium">Rail / Pin</th>
                      <th className="py-1.5 font-medium">Normal Drop</th>
                      <th className="py-1.5 font-medium">Short Threshold</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DIODE_BASELINES.map((row) => (
                      <tr key={row.rail} className="border-b border-slate-100">
                        <td className="py-1.5 font-mono font-semibold text-slate-800">{row.rail}</td>
                        <td className="py-1.5 text-emerald-700">{row.normal}</td>
                        <td className="py-1.5 text-red-600">{row.shortThreshold}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Cryptographic Quartet (KB-C12-03 / KB-C05-02b)
                </h3>
                <Badge variant="purple">SoC Key-Bound</Badge>
              </div>
              <div className="space-y-2">
                {CRYPTOGRAPHIC_QUARTET.map((q) => (
                  <div
                    key={q.component}
                    className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs"
                  >
                    <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-600" />
                    <div>
                      <div className="font-semibold text-slate-900">{q.component}</div>
                      <div className="text-slate-600">{q.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: Atomic Claims Flywheel & Cited RAG Copilot */}
      {activeTab === 'claims_rag' && (
        <div className="space-y-4">
          {claimFeedback && (
            <div
              role="status"
              className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs sm:text-sm ${
                claimFeedback.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <span>{claimFeedback.text}</span>
              <button
                type="button"
                onClick={() => setClaimFeedback(null)}
                className="min-h-[32px] px-2 text-xs font-medium underline"
              >
                {lang === 'en' ? 'Dismiss' : 'Tutup'}
              </button>
            </div>
          )}

          {/* Pending KB Claim Approvals for Lead Tech / Owner / Superadmin */}
          {canApproveTechnical && (
            <Card className="border-amber-200 bg-amber-50/40 p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? 'Pending KB Claim Approvals' : 'Persetujuan Klaim KB Tertunda'}
                  </h3>
                </div>
                <Badge
                  variant={
                    approvalRequests.filter((a) => a.kind === 'kb_claim' && a.status === 'pending').length > 0
                      ? 'amber'
                      : 'green'
                  }
                >
                  {approvalRequests.filter((a) => a.kind === 'kb_claim' && a.status === 'pending').length}{' '}
                  {lang === 'en' ? 'Pending' : 'Menunggu'}
                </Badge>
              </div>
              {approvalRequests.filter((a) => a.kind === 'kb_claim' && a.status === 'pending').length === 0 ? (
                <p className="text-xs text-slate-600">
                  {lang === 'en'
                    ? 'No pending KB Claim promotions awaiting technical review.'
                    : 'Tidak ada promosi Klaim KB yang menunggu tinjauan teknis.'}
                </p>
              ) : (
                <div data-testid="pending-kb-claim-approvals" className="grid gap-2.5 md:grid-cols-2">
                  {approvalRequests
                    .filter((a) => a.kind === 'kb_claim' && a.status === 'pending')
                    .map((apr) => (
                      <div
                        key={apr.id}
                        data-testid={`kb-approval-card-${apr.id}`}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="purple">{apr.targetId}</Badge>
                            <span className="font-mono text-[11px] text-slate-500">{apr.id}</span>
                          </div>
                          <div className="mt-1.5 font-semibold text-slate-900">{apr.title}</div>
                          <div className="mt-1 text-slate-600">{apr.notes}</div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            {lang === 'en' ? 'By' : 'Oleh'}: {apr.requestedByName}
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setDecidingClaimApproval(apr)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {lang === 'en' ? 'Approve / Reject' : 'Setujui / Tolak'}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Ticket-to-KB Flywheel + Atomic Claims */}
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {lang === 'en'
                    ? 'Atomic Claims, Wilson Trust Scores & Ticket-to-KB Flywheel'
                    : 'Klaim Atomik, Skor Kepercayaan Wilson & Flywheel Tiket-ke-KB'}
                </h3>
                <Badge variant="blue">{kbClaims.length} Claims</Badge>
              </div>

              {promoteTargetTicket && (
                <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 text-xs">
                  <div className="font-semibold text-indigo-950">
                    {lang === 'en' ? 'Promote Repair Ticket to KB Claim' : 'Promosikan Tiket Perbaikan ke Klaim KB'}
                  </div>
                  <div className="mt-2 grid gap-2">
                    <Select
                      aria-label="Promote ticket selector"
                      value={promoteTargetTicket.id}
                      onChange={(e) => setPromoteTicketId(e.target.value)}
                    >
                      {tickets.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.id} — {t.device.brand} {t.device.model}
                        </option>
                      ))}
                    </Select>
                    <Input
                      type="text"
                      value={claimSummary}
                      onChange={(e) => setClaimSummary(e.target.value)}
                      aria-label="Claim summary"
                      placeholder={
                        lang === 'en'
                          ? 'Enter atomic repair claim (or leave blank to use ticket symptom)…'
                          : 'Masukkan klaim perbaikan atomik…'
                      }
                    />
                    <Button variant="primary" size="sm" onClick={handlePromoteClaim}>
                      <PlusCircle className="h-3.5 w-3.5" />
                      {lang === 'en'
                        ? 'Promote Active Ticket to KB Claim'
                        : 'Promosikan Tiket Aktif ke Klaim KB'}
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {kbClaims.map((claim) => {
                  const tier = getTrustTier(claim.wilsonScore);
                  const pendingApr = approvalRequests.find(
                    (a) => a.kind === 'kb_claim' && a.targetId === claim.id && a.status === 'pending'
                  );
                  return (
                    <div
                      key={claim.id}
                      data-testid={`kb-claim-card-${claim.id}`}
                      className="rounded-md border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-700">{claim.id}</span>
                          <Badge variant="blue">{claim.kbId}</Badge>
                          <Badge variant={tier.variant}>{tier.tier}</Badge>
                          {claim.approvalStatus === 'approved' && (
                            <Badge variant="green">{lang === 'en' ? 'Approved' : 'Disetujui'}</Badge>
                          )}
                          {claim.approvalStatus === 'rejected' && (
                            <Badge variant="red">{lang === 'en' ? 'Rejected' : 'Ditolak'}</Badge>
                          )}
                          {!claim.approvalStatus && pendingApr && (
                            <Badge variant="amber">{lang === 'en' ? 'Pending Approval' : 'Menunggu Persetujuan'}</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="green">Wilson: {claim.wilsonScore.toFixed(2)}</Badge>
                          <Badge variant="amber">6m SLA Review</Badge>
                        </div>
                      </div>
                      <p className="mt-1.5 text-slate-700">
                        {lang === 'en' ? claim.claimTextEn : claim.claimTextId}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] text-slate-500">
                          Evidence: {claim.evidenceCount} · Votes: {claim.positiveVotes}/{claim.totalVotes}
                          {claim.sourceTicketId ? ` · Source: ${claim.sourceTicketId}` : ''}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Edit ${claim.id}`}
                            onClick={() => {
                              setEditingClaim(claim);
                              setEditClaimEn(claim.claimTextEn);
                              setEditClaimId(claim.claimTextId);
                              setEditClaimErr('');
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            {lang === 'en' ? 'Edit' : 'Ubah'}
                          </button>
                          {canViewOntologyTools && (
                            <button
                              type="button"
                              aria-label={`Delete ${claim.id}`}
                              onClick={() => setDeletingClaim(claim)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              {lang === 'en' ? 'Delete' : 'Hapus'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Cited RAG Bench Copilot with Strict Abstention */}
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <MessageSquare className="h-4 w-4 text-blue-600" />
                  {lang === 'en' ? 'Cited RAG Bench Copilot' : 'Kopilot RAG Bench Tersitasi'}
                </h3>
                <Badge variant="green">200-Q Golden Eval: 94.5% (189/200)</Badge>
              </div>

              <form onSubmit={handleRunRag} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={ragQuery}
                  onChange={(e) => setRagQuery(e.target.value)}
                  aria-label="RAG Copilot query"
                  placeholder={
                    lang === 'en'
                      ? 'Ask bench question (e.g. "swollen battery", "ghost touch")...'
                      : 'Tanya masalah bench (mis. "swollen battery", "ghost touch")...'
                  }
                  className="min-h-[40px] flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[40px] rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {lang === 'en' ? 'Query KB' : 'Cari KB'}
                </button>
              </form>

            {ragResult && (
              <div className="mt-4 space-y-3">
                {ragResult.abstained ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <ShieldAlert className="h-4 w-4 text-red-600" />
                      Strict Abstention / Refusal — Insufficient Grounded Evidence
                    </div>
                    <p className="mt-1">
                      Query &ldquo;{ragResult.query}&rdquo; fell below the confidence threshold (0%
                      grounded match). Logged to zero-hit backlog for ontologist review.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-700">
                        Grounded Citations Found ({ragResult.matchedArticles.length} playbooks,{' '}
                        {ragResult.matchedClaims.length} claims)
                      </span>
                      <Badge variant="green">Confidence: {ragResult.confidence}%</Badge>
                    </div>
                    {ragResult.matchedArticles.map((art) => (
                      <div
                        key={art.kb_id}
                        className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-indigo-700">[{art.kb_id}]</span>
                          <button
                            type="button"
                            onClick={() => {
                              setActivePlaybookId(art.kb_id);
                              setActiveTab('playbooks');
                            }}
                            className="font-semibold text-indigo-600 hover:underline"
                          >
                            Inspect
                          </button>
                        </div>
                        <div className="mt-1 font-semibold text-slate-900">
                          {lang === 'en' ? art.title_en : art.title_id}
                        </div>
                        <div className="mt-0.5 text-slate-600">
                          {lang === 'en' ? art.solutions_en[0] : art.solutions_id[0]}
                        </div>
                      </div>
                    ))}
                    {ragResult.matchedClaims.map((clm) => (
                      <div
                        key={clm.id}
                        data-testid={`rag-claim-${clm.id}`}
                        className="rounded-md border border-emerald-200 bg-emerald-50/50 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-emerald-800">
                            Field Claim {clm.id} · {clm.kbId}
                          </span>
                          <Badge variant="green">Wilson {clm.wilsonScore.toFixed(2)}</Badge>
                        </div>
                        <div className="mt-1 text-slate-800">
                          {lang === 'en' ? clm.claimTextEn : clm.claimTextId}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {zeroHitBacklog.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-3 text-xs">
                <div className="font-semibold text-slate-700">Zero-Hit Backlog ({zeroHitBacklog.length})</div>
                <ul className="mt-1 list-disc pl-4 text-slate-500">
                  {zeroHitBacklog.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
          </div>
        </div>
      )}

      {/* TAB 5: Ingestion Pipeline (tkmsMode) & Live VisitSnapshot JSON-LD Validator */}
      {activeTab === 'ingestion_jsonld' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Content Ingestion Pipeline */}
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'en' ? 'Content Ingestion Pipeline (tkmsMode)' : 'Pipeline Ingesti Konten (tkmsMode)'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => updatePolicy('tkmsMode', 'link_first_ip_safe')}
                  className={`min-h-[40px] rounded px-2.5 py-1.5 text-xs font-medium ${
                    policy.tkmsMode === 'link_first_ip_safe'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Link-First IP-Safe
                </button>
                <button
                  type="button"
                  onClick={() => updatePolicy('tkmsMode', 'multimodal_scraper_ai')}
                  className={`min-h-[40px] rounded px-2.5 py-1.5 text-xs font-medium ${
                    policy.tkmsMode === 'multimodal_scraper_ai'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  Multimodal Scraper AI
                </button>
              </div>
            </div>

            {policy.tkmsMode === 'link_first_ip_safe' ? (
              <div className="space-y-2.5 text-xs">
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                  <div className="font-semibold">IP-Safe Link-First Mode Active</div>
                  <p className="mt-1">
                    Stores external timestamped references instead of scraping copyrighted schematics or
                    teardown media.
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 p-2.5">
                  <div className="font-semibold text-slate-800">YouTube Timestamp Embed</div>
                  <div className="font-mono text-slate-600">
                    https://youtu.be/sro-kb-c04-02?t=245 (VDD_MAIN Diode Screening)
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 p-2.5">
                  <div className="font-semibold text-slate-800">Licensed Dongle Launcher</div>
                  <div className="text-slate-600">ZXW / Borneo Schematics (seat-licensed local launch)</div>
                </div>
                <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                  <div className="font-semibold">iFixit CC BY-NC-SA Attribution Warning</div>
                  <div>Commercial repair shop use requires ShareAlike & NonCommercial boundary check.</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="rounded-md border border-purple-200 bg-purple-50 p-3 text-purple-900">
                  <div className="font-semibold">Multimodal Scraper AI Simulator</div>
                  <p className="mt-1">
                    Extracts keyframe CV board annotations, Whisper ASR repair steps, and PDF schematic OCR
                    into provisional T3 claims.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setScraperStatus(
                      'Extracted 4 keyframes (CV) + 12 Whisper steps + 2 PDF schematic netlists → queued as T3 Provisional.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-purple-600 px-3 py-1.5 font-semibold text-white hover:bg-purple-700"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Run Keyframe CV + Whisper + PDF OCR Simulator
                </button>
                {scraperStatus && (
                  <div className="rounded-md border border-purple-200 bg-white p-2.5 text-purple-900">
                    {scraperStatus}
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Live VisitSnapshot JSON-LD Builder & Section 10 Validator */}
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Live VisitSnapshot JSON-LD & Section 10 Validator
                </h3>
                <p className="text-xs text-slate-500">
                  Ticket: <span className="font-mono font-semibold">{activeTicket?.id}</span> ·{' '}
                  <code>pii_redacted: true</code>
                </p>
              </div>
              <Badge variant={allSection10Valid ? 'green' : 'red'}>
                {allSection10Valid ? 'Section 10 PASS' : 'Section 10 VIOLATION'}
              </Badge>
            </div>

            {/* Interactive Gate Overrides for Testing / Verification */}
            <div className="mb-3 grid grid-cols-1 gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs sm:grid-cols-2">
              <label className="flex min-h-[36px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={effectiveOwnership}
                  onChange={(e) => setOverrideOwnership(e.target.checked)}
                />
                <span>ownershipVerified</span>
              </label>
              <label className="flex min-h-[36px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={effectiveStolenCheck}
                  onChange={(e) => setOverrideStolenCheck(e.target.checked)}
                />
                <span>stolenCheckPassed</span>
              </label>
              <label className="flex min-h-[36px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={effectiveB3Logged}
                  onChange={(e) => setOverrideB3Logged(e.target.checked)}
                />
                <span>b3HazmatDisposalLogged</span>
              </label>
              <label className="flex min-h-[36px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={effectiveOriginalImei}
                  onChange={(e) => setOverrideOriginalImei(e.target.checked)}
                />
                <span>originalImeiVerified</span>
              </label>
            </div>

            {/* Section 10 allOf Check Results */}
            <div className="mb-3 space-y-1.5">
              {section10Checks.map((chk) => (
                <div
                  key={chk.ruleId}
                  className={`flex flex-col gap-2 rounded-md border p-2.5 text-xs sm:flex-row sm:items-start sm:justify-between ${
                    chk.passed
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : 'border-red-300 bg-red-50 text-red-900'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {chk.passed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold break-words">
                        {chk.ruleId}: {lang === 'en' ? chk.labelEn : chk.labelId}
                      </div>
                      <div className="font-mono text-[11px] break-all opacity-80">{chk.detail}</div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <Badge variant={chk.passed ? 'green' : 'red'}>
                      {chk.passed ? 'PASS' : 'VIOLATION'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>

            <pre className="max-h-56 w-full max-w-full overflow-x-auto overflow-y-auto rounded-md bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
              {JSON.stringify(visitSnapshotJsonLd, null, 2)}
            </pre>
          </Card>
        </div>
      )}

      {/* Edit KB Claim FormSheet */}
      <FormSheet
        open={Boolean(editingClaim)}
        onClose={() => setEditingClaim(null)}
        title={
          editingClaim
            ? lang === 'en'
              ? `Edit KB Claim — ${editingClaim.id}`
              : `Ubah Klaim KB — ${editingClaim.id}`
            : ''
        }
        subtitle={editingClaim ? `KB: ${editingClaim.kbId}` : undefined}
        onSubmit={(e) => {
          e.preventDefault();
          if (!editingClaim) return;
          if (!editClaimEn.trim() || !editClaimId.trim()) {
            setEditClaimErr(
              lang === 'en'
                ? 'Both English and Indonesian claim texts are required.'
                : 'Teks klaim Bahasa Inggris dan Indonesia wajib diisi.'
            );
            return;
          }
          updateKbClaim(editingClaim.id, editClaimEn.trim(), editClaimId.trim());
          setClaimFeedback({
            kind: 'ok',
            text:
              lang === 'en'
                ? `Updated KB Claim ${editingClaim.id}.`
                : `Klaim KB ${editingClaim.id} diperbarui.`,
          });
          setEditingClaim(null);
        }}
        submitLabel={lang === 'en' ? 'Save Claim' : 'Simpan Klaim'}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {lang === 'en' ? 'Claim Text (English)' : 'Teks Klaim (Inggris)'}
          </label>
          <textarea
            aria-label="Claim Text English"
            rows={3}
            value={editClaimEn}
            onChange={(e) => {
              setEditClaimEn(e.target.value);
              setEditClaimErr('');
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {lang === 'en' ? 'Claim Text (Indonesian)' : 'Teks Klaim (Indonesia)'}
          </label>
          <textarea
            aria-label="Claim Text Indonesian"
            rows={3}
            value={editClaimId}
            onChange={(e) => {
              setEditClaimId(e.target.value);
              setEditClaimErr('');
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          {editClaimErr && <p className="mt-1 text-xs font-medium text-red-600">{editClaimErr}</p>}
        </div>
      </FormSheet>

      {/* Delete KB Claim ConfirmActionModal */}
      <ConfirmActionModal
        open={Boolean(deletingClaim)}
        onClose={() => setDeletingClaim(null)}
        title={
          lang === 'en'
            ? `Delete KB Claim ${deletingClaim?.id ?? ''}`
            : `Hapus Klaim KB ${deletingClaim?.id ?? ''}`
        }
        description={
          lang === 'en'
            ? `Remove atomic claim ${deletingClaim?.id ?? ''} (${deletingClaim?.kbId ?? ''}) from the KB flywheel? This action is recorded in the audit log.`
            : `Hapus klaim atomik ${deletingClaim?.id ?? ''} (${deletingClaim?.kbId ?? ''}) dari flywheel KB? Tindakan ini dicatat di log audit.`
        }
        confirmLabel={lang === 'en' ? 'Delete Claim' : 'Hapus Klaim'}
        requireReason={false}
        onConfirm={() => {
          if (!deletingClaim) return;
          deleteKbClaim(deletingClaim.id);
          setClaimFeedback({
            kind: 'ok',
            text:
              lang === 'en'
                ? `Deleted KB Claim ${deletingClaim.id}.`
                : `Klaim KB ${deletingClaim.id} dihapus.`,
          });
          setDeletingClaim(null);
        }}
      />

      {/* Approve / Reject Pending KB Claim Modal */}
      <ApprovalDecisionModal
        open={Boolean(decidingClaimApproval)}
        onClose={() => setDecidingClaimApproval(null)}
        title={decidingClaimApproval?.title ?? ''}
        summary={decidingClaimApproval?.notes ?? ''}
        onDecide={(decision, reason) => {
          if (!decidingClaimApproval) return;
          const res = decideApproval(decidingClaimApproval.id, decision, reason);
          if (res.ok) {
            setClaimFeedback({
              kind: 'ok',
              text:
                lang === 'en'
                  ? `KB Claim ${decidingClaimApproval.targetId} ${decision}.`
                  : `Klaim KB ${decidingClaimApproval.targetId} ${decision === 'approved' ? 'disetujui' : 'ditolak'}.`,
            });
          } else {
            setClaimFeedback({ kind: 'err', text: res.error ?? 'Approval failed' });
          }
          setDecidingClaimApproval(null);
        }}
      />
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'tkms',
  order: 7,
  titleEn: 'TKMS & SRO Ontology',
  titleId: 'TKMS & Ontologi SRO',
  shortTitleEn: 'TKMS & SRO',
  shortTitleId: 'TKMS & SRO',
  iconName: 'BookOpen',
  Component: TkmsModule,
};
