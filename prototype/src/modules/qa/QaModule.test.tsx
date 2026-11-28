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

  it('renders TKT-2026-006 Intake-vs-QA diff showing Microphone regression and blocks release to ready_for_pickup', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" />
      </ShopProvider>
    );

    expect(screen.getByText('REGRESSION HARD BLOCK')).toBeInTheDocument();
    expect(screen.getByText(/REGRESSION \(pass .* fail\)/i)).toBeInTheDocument();
    expect(screen.getByTestId('current-stage')).toHaveTextContent('qa_qc');

    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-1' }));

    expect(
      screen.getByText(/Regression Hard Block: intake pass item failed in QA/i)
    ).toBeInTheDocument();
    expect(screen.getByTestId('current-stage')).toHaveTextContent('qa_qc');
  });

  it('requires non-empty blockReason when setting unable_to_test and saves cleanly when provided', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" />
      </ShopProvider>
    );

    const micSelect = screen.getByLabelText('QA outcome for mic');
    fireEvent.change(micSelect, { target: { value: 'unable_to_test' } });

    const saveBtn = screen.getByRole('button', { name: 'Save Outcome' });
    fireEvent.click(saveBtn);

    expect(
      screen.getByText(/blockReason is required when setting "unable_to_test"/i)
    ).toBeInTheDocument();

    const reasonInput = screen.getByLabelText('Block reason for mic');
    fireEvent.change(reasonInput, { target: { value: 'Customer declined mic mesh cleaning' } });
    fireEvent.click(saveBtn);

    expect(
      screen.queryByText(/blockReason is required when setting "unable_to_test"/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Customer declined mic mesh cleaning/i)).toBeInTheDocument();
  });

  it('sends TKT-2026-006 to Internal Rework with WORKMANSHIP cause code, moves stage to in_repair, and logs audit event', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" />
      </ShopProvider>
    );

    const beforeCount = Number(screen.getByTestId('rework-audit-count').textContent);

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

  it('shows QC-1 / QC-2 / QC-3 sign-off controls and blocks release if requiresCalibration is unverified', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-007" />
      </ShopProvider>
    );

    expect(screen.getByRole('button', { name: 'Sign Off QC-1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign Off QC-2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign Off QC-3' })).toBeInTheDocument();

    const reqCalCheckbox = screen.getByLabelText('requiresCalibration') as HTMLInputElement;
    if (!reqCalCheckbox.checked) {
      fireEvent.click(reqCalCheckbox);
    }
    const calVerifiedCheckbox = screen.getByLabelText(
      /Calibration & OEM pairing verified/i
    ) as HTMLInputElement;
    if (calVerifiedCheckbox.checked) {
      fireEvent.click(calVerifiedCheckbox);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-2' }));

    expect(
      screen.getByText(/Release blocked: requiresCalibration is active and calibration is unverified/i)
    ).toBeInTheDocument();

    // Verify calibration then sign off succeeds
    fireEvent.click(screen.getByRole('button', { name: 'Verify Calibration' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign Off QC-2' }));

    expect(screen.getByText(/QC2 signed off\. Ticket moved to Ready for Pickup\./i)).toBeInTheDocument();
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

    // qc_tester cannot sign QC-1 or directly waive regressions
    expect(screen.getByRole('button', { name: 'Sign Off QC-1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sign Off QC-2' })).not.toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Approve Exception & Release \(QC-2\)/i })
    ).toBeDisabled();

    const beforeExceptions = Number(screen.getByTestId('qa-exception-count').textContent);

    // qc_tester requests QA exception via FormSheet
    fireEvent.click(screen.getByRole('button', { name: /Request QA Exception/i }));
    fireEvent.change(screen.getByLabelText(/Pre-Existing Defect & Disclosure Notes/i), {
      target: { value: 'Customer confirmed bottom mic grille was clogged pre-intake.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Exception Request/i }));

    expect(Number(screen.getByTestId('qa-exception-count').textContent)).toBe(beforeExceptions + 1);
    expect(screen.getByText(/Submitted QA Exception Request/i)).toBeInTheDocument();

    // Switch to Lead Tech to review and approve the pending QA exception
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

  it('allows lead_tech to reject pending QA exception into in_repair and renders mobile-friendly 4-valued checkpoint outcome buttons', () => {
    render(
      <ShopProvider>
        <QaHarness initialTicketId="TKT-2026-006" userId="USR-LEAD" />
      </ShopProvider>
    );

    // Check mobile-first 4-valued outcome buttons in checkpoint card
    const micCard = screen.getByTestId('qc-checkpoint-mic');
    expect(micCard).toBeInTheDocument();
    const passButtons = screen.getAllByRole('button', { name: 'Pass' });
    expect(passButtons.length).toBeGreaterThan(0);
    expect(passButtons[0].className).toContain('min-h-[40px]');

    // Open ApprovalDecisionModal and reject with mandatory reason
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
