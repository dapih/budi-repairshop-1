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

function signInSuperadminFromLogin() {
  fireEvent.click(screen.getByRole('button', { name: /Explore All 12 Shop & Admin Roles/i }));
  fireEvent.click(screen.getByText(/Superadmin Root/i));
}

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

  it('renders guided LoginScreen, single-row topbar, CustomerPortalShell, and Superadmin impersonation', () => {
    render(<App />);
    expect(screen.getByText(/Start with a Guided Demo Role/i)).toBeInTheDocument();
    expect(screen.queryByText(/SQLite WASM/i)).not.toBeInTheDocument();

    // Sign in as Customer -> standalone portal without shop chrome
    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    expect(screen.getByText(/Budi Repair Tracker/i)).toBeInTheDocument();
    expect(screen.queryByText(/SQLite WASM/i)).not.toBeInTheDocument();

    // Sign out -> back to LoginScreen -> expand all roles -> sign in as Superadmin
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    signInSuperadminFromLogin();
    expect(screen.getByText(/Superadmin Root Mode/i)).toBeInTheDocument();
    const topbarPrimary = screen.getByTestId('topbar-primary');
    expect(topbarPrimary).toBeInTheDocument();
    expect(screen.queryByTestId('topbar-context')).not.toBeInTheDocument();
    expect(within(topbarPrimary).getAllByLabelText(/Branch/i)).toHaveLength(1);
    expect(within(topbarPrimary).queryByLabelText(/Active Ticket/i)).not.toBeInTheDocument();

    // Guarded Reset Demo DB in Demo Tools requires confirmation modal
    fireEvent.click(screen.getByRole('button', { name: /Demo Tools/i }));
    fireEvent.click(screen.getByRole('button', { name: /Reset Demo DB/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));

    // Impersonate Customer Portal & exit back
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });
    expect(screen.getByText(/Superadmin View-As: Customer Portal/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Exit View-As/i }));
    expect(screen.getByText(/Superadmin Root Mode/i)).toBeInTheDocument();
  });

  it('scopes customer portal to single ticket summary for direct customer while Superadmin View-As selects across all 9 tickets', () => {
    render(<App />);

    // Direct login as Dimas Wijaya (USR-CUST, linkedCustomerId: CUST-003 -> 1 ticket)
    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    expect(screen.queryByLabelText(/Your Repair Ticket/i)).not.toBeInTheDocument();
    expect(screen.getByText('TKT-2026-003')).toBeInTheDocument();

    // Sign out and sign in as Superadmin -> View-As Customer Portal sees all 9 non-archived tickets
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    signInSuperadminFromLogin();
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });

    const superadminPortalSelect = screen.getByLabelText(/Your Repair Ticket/i) as HTMLSelectElement;
    expect(superadminPortalSelect.options).toHaveLength(9);
  });

  it('resets e-signature, decline form, and selected quotation option when switching tickets and maps triage_hold accurately', () => {
    render(<App />);

    signInSuperadminFromLogin();
    fireEvent.change(screen.getByLabelText(/View As Role/i), {
      target: { value: 'customer_portal' },
    });

    const ticketSelect = screen.getByLabelText(/Your Repair Ticket/i) as HTMLSelectElement;
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-003' } });

    const sigInput = screen.getByPlaceholderText(/Type full name to e-sign/i) as HTMLInputElement;
    expect(sigInput.value).toBe('Dimas Wijaya');

    const quoteRadiosBefore = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(quoteRadiosBefore).toHaveLength(3);
    fireEvent.click(quoteRadiosBefore[1]);
    expect(quoteRadiosBefore[1].checked).toBe(true);

    fireEvent.change(sigInput, { target: { value: 'Edited Temp Signature' } });
    expect(sigInput.value).toBe('Edited Temp Signature');

    fireEvent.click(screen.getByRole('button', { name: /^Decline$/i }));
    expect(screen.getByPlaceholderText(/Reason for declining/i)).toBeInTheDocument();

    // Inline validation fires if declining with empty reason
    fireEvent.click(screen.getByRole('button', { name: /Confirm Decline/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/why you are declining/i);

    // Switch to TKT-2026-001 (triage_hold) -> timeline displays Safety / Ownership callout on step 1
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-001' } });
    expect(
      screen.getByText(/Safety or ownership verification needed before power-on/i)
    ).toBeInTheDocument();

    // Switch to TKT-2026-009 (Bambang Pamungkas, sent quotation with 1 option)
    fireEvent.change(ticketSelect, { target: { value: 'TKT-2026-009' } });

    const updatedSigInput = screen.getByPlaceholderText(/Type full name to e-sign/i) as HTMLInputElement;
    expect(updatedSigInput.value).toBe('Bambang Pamungkas');
    expect(screen.queryByPlaceholderText(/Reason for declining/i)).not.toBeInTheDocument();

    const quoteRadiosAfter = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(quoteRadiosAfter).toHaveLength(1);
    expect(quoteRadiosAfter[0].checked).toBe(true);
  });

  it('localizes CustomerPortalShell (incl. gated QRIS modal) and UiPrimitives modals in Indonesian (ID) and resets modal errors on close', () => {
    const { unmount } = render(<App />);

    fireEvent.click(screen.getByText(/Dimas Wijaya \(Customer\)/i));
    fireEvent.click(screen.getByRole('button', { name: /Switch language to Indonesian/i }));

    expect(screen.getByText(/Pelacak Servis Budi/i)).toBeInTheDocument();
    expect(screen.getByText(/Pembaruan WhatsApp/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Kirim$/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Menunggu Persetujuan/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Belum Lunas/i)).toBeInTheDocument();

    // Open inline decline form and verify ID labels
    fireEvent.click(screen.getByRole('button', { name: /^Tolak$/i }));
    expect(screen.getByPlaceholderText(/Alasan penolakan/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Batal$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Konfirmasi Tolak/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Batal$/i }));

    // Approve quote -> unlocks gated QRIS modal -> confirm payment
    fireEvent.click(screen.getByRole('button', { name: /Setujui/i }));
    fireEvent.click(screen.getByRole('button', { name: /Bayar via QRIS/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Konfirmasi Bayar/i }));
    expect(screen.getByText(/^Lunas$/i)).toBeInTheDocument();
    unmount();

    // Verify UiPrimitives modals respect ShopProvider lang='id' and reset stale error on close
    const ModalHarness: React.FC = () => {
      const { setLang } = useShopStore();
      const [confirmOpen, setConfirmOpen] = React.useState(true);
      return (
        <>
          <button type="button" onClick={() => setLang('id')}>
            Switch Harness To ID
          </button>
          <button type="button" onClick={() => setConfirmOpen(true)}>
            Reopen Confirm
          </button>
          <FormSheet open onClose={vi.fn()} title="Sheet ID" onSubmit={(e) => e.preventDefault()}>
            <div>Isi form</div>
          </FormSheet>
          <ConfirmActionModal
            open={confirmOpen}
            onClose={() => setConfirmOpen(false)}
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

    // Close & reopen ConfirmActionModal -> stale error must be cleared
    fireEvent.click(screen.getAllByRole('button', { name: /^Batal$/i })[1]);
    fireEvent.click(screen.getByRole('button', { name: /Reopen Confirm/i }));
    expect(screen.queryByText('Alasan wajib diisi untuk kepatuhan audit.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Tolak$/i }));
    expect(screen.getByText('Alasan penolakan wajib diisi.')).toBeInTheDocument();
    unmountHarness();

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
