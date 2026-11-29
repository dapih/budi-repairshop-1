import fs from 'node:fs';
import path from 'node:path';
import initSqlJs from 'sql.js';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSqliteMemoryForTests,
  exportDatabaseBytes,
  getTableSummaries,
  importDatabaseBytes,
  initSqliteDb,
  readStateFromSqlite,
  resetSqliteDatabase,
  runReadOnlyQuery,
  syncStateToSqlite,
  type SqliteStatePayload,
} from './sqliteEngine';
import { SQLITE_DDL, SQLITE_TABLE_NAMES } from './schema';
import {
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

function buildMinimalPayload(): SqliteStatePayload {
  return {
    branches: structuredClone(INITIAL_BRANCHES),
    users: [
      {
        id: 'USR-SUPER',
        username: 'superadmin',
        displayName: 'Superadmin Root',
        email: 'root@budirepair.id',
        role: 'superadmin',
        branchIds: ['jkt-pusat', 'jkt-selatan', 'bdg-dago'],
        active: true,
        passwordHash: 'hash123',
        salt: 'salt123',
        createdAt: '2026-11-28T00:00:00Z',
      },
    ],
    policy: { ...DEFAULT_POLICY_CONFIG },
    tickets: createInitialTickets(),
    skus: structuredClone(INITIAL_SKUS),
    partInstances: structuredClone(INITIAL_PART_INSTANCES),
    movements: structuredClone(INITIAL_MOVEMENTS),
    reservations: structuredClone(INITIAL_RESERVATIONS),
    stockOpnames: [],
    suppliers: structuredClone(INITIAL_SUPPLIERS),
    purchaseOrders: structuredClone(INITIAL_POS),
    vendorRmas: structuredClone(INITIAL_RMAS),
    donorBoards: structuredClone(INITIAL_DONOR_BOARDS),
    testJigs: structuredClone(INITIAL_TEST_JIGS),
    kbClaims: structuredClone(INITIAL_KB_CLAIMS),
    channelOrders: structuredClone(INITIAL_CHANNEL_ORDERS),
    outbox: structuredClone(INITIAL_OUTBOX),
    offlineQueue: [
      {
        id: 'OFF-001',
        createdAt: '2026-11-28T11:30:00Z',
        label: 'Queue offline telemetry note',
        payload: { ticketId: 'TKT-2026-002', note: 'VDD_MAIN check' },
        status: 'queued',
      },
    ],
    invoices: structuredClone(INITIAL_INVOICES),
    cashUps: structuredClone(INITIAL_CASHUPS),
    auditLogs: createInitialAuditLogs(),
    approvalRequests: [],
  };
}

describe('WASM SQLite Engine (sql.js)', () => {
  beforeEach(() => {
    clearSqliteMemoryForTests();
  });

  it('initializes all 27 normalized tables and seeds core rows', async () => {
    await initSqliteDb(buildMinimalPayload);
    const summaries = getTableSummaries();
    expect(SQLITE_TABLE_NAMES).toHaveLength(27);
    expect(summaries).toHaveLength(27);

    const byName = Object.fromEntries(summaries.map((s) => [s.table, s.count]));
    expect(byName.branches).toBe(3);
    expect(byName.users).toBe(1);
    expect(byName.tickets).toBe(9);
    expect(byName.customers).toBe(9);
    expect(byName.devices).toBe(9);
    expect(byName.stock_skus).toBeGreaterThanOrEqual(4);
    expect(byName.stock_reservations).toBe(1);
    expect(byName.notification_outbox).toBe(2);
    expect(byName.offline_sync_queue).toBe(1);
    expect(byName.audit_logs).toBe(3);
  });

  it('executes read-only SELECT queries and blocks mutating SQL statements', async () => {
    await initSqliteDb(buildMinimalPayload);

    const selectRes = runReadOnlyQuery(
      "SELECT id, stage, branch_id FROM tickets WHERE id = 'TKT-2026-003';"
    );
    expect(selectRes.error).toBeUndefined();
    expect(selectRes.columns).toEqual(['id', 'stage', 'branch_id']);
    expect(selectRes.rows).toEqual([['TKT-2026-003', 'awaiting_approval', 'jkt-pusat']]);

    const dropRes = runReadOnlyQuery('DROP TABLE tickets;');
    expect(dropRes.error).toMatch(/Read-only guard/i);

    const deleteRes = runReadOnlyQuery('DELETE FROM users;');
    expect(deleteRes.error).toMatch(/Read-only guard/i);
  });

  it('syncs mutations, exports .sqlite bytes, restores via importDatabaseBytes, and round-trips via readStateFromSqlite', async () => {
    await initSqliteDb(buildMinimalPayload);
    const updated = buildMinimalPayload();
    updated.tickets[0].stage = 'in_repair';
    updated.policy.pricingPolicy = 'single_itemized';
    updated.reservations?.push({
      id: 'RES-999',
      ticketId: 'TKT-2026-005',
      skuId: 'SKU-IP13-OLED',
      branchId: 'jkt-pusat',
      qty: 2,
      createdAt: '2026-11-28T12:00:00Z',
      active: true,
    });
    updated.outbox?.push({
      id: 'MSG-999',
      ticketId: 'TKT-2026-005',
      channel: 'whatsapp',
      recipient: '6281844556677',
      message: 'Round-trip outbox test',
      sentAt: '2026-11-28T12:01:00Z',
      status: 'sent',
    });
    updated.offlineQueue?.push({
      id: 'OFF-999',
      createdAt: '2026-11-28T12:02:00Z',
      label: 'Reserve battery offline',
      payload: { ticketId: 'TKT-2026-001', skuId: 'SKU-A54-BAT' },
      status: 'conflict',
      conflictReason: 'Stock already reserved',
    });
    await syncStateToSqlite(updated);

    const checkUpdated = runReadOnlyQuery("SELECT stage FROM tickets WHERE id = 'TKT-2026-001';");
    expect(checkUpdated.rows[0][0]).toBe('in_repair');

    const exported = exportDatabaseBytes();
    expect(exported).toBeInstanceOf(Uint8Array);
    expect(exported!.length).toBeGreaterThan(1024);

    await resetSqliteDatabase(buildMinimalPayload);
    const afterReset = runReadOnlyQuery("SELECT stage FROM tickets WHERE id = 'TKT-2026-001';");
    expect(afterReset.rows[0][0]).toBe('triage_hold');

    const imp = await importDatabaseBytes(exported!);
    expect(imp.ok).toBe(true);
    const afterImport = runReadOnlyQuery("SELECT stage FROM tickets WHERE id = 'TKT-2026-001';");
    expect(afterImport.rows[0][0]).toBe('in_repair');

    const hydrated = readStateFromSqlite();
    expect(hydrated).not.toBeNull();
    expect(hydrated?.branches).toHaveLength(3);
    expect(hydrated?.users).toHaveLength(1);
    expect(hydrated?.policy?.pricingPolicy).toBe('single_itemized');
    expect(hydrated?.tickets).toHaveLength(9);

    const t1 = hydrated?.tickets?.find((t) => t.id === 'TKT-2026-001');
    expect(t1?.stage).toBe('in_repair');
    expect(t1?.customer.name).toBe('Raka Pratama');
    expect(t1?.device.model).toBe('Galaxy A54 5G');

    const t3 = hydrated?.tickets?.find((t) => t.id === 'TKT-2026-003');
    expect(t3?.quotation?.options).toHaveLength(3);
    expect(t3?.issues[0].qualityChecks).toHaveLength(2);

    expect(hydrated?.reservations?.some((r) => r.id === 'RES-999' && r.qty === 2)).toBe(true);
    expect(hydrated?.outbox?.some((m) => m.id === 'MSG-999' && m.message === 'Round-trip outbox test')).toBe(true);
    expect(
      hydrated?.offlineQueue?.some(
        (q) =>
          q.id === 'OFF-999' &&
          q.status === 'conflict' &&
          q.conflictReason === 'Stock already reserved' &&
          q.payload.skuId === 'SKU-A54-BAT'
      )
    ).toBe(true);
    expect(hydrated?.auditLogs).toHaveLength(3);
  });

  it('gracefully imports legacy 24-table .sqlite files missing the 3 new tables', async () => {
    await initSqliteDb(buildMinimalPayload);
    const fullBytes = exportDatabaseBytes()!;

    // Simulate a legacy 24-table .sqlite export by dropping the 3 new tables
    const wasmBuf = fs.readFileSync(path.resolve(process.cwd(), 'public', 'sql-wasm.wasm'));
    const SQL = await initSqlJs({
      wasmBinary: wasmBuf.buffer.slice(wasmBuf.byteOffset, wasmBuf.byteOffset + wasmBuf.byteLength),
    });
    const legacyDb = new SQL.Database(fullBytes);
    legacyDb.exec(SQLITE_DDL);
    legacyDb.exec('DROP TABLE stock_reservations;');
    legacyDb.exec('DROP TABLE notification_outbox;');
    legacyDb.exec('DROP TABLE offline_sync_queue;');
    const legacyBytes = legacyDb.export();
    legacyDb.close();

    clearSqliteMemoryForTests();
    const imp = await importDatabaseBytes(legacyBytes);
    expect(imp.ok).toBe(true);

    const summaries = getTableSummaries();
    expect(summaries).toHaveLength(27);
    const byName = Object.fromEntries(summaries.map((s) => [s.table, s.count]));
    expect(byName.tickets).toBe(9);
    expect(byName.stock_reservations).toBe(0);
    expect(byName.notification_outbox).toBe(0);
    expect(byName.offline_sync_queue).toBe(0);

    const hydrated = readStateFromSqlite();
    expect(hydrated?.tickets).toHaveLength(9);
    expect(hydrated?.reservations).toEqual([]);
    expect(hydrated?.outbox).toEqual([]);
    expect(hydrated?.offlineQueue).toEqual([]);
  });
});
