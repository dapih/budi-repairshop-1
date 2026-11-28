import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSqliteMemoryForTests,
  exportDatabaseBytes,
  getTableSummaries,
  importDatabaseBytes,
  initSqliteDb,
  resetSqliteDatabase,
  runReadOnlyQuery,
  syncStateToSqlite,
  type SqliteStatePayload,
} from './sqliteEngine';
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
  INITIAL_PART_INSTANCES,
  INITIAL_POS,
  INITIAL_RMAS,
  INITIAL_SKUS,
  INITIAL_SUPPLIERS,
  INITIAL_TEST_JIGS,
} from '../data/seedData';

function buildMinimalPayload(): SqliteStatePayload {
  return {
    branches: INITIAL_BRANCHES,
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
    policy: DEFAULT_POLICY_CONFIG,
    tickets: createInitialTickets(),
    skus: INITIAL_SKUS,
    partInstances: INITIAL_PART_INSTANCES,
    movements: INITIAL_MOVEMENTS,
    stockOpnames: [],
    suppliers: INITIAL_SUPPLIERS,
    purchaseOrders: INITIAL_POS,
    vendorRmas: INITIAL_RMAS,
    donorBoards: INITIAL_DONOR_BOARDS,
    testJigs: INITIAL_TEST_JIGS,
    kbClaims: INITIAL_KB_CLAIMS,
    channelOrders: INITIAL_CHANNEL_ORDERS,
    invoices: INITIAL_INVOICES,
    cashUps: INITIAL_CASHUPS,
    auditLogs: createInitialAuditLogs(),
    approvalRequests: [],
  };
}

describe('WASM SQLite Engine (sql.js)', () => {
  beforeEach(() => {
    clearSqliteMemoryForTests();
  });

  it('initializes normalized schema and seeds all core tables', async () => {
    await initSqliteDb(buildMinimalPayload);
    const summaries = getTableSummaries();
    const byName = Object.fromEntries(summaries.map((s) => [s.table, s.count]));
    expect(byName.branches).toBe(3);
    expect(byName.users).toBe(1);
    expect(byName.tickets).toBe(9);
    expect(byName.customers).toBe(9);
    expect(byName.devices).toBe(9);
    expect(byName.stock_skus).toBeGreaterThanOrEqual(4);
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

  it('syncs mutations, exports .sqlite bytes, and restores via importDatabaseBytes', async () => {
    await initSqliteDb(buildMinimalPayload);
    const updated = buildMinimalPayload();
    updated.tickets[0].stage = 'in_repair';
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
  });
});
