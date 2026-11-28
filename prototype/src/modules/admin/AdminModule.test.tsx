import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { AdminModule, moduleDescriptor } from './AdminModule';

const StoreInspector: React.FC = () => {
  const { policy, invoices, tickets } = useShopStore();
  return (
    <div data-testid="store-inspector">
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
});
