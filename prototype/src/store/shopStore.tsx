import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  computeAuditHash,
  createInitialAuditLogs,
  createInitialTickets,
  DEFAULT_POLICY_CONFIG,
  INITIAL_BRANCHES,
  INITIAL_CASHUPS,
  INITIAL_CHANNEL_ORDERS,
  INITIAL_DONOR_BOARDS,
  INITIAL_INVOICES,
  INITIAL_KB_CLAIMS,
  INITIAL_MOVEMENTS,
  INITIAL_OUTBOX,
  INITIAL_PART_INSTANCES,
  INITIAL_POS,
  INITIAL_RESERVATIONS,
  INITIAL_RMAS,
  INITIAL_SKUS,
  INITIAL_SUPPLIERS,
  INITIAL_TEST_JIGS,
} from '../data/seedData';
import type {
  AuditLogEntry,
  BranchId,
  ChannelOrder,
  ContestingPolicyKey,
  DiagnosticTelemetry,
  DonorBoard,
  KbClaim,
  Lang,
  ModuleId,
  NotificationOutboxItem,
  OfflineQueueItem,
  PartInstance,
  PolicyConfig,
  PosInvoice,
  PosPaymentSplit,
  PurchaseOrder,
  QuotationOption,
  RepairAction,
  RepairTicket,
  ReworkCauseCode,
  ShiftCashUp,
  ShopBranch,
  StockMovement,
  StockReservation,
  StockSku,
  Supplier,
  TestJig,
  TestOutcome,
  TicketStage,
  UserRole,
  VendorRma,
} from '../types/domain';

export const STORAGE_KEY = 'budi-repair-prototype-v1';

export interface GateResult {
  ok: boolean;
  error?: string;
}

export interface AuditChainVerification {
  valid: boolean;
  checkedCount: number;
  brokenIndex?: number;
}

interface PersistedState {
  activeModule: ModuleId;
  lang: Lang;
  role: UserRole;
  branchId: BranchId;
  selectedTicketId: string;
  policy: PolicyConfig;
  tickets: RepairTicket[];
  skus: StockSku[];
  partInstances: PartInstance[];
  movements: StockMovement[];
  reservations: StockReservation[];
  donorBoards: DonorBoard[];
  testJigs: TestJig[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  vendorRmas: VendorRma[];
  kbClaims: KbClaim[];
  outbox: NotificationOutboxItem[];
  channelOrders: ChannelOrder[];
  invoices: PosInvoice[];
  cashUps: ShiftCashUp[];
  auditLogs: AuditLogEntry[];
  offlineQueue: OfflineQueueItem[];
}

function createDefaultState(): PersistedState {
  return {
    activeModule: 'ops',
    lang: 'en',
    role: 'owner',
    branchId: 'jkt-pusat',
    selectedTicketId: 'TKT-2026-001',
    policy: { ...DEFAULT_POLICY_CONFIG },
    tickets: createInitialTickets(),
    skus: structuredClone(INITIAL_SKUS),
    partInstances: structuredClone(INITIAL_PART_INSTANCES),
    movements: structuredClone(INITIAL_MOVEMENTS),
    reservations: structuredClone(INITIAL_RESERVATIONS),
    donorBoards: structuredClone(INITIAL_DONOR_BOARDS),
    testJigs: structuredClone(INITIAL_TEST_JIGS),
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    purchaseOrders: structuredClone(INITIAL_POS),
    vendorRmas: structuredClone(INITIAL_RMAS),
    kbClaims: structuredClone(INITIAL_KB_CLAIMS),
    outbox: structuredClone(INITIAL_OUTBOX),
    channelOrders: structuredClone(INITIAL_CHANNEL_ORDERS),
    invoices: structuredClone(INITIAL_INVOICES),
    cashUps: structuredClone(INITIAL_CASHUPS),
    auditLogs: createInitialAuditLogs(),
    offlineQueue: [],
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = createDefaultState();
    return {
      ...defaults,
      ...parsed,
      policy: { ...defaults.policy, ...(parsed.policy ?? {}) },
    };
  } catch {
    return createDefaultState();
  }
}

export interface CreateIntakeInput {
  customerName: string;
  customerPhone: string;
  brand: string;
  model: string;
  imei1: string;
  symptomSummary: string;
  kbId?: string;
  estimatedMinIdr?: number;
  estimatedMaxIdr?: number;
  swollenBattery?: boolean;
  liquidIngress?: boolean;
}

export interface ShopStoreContextValue extends PersistedState {
  branches: ShopBranch[];
  selectedTicket: RepairTicket | undefined;
  setActiveModule: (moduleId: ModuleId) => void;
  setLang: (lang: Lang) => void;
  setRole: (role: UserRole) => void;
  setBranchId: (branchId: BranchId) => void;
  setSelectedTicketId: (ticketId: string) => void;
  updatePolicy: <K extends ContestingPolicyKey>(key: K, value: PolicyConfig[K]) => void;
  resetDemoData: () => void;

  // Intake & Triage
  createIntakeTicket: (input: CreateIntakeInput) => RepairTicket;
  updateTriageStep: (ticketId: string, stepId: string, answer: 'yes' | 'no') => GateResult;
  mitigateSafetyHold: (ticketId: string, notes: string) => void;
  verifyOwnershipLockGate: (
    ticketId: string,
    ownershipVerified: boolean,
    stolenCheckPassed: boolean
  ) => void;

  // Diagnosis & Bench
  addTelemetryReading: (
    ticketId: string,
    reading: Omit<DiagnosticTelemetry, 'id' | 'timestamp'>
  ) => void;
  completePreflight: (ticketId: string) => void;
  toggleSopStep: (ticketId: string, stepIndex: number) => void;
  recordRepairAction: (
    ticketId: string,
    action: Omit<RepairAction, 'id' | 'timestamp'>
  ) => void;
  triggerDoaSwap: (ticketId: string, partInstanceId: string, defectReason: string) => void;
  recordShopBreakage: (ticketId: string, skuId: string, costIdr: number, notes: string) => void;
  completeCalibration: (ticketId: string, notes: string) => void;

  // Quoting & POS
  createOrReviseQuotation: (ticketId: string, options: QuotationOption[]) => void;
  approveQuotation: (ticketId: string, optionId: string, viaChannel: string) => void;
  declineQuotation: (ticketId: string, feeIdr: number) => void;
  processPosCheckout: (ticketId: string, payments: PosPaymentSplit[]) => PosInvoice | null;
  completeHandover: (ticketId: string, otpCode: string) => GateResult;
  createWarrantyReturn: (priorTicketId: string, reason: string) => RepairTicket | null;
  recordShiftCashUp: (countedCashIdr: number, notes: string) => ShiftCashUp;

  // QA & Rework
  setQualityCheckOutcome: (
    ticketId: string,
    checkKey: string,
    outcome: TestOutcome,
    blockReason?: string
  ) => void;
  submitQaSignoff: (
    ticketId: string,
    tier: 'qc1' | 'qc2' | 'qc3',
    approver: string,
    exceptionNote?: string
  ) => GateResult;
  sendToInternalRework: (
    ticketId: string,
    causeCode: ReworkCauseCode,
    notes: string
  ) => void;

  // Inventory & Procurement
  reservePart: (ticketId: string, skuId: string, qty: number) => GateResult;
  consumePart: (ticketId: string, skuId: string, partInstanceId?: string) => void;
  transferStock: (skuId: string, fromBranch: BranchId, toBranch: BranchId, qty: number) => GateResult;
  createPurchaseOrder: (
    supplierId: string,
    branchId: BranchId,
    skuId: string,
    qty: number
  ) => PurchaseOrder | null;
  receiveGrn: (poId: string) => void;
  advanceVendorRma: (rmaId: string, nextStatus: VendorRma['status']) => void;
  logTestJigUse: (jigId: string) => void;
  harvestDonorPart: (donorId: string, icName: string, targetTicketId: string) => GateResult;

  // TKMS, Channels & Admin
  promoteTicketToKbClaim: (ticketId: string, summary: string) => KbClaim;
  sendChannelNotification: (
    ticketId: string,
    channel: NotificationOutboxItem['channel'],
    message: string
  ) => void;
  updateChannelOrderStatus: (orderId: string, status: string) => void;
  eraseCustomerPiiDsr: (customerId: string) => void;
  queueOfflineAction: (label: string, payload: Record<string, unknown>) => void;
  syncOfflineQueue: () => void;
  verifyAuditChain: () => AuditChainVerification;
  moveTicketStage: (ticketId: string, nextStage: TicketStage) => GateResult;
}

const ShopStoreContext = createContext<ShopStoreContextValue | null>(null);

function appendAudit(
  logs: AuditLogEntry[],
  actorRole: UserRole,
  action: string,
  targetId: string,
  summary: string
): AuditLogEntry[] {
  const prev = logs[logs.length - 1];
  const prevHash = prev ? prev.hash : 'GENESIS-BUDI-REPAIR-2026';
  const seq = prev ? prev.seq + 1 : 1;
  const timestamp = new Date().toISOString();
  const hash = computeAuditHash(prevHash, seq, timestamp, actorRole, action, targetId, summary);
  return [
    ...logs,
    {
      id: `AUD-${String(seq).padStart(4, '0')}`,
      seq,
      timestamp,
      actorRole,
      action,
      targetId,
      summary,
      prevHash,
      hash,
    },
  ];
}

function checkStageGate(ticket: RepairTicket, nextStage: TicketStage, policy: PolicyConfig): GateResult {
  if (policy.workflowEnforcement === 'flexible_kanban') {
    return { ok: true };
  }

  // SafetyHold & LockHold gate
  if (ticket.stage === 'triage_hold' && nextStage !== 'triage_hold' && nextStage !== 'closed') {
    if (ticket.triage.safetyHoldActive) {
      return {
        ok: false,
        error: 'SafetyHold active: mitigate swollen battery / liquid hazard before advancing.',
      };
    }
    if (ticket.triage.lockHoldActive) {
      return {
        ok: false,
        error: 'LOCK_HOLD active: verify ownership & stolen check (KB-C10-02) before advancing.',
      };
    }
  }

  // KB-C02-02: Swollen Li-ion requires b3HazmatDisposalLogged before QA/pickup/close
  if (
    ticket.safety.swollenBattery &&
    !ticket.safety.b3HazmatDisposalLogged &&
    (nextStage === 'qa_qc' || nextStage === 'ready_for_pickup' || nextStage === 'closed')
  ) {
    return {
      ok: false,
      error: 'KB-C02-02 Hard Gate: b3HazmatDisposalLogged must be true before resolving swollen Li-ion.',
    };
  }

  // Regression Hard Block: intake pass -> QA fail blocks ready_for_pickup / closed
  if (nextStage === 'ready_for_pickup' || nextStage === 'closed') {
    const hasRegression = ticket.issues.some((issue) =>
      issue.qualityChecks.some((qc) => qc.intakeBaseline === 'pass' && qc.qaOutcome === 'fail')
    );
    if (hasRegression && !ticket.qaSignoff?.managerExceptionNote) {
      return {
        ok: false,
        error: 'Regression Hard Block: intake-passing feature failed in QA. Send to Internal Rework.',
      };
    }
  }

  return { ok: true };
}

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in prototype mode
    }
  }, [state]);

  const selectedTicket = state.tickets.find((t) => t.id === state.selectedTicketId) ?? state.tickets[0];

  const setActiveModule = (activeModule: ModuleId) =>
    setState((prev) => ({ ...prev, activeModule }));

  const setLang = (lang: Lang) => setState((prev) => ({ ...prev, lang }));

  const setRole = (role: UserRole) => setState((prev) => ({ ...prev, role }));

  const setBranchId = (branchId: BranchId) => setState((prev) => ({ ...prev, branchId }));

  const setSelectedTicketId = (selectedTicketId: string) =>
    setState((prev) => ({ ...prev, selectedTicketId }));

  const updatePolicy = <K extends ContestingPolicyKey>(key: K, value: PolicyConfig[K]) => {
    setState((prev) => ({
      ...prev,
      policy: { ...prev.policy, [key]: value },
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'POLICY_UPDATE',
        key,
        `Updated policy ${key} -> ${String(value)}`
      ),
    }));
  };

  const resetDemoData = () => {
    const fresh = createDefaultState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  };

  const createIntakeTicket = (input: CreateIntakeInput): RepairTicket => {
    const nextNum = state.tickets.length + 1;
    const id = `TKT-2026-${String(nextNum).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const safetyHold = Boolean(input.swollenBattery || input.liquidIngress);
    const newTicket: RepairTicket = {
      id,
      branchId: state.branchId,
      stage: safetyHold ? 'triage_hold' : 'diagnosis',
      channel: 'walk_in',
      priority: input.swollenBattery ? 'urgent_walkin' : 'normal',
      createdAt: now,
      updatedAt: now,
      slaPaused: safetyHold,
      slaElapsedMinutes: 0,
      assignedTechId: 'tech-l2-andi',
      customer: {
        id: `CUST-${String(nextNum).padStart(3, '0')}`,
        name: input.customerName,
        phone: input.customerPhone,
        whatsapp: input.customerPhone.replace(/\D/g, ''),
        email: '',
      },
      device: {
        id: `DEV-${String(nextNum).padStart(3, '0')}`,
        brand: input.brand,
        model: input.model,
        imei1: input.imei1,
        serialNumber: `SN-${nextNum}000`,
        color: 'Black',
        storageGb: 128,
        marketValueIdr: 4000000,
        kemenperinRegistered: true,
      },
      custody: {
        cosmeticNotes: 'Walk-in intake baseline captured',
        lciTriggered: Boolean(input.liquidIngress),
        accessoriesLeft: [],
        photosCaptured: 6,
      },
      consent: {
        ownershipVerified: true,
        stolenCheckPassed: true,
        backupAcknowledged: true,
        wipeRiskAccepted: false,
        liquidRiskWaived: Boolean(input.liquidIngress),
        signatureName: input.customerName,
        signedAt: now,
      },
      safety: {
        swollenBattery: Boolean(input.swollenBattery),
        liquidIngress: Boolean(input.liquidIngress),
        heatGunProhibited: Boolean(input.swollenBattery),
        b3HazmatDisposalLogged: false,
        voltageInjectionCapped: Boolean(input.liquidIngress),
      },
      triage: {
        answers: {
          T01: input.liquidIngress ? 'yes' : 'no',
          T02: input.swollenBattery ? 'yes' : 'no',
          T03: safetyHold ? null : 'yes',
        },
        safetyHoldActive: safetyHold,
        lockHoldActive: false,
      },
      snapshot: {
        snapshotId: `SNAP-${String(nextNum).padStart(3, '0')}`,
        ontologyVersion: '2.1.0',
        policyVersion: '2026.11',
        capturedAt: now,
        batteryHealthPct: 85,
        deviceAccessMode: 'repair_mode',
        activationLock: 'none',
        eolState: null,
        technicallyViable: true,
        intakeChecklist: {
          display: 'pass',
          touch: 'pass',
          speaker: 'pass',
          mic: 'pass',
          charging: 'pass',
          biometrics: 'pass',
          camera: 'pass',
        },
        estimatedMinIdr: input.estimatedMinIdr ?? 350000,
        estimatedMaxIdr: input.estimatedMaxIdr ?? 750000,
        piiRedacted: false,
      },
      issues: [
        {
          id: `ISS-${String(nextNum).padStart(3, '0')}`,
          kbId: input.kbId ?? 'KB-C01-01',
          titleEn: input.symptomSummary,
          titleId: input.symptomSummary,
          symptomSummary: input.symptomSummary,
          requiredSkill: 'L2',
          faultModality: 'PrivativeFault',
          sopStepsCompleted: [],
          preflightDone: false,
          telemetry: [],
          repairActions: [],
          qualityChecks: [],
          reworkCount: 0,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      tickets: [newTicket, ...prev.tickets],
      selectedTicketId: newTicket.id,
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'TICKET_INTAKE',
        newTicket.id,
        `Created walk-in ticket ${newTicket.id} for ${input.brand} ${input.model}`
      ),
    }));
    return newTicket;
  };

  const updateTriageStep = (
    ticketId: string,
    stepId: string,
    answer: 'yes' | 'no'
  ): GateResult => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (!ticket) return { ok: false, error: 'Ticket not found' };

    if (
      stepId === 'T03' &&
      ticket.triage.safetyHoldActive &&
      state.policy.workflowEnforcement === 'hard_gates'
    ) {
      return {
        ok: false,
        error: 'SafetyHold active from T01/T02: T03 power-on/charging check is locked.',
      };
    }

    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        const answers = { ...t.triage.answers, [stepId]: answer };
        const safetyHoldActive =
          answers.T01 === 'yes' || answers.T02 === 'yes' ? true : t.triage.safetyHoldActive;
        const lockHoldActive = answers.T04 === 'yes' ? true : t.triage.lockHoldActive;
        return {
          ...t,
          stage: safetyHoldActive || lockHoldActive ? 'triage_hold' : t.stage,
          safety: {
            ...t.safety,
            liquidIngress: answers.T01 === 'yes' ? true : t.safety.liquidIngress,
            swollenBattery: answers.T02 === 'yes' ? true : t.safety.swollenBattery,
            heatGunProhibited: answers.T02 === 'yes' ? true : t.safety.heatGunProhibited,
          },
          triage: {
            answers,
            safetyHoldActive,
            lockHoldActive,
          },
          updatedAt: new Date().toISOString(),
        };
      }),
    }));

    return { ok: true };
  };

  const mitigateSafetyHold = (ticketId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          stage: t.triage.lockHoldActive ? 'triage_hold' : 'diagnosis',
          slaPaused: false,
          safety: {
            ...t.safety,
            b3HazmatDisposalLogged: t.safety.swollenBattery ? true : t.safety.b3HazmatDisposalLogged,
            mitigationNotes: notes,
          },
          triage: {
            ...t.triage,
            safetyHoldActive: false,
          },
          updatedAt: new Date().toISOString(),
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'SAFETY_HOLD_MITIGATED',
        ticketId,
        `Mitigated SafetyHold: ${notes}`
      ),
    }));
  };

  const verifyOwnershipLockGate = (
    ticketId: string,
    ownershipVerified: boolean,
    stolenCheckPassed: boolean
  ) => {
    const unlocked = ownershipVerified && stolenCheckPassed;
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          stage: unlocked && !t.triage.safetyHoldActive ? 'diagnosis' : 'triage_hold',
          slaPaused: !unlocked,
          consent: {
            ...t.consent,
            ownershipVerified,
            stolenCheckPassed,
          },
          triage: {
            ...t.triage,
            lockHoldActive: !unlocked,
          },
          snapshot: {
            ...t.snapshot,
            eolState: unlocked ? null : 'LegalDeath',
          },
          updatedAt: new Date().toISOString(),
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'LOCK_GATE_CHECK',
        ticketId,
        `Ownership=${ownershipVerified}, StolenCheck=${stolenCheckPassed}`
      ),
    }));
  };

  const addTelemetryReading = (
    ticketId: string,
    reading: Omit<DiagnosticTelemetry, 'id' | 'timestamp'>
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        const issues = t.issues.map((iss, idx) =>
          idx === 0
            ? {
                ...iss,
                telemetry: [
                  ...iss.telemetry,
                  { ...reading, id: `TEL-${Date.now()}`, timestamp: now },
                ],
              }
            : iss
        );
        return { ...t, issues, updatedAt: now };
      }),
    }));
  };

  const completePreflight = (ticketId: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              issues: t.issues.map((iss, idx) =>
                idx === 0 ? { ...iss, preflightDone: true } : iss
              ),
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  };

  const toggleSopStep = (ticketId: string, stepIndex: number) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          issues: t.issues.map((iss, idx) => {
            if (idx !== 0) return iss;
            const exists = iss.sopStepsCompleted.includes(stepIndex);
            return {
              ...iss,
              sopStepsCompleted: exists
                ? iss.sopStepsCompleted.filter((s) => s !== stepIndex)
                : [...iss.sopStepsCompleted, stepIndex],
            };
          }),
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const recordRepairAction = (
    ticketId: string,
    action: Omit<RepairAction, 'id' | 'timestamp'>
  ) => {
    const now = new Date().toISOString();
    const actionId = `ACT-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          issues: t.issues.map((iss, idx) => {
            if (idx !== 0) return iss;
            const newAction: RepairAction = {
              ...action,
              id: actionId,
              timestamp: now,
            };
            // Invalidate all prior QualityCheck items on this ServiceIssue
            const invalidatedChecks = iss.qualityChecks.map((qc) => ({
              ...qc,
              qaOutcome: 'unable_to_test' as const,
              blockReason: `Invalidated by new RepairAction (${actionId})`,
              invalidatedByActionId: actionId,
            }));
            return {
              ...iss,
              repairActions: [...iss.repairActions, newAction],
              qualityChecks: invalidatedChecks,
            };
          }),
          updatedAt: now,
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'REPAIR_ACTION',
        ticketId,
        `${action.description} (prior QA invalidated)`
      ),
    }));
  };

  const triggerDoaSwap = (ticketId: string, partInstanceId: string, defectReason: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const pi = prev.partInstances.find((p) => p.id === partInstanceId);
      const skuId = pi?.skuId ?? 'SKU-IP13-OLED';
      const sku = prev.skus.find((s) => s.id === skuId);
      const rmaId = `RMA-2026-${String(prev.vendorRmas.length + 12).padStart(3, '0')}`;
      return {
        ...prev,
        partInstances: prev.partInstances.map((p) =>
          p.id === partInstanceId ? { ...p, status: 'quarantined_doa' } : p
        ),
        vendorRmas: [
          ...prev.vendorRmas,
          {
            id: rmaId,
            supplierId: sku?.supplierId ?? 'SUP-JKT-01',
            skuId,
            partInstanceId,
            ticketId,
            reason: defectReason,
            status: 'Pending_Return',
            createdAt: now,
          },
        ],
        movements: [
          ...prev.movements,
          {
            id: `MOV-${Date.now()}`,
            timestamp: now,
            type: 'RETURN',
            skuId,
            partInstanceId,
            branchId: prev.branchId,
            qty: 1,
            ticketId,
            notes: `DOA Quarantine -> ${rmaId}: ${defectReason}`,
          },
        ],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.role,
          'DOA_VENDOR_RMA',
          ticketId,
          `Quarantined ${partInstanceId} -> ${rmaId}: ${defectReason}`
        ),
      };
    });
  };

  const recordShopBreakage = (
    ticketId: string,
    skuId: string,
    costIdr: number,
    notes: string
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      movements: [
        ...prev.movements,
        {
          id: `MOV-${Date.now()}`,
          timestamp: now,
          type: 'SHOP_DAMAGE',
          skuId,
          branchId: prev.branchId,
          qty: 1,
          ticketId,
          notes,
          costIdr,
        },
      ],
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'SHOP_DAMAGE',
        ticketId,
        `Recorded shop breakage (${skuId}): ${notes}`
      ),
    }));
  };

  const completeCalibration = (ticketId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          issues: t.issues.map((iss, idx) => {
            if (idx !== 0 || iss.repairActions.length === 0) return iss;
            const actions = [...iss.repairActions];
            const last = actions[actions.length - 1];
            actions[actions.length - 1] = {
              ...last,
              calibrationDone: true,
              calibrationNotes: notes,
            };
            return { ...iss, repairActions: actions };
          }),
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const createOrReviseQuotation = (ticketId: string, options: QuotationOption[]) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        const version = (t.quotation?.version ?? 0) + 1;
        return {
          ...t,
          stage: 'awaiting_approval',
          slaPaused: true,
          quotation: {
            version,
            createdAt: now,
            status: 'sent',
            options,
            diagnosticFeeIdr: 100000,
          },
          updatedAt: now,
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'QUOTATION_REVISED',
        ticketId,
        `Sent quotation with ${options.length} option(s)`
      ),
    }));
  };

  const approveQuotation = (ticketId: string, optionId: string, viaChannel: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId || !t.quotation) return t;
        return {
          ...t,
          stage: 'in_repair',
          slaPaused: false,
          quotation: {
            ...t.quotation,
            status: 'approved',
            selectedOptionId: optionId,
            approvedVia: viaChannel,
            approvedAt: now,
          },
          updatedAt: now,
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'QUOTATION_APPROVED',
        ticketId,
        `Approved option ${optionId} via ${viaChannel}`
      ),
    }));
  };

  const declineQuotation = (ticketId: string, feeIdr: number) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId || !t.quotation) return t;
        return {
          ...t,
          stage: 'ready_for_pickup',
          quotation: {
            ...t.quotation,
            status: 'declined',
            diagnosticFeeIdr: feeIdr,
          },
          updatedAt: now,
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'QUOTATION_DECLINED',
        ticketId,
        `Customer declined quote; diagnostic fee ${feeIdr} IDR`
      ),
    }));
  };

  const processPosCheckout = (
    ticketId: string,
    payments: PosPaymentSplit[]
  ): PosInvoice | null => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (!ticket) return null;
    const totalIdr = payments.reduce((sum, p) => sum + p.amountIdr, 0);
    const inv: PosInvoice = {
      id: `INV-2026-${String(state.invoices.length + 100).padStart(3, '0')}`,
      ticketId,
      branchId: ticket.branchId,
      items: [
        {
          label: ticket.issues[0]?.titleEn ?? 'Repair Service',
          qty: 1,
          unitPriceIdr: totalIdr,
        },
      ],
      totalIdr,
      payments,
      paidAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      invoices: [...prev.invoices, inv],
      tickets: prev.tickets.map((t) =>
        t.id === ticketId ? { ...t, posInvoiceId: inv.id, updatedAt: inv.paidAt } : t
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'POS_CHECKOUT',
        ticketId,
        `Processed invoice ${inv.id} for ${totalIdr} IDR`
      ),
    }));
    return inv;
  };

  const completeHandover = (ticketId: string, otpCode: string): GateResult => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (!ticket) return { ok: false, error: 'Ticket not found' };
    if (ticket.handoverOtp && otpCode.trim() !== ticket.handoverOtp) {
      return { ok: false, error: 'Invalid handover OTP code.' };
    }
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              stage: 'closed',
              handoverCompletedAt: now,
              snapshot: {
                ...t.snapshot,
                passcodeVaultToken: undefined,
              },
              updatedAt: now,
            }
          : t
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'HANDOVER_COMPLETED',
        ticketId,
        'Verified OTP handover & auto-purged passcode vault token.'
      ),
    }));
    return { ok: true };
  };

  const createWarrantyReturn = (priorTicketId: string, reason: string): RepairTicket | null => {
    const prior = state.tickets.find((t) => t.id === priorTicketId);
    if (!prior) return null;
    const nextNum = state.tickets.length + 1;
    const id = `TKT-2026-${String(nextNum).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const warrantyTicket: RepairTicket = {
      ...structuredClone(prior),
      id,
      stage: 'in_repair',
      priority: 'urgent_walkin',
      priorTicketId,
      isWarrantyClaim: true,
      createdAt: now,
      updatedAt: now,
      handoverCompletedAt: undefined,
      posInvoiceId: undefined,
      issues: [
        {
          id: `ISS-${String(nextNum).padStart(3, '0')}`,
          kbId: prior.issues[0]?.kbId ?? 'KB-C01-01',
          titleEn: `Warranty Return: ${reason}`,
          titleId: `Klaim Garansi: ${reason}`,
          symptomSummary: `Linked to ${priorTicketId}. Booked at Rp 0.`,
          requiredSkill: prior.issues[0]?.requiredSkill ?? 'L2',
          faultModality: 'PrivativeFault',
          sopStepsCompleted: [],
          preflightDone: true,
          telemetry: [],
          repairActions: [],
          qualityChecks: [],
          reworkCount: 0,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      tickets: [warrantyTicket, ...prev.tickets],
      selectedTicketId: id,
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'WARRANTY_RETURN_CREATED',
        id,
        `Created Rp 0 warranty return linked to ${priorTicketId}: ${reason}`
      ),
    }));
    return warrantyTicket;
  };

  const recordShiftCashUp = (countedCashIdr: number, notes: string): ShiftCashUp => {
    const cashSales = state.invoices
      .filter((i) => i.branchId === state.branchId)
      .flatMap((i) => i.payments)
      .filter((p) => p.method === 'cash')
      .reduce((s, p) => s + p.amountIdr, 0);
    const entry: ShiftCashUp = {
      id: `CASHUP-${Date.now()}`,
      branchId: state.branchId,
      cashierRole: state.role,
      expectedCashIdr: cashSales,
      countedCashIdr,
      varianceIdr: countedCashIdr - cashSales,
      notes,
      closedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      cashUps: [entry, ...prev.cashUps],
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'SHIFT_CASH_UP',
        entry.id,
        `Counted ${countedCashIdr} IDR (variance ${entry.varianceIdr} IDR)`
      ),
    }));
    return entry;
  };

  const setQualityCheckOutcome = (
    ticketId: string,
    checkKey: string,
    outcome: TestOutcome,
    blockReason?: string
  ) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          issues: t.issues.map((iss, idx) => {
            if (idx !== 0) return iss;
            return {
              ...iss,
              qualityChecks: iss.qualityChecks.map((qc) =>
                qc.key === checkKey
                  ? { ...qc, qaOutcome: outcome, blockReason, invalidatedByActionId: undefined }
                  : qc
              ),
            };
          }),
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const submitQaSignoff = (
    ticketId: string,
    tier: 'qc1' | 'qc2' | 'qc3',
    approver: string,
    exceptionNote?: string
  ): GateResult => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (!ticket) return { ok: false, error: 'Ticket not found' };

    if (state.policy.workflowEnforcement === 'hard_gates') {
      if (ticket.safety.swollenBattery && !ticket.safety.b3HazmatDisposalLogged) {
        return {
          ok: false,
          error: 'KB-C02-02 Hard Gate: b3HazmatDisposalLogged must be true before QA signoff.',
        };
      }
      const hasRegression = ticket.issues.some((iss) =>
        iss.qualityChecks.some((qc) => qc.intakeBaseline === 'pass' && qc.qaOutcome === 'fail')
      );
      if (hasRegression && !exceptionNote) {
        return {
          ok: false,
          error: 'Regression Hard Block: intake pass item failed in QA. Route to Internal Rework.',
        };
      }
    }

    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        const signoff = { ...(t.qaSignoff ?? {}) };
        if (tier === 'qc1') signoff.qc1By = approver;
        if (tier === 'qc2') signoff.qc2By = approver;
        if (tier === 'qc3') signoff.qc3By = approver;
        if (exceptionNote) signoff.managerExceptionNote = exceptionNote;
        return {
          ...t,
          stage: 'ready_for_pickup',
          qaSignoff: signoff,
          updatedAt: new Date().toISOString(),
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'QA_SIGNOFF',
        ticketId,
        `${tier.toUpperCase()} signed off by ${approver}`
      ),
    }));
    return { ok: true };
  };

  const sendToInternalRework = (
    ticketId: string,
    causeCode: ReworkCauseCode,
    notes: string
  ) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          stage: 'in_repair',
          issues: t.issues.map((iss, idx) =>
            idx === 0
              ? {
                  ...iss,
                  reworkCount: iss.reworkCount + 1,
                  lastReworkCause: causeCode,
                  lastReworkNotes: notes,
                }
              : iss
          ),
          updatedAt: new Date().toISOString(),
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'INTERNAL_REWORK',
        ticketId,
        `Routed to Internal Rework (${causeCode}): ${notes}`
      ),
    }));
  };

  const reservePart = (ticketId: string, skuId: string, qty: number): GateResult => {
    const sku = state.skus.find((s) => s.id === skuId);
    if (!sku) return { ok: false, error: 'SKU not found' };
    const onHand = sku.onHandByBranch[state.branchId] ?? 0;
    const reserved = sku.reservedByBranch[state.branchId] ?? 0;
    if (onHand - reserved < qty) {
      return { ok: false, error: 'Insufficient available stock for reservation.' };
    }
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      skus: prev.skus.map((s) =>
        s.id === skuId
          ? {
              ...s,
              reservedByBranch: {
                ...s.reservedByBranch,
                [prev.branchId]: (s.reservedByBranch[prev.branchId] ?? 0) + qty,
              },
            }
          : s
      ),
      reservations: [
        ...prev.reservations,
        {
          id: `RES-${Date.now()}`,
          ticketId,
          skuId,
          branchId: prev.branchId,
          qty,
          createdAt: now,
          active: true,
        },
      ],
      movements: [
        ...prev.movements,
        {
          id: `MOV-${Date.now()}`,
          timestamp: now,
          type: 'RESERVE',
          skuId,
          branchId: prev.branchId,
          qty,
          ticketId,
          notes: `Reserved ${qty}x ${skuId}`,
        },
      ],
    }));
    return { ok: true };
  };

  const consumePart = (ticketId: string, skuId: string, partInstanceId?: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      skus: prev.skus.map((s) =>
        s.id === skuId
          ? {
              ...s,
              onHandByBranch: {
                ...s.onHandByBranch,
                [prev.branchId]: Math.max(0, (s.onHandByBranch[prev.branchId] ?? 0) - 1),
              },
              reservedByBranch: {
                ...s.reservedByBranch,
                [prev.branchId]: Math.max(0, (s.reservedByBranch[prev.branchId] ?? 0) - 1),
              },
            }
          : s
      ),
      partInstances: partInstanceId
        ? prev.partInstances.map((pi) =>
            pi.id === partInstanceId
              ? { ...pi, status: 'installed', assignedTicketId: ticketId }
              : pi
          )
        : prev.partInstances,
      movements: [
        ...prev.movements,
        {
          id: `MOV-${Date.now()}`,
          timestamp: now,
          type: 'CONSUME',
          skuId,
          partInstanceId,
          branchId: prev.branchId,
          qty: 1,
          ticketId,
          notes: `Consumed ${skuId} on ${ticketId}`,
        },
      ],
    }));
  };

  const transferStock = (
    skuId: string,
    fromBranch: BranchId,
    toBranch: BranchId,
    qty: number
  ): GateResult => {
    const sku = state.skus.find((s) => s.id === skuId);
    if (!sku) return { ok: false, error: 'SKU not found' };
    const avail = (sku.onHandByBranch[fromBranch] ?? 0) - (sku.reservedByBranch[fromBranch] ?? 0);
    if (avail < qty) {
      return { ok: false, error: 'Insufficient available stock in source branch.' };
    }
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      skus: prev.skus.map((s) =>
        s.id === skuId
          ? {
              ...s,
              onHandByBranch: {
                ...s.onHandByBranch,
                [fromBranch]: (s.onHandByBranch[fromBranch] ?? 0) - qty,
                [toBranch]: (s.onHandByBranch[toBranch] ?? 0) + qty,
              },
            }
          : s
      ),
      movements: [
        ...prev.movements,
        {
          id: `MOV-${Date.now()}`,
          timestamp: now,
          type: 'TRANSFER',
          skuId,
          branchId: fromBranch,
          qty,
          notes: `Transferred ${qty}x from ${fromBranch} -> ${toBranch}`,
        },
      ],
    }));
    return { ok: true };
  };

  const createPurchaseOrder = (
    supplierId: string,
    branchId: BranchId,
    skuId: string,
    qty: number
  ): PurchaseOrder | null => {
    const sku = state.skus.find((s) => s.id === skuId);
    if (!sku) return null;
    const totalCostIdr = sku.unitCostIdr * qty;
    const depositRatio =
      state.policy.specialOrderDeposit === '100_percent'
        ? 1
        : state.policy.specialOrderDeposit === 'partial_50'
        ? 0.5
        : 0;
    const po: PurchaseOrder = {
      id: `PO-2026-${String(state.purchaseOrders.length + 42).padStart(3, '0')}`,
      supplierId,
      branchId,
      skuId,
      qty,
      totalCostIdr,
      status: 'ordered',
      createdAt: new Date().toISOString(),
      depositPaidIdr: Math.round(totalCostIdr * depositRatio),
    };
    setState((prev) => ({
      ...prev,
      purchaseOrders: [po, ...prev.purchaseOrders],
    }));
    return po;
  };

  const receiveGrn = (poId: string) => {
    const po = state.purchaseOrders.find((p) => p.id === poId);
    if (!po || po.status === 'received') return;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map((p) =>
        p.id === poId ? { ...p, status: 'received' } : p
      ),
      skus: prev.skus.map((s) =>
        s.id === po.skuId
          ? {
              ...s,
              onHandByBranch: {
                ...s.onHandByBranch,
                [po.branchId]: (s.onHandByBranch[po.branchId] ?? 0) + po.qty,
              },
            }
          : s
      ),
      movements: [
        ...prev.movements,
        {
          id: `MOV-${Date.now()}`,
          timestamp: now,
          type: 'RECEIPT',
          skuId: po.skuId,
          branchId: po.branchId,
          qty: po.qty,
          notes: `GRN received for ${po.id}`,
        },
      ],
    }));
  };

  const advanceVendorRma = (rmaId: string, nextStatus: VendorRma['status']) => {
    setState((prev) => ({
      ...prev,
      vendorRmas: prev.vendorRmas.map((r) => (r.id === rmaId ? { ...r, status: nextStatus } : r)),
    }));
  };

  const logTestJigUse = (jigId: string) => {
    setState((prev) => ({
      ...prev,
      testJigs: prev.testJigs.map((j) => {
        if (j.id !== jigId) return j;
        const useCount = j.useCount + 1;
        return { ...j, useCount, retired: useCount >= j.maxUses };
      }),
    }));
  };

  const harvestDonorPart = (
    donorId: string,
    icName: string,
    targetTicketId: string
  ): GateResult => {
    const donor = state.donorBoards.find((d) => d.id === donorId);
    const ic = donor?.icCrossMap.find((i) => i.icName === icName);
    if (!donor || !ic || !ic.available) {
      return { ok: false, error: 'Donor IC not available.' };
    }
    setState((prev) => ({
      ...prev,
      donorBoards: prev.donorBoards.map((d) =>
        d.id === donorId
          ? {
              ...d,
              icCrossMap: d.icCrossMap.map((item) =>
                item.icName === icName
                  ? { ...item, available: false, harvestedForTicketId: targetTicketId }
                  : item
              ),
            }
          : d
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'DONOR_IC_HARVEST',
        targetTicketId,
        `Harvested ${icName} from ${donorId} for ${targetTicketId}`
      ),
    }));
    return { ok: true };
  };

  const promoteTicketToKbClaim = (ticketId: string, summary: string): KbClaim => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    const claim: KbClaim = {
      id: `CLM-${String(state.kbClaims.length + 1).padStart(3, '0')}`,
      kbId: ticket?.issues[0]?.kbId ?? 'KB-C01-01',
      claimTextEn: summary,
      claimTextId: summary,
      evidenceCount: 1,
      positiveVotes: 1,
      totalVotes: 1,
      wilsonScore: 0.56,
      sourceTicketId: ticketId,
    };
    setState((prev) => ({
      ...prev,
      kbClaims: [claim, ...prev.kbClaims],
    }));
    return claim;
  };

  const sendChannelNotification = (
    ticketId: string,
    channel: NotificationOutboxItem['channel'],
    message: string
  ) => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    const item: NotificationOutboxItem = {
      id: `MSG-${Date.now()}`,
      ticketId,
      channel,
      recipient: ticket?.customer.whatsapp ?? ticket?.customer.phone ?? 'N/A',
      message,
      sentAt: new Date().toISOString(),
      status: 'sent',
    };
    setState((prev) => ({
      ...prev,
      outbox: [item, ...prev.outbox],
    }));
  };

  const updateChannelOrderStatus = (orderId: string, status: string) => {
    setState((prev) => ({
      ...prev,
      channelOrders: prev.channelOrders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
  };

  const eraseCustomerPiiDsr = (customerId: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.customer.id !== customerId
          ? t
          : {
              ...t,
              customer: {
                ...t.customer,
                name: `[REDACTED-${customerId}]`,
                phone: '08XX-XXXX-XXXX',
                whatsapp: 'REDACTED',
                email: 'redacted@uu-pdp.local',
                ktpLast4: undefined,
                anonymized: true,
              },
              snapshot: {
                ...t.snapshot,
                piiRedacted: true,
                passcodeVaultToken: undefined,
              },
            }
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'UU_PDP_DSR_ERASURE',
        customerId,
        `Anonymized PII for ${customerId} under UU PDP No. 27/2022; statutory ledgers preserved.`
      ),
    }));
  };

  const queueOfflineAction = (label: string, payload: Record<string, unknown>) => {
    setState((prev) => ({
      ...prev,
      offlineQueue: [
        ...prev.offlineQueue,
        {
          id: `OFF-${Date.now()}`,
          createdAt: new Date().toISOString(),
          label,
          payload,
          status: 'queued',
        },
      ],
    }));
  };

  const syncOfflineQueue = () => {
    setState((prev) => ({
      ...prev,
      offlineQueue: prev.offlineQueue.map((item, idx) =>
        item.status === 'queued'
          ? idx === 0 && String(item.label).toLowerCase().includes('reserve')
            ? { ...item, status: 'conflict', conflictReason: 'Server-authoritative stock already reserved.' }
            : { ...item, status: 'synced' }
          : item
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'OFFLINE_QUEUE_SYNC',
        'PWA-SYNC',
        `Synchronized ${prev.offlineQueue.filter((q) => q.status === 'queued').length} offline item(s).`
      ),
    }));
  };

  const verifyAuditChain = (): AuditChainVerification => {
    let expectedPrev = 'GENESIS-BUDI-REPAIR-2026';
    for (let i = 0; i < state.auditLogs.length; i++) {
      const entry = state.auditLogs[i];
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, checkedCount: i + 1, brokenIndex: i };
      }
      const recomputed = computeAuditHash(
        entry.prevHash,
        entry.seq,
        entry.timestamp,
        entry.actorRole,
        entry.action,
        entry.targetId,
        entry.summary
      );
      if (recomputed !== entry.hash) {
        return { valid: false, checkedCount: i + 1, brokenIndex: i };
      }
      expectedPrev = entry.hash;
    }
    return { valid: true, checkedCount: state.auditLogs.length };
  };

  const moveTicketStage = (ticketId: string, nextStage: TicketStage): GateResult => {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (!ticket) return { ok: false, error: 'Ticket not found' };
    const gate = checkStageGate(ticket, nextStage, state.policy);
    if (!gate.ok) return gate;

    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId ? { ...t, stage: nextStage, updatedAt: new Date().toISOString() } : t
      ),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.role,
        'STAGE_TRANSITION',
        ticketId,
        `Moved ${ticketId} ${ticket.stage} -> ${nextStage}`
      ),
    }));
    return { ok: true };
  };

  const value: ShopStoreContextValue = {
    ...state,
    branches: INITIAL_BRANCHES,
    selectedTicket,
    setActiveModule,
    setLang,
    setRole,
    setBranchId,
    setSelectedTicketId,
    updatePolicy,
    resetDemoData,
    createIntakeTicket,
    updateTriageStep,
    mitigateSafetyHold,
    verifyOwnershipLockGate,
    addTelemetryReading,
    completePreflight,
    toggleSopStep,
    recordRepairAction,
    triggerDoaSwap,
    recordShopBreakage,
    completeCalibration,
    createOrReviseQuotation,
    approveQuotation,
    declineQuotation,
    processPosCheckout,
    completeHandover,
    createWarrantyReturn,
    recordShiftCashUp,
    setQualityCheckOutcome,
    submitQaSignoff,
    sendToInternalRework,
    reservePart,
    consumePart,
    transferStock,
    createPurchaseOrder,
    receiveGrn,
    advanceVendorRma,
    logTestJigUse,
    harvestDonorPart,
    promoteTicketToKbClaim,
    sendChannelNotification,
    updateChannelOrderStatus,
    eraseCustomerPiiDsr,
    queueOfflineAction,
    syncOfflineQueue,
    verifyAuditChain,
    moveTicketStage,
  };

  return <ShopStoreContext.Provider value={value}>{children}</ShopStoreContext.Provider>;
};

export function useShopStore(): ShopStoreContextValue {
  const ctx = useContext(ShopStoreContext);
  if (!ctx) {
    throw new Error('useShopStore must be used within a ShopProvider');
  }
  return ctx;
}
