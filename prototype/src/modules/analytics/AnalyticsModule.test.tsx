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

  it('renders live KPI metrics and Rework Pareto breakdown derived from store tickets', () => {
    renderAnalytics();

    expect(screen.getByText('Turnaround Time (TAT)')).toBeInTheDocument();
    expect(screen.getByText('First-Pass Yield (FPY)')).toBeInTheDocument();
    expect(screen.getByText('Warranty / Escape Rate')).toBeInTheDocument();
    expect(screen.getByText('Quote Conversion')).toBeInTheDocument();
    expect(screen.getByText('Stock Turns & Dead Stock')).toBeInTheDocument();

    const paretoCard = screen.getByTestId('rework-pareto-card');
    expect(within(paretoCard).getByText('PART_DEFECT')).toBeInTheDocument();
    expect(within(paretoCard).getByText('WORKMANSHIP')).toBeInTheDocument();
    expect(within(paretoCard).getByText('MISDIAGNOSIS')).toBeInTheDocument();
    expect(within(paretoCard).getByText('NEW_DAMAGE')).toBeInTheDocument();
    expect(within(paretoCard).getByText('SOFTWARE_OS')).toBeInTheDocument();
  });

  it('computes technician commission payouts in IDR and updates totals when changing split parameters', () => {
    renderAnalytics();

    const commissionCard = screen.getByTestId('commission-engine-card');
    expect(within(commissionCard).getByText('Budi')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Raka')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Sinta')).toBeInTheDocument();
    expect(within(commissionCard).getByText('Hendra')).toBeInTheDocument();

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

  it('masks cost and margin figures for front_desk in multi_role_branch mode and reveals them for owner or solo_counter', () => {
    renderAnalytics();

    // Default role is owner -> unmasked Rp values
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    // Switch to front_desk in multi_role_branch -> masked
    fireEvent.click(screen.getByRole('button', { name: 'Switch Front Desk' }));
    expect(screen.getByTestId('fin-cogs').textContent).toBe('Rp ••••••');
    expect(screen.getByTestId('fin-breakage').textContent).toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).toBe('Rp ••••••');
    expect(screen.getByTestId('fin-revenue').textContent).toMatch(/^Rp \d/);

    // Switch policy to solo_counter -> revealed even for front_desk
    fireEvent.click(screen.getByRole('button', { name: 'Enable Solo Counter' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    // Switch back to multi_role_branch + owner -> revealed
    fireEvent.click(screen.getByRole('button', { name: 'Enable Multi Role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Switch Owner' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
  });

  it('generates valid CSV export preview for Jurnal.id and Coretax', () => {
    renderAnalytics();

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

  it('masks financial COGS/margin/breakage for lead_tech, tech_l3, qc_tester, and warehouse while keeping operational KPIs visible, and reveals them for procurement and superadmin', () => {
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

    // solo_counter overrides masking for lead_tech
    fireEvent.click(screen.getByRole('button', { name: 'Switch Lead Tech' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enable Solo Counter' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    // Back to multi_role_branch: procurement and superadmin see full financials
    fireEvent.click(screen.getByRole('button', { name: 'Enable Multi Role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Switch Procurement' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');

    fireEvent.click(screen.getByRole('button', { name: 'Switch Superadmin' }));
    expect(screen.getByTestId('fin-cogs').textContent).not.toBe('Rp ••••••');
    expect(screen.getByTestId('fin-margin').textContent).not.toBe('Rp ••••••');
  });
});
