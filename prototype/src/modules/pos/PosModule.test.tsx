import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  return (
    <div data-testid="probe">
      <div data-testid="probe-ticket-id">{selectedTicket?.id}</div>
      <div data-testid="probe-stage">{selectedTicket?.stage}</div>
      <div data-testid="probe-quote-status">
        {selectedTicket?.quotation?.status ?? 'none'}
      </div>
      <div data-testid="probe-quote-count">
        {selectedTicket?.quotation?.options.length ?? 0}
      </div>
      <div data-testid="probe-otp">{selectedTicket?.handoverOtp ?? ''}</div>
      <div data-testid="probe-passcode-token">
        {selectedTicket?.snapshot.passcodeVaultToken ?? 'purged'}
      </div>
      <div data-testid="probe-cashup-count">{cashUps.length}</div>
      <div data-testid="probe-invoice-count">{invoices.length}</div>
      <div data-testid="probe-last-invoice-items">
        {invoices[invoices.length - 1]?.items
          .map((i) => `${i.label}x${i.qty}`)
          .join('|') ?? ''}
      </div>
      <div data-testid="probe-ticket-count">{tickets.length}</div>
      <div data-testid="probe-warranty-approval-status">
        {approvalRequests.find((a) => a.kind === 'warranty_claim')?.status ??
          'none'}
      </div>
      <button
        type="button"
        data-testid="probe-role-frontdesk"
        onClick={() => setRole('front_desk')}
      >
        Set Front Desk
      </button>
      <button
        type="button"
        data-testid="probe-role-owner"
        onClick={() => setRole('owner')}
      >
        Set Owner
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

describe('PosModule (Quoting, Checkout & Handover)', () => {
  it('displays BER feasibility warning and supports Quote CRUD & unified Decline modal', async () => {
    renderPos();

    const ticketSelect = screen.getByLabelText('Select ticket for POS');
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-009' } });
    expect(screen.getByTestId('probe-ticket-id')).toHaveTextContent(
      'TKT-2026-009'
    );
    expect(
      screen.getByText(/Repair Exceeds 65% of Device Value/i)
    ).toBeInTheDocument();

    // Switch back to TKT-2026-003 for Quote CRUD
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-003' } });
    fireEvent.click(screen.getByRole('button', { name: /Revise Quote|Create Quote/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Option/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Quotation/i }));

    await waitFor(() => {
      expect(screen.getByTestId('probe-quote-count')).toHaveTextContent('4');
    });

    // Unified Decline / Reject Quote modal
    fireEvent.click(
      screen.getByRole('button', { name: /Decline \/ Reject Quote/i })
    );
    const reasonInput = screen.getByPlaceholderText(/Enter audit reason/i);
    fireEvent.change(reasonInput, {
      target: { value: 'Customer felt price too high' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Decline & Check Fee/i })
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe-quote-status')).toHaveTextContent(
        'declined'
      );
      expect(screen.getByTestId('probe-stage')).toHaveTextContent(
        'ready_for_pickup'
      );
    });
  });

  it('walks through the 3-step Checkout & Handover Wizard with retail cart controls, itemized invoice, unchecked co-tests, and masked OTP', async () => {
    renderPos();

    const ticketSelect = screen.getByLabelText('Select ticket for POS');
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-007' } });

    // Open Checkout & Handover tab
    fireEvent.click(screen.getByRole('tab', { name: /Checkout & Handover/i }));

    // Step 1: Add Ceramic Tempered Glass, adjust qty (+ then -), add Fast Charger and remove it
    fireEvent.click(
      screen.getByRole('button', { name: /Ceramic Tempered Glass/i })
    );
    fireEvent.click(
      screen.getByLabelText('Increase quantity for Ceramic Tempered Glass')
    );
    fireEvent.click(
      screen.getByRole('button', { name: /20W USB-C PD Fast Charger/i })
    );
    fireEvent.click(screen.getByLabelText('Remove 20W USB-C PD Fast Charger'));
    fireEvent.click(
      screen.getByLabelText('Decrease quantity for Ceramic Tempered Glass')
    );

    // Step 2: Split Payment
    fireEvent.click(screen.getByRole('button', { name: /Next: Payment/i }));
    fireEvent.click(screen.getByRole('button', { name: /50% Cash \+ 50% QRIS/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Process Split Checkout/i })
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe-invoice-count')).toHaveTextContent('2');
      expect(screen.getByTestId('probe-last-invoice-items')).toHaveTextContent(
        /Ceramic Tempered Glassx1/
      );
    });

    // Step 3: Verify Co-tests start unchecked and OTP is masked without leaking OTP value
    fireEvent.click(screen.getByRole('button', { name: /Next: Handover/i }));
    const otpValue = screen.getByTestId('probe-otp').textContent ?? '';
    expect(otpValue.length).toBeGreaterThan(0);

    const otpInput = screen.getByLabelText(
      'Handover OTP code'
    ) as HTMLInputElement;
    expect(otpInput.type).toBe('password');
    expect(otpInput.placeholder).not.toContain(otpValue);
    expect(screen.queryByText(`OTP: ${otpValue}`)).not.toBeInTheDocument();

    // Attempting handover before checking all 4 co-tests fails
    fireEvent.change(otpInput, { target: { value: otpValue } });
    fireEvent.click(screen.getByRole('button', { name: /Complete Handover/i }));
    expect(
      screen.getByText(/Verify all 4 customer co-test checks/i)
    ).toBeInTheDocument();

    // Check all 4 co-tests and complete handover
    fireEvent.click(screen.getByLabelText(/Display & Touch Verified/i));
    fireEvent.click(screen.getByLabelText(/Charging & Battery Verified/i));
    fireEvent.click(screen.getByLabelText(/Speaker & Mic Verified/i));
    fireEvent.click(screen.getByLabelText(/Biometrics & Camera Verified/i));
    fireEvent.click(screen.getByRole('button', { name: /Complete Handover/i }));

    await waitFor(() => {
      expect(screen.getByTestId('probe-stage')).toHaveTextContent('closed');
      expect(screen.getByTestId('probe-passcode-token')).toHaveTextContent(
        'purged'
      );
    });
  });

  it('records End-of-Shift Cash Count inside SlideOverDrawer and opens a 2-step Rp 0 Warranty Return', async () => {
    renderPos();

    // End-of-Shift Cash Count drawer
    fireEvent.click(
      screen.getByRole('button', { name: /End-of-Shift Cash Count/i })
    );
    fireEvent.change(screen.getByLabelText('Counted cash IDR'), {
      target: { value: '1250000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Cash Count/i }));

    await waitFor(() => {
      expect(screen.getByTestId('probe-cashup-count')).toHaveTextContent('1');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // 2-Step Warranty Return Wizard
    const beforeCount = Number(
      screen.getByTestId('probe-ticket-count').textContent
    );
    fireEvent.click(screen.getByRole('tab', { name: /Warranty Claims/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Next: Return Symptom/i })
    );
    fireEvent.change(screen.getByLabelText('Warranty return reason'), {
      target: { value: 'Touch sensitivity degraded in lower corner' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Open Linked Warranty Return/i })
    );

    await waitFor(() => {
      expect(
        Number(screen.getByTestId('probe-ticket-count').textContent)
      ).toBe(beforeCount + 1);
    });
  });

  it('masks internal costs and disables discount edits for Front Desk role', () => {
    renderPos();
    fireEvent.click(screen.getByTestId('probe-role-frontdesk'));
    expect(
      screen.getByText(/Cost & Margin Hidden/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Checkout & Handover/i }));
    const discountInput = screen.getByLabelText('Discount percentage');
    expect(discountInput).toBeDisabled();
  });
});
