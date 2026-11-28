import type { ModuleId, UserAccount, UserRole } from '../types/domain';

export interface ActorShellConfig {
  role: UserRole;
  actorGroup:
    | 'superadmin'
    | 'owner'
    | 'front_desk'
    | 'lead_tech'
    | 'technician'
    | 'qc_tester'
    | 'warehouse'
    | 'procurement'
    | 'customer_portal';
  titleEn: string;
  titleId: string;
  subtitleEn: string;
  subtitleId: string;
  defaultModule: ModuleId;
  allowedModules: ModuleId[];
  bottomNavModules: ModuleId[];
  canSeeCostsAndMargins: boolean;
  canManageUsers: boolean;
  canImpersonate: boolean;
  canInspectSqlite: boolean;
  canEditPrices: boolean;
  canApproveCommercial: boolean; // PO, Stock Opname, Warranty Rp 0
  canApproveTechnical: boolean; // QA Exceptions, KB Claims
  canSignOffQc2: boolean;
  canWaiveRegression: boolean;
  techTierLevel: 0 | 1 | 2 | 3 | 4; // 0 = non-tech, 4 = full L4/lead/superadmin
}

export const ACTOR_SHELLS: Record<UserRole, ActorShellConfig> = {
  superadmin: {
    role: 'superadmin',
    actorGroup: 'superadmin',
    titleEn: 'Superadmin',
    titleId: 'Superadmin',
    subtitleEn: 'Full platform root, User CRUD, SQLite DB & View-As Impersonation',
    subtitleId: 'Akses penuh seluruh sistem, Kelola Pengguna, SQLite DB & Simulasi Peran',
    defaultModule: 'ops',
    allowedModules: [
      'ops',
      'intake',
      'bench',
      'pos',
      'qa',
      'inventory',
      'tkms',
      'channels',
      'analytics',
      'admin',
    ],
    bottomNavModules: ['ops', 'intake', 'bench', 'pos', 'admin'],
    canSeeCostsAndMargins: true,
    canManageUsers: true,
    canImpersonate: true,
    canInspectSqlite: true,
    canEditPrices: true,
    canApproveCommercial: true,
    canApproveTechnical: true,
    canSignOffQc2: true,
    canWaiveRegression: true,
    techTierLevel: 4,
  },
  owner: {
    role: 'owner',
    actorGroup: 'owner',
    titleEn: 'Owner / Manager',
    titleId: 'Pemilik / Manajer',
    subtitleEn: 'Multi-branch oversight, margins, analytics, PO/Opname/Warranty approvals',
    subtitleId: 'Pengawasan cabang, margin, analitik, & persetujuan PO/Opname/Garansi',
    defaultModule: 'ops',
    allowedModules: ['ops', 'pos', 'analytics', 'inventory', 'channels', 'admin'],
    bottomNavModules: ['ops', 'pos', 'inventory', 'analytics', 'admin'],
    canSeeCostsAndMargins: true,
    canManageUsers: true,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: true,
    canApproveCommercial: true,
    canApproveTechnical: true,
    canSignOffQc2: false,
    canWaiveRegression: true,
    techTierLevel: 0,
  },
  front_desk: {
    role: 'front_desk',
    actorGroup: 'front_desk',
    titleEn: 'Front Desk / Cashier (CS)',
    titleId: 'Kasir / Layanan Pelanggan',
    subtitleEn: 'Walk-in intake, Layer 0.5 triage, quoting, split POS & handover',
    subtitleId: 'Penerimaan, triase Layer 0.5, penawaran, kasir POS & serah terima',
    defaultModule: 'intake',
    allowedModules: ['ops', 'intake', 'pos', 'channels'],
    bottomNavModules: ['intake', 'ops', 'pos', 'channels'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: true,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 0,
  },
  lead_tech: {
    role: 'lead_tech',
    actorGroup: 'lead_tech',
    titleEn: 'Lead Technician',
    titleId: 'Kepala Teknisi',
    subtitleEn: 'Supervises L1–L4 techs & QC, dispatches queue, approves QA exceptions & KB',
    subtitleId: 'Memimpin teknisi L1–L4 & QC, atur antrean, setujui pengecualian QA & KB',
    defaultModule: 'ops',
    allowedModules: ['ops', 'bench', 'qa', 'tkms', 'analytics'],
    bottomNavModules: ['ops', 'bench', 'qa', 'tkms', 'analytics'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: true,
    canSignOffQc2: true,
    canWaiveRegression: true,
    techTierLevel: 4,
  },
  tech_l1: {
    role: 'tech_l1',
    actorGroup: 'technician',
    titleEn: 'Technician L1 (Triage/SW)',
    titleId: 'Teknisi L1 (Triase/Software)',
    subtitleEn: 'OS recovery, flashing, non-invasive diagnostics & QC-1 self-check',
    subtitleId: 'Pemulihan OS, flashing, diagnosa non-invasif & uji QC-1 mandiri',
    defaultModule: 'bench',
    allowedModules: ['ops', 'bench', 'qa', 'tkms'],
    bottomNavModules: ['bench', 'ops', 'qa', 'tkms'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 1,
  },
  tech_l2: {
    role: 'tech_l2',
    actorGroup: 'technician',
    titleEn: 'Technician L2 (Modular Swap)',
    titleId: 'Teknisi L2 (Modul Hardware)',
    subtitleEn: 'Full teardown, screen/battery/camera/port modular FRU swaps & QC-1',
    subtitleId: 'Bongkar-pasang penuh, ganti LCD/baterai/kamera/port & QC-1',
    defaultModule: 'bench',
    allowedModules: ['ops', 'bench', 'qa', 'tkms'],
    bottomNavModules: ['bench', 'ops', 'qa', 'tkms'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 2,
  },
  tech_l3: {
    role: 'tech_l3',
    actorGroup: 'technician',
    titleEn: 'Technician L3 (Microsolder/OCA)',
    titleId: 'Teknisi L3 (Mikrosolder/OCA)',
    subtitleEn: 'SMD board rework, DCPS cascade, diode mode, OCA lamination & QC-1',
    subtitleId: 'Rework IC SMD, DCPS 5-tahap, mode dioda, laminasi OCA & QC-1',
    defaultModule: 'bench',
    allowedModules: ['ops', 'bench', 'qa', 'tkms'],
    bottomNavModules: ['bench', 'ops', 'qa', 'tkms'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 3,
  },
  tech_l4: {
    role: 'tech_l4',
    actorGroup: 'technician',
    titleEn: 'Technician L4 (Master Board/Data)',
    titleId: 'Teknisi L4 (Master Board/Data)',
    subtitleEn: 'CPU/UFS/PMIC BGA reballing, donor IC harvesting & FBE/Quartet data recovery',
    subtitleId: 'Reballing CPU/UFS/PMIC, kanibal IC donor & pemulihan data FBE/Quartet',
    defaultModule: 'bench',
    allowedModules: ['ops', 'bench', 'qa', 'tkms'],
    bottomNavModules: ['bench', 'ops', 'qa', 'tkms'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 4,
  },
  qc_tester: {
    role: 'qc_tester',
    actorGroup: 'qc_tester',
    titleEn: 'QC / Tester (Four-Eyes)',
    titleId: 'QC / Penguji Independen',
    subtitleEn: 'Independent QC-2 workstation, 4-valued checks, regression hard block & rework reject',
    subtitleId: 'Meja uji QC-2 independen, cek 4-nilai, blokir regresi & tolak ke rework',
    defaultModule: 'qa',
    allowedModules: ['qa', 'ops', 'tkms'],
    bottomNavModules: ['qa', 'ops', 'tkms'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: true,
    canWaiveRegression: false,
    techTierLevel: 0,
  },
  warehouse: {
    role: 'warehouse',
    actorGroup: 'warehouse',
    titleEn: 'Warehouse (Gudang)',
    titleId: 'Gudang & Stok Fisik',
    subtitleEn: 'Physical stock ledger, serials, reservations, transfers, Opname, GRN & test jigs',
    subtitleId: 'Buku stok fisik, serial, reservasi, transfer cabang, opname, GRN & jig uji',
    defaultModule: 'inventory',
    allowedModules: ['inventory', 'ops'],
    bottomNavModules: ['inventory', 'ops'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 0,
  },
  procurement: {
    role: 'procurement',
    actorGroup: 'procurement',
    titleEn: 'Procurement (Purchasing)',
    titleId: 'Pengadaan & Supplier',
    subtitleEn: 'Suppliers & defect scorecards, POs, special-order deposits & Vendor RMA',
    subtitleId: 'Pemasok & skor cacat, buat PO, deposit pesanan khusus & RMA pemasok',
    defaultModule: 'inventory',
    allowedModules: ['inventory', 'analytics'],
    bottomNavModules: ['inventory', 'analytics'],
    canSeeCostsAndMargins: true,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 0,
  },
  customer_portal: {
    role: 'customer_portal',
    actorGroup: 'customer_portal',
    titleEn: 'Customer Portal',
    titleId: 'Portal Pelanggan',
    subtitleEn: 'Track repair progress, approve/reject quotation, pay QRIS & view warranty card',
    subtitleId: 'Pantau perbaikan, setujui/tolak penawaran, bayar QRIS & kartu garansi',
    defaultModule: 'channels',
    allowedModules: ['channels'],
    bottomNavModules: ['channels'],
    canSeeCostsAndMargins: false,
    canManageUsers: false,
    canImpersonate: false,
    canInspectSqlite: false,
    canEditPrices: false,
    canApproveCommercial: false,
    canApproveTechnical: false,
    canSignOffQc2: false,
    canWaiveRegression: false,
    techTierLevel: 0,
  },
};

export function hashPasswordSync(password: string, salt: string): string {
  const input = `budi-v2:${salt}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619);
    h2 = Math.imul(h2 ^ (ch + i), 2246822519);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const part3 = ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0');
  const part4 = ((h1 + h2) >>> 0).toString(16).padStart(8, '0');
  return `sha256-salt-${part1}${part2}${part3}${part4}`;
}

export function verifyPassword(password: string, user: UserAccount): boolean {
  if (!user.active) return false;
  return hashPasswordSync(password, user.salt) === user.passwordHash;
}

export function getAllowedModulesForRole(
  role: UserRole,
  soloCounterMode: boolean
): ModuleId[] {
  if (role === 'customer_portal') return [];
  if (soloCounterMode && (role === 'owner' || role === 'superadmin')) {
    return ACTOR_SHELLS.superadmin.allowedModules;
  }
  return ACTOR_SHELLS[role].allowedModules;
}

export function createSeedUsers(): UserAccount[] {
  const mk = (
    id: string,
    username: string,
    displayName: string,
    email: string,
    role: UserRole,
    branchIds: UserAccount['branchIds'],
    linkedCustomerId?: string
  ): UserAccount => {
    const salt = `salt-${username}`;
    return {
      id,
      username,
      displayName,
      email,
      role,
      branchIds,
      active: true,
      salt,
      passwordHash: hashPasswordSync('budi123', salt),
      linkedCustomerId,
      createdAt: '2026-11-01T08:00:00Z',
    };
  };

  return [
    mk('USR-SUPER', 'superadmin', 'Superadmin Root', 'superadmin@budirepair.id', 'superadmin', ['jkt-pusat', 'jkt-selatan', 'bdg-dago']),
    mk('USR-OWNER', 'owner', 'Pak Hendra (Owner)', 'hendra@budirepair.id', 'owner', ['jkt-pusat', 'jkt-selatan', 'bdg-dago']),
    mk('USR-CS', 'cs_sari', 'Sari (Front Desk CS)', 'sari.cs@budirepair.id', 'front_desk', ['jkt-pusat', 'jkt-selatan']),
    mk('USR-LEAD', 'lead_arif', 'Arif (Lead Technician)', 'arif.lead@budirepair.id', 'lead_tech', ['jkt-pusat', 'jkt-selatan', 'bdg-dago']),
    mk('USR-TECH-L1', 'tech_citra', 'Citra (Tech L1)', 'citra.l1@budirepair.id', 'tech_l1', ['jkt-selatan']),
    mk('USR-TECH-L2', 'tech_andi', 'Andi (Tech L2)', 'andi.l2@budirepair.id', 'tech_l2', ['jkt-pusat']),
    mk('USR-TECH-L3', 'tech_budi', 'Budi (Tech L3 Microsolder)', 'budi.l3@budirepair.id', 'tech_l3', ['jkt-pusat']),
    mk('USR-TECH-L4', 'tech_budi_l4', 'Budi Master (Tech L4)', 'budi.l4@budirepair.id', 'tech_l4', ['jkt-pusat', 'bdg-dago']),
    mk('USR-QC', 'qc_nadia', 'Nadia (QC / Tester)', 'nadia.qc@budirepair.id', 'qc_tester', ['jkt-pusat', 'jkt-selatan']),
    mk('USR-WH', 'gudang_agus', 'Agus (Warehouse)', 'agus.wh@budirepair.id', 'warehouse', ['jkt-pusat', 'jkt-selatan', 'bdg-dago']),
    mk('USR-PROC', 'proc_maya', 'Maya (Procurement)', 'maya.proc@budirepair.id', 'procurement', ['jkt-pusat', 'jkt-selatan', 'bdg-dago']),
    mk('USR-CUST', 'customer_dimas', 'Dimas Wijaya (Customer)', 'dimas.w@example.id', 'customer_portal', ['jkt-pusat'], 'CUST-003'),
  ];
}

export const DEMO_PERSONA_IDS = [
  'USR-SUPER',
  'USR-OWNER',
  'USR-CS',
  'USR-LEAD',
  'USR-TECH-L3',
  'USR-QC',
  'USR-WH',
  'USR-PROC',
  'USR-CUST',
] as const;
