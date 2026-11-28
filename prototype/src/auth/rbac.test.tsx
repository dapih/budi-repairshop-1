import { act, render, renderHook, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ACTOR_SHELLS, getAllowedModulesForRole } from './rbac';
import { App } from '../App';
import { ShopProvider, STORAGE_KEY, useShopStore } from '../store/shopStore';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ShopProvider>{children}</ShopProvider>
);

describe('9-Actor Auth, RBAC, Approvals & Customer Portal', () => {
  beforeEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.location.hash = '';
  });

  it('authenticates against seeded users, blocks bad passwords, and supports all 9 actor groups', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });
    expect(result.current.currentUser).toBeNull();

    const bad = result.current.login('superadmin', 'wrongpass');
    expect(bad.ok).toBe(false);

    act(() => {
      const ok = result.current.login('qc_nadia', 'budi123');
      expect(ok.ok).toBe(true);
    });
    expect(result.current.currentUser?.role).toBe('qc_tester');
    expect(result.current.effectiveRole).toBe('qc_tester');

    act(() => {
      result.current.logout();
    });
    expect(result.current.currentUser).toBeNull();
  });

  it('separates Warehouse, Procurement, QC/Tester, Lead Tech, and Superadmin permissions', () => {
    expect(ACTOR_SHELLS.warehouse.allowedModules).toEqual(['inventory', 'ops']);
    expect(ACTOR_SHELLS.procurement.allowedModules).toEqual(['inventory', 'analytics']);
    expect(ACTOR_SHELLS.procurement.canSeeCostsAndMargins).toBe(true);
    expect(ACTOR_SHELLS.warehouse.canSeeCostsAndMargins).toBe(false);
    expect(ACTOR_SHELLS.qc_tester.canSignOffQc2).toBe(true);
    expect(ACTOR_SHELLS.qc_tester.canWaiveRegression).toBe(false);
    expect(ACTOR_SHELLS.lead_tech.canApproveTechnical).toBe(true);
    expect(ACTOR_SHELLS.lead_tech.canApproveCommercial).toBe(false);
    expect(ACTOR_SHELLS.superadmin.canInspectSqlite).toBe(true);
    expect(ACTOR_SHELLS.superadmin.canImpersonate).toBe(true);
    expect(getAllowedModulesForRole('customer_portal', false)).toEqual([]);
  });

  it('enforces approval authority across commercial vs technical queues', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    // Log in as Lead Tech -> allowed to approve QA exception, blocked on PO commercial approval
    act(() => {
      result.current.demoLogin('USR-LEAD');
    });

    const poRes = result.current.decideApproval('APR-2026-001', 'approved', 'try');
    expect(poRes.ok).toBe(false);

    act(() => {
      const qaRes = result.current.decideApproval('APR-2026-003', 'approved', 'Lead verified mic waiver');
      expect(qaRes.ok).toBe(true);
    });
    const t6 = result.current.tickets.find((t) => t.id === 'TKT-2026-006');
    expect(t6?.stage).toBe('ready_for_pickup');

    // Switch to Owner -> approves Stock Opname variance and adjusts SKU stock
    act(() => {
      result.current.demoLogin('USR-OWNER');
    });
    act(() => {
      const opRes = result.current.decideApproval('APR-2026-002', 'approved', 'Count confirmed');
      expect(opRes.ok).toBe(true);
    });
    const sku = result.current.skus.find((s) => s.id === 'SKU-IP13-OLED');
    expect(sku?.onHandByBranch['jkt-pusat']).toBe(3);
  });

  it('renders LoginScreen when logged out, CustomerPortalShell for customer, and Superadmin impersonation', () => {
    render(<App />);
    expect(screen.getByText(/1-Click Quick Demo Login/i)).toBeInTheDocument();

    // Sign in as Customer -> standalone portal without shop chrome
    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    expect(screen.getByText(/Budi Repair Tracker/i)).toBeInTheDocument();
    expect(screen.queryByText(/SQLite WASM/i)).not.toBeInTheDocument();

    // Sign out -> back to LoginScreen -> sign in as Superadmin
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    fireEvent.click(screen.getByText(/Superadmin Root/i));
    expect(screen.getByText(/Superadmin Root Mode/i)).toBeInTheDocument();
    expect(screen.getByTestId('topbar-primary')).toBeInTheDocument();
    const topbarContext = screen.getByTestId('topbar-context');
    expect(topbarContext).toBeInTheDocument();
    expect(within(topbarContext).getAllByLabelText(/Branch/i)).toHaveLength(1);
    expect(within(topbarContext).getAllByLabelText(/Active Ticket/i)).toHaveLength(1);

    // Impersonate Customer Portal & exit back
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });
    expect(screen.getByText(/Superadmin View-As: Customer Portal/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Exit View-As/i }));
    expect(screen.getByText(/Superadmin Root Mode/i)).toBeInTheDocument();
  });
});
