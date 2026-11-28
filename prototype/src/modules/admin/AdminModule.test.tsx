import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { AdminModule, moduleDescriptor } from './AdminModule';

const StoreInspector: React.FC = () => {
  const { policy, invoices, tickets, setRole } = useShopStore();
  return (
    <div data-testid="store-inspector">
      <button type="button" onClick={() => setRole('superadmin')}>
        Act As Superadmin
      </button>
      <button type="button" onClick={() => setRole('owner')}>
        Act As Owner
      </button>
      <button type="button" onClick={() => setRole('front_desk')}>
        Act As Front Desk
      </button>
      <span data-testid="policy-shopMode">{policy.shopMode}</span>
      <span data-testid="policy-passcodePolicy">{policy.passcodePolicy}</span>
      <span data-testid="invoice-count">{invoices.length}</span>
      <span data-testid="invoice-total">
        {invoices.reduce((acc, inv) => acc + inv.totalIdr, 0)}
      </span>
      <span data-testid="ticket-count">{tickets.length}</span>
    </div>
  );
};

function renderAdmin() {
  return render(
    <ShopProvider>
      <AdminModule />
      <StoreInspector />
    </ShopProvider>
  );
}

describe('AdminModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports valid moduleDescriptor with id admin, order 10, and iconName Sliders', () => {
    expect(moduleDescriptor.id).toBe('admin');
    expect(moduleDescriptor.order).toBe(10);
    expect(moduleDescriptor.iconName).toBe('Sliders');
    expect(moduleDescriptor.Component).toBe(AdminModule);
  });

  it('renders all 8 contesting policy controls and updates shopMode & passcodePolicy in store', () => {
    renderAdmin();

    const policyKeys = [
      'shopMode',
      'passcodePolicy',
      'workflowEnforcement',
      'stockMode',
      'tkmsMode',
      'commsChannel',
      'pricingPolicy',
      'specialOrderDeposit',
    ];
    for (const key of policyKeys) {
      expect(screen.getByTestId(`policy-card-${key}`)).toBeInTheDocument();
    }

    const shopModeCard = screen.getByTestId('policy-card-shopMode');
    fireEvent.click(within(shopModeCard).getByRole('button', { name: /Solo Counter/i }));
    expect(screen.getByTestId('policy-shopMode')).toHaveTextContent('solo_counter');

    const passcodeCard = screen.getByTestId('policy-card-passcodePolicy');
    fireEvent.click(within(passcodeCard).getByRole('button', { name: /Owner-Only Vault/i }));
    expect(screen.getByTestId('policy-passcodePolicy')).toHaveTextContent('owner_only_vault');
  });

  it('displays hash-chained audit log and verifies chain integrity', () => {
    renderAdmin();

    expect(screen.getByText(/AUD-0001/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Verify Hash Chain/i }));

    expect(screen.getByText(/Intact \(\d+ entries verified\)/i)).toBeInTheDocument();
  });

  it('queues an offline operation and syncs it via syncOfflineQueue', () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('button', { name: /Queue Stock Reserve/i }));
    expect(screen.getByText(/Reserve SKU-IP14PM-OLED \(Offline\)/i)).toBeInTheDocument();
    expect(screen.getByText('queued')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Sync Queue/i }));
    expect(screen.getByText('conflict')).toBeInTheDocument();
    expect(screen.getByText(/Server-authoritative stock already reserved/i)).toBeInTheDocument();
  });

  it('executes UU PDP DSR PII Erasure while preserving statutory financial totals', () => {
    renderAdmin();

    const initialInvoiceCount = screen.getByTestId('invoice-count').textContent;
    const initialInvoiceTotal = screen.getByTestId('invoice-total').textContent;
    const initialTicketCount = screen.getByTestId('ticket-count').textContent;

    const select = screen.getByLabelText(/Select Customer Record/i) as HTMLSelectElement;
    const targetCustomerId = select.value;

    fireEvent.click(screen.getByRole('button', { name: /Execute DSR PII Erasure/i }));

    expect(screen.getByText(`[REDACTED-${targetCustomerId}]`)).toBeInTheDocument();
    expect(screen.getByText('PII Redacted')).toBeInTheDocument();
    expect(screen.getByTestId('invoice-count')).toHaveTextContent(initialInvoiceCount!);
    expect(screen.getByTestId('invoice-total')).toHaveTextContent(initialInvoiceTotal!);
    expect(screen.getByTestId('ticket-count')).toHaveTextContent(initialTicketCount!);
  });

  it('supports Users & Roles CRUD while preventing owner from creating or elevating superadmin', () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('tab', { name: /Users & Roles/i }));
    expect(screen.getByTestId('admin-users-panel')).toBeInTheDocument();
    expect(screen.getByTestId('user-row-superadmin')).toBeInTheDocument();
    expect(screen.getByTestId('user-row-owner')).toBeInTheDocument();

    // Owner cannot select superadmin role when creating a user
    fireEvent.click(screen.getByRole('button', { name: /Insert User/i }));
    const roleSelect = screen.getByLabelText(/^Role$/i) as HTMLSelectElement;
    const roleOptions = Array.from(roleSelect.options).map((o) => o.value);
    expect(roleOptions).not.toContain('superadmin');

    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'tech_dewi' } });
    fireEvent.change(screen.getByLabelText(/Display Name/i), { target: { value: 'Dewi Test' } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: 'dewi@budirepair.id' } });
    fireEvent.change(roleSelect, { target: { value: 'tech_l2' } });
    fireEvent.click(screen.getByRole('button', { name: /Create User/i }));

    const createdRow = screen.getByTestId('user-row-tech_dewi');
    expect(within(createdRow).getByText('Dewi Test')).toBeInTheDocument();
    expect(within(createdRow).getByText('Active')).toBeInTheDocument();

    // Edit user
    fireEvent.click(within(createdRow).getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText(/Display Name/i), { target: { value: 'Dewi Updated' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
    expect(within(screen.getByTestId('user-row-tech_dewi')).getByText('Dewi Updated')).toBeInTheDocument();

    // Deactivate user via ConfirmActionModal
    fireEvent.click(within(screen.getByTestId('user-row-tech_dewi')).getByRole('button', { name: /Deactivate/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Deactivate/i }));
    expect(within(screen.getByTestId('user-row-tech_dewi')).getByText('Inactive')).toBeInTheDocument();

    // Superadmin can select superadmin role
    fireEvent.click(screen.getByRole('button', { name: /Act As Superadmin/i }));
    fireEvent.click(screen.getByRole('button', { name: /Insert User/i }));
    const superRoleOptions = Array.from(
      (screen.getByLabelText(/^Role$/i) as HTMLSelectElement).options
    ).map((o) => o.value);
    expect(superRoleOptions).toContain('superadmin');
  });

  it('filters and decides approval requests via ApprovalDecisionModal in Approvals Console', () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('tab', { name: /Approvals/i }));
    expect(screen.getByTestId('admin-approvals-panel')).toBeInTheDocument();
    expect(screen.getByTestId('approval-card-APR-2026-001')).toBeInTheDocument();

    // Approve APR-2026-001
    fireEvent.click(
      within(screen.getByTestId('approval-card-APR-2026-001')).getByRole('button', {
        name: /Review & Decide/i,
      })
    );
    fireEvent.change(screen.getByPlaceholderText(/Required when rejecting/i), {
      target: { value: 'PO budget cleared by owner' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));

    // Reject APR-2026-002
    fireEvent.click(
      within(screen.getByTestId('approval-card-APR-2026-002')).getByRole('button', {
        name: /Review & Decide/i,
      })
    );
    fireEvent.change(screen.getByPlaceholderText(/Required when rejecting/i), {
      target: { value: 'Recount bin B2 before adjusting' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Reject$/i }));

    const filterGroup = screen.getByRole('group', { name: /Filter Approvals/i });
    fireEvent.click(within(filterGroup).getByRole('button', { name: /Approved/i }));
    expect(screen.getByTestId('approval-card-APR-2026-001')).toBeInTheDocument();
    expect(screen.queryByTestId('approval-card-APR-2026-002')).not.toBeInTheDocument();

    fireEvent.click(within(filterGroup).getByRole('button', { name: /Rejected/i }));
    expect(screen.getByTestId('approval-card-APR-2026-002')).toBeInTheDocument();
    expect(screen.queryByTestId('approval-card-APR-2026-001')).not.toBeInTheDocument();

    // Unauthorized role cannot decide pending items
    fireEvent.click(within(filterGroup).getByRole('button', { name: /Pending/i }));
    fireEvent.click(screen.getByRole('button', { name: /Act As Front Desk/i }));
    expect(
      within(screen.getByTestId('approval-card-APR-2026-003')).queryByRole('button', {
        name: /Review & Decide/i,
      })
    ).not.toBeInTheDocument();
  });

  it('gates SQLite WASM DB Inspector to superadmin and runs read-only SQL queries while blocking writes', async () => {
    renderAdmin();

    fireEvent.click(screen.getByRole('tab', { name: /SQLite DB/i }));
    expect(screen.getByTestId('sqlite-gated-notice')).toBeInTheDocument();
    expect(screen.queryByLabelText(/SQL Query/i)).not.toBeInTheDocument();

    // Switch to superadmin
    fireEvent.click(screen.getByRole('button', { name: /Act As Superadmin/i }));
    expect(screen.getByTestId('admin-sqlite-panel')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/DB: ready/i)).toBeInTheDocument();
    });

    // Run default SELECT query
    const sqlInput = screen.getByLabelText(/SQL Query/i) as HTMLTextAreaElement;
    expect(sqlInput.value).toBe('SELECT id, stage, branch_id FROM tickets;');
    fireEvent.click(screen.getByRole('button', { name: /Run Query/i }));

    const resultsBox = screen.getByTestId('sql-results');
    expect(within(resultsBox).getByText('TKT-2026-001')).toBeInTheDocument();

    // Read-only guard blocks write queries
    fireEvent.change(sqlInput, { target: { value: 'DELETE FROM tickets;' } });
    fireEvent.click(screen.getByRole('button', { name: /Run Query/i }));
    expect(screen.getByTestId('sql-error')).toHaveTextContent(/Read-only guard/i);

    // Export and Reset Demo DB work cleanly
    fireEvent.click(screen.getByRole('button', { name: /Export \.sqlite/i }));
    expect(screen.getByText(/Exported \.sqlite snapshot/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset Demo DB/i }));
    expect(screen.getByText(/Demo database reset/i)).toBeInTheDocument();
  });
});
