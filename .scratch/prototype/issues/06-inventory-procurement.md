# Ticket 06: Inventory, Donor Boards & Procurement (`t06-inventory-procurement`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `inventory` module (`InventoryModule`) covering the Part Fitment Matrix, append-only `StockMovement` ledger, concurrency-safe `StockReservation`, serialized `PartInstance` (honoring `stockMode`), Known-Good Test Jig registry, Donor Board IC Cross-Compatibility graph (`kanibal`), multi-branch transfers, stock opname, Suppliers + defect scorecards, Auto-PO + GRN, special-order deposits, and `Vendor RMA` lifecycle.

## Exclusive Files Owned
- `prototype/src/modules/inventory/InventoryModule.tsx`
- `prototype/src/modules/inventory/InventoryModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/inventory/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/inventory/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'inventory'`, `order: 6`, bilingual titles (`Inventory, Donors & Procurement` / `Inventaris, Kanibal & Pengadaan`), `iconName: 'Boxes'`.
2. **Stock & Fitment Tabs**:
   - **Catalog & Fitment Matrix**: Filter by Brand/Model/Grade (`Genuine OEM`..`Aftermarket Standard`), showing `onHand`, `reserved`, `available = onHand - reserved`, reorder point alerts, and 1-click reserve for active ticket.
   - **Serialized `PartInstance` & `StockMovement` Ledger**: When `policy.stockMode === 'serialized_part_instance'`, show individual serials, grades, pairing status, and source; in `'batch_sku'`, emphasize SKU batch quantities. Show the immutable append-only `StockMovement` log (`RECEIPT`, `RESERVE`, `CONSUME`, `RELEASE`, `TRANSFER`, `ADJUST`, `SCRAP`, `SHOP_DAMAGE`).
   - **Multi-Branch Transfers & Stock Opname**: Transfer stock between `jkt-pusat`, `jkt-selatan`, and `bdg-dago`; run a physical Stock Opname variance count.
3. **Donor Boards (`Kanibal`) & Test Jigs**:
   - **Donor Board & IC Cross-Compatibility Graph**: Show donor motherboards, remaining harvested ICs, and cross-model IC matches (e.g., highlighting `U3300`/PMIC compatibility for `TKT-2026-002` with 1-click `harvestDonorPart`).
   - **Known-Good Test Jig Registry**: Track test screens/batteries by serial, usage cycles (`logTestJigUse`), and retirement warnings.
4. **Suppliers, PO/GRN, Special Orders & `Vendor RMA`**:
   - Supplier directory with **defect/RMA rate scorecard per SKU & grade**.
   - Auto-Draft PO from low stock + backorders, **GRN Inbound Receive** (`receiveGrn`), Special-Order deposit indicator honoring `policy.specialOrderDeposit` (`100_percent` / `partial_50` / `none`), and **Vendor RMA Quarantine Tracker** (`Pending_Return` → `Shipped` → `Credited` / `Replaced`).

## Verification Test (`prototype/src/modules/inventory/InventoryModule.test.tsx`)
1. Renders SKU catalog with `available = onHand - reserved` and allows reserving a part for the selected ticket, appending a `RESERVE` entry in `StockMovement`.
2. Renders Donor Board IC compatibility match for `TKT-2026-002` and allows harvesting a donor IC.
3. Renders Known-Good Test Jigs and increments usage count on click.
4. Receiving a Purchase Order (`receiveGrn`) increases stock and advancing a `Vendor RMA` updates its lifecycle status.
