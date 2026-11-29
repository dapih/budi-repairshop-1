import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { BenchModule, moduleDescriptor } from './BenchModule';

function renderBench() {
  return render(
    <ShopProvider>
      <BenchModule />
    </ShopProvider>
  );
}

const BenchRoleHarness: React.FC<{ userId: string; ticketId: string }> = ({ userId, ticketId }) => {
  const { demoLogin, setSelectedTicketId, selectedTicket, effectiveRole } = useShopStore();
  const initializedRef = React.useRef(false);

  React.useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      demoLogin(userId);
      setSelectedTicketId(ticketId);
    }
  }, [demoLogin, setSelectedTicketId, userId, ticketId]);

  return (
    <div>
      <div data-testid="bench-role">{effectiveRole}</div>
      <div data-testid="bench-assigned-tech">{selectedTicket?.assignedTechId}</div>
      <div data-testid="bench-required-skill">{selectedTicket?.issues[0]?.requiredSkill}</div>
      <div data-testid="bench-telemetry-count">{selectedTicket?.issues[0]?.telemetry.length ?? 0}</div>
      <div data-testid="bench-actions-count">{selectedTicket?.issues[0]?.repairActions.length ?? 0}</div>
      <BenchModule />
    </div>
  );
};

describe('BenchModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports moduleDescriptor with id bench, order 3, and Wrench icon', () => {
    expect(moduleDescriptor.id).toBe('bench');
    expect(moduleDescriptor.order).toBe(3);
    expect(moduleDescriptor.iconName).toBe('Wrench');
  });

  it('on TKT-2026-002, renders 5-stage DCPS readings, redOnGround diode table, and updates Bayesian probabilities when telemetry is added', () => {
    renderBench();

    const ticketSelect = screen.getByLabelText('Select bench ticket');
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-002' } });

    expect(screen.getByText(/5-Stage DCPS Boot Cascade/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. VBUS/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. VDD_MAIN \/ VBAT/i)).toBeInTheDocument();
    expect(screen.getByText(/Diode Mode \(redOnGround\) & Telemetry Log/i)).toBeInTheDocument();
    expect(screen.getByText(/KB-C04-02:/i)).toBeInTheDocument();

    const beforeEntropy = screen.getByText(/H = \d+\.\d+ bits/).textContent;

    const labelInput = screen.getByLabelText('Telemetry label');
    const valueInput = screen.getByLabelText('Telemetry value');
    fireEvent.change(labelInput, { target: { value: 'BootROM / NAND_VCC' } });
    fireEvent.change(valueInput, { target: { value: '0.001V' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Telemetry/i }));

    expect(screen.getByText('BootROM / NAND_VCC')).toBeInTheDocument();
    const afterEntropy = screen.getByText(/H = \d+\.\d+ bits/).textContent;
    expect(afterEntropy).not.toBe(beforeEntropy);
  });

  it('on TKT-2026-005, toggles SOP steps, completes calibration, triggers DOA RMA & shop breakage, and switches to Tablet Split-View', () => {
    renderBench();

    const ticketSelect = screen.getByLabelText('Select bench ticket');
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-005' } });

    fireEvent.click(screen.getByRole('button', { name: /Preflight & Bench Execution/i }));

    // Toggle first SOP step checkbox
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
    const firstBox = checkboxes[0] as HTMLInputElement;
    const wasChecked = firstBox.checked;
    fireEvent.click(firstBox);
    expect(firstBox.checked).toBe(!wasChecked);

    // Complete calibration
    fireEvent.click(screen.getByRole('button', { name: /Complete Calibration/i }));
    expect(screen.getByText(/Calibrated: \[True Tone\]/i)).toBeInTheDocument();
    expect(screen.getByText(/Prior QualityCheck Items Invalidated/i)).toBeInTheDocument();

    // Trigger DOA Swap -> Vendor RMA
    fireEvent.click(screen.getByRole('button', { name: /Flag Part DOA → Vendor RMA/i }));
    expect(screen.getByText(/Pending_Return/i)).toBeInTheDocument();

    // Log Shop Damage -> Breakage Ledger
    fireEvent.click(screen.getByRole('button', { name: /Log Shop Damage → Breakage Ledger/i }));
    expect(screen.getByText(/1 logged/i)).toBeInTheDocument();

    // Switch to 10" Tablet Split-View
    fireEvent.click(screen.getByRole('button', { name: /10" Tablet Split-View/i }));
    expect(screen.getByTestId('tablet-split-view')).toBeInTheDocument();
  });

  it('on TKT-2026-001 (KB-C02-02), displays HEAT GUN PROHIBITED + B3 hazmat gate banner', () => {
    renderBench();

    const ticketSelect = screen.getByLabelText('Select bench ticket');
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-001' } });

    fireEvent.click(screen.getByRole('button', { name: /Preflight & Bench Execution/i }));

    expect(screen.getByText(/HEAT GUN PROHIBITED — KB-C02-02/i)).toBeInTheDocument();
    expect(screen.getByText(/B3 Hazmat Disposal Pending/i)).toBeInTheDocument();
  });

  it('scopes tech_l1 cockpit to L1 tier, locks DCPS/Diode/Donor IC, and escalates to Lead Tech via reassignTicket', () => {
    render(
      <ShopProvider>
        <BenchRoleHarness userId="USR-TECH-L1" ticketId="TKT-2026-002" />
      </ShopProvider>
    );

    expect(screen.getByTestId('bench-role')).toHaveTextContent('tech_l1');
    expect(screen.getByText(/Technician Skill Tier/i)).toBeInTheDocument();
    expect(screen.getByText(/Exceeds Tier L1/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Tier-Locked: 5-Stage DCPS Cascade requires L3 Microsoldering\/OCA/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tier-Locked: Diode Mode \(redOnGround\) requires L3 Microsoldering\/OCA/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tier-Locked: Donor IC Harvesting & FBE\/Quartet Recovery require L4 Master Board\/Data/i)
    ).toBeInTheDocument();

    // L1 also has modular swap locked on Execution tab
    fireEvent.click(screen.getByRole('button', { name: /Preflight & Bench Execution/i }));
    expect(
      screen.getByText(/Tier-Locked: Hardware FRU Swap & Calibration require L2 Modular Swap/i)
    ).toBeInTheDocument();

    // Escalate via locked panel button -> reassignTicket to USR-LEAD
    const escalateButtons = screen.getAllByRole('button', { name: /Escalate to L3\/L4 \/ Lead Tech/i });
    fireEvent.click(escalateButtons[0]);

    expect(screen.getByTestId('bench-assigned-tech')).toHaveTextContent('USR-LEAD');
    expect(screen.getByText(/Escalated TKT-2026-002 to L4 \/ Lead Tech/i)).toBeInTheDocument();
  });

  it('submits telemetry via Add Telemetry Reading FormSheet and repair action via Log Repair Action FormSheet', () => {
    render(
      <ShopProvider>
        <BenchRoleHarness userId="USR-TECH-L3" ticketId="TKT-2026-005" />
      </ShopProvider>
    );

    const initialTelCount = Number(screen.getByTestId('bench-telemetry-count').textContent);

    // Open Add Telemetry Reading FormSheet
    fireEvent.click(screen.getByRole('button', { name: /Log Telemetry Reading/i }));
    expect(screen.getByRole('heading', { name: /Add Telemetry Reading/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Rail \/ Probe Label/i), {
      target: { value: 'J4500 Display Buck' },
    });
    fireEvent.change(screen.getByLabelText(/Measured Reading/i), {
      target: { value: '0.430V' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Telemetry Reading/i }));

    expect(Number(screen.getByTestId('bench-telemetry-count').textContent)).toBe(initialTelCount + 1);
    expect(screen.getByText(/Logged .* reading: J4500 Display Buck/i)).toBeInTheDocument();

    // Switch to Execution tab & open Log Repair Action FormSheet
    fireEvent.click(screen.getByRole('button', { name: /Preflight & Bench Execution/i }));
    const initialActionCount = Number(screen.getByTestId('bench-actions-count').textContent);

    fireEvent.click(screen.getByRole('button', { name: /Log Repair Action/i }));
    expect(screen.getByRole('heading', { name: /Log Repair Action/i })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Describe component swap/i), {
      target: { value: 'Re-seated OLED flex & installed waterproof perimeter gasket' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Repair Action/i }));

    expect(Number(screen.getByTestId('bench-actions-count').textContent)).toBe(
      initialActionCount + 1
    );
    expect(
      screen.getByText(/Re-seated OLED flex & installed waterproof perimeter gasket/i)
    ).toBeInTheDocument();
  });

  it('ticks NFF Soak Timer with real setInterval and allows explicit affected SKU selection', () => {
    vi.useFakeTimers();
    try {
      renderBench();
      expect(screen.getByTestId('soak-timer-value')).toHaveTextContent('0m 00s');
      fireEvent.click(screen.getByRole('button', { name: /Start Soak/i }));
      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(screen.getByTestId('soak-timer-value')).toHaveTextContent('0m 03s');

      fireEvent.click(screen.getByRole('button', { name: /Preflight & Bench Execution/i }));
      const skuSelect = screen.getByLabelText('Affected part SKU') as HTMLSelectElement;
      expect(skuSelect.options.length).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
