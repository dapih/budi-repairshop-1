import type React from 'react';

export type ModuleId =
  | 'ops'
  | 'intake'
  | 'bench'
  | 'pos'
  | 'qa'
  | 'inventory'
  | 'tkms'
  | 'channels'
  | 'analytics'
  | 'admin';

export interface ModuleDescriptor {
  id: ModuleId;
  order: number; // 1..10
  titleEn: string;
  titleId: string;
  shortTitleEn: string;
  shortTitleId: string;
  iconName: string;
  Component: React.ComponentType;
}

export type Lang = 'en' | 'id';

export type UserRole =
  | 'superadmin'
  | 'owner'
  | 'front_desk'
  | 'lead_tech'
  | 'tech_l1'
  | 'tech_l2'
  | 'tech_l3'
  | 'tech_l4'
  | 'qc_tester'
  | 'warehouse'
  | 'procurement'
  | 'customer_portal';

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: UserRole;
  branchIds: BranchId[];
  active: boolean;
  passwordHash: string;
  salt: string;
  linkedCustomerId?: string;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  userId: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
}

export type ApprovalKind =
  | 'quotation'
  | 'purchase_order'
  | 'stock_opname'
  | 'qa_exception'
  | 'warranty_claim'
  | 'kb_claim';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface ApprovalRequest {
  id: string;
  kind: ApprovalKind;
  targetId: string;
  title: string;
  requestedByRole: UserRole;
  requestedByName: string;
  approverRoles: UserRole[];
  status: ApprovalStatus;
  amountIdr?: number;
  notes: string;
  decisionReason?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface StockOpnameRecord {
  id: string;
  branchId: BranchId;
  skuId: string;
  systemQty: number;
  countedQty: number;
  varianceQty: number;
  reason: string;
  status: ApprovalStatus;
  submittedBy: string;
  createdAt: string;
}

export type BranchId = 'jkt-pusat' | 'jkt-selatan' | 'bdg-dago';

export interface ShopBranch {
  id: BranchId;
  name: string;
  city: string;
  tier: string;
  address: string;
  phone: string;
}

export interface PolicyConfig {
  shopMode: 'multi_role_branch' | 'solo_counter';
  passcodePolicy: 'repair_mode_only' | 'owner_only_vault' | 'assigned_tech_vault';
  workflowEnforcement: 'hard_gates' | 'flexible_kanban';
  stockMode: 'serialized_part_instance' | 'batch_sku';
  tkmsMode: 'link_first_ip_safe' | 'multimodal_scraper_ai';
  commsChannel: 'whatsapp_first' | 'sms_email_first' | 'manual_receipt';
  pricingPolicy: 'multi_tier_quote' | 'single_itemized';
  specialOrderDeposit: '100_percent' | 'partial_50' | 'none';
}

export type ContestingPolicyKey = keyof PolicyConfig;

export type TicketStage =
  | 'intake'
  | 'triage_hold'
  | 'diagnosis'
  | 'awaiting_approval'
  | 'awaiting_parts'
  | 'in_repair'
  | 'qa_qc'
  | 'ready_for_pickup'
  | 'closed';

export type ServiceChannel =
  | 'walk_in'
  | 'mail_in'
  | 'on_site'
  | 'b2b_fleet'
  | 'trade_in_refurb'
  | 'outsource';

export type SkillTier = 'L1' | 'L2' | 'L3' | 'L4' | 'Outsource';

export type PartGrade =
  | 'oem_new'
  | 'oem_pull'
  | 'oem_refurbished'
  | 'aftermarket_high'
  | 'aftermarket_std';

export type TestOutcome = 'pass' | 'fail' | 'unable_to_test' | 'not_applicable';

export type ReworkCauseCode =
  | 'PART_DEFECT'
  | 'WORKMANSHIP'
  | 'MISDIAGNOSIS'
  | 'NEW_DAMAGE'
  | 'SOFTWARE_OS';

export type EOLStateType =
  | 'TechnicalDeath'
  | 'ClinicalDeath'
  | 'EconomicDeath'
  | 'LegalDeath'
  | 'CorporateDeath'
  | 'SocialDeath'
  | 'EcologicalDeath'
  | 'Hibernation';

export type DeviceAccessMode =
  | 'repair_mode'
  | 'vault_passcode'
  | 'limited_test_waiver'
  | 'unlocked_none';

export type ActivationLockType =
  | 'none'
  | 'icloud_activation'
  | 'google_frp'
  | 'mi_account'
  | 'knox_0x1'
  | 'carrier_lock';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  email: string;
  ktpLast4?: string;
  anonymized?: boolean;
  b2bOrg?: string;
}

export interface DeviceRecord {
  id: string;
  brand: string;
  model: string;
  imei1: string;
  imei2?: string;
  serialNumber: string;
  color: string;
  storageGb: number;
  marketValueIdr: number;
  kemenperinRegistered: boolean;
}

export interface CustodyBaseline {
  cosmeticNotes: string;
  lciTriggered: boolean;
  accessoriesLeft: string[];
  photosCaptured: number; // 0..6
  loanerId?: string;
}

export interface ConsentGate {
  ownershipVerified: boolean;
  stolenCheckPassed: boolean;
  backupAcknowledged: boolean;
  wipeRiskAccepted: boolean;
  liquidRiskWaived: boolean;
  signatureName?: string;
  signedAt?: string;
}

export interface SafetyHazardObservation {
  swollenBattery: boolean;
  liquidIngress: boolean;
  heatGunProhibited: boolean;
  b3HazmatDisposalLogged: boolean;
  voltageInjectionCapped: boolean;
  mitigationNotes?: string;
}

export interface VisitSnapshot {
  snapshotId: string;
  ontologyVersion: string;
  policyVersion: string;
  capturedAt: string;
  batteryHealthPct: number;
  deviceAccessMode: DeviceAccessMode;
  passcodeVaultToken?: string;
  activationLock: ActivationLockType;
  eolState: EOLStateType | null;
  technicallyViable: boolean;
  intakeChecklist: Record<string, TestOutcome>;
  estimatedMinIdr: number;
  estimatedMaxIdr: number;
  piiRedacted: boolean;
}

export interface DiagnosticTelemetry {
  id: string;
  timestamp: string;
  kind: 'dcps_rail' | 'diode_mode' | 'usb_pd' | 'panic_log' | 'adb_log';
  label: string;
  value: string;
  redOnGround?: boolean;
  abnormal: boolean;
}

export interface RepairAction {
  id: string;
  timestamp: string;
  technicianId: string;
  skillTier: SkillTier;
  description: string;
  partInstanceId?: string;
  skuId?: string;
  calibrationDone?: boolean;
  calibrationNotes?: string;
}

export interface QualityCheckItem {
  key: string;
  labelEn: string;
  labelId: string;
  intakeBaseline: TestOutcome;
  qaOutcome: TestOutcome;
  blockReason?: string;
  invalidatedByActionId?: string;
}

export interface ServiceIssue {
  id: string;
  kbId: string; // e.g., KB-C01-01
  titleEn: string;
  titleId: string;
  symptomSummary: string;
  requiredSkill: SkillTier;
  faultModality: 'PrivativeFault' | 'NormativeFault';
  sopStepsCompleted: number[];
  preflightDone: boolean;
  telemetry: DiagnosticTelemetry[];
  repairActions: RepairAction[];
  qualityChecks: QualityCheckItem[];
  reworkCount: number;
  lastReworkCause?: ReworkCauseCode;
  lastReworkNotes?: string;
}

export interface QuotationOption {
  id: string;
  labelEn: string;
  labelId: string;
  partGrade: PartGrade;
  partsCostIdr: number;
  laborFeeIdr: number;
  totalIdr: number;
  warrantyDays: number;
  etaHours: number;
}

export interface Quotation {
  version: number;
  createdAt: string;
  status: 'draft' | 'sent' | 'approved' | 'declined';
  options: QuotationOption[];
  selectedOptionId?: string;
  approvedVia?: string;
  approvedAt?: string;
  preApprovedCeilingIdr?: number;
  diagnosticFeeIdr: number;
}

export interface TriageState {
  answers: Record<string, 'yes' | 'no' | null>;
  safetyHoldActive: boolean;
  lockHoldActive: boolean;
}

export interface RepairTicket {
  id: string;
  branchId: BranchId;
  stage: TicketStage;
  channel: ServiceChannel;
  priority: 'normal' | 'urgent_walkin' | 'b2b_sla';
  createdAt: string;
  updatedAt: string;
  slaPaused: boolean;
  slaElapsedMinutes: number;
  assignedTechId: string;
  priorTicketId?: string;
  isWarrantyClaim?: boolean;
  customer: Customer;
  device: DeviceRecord;
  custody: CustodyBaseline;
  consent: ConsentGate;
  safety: SafetyHazardObservation;
  triage: TriageState;
  snapshot: VisitSnapshot;
  issues: ServiceIssue[];
  quotation?: Quotation;
  qaSignoff?: {
    qc1By?: string;
    qc2By?: string;
    qc3By?: string;
    managerExceptionNote?: string;
    tamperSealId?: string;
    lciChecked?: boolean;
    ipDisclosureSigned?: boolean;
    nonOemDisclosureSigned?: boolean;
  };
  posInvoiceId?: string;
  handoverOtp?: string;
  handoverCompletedAt?: string;
  archivedAt?: string;
  archiveReason?: string;
}

export interface StockSku {
  id: string;
  name: string;
  category: string;
  compatibleModels: string[];
  partGrade: PartGrade;
  unitCostIdr: number;
  retailPriceIdr: number;
  onHandByBranch: Record<BranchId, number>;
  reservedByBranch: Record<BranchId, number>;
  reorderPoint: number;
  supplierId: string;
  archivedAt?: string;
  archiveReason?: string;
}

export interface PartInstance {
  id: string;
  skuId: string;
  branchId: BranchId;
  serialCode: string;
  partGrade: PartGrade;
  status: 'available' | 'reserved' | 'installed' | 'quarantined_doa' | 'consumed';
  assignedTicketId?: string;
  pairingRequired?: boolean;
  pairedOk?: boolean;
}

export type StockMovementType =
  | 'RECEIPT'
  | 'RESERVE'
  | 'CONSUME'
  | 'RELEASE'
  | 'RETURN'
  | 'TRANSFER'
  | 'ADJUST'
  | 'SCRAP'
  | 'SHOP_DAMAGE';

export interface StockMovement {
  id: string;
  timestamp: string;
  type: StockMovementType;
  skuId: string;
  partInstanceId?: string;
  branchId: BranchId;
  qty: number;
  ticketId?: string;
  notes: string;
  costIdr?: number;
}

export interface StockReservation {
  id: string;
  ticketId: string;
  skuId: string;
  branchId: BranchId;
  qty: number;
  createdAt: string;
  active: boolean;
}

export interface DonorBoard {
  id: string;
  model: string;
  branchId: BranchId;
  conditionNote: string;
  icCrossMap: {
    icName: string;
    compatibleModels: string[];
    available: boolean;
    harvestedForTicketId?: string;
  }[];
}

export interface TestJig {
  id: string;
  name: string;
  compatibleModels: string[];
  branchId: BranchId;
  useCount: number;
  maxUses: number;
  retired: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  city: string;
  leadTimeDays: number;
  defectRatePct: number;
  rating: number;
  archivedAt?: string;
  archiveReason?: string;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  branchId: BranchId;
  skuId: string;
  qty: number;
  totalCostIdr: number;
  status: 'draft' | 'ordered' | 'received';
  createdAt: string;
  depositPaidIdr: number;
}

export interface VendorRma {
  id: string;
  supplierId: string;
  skuId: string;
  partInstanceId?: string;
  ticketId?: string;
  reason: string;
  status: 'Pending_Return' | 'Shipped' | 'Credited' | 'Replaced';
  createdAt: string;
}

export interface NotificationOutboxItem {
  id: string;
  ticketId: string;
  channel: 'whatsapp' | 'sms' | 'email';
  recipient: string;
  message: string;
  sentAt: string;
  status: 'sent' | 'queued';
}

export interface ChannelOrder {
  id: string;
  type: 'mail_in' | 'on_site' | 'trade_in_refurb' | 'b2b_batch' | 'loaner' | 'outsource';
  referenceCode: string;
  title: string;
  status: string;
  branchId: BranchId;
  linkedTicketId?: string;
  meta: Record<string, string | number | boolean>;
  archivedAt?: string;
  archiveReason?: string;
}

export interface AuditLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  actorRole: UserRole;
  action: string;
  targetId: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export interface OfflineQueueItem {
  id: string;
  createdAt: string;
  label: string;
  payload: Record<string, unknown>;
  status: 'queued' | 'synced' | 'conflict';
  conflictReason?: string;
}

export interface KbClaim {
  id: string;
  kbId: string;
  claimTextEn: string;
  claimTextId: string;
  evidenceCount: number;
  positiveVotes: number;
  totalVotes: number;
  wilsonScore: number;
  sourceTicketId?: string;
  approvalStatus?: ApprovalStatus;
}

export interface ShiftCashUp {
  id: string;
  branchId: BranchId;
  cashierRole: UserRole;
  expectedCashIdr: number;
  countedCashIdr: number;
  varianceIdr: number;
  notes: string;
  closedAt: string;
}

export interface PosPaymentSplit {
  method: 'cash' | 'qris' | 'bank_transfer' | 'midtrans_xendit';
  amountIdr: number;
  reference?: string;
}

export interface PosInvoice {
  id: string;
  ticketId: string;
  branchId: BranchId;
  items: { label: string; qty: number; unitPriceIdr: number }[];
  totalIdr: number;
  payments: PosPaymentSplit[];
  paidAt: string;
}
