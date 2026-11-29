import { act, render, renderHook, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTOR_SHELLS, getAllowedModulesForRole } from './rbac';
import { App } from '../App';
import {
  ApprovalDecisionModal,
  ConfirmActionModal,
  FormSheet,
} from '../components/UiPrimitives';
import { ShopProvider, STORAGE_KEY, useShopStore } from '../store/shopStore';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ShopProvider>{children}</ShopProvider>
);

describe('9-Actor Auth, RBAC, Approvals & Customer Portal', () => {
  beforeEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    window.location.hash = '';
  });

  it('authenticates against seeded users, blocks bad passwords, and supports all 9 actor groups', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });
    expect(result.current.currentUser).toBeNull();

    const bad = result.current.login('superadmin', 'wrongpass');
    expect(bad.ok).toBe(false);

    act(() => {
      const ok = result.current.login('qc_nadia', 'budi123');
      expect(ok.ok).toBe(true);
    });
    expect(result.current.currentUser?.role).toBe('qc_tester');
    expect(result.current.effectiveRole).toBe('qc_tester');

    act(() => {
      result.current.logout();
    });
    expect(result.current.currentUser).toBeNull();
  });

  it('separates Warehouse, Procurement, QC/Tester, Lead Tech, and Superadmin permissions', () => {
    expect(ACTOR_SHELLS.warehouse.allowedModules).toEqual(['inventory', 'ops']);
    expect(ACTOR_SHELLS.procurement.allowedModules).toEqual(['inventory', 'analytics']);
    expect(ACTOR_SHELLS.procurement.canSeeCostsAndMargins).toBe(true);
    expect(ACTOR_SHELLS.warehouse.canSeeCostsAndMargins).toBe(false);
    expect(ACTOR_SHELLS.qc_tester.canSignOffQc2).toBe(true);
    expect(ACTOR_SHELLS.qc_tester.canWaiveRegression).toBe(false);
    expect(ACTOR_SHELLS.lead_tech.canApproveTechnical).toBe(true);
    expect(ACTOR_SHELLS.lead_tech.canApproveCommercial).toBe(false);
    expect(ACTOR_SHELLS.superadmin.canInspectSqlite).toBe(true);
    expect(ACTOR_SHELLS.superadmin.canImpersonate).toBe(true);
    expect(getAllowedModulesForRole('customer_portal', false)).toEqual([]);
  });

  it('enforces approval authority across commercial vs technical queues', () => {
    const { result } = renderHook(() => useShopStore(), { wrapper });

    // Log in as Lead Tech -> allowed to approve QA exception, blocked on PO commercial approval
    act(() => {
      result.current.demoLogin('USR-LEAD');
    });

    const poRes = result.current.decideApproval('APR-2026-001', 'approved', 'try');
    expect(poRes.ok).toBe(false);

    act(() => {
      const qaRes = result.current.decideApproval('APR-2026-003', 'approved', 'Lead verified mic waiver');
      expect(qaRes.ok).toBe(true);
    });
    const t6 = result.current.tickets.find((t) => t.id === 'TKT-2026-006');
    expect(t6?.stage).toBe('ready_for_pickup');

    // Switch to Owner -> approves Stock Opname variance and adjusts SKU stock
    act(() => {
      result.current.demoLogin('USR-OWNER');
    });
    act(() => {
      const opRes = result.current.decideApproval('APR-2026-002', 'approved', 'Count confirmed');
      expect(opRes.ok).toBe(true);
    });
    const sku = result.current.skus.find((s) => s.id === 'SKU-IP13-OLED');
    expect(sku?.onHandByBranch['jkt-pusat']).toBe(3);
  });

  it('renders LoginScreen when logged out, CustomerPortalShell for customer, and Superadmin impersonation', () => {
    render(<App />);
    expect(screen.getByText(/1-Click Quick Demo Login/i)).toBeInTheDocument();

    // Sign in as Customer -> standalone portal without shop chrome
    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    expect(screen.getByText(/Budi Repair Tracker/i)).toBeInTheDocument();
    expect(screen.queryByText(/SQLite WASM/i)).not.toBeInTheDocument();

    // Sign out -> back to LoginScreen -> sign in as Superadmin
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    fireEvent.click(screen.getByText(/Superadmin Root/i));
    expect(screen.getByText(/Superadmin Root Mode/i)).toBeInTheDocument();
    expect(screen.getByTestId('topbar-primary')).toBeInTheDocument();
    const topbarContext = screen.getByTestId('topbar-context');
    expect(topbarContext).toBeInTheDocument();
    expect(within(topbarContext).getAllByLabelText(/Branch/i)).toHaveLength(1);
    expect(within(topbarContext).getAllByLabelText(/Active Ticket/i)).toHaveLength(1);

    // Impersonate Customer Portal & exit back
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });
    expect(screen.getByText(/Superadmin View-As: Customer Portal/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Exit View-As/i }));
    expect(screen.getByText(/Superadmin Root Mode/i)).toBeInTheDocument();
  });

  it('scopes customer portal ticket selector to linked customer while allowing Superadmin View-As to inspect all active tickets', () => {
    render(<App />);

    // Direct login as Dimas Wijaya (USR-CUST, linkedCustomerId: CUST-003)
    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    const customerSelect = screen.getByLabelText(/Your Repair Ticket/i) as HTMLSelectElement;
    expect(customerSelect.options).toHaveLength(1);
    expect(customerSelect.options[0].value).toBe('TKT-2026-003');

    // Sign out and sign in as Superadmin -> View-As Customer Portal sees all 9 non-archived tickets
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    fireEvent.click(screen.getByText(/Superadmin Root/i));
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });

    const superadminPortalSelect = screen.getByLabelText(/Your Repair Ticket/i) as HTMLSelectElement;
    expect(superadminPortalSelect.options).toHaveLength(9);
  });

  it('resets e-signature, decline form, and selected quotation option when switching tickets in CustomerPortalShell', () => {
    render(<App />);

    fireEvent.click(screen.getByText(/Superadmin Root/i));
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });

    const ticketSelect = screen.getByLabelText(/Your Repair Ticket/i) as HTMLSelectElement;
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-003' } });

    const sigInput = screen.getByPlaceholderText(/Type full name to e-sign/i) as HTMLInputElement;
    expect(sigInput.value).toBe('Dimas Wijaya');

    // Mutate local state on TKT-2026-003: pick 2nd option, type custom signature, open decline form
    const quoteRadiosBefore = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(quoteRadiosBefore).toHaveLength(3);
    fireEvent.click(quoteRadiosBefore[1]);
    expect(quoteRadiosBefore[1].checked).toBe(true);

    fireEvent.change(sigInput, { target: { value: 'Edited Temp Signature' } });
    expect(sigInput.value).toBe('Edited Temp Signature');

    fireEvent.click(screen.getByRole('button', { name: /^Decline$/i }));
    expect(screen.getByPlaceholderText(/Reason for declining/i)).toBeInTheDocument();

    // Switch to TKT-2026-009 (Bambang Pamungkas, sent quotation with 1 option OPT-IPX-BER)
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-009' } });

    const updatedSigInput = screen.getByPlaceholderText(/Type full name to e-sign/i) as HTMLInputElement;
    expect(updatedSigInput.value).toBe('Bambang Pamungkas');
    expect(screen.queryByPlaceholderText(/Reason for declining/i)).not.toBeInTheDocument();

    const quoteRadiosAfter = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(quoteRadiosAfter).toHaveLength(1);
    expect(quoteRadiosAfter[0].checked).toBe(true);
  });

  it('localizes CustomerPortalShell and UiPrimitives modals in Indonesian (ID)', () => {
    const { unmount } = render(<App />);

    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    fireEvent.click(screen.getByRole('button', { name: /^EN$/i }));

    expect(screen.getByText(/Pelacak Servis Budi/i)).toBeInTheDocument();
    expect(screen.getByText(/Pembaruan WhatsApp/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Kirim$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Simulasi Bayar QRIS/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Menunggu Persetujuan/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Belum Lunas/i)).toBeInTheDocument();

    // Open inline decline form and verify ID labels
    fireEvent.click(screen.getByRole('button', { name: /^Tolak$/i }));
    expect(screen.getByPlaceholderText(/Alasan penolakan/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Batal$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Konfirmasi Tolak/i })).toBeInTheDocument();
    unmount();

    // Verify UiPrimitives modals respect ShopProvider lang='id'
    const ModalHarness: React.FC = () => {
      const { setLang } = useShopStore();
      return (
        <>
          <button type="button" onClick={() => setLang('id')}>
            Switch Harness To ID
          </button>
          <FormSheet open onClose={vi.fn()} title="Sheet ID" onSubmit={(e) => e.preventDefault()}>
            <div>Isi form</div>
          </FormSheet>
          <ConfirmActionModal
            open
            onClose={vi.fn()}
            title="Konfirmasi ID"
            description="Deskripsi"
            onConfirm={vi.fn()}
          />
          <ApprovalDecisionModal
            open
            onClose={vi.fn()}
            title="Keputusan ID"
            summary="Ringkasan"
            onDecide={vi.fn()}
          />
        </>
      );
    };

    const { unmount: unmountHarness } = render(
      <ShopProvider>
        <ModalHarness />
      </ShopProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Switch Harness To ID/i }));

    expect(screen.getAllByRole('button', { name: /^Batal$/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /^Simpan$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Konfirmasi$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Setujui$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Tolak$/i })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Tutup$/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /^Konfirmasi$/i }));
    expect(screen.getByText('Alasan wajib diisi untuk kepatuhan audit.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Tolak$/i }));
    expect(screen.getByText('Alasan penolakan wajib diisi.')).toBeInTheDocument();
    unmountHarness();

    // Verify UiPrimitives modals fall back safely to EN when rendered outside ShopProvider
    render(
      <ApprovalDecisionModal
        open
        onClose={vi.fn()}
        title="Standalone Modal"
        summary="Outside provider"
        onDecide={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /^Approve$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Reject$/i })).toBeInTheDocument();
  });
});
