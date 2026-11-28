import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  FlaskConical,
  History,
  Package,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Truck,
  Wrench,
} from 'lucide-react';
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  RoleGateBanner,
  SectionHeader,
  formatIdr,
} from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type {
  BranchId,
  ModuleDescriptor,
  PartGrade,
  StockMovementType,
  VendorRma,
} from '../../types/domain';

type InventoryTab = 'stock' | 'donors' | 'procurement';

const PART_GRADE_LABELS: Record<PartGrade, { en: string; id: string }> = {
  oem_new: { en: 'Genuine OEM', id: 'OEM Asli Baru' },
  oem_pull: { en: 'OEM Pulled', id: 'OEM Cabutan' },
  oem_refurbished: { en: 'Refurbished OEM', id: 'OEM Rekondisi' },
  aftermarket_high: { en: 'Aftermarket High', id: 'Aftermarket Tinggi' },
  aftermarket_std: { en: 'Aftermarket Standard', id: 'Aftermarket Standar' },
};

const MOVEMENT_BADGE: Record<StockMovementType, 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral'> = {
  RECEIPT: 'green',
  RESERVE: 'blue',
  CONSUME: 'purple',
  RELEASE: 'neutral',
  RETURN: 'amber',
  TRANSFER: 'blue',
  ADJUST: 'amber',
  SCRAP: 'red',
  SHOP_DAMAGE: 'red',
};

const RMA_BADGE: Record<VendorRma['status'], 'amber' | 'blue' | 'green' | 'purple'> = {
  Pending_Return: 'amber',
  Shipped: 'blue',
  Credited: 'green',
  Replaced: 'purple',
};

export const InventoryModule: React.FC = () => {
  const {
    lang,
    branchId,
    branches,
    policy,
    tickets,
    selectedTicket,
    selectedTicketId,
    skus,
    partInstances,
    movements,
    reservations,
    donorBoards,
    testJigs,
    suppliers,
    purchaseOrders,
    vendorRmas,
    reservePart,
    consumePart,
    transferStock,
    createPurchaseOrder,
    receiveGrn,
    advanceVendorRma,
    logTestJigUse,
    harvestDonorPart,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState<InventoryTab>('stock');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [gradeFilter, setGradeFilter] = useState<PartGrade | 'all'>('all');
  const [movementFilter, setMovementFilter] = useState<StockMovementType | 'all'>('all');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Multi-branch transfer form
  const [transferSkuId, setTransferSkuId] = useState<string>(skus[0]?.id ?? '');
  const [transferFrom, setTransferFrom] = useState<BranchId>('jkt-pusat');
  const [transferTo, setTransferTo] = useState<BranchId>('jkt-selatan');
  const [transferQty, setTransferQty] = useState<number>(1);

  // Stock Opname state
  const [opnameModalOpen, setOpnameModalOpen] = useState(false);
  const [opnameCounts, setOpnameCounts] = useState<Record<string, number>>({});
  const [opnameSubmittedAt, setOpnameSubmittedAt] = useState<string | null>(null);

  // Manual PO draft form
  const [poSkuId, setPoSkuId] = useState<string>(skus[0]?.id ?? '');
  const [poSupplierId, setPoSupplierId] = useState<string>(suppliers[0]?.id ?? '');
  const [poQty, setPoQty] = useState<number>(3);

  const isEn = lang === 'en';
  const activeTicket = selectedTicket ?? tickets[0];
  const activeTicketId = activeTicket?.id ?? selectedTicketId;

  const categories = useMemo(
    () => Array.from(new Set(skus.map((s) => s.category))),
    [skus]
  );

  const filteredSkus = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return skus.filter((sku) => {
      if (categoryFilter !== 'all' && sku.category !== categoryFilter) return false;
      if (gradeFilter !== 'all' && sku.partGrade !== gradeFilter) return false;
      if (!q) return true;
      return (
        sku.id.toLowerCase().includes(q) ||
        sku.name.toLowerCase().includes(q) ||
        sku.compatibleModels.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [skus, searchQuery, categoryFilter, gradeFilter]);

  const lowStockSkus = useMemo(
    () =>
      skus.filter((sku) => {
        const onHand = sku.onHandByBranch[branchId] ?? 0;
        const reserved = sku.reservedByBranch[branchId] ?? 0;
        return onHand - reserved <= sku.reorderPoint;
      }),
    [skus, branchId]
  );

  const filteredMovements = useMemo(() => {
    const list = movementFilter === 'all'
      ? movements
      : movements.filter((m) => m.type === movementFilter);
    return [...list].reverse();
  }, [movements, movementFilter]);

  const activeBranchReservations = useMemo(
    () => reservations.filter((r) => r.branchId === branchId && r.active),
    [reservations, branchId]
  );

  const handleReserve = (skuId: string) => {
    const res = reservePart(activeTicketId, skuId, 1);
    if (res.ok) {
      setFeedback({
        kind: 'ok',
        text: isEn
          ? `Reserved 1x ${skuId} for ${activeTicketId}.`
          : `Berhasil reservasi 1x ${skuId} untuk ${activeTicketId}.`,
      });
    } else {
      setFeedback({ kind: 'err', text: res.error ?? 'Reservation failed' });
    }
  };

  const handleConsume = (skuId: string, partInstanceId?: string) => {
    consumePart(activeTicketId, skuId, partInstanceId);
    setFeedback({
      kind: 'ok',
      text: isEn
        ? `Consumed ${partInstanceId ?? skuId} on ${activeTicketId}.`
        : `Berhasil menggunakan ${partInstanceId ?? skuId} pada ${activeTicketId}.`,
    });
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (transferFrom === transferTo) {
      setFeedback({
        kind: 'err',
        text: isEn ? 'Source and destination branches must differ.' : 'Cabang asal dan tujuan harus berbeda.',
      });
      return;
    }
    const res = transferStock(transferSkuId, transferFrom, transferTo, transferQty);
    if (res.ok) {
      setFeedback({
        kind: 'ok',
        text: isEn
          ? `Transferred ${transferQty}x ${transferSkuId} (${transferFrom} → ${transferTo}).`
          : `Berhasil transfer ${transferQty}x ${transferSkuId} (${transferFrom} → ${transferTo}).`,
      });
    } else {
      setFeedback({ kind: 'err', text: res.error ?? 'Transfer failed' });
    }
  };

  const handleHarvest = (donorId: string, icName: string, targetId: string) => {
    const res = harvestDonorPart(donorId, icName, targetId);
    if (res.ok) {
      setFeedback({
        kind: 'ok',
        text: isEn
          ? `Harvested ${icName} from ${donorId} for ${targetId}.`
          : `Berhasil kanibal ${icName} dari ${donorId} untuk ${targetId}.`,
      });
    } else {
      setFeedback({ kind: 'err', text: res.error ?? 'Harvest failed' });
    }
  };

  const handleCreatePo = (supplierId: string, skuId: string, qty: number) => {
    const po = createPurchaseOrder(supplierId, branchId, skuId, qty);
    if (po) {
      setFeedback({
        kind: 'ok',
        text: isEn
          ? `Created PO ${po.id} (${qty}x ${skuId}) with deposit ${formatIdr(po.depositPaidIdr)}.`
          : `PO ${po.id} dibuat (${qty}x ${skuId}) dengan deposit ${formatIdr(po.depositPaidIdr)}.`,
      });
    }
  };

  const depositPolicyLabel = useMemo(() => {
    if (policy.specialOrderDeposit === '100_percent') {
      return isEn ? '100% Upfront Deposit' : 'Deposit 100% di Muka';
    }
    if (policy.specialOrderDeposit === 'partial_50') {
      return isEn ? '50% Partial Deposit' : 'Deposit Parsial 50%';
    }
    return isEn ? '0% Deposit (No Prepayment)' : 'Tanpa Deposit (0%)';
  }, [policy.specialOrderDeposit, isEn]);

  const openOpnameModal = () => {
    const initial: Record<string, number> = {};
    for (const sku of skus) {
      initial[sku.id] = sku.onHandByBranch[branchId] ?? 0;
    }
    setOpnameCounts(initial);
    setOpnameSubmittedAt(null);
    setOpnameModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <RoleGateBanner
        allowedRoles={['warehouse', 'owner', 'tech_l2', 'tech_l3', 'tech_l4']}
        messageEn="Inventory & Procurement is managed by Warehouse, Technicians, and Owner."
        messageId="Inventaris & Pengadaan dikelola oleh Gudang, Teknisi, dan Pemilik."
      />

      <SectionHeader
        title={isEn ? 'Inventory, Donor Boards & Procurement' : 'Inventaris, Kanibal & Pengadaan'}
        subtitle={
          isEn
            ? `Branch: ${branchId} · Active Ticket: ${activeTicketId} (${activeTicket?.device.model ?? '-'}) · Stock Mode: ${policy.stockMode}`
            : `Cabang: ${branchId} · Tiket Aktif: ${activeTicketId} (${activeTicket?.device.model ?? '-'}) · Mode Stok: ${policy.stockMode}`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={policy.stockMode === 'serialized_part_instance' ? 'purple' : 'blue'}>
              {policy.stockMode === 'serialized_part_instance'
                ? isEn ? 'Serialized PartInstance' : 'PartInstance Serial'
                : isEn ? 'Batch SKU Mode' : 'Mode Batch SKU'}
            </Badge>
            <Badge variant={lowStockSkus.length > 0 ? 'amber' : 'green'}>
              {lowStockSkus.length}{' '}
              {isEn ? 'Low Stock Alerts' : 'Peringatan Stok Rendah'}
            </Badge>
            <button
              type="button"
              onClick={openOpnameModal}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {isEn ? 'Stock Opname' : 'Stok Opname'}
            </button>
          </div>
        }
      />

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline opacity-75 hover:opacity-100"
          >
            {isEn ? 'Dismiss' : 'Tutup'}
          </button>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'stock'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package className="h-4 w-4" />
          {isEn ? 'Stock, Fitment & Ledger' : 'Stok, Fitment & Buku Besar'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('donors')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'donors'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Cpu className="h-4 w-4" />
          {isEn ? 'Donor Boards (Kanibal) & Test Jigs' : 'Kanibal Board & Test Jig'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('procurement')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'procurement'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="h-4 w-4" />
          {isEn ? 'Suppliers, PO/GRN & Vendor RMA' : 'Pemasok, PO/GRN & Vendor RMA'}
        </button>
      </div>

      {/* TAB 1: STOCK, FITMENT & LEDGER */}
      {activeTab === 'stock' && (
        <div className="space-y-5">
          {/* Catalog & Fitment Matrix */}
          <Card className="p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {isEn ? 'Part Catalog & Fitment Matrix' : 'Katalog Suku Cadang & Matriks Fitment'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'available = onHand - reserved. Reserve parts directly for the active ticket.'
                    : 'available = onHand - reserved. Reservasi langsung untuk tiket aktif.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isEn ? 'Search SKU or model...' : 'Cari SKU atau model...'}
                    className="rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <select
                  aria-label={isEn ? 'Filter category' : 'Filter kategori'}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">{isEn ? 'All Categories' : 'Semua Kategori'}</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={isEn ? 'Filter part grade' : 'Filter kualitas part'}
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value as PartGrade | 'all')}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">{isEn ? 'All Grades' : 'Semua Kualitas'}</option>
                  {(Object.keys(PART_GRADE_LABELS) as PartGrade[]).map((grade) => (
                    <option key={grade} value={grade}>
                      {PART_GRADE_LABELS[grade][lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredSkus.length === 0 ? (
              <EmptyState
                title={isEn ? 'No matching SKUs' : 'Tidak ada SKU yang cocok'}
                description={isEn ? 'Adjust your search or grade filters.' : 'Ubah kata kunci atau filter kualitas.'}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">SKU</th>
                      <th className="px-3 py-2 font-semibold">{isEn ? 'Fitment Models' : 'Model Kompatibel'}</th>
                      <th className="px-3 py-2 font-semibold">{isEn ? 'Grade' : 'Kualitas'}</th>
                      <th className="px-3 py-2 text-right font-semibold">{isEn ? 'On Hand' : 'Stok'}</th>
                      <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Reserved' : 'Direservasi'}</th>
                      <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Available' : 'Tersedia'}</th>
                      <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Retail Price' : 'Harga Jual'}</th>
                      <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSkus.map((sku) => {
                      const onHand = sku.onHandByBranch[branchId] ?? 0;
                      const reserved = sku.reservedByBranch[branchId] ?? 0;
                      const available = onHand - reserved;
                      const isLow = available <= sku.reorderPoint;
                      return (
                        <tr key={sku.id} data-testid={`sku-row-${sku.id}`} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900">{sku.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">{sku.id}</div>
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {sku.compatibleModels.join(', ')}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={sku.partGrade === 'oem_new' ? 'green' : 'blue'}>
                              {PART_GRADE_LABELS[sku.partGrade][lang]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">{onHand}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-amber-700">{reserved}</td>
                          <td className="px-3 py-2.5 text-right">
                            <span
                              data-testid={`sku-available-${sku.id}`}
                              className={`font-mono font-semibold ${
                                available <= 0
                                  ? 'text-red-600'
                                  : isLow
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {available}
                            </span>
                            {isLow && (
                              <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                {isEn ? 'Reorder' : 'Pesan Ulang'}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-slate-800">
                            {formatIdr(sku.retailPriceIdr)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={available < 1}
                                onClick={() => handleReserve(sku.id)}
                                className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                              >
                                {isEn ? `Reserve for ${activeTicketId}` : `Reservasi ${activeTicketId}`}
                              </button>
                              {policy.stockMode === 'batch_sku' && (
                                <button
                                  type="button"
                                  disabled={onHand < 1}
                                  onClick={() => handleConsume(sku.id)}
                                  className="rounded border border-purple-300 bg-purple-50 px-2 py-1 text-[11px] font-medium text-purple-700 hover:bg-purple-100 disabled:opacity-40"
                                >
                                  {isEn ? 'Consume Batch' : 'Pakai Batch'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {activeBranchReservations.length > 0 && (
              <div className="mt-4 rounded-md border border-blue-100 bg-blue-50/60 p-3">
                <div className="mb-1.5 text-xs font-semibold text-blue-900">
                  {isEn ? 'Active Stock Reservations' : 'Reservasi Stok Aktif'} ({activeBranchReservations.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeBranchReservations.map((r) => (
                    <Badge key={r.id} variant="blue">
                      {r.ticketId}: {r.qty}x {r.skuId}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Serialized PartInstances & Multi-Branch Transfer */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {policy.stockMode === 'serialized_part_instance'
                    ? isEn
                      ? 'Serialized PartInstances'
                      : 'Unit PartInstance Berseri'
                    : isEn
                    ? 'Serialized PartInstances (Batch Mode Active)'
                    : 'Unit PartInstance (Mode Batch Aktif)'}
                </h3>
                <Badge variant={policy.stockMode === 'serialized_part_instance' ? 'purple' : 'neutral'}>
                  {policy.stockMode}
                </Badge>
              </div>
              <div className="space-y-2">
                {partInstances.map((pi) => (
                  <div
                    key={pi.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-semibold text-slate-900">
                        {pi.serialCode} <span className="text-slate-400">({pi.id})</span>
                      </div>
                      <div className="text-slate-500">
                        {pi.skuId} · {PART_GRADE_LABELS[pi.partGrade][lang]} · {pi.branchId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {pi.pairingRequired && (
                        <Badge variant={pi.pairedOk ? 'green' : 'amber'}>
                          {pi.pairedOk
                            ? isEn ? 'Paired OK' : 'Terpairing OK'
                            : isEn ? 'Pairing Needed' : 'Perlu Pairing'}
                        </Badge>
                      )}
                      <Badge
                        variant={
                          pi.status === 'available'
                            ? 'green'
                            : pi.status === 'reserved'
                            ? 'blue'
                            : pi.status === 'quarantined_doa'
                            ? 'red'
                            : 'neutral'
                        }
                      >
                        {pi.status}
                      </Badge>
                      {(pi.status === 'available' || pi.status === 'reserved') && (
                        <button
                          type="button"
                          onClick={() => handleConsume(pi.skuId, pi.id)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {isEn ? 'Consume' : 'Pasang'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {isEn ? 'Multi-Branch Stock Transfer' : 'Transfer Stok Antar-Cabang'}
                </h3>
              </div>
              <form onSubmit={handleTransfer} className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">SKU</label>
                  <select
                    value={transferSkuId}
                    onChange={(e) => setTransferSkuId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {skus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      {isEn ? 'From' : 'Dari'}
                    </label>
                    <select
                      value={transferFrom}
                      onChange={(e) => setTransferFrom(e.target.value as BranchId)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      {isEn ? 'To' : 'Ke'}
                    </label>
                    <select
                      value={transferTo}
                      onChange={(e) => setTransferTo(e.target.value as BranchId)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      {isEn ? 'Qty' : 'Jumlah'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={transferQty}
                      onChange={(e) => setTransferQty(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  {isEn ? 'Execute Transfer' : 'Jalankan Transfer'}
                </button>
              </form>
            </Card>
          </div>

          {/* Immutable StockMovement Ledger */}
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {isEn ? 'Immutable Append-Only StockMovement Ledger' : 'Buku Besar StockMovement (Append-Only)'}
                </h3>
              </div>
              <select
                aria-label={isEn ? 'Filter movement type' : 'Filter tipe pergerakan'}
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value as StockMovementType | 'all')}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
              >
                <option value="all">{isEn ? 'All Movement Types' : 'Semua Tipe'}</option>
                {(Object.keys(MOVEMENT_BADGE) as StockMovementType[]).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Type' : 'Tipe'}</th>
                    <th className="px-3 py-2 font-semibold">SKU / Serial</th>
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Branch' : 'Cabang'}</th>
                    <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Qty' : 'Jml'}</th>
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Ticket' : 'Tiket'}</th>
                    <th className="px-3 py-2 font-semibold">{isEn ? 'Notes' : 'Catatan'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <Badge variant={MOVEMENT_BADGE[mov.type]}>{mov.type}</Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-800">
                        {mov.skuId}
                        {mov.partInstanceId ? ` (${mov.partInstanceId})` : ''}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{mov.branchId}</td>
                      <td className="px-3 py-2 text-right font-mono">{mov.qty}</td>
                      <td className="px-3 py-2 font-mono text-blue-700">{mov.ticketId ?? '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{mov.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: DONOR BOARDS (KANIBAL) & TEST JIGS */}
      {activeTab === 'donors' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Donor Boards */}
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {isEn ? 'Donor Boards (Kanibal) & IC Cross-Map' : 'Papan Kanibal (Donor) & Peta Silang IC'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? `Highlighting IC matches for active ticket ${activeTicketId} (${activeTicket?.device.model ?? '-'})`
                    : `Menyoroti kecocokan IC untuk tiket aktif ${activeTicketId} (${activeTicket?.device.model ?? '-'})`}
                </p>
              </div>
              <Badge variant="purple">{donorBoards.length} {isEn ? 'Boards' : 'Board'}</Badge>
            </div>

            <div className="space-y-4">
              {donorBoards.map((donor) => (
                <div key={donor.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{donor.model}</div>
                      <div className="text-xs text-slate-500">
                        {donor.id} · {donor.branchId} · {donor.conditionNote}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {donor.icCrossMap.map((ic) => {
                      const matchesActive = activeTicket
                        ? ic.compatibleModels.some(
                            (m) =>
                              m.toLowerCase() === activeTicket.device.model.toLowerCase() ||
                              activeTicket.device.model.toLowerCase().includes(m.toLowerCase())
                          )
                        : false;
                      const matchesTkt002 = ic.compatibleModels.includes('iPhone 13 Pro');
                      const targetForHarvest = matchesActive
                        ? activeTicketId
                        : matchesTkt002
                        ? 'TKT-2026-002'
                        : activeTicketId;

                      return (
                        <div
                          key={ic.icName}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                            matchesActive || matchesTkt002
                              ? 'border-blue-200 bg-blue-50/50'
                              : 'border-slate-200 bg-slate-50/40'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                              <span>{ic.icName}</span>
                              {matchesActive && (
                                <Badge variant="blue">
                                  {isEn ? `Matches ${activeTicketId}` : `Cocok ${activeTicketId}`}
                                </Badge>
                              )}
                              {!matchesActive && matchesTkt002 && (
                                <Badge variant="blue">
                                  {isEn ? 'Matches TKT-2026-002' : 'Cocok TKT-2026-002'}
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {isEn ? 'Compatible:' : 'Kompatibel:'} {ic.compatibleModels.join(', ')}
                            </div>
                          </div>
                          <div>
                            {ic.available ? (
                              <button
                                type="button"
                                onClick={() => handleHarvest(donor.id, ic.icName, targetForHarvest)}
                                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                              >
                                <Wrench className="h-3 w-3" />
                                {isEn ? `Harvest for ${targetForHarvest}` : `Kanibal ke ${targetForHarvest}`}
                              </button>
                            ) : (
                              <Badge variant="neutral">
                                {isEn ? `Harvested (${ic.harvestedForTicketId})` : `Terpakai (${ic.harvestedForTicketId})`}
                              </Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Known-Good Test Jigs */}
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {isEn ? 'Known-Good Test Jig Registry' : 'Registri Test Jig Known-Good'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'Track diagnostic jig cycles to prevent flex wear and false positives.'
                    : 'Pantau siklus pemakaian jig uji untuk mencegah keausan fleksibel.'}
                </p>
              </div>
              <FlaskConical className="h-5 w-5 text-blue-600" />
            </div>

            <div className="space-y-3">
              {testJigs.map((jig) => {
                const ratio = jig.maxUses > 0 ? jig.useCount / jig.maxUses : 0;
                const nearRetirement = ratio >= 0.8 && !jig.retired;
                return (
                  <div
                    key={jig.id}
                    data-testid={`jig-card-${jig.id}`}
                    className="rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">{jig.name}</div>
                        <div className="text-slate-500">
                          {jig.id} · {jig.branchId} · {jig.compatibleModels.join(', ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {jig.retired ? (
                          <Badge variant="red">{isEn ? 'Retired' : 'Pensiun'}</Badge>
                        ) : nearRetirement ? (
                          <Badge variant="amber">{isEn ? 'Retire Soon' : 'Segera Ganti'}</Badge>
                        ) : (
                          <Badge variant="green">{isEn ? 'Active' : 'Aktif'}</Badge>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                          <span>{isEn ? 'Usage Cycles' : 'Siklus Pemakaian'}</span>
                          <span data-testid={`jig-uses-${jig.id}`} className="font-mono font-semibold">
                            {jig.useCount} / {jig.maxUses}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              jig.retired
                                ? 'bg-red-500'
                                : nearRetirement
                                ? 'bg-amber-500'
                                : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={jig.retired}
                        onClick={() => logTestJigUse(jig.id)}
                        className="rounded bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {isEn ? 'Log Use' : 'Catat Pakai'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: SUPPLIERS, PO/GRN & VENDOR RMA */}
      {activeTab === 'procurement' && (
        <div className="space-y-5">
          {/* Suppliers & Defect Scorecards */}
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                {isEn ? 'Suppliers & Defect / RMA Scorecards' : 'Direktori Pemasok & Kartu Skor Cacat / RMA'}
              </h3>
              <Badge variant="blue">{depositPolicyLabel}</Badge>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {suppliers.map((sup) => {
                const supSkus = skus.filter((s) => s.supplierId === sup.id);
                const supRmas = vendorRmas.filter((r) => r.supplierId === sup.id);
                return (
                  <div key={sup.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{sup.name}</div>
                        <div className="text-slate-500">
                          {sup.id} · {sup.city} · {isEn ? `Lead time ${sup.leadTimeDays}d` : `Lead time ${sup.leadTimeDays}h`}
                        </div>
                      </div>
                      <Badge variant={sup.defectRatePct > 3 ? 'amber' : 'green'}>
                        {isEn ? 'Defect' : 'Cacat'}: {sup.defectRatePct}%
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                      <span>Rating: {sup.rating}/5</span>
                      <span>·</span>
                      <span>SKUs: {supSkus.length}</span>
                      <span>·</span>
                      <span>RMAs: {supRmas.length}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {supSkus.map((s) => (
                        <Badge key={s.id} variant="neutral">
                          {s.id} ({PART_GRADE_LABELS[s.partGrade][lang]})
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* PO Creation + GRN Receive */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {isEn ? 'Auto-Draft & Manual Purchase Order' : 'Auto-Draft & Buat Purchase Order'}
                </h3>
                <Badge variant="amber">{depositPolicyLabel}</Badge>
              </div>

              {lowStockSkus.length > 0 && (
                <div className="mb-4 space-y-2 rounded-md border border-amber-200 bg-amber-50/70 p-3 text-xs">
                  <div className="font-semibold text-amber-900">
                    {isEn ? 'Low-Stock Auto-Draft Suggestions' : 'Saran Auto-Draft Stok Rendah'}
                  </div>
                  {lowStockSkus.map((sku) => (
                    <div key={sku.id} className="flex items-center justify-between gap-2">
                      <span className="text-amber-900">
                        {sku.id} ({isEn ? 'Reorder' : 'Min'}: {sku.reorderPoint})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCreatePo(sku.supplierId, sku.id, Math.max(2, sku.reorderPoint * 2))}
                        className="inline-flex items-center gap-1 rounded bg-amber-700 px-2 py-1 text-[11px] font-medium text-white hover:bg-amber-800"
                      >
                        <PlusCircle className="h-3 w-3" />
                        {isEn ? 'Auto-Draft PO' : 'Buat PO Otomatis'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">SKU</label>
                  <select
                    value={poSkuId}
                    onChange={(e) => setPoSkuId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {skus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} — {formatIdr(s.unitCostIdr)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      {isEn ? 'Supplier' : 'Pemasok'}
                    </label>
                    <select
                      value={poSupplierId}
                      onChange={(e) => setPoSupplierId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {suppliers.map((sup) => (
                        <option key={sup.id} value={sup.id}>
                          {sup.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      {isEn ? 'Qty' : 'Jumlah'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={poQty}
                      onChange={(e) => setPoQty(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-md border border-slate-300 px-2 py-1.5"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCreatePo(poSupplierId, poSkuId, poQty)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  {isEn ? 'Create Purchase Order' : 'Buat Purchase Order'}
                </button>
              </div>
            </Card>

            {/* PO List & GRN Receive */}
            <Card className="p-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                {isEn ? 'Purchase Orders & GRN Inbound Receive' : 'Purchase Order & Penerimaan GRN'}
              </h3>
              <div className="space-y-2.5">
                {purchaseOrders.map((po) => (
                  <div
                    key={po.id}
                    data-testid={`po-card-${po.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {po.id} · {po.qty}x {po.skuId}
                      </div>
                      <div className="text-slate-500">
                        {po.supplierId} → {po.branchId} · {formatIdr(po.totalCostIdr)} (
                        {isEn ? 'Deposit' : 'DP'}: {formatIdr(po.depositPaidIdr)})
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={po.status === 'received' ? 'green' : 'blue'}>
                        {po.status}
                      </Badge>
                      {po.status !== 'received' && (
                        <button
                          type="button"
                          onClick={() => {
                            receiveGrn(po.id);
                            setFeedback({
                              kind: 'ok',
                              text: isEn
                                ? `GRN received for ${po.id}: +${po.qty} ${po.skuId} added to ${po.branchId}.`
                                : `GRN diterima untuk ${po.id}: +${po.qty} ${po.skuId} masuk ke ${po.branchId}.`,
                            });
                          }}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                        >
                          {isEn ? 'Receive GRN' : 'Terima GRN'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Vendor RMA Quarantine Tracker */}
          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                {isEn ? 'Vendor RMA Quarantine Tracker' : 'Pelacak Karantina Vendor RMA'}
              </h3>
            </div>
            <div className="space-y-2.5">
              {vendorRmas.map((rma) => (
                <div
                  key={rma.id}
                  data-testid={`rma-card-${rma.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {rma.id} · {rma.skuId} ({rma.supplierId})
                    </div>
                    <div className="text-slate-500">
                      {rma.reason}
                      {rma.ticketId ? ` · Ticket: ${rma.ticketId}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={RMA_BADGE[rma.status]}>{rma.status}</Badge>
                    {rma.status === 'Pending_Return' && (
                      <button
                        type="button"
                        onClick={() => advanceVendorRma(rma.id, 'Shipped')}
                        className="rounded bg-blue-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
                      >
                        {isEn ? 'Mark Shipped' : 'Tandai Dikirim'}
                      </button>
                    )}
                    {rma.status === 'Shipped' && (
                      <>
                        <button
                          type="button"
                          onClick={() => advanceVendorRma(rma.id, 'Credited')}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                        >
                          {isEn ? 'Mark Credited' : 'Tandai Dikreditkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => advanceVendorRma(rma.id, 'Replaced')}
                          className="rounded bg-purple-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-purple-700"
                        >
                          {isEn ? 'Mark Replaced' : 'Tandai Diganti'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Stock Opname Modal */}
      <Modal
        open={opnameModalOpen}
        onClose={() => setOpnameModalOpen(false)}
        title={isEn ? `Physical Stock Opname — ${branchId}` : `Stok Opname Fisik — ${branchId}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setOpnameModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {isEn ? 'Close' : 'Tutup'}
            </button>
            <button
              type="button"
              onClick={() => setOpnameSubmittedAt(new Date().toLocaleTimeString())}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {isEn ? 'Record Opname Audit' : 'Simpan Audit Opname'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {opnameSubmittedAt && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
              {isEn
                ? `Opname variance snapshot recorded at ${opnameSubmittedAt}.`
                : `Hasil selisih opname dicatat pada ${opnameSubmittedAt}.`}
            </div>
          )}
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-1.5 font-semibold">SKU</th>
                <th className="py-1.5 text-right font-semibold">{isEn ? 'System OnHand' : 'Stok Sistem'}</th>
                <th className="py-1.5 text-right font-semibold">{isEn ? 'Physical Count' : 'Hitungan Fisik'}</th>
                <th className="py-1.5 text-right font-semibold">{isEn ? 'Variance' : 'Selisih'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {skus.map((sku) => {
                const sysQty = sku.onHandByBranch[branchId] ?? 0;
                const counted = opnameCounts[sku.id] ?? sysQty;
                const variance = counted - sysQty;
                return (
                  <tr key={sku.id}>
                    <td className="py-2 font-mono">{sku.id}</td>
                    <td className="py-2 text-right font-mono">{sysQty}</td>
                    <td className="py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        value={counted}
                        onChange={(e) =>
                          setOpnameCounts((prev) => ({
                            ...prev,
                            [sku.id]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-16 rounded border border-slate-300 px-2 py-1 text-right font-mono"
                      />
                    </td>
                    <td
                      className={`py-2 text-right font-mono font-semibold ${
                        variance === 0 ? 'text-slate-500' : variance < 0 ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    >
                      {variance > 0 ? `+${variance}` : variance}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
};

export const moduleDescriptor: ModuleDescriptor = {
  id: 'inventory',
  order: 6,
  titleEn: 'Inventory, Donors & Procurement',
  titleId: 'Inventaris, Kanibal & Pengadaan',
  shortTitleEn: 'Inventory',
  shortTitleId: 'Inventaris',
  iconName: 'Package',
  Component: InventoryModule,
};
