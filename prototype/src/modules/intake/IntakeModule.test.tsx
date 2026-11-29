import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { IntakeModule, moduleDescriptor } from './IntakeModule';

const StoreHarness: React.FC = () => {
  const { tickets, selectedTicket, updatePolicy } = useShopStore();
  return (
    <div>
      <div data-testid="ticket-count">{tickets.length}</div>
      <div data-testid="selected-stage">{selectedTicket?.stage ?? 'none'}</div>
      <div data-testid="lock-hold">{String(selectedTicket?.triage.lockHoldActive)}</div>
      <div data-testid="selected-customer-name">{selectedTicket?.customer.name ?? ''}</div>
      <div data-testid="selected-cosmetic-notes">{selectedTicket?.custody.cosmeticNotes ?? ''}</div>
      <div data-testid="selected-symptom-summary">{selectedTicket?.issues[0]?.symptomSummary ?? ''}</div>
      <div data-testid="selected-photos">{selectedTicket?.custody.photosCaptured ?? 0}</div>
      <div data-testid="selected-signature">{selectedTicket?.consent.signatureName ?? ''}</div>
      <button
        type="button"
        onClick={() => updatePolicy('passcodePolicy', 'assigned_tech_vault')}
      >
        set-assigned-tech-vault
      </button>
      <button
        type="button"
        onClick={() => updatePolicy('passcodePolicy', 'repair_mode_only')}
      >
        set-repair-mode-only
      </button>
      <IntakeModule />
    </div>
  );
};

function renderIntake() {
  return render(
    <ShopProvider>
      <StoreHarness />
    </ShopProvider>
  );
}

describe('IntakeModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports valid moduleDescriptor for intake with ClipboardList icon', () => {
    expect(moduleDescriptor.id).toBe('intake');
    expect(moduleDescriptor.order).toBe(2);
    expect(moduleDescriptor.iconName).toBe('ClipboardList');
  });

  it('displays SafetyHold and locks T03 when T01 or T02 is YES, and unlocks T03 when both T01 and T02 are NO', () => {
    renderIntake();

    fireEvent.click(screen.getByRole('tab', { name: /Layer 0\.5 Safety Triage/i }));

    // TKT-2026-001 starts with T02='yes' and safetyHoldActive=true
    expect(screen.getByRole('alert')).toHaveTextContent(/SafetyHold/i);
    const t03Yes = screen.getByRole('button', { name: 'T03 YES' });
    const t03No = screen.getByRole('button', { name: 'T03 NO' });
    expect(t03Yes).toBeDisabled();
    expect(t03No).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'T01 YES' }));
    expect(t03Yes).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'T01 NO' }));
    fireEvent.click(screen.getByRole('button', { name: 'T02 NO' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'T03 YES' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'T03 NO' })).toBeEnabled();
  });

  it('walks through the 5-step intake wizard, persists all custody/consent fields, and generates QR custody slip', () => {
    renderIntake();

    const initialCount = Number(screen.getByTestId('ticket-count').textContent);

    // Step 1: Customer & Device
    fireEvent.change(screen.getByLabelText(/Customer Name/i), {
      target: { value: 'Dewi Lestari' },
    });
    fireEvent.change(screen.getByLabelText(/Phone \/ WhatsApp/i), {
      target: { value: '0812-5555-7788' },
    });
    fireEvent.change(screen.getByLabelText(/Device Brand/i), {
      target: { value: 'Samsung' },
    });
    fireEvent.change(screen.getByLabelText(/^Model$/i), {
      target: { value: 'Galaxy A54 5G' },
    });
    fireEvent.change(screen.getByLabelText(/IMEI Number/i), {
      target: { value: '354829104829118' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 2: Safety & Problem
    fireEvent.click(screen.getByRole('button', { name: /Won't turn on/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 3: Condition Check (capture 2 photos & cosmetic notes)
    fireEvent.click(screen.getByRole('button', { name: /Photo slot 1/i }));
    fireEvent.click(screen.getByRole('button', { name: /Photo slot 2/i }));
    fireEvent.change(screen.getByLabelText(/Cosmetic Notes/i), {
      target: { value: 'Minor scuff on corner bezel' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 4: Access & Consent (explicit customer acknowledgment & signature)
    fireEvent.click(screen.getByLabelText(/data backup is my responsibility/i));
    fireEvent.change(screen.getByLabelText(/Customer Full Name Signature/i), {
      target: { value: 'Dewi Lestari' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 5: Review & Create
    fireEvent.click(
      screen.getByRole('button', { name: /Create Walk-In Ticket & Generate QR Slip/i })
    );

    expect(Number(screen.getByTestId('ticket-count').textContent)).toBe(initialCount + 1);
    expect(screen.getByTestId('selected-photos')).toHaveTextContent('2');
    expect(screen.getByTestId('selected-cosmetic-notes')).toHaveTextContent(
      'Minor scuff on corner bezel'
    );
    expect(screen.getByTestId('selected-signature')).toHaveTextContent('Dewi Lestari');

    const slip = screen.getByTestId('qr-custody-slip');
    expect(slip).toHaveTextContent('Dewi Lestari');
    expect(slip).toHaveTextContent(/TKT-2026-/);
  });

  it('verifies ownership and stolen check on TKT-2026-004 via verifyOwnershipLockGate', () => {
    renderIntake();

    fireEvent.click(screen.getByRole('tab', { name: /Layer 0\.5 Safety Triage/i }));
    fireEvent.change(screen.getByLabelText(/Select Ticket for Triage/i), {
      target: { value: 'TKT-2026-004' },
    });

    expect(screen.getByTestId('lock-hold')).toHaveTextContent('true');
    expect(screen.getByTestId('selected-stage')).toHaveTextContent('triage_hold');

    fireEvent.click(screen.getByLabelText(/Ownership Verified/i));
    fireEvent.click(screen.getByLabelText(/Stolen \/ Blacklist Check Passed/i));
    fireEvent.click(
      screen.getByRole('button', { name: /Verify Ownership & Unlock Gate/i })
    );

    expect(screen.getByTestId('lock-hold')).toHaveTextContent('false');
    expect(screen.getByTestId('selected-stage')).toHaveTextContent('diagnosis');
  });

  it('hides raw passcode entry when passcodePolicy is repair_mode_only and shows it when assigned_tech_vault', () => {
    renderIntake();

    // Advance directly to Step 4 (Device Access & Consent)
    fireEvent.change(screen.getByLabelText(/Customer Name/i), { target: { value: 'Budi' } });
    fireEvent.change(screen.getByLabelText(/Phone \/ WhatsApp/i), { target: { value: '0812000' } });
    fireEvent.change(screen.getByLabelText(/Device Brand/i), { target: { value: 'Apple' } });
    fireEvent.change(screen.getByLabelText(/^Model$/i), { target: { value: 'iPhone 13' } });
    fireEvent.click(screen.getByLabelText(/Device dead \/ IMEI unreadable/i));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    expect(screen.queryByLabelText(/AES-256 Vault Passcode/i)).not.toBeInTheDocument();
    expect(screen.getByText(/repair_mode_only active/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'set-assigned-tech-vault' }));
    fireEvent.click(screen.getByRole('button', { name: /Encrypted Passcode Vault/i }));
    expect(screen.getByLabelText(/AES-256 Vault Passcode/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'set-repair-mode-only' }));
    expect(screen.queryByLabelText(/AES-256 Vault Passcode/i)).not.toBeInTheDocument();
  });

  it('edits customer and device cosmetic/symptom notes on the selected ticket via FormSheet', () => {
    renderIntake();

    fireEvent.click(screen.getByRole('tab', { name: /Layer 0\.5 Safety Triage/i }));
    fireEvent.click(screen.getByRole('button', { name: /Edit Customer \/ Device Info/i }));
    const editForm = screen.getByTestId('edit-intake-ticket-form');

    fireEvent.change(within(editForm).getByLabelText(/Customer Name/i), {
      target: { value: 'Raka Pratama Revised' },
    });
    fireEvent.change(within(editForm).getByLabelText(/Phone \/ WhatsApp/i), {
      target: { value: '0812-9999-0000' },
    });
    fireEvent.change(within(editForm).getByLabelText(/Cosmetic Notes/i), {
      target: { value: 'Frame bezel slightly scratched near SIM tray' },
    });
    fireEvent.change(within(editForm).getByLabelText(/Symptom Summary/i), {
      target: { value: 'Swollen cell verified; customer requests rush battery swap' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Info' }));

    expect(screen.getByTestId('selected-customer-name')).toHaveTextContent('Raka Pratama Revised');
    expect(screen.getByTestId('selected-cosmetic-notes')).toHaveTextContent(
      'Frame bezel slightly scratched near SIM tray'
    );
    expect(screen.getByTestId('selected-symptom-summary')).toHaveTextContent(
      'Swollen cell verified; customer requests rush battery swap'
    );

    const summary = screen.getByTestId('selected-ticket-summary');
    expect(summary).toHaveTextContent('Raka Pratama Revised (0812-9999-0000)');
    expect(summary).toHaveTextContent('Frame bezel slightly scratched near SIM tray');
    expect(summary).toHaveTextContent(
      'Swollen cell verified; customer requests rush battery swap'
    );
  });
});
