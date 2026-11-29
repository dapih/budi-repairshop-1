import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { OpsModule, moduleDescriptor } from './OpsModule';

const StoreHarness: React.FC = () => {
  const { selectedTicketId, activeModule, policy, updatePolicy, setRole, tickets } = useShopStore();
  const tkt1 = tickets.find((t) => t.id === 'TKT-2026-001');
  return (
    <div>
      <div data-testid="harness-selected-ticket">{selectedTicketId}</div>
      <div data-testid="harness-active-module">{activeModule}</div>
      <div data-testid="harness-shop-mode">{policy.shopMode}</div>
      <div data-testid="harness-tkt1-cosmetic">{tkt1?.custody.cosmeticNotes ?? ''}</div>
      <div data-testid="harness-tkt1-symptom">{tkt1?.issues[0]?.symptomSummary ?? ''}</div>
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
      <button type="button" onClick={() => setRole('lead_tech')}>
        Switch to Lead Tech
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

  it('edits ticket details via Edit Ticket FormSheet (updateTicket)', () => {
    renderOps();

    fireEvent.click(screen.getByRole('button', { name: 'Edit ticket TKT-2026-001' }));
    const form = screen.getByTestId('edit-ops-ticket-form');

    fireEvent.change(within(form).getByLabelText(/Customer Name/i), {
      target: { value: 'Raka Pratama Updated' },
    });
    fireEvent.change(within(form).getByLabelText(/Priority/i), {
      target: { value: 'b2b_sla' },
    });
    fireEvent.change(within(form).getByLabelText(/Cosmetic Notes/i), {
      target: { value: 'Backglass tape-secured at intake' },
    });
    fireEvent.change(within(form).getByLabelText(/Primary Symptom Summary/i), {
      target: { value: 'Swollen cell isolated pending replacement' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    const triageCol = screen.getByTestId('kanban-col-triage_hold');
    expect(within(triageCol).getByText(/Raka Pratama Updated/)).toBeInTheDocument();
    expect(screen.getByTestId('harness-tkt1-cosmetic')).toHaveTextContent(
      'Backglass tape-secured at intake'
    );
    expect(screen.getByTestId('harness-tkt1-symptom')).toHaveTextContent(
      'Swollen cell isolated pending replacement'
    );
  });

  it('reassigns technician and skill tier via Reassign FormSheet (reassignTicket)', () => {
    renderOps();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Lead Tech' }));
    const reassignBtn = screen.getByRole('button', { name: 'Reassign tech for TKT-2026-001' });
    expect(reassignBtn.className).toContain('bg-indigo-600');

    fireEvent.click(reassignBtn);
    const form = screen.getByTestId('reassign-ticket-form');

    fireEvent.change(within(form).getByLabelText(/Assigned Technician/i), {
      target: { value: 'tech-l4-budi' },
    });
    fireEvent.change(within(form).getByLabelText(/Required Skill Tier/i), {
      target: { value: 'L4' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Apply Assignment' }));

    const triageCol = screen.getByTestId('kanban-col-triage_hold');
    expect(within(triageCol).getByText(/Budi \(L3\/L4\)/)).toBeInTheDocument();
    expect(within(triageCol).getByText('L4')).toBeInTheDocument();
  });

  it('archives a ticket with audit reason, hides it by default, and reveals it with Show Archived toggle', () => {
    renderOps();

    fireEvent.click(screen.getByRole('button', { name: 'Archive ticket TKT-2026-005' }));
    const reasonBox = screen.getByPlaceholderText(/Enter audit reason/i);
    fireEvent.change(reasonBox, {
      target: { value: 'Customer cancelled walk-in repair' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Archive / Void Ticket' }));

    const opsRoot = screen.getByTestId('ops-root');
    expect(within(opsRoot).queryByText('TKT-2026-005')).not.toBeInTheDocument();

    const showArchivedBtn = screen.getByRole('button', { name: /Show Archived \(1\)/i });
    fireEvent.click(showArchivedBtn);

    expect(within(opsRoot).getByText('TKT-2026-005')).toBeInTheDocument();
    expect(
      within(opsRoot).getByText(/Archived: Customer cancelled walk-in repair/i)
    ).toBeInTheDocument();
  });

  it('shows role-matched Pending Approvals Queue and processes 1-click ApprovalDecisionModal', () => {
    renderOps();

    // Default owner sees commercial + technical approvals
    const queue = screen.getByTestId('pending-approvals-card');
    expect(within(queue).getByTestId('approval-item-APR-2026-001')).toBeInTheDocument();
    expect(within(queue).getByTestId('approval-item-APR-2026-003')).toBeInTheDocument();

    // Lead Tech sees only technical approvals (APR-2026-003, APR-2026-005)
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Lead Tech' }));
    expect(within(queue).queryByTestId('approval-item-APR-2026-001')).not.toBeInTheDocument();
    const qaExceptionCard = within(queue).getByTestId('approval-item-APR-2026-003');
    expect(qaExceptionCard).toBeInTheDocument();

    fireEvent.click(within(qaExceptionCard).getByRole('button', { name: /Review & Decide/i }));

    fireEvent.change(
      screen.getByPlaceholderText(/Required when rejecting; optional note when approving/i),
      { target: { value: 'Approved disclosure waiver by Lead Tech' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));

    expect(within(queue).queryByTestId('approval-item-APR-2026-003')).not.toBeInTheDocument();
    expect(
      within(screen.getByTestId('kanban-col-ready_for_pickup')).getByText('TKT-2026-006')
    ).toBeInTheDocument();
  });

  it('persists Urgent Walk-in Priority from Slide-Over Detail Drawer and scopes KPI strip to branchFilter', () => {
    renderOps();

    // Open Details drawer for TKT-2026-005 and toggle Urgent Walk-in Priority
    fireEvent.click(screen.getByRole('button', { name: 'Details for TKT-2026-005' }));
    fireEvent.click(screen.getByRole('button', { name: /Mark Urgent Walk-in Preempt/i }));
    expect(screen.getByRole('button', { name: /Clear Urgent Walk-in Priority/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Scope KPI by branch filter (bdg-dago has fewer tickets than all branches)
    const allCountText = screen.getByText('Active Tickets').closest('button')?.textContent ?? '';
    fireEvent.change(screen.getByLabelText('Filter Branch'), {
      target: { value: 'bdg-dago' },
    });
    const branchCountText = screen.getByText('Active Tickets').closest('button')?.textContent ?? '';
    expect(branchCountText).not.toBe(allCountText);
  });
});
