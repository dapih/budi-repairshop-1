import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider } from '../../store/shopStore';
import { InventoryModule, moduleDescriptor } from './InventoryModule';

function renderInventory() {
  return render(
    <ShopProvider>
      <InventoryModule />
    </ShopProvider>
  );
}

describe('InventoryModule (Ticket 06)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports valid moduleDescriptor with iconName Package', () => {
    expect(moduleDescriptor.id).toBe('inventory');
    expect(moduleDescriptor.order).toBe(6);
    expect(moduleDescriptor.iconName).toBe('Package');
  });

  it('renders SKU catalog with available = onHand - reserved and reserves a part appending RESERVE in StockMovement', () => {
    renderInventory();

    // SKU-IP14PM-OLED-OEM at jkt-pusat has onHand=4, reserved=1 -> available=3
    const availableCell = screen.getByTestId('sku-available-SKU-IP14PM-OLED-OEM');
    expect(availableCell.textContent).toBe('3');

    const row = screen.getByTestId('sku-row-SKU-IP14PM-OLED-OEM');
    const reserveBtn = within(row).getByRole('button', { name: /Reserve for TKT-2026-001/i });
    fireEvent.click(reserveBtn);

    expect(screen.getByTestId('sku-available-SKU-IP14PM-OLED-OEM').textContent).toBe('2');
    expect(screen.getByText('Reserved 1x SKU-IP14PM-OLED-OEM')).toBeInTheDocument();
  });

  it('renders Donor Board IC compatibility match for TKT-2026-002 and allows harvesting a donor IC', () => {
    renderInventory();

    fireEvent.click(screen.getByRole('button', { name: /Donor Boards \(Kanibal\) & Test Jigs/i }));

    expect(screen.getByText('PMIC U3300')).toBeInTheDocument();
    expect(screen.getAllByText(/Matches TKT-2026-002/i).length).toBeGreaterThan(0);

    const harvestButtons = screen.getAllByRole('button', { name: /Harvest for TKT-2026-002/i });
    fireEvent.click(harvestButtons[0]);

    expect(screen.getByText(/Harvested \(TKT-2026-002\)/i)).toBeInTheDocument();
  });

  it('renders Known-Good Test Jigs and increments usage count on click', () => {
    renderInventory();

    fireEvent.click(screen.getByRole('button', { name: /Donor Boards \(Kanibal\) & Test Jigs/i }));

    const usesEl = screen.getByTestId('jig-uses-JIG-IP13-DISP');
    expect(usesEl.textContent).toBe('18 / 50');

    const jigCard = screen.getByTestId('jig-card-JIG-IP13-DISP');
    const logBtn = within(jigCard).getByRole('button', { name: /Log Use/i });
    fireEvent.click(logBtn);

    expect(screen.getByTestId('jig-uses-JIG-IP13-DISP').textContent).toBe('19 / 50');
  });

  it('receives a Purchase Order (receiveGrn) increasing stock and advances Vendor RMA lifecycle status', () => {
    renderInventory();

    // Check initial available for SKU-IP14PM-OLED-OEM (onHand=4, reserved=1 -> available=3)
    expect(screen.getByTestId('sku-available-SKU-IP14PM-OLED-OEM').textContent).toBe('3');

    // Switch to Procurement tab
    fireEvent.click(screen.getByRole('button', { name: /Suppliers, PO\/GRN & Vendor RMA/i }));

    // Receive PO-2026-041 (qty=3 for SKU-IP14PM-OLED-OEM)
    const poCard = screen.getByTestId('po-card-PO-2026-041');
    fireEvent.click(within(poCard).getByRole('button', { name: /Receive GRN/i }));
    expect(within(poCard).getByText('received')).toBeInTheDocument();

    // Advance RMA-2026-011: Pending_Return -> Shipped -> Credited
    const rmaCard = screen.getByTestId('rma-card-RMA-2026-011');
    expect(within(rmaCard).getByText('Pending_Return')).toBeInTheDocument();
    fireEvent.click(within(rmaCard).getByRole('button', { name: /Mark Shipped/i }));
    expect(within(rmaCard).getByText('Shipped')).toBeInTheDocument();
    fireEvent.click(within(rmaCard).getByRole('button', { name: /Mark Credited/i }));
    expect(within(rmaCard).getByText('Credited')).toBeInTheDocument();

    // Switch back to Stock tab and verify available increased by 3 (3 -> 6)
    fireEvent.click(screen.getByRole('button', { name: /Stock, Fitment & Ledger/i }));
    expect(screen.getByTestId('sku-available-SKU-IP14PM-OLED-OEM').textContent).toBe('6');
  });
});
