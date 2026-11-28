import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import sroCanonical from '../data/sroCanonical.json';
import { createInitialTickets } from '../data/seedData';
import { ShopProvider, STORAGE_KEY, useShopStore } from './shopStore';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ShopProvider>{children}</ShopProvider>
);

describe('Foundation: SRO Canonical Data, Seed Data & ShopStore', () => {
  beforeEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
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
});
