import type { ApprovalKind, Lang, ModuleId, TicketStage, UserRole } from '../types/domain';

export const STAGE_LABELS: Record<TicketStage, { en: string; id: string }> = {
  intake: { en: 'Intake', id: 'Penerimaan' },
  triage_hold: { en: 'Safety / Hold', id: 'Triase / Tahan' },
  diagnosis: { en: 'Diagnosis', id: 'Diagnosis' },
  awaiting_approval: { en: 'Awaiting Approval', id: 'Menunggu Persetujuan' },
  awaiting_parts: { en: 'Awaiting Parts', id: 'Menunggu Suku Cadang' },
  in_repair: { en: 'In Repair', id: 'Dalam Perbaikan' },
  qa_qc: { en: 'Quality Check', id: 'Uji Kualitas' },
  ready_for_pickup: { en: 'Ready for Pickup', id: 'Siap Diambil' },
  closed: { en: 'Closed', id: 'Selesai' },
};

export const ROLE_LABELS: Record<UserRole, { en: string; id: string }> = {
  superadmin: { en: 'Superadmin (All Access)', id: 'Superadmin (Akses Penuh)' },
  owner: { en: 'Owner / Manager', id: 'Pemilik / Manajer' },
  front_desk: { en: 'Front Desk / CS', id: 'Kasir / Layanan Pelanggan' },
  lead_tech: { en: 'Lead Technician', id: 'Kepala Teknisi' },
  tech_l1: { en: 'Tech L1 (Triage & Software)', id: 'Teknisi L1 (Triase & Software)' },
  tech_l2: { en: 'Tech L2 (Modular Parts)', id: 'Teknisi L2 (Komponen Modular)' },
  tech_l3: { en: 'Tech L3 (Microsoldering)', id: 'Teknisi L3 (Mikrosolder)' },
  tech_l4: { en: 'Tech L4 (Master Board & Data)', id: 'Teknisi L4 (Master Mesin & Data)' },
  qc_tester: { en: 'QC / Tester', id: 'QC / Penguji' },
  warehouse: { en: 'Warehouse (Gudang)', id: 'Gudang (Stok Fisik)' },
  procurement: { en: 'Procurement', id: 'Pengadaan' },
  customer_portal: { en: 'Customer Portal', id: 'Portal Pelanggan' },
};

export const APPROVAL_KIND_LABELS: Record<ApprovalKind, { en: string; id: string }> = {
  purchase_order: { en: 'Purchase Order', id: 'Pesanan Pembelian (PO)' },
  stock_opname: { en: 'Stock Count Adjustment', id: 'Penyesuaian Stok Opname' },
  qa_exception: { en: 'Quality Check Exception', id: 'Pengecualian Uji Kualitas' },
  warranty_claim: { en: 'Warranty Return (Rp 0)', id: 'Klaim Garansi (Rp 0)' },
  kb_claim: { en: 'Repair Guide Promotion', id: 'Promosi Panduan Servis' },
  quotation: { en: 'Repair Quotation', id: 'Penawaran Biaya Servis' },
};

export const BOTTOM_NAV_SHORT_LABELS: Record<ModuleId, { en: string; id: string }> = {
  ops: { en: 'Ops', id: 'Antrean' },
  intake: { en: 'Intake', id: 'Masuk' },
  bench: { en: 'Bench', id: 'Meja' },
  pos: { en: 'POS', id: 'Kasir' },
  qa: { en: 'QA', id: 'Uji' },
  inventory: { en: 'Stock', id: 'Stok' },
  tkms: { en: 'Guides', id: 'Panduan' },
  channels: { en: 'Channels', id: 'Kanal' },
  analytics: { en: 'Reports', id: 'Laporan' },
  admin: { en: 'Admin', id: 'Admin' },
};

export const UI_DICT: Record<
  Lang,
  {
    brandName: string;
    branchLabel: string;
    roleLabel: string;
    ticketLabel: string;
    policiesLabel: string;
    resetDemo: string;
    resetDemoConfirmTitle: string;
    resetDemoConfirmDesc: string;
    resetDemoDone: string;
    noModulesTitle: string;
    noModulesDesc: string;
    hardGatesActive: string;
    flexibleKanbanActive: string;
    soloCounterActive: string;
    multiRoleActive: string;
    accessRestricted: string;
    switchRoleHint: string;
    signOut: string;
    signIn: string;
    pendingApprovals: string;
    noPendingApprovals: string;
    reviewAndDecide: string;
    impersonatingPrefix: string;
    superadminRootMode: string;
    viewAsRoleLabel: string;
    exitImpersonation: string;
    sqliteReady: string;
    moreMenu: string;
    closeMenu: string;
    mobileBottomNav: string;
    skipToContent: string;
    searchPlaceholder: string;
    noSearchMatches: string;
    demoTools: string;
    openSqliteInspector: string;
    navGroupCounter: string;
    navGroupWorkshop: string;
    navGroupStockReports: string;
    navGroupSystem: string;
  }
> = {
  en: {
    brandName: 'Budi Repair Shop',
    branchLabel: 'Branch',
    roleLabel: 'Role',
    ticketLabel: 'Active Ticket',
    policiesLabel: 'Shop Policies',
    resetDemo: 'Reset Demo DB',
    resetDemoConfirmTitle: 'Reset Demo Data?',
    resetDemoConfirmDesc:
      'This will restore all tickets, inventory, approvals, and settings back to the original demo baseline. Unexported changes will be lost.',
    resetDemoDone: 'Demo database restored to baseline.',
    noModulesTitle: 'No Workspace Modules Available',
    noModulesDesc:
      'No modules are enabled for this role yet. Contact your shop owner or administrator to review permissions.',
    hardGatesActive: 'Strict Checks',
    flexibleKanbanActive: 'Flexible Board',
    soloCounterActive: 'Solo Counter',
    multiRoleActive: 'Multi-Role',
    accessRestricted: 'Role View Notice',
    switchRoleHint: 'Switch role or sign in with the right team account to edit this section.',
    signOut: 'Sign Out',
    signIn: 'Sign In',
    pendingApprovals: 'Approvals',
    noPendingApprovals: 'All caught up — no pending approvals.',
    reviewAndDecide: 'Review & Decide',
    impersonatingPrefix: 'Viewing As',
    superadminRootMode: 'Superadmin Root Mode',
    viewAsRoleLabel: 'View As Role',
    exitImpersonation: 'Exit View-As',
    sqliteReady: 'Local DB',
    moreMenu: 'Menu',
    closeMenu: 'Close menu',
    mobileBottomNav: 'Mobile bottom navigation',
    skipToContent: 'Skip to main content',
    searchPlaceholder: 'Search ticket, customer, IMEI…',
    noSearchMatches: 'No matching active tickets found.',
    demoTools: 'Demo Tools',
    openSqliteInspector: 'Open DB Inspector',
    navGroupCounter: 'Counter & Service',
    navGroupWorkshop: 'Workshop Floor',
    navGroupStockReports: 'Stock & Reports',
    navGroupSystem: 'Administration',
  },
  id: {
    brandName: 'Budi Repair Shop',
    branchLabel: 'Cabang',
    roleLabel: 'Peran',
    ticketLabel: 'Tiket Aktif',
    policiesLabel: 'Kebijakan Toko',
    resetDemo: 'Reset DB Demo',
    resetDemoConfirmTitle: 'Reset Data Demo?',
    resetDemoConfirmDesc:
      'Semua tiket, stok, persetujuan, dan pengaturan akan dikembalikan ke data awal demo. Perubahan yang belum diekspor akan hilang.',
    resetDemoDone: 'Database demo dikembalikan ke kondisi awal.',
    noModulesTitle: 'Belum Ada Modul Tersedia',
    noModulesDesc:
      'Belum ada modul yang aktif untuk peran ini. Hubungi pemilik toko atau admin untuk memeriksa hak akses.',
    hardGatesActive: 'Pemeriksaan Ketat',
    flexibleKanbanActive: 'Papan Fleksibel',
    soloCounterActive: 'Konter Tunggal',
    multiRoleActive: 'Multi-Peran',
    accessRestricted: 'Info Hak Akses Peran',
    switchRoleHint: 'Ganti peran atau masuk dengan akun tim terkait untuk mengubah bagian ini.',
    signOut: 'Keluar',
    signIn: 'Masuk',
    pendingApprovals: 'Persetujuan',
    noPendingApprovals: 'Semua selesai — tidak ada persetujuan tertunda.',
    reviewAndDecide: 'Tinjau & Putuskan',
    impersonatingPrefix: 'Melihat Sebagai',
    superadminRootMode: 'Mode Root Superadmin',
    viewAsRoleLabel: 'Lihat Sebagai Peran',
    exitImpersonation: 'Tutup Simulasi',
    sqliteReady: 'DB Lokal',
    moreMenu: 'Menu',
    closeMenu: 'Tutup menu',
    mobileBottomNav: 'Navigasi bawah seluler',
    skipToContent: 'Langsung ke konten utama',
    searchPlaceholder: 'Cari tiket, pelanggan, IMEI…',
    noSearchMatches: 'Tidak ada tiket aktif yang cocok.',
    demoTools: 'Alat Demo',
    openSqliteInspector: 'Buka Inspektur DB',
    navGroupCounter: 'Konter & Layanan',
    navGroupWorkshop: 'Meja Bengkel',
    navGroupStockReports: 'Stok & Laporan',
    navGroupSystem: 'Administrasi',
  },
};

export function formatIdr(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatDateTime(iso: string | undefined, lang: Lang): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
