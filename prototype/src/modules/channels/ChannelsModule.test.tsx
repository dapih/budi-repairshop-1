import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShopProvider, STORAGE_KEY, useShopStore } from '../../store/shopStore';
import { ChannelsModule, moduleDescriptor } from './ChannelsModule';

const StoreInspector: React.FC = () => {
  const { tickets, outbox, channelOrders, updatePolicy } = useShopStore();
  const tkt003 = tickets.find((t) => t.id === 'TKT-2026-003');
  const mail01 = channelOrders.find((o) => o.id === 'CHN-MAIL-01');
  return (
    <div data-testid="store-inspector">
      <span data-testid="tkt003-stage">{tkt003?.stage}</span>
      <span data-testid="tkt003-selected-opt">{tkt003?.quotation?.selectedOptionId ?? ''}</span>
      <span data-testid="outbox-count">{outbox.length}</span>
      <span data-testid="outbox-latest-channel">{outbox[0]?.channel ?? ''}</span>
      <span data-testid="mail01-status">{mail01?.status ?? ''}</span>
      <span data-testid="mail01-title">{mail01?.title ?? ''}</span>
      <span data-testid="mail01-archived">{mail01?.archivedAt ? 'yes' : 'no'}</span>
      <span data-testid="channel-order-count">{channelOrders.length}</span>
      <button
        type="button"
        data-testid="switch-sms-policy"
        onClick={() => updatePolicy('commsChannel', 'sms_email_first')}
      >
        Switch SMS Policy
      </button>
    </div>
  );
};

const renderWithStore = () =>
  render(
    <ShopProvider>
      <ChannelsModule />
      <StoreInspector />
    </ShopProvider>
  );

describe('ChannelsModule (Ticket 08)', () => {
  beforeEach(() => {
    window.localStorage.removeItem(STORAGE_KEY);
  });

  afterEach(() => {
    cleanup();
  });

  it('exports moduleDescriptor with id channels, order 8, and iconName Smartphone', () => {
    expect(moduleDescriptor.id).toBe('channels');
    expect(moduleDescriptor.order).toBe(8);
    expect(moduleDescriptor.iconName).toBe('Smartphone');
    expect(moduleDescriptor.Component).toBe(ChannelsModule);
  });

  it('renders Customer Portal mobile preview for TKT-2026-003 with all 3 quotation options and approves to in_repair', () => {
    renderWithStore();

    expect(screen.getAllByText(/iPhone 14 Pro Max/i)[0]).toBeInTheDocument();
    expect(
      screen.getByText(/Genuine OEM OLED Assembly \(Apple Repair Assistant\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Refurbished OEM OLED \(Original Panel \+ New Glass\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Aftermarket High Soft OLED \(120Hz\)/i)).toBeInTheDocument();

    // Select the Refurbished option and click Approve & E-Sign
    const refurbRadio = screen.getByLabelText(
      /Refurbished OEM OLED \(Original Panel \+ New Glass\)/i
    );
    fireEvent.click(refurbRadio);

    const approveBtn = screen.getByRole('button', { name: /Approve & E-Sign/i });
    fireEvent.click(approveBtn);

    expect(screen.getByTestId('tkt003-stage').textContent).toBe('in_repair');
    expect(screen.getByTestId('tkt003-selected-opt').textContent).toBe('OPT-REFURB');
  });

  it('sends a notification to notificationOutbox respecting policy.commsChannel', () => {
    renderWithStore();

    const initialCount = Number(screen.getByTestId('outbox-count').textContent);

    // Default policy.commsChannel is whatsapp_first
    fireEvent.click(screen.getByRole('button', { name: /Send Notification/i }));
    expect(Number(screen.getByTestId('outbox-count').textContent)).toBe(initialCount + 1);
    expect(screen.getByTestId('outbox-latest-channel').textContent).toBe('whatsapp');

    // Switch policy.commsChannel to sms_email_first and send again
    fireEvent.click(screen.getByTestId('switch-sms-policy'));
    fireEvent.click(screen.getByRole('button', { name: /Send Notification/i }));
    expect(Number(screen.getByTestId('outbox-count').textContent)).toBe(initialCount + 2);
    expect(screen.getByTestId('outbox-latest-channel').textContent).toBe('sms');
  });

  it('renders Mail-In, On-Site, Trade-In (NIST SP 800-88), B2B Fleet, Loaner & Outsource tabs and updates status', () => {
    renderWithStore();

    // Mail-In tab
    fireEvent.click(screen.getByRole('button', { name: /Mail-In Repair/i }));
    expect(screen.getAllByText(/JNE-882910441/i)[0]).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'In Repair' }));
    expect(screen.getByTestId('mail01-status').textContent).toBe('in_bench_repair');

    // On-Site Dispatch tab
    fireEvent.click(screen.getByRole('button', { name: /On-Site Dispatch/i }));
    expect(screen.getByText(/VAN-JKT-02/i)).toBeInTheDocument();

    // Trade-In & Refurb tab (NIST SP 800-88)
    fireEvent.click(screen.getByRole('button', { name: /Trade-In & Refurb/i }));
    expect(screen.getByText(/NIST SP 800-88 Wipe Certificate/i)).toBeInTheDocument();
    expect(screen.getByText(/CERT-NIST-2026-009/i)).toBeInTheDocument();

    // B2B Fleet tab
    fireEvent.click(screen.getByRole('button', { name: /B2B Fleet & Insurance/i }));
    expect(screen.getByText(/B2B-GOJEK-NOV/i)).toBeInTheDocument();

    // Loaner & Outsource tab
    fireEvent.click(screen.getByRole('button', { name: /Loaner & L3\/L4 Outsource/i }));
    const loanerBadge = screen.getAllByText(/LOAN-01/i)[0];
    expect(loanerBadge).toBeInTheDocument();
    expect(screen.getAllByText(/OUT-01/i)[0]).toBeInTheDocument();

    // Update LOAN-01 status to returned
    const returnedButtons = screen.getAllByRole('button', { name: 'Returned' });
    fireEvent.click(returnedButtons[0]);
    expect(within(document.body).getAllByText('Returned').length).toBeGreaterThan(0);
  });

  it('creates, edits, and archives channel orders with archived filtering toggle', () => {
    renderWithStore();

    const initialCount = Number(screen.getByTestId('channel-order-count').textContent);

    // 1. Create a new On-Site channel order via FormSheet
    fireEvent.click(screen.getByRole('button', { name: /New Channel Order/i }));
    fireEvent.change(screen.getByLabelText('Channel order type'), {
      target: { value: 'on_site' },
    });
    fireEvent.change(screen.getByLabelText('Order reference code'), {
      target: { value: 'VAN-JKT-99' },
    });
    fireEvent.change(screen.getByLabelText('Order title'), {
      target: { value: 'On-Site: Galaxy S24 Ultra Screen Swap (Sudirman)' },
    });
    fireEvent.change(screen.getByLabelText('Order detail secondary'), {
      target: { value: '9174' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Create Order$/i }));

    expect(Number(screen.getByTestId('channel-order-count').textContent)).toBe(initialCount + 1);
    expect(screen.getByText('VAN-JKT-99')).toBeInTheDocument();
    expect(screen.getAllByText(/9174/).length).toBeGreaterThan(0);
    expect(
      screen.getByText('On-Site: Galaxy S24 Ultra Screen Swap (Sudirman)')
    ).toBeInTheDocument();

    // 2. Switch to Mail-In and Edit JNE-882910441 via FormSheet
    fireEvent.click(screen.getByRole('button', { name: /Mail-In Repair/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit JNE-882910441' }));
    fireEvent.change(screen.getByLabelText('Edit order title'), {
      target: { value: 'Mail-In: Vivo X100 Pro (Priority Express)' },
    });
    fireEvent.change(screen.getByLabelText('Edit order status'), {
      target: { value: 'return_shipped' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(screen.getByTestId('mail01-title').textContent).toBe(
      'Mail-In: Vivo X100 Pro (Priority Express)'
    );
    expect(screen.getByTestId('mail01-status').textContent).toBe('return_shipped');

    // 3. Archive JNE-882910441 via ConfirmActionModal and verify default filtering + toggle
    fireEvent.click(screen.getByRole('button', { name: 'Archive JNE-882910441' }));
    fireEvent.change(screen.getByPlaceholderText(/Enter audit reason/i), {
      target: { value: 'Delivered and signed by recipient' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Archive Order$/i }));

    expect(screen.getByTestId('mail01-archived').textContent).toBe('yes');
    expect(
      screen.queryByRole('heading', { name: 'Mail-In: Vivo X100 Pro (Priority Express)' })
    ).not.toBeInTheDocument();

    // Toggle Show Archived to view archived order
    fireEvent.click(screen.getByRole('button', { name: /Show Archived \(1\)/i }));
    expect(
      screen.getByRole('heading', { name: 'Mail-In: Vivo X100 Pro (Priority Express)' })
    ).toBeInTheDocument();
    expect(screen.getByText('Archived')).toBeInTheDocument();
  });
});
