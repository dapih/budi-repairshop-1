import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { QaModule } from './QaModule';

const QaHarness: React.FC<{ initialTicketId?: string }> = ({ initialTicketId }) => {
  const { setSelectedTicketId, selectedTicket, auditLogs } = useShopStore();
  const initializedRef = React.useRef(false);

  React.useEffect(() => {
    if (initialTicketId && !initializedRef.current) {
      initializedRef.current = true;
      setSelectedTicketId(initialTicketId);
    }
  }, [initialTicketId, setSelectedTicketId]);

  return (
    <div>
      <div data-testid="current-stage">{selectedTicket?.stage}</div>
      <div data-testid="rework-audit-count">
        {auditLogs.filter((a) => a.action === 'INTERNAL_REWORK').length}
      </div>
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
});
