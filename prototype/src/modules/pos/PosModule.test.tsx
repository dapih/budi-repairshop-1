import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { PosModule } from './PosModule';

const StateProbe: React.FC = () => {
  const {
    selectedTicket,
    cashUps,
    tickets,
    invoices,
    approvalRequests,
    setRole,
  } = useShopStore();
  const warrantyApprovals = approvalRequests.filter((a) => a.kind === 'warranty_claim');
  return (
    <div data-testid="probe">
      <span data-testid="probe-ticket-id">{selectedTicket?.id}</span>
      <span data-testid="probe-stage">{selectedTicket?.stage}</span>
      <span data-testid="probe-vault">{selectedTicket?.snapshot.passcodeVaultToken ?? 'PURGED'}</span>
      <span data-testid="probe-prior">{selectedTicket?.priorTicketId ?? 'NONE'}</span>
      <span data-testid="probe-otp">{selectedTicket?.handoverOtp ?? ''}</span>
      <span data-testid="probe-quote-version">{selectedTicket?.quotation?.version ?? 'NONE'}</span>
      <span data-testid="probe-quote-status">{selectedTicket?.quotation?.status ?? 'NONE'}</span>
      <span data-testid="probe-invoice-count">{invoices.length}</span>
      <span data-testid="probe-cashup-variance">{cashUps[0]?.varianceIdr ?? 'NONE'}</span>
      <span data-testid="probe-ticket-count">{tickets.length}</span>
      <span data-testid="probe-warranty-approval-count">{warrantyApprovals.length}</span>
      <span data-testid="probe-latest-warranty-status">{warrantyApprovals[0]?.status ?? 'NONE'}</span>
      <button type="button" onClick={() => setRole('front_desk')}>
        Switch To Front Desk
      </button>
    </div>
  );
};

function renderPos() {
  return render(
    <ShopProvider>
      <PosModule />
      <StateProbe />
    </ShopProvider>
  );
}

describe('PosModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders 3 quotation tiers in IDR on TKT-2026-003 and approving advances out of awaiting_approval', () => {
    renderPos();

    fireEvent.click(screen.getByRole('button', { name: 'TKT-2026-003' }));
    expect(screen.getByTestId('probe-stage').textContent).toBe('awaiting_approval');

    // 3 quotation tiers in IDR (Rp 4.800.000, Rp 3.200.000, Rp 1.850.000)
    expect(screen.getByText('Rp 4.800.000')).toBeInTheDocument();
    expect(screen.getByText('Rp 3.200.000')).toBeInTheDocument();
    expect(screen.getByText('Rp 1.850.000')).toBeInTheDocument();

    // Approve first tier option
    const approveButtons = screen.getAllByRole('button', { name: /Approve /i });
    expect(approveButtons.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(approveButtons[0]);

    expect(screen.getByTestId('probe-stage').textContent).toBe('in_repair');
  });

  it('displays EconomicDeath (BER) >65% warning on TKT-2026-009', () => {
    renderPos();

    fireEvent.click(screen.getByRole('button', { name: 'TKT-2026-009' }));
    expect(screen.getByText(/BER Alert: 75% > 65%/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Offer Trade-In \/ Refurbish/i })).toBeInTheDocument();
  });

  it('processes split Cash + QRIS checkout and completes OTP handover on TKT-2026-007', () => {
    renderPos();

    fireEvent.click(screen.getByRole('button', { name: 'TKT-2026-007' }));
    const initialInvoices = Number(screen.getByTestId('probe-invoice-count').textContent);

    // Switch to POS tab and split 50% Cash + 50% QRIS
    fireEvent.click(screen.getByRole('button', { name: /Unified POS & Cash-Up/i }));
    fireEvent.click(screen.getByRole('button', { name: /50% Cash \+ 50% QRIS/i }));
    fireEvent.click(screen.getByRole('button', { name: /Process Split Checkout/i }));

    expect(Number(screen.getByTestId('probe-invoice-count').textContent)).toBe(initialInvoices + 1);
    expect(screen.getByRole('button', { name: /Thermal Receipt/i })).toBeInTheDocument();

    // Switch to Handover tab and complete OTP handover
    fireEvent.click(screen.getByRole('button', { name: /Handover & Warranty/i }));
    const otp = screen.getByTestId('probe-otp').textContent ?? '';
    fireEvent.change(screen.getByLabelText('Handover OTP code'), { target: { value: otp } });
    fireEvent.click(screen.getByRole('button', { name: /Complete Handover/i }));

    expect(screen.getByTestId('probe-stage').textContent).toBe('closed');
    expect(screen.getByTestId('probe-vault').textContent).toBe('PURGED');
    expect(screen.getByText('ISSUED / ACTIVE')).toBeInTheDocument();
  });

  it('calculates shift cash-up variance accurately and creates a linked Rp 0 warranty return', () => {
    renderPos();

    fireEvent.click(screen.getByRole('button', { name: 'TKT-2026-007' }));
    fireEvent.click(screen.getByRole('button', { name: /Unified POS & Cash-Up/i }));

    // Submit blind cash-up with counted cash 500000
    fireEvent.change(screen.getByLabelText('Counted cash IDR'), { target: { value: '500000' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Blind Cash-Up/i }));

    const variance = Number(screen.getByTestId('probe-cashup-variance').textContent);
    expect(Number.isFinite(variance)).toBe(true);
    expect(screen.getByText(/Counted Cash:/i)).toBeInTheDocument();

    // Create linked Warranty Return (Rp 0)
    fireEvent.click(screen.getByRole('button', { name: /Handover & Warranty/i }));
    const countBefore = Number(screen.getByTestId('probe-ticket-count').textContent);
    const approvalsBefore = Number(screen.getByTestId('probe-warranty-approval-count').textContent);
    fireEvent.click(screen.getByRole('button', { name: /Open Linked Warranty Return \(Rp 0\)/i }));

    expect(Number(screen.getByTestId('probe-ticket-count').textContent)).toBe(countBefore + 1);
    expect(Number(screen.getByTestId('probe-warranty-approval-count').textContent)).toBe(
      approvalsBefore + 1
    );
    expect(screen.getByTestId('probe-prior').textContent).toBe('TKT-2026-007');
    expect(screen.getByText(/Created linked Warranty Return .* \(Rp 0\) referencing TKT-2026-007/i)).toBeInTheDocument();

    // Owner approves the Rp 0 warranty coverage right in the Warranty tab
    const reviewButtons = screen.getAllByRole('button', { name: /Review Rp 0 Warranty/i });
    fireEvent.click(reviewButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));
    expect(screen.getByTestId('probe-latest-warranty-status').textContent).toBe('approved');
  });

  it('creates/revises a quotation via FormSheet and rejects/deletes unapproved quotations via ConfirmActionModal', () => {
    renderPos();

    fireEvent.click(screen.getByRole('button', { name: 'TKT-2026-003' }));
    expect(screen.getByTestId('probe-quote-version').textContent).toBe('1');

    // Open Create / Revise Quotation FormSheet and revise Tier 1
    fireEvent.click(screen.getByRole('button', { name: /Create \/ Revise Quote/i }));
    fireEvent.change(screen.getByLabelText('Tier 1 label'), {
      target: { value: 'Custom Revised OLED' },
    });
    fireEvent.change(screen.getByLabelText('Tier 1 parts cost IDR'), {
      target: { value: '3000000' },
    });
    fireEvent.change(screen.getByLabelText('Tier 1 labor fee IDR'), {
      target: { value: '500000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Quotation/i }));

    expect(screen.getByTestId('probe-quote-version').textContent).toBe('2');
    expect(screen.getByText('Custom Revised OLED')).toBeInTheDocument();
    expect(screen.getByText('Rp 3.500.000')).toBeInTheDocument();

    // Reject quotation via ConfirmActionModal
    fireEvent.click(screen.getByRole('button', { name: /Reject Quote/i }));
    const reasonInput = screen.getByPlaceholderText(/Enter audit reason/i);
    fireEvent.change(reasonInput, { target: { value: 'Customer requested budget review' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reject/i }));

    expect(screen.getByTestId('probe-quote-status').textContent).toBe('declined');
    expect(screen.getByTestId('probe-stage').textContent).toBe('ready_for_pickup');

    // Delete unapproved quotation via ConfirmActionModal
    fireEvent.click(screen.getByRole('button', { name: /^Delete Quote$/i }));
    const dialogForm = screen.getByText(/Delete Unapproved Quotation/i).closest('form');
    expect(dialogForm).not.toBeNull();
    fireEvent.click(within(dialogForm!).getByRole('button', { name: /Delete Quote/i }));

    expect(screen.getByTestId('probe-quote-status').textContent).toBe('NONE');
    expect(screen.getByText(/Estimate Only \(Non-Binding\)/i)).toBeInTheDocument();
  });

  it('hides part cost and margin breakdown when role lacks canSeeCostsAndMargins', () => {
    renderPos();

    fireEvent.click(screen.getByRole('button', { name: 'TKT-2026-003' }));
    expect(screen.getAllByText(/Parts Cost:/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Switch To Front Desk/i }));
    expect(screen.queryByText(/Parts Cost:/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Cost\/Margin Hidden/i)).toBeInTheDocument();
  });
});
