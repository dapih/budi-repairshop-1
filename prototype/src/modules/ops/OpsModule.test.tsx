import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { OpsModule, moduleDescriptor } from './OpsModule';

const StoreHarness: React.FC = () => {
  const { selectedTicketId, activeModule, policy, updatePolicy } = useShopStore();
  return (
    <div>
      <div data-testid="harness-selected-ticket">{selectedTicketId}</div>
      <div data-testid="harness-active-module">{activeModule}</div>
      <div data-testid="harness-shop-mode">{policy.shopMode}</div>
      <button
        type="button"
        onClick={() => updatePolicy('workflowEnforcement', 'flexible_kanban')}
      >
        Enable Flexible Kanban
      </button>
      <button
        type="button"
        onClick={() => updatePolicy('shopMode', 'solo_counter')}
      >
        Enable Solo Counter
      </button>
      <div data-testid="ops-root">
        <OpsModule />
      </div>
    </div>
  );
};

function renderOps() {
  return render(
    <ShopProvider>
      <StoreHarness />
    </ShopProvider>
  );
}

describe('OpsModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports valid moduleDescriptor with id ops and iconName Activity', () => {
    expect(moduleDescriptor.id).toBe('ops');
    expect(moduleDescriptor.order).toBe(1);
    expect(moduleDescriptor.iconName).toBe('Activity');
  });

  it('renders Kanban columns with seeded tickets, SLA Auto-Pause on TKT-2026-003, and Safety Hold on TKT-2026-001', () => {
    renderOps();

    const opsRoot = screen.getByTestId('ops-root');
    for (let i = 1; i <= 9; i++) {
      const id = `TKT-2026-${String(i).padStart(3, '0')}`;
      expect(within(opsRoot).getByText(id)).toBeInTheDocument();
    }

    const triageCol = screen.getByTestId('kanban-col-triage_hold');
    expect(within(triageCol).getByText('TKT-2026-001')).toBeInTheDocument();
    expect(within(triageCol).getAllByText('Safety Hold').length).toBeGreaterThanOrEqual(1);

    const approvalCol = screen.getByTestId('kanban-col-awaiting_approval');
    expect(within(approvalCol).getByText('TKT-2026-003')).toBeInTheDocument();
    expect(within(approvalCol).getAllByText('SLA Auto-Pause').length).toBeGreaterThanOrEqual(1);
  });

  it('switches view tabs (Kanban / List / Workload), filters list, and renders technician assignments', () => {
    renderOps();

    const opsRoot = screen.getByTestId('ops-root');
    fireEvent.click(screen.getByRole('button', { name: /List/i }));
    const searchInput = screen.getByLabelText('Search tickets');
    fireEvent.change(searchInput, { target: { value: 'TKT-2026-005' } });
    expect(within(opsRoot).getByText('TKT-2026-005')).toBeInTheDocument();
    expect(within(opsRoot).queryByText('TKT-2026-001')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Workload/i }));
    expect(screen.getAllByText(/Active capacity:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('enforces gate guard in hard_gates mode and allows direct stage move in flexible_kanban mode', () => {
    renderOps();

    const moveSelect = screen.getByLabelText('Move stage for TKT-2026-001');
    fireEvent.change(moveSelect, { target: { value: 'diagnosis' } });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/SafetyHold active/i);
    expect(within(screen.getByTestId('kanban-col-triage_hold')).getByText('TKT-2026-001')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Enable Flexible Kanban' }));
    fireEvent.change(screen.getByLabelText('Move stage for TKT-2026-001'), {
      target: { value: 'diagnosis' },
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('kanban-col-diagnosis')).getByText('TKT-2026-001')).toBeInTheDocument();
  });

  it('updates selectedTicketId on click and renders Solo-Counter cockpit when shopMode is solo_counter', () => {
    renderOps();

    fireEvent.click(screen.getByText('TKT-2026-005'));
    expect(screen.getByTestId('harness-selected-ticket')).toHaveTextContent('TKT-2026-005');

    expect(screen.queryByTestId('solo-counter-cockpit')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enable Solo Counter' }));

    const cockpit = screen.getByTestId('solo-counter-cockpit');
    expect(cockpit).toBeInTheDocument();
    expect(within(cockpit).getByText(/Solo-Counter Unified View/i)).toBeInTheDocument();

    fireEvent.click(within(cockpit).getByRole('button', { name: 'Jump Bench' }));
    expect(screen.getByTestId('harness-active-module')).toHaveTextContent('bench');
  });
});
