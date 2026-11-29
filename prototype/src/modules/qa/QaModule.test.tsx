import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { QaModule } from './QaModule';

const QaHarness: React.FC<{ initialTicketId?: string; userId?: string }> = ({
  initialTicketId,
  userId,
}) => {
  const { setSelectedTicketId, demoLogin, selectedTicket, auditLogs, approvalRequests, effectiveRole } =
    useShopStore();
  const initializedRef = React.useRef(false);

  React.useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      if (userId) {
        demoLogin(userId);
      }
      if (initialTicketId) {
        setSelectedTicketId(initialTicketId);
      }
    }
  }, [initialTicketId, userId, setSelectedTicketId, demoLogin]);

  return (
    <div>
      <div data-testid="qa-role">{effectiveRole}</div>
      <div data-testid="current-stage">{selectedTicket?.stage}</div>
      <div data-testid="tamper-seal-saved">{selectedTicket?.qaSignoff?.tamperSealId ?? ''}</div>
      <div data-testid="ip-disclosure-saved">
        {String(Boolean(selectedTicket?.qaSignoff?.ipDisclosureSigned))}
      </div>
      <div data-testid="rework-audit-count">
        {auditLogs.filter((a) => a.action === 'INTERNAL_REWORK').length}
      </div>
      <div data-testid="qa-exception-count">
        {approvalRequests.filter((a) => a.kind === 'qa_exception').length}
      </div>
      <button type="button" onClick={() => demoLogin('USR-LEAD')}>
        Switch to Lead Tech
      </button>
      <QaModule />
    </div>
  );
};

describe('QaModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders TKT-2026-006 Intake-vs-QA diff showing Microphone regression and blocks release on Step 3', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" />
      </ShopProvider>
    );

    expect(screen.getByText('REGRESSION HARD BLOCK')).toBeInTheDocument();
    expect(screen.getByText(/REGRESSION \(pass .* fail\)/i)).toBeInTheDocument();
    expect(screen.getByTestId('current-stage')).toHaveTextContent('qa_qc');

    // Step to 3 (Seal & Sign-Off)
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-1' }));

    expect(
      screen.getByText(/Regression Hard Block: intake pass item failed in QA/i)
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-stage')).toHaveTextContent('qa_qc');
  });

  it('requires non-empty block reason when selecting Unable to Test via single 4-button row', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" />
      </ShopProvider>
    );

    const micCard = screen.getByTestId('qc-checkpoint-mic');
    const unableBtn = micCard.querySelectorAll('button')[2];
    fireEvent.click(unableBtn);

    const saveBtn = screen.getByRole('button', { name: 'Save Outcome' });
    fireEvent.click(saveBtn);

    expect(
      screen.getByText(/Please enter why this check could not be tested/i)
    ).toBeInTheDocument();

    const reasonInput = screen.getByLabelText('Block reason for mic');
    fireEvent.change(reasonInput, { target: { value: 'Customer declined mic mesh cleaning' } });
    fireEvent.click(saveBtn);

    expect(
      screen.queryByText(/Please enter why this check could not be tested/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Customer declined mic mesh cleaning/i)).toBeInTheDocument();
  });

  it('sends TKT-2026-006 to Internal Rework in Step 2 with WORKMANSHIP cause code and logs audit event', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" />
      </ShopProvider>
    );

    const beforeCount = Number(screen.getByTestId('rework-audit-count').textContent);

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.change(screen.getByLabelText('Rework Cause Code'), {
      target: { value: 'WORKMANSHIP' },
    });
    fireEvent.change(screen.getByLabelText('Rework Bench Instructions'), {
      target: { value: 'Reseat bottom mic flex cable' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send to Internal Rework/i }));

    expect(screen.getByTestId('current-stage')).toHaveTextContent('in_repair');
    expect(Number(screen.getByTestId('rework-audit-count').textContent)).toBe(beforeCount + 1);
    expect(screen.getByText(/Rework #1 \(WORKMANSHIP\)/i)).toBeInTheDocument();
  });

  it('enforces OEM calibration & mandatory IP disclosure before QC-2 sign-off and persists tamperSealId', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-007" />
      </ShopProvider>
    );

    // Step 2: Calibration
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    const reqCalCheckbox = screen.getByLabelText(
      /OEM calibration required for this repair/i
    ) as HTMLInputElement;
    if (!reqCalCheckbox.checked) {
      fireEvent.click(reqCalCheckbox);
    }
    const calVerifiedCheckbox = screen.getByLabelText(
      /Calibration & OEM pairing verified/i
    ) as HTMLInputElement;
    if (calVerifiedCheckbox.checked) {
      fireEvent.click(calVerifiedCheckbox);
    }

    // Step 3: Sign-off blocked by unverified calibration
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-2' }));
    expect(
      screen.getByText(/OEM calibration is required and has not been verified/i)
    ).toBeInTheDocument();

    // Go back to Step 2 and verify calibration
    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Verify Calibration' }));

    // Step 3: Blocked until IP disclosure is checked
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    const ipCheckbox = screen.getByLabelText(
      /IP water-resistance non-recertification disclosure/i
    ) as HTMLInputElement;
    if (ipCheckbox.checked) {
      fireEvent.click(ipCheckbox);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-2' }));
    expect(
      screen.getByText(/Acknowledge the water-resistance disclosure/i)
    ).toBeInTheDocument();

    fireEvent.click(ipCheckbox);
    fireEvent.change(screen.getByLabelText(/Warranty Tamper Seal ID/i), {
      target: { value: 'SEAL-VERIFIED-777' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-2' }));

    expect(screen.getAllByText(/QC2 signed off/i).length).toBeGreaterThan(0);
    expect(screen.getByTestId('tamper-seal-saved')).toHaveTextContent('SEAL-VERIFIED-777');
    expect(screen.getByTestId('ip-disclosure-saved')).toHaveTextContent('true');
  });

  it('enforces qc_tester Four-Eyes authority, submits Request QA Exception, and lets lead_tech approve via ApprovalDecisionModal', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" userId="USR-QC" />
      </ShopProvider>
    );

    expect(screen.getByTestId('qa-role')).toHaveTextContent('qc_tester');
    expect(screen.getByTestId('four-eyes-banner')).toHaveTextContent(
      /QC \/ Tester owns independent QC-2 sign-off/i
    );

    const beforeExceptions = Number(screen.getByTestId('qa-exception-count').textContent);

    // Step 2: Request QA Exception
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    fireEvent.click(screen.getByRole('button', { name: /Request QA Exception/i }));
    fireEvent.change(screen.getByLabelText(/Pre-Existing Defect & Disclosure Notes/i), {
      target: { value: 'Customer confirmed bottom mic grille was clogged pre-intake.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Exception Request/i }));

    expect(Number(screen.getByTestId('qa-exception-count').textContent)).toBe(beforeExceptions + 1);
    expect(screen.getByText(/Submitted QA Exception Request/i)).toBeInTheDocument();

    // Step 3: qc_tester cannot sign QC-1
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(screen.getByRole('button', { name: 'Sign Off QC-1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sign Off QC-2' })).not.toBeDisabled();

    // Switch to Lead Tech to review and approve
    fireEvent.click(screen.getByRole('button', { name: /Switch to Lead Tech/i }));
    expect(screen.getByTestId('qa-role')).toHaveTextContent('lead_tech');
    expect(screen.getByTestId('pending-qa-exception-card')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Review & Decide Exception/i }));
    fireEvent.change(
      screen.getByPlaceholderText(/Required when rejecting; optional note when approving/i),
      { target: { value: 'Customer signed pre-existing mic disclosure waiver.' } }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    expect(screen.getByTestId('current-stage')).toHaveTextContent('ready_for_pickup');
    expect(screen.getByText(/released to Ready for Pickup/i)).toBeInTheDocument();
  });

  it('allows lead_tech to reject pending QA exception into in_repair and keeps >=40px outcome buttons', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" userId="USR-LEAD" />
      </ShopProvider>
    );

    const micCard = screen.getByTestId('qc-checkpoint-mic');
    expect(micCard).toBeInTheDocument();
    const passButtons = screen.getAllByRole('button', { name: 'Pass' });
    expect(passButtons.length).toBeGreaterThan(0);
    expect(passButtons[0].className).toContain('min-h-[40px]');

    fireEvent.click(screen.getByRole('button', { name: /Review & Decide Exception/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByText(/Rejection reason is mandatory/i)).toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText(/Required when rejecting; optional note when approving/i),
      { target: { value: 'Mic failed after sub-board swap; rework required.' } }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    expect(screen.getByTestId('current-stage')).toHaveTextContent('in_repair');
    expect(screen.getByText(/returned to In Repair/i)).toBeInTheDocument();
  });
});
