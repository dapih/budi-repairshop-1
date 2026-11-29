import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { InventoryModule, moduleDescriptor } from './InventoryModule';

const RoleSwitcherHelper: React.FC = () => {
  const { demoLogin } = useShopStore();
  return (
    <div>
      <button type="button" onClick={() => demoLogin('USR-WH')}>
        Login Warehouse
      </button>
      <button type="button" onClick={() => demoLogin('USR-PROC')}>
        Login Procurement
      </button>
      <button type="button" onClick={() => demoLogin('USR-OWNER')}>
        Login Owner
      </button>
    </div>
  );
};

function renderInventory(withRoleHelper = false) {
  return render(
    <ShopProvider>
      {withRoleHelper && <RoleSwitcherHelper />}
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

  it('separates warehouse and procurement views, hiding unit cost for warehouse and defaulting procurement tab', () => {
    renderInventory(true);

    // Owner sees unit cost (Rp 3.600.000) and pending commercial approvals
    expect(screen.getByTestId('pending-commercial-approvals')).toBeInTheDocument();
    expect(screen.getAllByText('Rp 3.600.000').length).toBeGreaterThan(0);

    // Switch to Warehouse: defaults to Stock tab, hides unit costs & approvals
    fireEvent.click(screen.getByRole('button', { name: 'Login Warehouse' }));
    expect(screen.getByTestId('inventory-role-banner')).toHaveTextContent(/Warehouse Workspace/i);
    expect(screen.queryByTestId('pending-commercial-approvals')).not.toBeInTheDocument();
    expect(screen.queryByText('Rp 3.600.000')).not.toBeInTheDocument();

    // Switch to Procurement: defaults to Procurement tab & shows Suppliers/POs
    fireEvent.click(screen.getByRole('button', { name: 'Login Procurement' }));
    expect(screen.getByTestId('inventory-role-banner')).toHaveTextContent(/Procurement Workspace/i);
    expect(screen.getByTestId('po-card-PO-2026-041')).toBeInTheDocument();
  });

  it('supports full SKU CRUD (createSku, updateSku, archiveSku) via FormSheet and ConfirmActionModal', () => {
    renderInventory();

    // Create SKU
    fireEvent.click(screen.getByRole('button', { name: /Add SKU/i }));
    fireEvent.change(screen.getByLabelText('SKU Code'), { target: { value: 'SKU-IP15-BAT' } });
    fireEvent.change(screen.getByLabelText('SKU Name'), { target: { value: 'iPhone 15 Battery OEM' } });
    fireEvent.change(screen.getByLabelText('Unit Cost IDR'), { target: { value: '300000' } });
    fireEvent.change(screen.getByLabelText('Retail Price IDR'), { target: { value: '550000' } });
    fireEvent.click(screen.getByRole('button', { name: /Create SKU/i }));

    const newRow = screen.getByTestId('sku-row-SKU-IP15-BAT');
    expect(within(newRow).getByText('iPhone 15 Battery OEM')).toBeInTheDocument();

    // Edit SKU including Compatible Models
    fireEvent.click(within(newRow).getByRole('button', { name: /Edit SKU-IP15-BAT/i }));
    fireEvent.change(screen.getByLabelText('SKU Name'), { target: { value: 'iPhone 15 Battery Pro' } });
    fireEvent.change(screen.getByLabelText('Compatible Models'), { target: { value: 'iPhone 15 Pro, iPhone 15 Pro Max' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(within(screen.getByTestId('sku-row-SKU-IP15-BAT')).getByText('iPhone 15 Battery Pro')).toBeInTheDocument();
    expect(within(screen.getByTestId('sku-row-SKU-IP15-BAT')).getByText(/iPhone 15 Pro Max/)).toBeInTheDocument();

    // Archive SKU
    fireEvent.click(within(screen.getByTestId('sku-row-SKU-IP15-BAT')).getByRole('button', { name: /Archive SKU-IP15-BAT/i }));
    fireEvent.change(screen.getByPlaceholderText(/Enter audit reason/i), {
      target: { value: 'Obsolete batch' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Archive SKU$/i }));

    expect(screen.queryByTestId('sku-row-SKU-IP15-BAT')).not.toBeInTheDocument();
  });

  it('submits Stock Opname variance creating a pending approval and applies stock adjustment on Owner approval', () => {
    renderInventory();

    // SKU-A54-BAT starts at jkt-pusat with onHand=6, reserved=1 -> available=5
    expect(screen.getByTestId('sku-available-SKU-A54-BAT').textContent).toBe('5');

    // Submit Stock Opname for SKU-A54-BAT counted=4 (variance -2)
    fireEvent.click(screen.getByRole('button', { name: /Stock Opname/i }));
    fireEvent.change(screen.getByLabelText(/Opname SKU/i), { target: { value: 'SKU-A54-BAT' } });
    fireEvent.change(screen.getByLabelText(/Physical Counted Qty/i), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText(/Opname Reason/i), {
      target: { value: '2 cells damaged in bin' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Submit Opname$/i }));

    expect(screen.getByText(/Submitted Stock Opname/i)).toBeInTheDocument();
    const pendingBox = screen.getByTestId('pending-commercial-approvals');
    expect(within(pendingBox).getByText(/Stock Opname Variance: SKU-A54-BAT \(-2\)/i)).toBeInTheDocument();

    // Owner decides approval on the new opname card
    const opnameCard = within(pendingBox)
      .getByText(/Stock Opname Variance: SKU-A54-BAT \(-2\)/i)
      .closest('[data-testid^="approval-card-"]') as HTMLElement;
    fireEvent.click(within(opnameCard).getByRole('button', { name: /Review & Decide/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));

    // New onHand=4, reserved=1 -> available=3
    expect(screen.getByTestId('sku-available-SKU-A54-BAT').textContent).toBe('3');
  });

  it('supports Supplier CRUD, PO qty edit & cancel with reason, and Vendor RMA creation', () => {
    renderInventory();

    fireEvent.click(screen.getByRole('button', { name: /Suppliers, PO\/GRN & Vendor RMA/i }));

    // Add Supplier
    fireEvent.click(screen.getByRole('button', { name: /Add Supplier/i }));
    fireEvent.change(screen.getByLabelText('Supplier Name'), { target: { value: 'PT Mega Sparepart' } });
    fireEvent.change(screen.getByLabelText('Supplier City'), { target: { value: 'Bandung' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Supplier/i }));
    const newSupCard = screen
      .getAllByText('PT Mega Sparepart')
      .map((el) => el.closest('[data-testid^="supplier-card-"]'))
      .find(Boolean) as HTMLElement;
    expect(newSupCard).toBeInTheDocument();

    // Edit Supplier
    fireEvent.click(within(newSupCard).getByRole('button', { name: /Edit/i }));
    fireEvent.change(screen.getByLabelText('Supplier Name'), { target: { value: 'PT Mega Sparepartindo' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Supplier/i }));
    const editedSupCard = screen
      .getAllByText('PT Mega Sparepartindo')
      .map((el) => el.closest('[data-testid^="supplier-card-"]'))
      .find(Boolean) as HTMLElement;
    expect(editedSupCard).toBeInTheDocument();

    // Archive Supplier
    fireEvent.click(within(editedSupCard).getByRole('button', { name: /Archive/i }));
    fireEvent.change(screen.getByPlaceholderText(/Enter audit reason/i), { target: { value: 'Vendor closed' } });
    fireEvent.click(screen.getByRole('button', { name: /^Archive Supplier$/i }));
    expect(
      screen
        .queryAllByText('PT Mega Sparepartindo')
        .some((el) => Boolean(el.closest('[data-testid^="supplier-card-"]')))
    ).toBe(false);

    // Edit PO-2026-041 qty (3 -> 5)
    const poCard = screen.getByTestId('po-card-PO-2026-041');
    fireEvent.click(within(poCard).getByRole('button', { name: /Edit Qty/i }));
    fireEvent.change(screen.getByLabelText('PO Edit Qty'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Qty/i }));
    expect(within(poCard).getByText(/PO-2026-041 · 5x SKU-IP14PM-OLED-OEM/i)).toBeInTheDocument();

    // Cancel PO-2026-041 with reason
    fireEvent.click(within(poCard).getByRole('button', { name: /Cancel PO/i }));
    fireEvent.change(screen.getByPlaceholderText(/Enter audit reason/i), { target: { value: 'Ordered wrong grade' } });
    const cancelConfirmBtns = screen.getAllByRole('button', { name: /^Cancel PO$/i });
    fireEvent.click(cancelConfirmBtns[cancelConfirmBtns.length - 1]);
    expect(screen.queryByTestId('po-card-PO-2026-041')).not.toBeInTheDocument();

    // Create Vendor RMA
    fireEvent.click(screen.getByRole('button', { name: /Create Vendor RMA/i }));
    fireEvent.change(screen.getByLabelText('RMA Reason'), {
      target: { value: 'Flex connector torn on arrival' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit RMA/i }));
    expect(screen.getByText(/Flex connector torn on arrival/i)).toBeInTheDocument();
  });
});
