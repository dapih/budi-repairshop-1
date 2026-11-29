import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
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
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  Badge,
  Button,
  Card,
  ConfirmActionModal,
  FormField,
  Input,
  RoleGateBanner,
  SectionHeader,
  Select,
  Tabs,
  Toast,
  formatIdr,
} from '../../components/UiPrimitives';
import { ROLE_LABELS } from '../../i18n/translations';
import { useShopStore } from '../../store/shopStore';
import type { AuditChainVerification } from '../../store/shopStore';
import type {
  ContestingPolicyKey,
  ModuleDescriptor,
  PolicyConfig,
  UserRole,
} from '../../types/domain';
import { AdminApprovalsTab } from './AdminApprovalsTab';
import { AdminSqliteTab } from './AdminSqliteTab';
import { AdminUsersTab } from './AdminUsersTab';

type AdminTab = 'approvals' | 'settings' | 'users' | 'compliance' | 'diagnostics';

interface PolicyOptionMeta<V extends string> {
  value: V;
  labelEn: string;
  labelId: string;
  descEn: string;
  descId: string;
}

interface PolicyMeta<K extends ContestingPolicyKey> {
  key: K;
  titleEn: string;
  titleId: string;
  summaryEn: string;
  summaryId: string;
  options: PolicyOptionMeta<PolicyConfig[K]>[];
}

const POLICY_DEFINITIONS: { [K in ContestingPolicyKey]: PolicyMeta<K> } = {
  shopMode: {
    key: 'shopMode',
    titleEn: '1. Shop Operating Mode',
    titleId: '1. Mode Operasi Toko',
    summaryEn: 'Choose role-separated branches or a unified solo-counter workspace.',
    summaryId: 'Pilih pemisahan peran per cabang atau ruang kerja konter tunggal terpadu.',
    options: [
      {
        value: 'multi_role_branch',
        labelEn: 'Multi-Role Branch',
        labelId: 'Cabang Multi-Peran',
        descEn: 'Strict role separation & cost masking',
        descId: 'Pemisahan peran ketat & penyamaran modal',
      },
      {
        value: 'solo_counter',
        labelEn: 'Solo Counter',
        labelId: 'Konter Tunggal',
        descEn: 'Unified cockpit with direct intake-to-POS flow',
        descId: 'Kokpit terpadu dari penerimaan hingga kasir',
      },
    ],
  },
  passcodePolicy: {
    key: 'passcodePolicy',
    titleEn: '2. Device Passcode & Access Policy',
    titleId: '2. Kebijakan Kode Sandi & Akses Perangkat',
    summaryEn: 'Controls who can unlock or store customer device PINs during repair.',
    summaryId: 'Mengatur siapa yang boleh mengakses PIN perangkat pelanggan selama servis.',
    options: [
      {
        value: 'repair_mode_only',
        labelEn: 'Repair Mode Only',
        labelId: 'Mode Perbaikan Saja',
        descEn: 'Ask customer to enable OEM Repair Mode',
        descId: 'Gunakan Mode Perbaikan bawaan perangkat',
      },
      {
        value: 'owner_only_vault',
        labelEn: 'Owner-Only Vault',
        labelId: 'Brankas Khusus Pemilik',
        descEn: 'Encrypted PIN visible only to Owner',
        descId: 'PIN terenkripsi hanya terlihat oleh Pemilik',
      },
      {
        value: 'assigned_tech_vault',
        labelEn: 'Assigned-Tech Vault',
        labelId: 'Brankas Teknisi Ditugaskan',
        descEn: 'Visible only to assigned ticket technician',
        descId: 'Terlihat oleh teknisi yang ditugaskan',
      },
    ],
  },
  workflowEnforcement: {
    key: 'workflowEnforcement',
    titleEn: '3. Workflow Gate Enforcement',
    titleId: '3. Penegakan Gerbang Alur Kerja',
    summaryEn: 'Require mandatory check-in, quote approval, and QA steps before progression.',
    summaryId: 'Wajibkan pemeriksaan masuk, persetujuan biaya, dan QA sebelum lanjut tahap.',
    options: [
      {
        value: 'hard_gates',
        labelEn: 'Hard Gates',
        labelId: 'Gerbang Ketat',
        descEn: 'Enforce mandatory intake, quote & QA gates',
        descId: 'Wajibkan gerbang masuk, penawaran & QA',
      },
      {
        value: 'flexible_kanban',
        labelEn: 'Flexible Kanban',
        labelId: 'Kanban Fleksibel',
        descEn: 'Allow direct stage movement for experienced staff',
        descId: 'Izinkan perpindahan tahap langsung untuk staf',
      },
    ],
  },
  stockMode: {
    key: 'stockMode',
    titleEn: '4. Inventory Tracking Granularity',
    titleId: '4. Granularitas Pelacakan Stok',
    summaryEn: 'Track parts per individual serial unit or aggregate stock count.',
    summaryId: 'Lacak suku cadang per unit nomor seri atau jumlah total batch SKU.',
    options: [
      {
        value: 'serialized_part_instance',
        labelEn: 'Serialized PartInstance',
        labelId: 'PartInstance Berseri',
        descEn: 'Serial tracking & vendor trace per unit',
        descId: 'Pelacakan seri & asal vendor per unit',
      },
      {
        value: 'batch_sku',
        labelEn: 'Batch SKU',
        labelId: 'SKU Batch',
        descEn: 'Fast aggregate SKU quantity counts',
        descId: 'Penghitungan cepat jumlah stok per SKU',
      },
    ],
  },
  tkmsMode: {
    key: 'tkmsMode',
    titleEn: '5. Knowledge Library Capture Mode',
    titleId: '5. Mode Pengisian Pustaka Pengetahuan',
    summaryEn: 'Control whether guides link external URLs safely or extract structured snippets.',
    summaryId: 'Atur apakah panduan memakai tautan eksternal aman atau ekstraksi terstruktur.',
    options: [
      {
        value: 'link_first_ip_safe',
        labelEn: 'Link-First Safe References',
        labelId: 'Tautan Referensi Aman',
        descEn: 'Store citations & approved shop takeaways',
        descId: 'Simpan kutipan referensi & catatan internal',
      },
      {
        value: 'multimodal_scraper_ai',
        labelEn: 'Structured Assist Capture',
        labelId: 'Bantuan Ekstraksi Terstruktur',
        descEn: 'Allow AI-assisted schema draft extraction',
        descId: 'Izinkan ekstraksi draf skema berbantuan AI',
      },
    ],
  },
  commsChannel: {
    key: 'commsChannel',
    titleEn: '6. Primary Customer Comms Channel',
    titleId: '6. Kanal Komunikasi Pelanggan Utama',
    summaryEn: 'Default notification channel for ticket updates, quotes, and ready alerts.',
    summaryId: 'Kanal default notifikasi pembaruan tiket, penawaran, dan pemberitahuan siap.',
    options: [
      {
        value: 'whatsapp_first',
        labelEn: 'WhatsApp First',
        labelId: 'WhatsApp Utama',
        descEn: 'Instant WhatsApp deep-links & quote approval',
        descId: 'Tautan cepat WhatsApp & persetujuan biaya',
      },
      {
        value: 'sms_email_first',
        labelEn: 'SMS / Email First',
        labelId: 'SMS / Email Utama',
        descEn: 'Send status & quotes via SMS or email',
        descId: 'Kirim status & penawaran via SMS atau email',
      },
      {
        value: 'manual_receipt',
        labelEn: 'Manual Receipt',
        labelId: 'Struk Manual',
        descEn: 'Printed receipt & phone follow-up only',
        descId: 'Hanya struk cetak & telepon langsung',
      },
    ],
  },
  pricingPolicy: {
    key: 'pricingPolicy',
    titleEn: '7. Quotation Pricing Structure',
    titleId: '7. Struktur Harga Penawaran',
    summaryEn: 'Present good-better-best part grades or a single line-item quote.',
    summaryId: 'Tampilkan pilihan kelas suku cadang bertingkat atau penawaran satu item.',
    options: [
      {
        value: 'multi_tier_quote',
        labelEn: 'Multi-Tier Quote',
        labelId: 'Penawaran Multi-Tingkat',
        descEn: 'OEM / Original / Aftermarket options',
        descId: 'Opsi OEM / Original / Aftermarket',
      },
      {
        value: 'single_itemized',
        labelEn: 'Single Itemized',
        labelId: 'Rincian Tunggal',
        descEn: 'One clear part + labor total',
        descId: 'Satu total harga suku cadang + jasa',
      },
    ],
  },
  specialOrderDeposit: {
    key: 'specialOrderDeposit',
    titleEn: '8. Special-Order Part Deposit',
    titleId: '8. Uang Muka Pesanan Khusus',
    summaryEn: 'Upfront payment rule before ordering non-stock replacement parts.',
    summaryId: 'Aturan uang muka sebelum memesan suku cadang khusus di luar stok toko.',
    options: [
      {
        value: '100_percent',
        labelEn: '100% Upfront',
        labelId: '100% Di Muka',
        descEn: 'Full prepayment required',
        descId: 'Wajib lunas di muka',
      },
      {
        value: 'partial_50',
        labelEn: '50% Partial',
        labelId: '50% Sebagian',
        descEn: 'Half deposit upfront, half on pickup',
        descId: 'DP 50% di awal, pelunasan saat ambil',
      },
      {
        value: 'none',
        labelEn: 'No Deposit',
        labelId: 'Tanpa DP',
        descEn: 'Collect payment after completion',
        descId: 'Tagih penuh setelah selesai',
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

const vaultByPolicy = (p: PolicyConfig['passcodePolicy'], l: 'en' | 'id') =>
  p === 'assigned_tech_vault'
    ? l === 'en'
      ? 'Assigned Tickets Only'
      : 'Hanya Tiket Ditugaskan'
    : l === 'en'
      ? 'Masked'
      : 'Tersamar';

const RBAC_MATRIX: RbacRow[] = [
  {
    role: 'superadmin',
    scopeEn: 'Full system access + System Diagnostics & SQLite Inspector',
    scopeId: 'Akses penuh sistem + Diagnostik Sistem & Inspektur SQLite',
    marginVisible: true,
    passcodeRule: (_, l) => (l === 'en' ? 'Full Audit Access' : 'Akses Audit Penuh'),
  },
  {
    role: 'owner',
    scopeEn: 'Shop settings, Approvals, Users, Analytics, Audit & Compliance',
    scopeId: 'Pengaturan toko, Persetujuan, Staf, Analitik, Audit & Kepatuhan',
    marginVisible: true,
    passcodeRule: (p, l) =>
      p === 'repair_mode_only'
        ? l === 'en'
          ? 'Blocked (Repair Mode only)'
          : 'Diblokir (Hanya Mode Perbaikan)'
        : l === 'en'
          ? 'Owner Vault Access'
          : 'Akses Brankas Pemilik',
  },
  {
    role: 'front_desk',
    scopeEn: 'Ops, Intake, POS & Handover, Extended Channels',
    scopeId: 'Operasional, Penerimaan, POS & Serah Terima, Kanal',
    marginVisible: false,
    passcodeRule: (_, l) =>
      l === 'en' ? 'Masked (Collects / Purges Only)' : 'Tersamar (Input / Hapus Saja)',
  },
  {
    role: 'lead_tech',
    scopeEn: 'Ops, All Bench L1–L4, QA, Inventory, Knowledge Library',
    scopeId: 'Operasional, Meja L1–L4, QA, Inventaris, Pustaka Pengetahuan',
    marginVisible: false,
    passcodeRule: vaultByPolicy,
  },
  {
    role: 'tech_l1',
    scopeEn: 'Ops, Intake Triage, Bench L1 (SW/Triage), QA',
    scopeId: 'Operasional, Triage, Meja L1 (SW/Triage), QA',
    marginVisible: false,
    passcodeRule: vaultByPolicy,
  },
  {
    role: 'tech_l2',
    scopeEn: 'Ops, Bench L1–L2 (Modular), QA, Knowledge Library',
    scopeId: 'Operasional, Meja L1–L2 (Modular), QA, Pustaka',
    marginVisible: false,
    passcodeRule: vaultByPolicy,
  },
  {
    role: 'tech_l3',
    scopeEn: 'Ops, Bench L1–L3 (Microsoldering), QA, Knowledge Library',
    scopeId: 'Operasional, Meja L1–L3 (Mikrosolder), QA, Pustaka',
    marginVisible: false,
    passcodeRule: vaultByPolicy,
  },
  {
    role: 'tech_l4',
    scopeEn: 'Ops, Bench L1–L4 (Master/Data), QA, Knowledge Library',
    scopeId: 'Operasional, Meja L1–L4 (Master/Data), QA, Pustaka',
    marginVisible: false,
    passcodeRule: vaultByPolicy,
  },
  {
    role: 'qc_tester',
    scopeEn: 'Ops, Final QA Inspections, Bench Rework Routing',
    scopeId: 'Operasional, Inspeksi QA Akhir, Rute Pengerjaan Ulang',
    marginVisible: false,
    passcodeRule: (_, l) => (l === 'en' ? 'Masked (QC Lock Checks)' : 'Tersamar (Cek Kunci QC)'),
  },
  {
    role: 'warehouse',
    scopeEn: 'Inventory, Donor Boards, PO/GRN, Vendor RMA',
    scopeId: 'Inventaris, Donor Board, PO/GRN, Vendor RMA',
    marginVisible: false,
    passcodeRule: (_, l) => (l === 'en' ? 'No Device Access' : 'Tanpa Akses Perangkat'),
  },
  {
    role: 'procurement',
    scopeEn: 'Inventory PO/GRN, Vendor RMA, Supplier Quotes',
    scopeId: 'PO/GRN Inventaris, Vendor RMA, Penawaran Pemasok',
    marginVisible: true,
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
  const isEn = lang === 'en';
  const isSuperadmin = effectiveRole === 'superadmin';

  const [activeTab, setActiveTab] = useState<AdminTab>('approvals');
  const [chainStatus, setChainStatus] = useState<AuditChainVerification | null>(null);
  const [isOfflineSim, setIsOfflineSim] = useState(false);
  const [customOfflineLabel, setCustomOfflineLabel] = useState('');
  const [maskPreviewRole, setMaskPreviewRole] = useState<UserRole>(effectiveRole);
  const [dsrConfirmOpen, setDsrConfirmOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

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
  const customerInvoiceIdsPreview =
    customerInvoices.length > 0
      ? customerInvoices
          .slice(0, 3)
          .map((inv) => inv.id)
          .join(', ') + (customerInvoices.length > 3 ? ` +${customerInvoices.length - 3}` : '')
      : isEn
        ? 'none issued yet'
        : 'belum ada faktur';

  const handleVerifyChain = () => {
    const res = verifyAuditChain();
    setChainStatus(res);
    setToastMsg(
      res.valid
        ? isEn
          ? `Audit chain verified (${res.checkedCount} entries).`
          : `Rantai audit terverifikasi (${res.checkedCount} entri).`
        : isEn
          ? `Audit chain discrepancy at index ${res.brokenIndex}.`
          : `Ketidaksesuaian rantai audit di indeks ${res.brokenIndex}.`
    );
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

  const effectiveTab: AdminTab =
    activeTab === 'diagnostics' && !isSuperadmin ? 'approvals' : activeTab;

  const adminTabs = [
    {
      id: 'approvals',
      label: isEn ? 'Approvals' : 'Persetujuan',
      count: pendingApprovalsCount,
    },
    {
      id: 'settings',
      label: isEn ? 'Shop Settings' : 'Pengaturan Toko',
      count: POLICY_KEYS.length,
    },
    {
      id: 'users',
      label: isEn ? 'Users & Branches' : 'Pengguna & Cabang',
      count: users.length,
    },
    {
      id: 'compliance',
      label: isEn ? 'Compliance & Audit' : 'Kepatuhan & Audit',
      count: auditLogs.length,
    },
    ...(isSuperadmin
      ? [
          {
            id: 'diagnostics',
            label: isEn
              ? `System Diagnostics (${dbStatus})`
              : `Diagnostik Sistem (${dbStatus})`,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <RoleGateBanner
        allowedRoles={['owner', 'superadmin']}
        messageEn="Admin & Shop Settings is restricted to Owner / Manager or Superadmin in Multi-Role mode."
        messageId="Admin & Pengaturan Toko dibatasi untuk Pemilik / Manajer atau Superadmin pada mode Multi-Peran."
      />

      <SectionHeader
        title={isEn ? 'Admin & Shop Settings' : 'Admin & Pengaturan Toko'}
        subtitle={
          isEn
            ? 'Approvals queue, shop operating policies, staff & branch permissions, and statutory audit compliance.'
            : 'Antrean persetujuan, kebijakan operasi toko, hak akses staf & cabang, serta kepatuhan audit.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo">
              <Sliders className="h-3 w-3" aria-hidden="true" />
              {isEn ? '8 Active Policies' : '8 Kebijakan Aktif'}
            </Badge>
            <Badge variant="purple">
              <Shield className="h-3 w-3" aria-hidden="true" />
              UU PDP No. 27/2022
            </Badge>
          </div>
        }
      />

      <Tabs
        items={adminTabs}
        activeId={effectiveTab}
        onChange={(id) => setActiveTab(id as AdminTab)}
        ariaLabel={isEn ? 'Admin Console Sections' : 'Bagian Konsol Admin'}
      />

      {effectiveTab === 'approvals' && <AdminApprovalsTab />}

      {effectiveTab === 'settings' && (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'Shop Operating Policies' : 'Kebijakan Operasi Toko'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Configure workshop mode, security, gates, inventory tracking, and pricing rules. Changes apply immediately and are logged.'
                  : 'Atur mode bengkel, keamanan, gerbang alur kerja, pelacakan stok, dan aturan harga. Perubahan langsung berlaku dan tercatat.'}
              </p>
            </div>
            <Badge variant={policy.workflowEnforcement === 'hard_gates' ? 'green' : 'amber'}>
              {policy.workflowEnforcement === 'hard_gates'
                ? isEn
                  ? 'Hard Gates Active'
                  : 'Gerbang Ketat Aktif'
                : isEn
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
                      {isEn ? def.titleEn : def.titleId}
                    </span>
                    <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {currentVal}
                    </code>
                  </div>
                  <p className="mb-2.5 text-xs text-slate-500">
                    {isEn ? def.summaryEn : def.summaryId}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {def.options.map((opt) => {
                      const active = currentVal === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            updatePolicy(key, opt.value as PolicyConfig[typeof key]);
                            setToastMsg(
                              isEn
                                ? `Updated ${def.titleEn} to ${opt.labelEn}.`
                                : `Memperbarui ${def.titleId} ke ${opt.labelId}.`
                            );
                          }}
                          aria-pressed={active}
                          className={`flex flex-col items-start rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
                            active
                              ? 'border-indigo-700 bg-indigo-700 text-white shadow-xs'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40'
                          }`}
                        >
                          <span className="font-semibold">
                            {isEn ? opt.labelEn : opt.labelId}
                          </span>
                          <span
                            className={`text-[10px] ${
                              active ? 'text-indigo-100' : 'text-slate-400'
                            }`}
                          >
                            {isEn ? opt.descEn : opt.descId}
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
      )}

      {effectiveTab === 'users' && (
        <div className="space-y-6">
          <AdminUsersTab />

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-5">
              <div className="mb-3 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <h3 className="text-base font-semibold text-slate-900">
                  {isEn ? 'Shop Branches (3 Locations)' : 'Cabang Toko (3 Lokasi)'}
                </h3>
              </div>
              <div className="space-y-2.5">
                {branches.map((b) => {
                  const isCurrent = b.id === branchId;
                  return (
                    <div
                      key={b.id}
                      className={`rounded-lg border p-3 transition-colors ${
                        isCurrent
                          ? 'border-indigo-500 bg-indigo-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{b.name}</span>
                            <Badge variant={isCurrent ? 'indigo' : 'neutral'}>{b.tier}</Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {b.city} · {b.address}
                          </p>
                          <p className="text-xs text-slate-400">{b.phone}</p>
                        </div>
                        <Button
                          variant={isCurrent ? 'primary' : 'secondary'}
                          size="sm"
                          disabled={isCurrent}
                          onClick={() => {
                            setBranchId(b.id);
                            setToastMsg(
                              isEn
                                ? `Switched active branch to ${b.name}.`
                                : `Cabang aktif beralih ke ${b.name}.`
                            );
                          }}
                        >
                          {isCurrent
                            ? isEn
                              ? 'Active'
                              : 'Aktif'
                            : isEn
                              ? 'Switch'
                              : 'Pilih'}
                        </Button>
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
                      <EyeOff className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                      {isEn
                        ? 'Cost/Margin Masking Preview'
                        : 'Pratinjau Penyamaran Biaya/Margin'}
                    </span>
                    <Select
                      aria-label="Masking Preview Role"
                      value={maskPreviewRole}
                      onChange={(e) => setMaskPreviewRole(e.target.value as UserRole)}
                      className="w-40 py-1 text-xs"
                    >
                      {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r][lang]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-400">SKU</div>
                      <div className="truncate font-medium text-slate-800" translate="no">
                        {sampleSku.id}
                      </div>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-400">
                        {isEn ? 'Unit Cost (COGS)' : 'Harga Modal'}
                      </div>
                      <div className="font-mono font-semibold text-slate-800">
                        {isMaskPreviewFinancial ? formatIdr(sampleSku.unitCostIdr) : 'Rp ••••••'}
                      </div>
                    </div>
                    <div className="rounded border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-400">
                        {isEn ? 'Gross Margin' : 'Margin Kotor'}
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
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-slate-900">
                    {isEn
                      ? 'Role Access & Privacy Matrix (All 12 Roles)'
                      : 'Matriks Hak Akses & Privasi (12 Peran)'}
                  </h3>
                </div>
                <Badge variant="neutral">
                  {isEn ? 'Passcode Policy:' : 'Kebijakan Sandi:'}{' '}
                  {POLICY_DEFINITIONS.passcodePolicy.options.find(
                    (o) => o.value === policy.passcodePolicy
                  )?.[isEn ? 'labelEn' : 'labelId'] ?? policy.passcodePolicy}
                </Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">{isEn ? 'Role' : 'Peran'}</th>
                      <th className="py-2 pr-3 font-semibold">
                        {isEn ? 'Module Scope' : 'Cakupan Modul'}
                      </th>
                      <th className="py-2 pr-3 font-semibold">
                        {isEn ? 'Cost / Margin' : 'Biaya / Margin'}
                      </th>
                      <th className="py-2 font-semibold">
                        {isEn ? 'Passcode Vault' : 'Brankas Sandi'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {RBAC_MATRIX.map((row) => (
                      <tr
                        key={row.role}
                        className={row.role === effectiveRole ? 'bg-indigo-50/50' : undefined}
                      >
                        <td className="whitespace-nowrap py-2 pr-3 font-medium text-slate-900">
                          {ROLE_LABELS[row.role][lang]}
                          {row.role === effectiveRole && (
                            <Badge variant="indigo" className="ml-1.5">
                              {isEn ? 'You' : 'Anda'}
                            </Badge>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-slate-600">
                          {isEn ? row.scopeEn : row.scopeId}
                        </td>
                        <td className="whitespace-nowrap py-2 pr-3">
                          <Badge variant={row.marginVisible ? 'green' : 'amber'}>
                            {row.marginVisible
                              ? isEn
                                ? 'Visible'
                                : 'Terlihat'
                              : isEn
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
        </div>
      )}

      {effectiveTab === 'compliance' && (
        <div className="space-y-6">
          {/* Tamper-Evident Hash-Chain Audit Log */}
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  {isEn
                    ? 'Tamper-Evident Hash-Chain Audit Log'
                    : 'Log Audit Rantai-Hash Anti-Rusak'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'Append-only ledger linking each entry sequentially via cryptographic hash.'
                    : 'Buku besar append-only yang menautkan setiap entri secara berurutan dengan hash.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {chainStatus && (
                  <Badge variant={chainStatus.valid ? 'green' : 'red'}>
                    {chainStatus.valid
                      ? isEn
                        ? `Intact (${chainStatus.checkedCount} entries verified)`
                        : `Utuh (${chainStatus.checkedCount} entri terverifikasi)`
                      : isEn
                        ? `Tampered at index ${chainStatus.brokenIndex}`
                        : `Rusak pada indeks ${chainStatus.brokenIndex}`}
                  </Badge>
                )}
                <Button variant="primary" size="sm" onClick={handleVerifyChain}>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {isEn ? 'Verify Hash Chain' : 'Verifikasi Rantai Hash'}
                </Button>
              </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Action' : 'Aksi'}</th>
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Role' : 'Peran'}</th>
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Summary' : 'Ringkasan'}</th>
                    <th className="px-3 py-2 font-semibold">prevHash → hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {auditLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-500" translate="no">
                        {entry.id}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant="indigo">{entry.action}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                        {ROLE_LABELS[entry.actorRole]?.[lang] ?? entry.actorRole}
                      </td>
                      <td className="px-3 py-2 text-slate-700">{entry.summary}</td>
                      <td
                        className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-500"
                        title={`${entry.prevHash} -> ${entry.hash}`}
                        translate="no"
                      >
                        {entry.prevHash.slice(0, 10)}… → {entry.hash.slice(0, 10)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* UU PDP No. 27/2022 DSR Erasure */}
          <Card className="p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <Database className="h-4 w-4 text-purple-600" aria-hidden="true" />
                  {isEn
                    ? 'UU PDP No. 27/2022 DSR Erasure'
                    : 'Penghapusan DSR UU PDP No. 27/2022'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'Anonymizes personal name, phone, email & device passcode while preserving statutory financial & warranty records.'
                    : 'Menganonimkan nama, telepon, email & sandi perangkat sambil mempertahankan catatan keuangan & garansi wajib.'}
                </p>
              </div>
            </div>

            <div className="mb-4 max-w-xl">
              <FormField
                id="dsr-customer-select"
                label={isEn ? 'Select Customer Record' : 'Pilih Data Pelanggan'}
              >
                <Select
                  id="dsr-customer-select"
                  value={activeCustomerEntry?.customer.id ?? ''}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                >
                  {uniqueCustomers.map(({ customer, ticketIds }) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.id} — {customer.name} ({ticketIds.join(', ')})
                      {customer.anonymized ? ' [REDACTED]' : ''}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            {activeCustomerEntry && (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      {isEn ? 'Customer PII Projection' : 'Proyeksi PII Pelanggan'}
                    </span>
                    <Badge variant={activeCustomerEntry.customer.anonymized ? 'purple' : 'neutral'}>
                      {activeCustomerEntry.customer.anonymized
                        ? isEn
                          ? 'PII Redacted'
                          : 'PII Disunting'
                        : isEn
                          ? 'Active PII'
                          : 'PII Aktif'}
                    </Badge>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div>
                      <dt className="text-[10px] text-slate-400">
                        {isEn ? 'Name' : 'Nama'}
                      </dt>
                      <dd className="font-medium text-slate-800">
                        {activeCustomerEntry.customer.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400">
                        {isEn ? 'Phone' : 'Telepon'}
                      </dt>
                      <dd className="font-mono text-slate-800">
                        {activeCustomerEntry.customer.phone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400">Email</dt>
                      <dd className="truncate text-slate-800">
                        {activeCustomerEntry.customer.email || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400">
                        {isEn ? 'Statutory Invoices' : 'Faktur Wajib'}
                      </dt>
                      <dd className="font-mono font-semibold text-emerald-700">
                        {customerInvoices.length} ({formatIdr(customerInvoiceTotal)})
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    {isEn
                      ? `Preserves ${activeCustomerEntry.ticketIds.length} ticket(s) & ${customerInvoices.length} invoice(s): ${customerInvoiceIdsPreview}`
                      : `Mempertahankan ${activeCustomerEntry.ticketIds.length} tiket & ${customerInvoices.length} faktur: ${customerInvoiceIdsPreview}`}
                  </span>
                  <Button
                    variant="danger"
                    size="md"
                    disabled={Boolean(activeCustomerEntry.customer.anonymized)}
                    onClick={() => setDsrConfirmOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isEn ? 'Execute DSR PII Erasure' : 'Jalankan Penghapusan PII DSR'}
                  </Button>
                </div>
              </div>
            )}

            {activeCustomerEntry && (
              <ConfirmActionModal
                open={dsrConfirmOpen}
                onClose={() => setDsrConfirmOpen(false)}
                title={
                  isEn
                    ? 'Confirm Customer PII Erasure (UU PDP)'
                    : 'Konfirmasi Penghapusan Data Pribadi (UU PDP)'
                }
                description={
                  isEn
                    ? `Permanently redact personal details for ${activeCustomerEntry.customer.name} (${activeCustomerEntry.customer.id}). Statutory ledger records will be retained: ${activeCustomerEntry.ticketIds.length} ticket(s) and ${customerInvoices.length} invoice(s) (${customerInvoiceIdsPreview}) totaling ${formatIdr(customerInvoiceTotal)}.`
                    : `Samarkan permanen data pribadi ${activeCustomerEntry.customer.name} (${activeCustomerEntry.customer.id}). Catatan pembukuan wajib tetap disimpan: ${activeCustomerEntry.ticketIds.length} tiket dan ${customerInvoices.length} faktur (${customerInvoiceIdsPreview}) senilai total ${formatIdr(customerInvoiceTotal)}.`
                }
                confirmLabel={isEn ? 'Confirm Erasure' : 'Konfirmasi Penghapusan'}
                requireReason={true}
                reasonLabel={isEn ? 'Legal / DSR Reference' : 'Referensi Permintaan DSR'}
                onConfirm={() => {
                  eraseCustomerPiiDsr(activeCustomerEntry.customer.id);
                  setToastMsg(
                    isEn
                      ? `PII redacted for ${activeCustomerEntry.customer.id}.`
                      : `PII untuk ${activeCustomerEntry.customer.id} disunting.`
                  );
                }}
              />
            )}
          </Card>
        </div>
      )}

      {effectiveTab === 'diagnostics' && isSuperadmin && (
        <div className="space-y-6" data-testid="admin-diagnostics-panel">
          <Card className="p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  {isOfflineSim ? (
                    <WifiOff className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  ) : (
                    <Wifi className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  )}
                  {isEn
                    ? 'Offline PWA Sync Queue Simulator'
                    : 'Simulator Antrean Sinkronisasi PWA Luring'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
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
                  ? isEn
                    ? 'Simulated: OFFLINE'
                    : 'Simulasi: LURING'
                  : isEn
                    ? 'Simulated: ONLINE'
                    : 'Simulasi: DARING'}
              </button>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  handleQueuePreset('Reserve SKU-IP14PM-OLED (Offline)', {
                    skuId: 'SKU-IP14PM-OLED',
                    qty: 1,
                  })
                }
              >
                + {isEn ? 'Queue Stock Reserve (Conflict Demo)' : 'Antrekan Reservasi Stok (Demo Konflik)'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  handleQueuePreset('Log Intake Note TKT-2026-003 (Offline)', {
                    ticketId: 'TKT-2026-003',
                  })
                }
              >
                + {isEn ? 'Queue Intake Note' : 'Antrekan Catatan Intake'}
              </Button>
            </div>

            <form onSubmit={handleQueueCustom} className="mb-4 flex flex-col gap-2 sm:flex-row">
              <Input
                type="text"
                value={customOfflineLabel}
                onChange={(e) => setCustomOfflineLabel(e.target.value)}
                placeholder={
                  isEn ? 'Custom offline action label...' : 'Label aksi luring kustom...'
                }
                className="flex-1 text-xs"
              />
              <div className="flex gap-2">
                <Button type="submit" variant="secondary" size="md">
                  {isEn ? 'Queue' : 'Antrekan'}
                </Button>
                <Button variant="primary" size="md" onClick={syncOfflineQueue}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {isEn ? 'Sync Queue' : 'Sinkronkan Antrean'}
                </Button>
              </div>
            </form>

            <div className="max-h-56 space-y-2 overflow-y-auto">
              {offlineQueue.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                  {isEn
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
                          <FileWarning className="h-3 w-3 shrink-0" aria-hidden="true" />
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

          <AdminSqliteTab />
        </div>
      )}

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'admin',
  order: 10,
  titleEn: 'Admin & Shop Settings',
  titleId: 'Admin & Pengaturan Toko',
  shortTitleEn: 'Admin & Settings',
  shortTitleId: 'Admin & Pengaturan',
  iconName: 'Sliders',
  Component: AdminModule,
};
