import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShopProvider, useShopStore } from '../../store/shopStore';
import { TkmsModule, moduleDescriptor } from './TkmsModule';

const TicketSelectorHelper: React.FC<{ ticketId: string }> = ({ ticketId }) => {
  const { setSelectedTicketId } = useShopStore();
  return (
    <button type="button" onClick={() => setSelectedTicketId(ticketId)}>
      Select {ticketId}
    </button>
  );
};

describe('TkmsModule', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('exports valid moduleDescriptor with id tkms and iconName BookOpen', () => {
    expect(moduleDescriptor.id).toBe('tkms');
    expect(moduleDescriptor.order).toBe(7);
    expect(moduleDescriptor.iconName).toBe('BookOpen');
  });

  it('renders all 68 articles, filters cleanly, plus 35 glossary terms and 10 topology edges', () => {
    render(
      <ShopProvider>
        <TkmsModule />
      </ShopProvider>
    );

    expect(screen.getByText(/Showing 68 of 68 SRO playbooks/i)).toBeInTheDocument();

    // Filter by category C02
    fireEvent.click(screen.getByRole('button', { name: /C02: Battery & Power/i }));
    expect(screen.getByText(/Showing 6 of 68 SRO playbooks/i)).toBeInTheDocument();

    // Switch to Glossary tab and verify 35 terms
    fireEvent.click(screen.getByRole('button', { name: /SKOS Glossary \(35\)/i }));
    expect(screen.getByText('GLOS-01')).toBeInTheDocument();
    expect(screen.getByText('GLOS-35')).toBeInTheDocument();

    // Switch to Topology & EOL tab and verify 10 edges
    fireEvent.click(screen.getByRole('button', { name: /Topology SVG & EOL \/ Quartet/i }));
    expect(screen.getByText(/TOPO-01:/)).toBeInTheDocument();
    expect(screen.getByText(/TOPO-09:/)).toBeInTheDocument();
    expect(screen.getByText(/TOPO-10:/)).toBeInTheDocument();
  });

  it('shows CorruptedBitFault as NormativeFault and SQL/SHACL S2 aligned EOL authorities', () => {
    render(
      <ShopProvider>
        <TkmsModule />
      </ShopProvider>
    );

    // Enable Ontologist Dev-Mode and search for CorruptedBitFault
    fireEvent.click(screen.getByRole('button', { name: /Ontologist Dev-Mode/i }));
    const searchInput = screen.getByPlaceholderText(/Search KB ID, fault class/i);
    fireEvent.change(searchInput, { target: { value: 'CorruptedBitFault' } });

    expect(screen.getByText('KB-C12-01')).toBeInTheDocument();
    expect(screen.getAllByText('NormativeFault').length).toBeGreaterThan(0);

    // Verify SQL/SHACL S2 aligned EOL authorities
    fireEvent.click(screen.getByRole('button', { name: /Topology SVG & EOL \/ Quartet/i }));
    expect(screen.getByText('ClinicalDeath')).toBeInTheDocument();
    expect(screen.getByText('DiagnosticTool | Technician')).toBeInTheDocument();
    expect(screen.getByText('LegalDeath')).toBeInTheDocument();
    expect(screen.getByText('Carrier | Regulator | Manufacturer')).toBeInTheDocument();
  });

  it('RAG Copilot returns cited KB matches for swollen battery / ghost touch and abstains on out-of-scope query', () => {
    render(
      <ShopProvider>
        <TkmsModule />
      </ShopProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Claims Flywheel & RAG Copilot/i }));

    const ragInput = screen.getByLabelText('RAG Copilot query');
    const queryBtn = screen.getByRole('button', { name: /Query KB/i });

    // Strong match 1: swollen battery
    fireEvent.change(ragInput, { target: { value: 'swollen battery' } });
    fireEvent.click(queryBtn);
    expect(screen.getByText('[KB-C02-02]')).toBeInTheDocument();

    // Strong match 2: ghost touch
    fireEvent.change(ragInput, { target: { value: 'ghost touch' } });
    fireEvent.click(queryBtn);
    expect(screen.getByText(/Grounded Citations Found/i)).toBeInTheDocument();

    // Out-of-scope query triggers Strict Abstention
    fireEvent.change(ragInput, { target: { value: 'quantum flux capacitor' } });
    fireEvent.click(queryBtn);
    expect(screen.getByRole('alert')).toHaveTextContent(/Strict Abstention \/ Refusal/i);
  });

  it('VisitSnapshot JSON-LD validator flags Section 10 violation on KB-C10-02 (TKT-2026-004) when ownershipVerified is false, and passes when true', () => {
    render(
      <ShopProvider>
        <TicketSelectorHelper ticketId="TKT-2026-004" />
        <TkmsModule />
      </ShopProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Select TKT-2026-004' }));
    fireEvent.click(screen.getByRole('button', { name: /Ingestion & VisitSnapshot JSON-LD/i }));

    // TKT-2026-004 starts with ownershipVerified: false & stolenCheckPassed: false
    expect(screen.getByText('Section 10 VIOLATION')).toBeInTheDocument();

    // Toggle both ownershipVerified and stolenCheckPassed to true
    fireEvent.click(screen.getByLabelText('ownershipVerified'));
    fireEvent.click(screen.getByLabelText('stolenCheckPassed'));

    expect(screen.getByText('Section 10 PASS')).toBeInTheDocument();
  });
});
