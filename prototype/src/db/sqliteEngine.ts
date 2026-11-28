import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import type {
  ApprovalRequest,
  AuditLogEntry,
  AuthSession,
  ChannelOrder,
  DonorBoard,
  KbClaim,
  PartInstance,
  PolicyConfig,
  PosInvoice,
  PurchaseOrder,
  RepairTicket,
  ShiftCashUp,
  ShopBranch,
  StockMovement,
  StockOpnameRecord,
  StockSku,
  Supplier,
  TestJig,
  UserAccount,
  VendorRma,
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
  stockOpnames: StockOpnameRecord[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  vendorRmas: VendorRma[];
  donorBoards: DonorBoard[];
  testJigs: TestJig[];
  kbClaims: KbClaim[];
  channelOrders: ChannelOrder[];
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

function writePayloadIntoDb(db: Database, payload: SqliteStatePayload): void {
  db.exec(SQLITE_DDL);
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

export function exportDatabaseBytes(): Uint8Array | null {
  if (!dbInstance) return null;
  return dbInstance.export();
}

export async function importDatabaseBytes(bytes: Uint8Array): Promise<{ ok: boolean; error?: string }> {
  try {
    const SQL = await getSqlJs();
    const candidate = new SQL.Database(bytes);
    candidate.exec('SELECT COUNT(*) FROM tickets;');
    if (dbInstance) dbInstance.close();
    dbInstance = candidate;
    await writeIdbBytes(bytes);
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
