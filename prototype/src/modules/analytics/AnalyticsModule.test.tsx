import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { AnalyticsModule, moduleDescriptor } from './AnalyticsModule';

const Harness: React.FC = () => {
  const { setRole, updatePolicy } = useShopStore();
  return (
    <div>
      <button type="button" onClick={() => setRole('front_desk')}>
        Switch Front Desk
      </button>
      <button type="button" onClick={() => setRole('lead_tech')}>
        Switch Lead Tech
      </button>
      <button type="button" onClick={() => setRole('tech_l3')}>
        Switch Tech L3
      </button>
      <button type="button" onClick={() => setRole('qc_tester')}>
        Switch QC Tester
      </button>
      <button type="button" onClick={() => setRole('warehouse')}>
        Switch Warehouse
      </button>
      <button type="button" onClick={() => setRole('procurement')}>
        Switch Procurement
      </button>
      <button type="button" onClick={() => setRole('superadmin')}>
        Switch Superadmin
      </button>
      <button type="button" onClick={() => setRole('owner')}>
        Switch Owner
      </button>
      <button type="button" onClick={() => updatePolicy('shopMode', 'solo_counter')}>
        Enable Solo Counter
      </button>
      <button type="button" onClick={() => updatePolicy('shopMode', 'multi_role_branch')}>
        Enable Multi Role
      </button>
      <AnalyticsModule />
    </div>
  );
};

function renderAnalytics() {
  return render(
    <ShopProvider>
      <Harness />
    </ShopProvider>
  );
}

describe('AnalyticsModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports moduleDescriptor with id analytics, order 9, and BarChart3 icon', () => {
    expect(moduleDescriptor.id).toBe('analytics');
    expect(moduleDescriptor.order).toBe(9);
    expect(moduleDescriptor.iconName).toBe('BarChart3');
    expect(moduleDescriptor.titleEn).toBe('Analytics, KPIs & Commissions');
    expect(moduleDescriptor.titleId).toBe('Analitik, KPI & Komisi');
  });

  it('renders live KPI metrics, Rework Pareto breakdown, and supports Branch & Date filters', () => {
    renderAnalytics();

    expect(screen.getByText('Turnaround Time (TAT)')).toBeInTheDocument();
    expect(screen.getByText('First-Pass Yield (FPY)')).toBeInTheDocument();
    expect(screen.getByText('Warranty / Escape Rate')).toBeInTheDocument();
    expect(screen.getByText('Quote Conversion')).toBeInTheDocument();
    expect(screen.getByText(/Stock Turns & Dead Stock/i)).toBeInTheDocument();

    const paretoCard = screen.getByTestId('rework-pareto-card');
    expect(within(paretoCard).getByText('PART_DEFECT')).toBeInTheDocument();
    expect(within(paretoCard).getByText('WORKMANSHIP')).toBeInTheDocument();
    expect(within(paretoCard).getByText('MISDIAGNOSIS')).toBeInTheDocument();
    expect(within(paretoCard).getByText('NEW_DAMAGE')).toBeInTheDocument();
    expect(within(paretoCard).getByText('SOFTWARE_OS')).toBeInTheDocument();

    // Branch filter narrows financial revenue cleanly
    const allRev = screen.getByTestId('fin-revenue').textContent;
    fireEvent.change(screen.getByLabelText('Filter Branch'), {
      target: { value: 'bdg-dago' },
    });
    expect(screen.getByTestId('fin-revenue').textContent).not.toBe(allRev);
  });

  it('computes technician commission payouts in IDR from dynamic roster and updates totals on split changes', () => {
    renderAnalytics();

    fireEvent.click(screen.getByRole('tab', { name: /Commissions/i }));
    const commissionCard = screen.getByTestId('commission-engine-card');
    expect(within(commissionCard).getByText('Budi')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Raka')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Sinta')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Hendra')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Citra')).toBeInTheDocument();

    const totalEl = screen.getByTestId('total-commission-payout');
    const initialTotal = totalEl.textContent;
    expect(initialTotal).toMatch(/^Rp /);

    const splitInput = screen.getByLabelText('Commission Split Percentage');
    fireEvent.change(splitInput, { target: { value: '50' } });

    const updatedTotal = screen.getByTestId('total-commission-payout').textContent;
    expect(updatedTotal).toMatch(/^Rp /);
    expect(updatedTotal).not.toBe(initialTotal);

    fireEvent.click(within(commissionCard).getByRole('button', { name: 'Flat Rate' }));
    const flatRateTotal = screen.getByTestId('total-commission-payout').textContent;
    expect(flatRateTotal).toMatch(/^Rp /);
  });

  it('masks cost and margin figures across Overview, Commissions & CSV Table/Raw Preview for front_desk', () => {
    renderAnalytics();

    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    fireEvent.click(screen.getByRole('button', { name: 'Switch Front Desk' }));
    expect(screen.getByTestId('fin-cogs').textContent).toBe('Rp ••••••');
    expect(screen.getByTestId('fin-breakage').textContent).toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).toBe('Rp ••••••');
    expect(screen.getByTestId('fin-revenue').textContent).toMatch(/^Rp \d/);

    fireEvent.click(screen.getByRole('tab', { name: /Commissions/i }));
    expect(screen.getByTestId('total-commission-payout').textContent).toBe('Rp ••••••');

    fireEvent.click(screen.getByRole('tab', { name: /Tax & Accounting Export/i }));
    expect(screen.getByTestId('csv-preview-table').textContent).toContain('REDACTED');
    expect(screen.getByTestId('csv-preview-table').textContent).toContain('Cost/COGS values masked');

    fireEvent.click(screen.getByRole('button', { name: 'Enable Solo Counter' }));
    fireEvent.click(screen.getByRole('tab', { name: /Overview/i }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    fireEvent.click(screen.getByRole('button', { name: 'Enable Multi Role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Switch Owner' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
  });

  it('generates formatted CSV table and raw CSV preview for Jurnal.id and Coretax', () => {
    renderAnalytics();

    fireEvent.click(screen.getByRole('tab', { name: /Tax & Accounting Export/i }));
    const table = screen.getByTestId('csv-preview-table');
    expect(table.textContent).toContain('*Transaction No');

    fireEvent.click(screen.getByRole('button', { name: /Raw CSV Text/i }));
    const preview = screen.getByTestId('csv-preview');
    expect(preview.textContent).toContain(
      '*Transaction No,*Transaction Date,*Account Name,*Description,Debit,Credit,Branch'
    );

    const select = screen.getByLabelText('Accounting Export Format');
    fireEvent.change(select, { target: { value: 'coretax' } });

    expect(screen.getByTestId('csv-preview').textContent).toContain(
      'FK,KD_JENIS_TRANSAKSI,FG_PENGGANTI,NOMOR_FAKTUR,MASA_PAJAK,TAHUN_PAJAK,TANGGAL_FAKTUR,NPWP,NAMA,JUMLAH_DPP,JUMLAH_PPN,REFERENSI'
    );
  });

  it('masks financial COGS/margin/breakage for lead_tech, tech_l3, qc_tester, and warehouse while revealing for procurement and superadmin', () => {
    renderAnalytics();

    const nonFinancialRoles = [
      'Switch Lead Tech',
      'Switch Tech L3',
      'Switch QC Tester',
      'Switch Warehouse',
    ];

    for (const btnLabel of nonFinancialRoles) {
      fireEvent.click(screen.getByRole('button', { name: btnLabel }));
      expect(screen.getByText('Turnaround Time (TAT)')).toBeInTheDocument();
      expect(screen.getByText('First-Pass Yield (FPY)')).toBeInTheDocument();
      expect(screen.getByTestId('rework-pareto-card')).toBeInTheDocument();
      expect(screen.getByTestId('fin-cogs').textContent).toBe('Rp ••••••');
      expect(screen.getByTestId('fin-breakage').textContent).toBe('Rp ••••••');
      expect(screen.getByTestId('fin-margin').textContent).toBe('Rp ••••••');
    }

    fireEvent.click(screen.getByRole('button', { name: 'Switch Lead Tech' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enable Solo Counter' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    fireEvent.click(screen.getByRole('button', { name: 'Enable Multi Role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Switch Procurement' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    fireEvent.click(screen.getByRole('button', { name: 'Switch Superadmin' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');
  });
});
