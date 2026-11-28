import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ShopProvider } from '../../store/shopStore';
import { BenchModule, moduleDescriptor } from './BenchModule';

function renderBench() {
  return render(
    <ShopProvider>
      <BenchModule />
    </ShopProvider>
  );
}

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
});
