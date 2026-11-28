import type { Lang, TicketStage, UserRole } from '../types/domain';

export const STAGE_LABELS: Record<TicketStage, { en: string; id: string }> = {
  intake: { en: 'Intake', id: 'Penerimaan' },
  triage_hold: { en: 'Triage Hold', id: 'Tahan Triage' },
  diagnosis: { en: 'Diagnosis', id: 'Diagnosis' },
  awaiting_approval: { en: 'Awaiting Approval', id: 'Menunggu Persetujuan' },
  awaiting_parts: { en: 'Awaiting Parts', id: 'Menunggu Suku Cadang' },
  in_repair: { en: 'In Repair', id: 'Dalam Perbaikan' },
  qa_qc: { en: 'QA / QC', id: 'Uji Kualitas (QC)' },
  ready_for_pickup: { en: 'Ready for Pickup', id: 'Siap Diambil' },
  closed: { en: 'Closed', id: 'Selesai' },
};

export const ROLE_LABELS: Record<UserRole, { en: string; id: string }> = {
  superadmin: { en: 'Superadmin (All Access)', id: 'Superadmin (Akses Penuh)' },
  owner: { en: 'Owner / Manager', id: 'Pemilik / Manajer' },
  front_desk: { en: 'Front Desk / CS', id: 'Kasir / CS' },
  lead_tech: { en: 'Lead Technician', id: 'Kepala Teknisi' },
  tech_l1: { en: 'Tech L1 (Triage/SW)', id: 'Teknisi L1 (Triase/SW)' },
  tech_l2: { en: 'Tech L2 (Modular)', id: 'Teknisi L2 (Modular)' },
  tech_l3: { en: 'Tech L3 (Microsolder)', id: 'Teknisi L3 (Mikrosolder)' },
  tech_l4: { en: 'Tech L4 (Master/Data)', id: 'Teknisi L4 (Master/Data)' },
  qc_tester: { en: 'QC / Tester', id: 'QC / Penguji' },
  warehouse: { en: 'Warehouse (Gudang)', id: 'Gudang (Stok Fisik)' },
  procurement: { en: 'Procurement (Purchasing)', id: 'Pengadaan (Purchasing)' },
  customer_portal: { en: 'Customer Portal', id: 'Portal Pelanggan' },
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
    impersonatingPrefix: string;
    exitImpersonation: string;
    sqliteReady: string;
    moreMenu: string;
  }
> = {
  en: {
    brandName: 'Budi Repair Shop',
    branchLabel: 'Branch',
    roleLabel: 'Role',
    ticketLabel: 'Active Ticket',
    policiesLabel: 'Policies',
    resetDemo: 'Reset Demo DB',
    noModulesTitle: 'No Feature Modules Loaded Yet',
    noModulesDesc:
      'Foundation shell is ready. Feature modules placed in src/modules/<slug>/*Module.tsx will auto-register here.',
    hardGatesActive: 'Hard Gates',
    flexibleKanbanActive: 'Flexible Kanban',
    soloCounterActive: 'Solo Counter',
    multiRoleActive: 'Multi-Role',
    accessRestricted: 'Role View Notice',
    switchRoleHint: 'Switch role or sign in as another actor to test these permissions.',
    signOut: 'Sign Out',
    signIn: 'Sign In',
    pendingApprovals: 'Approvals',
    impersonatingPrefix: 'Viewing As',
    exitImpersonation: 'Exit View-As',
    sqliteReady: 'SQLite WASM',
    moreMenu: 'Menu',
  },
  id: {
    brandName: 'Budi Repair Shop',
    branchLabel: 'Cabang',
    roleLabel: 'Peran',
    ticketLabel: 'Tiket Aktif',
    policiesLabel: 'Kebijakan',
    resetDemo: 'Reset DB Demo',
    noModulesTitle: 'Belum Ada Modul Fitur Terpasang',
    noModulesDesc:
      'Kerangka dasar siap. Modul fitur di src/modules/<slug>/*Module.tsx akan otomatis terdaftar di sini.',
    hardGatesActive: 'Gerbang Ketat',
    flexibleKanbanActive: 'Kanban Fleksibel',
    soloCounterActive: 'Konter Tunggal',
    multiRoleActive: 'Multi-Peran',
    accessRestricted: 'Info Hak Akses Peran',
    switchRoleHint: 'Ganti peran atau masuk sebagai aktor lain untuk menguji izin ini.',
    signOut: 'Keluar',
    signIn: 'Masuk',
    pendingApprovals: 'Persetujuan',
    impersonatingPrefix: 'Melihat Sebagai',
    exitImpersonation: 'Tutup Simulasi',
    sqliteReady: 'SQLite WASM',
    moreMenu: 'Menu',
  },
};

export function formatIdr(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}
