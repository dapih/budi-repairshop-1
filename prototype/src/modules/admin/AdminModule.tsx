import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CheckSquare,
  Database,
  EyeOff,
  FileWarning,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  Badge,
  Card,
  RoleGateBanner,
  SectionHeader,
  formatIdr,
} from '../../components/UiPrimitives';
import { ROLE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type {
  ContestingPolicyKey,
  ModuleDescriptor,
  PolicyConfig,
  UserRole,
} from '../../types/domain';
import type { AuditChainVerification } from '../../store/shopStore';
import { AdminApprovalsTab } from './AdminApprovalsTab';
import { AdminSqliteTab } from './AdminSqliteTab';
import { AdminUsersTab } from './AdminUsersTab';

type AdminTab = 'overview' | 'users' | 'approvals' | 'sqlite';

interface PolicyOptionMeta<V extends string> {
  value: V;
  labelEn: string;
  labelId: string;
  researchers: string;
}

interface PolicyMeta<K extends ContestingPolicyKey> {
  key: K;
  titleEn: string;
  titleId: string;
  tensionEn: string;
  tensionId: string;
  options: PolicyOptionMeta<PolicyConfig[K]>[];
}

const POLICY_DEFINITIONS: { [K in ContestingPolicyKey]: PolicyMeta<K> } = {
  shopMode: {
    key: 'shopMode',
    titleEn: '1. Shop Operating Mode',
    titleId: '1. Mode Operasi Toko',
    tensionEn: 'Multi-role branch separation vs. solo-counter unified cockpit',
    tensionId: 'Pemisahan peran cabang vs. kokpit konter tunggal terpadu',
    options: [
      {
        value: 'multi_role_branch',
        labelEn: 'Multi-Role Branch',
        labelId: 'Cabang Multi-Peran',
        researchers: 'Sol61 / Qw4M',
      },
      {
        value: 'solo_counter',
        labelEn: 'Solo Counter',
        labelId: 'Konter Tunggal',
        researchers: 'Arg4 / GLM53',
      },
    ],
  },
  passcodePolicy: {
    key: 'passcodePolicy',
    titleEn: '2. Device Passcode & Access Policy',
    titleId: '2. Kebijakan Kode Sandi & Akses Perangkat',
    tensionEn: 'OEM Repair Mode only vs. Owner Vault vs. Assigned-Tech Vault',
    tensionId: 'Hanya Mode Perbaikan OEM vs. Brankas Pemilik vs. Brankas Teknisi',
    options: [
      {
        value: 'repair_mode_only',
        labelEn: 'Repair Mode Only',
        labelId: 'Mode Perbaikan Saja',
        researchers: 'Sol61',
      },
      {
        value: 'owner_only_vault',
        labelEn: 'Owner-Only Vault',
        labelId: 'Brankas Khusus Pemilik',
        researchers: 'Arg4',
      },
      {
        value: 'assigned_tech_vault',
        labelEn: 'Assigned-Tech Vault',
        labelId: 'Brankas Teknisi Ditugaskan',
        researchers: 'Qw4M / GLM53',
      },
    ],
  },
  workflowEnforcement: {
    key: 'workflowEnforcement',
    titleEn: '3. Workflow Gate Enforcement',
    titleId: '3. Penegakan Gerbang Alur Kerja',
    tensionEn: 'Strict hard gates (Layer 0.5 / QC) vs. flexible Kanban drag',
    tensionId: 'Gerbang ketat (Layer 0.5 / QC) vs. Kanban fleksibel',
    options: [
      {
        value: 'hard_gates',
        labelEn: 'Hard Gates',
        labelId: 'Gerbang Ketat',
        researchers: 'Sol61 / Qw4M',
      },
      {
        value: 'flexible_kanban',
        labelEn: 'Flexible Kanban',
        labelId: 'Kanban Fleksibel',
        researchers: 'Arg4',
      },
    ],
  },
  stockMode: {
    key: 'stockMode',
    titleEn: '4. Inventory Tracking Granularity',
    titleId: '4. Granularitas Pelacakan Stok',
    tensionEn: 'Serialized PartInstance tracking vs. batch SKU quantity',
    tensionId: 'Pelacakan PartInstance berseri vs. kuantitas SKU batch',
    options: [
      {
        value: 'serialized_part_instance',
        labelEn: 'Serialized PartInstance',
        labelId: 'PartInstance Berseri',
        researchers: 'Sol61 / GLM53',
      },
      {
        value: 'batch_sku',
        labelEn: 'Batch SKU',
        labelId: 'SKU Batch',
        researchers: 'Arg4',
      },
    ],
  },
  tkmsMode: {
    key: 'tkmsMode',
    titleEn: '5. TKMS Ingestion Mode',
    titleId: '5. Mode Ingesti TKMS',
    tensionEn: 'Link-first IP-safe pointers vs. multimodal scraper & AI',
    tensionId: 'Tautan aman HKI vs. scraper multimodal & AI',
    options: [
      {
        value: 'link_first_ip_safe',
        labelEn: 'Link-First IP-Safe',
        labelId: 'Tautan Aman HKI',
        researchers: 'Sol61 / Qw4M',
      },
      {
        value: 'multimodal_scraper_ai',
        labelEn: 'Multimodal Scraper AI',
        labelId: 'Scraper Multimodal AI',
        researchers: 'GLM53',
      },
    ],
  },
  commsChannel: {
    key: 'commsChannel',
    titleEn: '6. Primary Customer Comms Channel',
    titleId: '6. Kanal Komunikasi Pelanggan Utama',
    tensionEn: 'WhatsApp-first (ID market) vs. SMS/Email vs. manual thermal receipt',
    tensionId: 'WhatsApp-utama vs. SMS/Email vs. struk termal manual',
    options: [
      {
        value: 'whatsapp_first',
        labelEn: 'WhatsApp First',
        labelId: 'WhatsApp Utama',
        researchers: 'Arg4 / GLM53',
      },
      {
        value: 'sms_email_first',
        labelEn: 'SMS / Email First',
        labelId: 'SMS / Email Utama',
        researchers: 'Sol61',
      },
      {
        value: 'manual_receipt',
        labelEn: 'Manual Receipt',
        labelId: 'Struk Manual',
        researchers: 'Qw4M',
      },
    ],
  },
  pricingPolicy: {
    key: 'pricingPolicy',
    titleEn: '7. Quotation Pricing Structure',
    titleId: '7. Struktur Harga Penawaran',
    tensionEn: 'Multi-tier part grade options vs. single itemized quote',
    tensionId: 'Opsi kelas suku cadang multi-tingkat vs. penawaran tunggal',
    options: [
      {
        value: 'multi_tier_quote',
        labelEn: 'Multi-Tier Quote',
        labelId: 'Penawaran Multi-Tingkat',
        researchers: 'Sol61 / Qw4M',
      },
      {
        value: 'single_itemized',
        labelEn: 'Single Itemized',
        labelId: 'Rincian Tunggal',
        researchers: 'Arg4',
      },
    ],
  },
  specialOrderDeposit: {
    key: 'specialOrderDeposit',
    titleEn: '8. Special-Order Part Deposit',
    titleId: '8. Uang Muka Pesanan Khusus',
    tensionEn: '100% upfront vs. 50% partial deposit vs. no upfront deposit',
    tensionId: '100% di muka vs. 50% sebagian vs. tanpa uang muka',
    options: [
      {
        value: '100_percent',
        labelEn: '100% Upfront',
        labelId: '100% Di Muka',
        researchers: 'Arg4',
      },
      {
        value: 'partial_50',
        labelEn: '50% Partial',
        labelId: '50% Sebagian',
        researchers: 'Qw4M',
      },
      {
        value: 'none',
        labelEn: 'No Deposit',
        labelId: 'Tanpa DP',
        researchers: 'Sol61',
      },
    ],
  },
};

const POLICY_KEYS: ContestingPolicyKey[] = [
  'shopMode',
  'passcodePolicy',
  'workflowEnforcement',
  'stockMode',
  'tkmsMode',
  'commsChannel',
  'pricingPolicy',
  'specialOrderDeposit',
];

interface RbacRow {
  role: UserRole;
  scopeEn: string;
  scopeId: string;
  marginVisible: boolean;
  passcodeRule: (p: PolicyConfig['passcodePolicy'], lang: 'en' | 'id') => string;
}

const RBAC_MATRIX: RbacRow[] = [
  {
    role: 'owner',
    scopeEn: 'All 10 modules, policy lab, DSR erasure, analytics & P&L',
    scopeId: 'Semua 10 modul, lab kebijakan, penghapusan DSR, analitik & L/R',
    marginVisible: true,
    passcodeRule: (p, l) =>
      p === 'repair_mode_only'
        ? l === 'en'
          ? 'Blocked (Repair Mode only)'
          : 'Diblokir (Hanya Mode Perbaikan)'
        : l === 'en'
          ? 'Full Vault Audit Access'
          : 'Akses Audit Brankas Penuh',
  },
  {
    role: 'front_desk',
    scopeEn: 'Ops, Intake, POS & Handover, Extended Channels',
    scopeId: 'Operasional, Penerimaan, POS & Serah Terima, Kanal',
    marginVisible: false,
    passcodeRule: (_, l) =>
      l === 'en' ? 'Masked (Collects / Purges Only)' : 'Tersamar (Hanya Input / Hapus)',
  },
  {
    role: 'tech_l1',
    scopeEn: 'Ops, Intake Triage, Bench L1 (SW/Triage), QA',
    scopeId: 'Operasional, Triage, Meja L1 (SW/Triage), QA',
    marginVisible: false,
    passcodeRule: (p, l) =>
      p === 'assigned_tech_vault'
        ? l === 'en'
          ? 'Assigned Tickets Only'
          : 'Hanya Tiket Ditugaskan'
        : l === 'en'
          ? 'Masked'
          : 'Tersamar',
  },
  {
    role: 'tech_l2',
    scopeEn: 'Ops, Bench L1–L2 (Modular), QA, TKMS',
    scopeId: 'Operasional, Meja L1–L2 (Modular), QA, TKMS',
    marginVisible: false,
    passcodeRule: (p, l) =>
      p === 'assigned_tech_vault'
        ? l === 'en'
          ? 'Assigned Tickets Only'
          : 'Hanya Tiket Ditugaskan'
        : l === 'en'
          ? 'Masked'
          : 'Tersamar',
  },
  {
    role: 'tech_l3',
    scopeEn: 'Ops, Bench L1–L3 (Microsoldering), QA, TKMS',
    scopeId: 'Operasional, Meja L1–L3 (Mikrosolder), QA, TKMS',
    marginVisible: false,
    passcodeRule: (p, l) =>
      p === 'assigned_tech_vault'
        ? l === 'en'
          ? 'Assigned Tickets Only'
          : 'Hanya Tiket Ditugaskan'
        : l === 'en'
          ? 'Masked'
          : 'Tersamar',
  },
  {
    role: 'tech_l4',
    scopeEn: 'Ops, Bench L1–L4 (Master/Data), QA, TKMS',
    scopeId: 'Operasional, Meja L1–L4 (Master/Data), QA, TKMS',
    marginVisible: false,
    passcodeRule: (p, l) =>
      p === 'assigned_tech_vault'
        ? l === 'en'
          ? 'Assigned Tickets Only'
          : 'Hanya Tiket Ditugaskan'
        : l === 'en'
          ? 'Masked'
          : 'Tersamar',
  },
  {
    role: 'warehouse',
    scopeEn: 'Inventory, Donor Boards, PO/GRN, Vendor RMA',
    scopeId: 'Inventaris, Donor Board, PO/GRN, Vendor RMA',
    marginVisible: false,
    passcodeRule: (_, l) => (l === 'en' ? 'No Device Access' : 'Tanpa Akses Perangkat'),
  },
  {
    role: 'customer_portal',
    scopeEn: 'Public Portal (Quote Approval & Status Only)',
    scopeId: 'Portal Publik (Persetujuan Penawaran & Status Saja)',
    marginVisible: false,
    passcodeRule: (_, l) => (l === 'en' ? 'Redacted' : 'Disunting'),
  },
];

export const AdminModule: React.FC = () => {
  const {
    lang,
    effectiveRole,
    branchId,
    branches,
    policy,
    tickets,
    skus,
    invoices,
    auditLogs,
    offlineQueue,
    users,
    approvalRequests,
    dbStatus,
    setBranchId,
    updatePolicy,
    verifyAuditChain,
    queueOfflineAction,
    syncOfflineQueue,
    eraseCustomerPiiDsr,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [chainStatus, setChainStatus] = useState<AuditChainVerification | null>(null);
  const [isOfflineSim, setIsOfflineSim] = useState(false);
  const [customOfflineLabel, setCustomOfflineLabel] = useState('');
  const [maskPreviewRole, setMaskPreviewRole] = useState<UserRole>(effectiveRole);

  const uniqueCustomers = useMemo(() => {
    const map = new Map<
      string,
      {
        customer: (typeof tickets)[number]['customer'];
        ticketIds: string[];
        piiRedacted: boolean;
      }
    >();
    for (const t of tickets) {
      const existing = map.get(t.customer.id);
      if (existing) {
        existing.ticketIds.push(t.id);
        existing.piiRedacted = existing.piiRedacted || t.snapshot.piiRedacted;
      } else {
        map.set(t.customer.id, {
          customer: t.customer,
          ticketIds: [t.id],
          piiRedacted: t.snapshot.piiRedacted,
        });
      }
    }
    return Array.from(map.values());
  }, [tickets]);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    uniqueCustomers[0]?.customer.id ?? ''
  );

  const activeCustomerEntry =
    uniqueCustomers.find((c) => c.customer.id === selectedCustomerId) ?? uniqueCustomers[0];

  const customerInvoices = useMemo(() => {
    if (!activeCustomerEntry) return [];
    const ticketSet = new Set(activeCustomerEntry.ticketIds);
    return invoices.filter((inv) => ticketSet.has(inv.ticketId));
  }, [activeCustomerEntry, invoices]);

  const customerInvoiceTotal = customerInvoices.reduce((sum, inv) => sum + inv.totalIdr, 0);

  const handleVerifyChain = () => {
    setChainStatus(verifyAuditChain());
  };

  const handleQueuePreset = (label: string, payload: Record<string, unknown>) => {
    queueOfflineAction(label, payload);
  };

  const handleQueueCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customOfflineLabel.trim();
    if (!trimmed) return;
    queueOfflineAction(trimmed, { branchId, role: effectiveRole, offlineSimulated: isOfflineSim });
    setCustomOfflineLabel('');
  };

  const sampleSku = skus[0];
  const isMaskPreviewFinancial =
    policy.shopMode === 'solo_counter' || ACTOR_SHELLS[maskPreviewRole].canSeeCostsAndMargins;
  const pendingApprovalsCount = approvalRequests.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-6">
      <RoleGateBanner
        allowedRoles={['owner', 'superadmin']}
        messageEn="Admin, Audit & Policy Lab is restricted to Owner / Manager or Superadmin in Multi-Role mode."
        messageId="Lab Admin, Audit & Kebijakan dibatasi untuk Pemilik / Manajer atau Superadmin pada mode Multi-Peran."
      />

      <SectionHeader
        title={lang === 'en' ? 'Admin, Audit & Policy Lab' : 'Admin, Audit & Lab Kebijakan'}
        subtitle={
          lang === 'en'
            ? 'Live contesting policy switcher, users & RBAC, approvals console, tamper-evident audit chain, SQLite WASM DB, offline PWA sync & UU PDP DSR erasure.'
            : 'Pengalih kebijakan peneliti aktif, pengguna & RBAC, konsol persetujuan, rantai audit anti-rusak, SQLite WASM DB, sinkronisasi PWA luring & penghapusan DSR UU PDP.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="blue">
              <Sliders className="h-3 w-3" />
              {lang === 'en' ? '8 Researcher Tensions' : '8 Ketegangan Peneliti'}
            </Badge>
            <Badge variant="purple">
              <Shield className="h-3 w-3" />
              {lang === 'en' ? 'UU PDP No. 27/2022' : 'UU PDP No. 27/2022'}
            </Badge>
          </div>
        }
      />

      {/* Mobile-first Admin Navigation Tabs */}
      <div
        className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100/80 p-1.5"
        role="tablist"
        aria-label="Admin Console Sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'overview'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" />
          {lang === 'en' ? 'Policies, Audit & Sync' : 'Kebijakan, Audit & Sinkron'}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'users'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          {lang === 'en' ? 'Users & Roles' : 'Pengguna & Peran'}
          <Badge variant="neutral">{users.length}</Badge>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'approvals'}
          onClick={() => setActiveTab('approvals')}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'approvals'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
          }`}
        >
          <CheckSquare className="h-3.5 w-3.5" />
          {lang === 'en' ? 'Approvals' : 'Persetujuan'}
          <Badge variant={pendingApprovalsCount > 0 ? 'amber' : 'green'}>
            {pendingApprovalsCount}
          </Badge>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sqlite'}
          onClick={() => setActiveTab('sqlite')}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'sqlite'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
          }`}
        >
          <Database className="h-3.5 w-3.5" />
          {lang === 'en' ? 'SQLite DB' : 'SQLite DB'}
          <Badge variant={effectiveRole === 'superadmin' ? 'purple' : 'neutral'}>
            {effectiveRole === 'superadmin' ? dbStatus : 'Superadmin'}
          </Badge>
        </button>
      </div>

      {activeTab === 'users' && <AdminUsersTab />}
      {activeTab === 'approvals' && <AdminApprovalsTab />}
      {activeTab === 'sqlite' && <AdminSqliteTab />}

      {activeTab === 'overview' && (
        <div className="space-y-6">

      {/* 1. Contesting Policy & Mode Switcher */}
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {lang === 'en'
                ? 'Contesting Policy & Mode Switcher'
                : 'Pengalih Kebijakan & Mode Peneliti'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? 'Toggle any of the 8 unresolved researcher tensions. Changes update the live store and append an audit entry immediately.'
                : 'Ubah salah satu dari 8 ketegangan peneliti. Perubahan langsung memperbarui store dan mencatat entri audit.'}
            </p>
          </div>
          <Badge variant={policy.workflowEnforcement === 'hard_gates' ? 'green' : 'amber'}>
            {policy.workflowEnforcement === 'hard_gates'
              ? lang === 'en'
                ? 'Hard Gates Active'
                : 'Gerbang Ketat Aktif'
              : lang === 'en'
                ? 'Flexible Kanban Active'
                : 'Kanban Fleksibel Aktif'}
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {POLICY_KEYS.map((key) => {
            const def = POLICY_DEFINITIONS[key];
            const currentVal = policy[key];
            return (
              <div
                key={key}
                data-testid={`policy-card-${key}`}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {lang === 'en' ? def.titleEn : def.titleId}
                  </span>
                  <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {currentVal}
                  </code>
                </div>
                <p className="mb-2.5 text-xs text-slate-500">
                  {lang === 'en' ? def.tensionEn : def.tensionId}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {def.options.map((opt) => {
                    const active = currentVal === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updatePolicy(key, opt.value as PolicyConfig[typeof key])
                        }
                        aria-pressed={active}
                        className={`flex flex-col items-start rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50/40'
                        }`}
                      >
                        <span className="font-semibold">
                          {lang === 'en' ? opt.labelEn : opt.labelId}
                        </span>
                        <span
                          className={`text-[10px] ${
                            active ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {opt.researchers}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 2. Branches & RBAC Matrix */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-blue-600" />
            <h3 className="text-base font-semibold text-slate-900">
              {lang === 'en' ? 'Shop Branches (3 Locations)' : 'Cabang Toko (3 Lokasi)'}
            </h3>
          </div>
          <div className="space-y-2.5">
            {branches.map((b) => {
              const isCurrent = b.id === branchId;
              return (
                <div
                  key={b.id}
                  className={`rounded-lg border p-3 transition ${
                    isCurrent
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{b.name}</span>
                        <Badge variant={isCurrent ? 'blue' : 'neutral'}>{b.tier}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {b.city} · {b.address}
                      </p>
                      <p className="text-xs text-slate-400">{b.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBranchId(b.id)}
                      disabled={isCurrent}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                        isCurrent
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isCurrent
                        ? lang === 'en'
                          ? 'Active'
                          : 'Aktif'
                        : lang === 'en'
                          ? 'Switch'
                          : 'Pilih'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Field-level cost/margin masking preview */}
          {sampleSku && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                  {lang === 'en'
                    ? 'Field-Level Cost/Margin Masking Preview'
                    : 'Pratinjau Penyamaran Biaya/Margin'}
                </span>
                <select
                  aria-label="Masking Preview Role"
                  value={maskPreviewRole}
                  onChange={(e) => setMaskPreviewRole(e.target.value as UserRole)}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-700"
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r][lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded bg-white p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-400">SKU</div>
                  <div className="font-medium text-slate-800 truncate">{sampleSku.id}</div>
                </div>
                <div className="rounded bg-white p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-400">
                    {lang === 'en' ? 'Unit Cost (COGS)' : 'Harga Modal'}
                  </div>
                  <div className="font-mono font-semibold text-slate-800">
                    {isMaskPreviewFinancial ? formatIdr(sampleSku.unitCostIdr) : 'Rp ••••••'}
                  </div>
                </div>
                <div className="rounded bg-white p-2 border border-slate-200">
                  <div className="text-[10px] text-slate-400">
                    {lang === 'en' ? 'Gross Margin' : 'Margin Kotor'}
                  </div>
                  <div className="font-mono font-semibold text-emerald-700">
                    {isMaskPreviewFinancial
                      ? formatIdr(sampleSku.retailPriceIdr - sampleSku.unitCostIdr)
                      : '•••% (Masked)'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-blue-600" />
              <h3 className="text-base font-semibold text-slate-900">
                {lang === 'en'
                  ? 'RBAC & Field-Level Masking Matrix'
                  : 'Matriks RBAC & Penyamaran Field'}
              </h3>
            </div>
            <Badge variant="neutral">
              {lang === 'en' ? 'Passcode Policy:' : 'Kebijakan Sandi:'} {policy.passcodePolicy}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">{lang === 'en' ? 'Role' : 'Peran'}</th>
                  <th className="py-2 pr-3 font-semibold">
                    {lang === 'en' ? 'Module Scope' : 'Cakupan Modul'}
                  </th>
                  <th className="py-2 pr-3 font-semibold">
                    {lang === 'en' ? 'Cost / Margin' : 'Biaya / Margin'}
                  </th>
                  <th className="py-2 font-semibold">
                    {lang === 'en' ? 'Passcode Vault' : 'Brankas Sandi'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {RBAC_MATRIX.map((row) => (
                  <tr
                    key={row.role}
                    className={row.role === effectiveRole ? 'bg-blue-50/50' : undefined}
                  >
                    <td className="py-2 pr-3 font-medium text-slate-900 whitespace-nowrap">
                      {ROLE_LABELS[row.role][lang]}
                      {row.role === effectiveRole && (
                        <Badge variant="blue" className="ml-1.5">
                          {lang === 'en' ? 'You' : 'Anda'}
                        </Badge>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">
                      {lang === 'en' ? row.scopeEn : row.scopeId}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <Badge variant={row.marginVisible ? 'green' : 'amber'}>
                        {row.marginVisible
                          ? lang === 'en'
                            ? 'Visible'
                            : 'Terlihat'
                          : lang === 'en'
                            ? 'Masked'
                            : 'Tersamar'}
                      </Badge>
                    </td>
                    <td className="py-2 text-slate-600">
                      {row.passcodeRule(policy.passcodePolicy, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* 3. Tamper-Evident Hash-Chain Audit Log */}
      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              {lang === 'en'
                ? 'Tamper-Evident Hash-Chain Audit Log'
                : 'Log Audit Rantai-Hash Anti-Rusak'}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? 'Append-only ledger linking each entry via prevHash → hash.'
                : 'Buku besar append-only yang menautkan setiap entri via prevHash → hash.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {chainStatus && (
              <Badge variant={chainStatus.valid ? 'green' : 'red'}>
                {chainStatus.valid
                  ? lang === 'en'
                    ? `Intact (${chainStatus.checkedCount} entries verified)`
                    : `Utuh (${chainStatus.checkedCount} entri terverifikasi)`
                  : lang === 'en'
                    ? `Tampered at index ${chainStatus.brokenIndex}`
                    : `Rusak pada indeks ${chainStatus.brokenIndex}`}
              </Badge>
            )}
            <button
              type="button"
              onClick={handleVerifyChain}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {lang === 'en' ? 'Verify Hash Chain' : 'Verifikasi Rantai Hash'}
            </button>
          </div>
        </div>

        <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2 font-semibold">#</th>
                <th className="px-3 py-2 font-semibold">{lang === 'en' ? 'Action' : 'Aksi'}</th>
                <th className="px-3 py-2 font-semibold">{lang === 'en' ? 'Role' : 'Peran'}</th>
                <th className="px-3 py-2 font-semibold">{lang === 'en' ? 'Summary' : 'Ringkasan'}</th>
                <th className="px-3 py-2 font-semibold">prevHash → hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {auditLogs.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-3 py-2 font-mono text-slate-500 whitespace-nowrap">
                    {entry.id}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Badge variant="blue">{entry.action}</Badge>
                  </td>
                  <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{entry.actorRole}</td>
                  <td className="px-3 py-2 text-slate-700">{entry.summary}</td>
                  <td
                    className="px-3 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap"
                    title={`${entry.prevHash} -> ${entry.hash}`}
                  >
                    {entry.prevHash.slice(0, 10)}… → {entry.hash.slice(0, 10)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 4. Offline PWA Sync Queue Simulator & 5. UU PDP DSR Erasure */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* 4. Offline PWA Sync Queue */}
        <Card className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                {isOfflineSim ? (
                  <WifiOff className="h-4 w-4 text-amber-600" />
                ) : (
                  <Wifi className="h-4 w-4 text-emerald-600" />
                )}
                {lang === 'en'
                  ? 'Offline PWA Sync Queue Simulator'
                  : 'Simulator Antrean Sinkronisasi PWA Luring'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Queue offline operations and sync to test server-authoritative stock conflict handling.'
                  : 'Antrekan operasi luring lalu sinkronkan untuk menguji konflik stok otoritatif server.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOfflineSim((v) => !v)}
              aria-pressed={isOfflineSim}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                isOfflineSim
                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                  : 'border-emerald-500 bg-emerald-50 text-emerald-800'
              }`}
            >
              {isOfflineSim
                ? lang === 'en'
                  ? 'Simulated: OFFLINE'
                  : 'Simulasi: LURING'
                : lang === 'en'
                  ? 'Simulated: ONLINE'
                  : 'Simulasi: DARING'}
            </button>
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                handleQueuePreset('Reserve SKU-IP14PM-OLED (Offline)', {
                  skuId: 'SKU-IP14PM-OLED',
                  qty: 1,
                })
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + {lang === 'en' ? 'Queue Stock Reserve (Conflict Demo)' : 'Antrekan Reservasi Stok (Demo Konflik)'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleQueuePreset('Log Intake Note TKT-2026-003 (Offline)', {
                  ticketId: 'TKT-2026-003',
                })
              }
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + {lang === 'en' ? 'Queue Intake Note' : 'Antrekan Catatan Intake'}
            </button>
          </div>

          <form onSubmit={handleQueueCustom} className="mb-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={customOfflineLabel}
              onChange={(e) => setCustomOfflineLabel(e.target.value)}
              placeholder={
                lang === 'en' ? 'Custom offline action label...' : 'Label aksi luring kustom...'
              }
              className="min-h-[38px] flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[38px] flex-1 rounded-md border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 sm:flex-none"
              >
                {lang === 'en' ? 'Queue' : 'Antrekan'}
              </button>
              <button
                type="button"
                onClick={syncOfflineQueue}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 sm:flex-none"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Sync Queue' : 'Sinkronkan Antrean'}
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {offlineQueue.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                {lang === 'en'
                  ? 'Offline queue is empty. Queue an operation above.'
                  : 'Antrean luring kosong. Antrekan operasi di atas.'}
              </div>
            ) : (
              offlineQueue.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-800">{item.label}</div>
                    {item.conflictReason && (
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-red-700">
                        <FileWarning className="h-3 w-3 shrink-0" />
                        {item.conflictReason}
                      </div>
                    )}
                  </div>
                  <Badge
                    variant={
                      item.status === 'synced'
                        ? 'green'
                        : item.status === 'conflict'
                          ? 'red'
                          : 'amber'
                    }
                  >
                    {item.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* 5. UU PDP No. 27/2022 DSR Erasure */}
        <Card className="p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Database className="h-4 w-4 text-purple-600" />
                {lang === 'en'
                  ? 'UU PDP No. 27/2022 DSR Erasure'
                  : 'Penghapusan DSR UU PDP No. 27/2022'}
              </h3>
              <p className="text-xs text-slate-500">
                {lang === 'en'
                  ? 'Anonymizes personal name, phone, email & passcode while preserving statutory financial & warranty records.'
                  : 'Menganonimkan nama, telepon, email & sandi sambil mempertahankan catatan keuangan & garansi wajib.'}
              </p>
            </div>
          </div>

          <div className="mb-4">
            <label
              htmlFor="dsr-customer-select"
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              {lang === 'en' ? 'Select Customer Record' : 'Pilih Data Pelanggan'}
            </label>
            <select
              id="dsr-customer-select"
              value={activeCustomerEntry?.customer.id ?? ''}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              {uniqueCustomers.map(({ customer, ticketIds }) => (
                <option key={customer.id} value={customer.id}>
                  {customer.id} — {customer.name} ({ticketIds.join(', ')})
                  {customer.anonymized ? ' [REDACTED]' : ''}
                </option>
              ))}
            </select>
          </div>

          {activeCustomerEntry && (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-slate-800">
                    {lang === 'en' ? 'Customer PII Projection' : 'Proyeksi PII Pelanggan'}
                  </span>
                  <Badge variant={activeCustomerEntry.customer.anonymized ? 'purple' : 'neutral'}>
                    {activeCustomerEntry.customer.anonymized
                      ? lang === 'en'
                        ? 'PII Redacted'
                        : 'PII Disunting'
                      : lang === 'en'
                        ? 'Active PII'
                        : 'PII Aktif'}
                  </Badge>
                </div>
                <dl className="grid grid-cols-2 gap-2">
                  <div>
                    <dt className="text-[10px] text-slate-400">
                      {lang === 'en' ? 'Name' : 'Nama'}
                    </dt>
                    <dd className="font-medium text-slate-800">
                      {activeCustomerEntry.customer.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-slate-400">
                      {lang === 'en' ? 'Phone' : 'Telepon'}
                    </dt>
                    <dd className="font-mono text-slate-800">
                      {activeCustomerEntry.customer.phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-slate-400">Email</dt>
                    <dd className="text-slate-800 truncate">
                      {activeCustomerEntry.customer.email || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-slate-400">
                      {lang === 'en' ? 'Statutory Invoices' : 'Faktur Wajib'}
                    </dt>
                    <dd className="font-mono font-semibold text-emerald-700">
                      {customerInvoices.length} ({formatIdr(customerInvoiceTotal)})
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[11px] text-slate-500">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                  {lang === 'en'
                    ? `Preserves ${activeCustomerEntry.ticketIds.length} ticket(s) & financial totals`
                    : `Mempertahankan ${activeCustomerEntry.ticketIds.length} tiket & total keuangan`}
                </span>
                <button
                  type="button"
                  disabled={Boolean(activeCustomerEntry.customer.anonymized)}
                  onClick={() => eraseCustomerPiiDsr(activeCustomerEntry.customer.id)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Execute DSR PII Erasure' : 'Jalankan Penghapusan PII DSR'}
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>
        </div>
      )}
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'admin',
  order: 10,
  titleEn: 'Admin, Audit & Policy Lab',
  titleId: 'Admin, Audit & Lab Kebijakan',
  shortTitleEn: 'Admin & Policy',
  shortTitleId: 'Admin & Kebijakan',
  iconName: 'Sliders',
  Component: AdminModule,
};
