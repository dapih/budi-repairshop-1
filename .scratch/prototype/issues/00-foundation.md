# Ticket 00: Foundation, SRO Data Extraction, Store & App Shell (`t00-foundation`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Scaffold the Vite + React 19 + TypeScript + Tailwind v4 + Vitest prototype inside `prototype/`, extract `sroCanonical.json` from `sro-kb-portal.html`, implement `types/domain.ts`, `i18n/translations.ts`, `data/seedData.ts`, `store/shopStore.tsx`, `components/UiPrimitives.tsx`, `modules/moduleLoader.ts`, `App.tsx`, and pass all foundation store tests + production build.

## Exclusive Files Owned
- `prototype/package.json`
- `prototype/tsconfig.json`
- `prototype/tsconfig.app.json` (if needed)
- `prototype/tsconfig.node.json` (if needed)
- `prototype/vite.config.ts`
- `prototype/index.html`
- `prototype/scripts/extract-sro.mjs`
- `prototype/src/main.tsx`
- `prototype/src/index.css`
- `prototype/src/App.tsx`
- `prototype/src/test/setup.ts`
- `prototype/src/types/domain.ts`
- `prototype/src/i18n/translations.ts`
- `prototype/src/data/sroCanonical.json`
- `prototype/src/data/seedData.ts`
- `prototype/src/store/shopStore.tsx`
- `prototype/src/store/shopStore.test.tsx`
- `prototype/src/components/UiPrimitives.tsx`
- `prototype/src/modules/moduleLoader.ts`

**CRITICAL BOUNDARY:** Do NOT create any files or folders inside `prototype/src/modules/<slug>/` (no stub modules). `moduleLoader.ts` must auto-discover `./*/*Module.tsx` via `import.meta.glob('./*/*Module.tsx', { eager: true })`.

## Requirements
1. **Tooling & Environment (Windows)**:
   - Use `npm.cmd` and `npx.cmd` instead of `npm` / `npx` (PowerShell blocks `.ps1` scripts).
   - Install dependencies (`react`, `react-dom`, `lucide-react`, `@tailwindcss/vite`, `tailwindcss`, `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `vitest`, `@vitest/ui`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`).
   - Configure `vite.config.ts` with `@tailwindcss/vite` and Vitest (`environment: 'jsdom'`, `setupFiles: './src/test/setup.ts'`, `globals: true`).
2. **SRO Data Extraction (`prototype/scripts/extract-sro.mjs`)**:
   - Read `../initial-sources/previous-brainstorming/council-results/sro-kb-portal.html` (resolve relative to script), extract `<script type="application/json" id="sro-canonical-data">...</script>`, apply Council drift fixes (`CorruptedBitFault` -> `NormativeFault`), and write `prototype/src/data/sroCanonical.json` (14 categories, 68 articles, 8 triage steps, 10 topology edges, 35 glossary terms, 4 skill levels).
   - Add `"extract:sro": "node scripts/extract-sro.mjs"` to `package.json` and run it so `sroCanonical.json` is committed/present.
3. **Domain Types (`src/types/domain.ts`)**:
   - Define strictly typed canonical interfaces matching `GLOSSARY.md` & `docs/prototype-spec.md`:
     - `ModuleId`, `ModuleDescriptor`, `Lang` (`'en' | 'id'`), `UserRole`, `BranchId`, `ShopBranch`, `PolicyConfig`, `ContestingPolicyKey`
     - `TicketStage` (`'intake' | 'triage_hold' | 'diagnosis' | 'awaiting_approval' | 'awaiting_parts' | 'in_repair' | 'qa_qc' | 'ready_for_pickup' | 'closed'`), `ServiceChannel`, `SkillTier` (`'L1' | 'L2' | 'L3' | 'L4' | 'Outsource'`), `PartGrade` (`'oem_new' | 'oem_pull' | 'oem_refurbished' | 'aftermarket_high' | 'aftermarket_std'`)
     - `TestOutcome` (`'pass' | 'fail' | 'unable_to_test' | 'not_applicable'`), `ReworkCauseCode` (`'PART_DEFECT' | 'WORKMANSHIP' | 'MISDIAGNOSIS' | 'NEW_DAMAGE' | 'SOFTWARE_OS'`)
     - `EOLStateType` (all 8 SQL/SHACL-aligned states), `DeviceAccessMode`, `ActivationLockType`
     - `RepairTicket`, `VisitSnapshot`, `ServiceIssue`, `CustodyBaseline`, `ConsentGate`, `SafetyHazardObservation`, `DiagnosticTelemetry`, `Quotation`, `QuotationOption`, `RepairAction`, `QualityCheckItem`, `StockSku`, `PartInstance`, `StockMovement`, `StockReservation`, `DonorBoard`, `TestJig`, `Supplier`, `PurchaseOrder`, `VendorRma`, `NotificationOutboxItem`, `ChannelOrder` (Mail-In, On-Site, Trade-In/Refurb, B2B Batch, Loaner, Outsource), `AuditLogEntry` (with `prevHash` + `hash`), `OfflineQueueItem`, `KbClaim`, `ShiftCashUp`, `PosInvoice`
4. **Seed Data (`src/data/seedData.ts`)**:
   - Seed 3 branches (`jkt-pusat`, `jkt-selatan`, `bdg-dago`), default `PolicyConfig`, customers & devices, all 9 scenarios `TKT-2026-001`..`TKT-2026-009` matching `docs/prototype-spec.md`, realistic Indonesian `StockSku`s, `PartInstance`s, `DonorBoard`s (`icCrossMap` incl. iPhone 13 Pro PMIC U3300), `TestJig`s, `Supplier`s, `PurchaseOrder`s, `VendorRma`s, `KbClaim`s with Wilson trust scores, `NotificationOutboxItem`s, `ChannelOrder`s (Mail-In, On-Site, Trade-In/Refurb + NIST 800-88 cert, B2B Fleet, `LOAN-01`, `OUT-01`), and initial hash-chained `AuditLogEntry` rows.
5. **Central Store (`src/store/shopStore.tsx`)**:
   - Export `ShopProvider` and `useShopStore()`.
   - Persist state in `localStorage` under `'budi-repair-prototype-v1'` and provide `resetDemoData()`.
   - Provide clean domain actions for all 10 modules:
     - Navigation & chrome: `activeModule`, `setActiveModule`, `lang`, `setLang`, `role`, `setRole`, `branchId`, `setBranchId`, `selectedTicketId`, `setSelectedTicketId`, `updatePolicy(key, value)`
     - Intake & Triage: `createIntakeTicket(...)`, `updateTriageStep(ticketId, stepId, answer)`, `mitigateSafetyHold(ticketId, notes)`, `verifyOwnershipLockGate(ticketId, ownershipVerified, stolenCheckPassed)`
     - Diagnosis & Bench: `addTelemetryReading(ticketId, reading)`, `completePreflight(ticketId)`, `toggleSopStep(ticketId, stepIndex)`, `recordRepairAction(ticketId, action)` (**MUST invalidate prior `qualityChecks` on that issue**), `triggerDoaSwap(ticketId, partInstanceId, defectReason)`, `recordShopBreakage(ticketId, skuId, costIdr, notes)`, `completeCalibration(ticketId, notes)`
     - Quoting & POS: `createOrReviseQuotation(ticketId, options)`, `approveQuotation(ticketId, optionId, viaChannel)`, `declineQuotation(ticketId, feeIdr)`, `processPosCheckout(ticketId, payments)`, `completeHandover(ticketId, otpCode)`, `createWarrantyReturn(priorTicketId, reason)`, `recordShiftCashUp(countedCashIdr, notes)`
     - QA & Rework: `setQualityCheckOutcome(ticketId, checkKey, outcome, blockReason?)`, `submitQaSignoff(ticketId, tier, approver, exceptionNote?)`, `sendToInternalRework(ticketId, causeCode, notes)` (enforces Regression Hard Block when intake=pass and QA=fail unless manager exception)
     - Inventory & Procurement: `reservePart(ticketId, skuId, qty)`, `consumePart(ticketId, skuId, partInstanceId?)`, `transferStock(skuId, fromBranch, toBranch, qty)`, `createPurchaseOrder(...)`, `receiveGrn(poId)`, `advanceVendorRma(rmaId, nextStatus)`, `logTestJigUse(jigId)`, `harvestDonorPart(donorId, icName, targetTicketId)`
     - TKMS & Channels & Admin: `promoteTicketToKbClaim(ticketId, summary)`, `sendChannelNotification(ticketId, channel, message)`, `updateChannelOrderStatus(...)`, `eraseCustomerPiiDsr(customerId)`, `queueOfflineAction(label, payload)`, `syncOfflineQueue()`, `verifyAuditChain()`, `moveTicketStage(ticketId, nextStage)` (respects `policy.workflowEnforcement === 'hard_gates'` vs `'flexible_kanban'`).
6. **UI Primitives & App Shell (`UiPrimitives.tsx`, `App.tsx`, `i18n/translations.ts`)**:
   - Export `formatIdr(amount: number)` (e.g. `Rp 4.800.000`), `Badge`, `Card`, `SectionHeader`, `Modal`, `EmptyState`, `RoleGateBanner`.
   - `App.tsx`: Sticky `#0f172a` topbar with `#2563eb` bottom border, Brand + Branch selector, Role selector, Active Ticket selector, `EN / ID` toggle, Policy summary pill (jumps to `admin`), Reset Demo Data button, left sidebar listing auto-discovered modules from `moduleLoader.ts`, plus an empty-modules fallback message if none discovered yet.

## Verification Test (`prototype/src/store/shopStore.test.tsx`)
Prove via Vitest:
1. `sroCanonical.json` has 14 categories, 68 articles, 8 triage steps, 10 topology edges, 35 glossary terms, 4 skill levels, and `CorruptedBitFault` is normalized to `NormativeFault`.
2. `seedData` loads `TKT-2026-001`..`TKT-2026-009` with expected stages and Indonesian IDR prices.
3. Recording a new `RepairAction` automatically invalidates existing `QualityCheck` items on that ticket's `ServiceIssue`.
4. `KB-C02-02` (`TKT-2026-001`) cannot resolve without `b3HazmatDisposalLogged === true` when `hard_gates` is active; `TKT-2026-006` blocks `ready_for_pickup` when an intake `pass` mic fails in QA.
5. `verifyAuditChain()` returns `valid: true` across seeded and mutated audit entries.
6. `npm.cmd run build` and `npm.cmd test -- --run` both exit 0.
