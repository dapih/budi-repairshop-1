import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Edit3,
  FlaskConical,
  History,
  Package,
  Plus,
  PlusCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react';
import { ACTOR_SHELLS } from '../../auth/rbac';
import {
  ApprovalDecisionModal,
  Badge,
  Button,
  Card,
  ConfirmActionModal,
  EmptyState,
  FormSheet,
  InlineAlert,
  RoleGateBanner,
  SectionHeader,
  Select,
  Toast,
  formatIdr,
} from '../../components/UiPrimitives';
import { useShopStore } from '../../store/shopStore';
import type {
  ApprovalRequest,
  BranchId,
  ModuleDescriptor,
  PartGrade,
  PurchaseOrder,
  StockMovementType,
  StockSku,
  Supplier,
  UserRole,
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

function defaultTabForRole(role: UserRole): InventoryTab {
  return role === 'procurement' ? 'procurement' : 'stock';
}

export const InventoryModule: React.FC = () => {
  const {
    lang,
    branchId,
    branches,
    policy,
    effectiveRole,
    tickets,
    selectedTicket,
    selectedTicketId,
    setSelectedTicketId,
    skus,
    partInstances,
    movements,
    reservations,
    stockOpnames,
    donorBoards,
    testJigs,
    suppliers,
    purchaseOrders,
    vendorRmas,
    approvalRequests,
    createSku,
    updateSku,
    archiveSku,
    createSupplier,
    updateSupplier,
    archiveSupplier,
    submitStockOpname,
    reservePart,
    consumePart,
    transferStock,
    createPurchaseOrder,
    editPurchaseOrder,
    cancelPurchaseOrder,
    receiveGrn,
    createVendorRma,
    advanceVendorRma,
    logTestJigUse,
    harvestDonorPart,
    decideApproval,
  } = useShopStore();

  const shell = ACTOR_SHELLS[effectiveRole];
  const canSeeCostsAndMargins = shell.canSeeCostsAndMargins;
  const canApproveCommercial = shell.canApproveCommercial;

  const [activeTab, setActiveTab] = useState<InventoryTab>(() => defaultTabForRole(effectiveRole));
  useEffect(() => {
    setActiveTab(defaultTabForRole(effectiveRole));
  }, [effectiveRole]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [gradeFilter, setGradeFilter] = useState<PartGrade | 'all'>('all');
  const [movementFilter, setMovementFilter] = useState<StockMovementType | 'all'>('all');
  const [showArchivedSkus, setShowArchivedSkus] = useState(false);
  const [showArchivedSuppliers, setShowArchivedSuppliers] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Multi-branch transfer form
  const [transferSkuId, setTransferSkuId] = useState<string>(skus[0]?.id ?? '');
  const [transferFrom, setTransferFrom] = useState<BranchId>('jkt-pusat');
  const [transferTo, setTransferTo] = useState<BranchId>('jkt-selatan');
  const [transferQty, setTransferQty] = useState<number>(1);

  // Stock Opname FormSheet state
  const [opnameModalOpen, setOpnameModalOpen] = useState(false);
  const [opnameSkuId, setOpnameSkuId] = useState<string>(skus[0]?.id ?? '');
  const [opnameCountedQty, setOpnameCountedQty] = useState<number>(0);
  const [opnameReason, setOpnameReason] = useState('');
  const [opnameError, setOpnameError] = useState('');

  // SKU FormSheet (Create / Edit) & Archive Confirm
  const [skuSheetOpen, setSkuSheetOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<StockSku | null>(null);
  const [skuFormId, setSkuFormId] = useState('');
  const [skuFormName, setSkuFormName] = useState('');
  const [skuFormCategory, setSkuFormCategory] = useState('Display');
  const [skuFormModels, setSkuFormModels] = useState('');
  const [skuFormGrade, setSkuFormGrade] = useState<PartGrade>('oem_new');
  const [skuFormUnitCost, setSkuFormUnitCost] = useState<number>(0);
  const [skuFormRetailPrice, setSkuFormRetailPrice] = useState<number>(0);
  const [skuFormOnHand, setSkuFormOnHand] = useState<number>(1);
  const [skuFormReorder, setSkuFormReorder] = useState<number>(2);
  const [skuFormSupplierId, setSkuFormSupplierId] = useState<string>(suppliers[0]?.id ?? '');
  const [skuFormErr, setSkuFormErr] = useState('');
  const [archivingSku, setArchivingSku] = useState<StockSku | null>(null);

  // Supplier FormSheet (Create / Edit) & Archive Confirm
  const [supplierSheetOpen, setSupplierSheetOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supFormName, setSupFormName] = useState('');
  const [supFormCity, setSupFormCity] = useState('');
  const [supFormLeadTime, setSupFormLeadTime] = useState<number>(2);
  const [supFormDefectRate, setSupFormDefectRate] = useState<number>(2.0);
  const [supFormRating, setSupFormRating] = useState<number>(4.5);
  const [supFormErr, setSupFormErr] = useState('');
  const [archivingSupplier, setArchivingSupplier] = useState<Supplier | null>(null);

  // Manual PO draft form + Edit / Cancel PO
  const [poSkuId, setPoSkuId] = useState<string>(skus[0]?.id ?? '');
  const [poSupplierId, setPoSupplierId] = useState<string>(suppliers[0]?.id ?? '');
  const [poQty, setPoQty] = useState<number>(3);
  const [editingPo, setEditingPo] = useState<PurchaseOrder | null>(null);
  const [poEditQty, setPoEditQty] = useState<number>(1);
  const [cancellingPo, setCancellingPo] = useState<PurchaseOrder | null>(null);

  // Create Vendor RMA FormSheet
  const [rmaSheetOpen, setRmaSheetOpen] = useState(false);
  const [rmaSupplierId, setRmaSupplierId] = useState<string>(suppliers[0]?.id ?? '');
  const [rmaSkuId, setRmaSkuId] = useState<string>(skus[0]?.id ?? '');
  const [rmaTicketId, setRmaTicketId] = useState('');
  const [rmaReason, setRmaReason] = useState('');
  const [rmaErr, setRmaErr] = useState('');

  // Owner / Superadmin Approval Decision Modal
  const [decidingApproval, setDecidingApproval] = useState<ApprovalRequest | null>(null);

  const isEn = lang === 'en';
  const activeTicket = selectedTicket ?? tickets[0];
  const activeTicketId = activeTicket?.id ?? selectedTicketId;

  const activeSkus = useMemo(() => skus.filter((s) => !s.archivedAt), [skus]);
  const archivedSkuCount = useMemo(() => skus.filter((s) => Boolean(s.archivedAt)).length, [skus]);
  const activeSuppliers = useMemo(() => suppliers.filter((s) => !s.archivedAt), [suppliers]);
  const archivedSupplierCount = useMemo(
    () => suppliers.filter((s) => Boolean(s.archivedAt)).length,
    [suppliers]
  );

  const displayedSuppliers = useMemo(
    () => (showArchivedSuppliers ? suppliers : activeSuppliers),
    [showArchivedSuppliers, suppliers, activeSuppliers]
  );

  const categories = useMemo(
    () => Array.from(new Set(activeSkus.map((s) => s.category))),
    [activeSkus]
  );

  const filteredSkus = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return skus.filter((sku) => {
      if (!showArchivedSkus && sku.archivedAt) return false;
      if (categoryFilter !== 'all' && sku.category !== categoryFilter) return false;
      if (gradeFilter !== 'all' && sku.partGrade !== gradeFilter) return false;
      if (!q) return true;
      return (
        sku.id.toLowerCase().includes(q) ||
        sku.name.toLowerCase().includes(q) ||
        sku.compatibleModels.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [skus, showArchivedSkus, searchQuery, categoryFilter, gradeFilter]);

  const lowStockSkus = useMemo(
    () =>
      activeSkus.filter((sku) => {
        const onHand = sku.onHandByBranch[branchId] ?? 0;
        const reserved = sku.reservedByBranch[branchId] ?? 0;
        return onHand - reserved <= sku.reorderPoint;
      }),
    [activeSkus, branchId]
  );

  const filteredMovements = useMemo(() => {
    const list =
      movementFilter === 'all' ? movements : movements.filter((m) => m.type === movementFilter);
    return [...list].reverse();
  }, [movements, movementFilter]);

  const activeBranchReservations = useMemo(
    () => reservations.filter((r) => r.branchId === branchId && r.active),
    [reservations, branchId]
  );

  const branchOpnames = useMemo(
    () => stockOpnames.filter((o) => o.branchId === branchId),
    [stockOpnames, branchId]
  );

  const pendingCommercialApprovals = useMemo(
    () =>
      approvalRequests.filter(
        (a) => a.status === 'pending' && (a.kind === 'purchase_order' || a.kind === 'stock_opname')
      ),
    [approvalRequests]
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
        text: isEn
          ? 'Source and destination branches must differ.'
          : 'Cabang asal dan tujuan harus berbeda.',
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
          ? `Created PO ${po.id} (${qty}x ${skuId})${canSeeCostsAndMargins ? ` with deposit ${formatIdr(po.depositPaidIdr)}` : ''}.`
          : `PO ${po.id} dibuat (${qty}x ${skuId})${canSeeCostsAndMargins ? ` dengan deposit ${formatIdr(po.depositPaidIdr)}` : ''}.`,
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
    const firstSku = activeSkus[0] ?? skus[0];
    const initialId = firstSku?.id ?? '';
    setOpnameSkuId(initialId);
    setOpnameCountedQty(firstSku?.onHandByBranch[branchId] ?? 0);
    setOpnameReason('');
    setOpnameError('');
    setOpnameModalOpen(true);
  };

  const handleSelectOpnameSku = (nextSkuId: string) => {
    setOpnameSkuId(nextSkuId);
    const found = skus.find((s) => s.id === nextSkuId);
    setOpnameCountedQty(found?.onHandByBranch[branchId] ?? 0);
  };

  const handleSubmitOpname = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opnameSkuId) {
      setOpnameError(isEn ? 'Select a SKU to count.' : 'Pilih SKU untuk opname.');
      return;
    }
    if (!opnameReason.trim()) {
      setOpnameError(
        isEn ? 'Variance reason / audit notes are required.' : 'Alasan selisih / catatan audit wajib diisi.'
      );
      return;
    }
    const op = submitStockOpname(opnameSkuId, opnameCountedQty, opnameReason.trim());
    setOpnameModalOpen(false);
    setFeedback({
      kind: 'ok',
      text: isEn
        ? `Submitted Stock Opname ${op.id} for ${op.skuId} (variance ${op.varianceQty >= 0 ? `+${op.varianceQty}` : op.varianceQty}) — pending Owner approval.`
        : `Stok Opname ${op.id} untuk ${op.skuId} dikirim (selisih ${op.varianceQty >= 0 ? `+${op.varianceQty}` : op.varianceQty}) — menunggu persetujuan Pemilik.`,
    });
  };

  const openCreateSkuSheet = () => {
    setEditingSku(null);
    setSkuFormId('');
    setSkuFormName('');
    setSkuFormCategory('Display');
    setSkuFormModels('');
    setSkuFormGrade('oem_new');
    setSkuFormUnitCost(0);
    setSkuFormRetailPrice(0);
    setSkuFormOnHand(1);
    setSkuFormReorder(2);
    setSkuFormSupplierId(activeSuppliers[0]?.id ?? suppliers[0]?.id ?? '');
    setSkuFormErr('');
    setSkuSheetOpen(true);
  };

  const openEditSkuSheet = (sku: StockSku) => {
    setEditingSku(sku);
    setSkuFormId(sku.id);
    setSkuFormName(sku.name);
    setSkuFormCategory(sku.category);
    setSkuFormModels(sku.compatibleModels.join(', '));
    setSkuFormGrade(sku.partGrade);
    setSkuFormUnitCost(sku.unitCostIdr);
    setSkuFormRetailPrice(sku.retailPriceIdr);
    setSkuFormOnHand(sku.onHandByBranch[branchId] ?? 0);
    setSkuFormReorder(sku.reorderPoint);
    setSkuFormSupplierId(sku.supplierId);
    setSkuFormErr('');
    setSkuSheetOpen(true);
  };

  const handleSaveSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skuFormName.trim()) {
      setSkuFormErr(isEn ? 'SKU name is required.' : 'Nama SKU wajib diisi.');
      return;
    }
    const models = skuFormModels
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);

    if (editingSku) {
      updateSku(editingSku.id, {
        name: skuFormName.trim(),
        category: skuFormCategory.trim() || 'Display',
        compatibleModels: models.length > 0 ? models : editingSku.compatibleModels,
        partGrade: skuFormGrade,
        ...(canSeeCostsAndMargins ? { unitCostIdr: Math.max(0, skuFormUnitCost) } : {}),
        retailPriceIdr: Math.max(0, skuFormRetailPrice),
        reorderPoint: Math.max(0, skuFormReorder),
        supplierId: skuFormSupplierId,
      });
      const msg = isEn ? `Updated SKU ${editingSku.id}.` : `SKU ${editingSku.id} diperbarui.`;
      setFeedback({ kind: 'ok', text: msg });
      setToastMessage(msg);
    } else {
      const created = createSku({
        id: skuFormId.trim() || undefined,
        name: skuFormName.trim(),
        category: skuFormCategory.trim() || 'Display',
        compatibleModels: models.length > 0 ? models : ['Universal'],
        partGrade: skuFormGrade,
        unitCostIdr: canSeeCostsAndMargins ? Math.max(0, skuFormUnitCost) : 0,
        retailPriceIdr: Math.max(0, skuFormRetailPrice),
        onHandQty: Math.max(0, skuFormOnHand),
        reorderPoint: Math.max(0, skuFormReorder),
        supplierId: skuFormSupplierId || (activeSuppliers[0]?.id ?? 'SUP-JKT-01'),
      });
      setFeedback({
        kind: 'ok',
        text: isEn ? `Created SKU ${created.id} (${created.name}).` : `SKU ${created.id} (${created.name}) dibuat.`,
      });
    }
    setSkuSheetOpen(false);
  };

  const openCreateSupplierSheet = () => {
    setEditingSupplier(null);
    setSupFormName('');
    setSupFormCity('');
    setSupFormLeadTime(2);
    setSupFormDefectRate(2.0);
    setSupFormRating(4.5);
    setSupFormErr('');
    setSupplierSheetOpen(true);
  };

  const openEditSupplierSheet = (sup: Supplier) => {
    setEditingSupplier(sup);
    setSupFormName(sup.name);
    setSupFormCity(sup.city);
    setSupFormLeadTime(sup.leadTimeDays);
    setSupFormDefectRate(sup.defectRatePct);
    setSupFormRating(sup.rating);
    setSupFormErr('');
    setSupplierSheetOpen(true);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supFormName.trim() || !supFormCity.trim()) {
      setSupFormErr(isEn ? 'Supplier name and city are required.' : 'Nama pemasok dan kota wajib diisi.');
      return;
    }
    if (editingSupplier) {
      updateSupplier(editingSupplier.id, {
        name: supFormName.trim(),
        city: supFormCity.trim(),
        leadTimeDays: Math.max(1, supFormLeadTime),
        defectRatePct: Math.max(0, supFormDefectRate),
        rating: Math.min(5, Math.max(1, supFormRating)),
      });
      setFeedback({
        kind: 'ok',
        text: isEn ? `Updated supplier ${editingSupplier.name}.` : `Pemasok ${editingSupplier.name} diperbarui.`,
      });
    } else {
      const created = createSupplier({
        name: supFormName.trim(),
        city: supFormCity.trim(),
        leadTimeDays: Math.max(1, supFormLeadTime),
        defectRatePct: Math.max(0, supFormDefectRate),
        rating: Math.min(5, Math.max(1, supFormRating)),
      });
      setFeedback({
        kind: 'ok',
        text: isEn ? `Added supplier ${created.name} (${created.id}).` : `Pemasok ${created.name} (${created.id}) ditambahkan.`,
      });
    }
    setSupplierSheetOpen(false);
  };

  const handleSavePoEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPo) return;
    const qty = Math.max(1, poEditQty);
    editPurchaseOrder(editingPo.id, qty);
    setFeedback({
      kind: 'ok',
      text: isEn
        ? `Updated ${editingPo.id} quantity to ${qty}.`
        : `Jumlah ${editingPo.id} diubah menjadi ${qty}.`,
    });
    setEditingPo(null);
  };

  const openCreateRmaSheet = () => {
    setRmaSupplierId(activeSuppliers[0]?.id ?? suppliers[0]?.id ?? '');
    setRmaSkuId(activeSkus[0]?.id ?? skus[0]?.id ?? '');
    setRmaTicketId('');
    setRmaReason('');
    setRmaErr('');
    setRmaSheetOpen(true);
  };

  const handleSaveVendorRma = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rmaReason.trim()) {
      setRmaErr(isEn ? 'Defect / RMA reason is required.' : 'Alasan cacat / RMA wajib diisi.');
      return;
    }
    const created = createVendorRma(
      rmaSupplierId,
      rmaSkuId,
      rmaReason.trim(),
      rmaTicketId.trim() || undefined
    );
    setFeedback({
      kind: 'ok',
      text: isEn ? `Created Vendor RMA ${created.id} for ${created.skuId}.` : `Vendor RMA ${created.id} dibuat untuk ${created.skuId}.`,
    });
    setRmaSheetOpen(false);
  };

  const selectedOpnameSku = skus.find((s) => s.id === opnameSkuId);
  const selectedOpnameSystemQty = selectedOpnameSku?.onHandByBranch[branchId] ?? 0;
  const selectedOpnameVariance = opnameCountedQty - selectedOpnameSystemQty;

  const roleWorkspaceBanner = useMemo(() => {
    if (effectiveRole === 'warehouse') {
      return {
        cls: 'border-blue-200 bg-blue-50 text-blue-950',
        title: isEn ? 'Warehouse Workspace (Gudang)' : 'Ruang Kerja Gudang (Warehouse)',
        desc: isEn
          ? 'Focused on physical Stock, Serials, Stock Opname, GRN Inbound, Donor Boards & Test Jigs. Unit costs and margins are hidden.'
          : 'Fokus pada Stok Fisik, Serial, Stok Opname, Penerimaan GRN, Papan Kanibal & Test Jig. Harga modal dan margin disembunyikan.',
      };
    }
    if (effectiveRole === 'procurement') {
      return {
        cls: 'border-purple-200 bg-purple-50 text-purple-950',
        title: isEn ? 'Procurement Workspace (Purchasing)' : 'Ruang Kerja Pengadaan (Procurement)',
        desc: isEn
          ? 'Focused on Suppliers, Purchase Orders, Special-Order Deposits & Vendor RMA. Unit costs & margin data visible.'
          : 'Fokus pada Pemasok, Purchase Order, Deposit Pesanan Khusus & Vendor RMA. Data biaya modal & margin ditampilkan.',
      };
    }
    if (effectiveRole === 'owner' || effectiveRole === 'superadmin') {
      return {
        cls: 'border-emerald-200 bg-emerald-50 text-emerald-950',
        title: isEn
          ? 'Owner / Oversight Workspace — Full Warehouse, Procurement & Approvals'
          : 'Ruang Kerja Pemilik — Gudang, Pengadaan & Persetujuan Penuh',
        desc: isEn
          ? 'Full visibility across physical stock, supplier scorecards, unit margins, and pending PO / Stock Opname approvals.'
          : 'Visibilitas penuh atas stok fisik, skor pemasok, margin unit, serta persetujuan PO & Stok Opname tertunda.',
      };
    }
    return null;
  }, [effectiveRole, isEn]);

  return (
    <div className="space-y-5">
      <RoleGateBanner
        allowedRoles={['warehouse', 'procurement', 'owner', 'tech_l2', 'tech_l3', 'tech_l4']}
        messageEn="Inventory & Procurement is managed by Warehouse, Procurement, Technicians, and Owner."
        messageId="Inventaris & Pengadaan dikelola oleh Gudang, Pengadaan, Teknisi, dan Pemilik."
      />

      {roleWorkspaceBanner && (
        <div
          data-testid="inventory-role-banner"
          className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm ${roleWorkspaceBanner.cls}`}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-semibold">{roleWorkspaceBanner.title}</div>
            <div className="mt-0.5 text-xs opacity-90">{roleWorkspaceBanner.desc}</div>
          </div>
        </div>
      )}

      <SectionHeader
        title={isEn ? 'Inventory, Donor Boards & Procurement' : 'Inventaris, Kanibal & Pengadaan'}
        subtitle={
          isEn
            ? `Branch: ${branchId} · Active Ticket: ${activeTicketId} (${activeTicket?.device.model ?? '-'}) · Stock Mode: ${policy.stockMode}`
            : `Cabang: ${branchId} · Tiket Aktif: ${activeTicketId} (${activeTicket?.device.model ?? '-'}) · Mode Stok: ${policy.stockMode}`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={isEn ? 'Active Ticket Context' : 'Konteks Tiket Aktif'}
              value={activeTicketId}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="w-auto min-w-[200px]"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} — {t.device.brand} {t.device.model}
                </option>
              ))}
            </Select>
            <Badge variant={policy.stockMode === 'serialized_part_instance' ? 'indigo' : 'neutral'}>
              {policy.stockMode === 'serialized_part_instance'
                ? isEn
                  ? 'Serialized PartInstance'
                  : 'PartInstance Serial'
                : isEn
                  ? 'Batch SKU Mode'
                  : 'Mode Batch SKU'}
            </Badge>
            <Badge variant={lowStockSkus.length > 0 ? 'amber' : 'green'}>
              {lowStockSkus.length} {isEn ? 'Low Stock Alerts' : 'Peringatan Stok Rendah'}
            </Badge>
            <Button variant="secondary" size="sm" onClick={openOpnameModal}>
              <ClipboardCheck className="h-3.5 w-3.5" />
              {isEn ? 'Stock Opname' : 'Stok Opname'}
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-sm ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="min-h-[32px] shrink-0 px-2 text-xs font-medium underline opacity-75 hover:opacity-100"
          >
            {isEn ? 'Dismiss' : 'Tutup'}
          </button>
        </div>
      )}

      {/* Owner / Superadmin Commercial Approvals (PO & Stock Opname) */}
      {canApproveCommercial && (
        <Card className="border-amber-200 bg-amber-50/40 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                {isEn ? 'Pending PO & Stock Opname Approvals' : 'Persetujuan PO & Stok Opname Tertunda'}
              </h3>
            </div>
            <Badge variant={pendingCommercialApprovals.length > 0 ? 'amber' : 'green'}>
              {pendingCommercialApprovals.length} {isEn ? 'Pending' : 'Menunggu'}
            </Badge>
          </div>

          {pendingCommercialApprovals.length === 0 ? (
            <p className="text-xs text-slate-600">
              {isEn
                ? 'No pending Purchase Order or Stock Opname variance approvals.'
                : 'Tidak ada persetujuan Purchase Order atau selisih Stok Opname yang tertunda.'}
            </p>
          ) : (
            <div data-testid="pending-commercial-approvals" className="grid gap-3 md:grid-cols-2">
              {pendingCommercialApprovals.map((apr) => (
                <div
                  key={apr.id}
                  data-testid={`approval-card-${apr.id}`}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-white p-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge variant={apr.kind === 'purchase_order' ? 'blue' : 'purple'}>
                        {apr.kind === 'purchase_order' ? 'Purchase Order' : 'Stock Opname'}
                      </Badge>
                      <span className="font-mono text-[11px] text-slate-500">{apr.id}</span>
                    </div>
                    <div className="mt-1.5 font-semibold text-slate-900">{apr.title}</div>
                    <div className="mt-1 text-slate-600">{apr.notes}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>
                        {isEn ? 'By' : 'Oleh'}: {apr.requestedByName}
                      </span>
                      {apr.amountIdr !== undefined && canSeeCostsAndMargins && (
                        <span>· {formatIdr(apr.amountIdr)}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setDecidingApproval(apr)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {isEn ? 'Review & Decide' : 'Tinjau & Putuskan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'stock'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Package className="h-4 w-4" />
          {isEn ? 'Stock, Fitment & Ledger' : 'Stok, Fitment & Buku Besar'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('donors')}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'donors'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Cpu className="h-4 w-4" />
          {isEn ? 'Donor Boards (Kanibal) & Test Jigs' : 'Kanibal Board & Test Jig'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('procurement')}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === 'procurement'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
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
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                <div className="relative w-full sm:w-auto">
                  <Search className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isEn ? 'Search SKU or model...' : 'Cari SKU atau model...'}
                    className="min-h-[40px] w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none sm:w-44"
                  />
                </div>
                <select
                  aria-label={isEn ? 'Filter category' : 'Filter kategori'}
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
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
                  className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">{isEn ? 'All Grades' : 'Semua Kualitas'}</option>
                  {(Object.keys(PART_GRADE_LABELS) as PartGrade[]).map((grade) => (
                    <option key={grade} value={grade}>
                      {PART_GRADE_LABELS[grade][lang]}
                    </option>
                  ))}
                </select>
                {archivedSkuCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowArchivedSkus((v) => !v)}
                    className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {showArchivedSkus
                      ? isEn
                        ? 'Hide Archived'
                        : 'Sembunyikan Arsip'
                      : isEn
                        ? `Archived (${archivedSkuCount})`
                        : `Diarsipkan (${archivedSkuCount})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateSkuSheet}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isEn ? 'Add SKU' : 'Tambah SKU'}
                </button>
              </div>
            </div>

            {filteredSkus.length === 0 ? (
              <EmptyState
                title={isEn ? 'No matching SKUs' : 'Tidak ada SKU yang cocok'}
                description={isEn ? 'Adjust your search or grade filters.' : 'Ubah kata kunci atau filter kualitas.'}
              />
            ) : (
              <>
                {/* Mobile Card Layout (< md) */}
                <div className="space-y-3 md:hidden">
                  {filteredSkus.map((sku) => {
                    const onHand = sku.onHandByBranch[branchId] ?? 0;
                    const reserved = sku.reservedByBranch[branchId] ?? 0;
                    const available = onHand - reserved;
                    const isLow = available <= sku.reorderPoint;
                    const marginIdr = sku.retailPriceIdr - sku.unitCostIdr;
                    return (
                      <div
                        key={sku.id}
                        data-testid={`sku-mobile-card-${sku.id}`}
                        className={`rounded-lg border p-3 text-xs ${
                          sku.archivedAt ? 'border-slate-200 bg-slate-50 opacity-75' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">{sku.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">{sku.id}</div>
                          </div>
                          <Badge variant={sku.partGrade === 'oem_new' ? 'green' : 'blue'}>
                            {PART_GRADE_LABELS[sku.partGrade][lang]}
                          </Badge>
                        </div>
                        <div className="mt-1.5 text-slate-600">{sku.compatibleModels.join(', ')}</div>
                        <div className="mt-2 grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-2 text-center font-mono">
                          <div>
                            <div className="text-[10px] text-slate-500">{isEn ? 'On Hand' : 'Stok'}</div>
                            <div className="font-semibold text-slate-900">{onHand}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">{isEn ? 'Reserved' : 'Reservasi'}</div>
                            <div className="font-semibold text-amber-700">{reserved}</div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500">{isEn ? 'Available' : 'Tersedia'}</div>
                            <div
                              className={`font-semibold ${
                                available <= 0
                                  ? 'text-red-600'
                                  : isLow
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {available}
                            </div>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-800">
                            {formatIdr(sku.retailPriceIdr)}
                          </span>
                          {canSeeCostsAndMargins && (
                            <span className="font-mono text-[11px] text-slate-500">
                              {isEn ? 'Cost' : 'Modal'}: {formatIdr(sku.unitCostIdr)} · {isEn ? 'Margin' : 'Margin'}:{' '}
                              {formatIdr(marginIdr)}
                            </span>
                          )}
                        </div>
                        {!sku.archivedAt && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={available < 1}
                              onClick={() => handleReserve(sku.id)}
                              className="min-h-[40px] flex-1 rounded bg-blue-600 px-2.5 py-2 text-[11px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                              {isEn ? `Reserve for ${activeTicketId}` : `Reservasi ${activeTicketId}`}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditSkuSheet(sku)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              {isEn ? 'Edit' : 'Ubah'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setArchivingSku(sku)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-medium text-red-700 hover:bg-red-100"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              {isEn ? 'Archive' : 'Arsip'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table Layout (>= md) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="px-3 py-2 font-semibold">SKU</th>
                        <th className="px-3 py-2 font-semibold">{isEn ? 'Fitment Models' : 'Model Kompatibel'}</th>
                        <th className="px-3 py-2 font-semibold">{isEn ? 'Grade' : 'Kualitas'}</th>
                        <th className="px-3 py-2 text-right font-semibold">{isEn ? 'On Hand' : 'Stok'}</th>
                        <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Reserved' : 'Direservasi'}</th>
                        <th className="px-3 py-2 text-right font-semibold">{isEn ? 'Available' : 'Tersedia'}</th>
                        {canSeeCostsAndMargins && (
                          <th className="px-3 py-2 text-right font-semibold">
                            {isEn ? 'Unit Cost / Margin' : 'Modal / Margin'}
                          </th>
                        )}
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
                        const marginIdr = sku.retailPriceIdr - sku.unitCostIdr;
                        return (
                          <tr
                            key={sku.id}
                            data-testid={`sku-row-${sku.id}`}
                            className={`hover:bg-slate-50 ${sku.archivedAt ? 'opacity-60' : ''}`}
                          >
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                                <span>{sku.name}</span>
                                {sku.archivedAt && <Badge variant="neutral">{isEn ? 'Archived' : 'Arsip'}</Badge>}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500">{sku.id}</div>
                            </td>
                            <td className="px-3 py-2.5 text-slate-700">{sku.compatibleModels.join(', ')}</td>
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
                            {canSeeCostsAndMargins && (
                              <td className="px-3 py-2.5 text-right font-mono">
                                <div className="text-slate-700">{formatIdr(sku.unitCostIdr)}</div>
                                <div className="text-[11px] text-emerald-700">+{formatIdr(marginIdr)}</div>
                              </td>
                            )}
                            <td className="px-3 py-2.5 text-right font-mono text-slate-800">
                              {formatIdr(sku.retailPriceIdr)}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={available < 1 || Boolean(sku.archivedAt)}
                                  onClick={() => handleReserve(sku.id)}
                                  className="min-h-[40px] rounded bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                                >
                                  {isEn ? `Reserve for ${activeTicketId}` : `Reservasi ${activeTicketId}`}
                                </button>
                                {policy.stockMode === 'batch_sku' && (
                                  <button
                                    type="button"
                                    disabled={onHand < 1 || Boolean(sku.archivedAt)}
                                    onClick={() => handleConsume(sku.id)}
                                    className="min-h-[40px] rounded border border-purple-300 bg-purple-50 px-2 py-1.5 text-[11px] font-medium text-purple-700 hover:bg-purple-100 disabled:opacity-40"
                                  >
                                    {isEn ? 'Consume Batch' : 'Pakai Batch'}
                                  </button>
                                )}
                                {!sku.archivedAt && (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Edit ${sku.id}`}
                                      onClick={() => openEditSkuSheet(sku)}
                                      className="inline-flex min-h-[40px] items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      <Edit3 className="h-3 w-3" />
                                      {isEn ? 'Edit' : 'Ubah'}
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Archive ${sku.id}`}
                                      onClick={() => setArchivingSku(sku)}
                                      className="inline-flex min-h-[40px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                                    >
                                      <Archive className="h-3 w-3" />
                                      {isEn ? 'Archive' : 'Arsip'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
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
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {policy.stockMode === 'serialized_part_instance'
                    ? isEn
                      ? 'Serialized PartInstances'
                      : 'Unit PartInstance Berseri'
                    : isEn
                      ? 'Serialized PartInstances (Batch Mode Active)'
                      : 'Unit PartInstance (Mode Batch Aktif)'}
                </h3>
                <Badge variant={policy.stockMode === 'serialized_part_instance' ? 'indigo' : 'neutral'}>
                  {policy.stockMode === 'serialized_part_instance' ? 'Serialized Mode' : 'Batch Mode'}
                </Badge>
              </div>
              {policy.stockMode === 'batch_sku' ? (
                <InlineAlert tone="info">
                  {isEn
                    ? 'Batch SKU tracking is active — individual serialized part instances are hidden. Switch to Serialized PartInstance in Shop Settings to track per-unit serials.'
                    : 'Mode Batch SKU aktif — unit berseri per item disembunyikan. Ubah ke PartInstance Berseri di Pengaturan Toko bila perlu.'}
                </InlineAlert>
              ) : (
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
                    <div className="flex flex-wrap items-center gap-2">
                      {pi.pairingRequired && (
                        <Badge variant={pi.pairedOk ? 'green' : 'amber'}>
                          {pi.pairedOk
                            ? isEn
                              ? 'Paired OK'
                              : 'Terpairing OK'
                            : isEn
                              ? 'Pairing Needed'
                              : 'Perlu Pairing'}
                        </Badge>
                      )}
                      <Badge
                        variant={
                          pi.status === 'available'
                            ? 'green'
                            : pi.status === 'reserved'
                              ? 'indigo'
                              : pi.status === 'quarantined_doa'
                                ? 'red'
                                : 'neutral'
                        }
                      >
                        {pi.status}
                      </Badge>
                      {(pi.status === 'available' || pi.status === 'reserved') && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleConsume(pi.skuId, pi.id)}
                        >
                          {isEn ? 'Consume' : 'Pasang'}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              )}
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
                    className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {activeSkus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">{isEn ? 'From' : 'Dari'}</label>
                    <select
                      value={transferFrom}
                      onChange={(e) => setTransferFrom(e.target.value as BranchId)}
                      className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">{isEn ? 'To' : 'Ke'}</label>
                    <select
                      value={transferTo}
                      onChange={(e) => setTransferTo(e.target.value as BranchId)}
                      className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.id}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">{isEn ? 'Qty' : 'Jumlah'}</label>
                    <input
                      type="number"
                      min={1}
                      value={transferQty}
                      onChange={(e) => setTransferQty(Math.max(1, Number(e.target.value)))}
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-2 py-1.5"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  {isEn ? 'Execute Transfer' : 'Jalankan Transfer'}
                </button>
              </form>
            </Card>
          </div>

          {/* Stock Opname Records for Branch */}
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {isEn ? 'Stock Opname Variance Records' : 'Catatan Selisih Stok Opname'}
                </h3>
              </div>
              <button
                type="button"
                onClick={openOpnameModal}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {isEn ? 'Submit Opname Count' : 'Kirim Hitungan Opname'}
              </button>
            </div>
            {branchOpnames.length === 0 ? (
              <p className="text-xs text-slate-500">
                {isEn ? 'No stock opname audits recorded for this branch.' : 'Belum ada audit stok opname di cabang ini.'}
              </p>
            ) : (
              <div className="space-y-2">
                {branchOpnames.map((op) => (
                  <div
                    key={op.id}
                    data-testid={`opname-record-${op.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {op.id} · <span className="font-mono">{op.skuId}</span> ({op.systemQty} → {op.countedQty},{' '}
                        {isEn ? 'variance' : 'selisih'}:{' '}
                        <span className={op.varianceQty < 0 ? 'text-red-600' : 'text-emerald-700'}>
                          {op.varianceQty > 0 ? `+${op.varianceQty}` : op.varianceQty}
                        </span>
                        )
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {op.reason} · {isEn ? 'By' : 'Oleh'}: {op.submittedBy}
                      </div>
                    </div>
                    <Badge
                      variant={
                        op.status === 'approved' ? 'green' : op.status === 'rejected' ? 'red' : 'amber'
                      }
                    >
                      {op.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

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
                className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="all">{isEn ? 'All Movement Types' : 'Semua Tipe'}</option>
                {(Object.keys(MOVEMENT_BADGE) as StockMovementType[]).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            {filteredMovements.length === 0 ? (
              <EmptyState
                title={isEn ? 'No Stock Movements' : 'Belum Ada Pergerakan Stok'}
                description={
                  isEn
                    ? 'Adjust the movement type filter or log receipts/reservations.'
                    : 'Ubah filter tipe pergerakan atau catat penerimaan stok.'
                }
              />
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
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
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{mov.qty}</td>
                      <td className="px-3 py-2 font-mono text-indigo-700">{mov.ticketId ?? '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{mov.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: DONOR BOARDS (KANIBAL) & TEST JIGS */}
      {activeTab === 'donors' && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Donor Boards */}
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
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
              <Badge variant="purple">
                {donorBoards.length} {isEn ? 'Boards' : 'Board'}
              </Badge>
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
                            <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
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
                                className="inline-flex min-h-[40px] items-center gap-1 rounded bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800"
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
            <div className="mb-3 flex items-center justify-between gap-2">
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
              <FlaskConical className="h-5 w-5 shrink-0 text-blue-600" />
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
                        className="min-h-[40px] rounded bg-blue-600 px-3 py-2 text-[11px] font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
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
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {isEn ? 'Suppliers & Defect / RMA Scorecards' : 'Direktori Pemasok & Kartu Skor Cacat / RMA'}
                </h3>
                <Badge variant="blue">{depositPolicyLabel}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {archivedSupplierCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowArchivedSuppliers((v) => !v)}
                    className="min-h-[40px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {showArchivedSuppliers
                      ? isEn
                        ? 'Hide Archived'
                        : 'Sembunyikan Arsip'
                      : isEn
                        ? `Archived (${archivedSupplierCount})`
                        : `Arsip (${archivedSupplierCount})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateSupplierSheet}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isEn ? 'Add Supplier' : 'Tambah Pemasok'}
                </button>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {displayedSuppliers.map((sup) => {
                const supSkus = activeSkus.filter((s) => s.supplierId === sup.id);
                const supRmas = vendorRmas.filter((r) => r.supplierId === sup.id);
                return (
                  <div
                    key={sup.id}
                    data-testid={`supplier-card-${sup.id}`}
                    className={`rounded-lg border border-slate-200 p-3 text-xs ${sup.archivedAt ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                          <span>{sup.name}</span>
                          {sup.archivedAt && <Badge variant="neutral">{isEn ? 'Archived' : 'Arsip'}</Badge>}
                        </div>
                        <div className="text-slate-500">
                          {sup.id} · {sup.city} ·{' '}
                          {isEn ? `Lead time ${sup.leadTimeDays}d` : `Lead time ${sup.leadTimeDays}h`}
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
                    {!sup.archivedAt && (
                      <div className="mt-3 flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => openEditSupplierSheet(sup)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3 w-3" />
                          {isEn ? 'Edit' : 'Ubah'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchivingSupplier(sup)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                        >
                          <Archive className="h-3 w-3" />
                          {isEn ? 'Archive' : 'Arsip'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* PO Creation + GRN Receive */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                    <div key={sku.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-amber-900">
                        {sku.id} ({isEn ? 'Reorder' : 'Min'}: {sku.reorderPoint})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCreatePo(sku.supplierId, sku.id, Math.max(2, sku.reorderPoint * 2))
                        }
                        className="inline-flex min-h-[40px] items-center gap-1 rounded bg-amber-700 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-amber-800"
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
                    className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {activeSkus.map((s) => (
                      <option key={s.id} value={s.id}>
                        {canSeeCostsAndMargins ? `${s.id} — ${formatIdr(s.unitCostIdr)}` : `${s.id} — ${s.name}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">
                      {isEn ? 'Supplier' : 'Pemasok'}
                    </label>
                    <select
                      value={poSupplierId}
                      onChange={(e) => setPoSupplierId(e.target.value)}
                      className="min-h-[40px] w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
                    >
                      {activeSuppliers.map((sup) => (
                        <option key={sup.id} value={sup.id}>
                          {sup.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700">{isEn ? 'Qty' : 'Jumlah'}</label>
                    <input
                      type="number"
                      min={1}
                      value={poQty}
                      onChange={(e) => setPoQty(Math.max(1, Number(e.target.value)))}
                      className="min-h-[40px] w-full rounded-md border border-slate-300 px-2 py-1.5"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCreatePo(poSupplierId, poSkuId, poQty)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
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
                    className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {po.id} · {po.qty}x {po.skuId}
                      </div>
                      <div className="text-slate-500">
                        {po.supplierId} → {po.branchId}
                        {canSeeCostsAndMargins && (
                          <>
                            {' '}
                            · {formatIdr(po.totalCostIdr)} ({isEn ? 'Deposit' : 'DP'}:{' '}
                            {formatIdr(po.depositPaidIdr)})
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={po.status === 'received' ? 'green' : 'blue'}>{po.status}</Badge>
                      {po.status !== 'received' && (
                        <>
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
                            className="min-h-[40px] rounded bg-emerald-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-700"
                          >
                            {isEn ? 'Receive GRN' : 'Terima GRN'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPo(po);
                              setPoEditQty(po.qty);
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            {isEn ? 'Edit Qty' : 'Ubah Jml'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancellingPo(po)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3 w-3" />
                            {isEn ? 'Cancel PO' : 'Batal PO'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Vendor RMA Quarantine Tracker */}
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {isEn ? 'Vendor RMA Quarantine Tracker' : 'Pelacak Karantina Vendor RMA'}
                </h3>
              </div>
              <button
                type="button"
                onClick={openCreateRmaSheet}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                {isEn ? 'Create Vendor RMA' : 'Buat Vendor RMA'}
              </button>
            </div>
            <div className="space-y-2.5">
              {vendorRmas.map((rma) => (
                <div
                  key={rma.id}
                  data-testid={`rma-card-${rma.id}`}
                  className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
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
                        className="min-h-[40px] rounded bg-blue-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-blue-700"
                      >
                        {isEn ? 'Mark Shipped' : 'Tandai Dikirim'}
                      </button>
                    )}
                    {rma.status === 'Shipped' && (
                      <>
                        <button
                          type="button"
                          onClick={() => advanceVendorRma(rma.id, 'Credited')}
                          className="min-h-[40px] rounded bg-emerald-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-700"
                        >
                          {isEn ? 'Mark Credited' : 'Tandai Dikreditkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => advanceVendorRma(rma.id, 'Replaced')}
                          className="min-h-[40px] rounded bg-purple-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-purple-700"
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

      {/* Stock Opname FormSheet */}
      <FormSheet
        open={opnameModalOpen}
        onClose={() => setOpnameModalOpen(false)}
        title={isEn ? `Submit Stock Opname — ${branchId}` : `Kirim Stok Opname — ${branchId}`}
        subtitle={
          isEn
            ? 'Creates a pending Stock Opname variance approval for Owner / Superadmin.'
            : 'Membuat permintaan persetujuan selisih Stok Opname untuk Pemilik / Superadmin.'
        }
        onSubmit={handleSubmitOpname}
        submitLabel={isEn ? 'Submit Opname' : 'Kirim Opname'}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Select SKU' : 'Pilih SKU'}
          </label>
          <select
            aria-label={isEn ? 'Opname SKU' : 'SKU Opname'}
            value={opnameSkuId}
            onChange={(e) => handleSelectOpnameSku(e.target.value)}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {activeSkus.map((sku) => (
              <option key={sku.id} value={sku.id}>
                {sku.id} — {sku.name} ({isEn ? 'Sys' : 'Sis'}: {sku.onHandByBranch[branchId] ?? 0})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs">
          <div>
            <div className="text-slate-500">{isEn ? 'System Qty' : 'Stok Sistem'}</div>
            <div className="mt-0.5 font-mono text-base font-bold text-slate-900">
              {selectedOpnameSystemQty}
            </div>
          </div>
          <div>
            <div className="text-slate-500">{isEn ? 'Physical Count' : 'Hitungan Fisik'}</div>
            <div className="mt-0.5 font-mono text-base font-bold text-blue-700">{opnameCountedQty}</div>
          </div>
          <div>
            <div className="text-slate-500">{isEn ? 'Variance' : 'Selisih'}</div>
            <div
              className={`mt-0.5 font-mono text-base font-bold ${
                selectedOpnameVariance === 0
                  ? 'text-slate-600'
                  : selectedOpnameVariance < 0
                    ? 'text-red-600'
                    : 'text-emerald-600'
              }`}
            >
              {selectedOpnameVariance > 0 ? `+${selectedOpnameVariance}` : selectedOpnameVariance}
            </div>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Physical Counted Qty' : 'Jumlah Hitungan Fisik'}
          </label>
          <input
            aria-label={isEn ? 'Physical Counted Qty' : 'Jumlah Hitungan Fisik'}
            type="number"
            min={0}
            value={opnameCountedQty}
            onChange={(e) => setOpnameCountedQty(Math.max(0, Number(e.target.value)))}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Audit Reason / Notes' : 'Alasan Audit / Catatan'}
          </label>
          <textarea
            aria-label={isEn ? 'Opname Reason' : 'Alasan Opname'}
            rows={3}
            value={opnameReason}
            onChange={(e) => {
              setOpnameReason(e.target.value);
              setOpnameError('');
            }}
            placeholder={
              isEn
                ? 'e.g. Bin B2 physical count mismatch or damaged unit'
                : 'mis. Selisih hitung fisik rak B2 atau unit rusak'
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          {opnameError && <p className="mt-1 text-xs font-medium text-red-600">{opnameError}</p>}
        </div>
      </FormSheet>

      {/* Create / Edit SKU FormSheet */}
      <FormSheet
        open={skuSheetOpen}
        onClose={() => setSkuSheetOpen(false)}
        title={
          editingSku
            ? isEn
              ? `Edit SKU — ${editingSku.id}`
              : `Ubah SKU — ${editingSku.id}`
            : isEn
              ? 'Insert New SKU'
              : 'Tambah SKU Baru'
        }
        onSubmit={handleSaveSku}
        submitLabel={editingSku ? (isEn ? 'Save Changes' : 'Simpan Perubahan') : isEn ? 'Create SKU' : 'Buat SKU'}
      >
        {!editingSku && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'SKU Code (Optional)' : 'Kode SKU (Opsional)'}
            </label>
            <input
              aria-label="SKU Code"
              type="text"
              value={skuFormId}
              onChange={(e) => setSkuFormId(e.target.value)}
              placeholder="e.g. SKU-IP15-OLED"
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Part Name' : 'Nama Suku Cadang'}
          </label>
          <input
            aria-label="SKU Name"
            type="text"
            value={skuFormName}
            onChange={(e) => {
              setSkuFormName(e.target.value);
              setSkuFormErr('');
            }}
            placeholder="e.g. iPhone 15 OLED Display"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {skuFormErr && <p className="mt-1 text-xs font-medium text-red-600">{skuFormErr}</p>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Category' : 'Kategori'}
            </label>
            <input
              aria-label="SKU Category"
              type="text"
              value={skuFormCategory}
              onChange={(e) => setSkuFormCategory(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Part Grade' : 'Kualitas Part'}
            </label>
            <select
              aria-label="SKU Part Grade"
              value={skuFormGrade}
              onChange={(e) => setSkuFormGrade(e.target.value as PartGrade)}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(Object.keys(PART_GRADE_LABELS) as PartGrade[]).map((grade) => (
                <option key={grade} value={grade}>
                  {PART_GRADE_LABELS[grade][lang]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Compatible Models (comma-separated)' : 'Model Kompatibel (pisahkan koma)'}
          </label>
          <input
            aria-label="Compatible Models"
            type="text"
            value={skuFormModels}
            onChange={(e) => setSkuFormModels(e.target.value)}
            placeholder="e.g. iPhone 15, iPhone 15 Plus"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {canSeeCostsAndMargins && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isEn ? 'Unit Cost (IDR)' : 'Harga Modal (IDR)'}
              </label>
              <input
                aria-label="Unit Cost IDR"
                type="number"
                min={0}
                value={skuFormUnitCost}
                onChange={(e) => setSkuFormUnitCost(Math.max(0, Number(e.target.value)))}
                className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Retail Price (IDR)' : 'Harga Jual (IDR)'}
            </label>
            <input
              aria-label="Retail Price IDR"
              type="number"
              min={0}
              value={skuFormRetailPrice}
              onChange={(e) => setSkuFormRetailPrice(Math.max(0, Number(e.target.value)))}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {!editingSku && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isEn ? 'Initial On-Hand' : 'Stok Awal'}
              </label>
              <input
                aria-label="Initial On-Hand"
                type="number"
                min={0}
                value={skuFormOnHand}
                onChange={(e) => setSkuFormOnHand(Math.max(0, Number(e.target.value)))}
                className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Reorder Point' : 'Batas Pesan Ulang'}
            </label>
            <input
              aria-label="Reorder Point"
              type="number"
              min={0}
              value={skuFormReorder}
              onChange={(e) => setSkuFormReorder(Math.max(0, Number(e.target.value)))}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Supplier' : 'Pemasok'}
            </label>
            <select
              aria-label="SKU Supplier"
              value={skuFormSupplierId}
              onChange={(e) => setSkuFormSupplierId(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {activeSuppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FormSheet>

      {/* Archive SKU ConfirmActionModal */}
      <ConfirmActionModal
        open={Boolean(archivingSku)}
        onClose={() => setArchivingSku(null)}
        title={isEn ? `Archive SKU ${archivingSku?.id ?? ''}` : `Arsipkan SKU ${archivingSku?.id ?? ''}`}
        description={
          isEn
            ? `Archiving "${archivingSku?.name ?? ''}" removes it from active catalog & PO selection while preserving audit history.`
            : `Mengarsipkan "${archivingSku?.name ?? ''}" menghapusnya dari katalog aktif sambil menjaga jejak audit.`
        }
        confirmLabel={isEn ? 'Archive SKU' : 'Arsipkan SKU'}
        requireReason
        onConfirm={(reason) => {
          if (!archivingSku) return;
          archiveSku(archivingSku.id, reason);
          setFeedback({
            kind: 'ok',
            text: isEn ? `Archived SKU ${archivingSku.id}.` : `SKU ${archivingSku.id} diarsipkan.`,
          });
          setArchivingSku(null);
        }}
      />

      {/* Create / Edit Supplier FormSheet */}
      <FormSheet
        open={supplierSheetOpen}
        onClose={() => setSupplierSheetOpen(false)}
        title={
          editingSupplier
            ? isEn
              ? `Edit Supplier — ${editingSupplier.id}`
              : `Ubah Pemasok — ${editingSupplier.id}`
            : isEn
              ? 'Add New Supplier'
              : 'Tambah Pemasok Baru'
        }
        onSubmit={handleSaveSupplier}
        submitLabel={
          editingSupplier ? (isEn ? 'Save Supplier' : 'Simpan Pemasok') : isEn ? 'Create Supplier' : 'Buat Pemasok'
        }
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Supplier Name' : 'Nama Pemasok'}
          </label>
          <input
            aria-label="Supplier Name"
            type="text"
            value={supFormName}
            onChange={(e) => {
              setSupFormName(e.target.value);
              setSupFormErr('');
            }}
            placeholder="e.g. PT Jaya Komponen"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">{isEn ? 'City' : 'Kota'}</label>
          <input
            aria-label="Supplier City"
            type="text"
            value={supFormCity}
            onChange={(e) => {
              setSupFormCity(e.target.value);
              setSupFormErr('');
            }}
            placeholder="e.g. Jakarta"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {supFormErr && <p className="mt-1 text-xs font-medium text-red-600">{supFormErr}</p>}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Lead Time (days)' : 'Lead Time (hari)'}
            </label>
            <input
              aria-label="Lead Time Days"
              type="number"
              min={1}
              value={supFormLeadTime}
              onChange={(e) => setSupFormLeadTime(Math.max(1, Number(e.target.value)))}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isEn ? 'Defect Rate (%)' : 'Rasio Cacat (%)'}
            </label>
            <input
              aria-label="Defect Rate Pct"
              type="number"
              min={0}
              step="0.1"
              value={supFormDefectRate}
              onChange={(e) => setSupFormDefectRate(Math.max(0, Number(e.target.value)))}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Rating (1–5)</label>
            <input
              aria-label="Supplier Rating"
              type="number"
              min={1}
              max={5}
              step="0.1"
              value={supFormRating}
              onChange={(e) => setSupFormRating(Math.min(5, Math.max(1, Number(e.target.value))))}
              className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </FormSheet>

      {/* Archive Supplier ConfirmActionModal */}
      <ConfirmActionModal
        open={Boolean(archivingSupplier)}
        onClose={() => setArchivingSupplier(null)}
        title={
          isEn
            ? `Archive Supplier ${archivingSupplier?.id ?? ''}`
            : `Arsipkan Pemasok ${archivingSupplier?.id ?? ''}`
        }
        description={
          isEn
            ? `Archive supplier "${archivingSupplier?.name ?? ''}"? Existing PO and RMA history will remain intact.`
            : `Arsipkan pemasok "${archivingSupplier?.name ?? ''}"? Riwayat PO dan RMA tetap tersimpan.`
        }
        confirmLabel={isEn ? 'Archive Supplier' : 'Arsipkan Pemasok'}
        requireReason
        onConfirm={(reason) => {
          if (!archivingSupplier) return;
          archiveSupplier(archivingSupplier.id, reason);
          setFeedback({
            kind: 'ok',
            text: isEn
              ? `Archived supplier ${archivingSupplier.name}.`
              : `Pemasok ${archivingSupplier.name} diarsipkan.`,
          });
          setArchivingSupplier(null);
        }}
      />

      {/* Edit PO Qty FormSheet */}
      <FormSheet
        open={Boolean(editingPo)}
        onClose={() => setEditingPo(null)}
        title={isEn ? `Edit PO Qty — ${editingPo?.id ?? ''}` : `Ubah Jumlah PO — ${editingPo?.id ?? ''}`}
        subtitle={editingPo ? `${editingPo.skuId} (${editingPo.supplierId})` : undefined}
        onSubmit={handleSavePoEdit}
        submitLabel={isEn ? 'Update Qty' : 'Perbarui Jumlah'}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Order Quantity' : 'Jumlah Pesanan'}
          </label>
          <input
            aria-label="PO Edit Qty"
            type="number"
            min={1}
            value={poEditQty}
            onChange={(e) => setPoEditQty(Math.max(1, Number(e.target.value)))}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </FormSheet>

      {/* Cancel PO ConfirmActionModal */}
      <ConfirmActionModal
        open={Boolean(cancellingPo)}
        onClose={() => setCancellingPo(null)}
        title={isEn ? `Cancel PO ${cancellingPo?.id ?? ''}` : `Batalkan PO ${cancellingPo?.id ?? ''}`}
        description={
          isEn
            ? `Cancel Purchase Order ${cancellingPo?.id ?? ''} (${cancellingPo?.qty ?? 0}x ${cancellingPo?.skuId ?? ''})? This is logged to the audit chain.`
            : `Batalkan Purchase Order ${cancellingPo?.id ?? ''}? Tindakan ini dicatat di rantai audit.`
        }
        confirmLabel={isEn ? 'Cancel PO' : 'Batalkan PO'}
        requireReason
        onConfirm={(reason) => {
          if (!cancellingPo) return;
          cancelPurchaseOrder(cancellingPo.id, reason);
          setFeedback({
            kind: 'ok',
            text: isEn ? `Cancelled PO ${cancellingPo.id}.` : `PO ${cancellingPo.id} dibatalkan.`,
          });
          setCancellingPo(null);
        }}
      />

      {/* Create Vendor RMA FormSheet */}
      <FormSheet
        open={rmaSheetOpen}
        onClose={() => setRmaSheetOpen(false)}
        title={isEn ? 'Create Vendor RMA' : 'Buat Vendor RMA'}
        onSubmit={handleSaveVendorRma}
        submitLabel={isEn ? 'Submit RMA' : 'Kirim RMA'}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Supplier' : 'Pemasok'}
          </label>
          <select
            aria-label="RMA Supplier"
            value={rmaSupplierId}
            onChange={(e) => setRmaSupplierId(e.target.value)}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {activeSuppliers.map((sup) => (
              <option key={sup.id} value={sup.id}>
                {sup.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">SKU</label>
          <select
            aria-label="RMA SKU"
            value={rmaSkuId}
            onChange={(e) => setRmaSkuId(e.target.value)}
            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {activeSkus.map((sku) => (
              <option key={sku.id} value={sku.id}>
                {sku.id} — {sku.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Linked Ticket ID (Optional)' : 'ID Tiket Terkait (Opsional)'}
          </label>
          <input
            aria-label="RMA Ticket ID"
            type="text"
            value={rmaTicketId}
            onChange={(e) => setRmaTicketId(e.target.value)}
            placeholder="e.g. TKT-2026-005"
            className="min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            {isEn ? 'Defect / Quarantine Reason' : 'Alasan Cacat / Karantina'}
          </label>
          <textarea
            aria-label="RMA Reason"
            rows={3}
            value={rmaReason}
            onChange={(e) => {
              setRmaReason(e.target.value);
              setRmaErr('');
            }}
            placeholder={isEn ? 'Describe DOA / defect symptoms...' : 'Jelaskan gejala cacat / DOA...'}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          {rmaErr && <p className="mt-1 text-xs font-medium text-red-600">{rmaErr}</p>}
        </div>
      </FormSheet>

      {/* Owner / Superadmin Approval Decision Modal */}
      <ApprovalDecisionModal
        open={Boolean(decidingApproval)}
        onClose={() => setDecidingApproval(null)}
        title={decidingApproval?.title ?? ''}
        summary={`${decidingApproval?.notes ?? ''}${
          decidingApproval?.amountIdr !== undefined && canSeeCostsAndMargins
            ? ` (${formatIdr(decidingApproval.amountIdr)})`
            : ''
        }`}
        onDecide={(decision, reason) => {
          if (!decidingApproval) return;
          const res = decideApproval(decidingApproval.id, decision, reason);
          if (res.ok) {
            setFeedback({
              kind: 'ok',
              text: isEn
                ? `${decidingApproval.kind === 'stock_opname' ? 'Stock Opname' : 'Purchase Order'} ${decision}: ${decidingApproval.targetId}.`
                : `${decidingApproval.kind === 'stock_opname' ? 'Stok Opname' : 'Purchase Order'} ${decision === 'approved' ? 'disetujui' : 'ditolak'}: ${decidingApproval.targetId}.`,
            });
          } else {
            setFeedback({ kind: 'err', text: res.error ?? 'Approval decision failed' });
          }
          setDecidingApproval(null);
        }}
      />
      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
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
