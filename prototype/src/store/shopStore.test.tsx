import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import { createSeedUsers, hashPasswordSync, verifyPassword } from '../auth/rbac';
import sroCanonical from '../data/sroCanonical.json';
import { computeAuditHash, createInitialTickets } from '../data/seedData';
import { clearSqliteMemoryForTests } from '../db/sqliteEngine';
import { sha256Hex } from '../utils/sha256';
import { ShopProvider, STORAGE_KEY, useShopStore } from './shopStore';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ShopProvider>{children}</ShopProvider>
);

describe('Foundation: SRO Canonical Data, Seed Data & ShopStore', () => {
  beforeEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    clearSqliteMemoryForTests();
  });

  it('verifies sroCanonical.json counts and CorruptedBitFault -> NormativeFault drift fix', () => {
    expect(sroCanonical.categories).toHaveLength(14);
    expect(sroCanonical.articles).toHaveLength(68);
    expect(sroCanonical.triage_steps).toHaveLength(8);
    expect(sroCanonical.topology_edges).toHaveLength(10);
    expect(sroCanonical.glossary).toHaveLength(35);
    expect(sroCanonical.levels).toHaveLength(4);

    const affectedArticles = sroCanonical.articles.filter(
      (a) =>
        a.kb_id === 'KB-C12-01' ||
        a.sro_mapping?.fault_classes?.some((fc: string) => fc.includes('CorruptedBitFault'))
    );
    expect(affectedArticles.length).toBeGreaterThan(0);
    for (const art of affectedArticles) {
      expect(art.sro_mapping.fault_modality).toBe('NormativeFault');
    }
  });

  it('loads all 9 seeded scenarios TKT-2026-001..009 with expected stages and IDR prices', () => {
    const tickets = createInitialTickets();
    expect(tickets).toHaveLength(9);

    const byId = Object.fromEntries(tickets.map((t) => [t.id, t]));
    expect(byId['TKT-2026-001'].stage).toBe('triage_hold');
    expect(byId['TKT-2026-002'].stage).toBe('diagnosis');
    expect(byId['TKT-2026-003'].stage).toBe('awaiting_approval');
    expect(byId['TKT-2026-003'].quotation?.options.map((o) => o.totalIdr)).toEqual([
      4800000, 3200000, 1850000,
    ]);
    expect(byId['TKT-2026-004'].stage).toBe('triage_hold');
    expect(byId['TKT-2026-005'].stage).toBe('in_repair');
    expect(byId['TKT-2026-006'].stage).toBe('qa_qc');
    expect(byId['TKT-2026-007'].stage).toBe('ready_for_pickup');
    expect(byId['TKT-2026-008'].priorTicketId).toBe('TKT-2026-000');
    expect(byId['TKT-2026-009'].snapshot.eolState).toBe('EconomicDeath');
  });

  it('automatically invalidates prior QualityCheck items when a new RepairAction is recorded', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    const before = result.current.tickets.find((t) => t.id === 'TKT-2026-005')!;
    expect(before.issues[0].qualityChecks.every((qc) => qc.qaOutcome === 'pass')).toBe(true);

    act(() => {
      result.current.recordRepairAction('TKT-2026-005', {
        technicianId: 'tech-l2-andi',
        skillTier: 'L2',
        description: 'Reseated display FPC connector',
      });
    });

    const after = result.current.tickets.find((t) => t.id === 'TKT-2026-005')!;
    expect(after.issues[0].repairActions.length).toBe(2);
    expect(after.issues[0].qualityChecks.every((qc) => qc.qaOutcome === 'unable_to_test')).toBe(
      true
    );
    expect(after.issues[0].qualityChecks[0].invalidatedByActionId).toBeTruthy();
  });

  it('enforces KB-C02-02 B3 hazmat gate on TKT-2026-001 and Regression Hard Block on TKT-2026-006', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    // TKT-2026-001 cannot move to ready_for_pickup while b3HazmatDisposalLogged is false
    let res = result.current.moveTicketStage('TKT-2026-001', 'ready_for_pickup');
    expect(res.ok).toBe(false);

    // TKT-2026-006 cannot move to ready_for_pickup when intake pass mic fails in QA
    res = result.current.moveTicketStage('TKT-2026-006', 'ready_for_pickup');
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Regression Hard Block/i);

    // Signoff also blocks
    res = result.current.submitQaSignoff('TKT-2026-006', 'qc2', 'tech-l3-doni');
    expect(res.ok).toBe(false);
  });

  it('verifies tamper-evident audit hash chain across seeded and mutated entries', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    expect(result.current.verifyAuditChain().valid).toBe(true);

    act(() => {
      result.current.updatePolicy('pricingPolicy', 'single_itemized');
      result.current.sendChannelNotification('TKT-2026-003', 'whatsapp', 'Test msg');
    });

    const check = result.current.verifyAuditChain();
    expect(check.valid).toBe(true);
    expect(check.checkedCount).toBeGreaterThanOrEqual(4);
  });

  it('computes real FIPS 180-4 SHA-256 digests for passwords and audit chain', () => {
    // NIST FIPS 180-4 test vectors
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
    );

    const pwHash = hashPasswordSync('budi123', 'salt-superadmin');
    expect(pwHash).toMatch(/^sha256-[0-9a-f]{64}$/);
    const seededUsers = createSeedUsers();
    expect(verifyPassword('budi123', seededUsers[0])).toBe(true);
    expect(verifyPassword('wrong', seededUsers[0])).toBe(false);

    const auditHash = computeAuditHash(
      'GENESIS-BUDI-REPAIR-2026',
      1,
      '2026-11-28T08:16:00Z',
      'front_desk',
      'TICKET_INTAKE',
      'TKT-2026-001',
      'Test summary'
    );
    expect(auditHash).toMatch(/^sha256-[0-9a-f]{64}$/);

    const { result } = renderHook(() => useShopStore(), { wrapper });
    expect(result.current.auditLogs[0].hash).toMatch(/^sha256-[0-9a-f]{64}$/);
    expect(result.current.verifyAuditChain().valid).toBe(true);
  });

  it('hydrates live React state on importSqlite and survives subsequent UI mutations', async () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    await waitFor(() => {
      expect(result.current.dbStatus).toBe('ready');
    });

    // Mutate TKT-2026-002 stage from diagnosis -> in_repair
    act(() => {
      const moveRes = result.current.moveTicketStage('TKT-2026-002', 'in_repair');
      expect(moveRes.ok).toBe(true);
    });
    expect(result.current.tickets.find((t) => t.id === 'TKT-2026-002')?.stage).toBe('in_repair');

    // Export .sqlite snapshot
    const exportedBytes = result.current.exportSqlite();
    expect(exportedBytes).toBeInstanceOf(Uint8Array);
    expect(exportedBytes!.length).toBeGreaterThan(1024);

    // Reset demo DB -> stage returns to seeded 'diagnosis'
    act(() => {
      result.current.resetDemoData();
    });
    expect(result.current.tickets.find((t) => t.id === 'TKT-2026-002')?.stage).toBe('diagnosis');

    // Import exported .sqlite -> live React tickets state must restore to 'in_repair'
    await act(async () => {
      const impRes = await result.current.importSqlite(exportedBytes!);
      expect(impRes.ok).toBe(true);
    });
    expect(result.current.tickets.find((t) => t.id === 'TKT-2026-002')?.stage).toBe('in_repair');

    // Subsequent unrelated UI mutation must preserve the imported ticket state
    act(() => {
      result.current.setLang('id');
      result.current.setActiveModule('admin');
    });
    expect(result.current.lang).toBe('id');
    expect(result.current.activeModule).toBe('admin');
    expect(result.current.tickets.find((t) => t.id === 'TKT-2026-002')?.stage).toBe('in_repair');
    expect(result.current.verifyAuditChain().valid).toBe(true);
  });

  it('logs impersonated effectiveRole on v1 mutations during Superadmin View-As', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    // Sign in as Superadmin and impersonate front_desk
    act(() => {
      const loginRes = result.current.demoLogin('USR-SUPER');
      expect(loginRes.ok).toBe(true);
    });
    act(() => {
      result.current.setImpersonatedRole('front_desk');
    });
    expect(result.current.effectiveRole).toBe('front_desk');

    act(() => {
      result.current.updatePolicy('pricingPolicy', 'single_itemized');
      result.current.moveTicketStage('TKT-2026-002', 'awaiting_parts');
    });

    const policyLog = [...result.current.auditLogs]
      .reverse()
      .find((a) => a.action === 'POLICY_UPDATE');
    const stageLog = [...result.current.auditLogs]
      .reverse()
      .find((a) => a.action === 'STAGE_TRANSITION');
    expect(policyLog?.actorRole).toBe('front_desk');
    expect(stageLog?.actorRole).toBe('front_desk');

    // Switch View-As to tech_l2 and record a repair action
    act(() => {
      result.current.setImpersonatedRole('tech_l2');
    });
    expect(result.current.effectiveRole).toBe('tech_l2');

    act(() => {
      result.current.recordRepairAction('TKT-2026-005', {
        technicianId: 'tech-l2-andi',
        skillTier: 'L2',
        description: 'Cleaned display connector under View-As tech_l2',
      });
    });

    const repairLog = [...result.current.auditLogs]
      .reverse()
      .find((a) => a.action === 'REPAIR_ACTION');
    expect(repairLog?.actorRole).toBe('tech_l2');
    expect(result.current.verifyAuditChain().valid).toBe(true);
  });
});
