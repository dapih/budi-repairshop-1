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

    fireEvent.click(screen.getByRole('button', { name: /Layer 0\.5 Triage/i }));

    // TKT-2026-001 starts with T02='yes' and safetyHoldActive=true
    expect(screen.getByRole('alert')).toHaveTextContent(/SafetyHold/i);
    const t03Yes = screen.getByRole('button', { name: 'T03 YES' });
    const t03No = screen.getByRole('button', { name: 'T03 NO' });
    expect(t03Yes).toBeDisabled();
    expect(t03No).toBeDisabled();

    // Answer YES on T01 keeps T03 disabled
    fireEvent.click(screen.getByRole('button', { name: 'T01 YES' }));
    expect(t03Yes).toBeDisabled();

    // Clear both T01 and T02 to NO -> unlocks T03
    fireEvent.click(screen.getByRole('button', { name: 'T01 NO' }));
    fireEvent.click(screen.getByRole('button', { name: 'T02 NO' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'T03 YES' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'T03 NO' })).toBeEnabled();
  });

  it('creates a new walk-in ticket in the store and generates a QR custody slip preview', () => {
    renderIntake();

    const initialCount = Number(screen.getByTestId('ticket-count').textContent);

    fireEvent.change(screen.getByLabelText(/Customer Name/i), {
      target: { value: 'Dewi Lestari' },
    });
    fireEvent.change(screen.getByLabelText(/Phone \/ WhatsApp/i), {
      target: { value: '0812-5555-7788' },
    });
    fireEvent.click(screen.getByRole('button', { name: /mati total/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Create Walk-In Ticket & Generate QR Slip/i })
    );

    expect(Number(screen.getByTestId('ticket-count').textContent)).toBe(initialCount + 1);
    const slip = screen.getByTestId('qr-custody-slip');
    expect(slip).toHaveTextContent('Dewi Lestari');
    expect(slip).toHaveTextContent(/TKT-2026-/);
  });

  it('verifies ownership and stolen check on TKT-2026-004 via verifyOwnershipLockGate', () => {
    renderIntake();

    fireEvent.change(screen.getByLabelText(/Select Ticket for Triage/i), {
      target: { value: 'TKT-2026-004' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Layer 0\.5 Triage/i }));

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

    // Default policy is repair_mode_only -> raw passcode input hidden
    expect(screen.queryByLabelText(/AES-256 Vault Passcode/i)).not.toBeInTheDocument();
    expect(screen.getByText(/repair_mode_only active/i)).toBeInTheDocument();

    // Switch to assigned_tech_vault -> raw passcode input visible
    fireEvent.click(screen.getByRole('button', { name: 'set-assigned-tech-vault' }));
    expect(screen.getByLabelText(/AES-256 Vault Passcode/i)).toBeInTheDocument();

    // Switch back to repair_mode_only -> hidden again
    fireEvent.click(screen.getByRole('button', { name: 'set-repair-mode-only' }));
    expect(screen.queryByLabelText(/AES-256 Vault Passcode/i)).not.toBeInTheDocument();
  });

  it('edits customer and device cosmetic/symptom notes on the selected ticket via FormSheet', () => {
    renderIntake();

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

    fireEvent.click(screen.getByRole('button', { name: /Layer 0\.5 Triage/i }));
    const summary = screen.getByTestId('selected-ticket-summary');
    expect(summary).toHaveTextContent('Raka Pratama Revised (0812-9999-0000)');
    expect(summary).toHaveTextContent('Frame bezel slightly scratched near SIM tray');
    expect(summary).toHaveTextContent(
      'Swollen cell verified; customer requests rush battery swap'
    );
  });
});
