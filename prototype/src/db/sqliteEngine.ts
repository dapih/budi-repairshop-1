import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import type {
  ApprovalRequest,
  AuditLogEntry,
  AuthSession,
  BranchId,
  ChannelOrder,
  ConsentGate,
  CustodyBaseline,
  Customer,
  DeviceRecord,
  DonorBoard,
  KbClaim,
  NotificationOutboxItem,
  OfflineQueueItem,
  PartInstance,
  PolicyConfig,
  PosInvoice,
  PurchaseOrder,
  QualityCheckItem,
  Quotation,
  QuotationOption,
  RepairTicket,
  SafetyHazardObservation,
  ServiceIssue,
  ShiftCashUp,
  ShopBranch,
  StockMovement,
  StockOpnameRecord,
  StockReservation,
  StockSku,
  Supplier,
  TestJig,
  TestOutcome,
  TriageState,
  UserAccount,
  UserRole,
  VendorRma,
  VisitSnapshot,
} from '../types/domain';
import { SQLITE_DDL, SQLITE_TABLE_NAMES } from './schema';

export interface SqliteStatePayload {
  branches: ShopBranch[];
  users: UserAccount[];
  sessions?: AuthSession[];
  policy: PolicyConfig;
  tickets: RepairTicket[];
  skus: StockSku[];
  partInstances: PartInstance[];
  movements: StockMovement[];
  reservations?: StockReservation[];
  stockOpnames: StockOpnameRecord[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  vendorRmas: VendorRma[];
  donorBoards: DonorBoard[];
  testJigs: TestJig[];
  kbClaims: KbClaim[];
  channelOrders: ChannelOrder[];
  outbox?: NotificationOutboxItem[];
  offlineQueue?: OfflineQueueItem[];
  invoices: PosInvoice[];
  cashUps: ShiftCashUp[];
  auditLogs: AuditLogEntry[];
  approvalRequests: ApprovalRequest[];
}

export interface TableSummary {
  table: string;
  count: number;
}

export interface SqlQueryResult {
  columns: string[];
  rows: (string | number | null)[][];
  elapsedMs: number;
  error?: string;
}

const IDB_NAME = 'budi-repair-sqlite-v2';
const IDB_STORE = 'db';
const IDB_KEY = 'main';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      const isVitest =
        typeof process !== 'undefined' &&
        Boolean(process.env?.VITEST || process.env?.NODE_ENV === 'test');
      if (isVitest) {
        const fsMod = await import(/* @vite-ignore */ 'node:fs');
        const pathMod = await import(/* @vite-ignore */ 'node:path');
        const wasmPath = pathMod.resolve(process.cwd(), 'public', 'sql-wasm.wasm');
        const buf = fsMod.readFileSync(wasmPath);
        const wasmBinary = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        return initSqlJs({ wasmBinary });
      }
      const baseUrl = import.meta.env?.BASE_URL ?? './';
      const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
      return initSqlJs({
        locateFile: () => `${normalizedBase}sql-wasm.wasm`,
      });
    })();
  }
  return sqlJsPromise;
}

function readIdbBytes(): Promise<Uint8Array | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readonly');
        const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
        getReq.onsuccess = () => {
          const val = getReq.result;
          resolve(val instanceof Uint8Array ? val : null);
        };
        getReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIdbBytes(bytes: Uint8Array): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(bytes, IDB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function ensureOptionalColumns(db: Database): void {
  try {
    db.exec('ALTER TABLE stock_reservations ADD COLUMN active INTEGER NOT NULL DEFAULT 1;');
  } catch {
    // Column already exists
  }
  try {
    db.exec('ALTER TABLE offline_sync_queue ADD COLUMN payload_json TEXT;');
  } catch {
    // Column already exists
  }
}

function queryRows(db: Database, sql: string): Record<string, string | number | null>[] {
  try {
    const res = db.exec(sql);
    if (!res || res.length === 0) return [];
    const { columns, values } = res[0];
    return values.map((row) => {
      const obj: Record<string, string | number | null> = {};
      for (let i = 0; i < columns.length; i++) {
        const val = row[i];
        obj[columns[i]] = val instanceof Uint8Array ? null : val;
      }
      return obj;
    });
  } catch {
    return [];
  }
}

function safeJsonParse<T>(raw: string | number | null | undefined, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writePayloadIntoDb(db: Database, payload: SqliteStatePayload): void {
  db.exec(SQLITE_DDL);
  ensureOptionalColumns(db);
  db.exec('BEGIN TRANSACTION;');
  try {
    for (const t of SQLITE_TABLE_NAMES) {
      db.exec(`DELETE FROM ${t};`);
    }

    const insBranch = db.prepare(
      'INSERT INTO branches (id, name, city, tier, address, phone) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const b of payload.branches) {
      insBranch.run([b.id, b.name, b.city, b.tier, b.address, b.phone]);
    }
    insBranch.free();

    const insUser = db.prepare(
      'INSERT INTO users (id, username, display_name, email, role, branch_ids_json, active, password_hash, salt, linked_customer_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const u of payload.users) {
      insUser.run([
        u.id,
        u.username,
        u.displayName,
        u.email,
        u.role,
        JSON.stringify(u.branchIds),
        u.active ? 1 : 0,
        u.passwordHash,
        u.salt,
        u.linkedCustomerId ?? null,
        u.createdAt,
      ]);
    }
    insUser.free();

    if (payload.sessions && payload.sessions.length > 0) {
      const insSession = db.prepare(
        'INSERT INTO sessions (token, user_id, role, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
      );
      for (const s of payload.sessions) {
        insSession.run([s.token, s.userId, s.role, s.createdAt, s.expiresAt]);
      }
      insSession.free();
    }

    const insPolicy = db.prepare('INSERT INTO policies (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(payload.policy)) {
      insPolicy.run([k, String(v)]);
    }
    insPolicy.free();

    const seenCustomers = new Set<string>();
    const seenDevices = new Set<string>();
    const insCust = db.prepare(
      'INSERT INTO customers (id, name, phone, whatsapp, email, ktp_last4, anonymized, b2b_org) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const insDev = db.prepare(
      'INSERT INTO devices (id, brand, model, imei1, imei2, serial_number, color, storage_gb, market_value_idr, kemenperin_registered) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const insTicket = db.prepare(
      `INSERT INTO tickets (
        id, branch_id, stage, channel, priority, created_at, updated_at,
        sla_paused, sla_elapsed_minutes, assigned_tech_id, prior_ticket_id, is_warranty_claim,
        customer_id, device_id, custody_json, consent_json, safety_json, triage_json,
        snapshot_json, issues_json, qa_signoff_json, pos_invoice_id, handover_otp,
        handover_completed_at, archived_at, archive_reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insQuote = db.prepare(
      `INSERT INTO quotations (
        ticket_id, version, created_at, status, options_json, selected_option_id,
        approved_via, approved_at, pre_approved_ceiling_idr, diagnostic_fee_idr
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insQc = db.prepare(
      `INSERT INTO quality_checks (
        id, ticket_id, issue_id, check_key, label_en, label_id,
        intake_baseline, qa_outcome, block_reason, invalidated_by_action_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const t of payload.tickets) {
      if (!seenCustomers.has(t.customer.id)) {
        seenCustomers.add(t.customer.id);
        insCust.run([
          t.customer.id,
          t.customer.name,
          t.customer.phone,
          t.customer.whatsapp,
          t.customer.email,
          t.customer.ktpLast4 ?? null,
          t.customer.anonymized ? 1 : 0,
          t.customer.b2bOrg ?? null,
        ]);
      }
      if (!seenDevices.has(t.device.id)) {
        seenDevices.add(t.device.id);
        insDev.run([
          t.device.id,
          t.device.brand,
          t.device.model,
          t.device.imei1,
          t.device.imei2 ?? null,
          t.device.serialNumber,
          t.device.color,
          t.device.storageGb,
          t.device.marketValueIdr,
          t.device.kemenperinRegistered ? 1 : 0,
        ]);
      }
      insTicket.run([
        t.id,
        t.branchId,
        t.stage,
        t.channel,
        t.priority,
        t.createdAt,
        t.updatedAt,
        t.slaPaused ? 1 : 0,
        t.slaElapsedMinutes,
        t.assignedTechId,
        t.priorTicketId ?? null,
        t.isWarrantyClaim ? 1 : 0,
        t.customer.id,
        t.device.id,
        JSON.stringify(t.custody),
        JSON.stringify(t.consent),
        JSON.stringify(t.safety),
        JSON.stringify(t.triage),
        JSON.stringify(t.snapshot),
        JSON.stringify(t.issues),
        t.qaSignoff ? JSON.stringify(t.qaSignoff) : null,
        t.posInvoiceId ?? null,
        t.handoverOtp ?? null,
        t.handoverCompletedAt ?? null,
        t.archivedAt ?? null,
        t.archiveReason ?? null,
      ]);

      if (t.quotation) {
        insQuote.run([
          t.id,
          t.quotation.version,
          t.quotation.createdAt,
          t.quotation.status,
          JSON.stringify(t.quotation.options),
          t.quotation.selectedOptionId ?? null,
          t.quotation.approvedVia ?? null,
          t.quotation.approvedAt ?? null,
          t.quotation.preApprovedCeilingIdr ?? null,
          t.quotation.diagnosticFeeIdr,
        ]);
      }

      for (const issue of t.issues) {
        for (const qc of issue.qualityChecks) {
          insQc.run([
            `${t.id}:${issue.id}:${qc.key}`,
            t.id,
            issue.id,
            qc.key,
            qc.labelEn,
            qc.labelId,
            qc.intakeBaseline,
            qc.qaOutcome,
            qc.blockReason ?? null,
            qc.invalidatedByActionId ?? null,
          ]);
        }
      }
    }
    insCust.free();
    insDev.free();
    insTicket.free();
    insQuote.free();
    insQc.free();

    const insSku = db.prepare(
      'INSERT INTO stock_skus (id, name, category, compatible_models_json, part_grade, unit_cost_idr, retail_price_idr, on_hand_json, reserved_json, reorder_point, supplier_id, archived_at, archive_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const s of payload.skus) {
      insSku.run([
        s.id,
        s.name,
        s.category,
        JSON.stringify(s.compatibleModels),
        s.partGrade,
        s.unitCostIdr,
        s.retailPriceIdr,
        JSON.stringify(s.onHandByBranch),
        JSON.stringify(s.reservedByBranch),
        s.reorderPoint,
        s.supplierId,
        s.archivedAt ?? null,
        s.archiveReason ?? null,
      ]);
    }
    insSku.free();

    const insPi = db.prepare(
      'INSERT INTO part_instances (id, sku_id, branch_id, serial_code, part_grade, status, assigned_ticket_id, pairing_required, paired_ok) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const pi of payload.partInstances) {
      insPi.run([
        pi.id,
        pi.skuId,
        pi.branchId,
        pi.serialCode,
        pi.partGrade,
        pi.status,
        pi.assignedTicketId ?? null,
        pi.pairingRequired ? 1 : 0,
        pi.pairedOk ? 1 : 0,
      ]);
    }
    insPi.free();

    const insMov = db.prepare(
      'INSERT INTO stock_movements (id, timestamp, type, sku_id, part_instance_id, branch_id, qty, ticket_id, notes, cost_idr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const m of payload.movements) {
      insMov.run([
        m.id,
        m.timestamp,
        m.type,
        m.skuId,
        m.partInstanceId ?? null,
        m.branchId,
        m.qty,
        m.ticketId ?? null,
        m.notes,
        m.costIdr ?? null,
      ]);
    }
    insMov.free();

    const insRes = db.prepare(
      'INSERT INTO stock_reservations (id, sku_id, part_instance_id, branch_id, ticket_id, qty, created_at, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const r of payload.reservations ?? []) {
      insRes.run([
        r.id,
        r.skuId,
        null,
        r.branchId,
        r.ticketId,
        r.qty,
        r.createdAt,
        r.active ? 1 : 0,
      ]);
    }
    insRes.free();

    const insOp = db.prepare(
      'INSERT INTO stock_opnames (id, branch_id, sku_id, system_qty, counted_qty, variance_qty, reason, status, submitted_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const op of payload.stockOpnames) {
      insOp.run([
        op.id,
        op.branchId,
        op.skuId,
        op.systemQty,
        op.countedQty,
        op.varianceQty,
        op.reason,
        op.status,
        op.submittedBy,
        op.createdAt,
      ]);
    }
    insOp.free();

    const insSup = db.prepare(
      'INSERT INTO suppliers (id, name, city, lead_time_days, defect_rate_pct, rating, archived_at, archive_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const sup of payload.suppliers) {
      insSup.run([
        sup.id,
        sup.name,
        sup.city,
        sup.leadTimeDays,
        sup.defectRatePct,
        sup.rating,
        sup.archivedAt ?? null,
        sup.archiveReason ?? null,
      ]);
    }
    insSup.free();

    const insPo = db.prepare(
      'INSERT INTO purchase_orders (id, supplier_id, branch_id, sku_id, qty, total_cost_idr, status, created_at, deposit_paid_idr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const po of payload.purchaseOrders) {
      insPo.run([
        po.id,
        po.supplierId,
        po.branchId,
        po.skuId,
        po.qty,
        po.totalCostIdr,
        po.status,
        po.createdAt,
        po.depositPaidIdr,
      ]);
    }
    insPo.free();

    const insRma = db.prepare(
      'INSERT INTO vendor_rmas (id, supplier_id, sku_id, part_instance_id, ticket_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const r of payload.vendorRmas) {
      insRma.run([
        r.id,
        r.supplierId,
        r.skuId,
        r.partInstanceId ?? null,
        r.ticketId ?? null,
        r.reason,
        r.status,
        r.createdAt,
      ]);
    }
    insRma.free();

    const insDonor = db.prepare(
      'INSERT INTO donor_boards (id, model, branch_id, condition_note, ic_cross_map_json) VALUES (?, ?, ?, ?, ?)'
    );
    for (const d of payload.donorBoards) {
      insDonor.run([d.id, d.model, d.branchId, d.conditionNote, JSON.stringify(d.icCrossMap)]);
    }
    insDonor.free();

    const insJig = db.prepare(
      'INSERT INTO test_jigs (id, name, compatible_models_json, branch_id, use_count, max_uses, retired) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const j of payload.testJigs) {
      insJig.run([
        j.id,
        j.name,
        JSON.stringify(j.compatibleModels),
        j.branchId,
        j.useCount,
        j.maxUses,
        j.retired ? 1 : 0,
      ]);
    }
    insJig.free();

    const insClaim = db.prepare(
      'INSERT INTO kb_claims (id, kb_id, claim_text_en, claim_text_id, evidence_count, positive_votes, total_votes, wilson_score, source_ticket_id, approval_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const c of payload.kbClaims) {
      insClaim.run([
        c.id,
        c.kbId,
        c.claimTextEn,
        c.claimTextId,
        c.evidenceCount,
        c.positiveVotes,
        c.totalVotes,
        c.wilsonScore,
        c.sourceTicketId ?? null,
        c.approvalStatus ?? 'approved',
      ]);
    }
    insClaim.free();

    const insChan = db.prepare(
      'INSERT INTO channel_orders (id, type, reference_code, title, status, branch_id, linked_ticket_id, meta_json, archived_at, archive_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const ch of payload.channelOrders) {
      insChan.run([
        ch.id,
        ch.type,
        ch.referenceCode,
        ch.title,
        ch.status,
        ch.branchId,
        ch.linkedTicketId ?? null,
        JSON.stringify(ch.meta),
        ch.archivedAt ?? null,
        ch.archiveReason ?? null,
      ]);
    }
    insChan.free();

    const insOutbox = db.prepare(
      'INSERT INTO notification_outbox (id, ticket_id, channel, recipient, message, timestamp, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const msg of payload.outbox ?? []) {
      insOutbox.run([
        msg.id,
        msg.ticketId,
        msg.channel,
        msg.recipient,
        msg.message,
        msg.sentAt,
        msg.status,
      ]);
    }
    insOutbox.free();

    const insOff = db.prepare(
      'INSERT INTO offline_sync_queue (id, action, target_id, timestamp, status, conflict_reason, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const q of payload.offlineQueue ?? []) {
      const targetId =
        typeof q.payload?.ticketId === 'string'
          ? q.payload.ticketId
          : typeof q.payload?.targetId === 'string'
            ? q.payload.targetId
            : q.id;
      insOff.run([
        q.id,
        q.label,
        targetId,
        q.createdAt,
        q.status,
        q.conflictReason ?? null,
        JSON.stringify(q.payload ?? {}),
      ]);
    }
    insOff.free();

    const insInv = db.prepare(
      'INSERT INTO pos_invoices (id, ticket_id, branch_id, items_json, total_idr, payments_json, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const inv of payload.invoices) {
      insInv.run([
        inv.id,
        inv.ticketId,
        inv.branchId,
        JSON.stringify(inv.items),
        inv.totalIdr,
        JSON.stringify(inv.payments),
        inv.paidAt,
      ]);
    }
    insInv.free();

    const insCu = db.prepare(
      'INSERT INTO shift_cashups (id, branch_id, cashier_role, expected_cash_idr, counted_cash_idr, variance_idr, notes, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const cu of payload.cashUps) {
      insCu.run([
        cu.id,
        cu.branchId,
        cu.cashierRole,
        cu.expectedCashIdr,
        cu.countedCashIdr,
        cu.varianceIdr,
        cu.notes,
        cu.closedAt,
      ]);
    }
    insCu.free();

    const insAud = db.prepare(
      'INSERT INTO audit_logs (id, seq, timestamp, actor_role, action, target_id, summary, prev_hash, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const a of payload.auditLogs) {
      insAud.run([
        a.id,
        a.seq,
        a.timestamp,
        a.actorRole,
        a.action,
        a.targetId,
        a.summary,
        a.prevHash,
        a.hash,
      ]);
    }
    insAud.free();

    const insAppr = db.prepare(
      'INSERT INTO approval_requests (id, kind, target_id, title, requested_by_role, requested_by_name, approver_roles_json, status, amount_idr, notes, decision_reason, decided_by, decided_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const ap of payload.approvalRequests) {
      insAppr.run([
        ap.id,
        ap.kind,
        ap.targetId,
        ap.title,
        ap.requestedByRole,
        ap.requestedByName,
        JSON.stringify(ap.approverRoles),
        ap.status,
        ap.amountIdr ?? null,
        ap.notes,
        ap.decisionReason ?? null,
        ap.decidedBy ?? null,
        ap.decidedAt ?? null,
        ap.createdAt,
      ]);
    }
    insAppr.free();

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export async function initSqliteDb(
  getSeedPayload: () => SqliteStatePayload
): Promise<{ db: Database; fromStorage: boolean }> {
  const SQL = await getSqlJs();
  const savedBytes = await readIdbBytes();
  if (savedBytes && savedBytes.length > 0) {
    try {
      const db = new SQL.Database(savedBytes);
      db.exec(SQLITE_DDL);
      dbInstance = db;
      return { db, fromStorage: true };
    } catch {
      // Fallback to fresh seed if persisted bytes were corrupted
    }
  }
  const db = new SQL.Database();
  writePayloadIntoDb(db, getSeedPayload());
  dbInstance = db;
  await writeIdbBytes(db.export());
  return { db, fromStorage: false };
}

export function flushStateToSqliteSync(payload: SqliteStatePayload): void {
  if (!dbInstance) return;
  writePayloadIntoDb(dbInstance, payload);
}

export async function syncStateToSqlite(payload: SqliteStatePayload): Promise<void> {
  if (!dbInstance) {
    const SQL = await getSqlJs();
    dbInstance = new SQL.Database();
  }
  writePayloadIntoDb(dbInstance, payload);
  await writeIdbBytes(dbInstance.export());
}

export async function resetSqliteDatabase(getSeedPayload: () => SqliteStatePayload): Promise<void> {
  const SQL = await getSqlJs();
  if (dbInstance) {
    dbInstance.close();
  }
  const db = new SQL.Database();
  writePayloadIntoDb(db, getSeedPayload());
  dbInstance = db;
  await writeIdbBytes(db.export());
}

export function getTableSummaries(): TableSummary[] {
  if (!dbInstance) return [];
  const summaries: TableSummary[] = [];
  for (const table of SQLITE_TABLE_NAMES) {
    try {
      const res = dbInstance.exec(`SELECT COUNT(*) AS cnt FROM ${table};`);
      const val = res[0]?.values?.[0]?.[0];
      summaries.push({ table, count: typeof val === 'number' ? val : 0 });
    } catch {
      summaries.push({ table, count: 0 });
    }
  }
  return summaries;
}

export function runReadOnlyQuery(rawSql: string): SqlQueryResult {
  const started = performance.now();
  const trimmed = rawSql.trim();
  if (!trimmed) {
    return { columns: [], rows: [], elapsedMs: 0, error: 'Query cannot be empty.' };
  }
  const upper = trimmed.toUpperCase();
  const isAllowedPrefix =
    upper.startsWith('SELECT') || upper.startsWith('PRAGMA') || upper.startsWith('EXPLAIN') || upper.startsWith('WITH');
  const forbiddenKeywords = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|VACUUM)\b/i;

  if (!isAllowedPrefix || forbiddenKeywords.test(trimmed)) {
    return {
      columns: [],
      rows: [],
      elapsedMs: Math.round(performance.now() - started),
      error: 'Read-only guard: only SELECT, WITH, PRAGMA, and EXPLAIN statements are permitted.',
    };
  }
  if (!dbInstance) {
    return {
      columns: [],
      rows: [],
      elapsedMs: Math.round(performance.now() - started),
      error: 'SQLite engine is not initialized yet.',
    };
  }

  try {
    const results = dbInstance.exec(trimmed);
    if (!results || results.length === 0) {
      return { columns: [], rows: [], elapsedMs: Math.round(performance.now() - started) };
    }
    const first = results[0];
    return {
      columns: first.columns,
      rows: first.values.map((r) => r.map((v) => (v instanceof Uint8Array ? `<BLOB ${v.length}B>` : v))),
      elapsedMs: Math.round(performance.now() - started),
    };
  } catch (err) {
    return {
      columns: [],
      rows: [],
      elapsedMs: Math.round(performance.now() - started),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function readStateFromSqlite(): Partial<SqliteStatePayload> | null {
  if (!dbInstance) return null;
  const db = dbInstance;

  const branches: ShopBranch[] = queryRows(
    db,
    'SELECT id, name, city, tier, address, phone FROM branches;'
  ).map((r) => ({
    id: String(r.id) as BranchId,
    name: String(r.name),
    city: String(r.city),
    tier: String(r.tier),
    address: String(r.address),
    phone: String(r.phone),
  }));

  const users: UserAccount[] = queryRows(
    db,
    'SELECT id, username, display_name, email, role, branch_ids_json, active, password_hash, salt, linked_customer_id, created_at FROM users;'
  ).map((r) => ({
    id: String(r.id),
    username: String(r.username),
    displayName: String(r.display_name),
    email: String(r.email),
    role: String(r.role) as UserRole,
    branchIds: safeJsonParse<BranchId[]>(r.branch_ids_json, ['jkt-pusat']),
    active: Boolean(r.active),
    passwordHash: String(r.password_hash),
    salt: String(r.salt),
    linkedCustomerId: r.linked_customer_id != null ? String(r.linked_customer_id) : undefined,
    createdAt: String(r.created_at),
  }));

  const sessions: AuthSession[] = queryRows(
    db,
    'SELECT token, user_id, role, created_at, expires_at FROM sessions;'
  ).map((r) => ({
    token: String(r.token),
    userId: String(r.user_id),
    role: String(r.role) as UserRole,
    createdAt: String(r.created_at),
    expiresAt: String(r.expires_at),
  }));

  const policyRows = queryRows(db, 'SELECT key, value FROM policies;');
  let policy: PolicyConfig | undefined;
  if (policyRows.length > 0) {
    const rec: Record<string, string> = {};
    for (const r of policyRows) {
      rec[String(r.key)] = String(r.value);
    }
    policy = rec as unknown as PolicyConfig;
  }

  const customerMap = new Map<string, Customer>();
  for (const r of queryRows(
    db,
    'SELECT id, name, phone, whatsapp, email, ktp_last4, anonymized, b2b_org FROM customers;'
  )) {
    const cust: Customer = {
      id: String(r.id),
      name: String(r.name),
      phone: String(r.phone),
      whatsapp: String(r.whatsapp),
      email: String(r.email),
      ktpLast4: r.ktp_last4 != null ? String(r.ktp_last4) : undefined,
      anonymized: Boolean(r.anonymized),
      b2bOrg: r.b2b_org != null ? String(r.b2b_org) : undefined,
    };
    customerMap.set(cust.id, cust);
  }

  const deviceMap = new Map<string, DeviceRecord>();
  for (const r of queryRows(
    db,
    'SELECT id, brand, model, imei1, imei2, serial_number, color, storage_gb, market_value_idr, kemenperin_registered FROM devices;'
  )) {
    const dev: DeviceRecord = {
      id: String(r.id),
      brand: String(r.brand),
      model: String(r.model),
      imei1: String(r.imei1),
      imei2: r.imei2 != null ? String(r.imei2) : undefined,
      serialNumber: String(r.serial_number),
      color: String(r.color),
      storageGb: Number(r.storage_gb),
      marketValueIdr: Number(r.market_value_idr),
      kemenperinRegistered: Boolean(r.kemenperin_registered),
    };
    deviceMap.set(dev.id, dev);
  }

  const quotationMap = new Map<string, Quotation>();
  for (const r of queryRows(
    db,
    'SELECT ticket_id, version, created_at, status, options_json, selected_option_id, approved_via, approved_at, pre_approved_ceiling_idr, diagnostic_fee_idr FROM quotations;'
  )) {
    quotationMap.set(String(r.ticket_id), {
      version: Number(r.version),
      createdAt: String(r.created_at),
      status: String(r.status) as Quotation['status'],
      options: safeJsonParse<QuotationOption[]>(r.options_json, []),
      selectedOptionId: r.selected_option_id != null ? String(r.selected_option_id) : undefined,
      approvedVia: r.approved_via != null ? String(r.approved_via) : undefined,
      approvedAt: r.approved_at != null ? String(r.approved_at) : undefined,
      preApprovedCeilingIdr:
        r.pre_approved_ceiling_idr != null ? Number(r.pre_approved_ceiling_idr) : undefined,
      diagnosticFeeIdr: Number(r.diagnostic_fee_idr ?? 0),
    });
  }

  const qcMap = new Map<string, QualityCheckItem[]>();
  for (const r of queryRows(
    db,
    'SELECT ticket_id, issue_id, check_key, label_en, label_id, intake_baseline, qa_outcome, block_reason, invalidated_by_action_id FROM quality_checks;'
  )) {
    const compositeKey = `${String(r.ticket_id)}:${String(r.issue_id)}`;
    const list = qcMap.get(compositeKey) ?? [];
    list.push({
      key: String(r.check_key),
      labelEn: String(r.label_en),
      labelId: String(r.label_id),
      intakeBaseline: String(r.intake_baseline) as TestOutcome,
      qaOutcome: String(r.qa_outcome) as TestOutcome,
      blockReason: r.block_reason != null ? String(r.block_reason) : undefined,
      invalidatedByActionId:
        r.invalidated_by_action_id != null ? String(r.invalidated_by_action_id) : undefined,
    });
    qcMap.set(compositeKey, list);
  }

  const tickets: RepairTicket[] = queryRows(
    db,
    `SELECT
      id, branch_id, stage, channel, priority, created_at, updated_at,
      sla_paused, sla_elapsed_minutes, assigned_tech_id, prior_ticket_id, is_warranty_claim,
      customer_id, device_id, custody_json, consent_json, safety_json, triage_json,
      snapshot_json, issues_json, qa_signoff_json, pos_invoice_id, handover_otp,
      handover_completed_at, archived_at, archive_reason
    FROM tickets;`
  ).map((r) => {
    const ticketId = String(r.id);
    const customerId = String(r.customer_id);
    const deviceId = String(r.device_id);
    const rawIssues = safeJsonParse<ServiceIssue[]>(r.issues_json, []);
    const issues = rawIssues.map((iss) => {
      const normalizedChecks = qcMap.get(`${ticketId}:${iss.id}`);
      return normalizedChecks ? { ...iss, qualityChecks: normalizedChecks } : iss;
    });

    const customer: Customer = customerMap.get(customerId) ?? {
      id: customerId,
      name: 'Unknown Customer',
      phone: '',
      whatsapp: '',
      email: '',
    };

    const device: DeviceRecord = deviceMap.get(deviceId) ?? {
      id: deviceId,
      brand: 'Unknown',
      model: 'Unknown',
      imei1: '',
      serialNumber: '',
      color: '',
      storageGb: 0,
      marketValueIdr: 0,
      kemenperinRegistered: false,
    };

    const qaSignoff =
      r.qa_signoff_json != null
        ? safeJsonParse<RepairTicket['qaSignoff']>(r.qa_signoff_json, undefined)
        : undefined;

    return {
      id: ticketId,
      branchId: String(r.branch_id) as BranchId,
      stage: String(r.stage) as RepairTicket['stage'],
      channel: String(r.channel) as RepairTicket['channel'],
      priority: String(r.priority) as RepairTicket['priority'],
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      slaPaused: Boolean(r.sla_paused),
      slaElapsedMinutes: Number(r.sla_elapsed_minutes ?? 0),
      assignedTechId: String(r.assigned_tech_id),
      priorTicketId: r.prior_ticket_id != null ? String(r.prior_ticket_id) : undefined,
      isWarrantyClaim: Boolean(r.is_warranty_claim),
      customer,
      device,
      custody: safeJsonParse<CustodyBaseline>(r.custody_json, {
        cosmeticNotes: '',
        lciTriggered: false,
        accessoriesLeft: [],
        photosCaptured: 0,
      }),
      consent: safeJsonParse<ConsentGate>(r.consent_json, {
        ownershipVerified: false,
        stolenCheckPassed: false,
        backupAcknowledged: false,
        wipeRiskAccepted: false,
        liquidRiskWaived: false,
      }),
      safety: safeJsonParse<SafetyHazardObservation>(r.safety_json, {
        swollenBattery: false,
        liquidIngress: false,
        heatGunProhibited: false,
        b3HazmatDisposalLogged: false,
        voltageInjectionCapped: false,
      }),
      triage: safeJsonParse<TriageState>(r.triage_json, {
        answers: {},
        safetyHoldActive: false,
        lockHoldActive: false,
      }),
      snapshot: safeJsonParse<VisitSnapshot>(r.snapshot_json, {
        snapshotId: '',
        ontologyVersion: '2.1.0',
        policyVersion: '2026.11',
        capturedAt: String(r.created_at),
        batteryHealthPct: 0,
        deviceAccessMode: 'unlocked_none',
        activationLock: 'none',
        eolState: null,
        technicallyViable: true,
        intakeChecklist: {},
        estimatedMinIdr: 0,
        estimatedMaxIdr: 0,
        piiRedacted: false,
      }),
      issues,
      quotation: quotationMap.get(ticketId),
      qaSignoff,
      posInvoiceId: r.pos_invoice_id != null ? String(r.pos_invoice_id) : undefined,
      handoverOtp: r.handover_otp != null ? String(r.handover_otp) : undefined,
      handoverCompletedAt:
        r.handover_completed_at != null ? String(r.handover_completed_at) : undefined,
      archivedAt: r.archived_at != null ? String(r.archived_at) : undefined,
      archiveReason: r.archive_reason != null ? String(r.archive_reason) : undefined,
    };
  });

  const skus: StockSku[] = queryRows(
    db,
    'SELECT id, name, category, compatible_models_json, part_grade, unit_cost_idr, retail_price_idr, on_hand_json, reserved_json, reorder_point, supplier_id, archived_at, archive_reason FROM stock_skus;'
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    category: String(r.category),
    compatibleModels: safeJsonParse<string[]>(r.compatible_models_json, []),
    partGrade: String(r.part_grade) as StockSku['partGrade'],
    unitCostIdr: Number(r.unit_cost_idr),
    retailPriceIdr: Number(r.retail_price_idr),
    onHandByBranch: safeJsonParse<Record<BranchId, number>>(r.on_hand_json, {
      'jkt-pusat': 0,
      'jkt-selatan': 0,
      'bdg-dago': 0,
    }),
    reservedByBranch: safeJsonParse<Record<BranchId, number>>(r.reserved_json, {
      'jkt-pusat': 0,
      'jkt-selatan': 0,
      'bdg-dago': 0,
    }),
    reorderPoint: Number(r.reorder_point),
    supplierId: String(r.supplier_id),
    archivedAt: r.archived_at != null ? String(r.archived_at) : undefined,
    archiveReason: r.archive_reason != null ? String(r.archive_reason) : undefined,
  }));

  const partInstances: PartInstance[] = queryRows(
    db,
    'SELECT id, sku_id, branch_id, serial_code, part_grade, status, assigned_ticket_id, pairing_required, paired_ok FROM part_instances;'
  ).map((r) => ({
    id: String(r.id),
    skuId: String(r.sku_id),
    branchId: String(r.branch_id) as BranchId,
    serialCode: String(r.serial_code),
    partGrade: String(r.part_grade) as PartInstance['partGrade'],
    status: String(r.status) as PartInstance['status'],
    assignedTicketId: r.assigned_ticket_id != null ? String(r.assigned_ticket_id) : undefined,
    pairingRequired: Boolean(r.pairing_required),
    pairedOk: Boolean(r.paired_ok),
  }));

  const movements: StockMovement[] = queryRows(
    db,
    'SELECT id, timestamp, type, sku_id, part_instance_id, branch_id, qty, ticket_id, notes, cost_idr FROM stock_movements;'
  ).map((r) => ({
    id: String(r.id),
    timestamp: String(r.timestamp),
    type: String(r.type) as StockMovement['type'],
    skuId: String(r.sku_id),
    partInstanceId: r.part_instance_id != null ? String(r.part_instance_id) : undefined,
    branchId: String(r.branch_id) as BranchId,
    qty: Number(r.qty),
    ticketId: r.ticket_id != null ? String(r.ticket_id) : undefined,
    notes: String(r.notes),
    costIdr: r.cost_idr != null ? Number(r.cost_idr) : undefined,
  }));

  const reservations: StockReservation[] = queryRows(db, 'SELECT * FROM stock_reservations;').map(
    (r) => ({
      id: String(r.id),
      ticketId: String(r.ticket_id),
      skuId: String(r.sku_id),
      branchId: String(r.branch_id) as BranchId,
      qty: Number(r.qty),
      createdAt: String(r.created_at),
      active: r.active !== undefined && r.active !== null ? Boolean(r.active) : true,
    })
  );

  const stockOpnames: StockOpnameRecord[] = queryRows(
    db,
    'SELECT id, branch_id, sku_id, system_qty, counted_qty, variance_qty, reason, status, submitted_by, created_at FROM stock_opnames;'
  ).map((r) => ({
    id: String(r.id),
    branchId: String(r.branch_id) as BranchId,
    skuId: String(r.sku_id),
    systemQty: Number(r.system_qty),
    countedQty: Number(r.counted_qty),
    varianceQty: Number(r.variance_qty),
    reason: String(r.reason),
    status: String(r.status) as StockOpnameRecord['status'],
    submittedBy: String(r.submitted_by),
    createdAt: String(r.created_at),
  }));

  const suppliers: Supplier[] = queryRows(
    db,
    'SELECT id, name, city, lead_time_days, defect_rate_pct, rating, archived_at, archive_reason FROM suppliers;'
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    city: String(r.city),
    leadTimeDays: Number(r.lead_time_days),
    defectRatePct: Number(r.defect_rate_pct),
    rating: Number(r.rating),
    archivedAt: r.archived_at != null ? String(r.archived_at) : undefined,
    archiveReason: r.archive_reason != null ? String(r.archive_reason) : undefined,
  }));

  const purchaseOrders: PurchaseOrder[] = queryRows(
    db,
    'SELECT id, supplier_id, branch_id, sku_id, qty, total_cost_idr, status, created_at, deposit_paid_idr FROM purchase_orders;'
  ).map((r) => ({
    id: String(r.id),
    supplierId: String(r.supplier_id),
    branchId: String(r.branch_id) as BranchId,
    skuId: String(r.sku_id),
    qty: Number(r.qty),
    totalCostIdr: Number(r.total_cost_idr),
    status: String(r.status) as PurchaseOrder['status'],
    createdAt: String(r.created_at),
    depositPaidIdr: Number(r.deposit_paid_idr),
  }));

  const vendorRmas: VendorRma[] = queryRows(
    db,
    'SELECT id, supplier_id, sku_id, part_instance_id, ticket_id, reason, status, created_at FROM vendor_rmas;'
  ).map((r) => ({
    id: String(r.id),
    supplierId: String(r.supplier_id),
    skuId: String(r.sku_id),
    partInstanceId: r.part_instance_id != null ? String(r.part_instance_id) : undefined,
    ticketId: r.ticket_id != null ? String(r.ticket_id) : undefined,
    reason: String(r.reason),
    status: String(r.status) as VendorRma['status'],
    createdAt: String(r.created_at),
  }));

  const donorBoards: DonorBoard[] = queryRows(
    db,
    'SELECT id, model, branch_id, condition_note, ic_cross_map_json FROM donor_boards;'
  ).map((r) => ({
    id: String(r.id),
    model: String(r.model),
    branchId: String(r.branch_id) as BranchId,
    conditionNote: String(r.condition_note),
    icCrossMap: safeJsonParse<DonorBoard['icCrossMap']>(r.ic_cross_map_json, []),
  }));

  const testJigs: TestJig[] = queryRows(
    db,
    'SELECT id, name, compatible_models_json, branch_id, use_count, max_uses, retired FROM test_jigs;'
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    compatibleModels: safeJsonParse<string[]>(r.compatible_models_json, []),
    branchId: String(r.branch_id) as BranchId,
    useCount: Number(r.use_count),
    maxUses: Number(r.max_uses),
    retired: Boolean(r.retired),
  }));

  const kbClaims: KbClaim[] = queryRows(
    db,
    'SELECT id, kb_id, claim_text_en, claim_text_id, evidence_count, positive_votes, total_votes, wilson_score, source_ticket_id, approval_status FROM kb_claims;'
  ).map((r) => ({
    id: String(r.id),
    kbId: String(r.kb_id),
    claimTextEn: String(r.claim_text_en),
    claimTextId: String(r.claim_text_id),
    evidenceCount: Number(r.evidence_count),
    positiveVotes: Number(r.positive_votes),
    totalVotes: Number(r.total_votes),
    wilsonScore: Number(r.wilson_score),
    sourceTicketId: r.source_ticket_id != null ? String(r.source_ticket_id) : undefined,
    approvalStatus:
      r.approval_status != null ? (String(r.approval_status) as KbClaim['approvalStatus']) : undefined,
  }));

  const channelOrders: ChannelOrder[] = queryRows(
    db,
    'SELECT id, type, reference_code, title, status, branch_id, linked_ticket_id, meta_json, archived_at, archive_reason FROM channel_orders;'
  ).map((r) => ({
    id: String(r.id),
    type: String(r.type) as ChannelOrder['type'],
    referenceCode: String(r.reference_code),
    title: String(r.title),
    status: String(r.status),
    branchId: String(r.branch_id) as BranchId,
    linkedTicketId: r.linked_ticket_id != null ? String(r.linked_ticket_id) : undefined,
    meta: safeJsonParse<ChannelOrder['meta']>(r.meta_json, {}),
    archivedAt: r.archived_at != null ? String(r.archived_at) : undefined,
    archiveReason: r.archive_reason != null ? String(r.archive_reason) : undefined,
  }));

  const outbox: NotificationOutboxItem[] = queryRows(
    db,
    'SELECT id, ticket_id, channel, recipient, message, timestamp, status FROM notification_outbox;'
  ).map((r) => ({
    id: String(r.id),
    ticketId: String(r.ticket_id),
    channel: String(r.channel) as NotificationOutboxItem['channel'],
    recipient: String(r.recipient),
    message: String(r.message),
    sentAt: String(r.timestamp),
    status: String(r.status) as NotificationOutboxItem['status'],
  }));

  const offlineQueue: OfflineQueueItem[] = queryRows(
    db,
    'SELECT * FROM offline_sync_queue;'
  ).map((r) => ({
    id: String(r.id),
    createdAt: String(r.timestamp),
    label: String(r.action),
    payload:
      r.payload_json != null
        ? safeJsonParse<Record<string, unknown>>(r.payload_json, {})
        : r.target_id != null
          ? { targetId: String(r.target_id) }
          : {},
    status: String(r.status) as OfflineQueueItem['status'],
    conflictReason: r.conflict_reason != null ? String(r.conflict_reason) : undefined,
  }));

  const invoices: PosInvoice[] = queryRows(
    db,
    'SELECT id, ticket_id, branch_id, items_json, total_idr, payments_json, paid_at FROM pos_invoices;'
  ).map((r) => ({
    id: String(r.id),
    ticketId: String(r.ticket_id),
    branchId: String(r.branch_id) as BranchId,
    items: safeJsonParse<PosInvoice['items']>(r.items_json, []),
    totalIdr: Number(r.total_idr),
    payments: safeJsonParse<PosInvoice['payments']>(r.payments_json, []),
    paidAt: String(r.paid_at),
  }));

  const cashUps: ShiftCashUp[] = queryRows(
    db,
    'SELECT id, branch_id, cashier_role, expected_cash_idr, counted_cash_idr, variance_idr, notes, closed_at FROM shift_cashups;'
  ).map((r) => ({
    id: String(r.id),
    branchId: String(r.branch_id) as BranchId,
    cashierRole: String(r.cashier_role) as UserRole,
    expectedCashIdr: Number(r.expected_cash_idr),
    countedCashIdr: Number(r.counted_cash_idr),
    varianceIdr: Number(r.variance_idr),
    notes: String(r.notes),
    closedAt: String(r.closed_at),
  }));

  const auditLogs: AuditLogEntry[] = queryRows(
    db,
    'SELECT id, seq, timestamp, actor_role, action, target_id, summary, prev_hash, hash FROM audit_logs ORDER BY seq ASC;'
  ).map((r) => ({
    id: String(r.id),
    seq: Number(r.seq),
    timestamp: String(r.timestamp),
    actorRole: String(r.actor_role) as UserRole,
    action: String(r.action),
    targetId: String(r.target_id),
    summary: String(r.summary),
    prevHash: String(r.prev_hash),
    hash: String(r.hash),
  }));

  const approvalRequests: ApprovalRequest[] = queryRows(
    db,
    'SELECT id, kind, target_id, title, requested_by_role, requested_by_name, approver_roles_json, status, amount_idr, notes, decision_reason, decided_by, decided_at, created_at FROM approval_requests;'
  ).map((r) => ({
    id: String(r.id),
    kind: String(r.kind) as ApprovalRequest['kind'],
    targetId: String(r.target_id),
    title: String(r.title),
    requestedByRole: String(r.requested_by_role) as UserRole,
    requestedByName: String(r.requested_by_name),
    approverRoles: safeJsonParse<UserRole[]>(r.approver_roles_json, []),
    status: String(r.status) as ApprovalRequest['status'],
    amountIdr: r.amount_idr != null ? Number(r.amount_idr) : undefined,
    notes: String(r.notes),
    decisionReason: r.decision_reason != null ? String(r.decision_reason) : undefined,
    decidedBy: r.decided_by != null ? String(r.decided_by) : undefined,
    decidedAt: r.decided_at != null ? String(r.decided_at) : undefined,
    createdAt: String(r.created_at),
  }));

  return {
    branches,
    users,
    sessions,
    policy,
    tickets,
    skus,
    partInstances,
    movements,
    reservations,
    stockOpnames,
    suppliers,
    purchaseOrders,
    vendorRmas,
    donorBoards,
    testJigs,
    kbClaims,
    channelOrders,
    outbox,
    offlineQueue,
    invoices,
    cashUps,
    auditLogs,
    approvalRequests,
  };
}

export function exportDatabaseBytes(): Uint8Array | null {
  if (!dbInstance) return null;
  return dbInstance.export();
}

export async function importDatabaseBytes(bytes: Uint8Array): Promise<{ ok: boolean; error?: string }> {
  try {
    const SQL = await getSqlJs();
    const candidate = new SQL.Database(bytes);
    candidate.exec('SELECT COUNT(*) FROM tickets;');
    candidate.exec(SQLITE_DDL);
    ensureOptionalColumns(candidate);
    if (dbInstance) dbInstance.close();
    dbInstance = candidate;
    await writeIdbBytes(dbInstance.export());
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid SQLite file' };
  }
}

export function clearSqliteMemoryForTests(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
