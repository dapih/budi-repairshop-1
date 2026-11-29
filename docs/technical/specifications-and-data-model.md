# Technical Specifications, Schema, RBAC & Ontology

This specification documents the exact relational schema, TypeScript domain contracts, Role-Based Access Control (RBAC) capability matrix, approval state machines, hard-gate predicates, and Smartphone Repair Ontology (SRO) v2.1.0 corpus used in the Budi Repair Shop prototype. Read it alongside the companion contracts in [Interactive Prototype Specification](../prototype-spec.md) and [`GLOSSARY.md`](../../GLOSSARY.md).

## 27-Table SQLite Relational Schema (`src/db/schema.ts`)

`SQLITE_DDL` defines 27 normalized tables (`SQLITE_TABLE_NAMES`) executed with `PRAGMA foreign_keys = OFF;` inside an atomic full-replace transaction whenever React state syncs to WebAssembly (WASM) SQLite.

| # | Table Name | Primary Key | Key Scalar Columns | JSON / Complex Columns |
|---|---|---|---|---|
| 1 | `branches` | `id` | `name`, `city`, `tier`, `address`, `phone` | None |
| 2 | `users` | `id` | `username` (`UNIQUE`), `display_name`, `email`, `role`, `active`, `password_hash`, `salt`, `linked_customer_id`, `created_at` | `branch_ids_json` |
| 3 | `sessions` | `token` | `user_id`, `role`, `created_at`, `expires_at` | None |
| 4 | `policies` | `key` | `value` | None |
| 5 | `customers` | `id` | `name`, `phone`, `whatsapp`, `email`, `ktp_last4`, `anonymized`, `b2b_org` | None |
| 6 | `devices` | `id` | `brand`, `model`, `imei1`, `imei2`, `serial_number`, `color`, `storage_gb`, `market_value_idr`, `kemenperin_registered` (Indonesian Ministry of Industry / Kemenperin International Mobile Equipment Identity (IMEI) registry) | None |
| 7 | `tickets` | `id` | `branch_id`, `stage`, `channel`, `priority`, `sla_paused`, `sla_elapsed_minutes`, `assigned_tech_id`, `prior_ticket_id`, `is_warranty_claim`, `customer_id`, `device_id`, `pos_invoice_id`, `handover_otp`, `handover_completed_at`, `archived_at`, `archive_reason` | `custody_json`, `consent_json`, `safety_json`, `triage_json`, `snapshot_json`, `issues_json`, `qa_signoff_json` |
| 8 | `quotations` | `ticket_id` | `version`, `created_at`, `status`, `selected_option_id`, `approved_via`, `approved_at`, `pre_approved_ceiling_idr`, `diagnostic_fee_idr` | `options_json` |
| 9 | `quality_checks` | `id` (`ticketId:issueId:key`) | `ticket_id`, `issue_id`, `check_key`, `label_en`, `label_id`, `intake_baseline`, `qa_outcome`, `block_reason`, `invalidated_by_action_id` | None |
| 10 | `stock_skus` | `id` | `name`, `category`, `part_grade`, `unit_cost_idr`, `retail_price_idr`, `reorder_point`, `supplier_id`, `archived_at`, `archive_reason` | `compatible_models_json`, `on_hand_json`, `reserved_json` |
| 11 | `part_instances` | `id` | `sku_id`, `branch_id`, `serial_code`, `part_grade`, `status`, `assigned_ticket_id`, `pairing_required`, `paired_ok` | None |
| 12 | `stock_movements` | `id` | `timestamp`, `type`, `sku_id`, `part_instance_id`, `branch_id`, `qty`, `ticket_id`, `notes`, `cost_idr` | None |
| 13 | `stock_reservations` | `id` | `sku_id`, `part_instance_id`, `branch_id`, `ticket_id`, `qty`, `created_at`, `active` | None |
| 14 | `stock_opnames` | `id` | `branch_id`, `sku_id`, `system_qty`, `counted_qty`, `variance_qty`, `reason`, `status`, `submitted_by`, `created_at` | None |
| 15 | `suppliers` | `id` | `name`, `city`, `lead_time_days`, `defect_rate_pct`, `rating`, `archived_at`, `archive_reason` | None |
| 16 | `purchase_orders` | `id` | `supplier_id`, `branch_id`, `sku_id`, `qty`, `total_cost_idr`, `status`, `created_at`, `deposit_paid_idr` | None |
| 17 | `vendor_rmas` | `id` | `supplier_id`, `sku_id`, `part_instance_id`, `ticket_id`, `reason`, `status`, `created_at` | None |
| 18 | `donor_boards` | `id` | `model`, `branch_id`, `condition_note` | `ic_cross_map_json` |
| 19 | `test_jigs` | `id` | `name`, `branch_id`, `use_count`, `max_uses`, `retired` | `compatible_models_json` |
| 20 | `kb_claims` | `id` | `kb_id`, `claim_text_en`, `claim_text_id`, `evidence_count`, `positive_votes`, `total_votes`, `wilson_score`, `source_ticket_id`, `approval_status` | None |
| 21 | `channel_orders` | `id` | `type`, `reference_code`, `title`, `status`, `branch_id`, `linked_ticket_id`, `archived_at`, `archive_reason` | `meta_json` |
| 22 | `notification_outbox` | `id` | `ticket_id`, `channel`, `recipient`, `message`, `timestamp`, `status` | None |
| 23 | `offline_sync_queue` | `id` | `action`, `target_id`, `timestamp`, `status`, `conflict_reason` | `payload_json` |
| 24 | `pos_invoices` | `id` | `ticket_id`, `branch_id`, `total_idr`, `paid_at` | `items_json`, `payments_json` |
| 25 | `shift_cashups` | `id` | `branch_id`, `cashier_role`, `expected_cash_idr`, `counted_cash_idr`, `variance_idr`, `notes`, `closed_at` | None |
| 26 | `audit_logs` | `id` | `seq`, `timestamp`, `actor_role`, `action`, `target_id`, `summary`, `prev_hash`, `hash` | None |
| 27 | `approval_requests` | `id` | `kind`, `target_id`, `title`, `requested_by_role`, `requested_by_name`, `status`, `amount_idr`, `notes`, `decision_reason`, `decided_by`, `decided_at`, `created_at` | `approver_roles_json` |

All 27 domain tables map bi-directionally between `PersistedState` and SQLite through `toSqlitePayload()` and `readStateFromSqlite()`, leaving zero `PersistedState` domain arrays omitted from SQLite. In SQLite, `tickets` deduplicates embedded `customer` and `device` objects into `customers` and `devices`, flattens each `ticket.quotation` into `quotations`, and flattens nested `issue.qualityChecks` into `quality_checks`.

## Core TypeScript Domain Model (`src/types/domain.ts`)

Every module and store action shares strict TypeScript interfaces and discriminated unions defined in `prototype/src/types/domain.ts`.

### Primary Aggregate Interfaces

- **`RepairTicket`**: Root work-order aggregate (`id`, `branchId`, `stage`, `channel`, `priority`, `assignedTechId`, `priorTicketId?`, `isWarrantyClaim?`, `customer`, `device`, `custody`, `consent`, `safety`, `triage`, `snapshot`, `issues`, `quotation?`, `qaSignoff?`, `posInvoiceId?`, `handoverOtp?`, `handoverCompletedAt?`, `archivedAt?`, `archiveReason?`).
- **`VisitSnapshot`**: Immutable visit-scoped device state (`snapshotId`, `ontologyVersion`, `policyVersion`, `capturedAt`, `batteryHealthPct`, `deviceAccessMode`, `passcodeVaultToken?`, `activationLock`, `eolState`, `technicallyViable`, `intakeChecklist`, `estimatedMinIdr`, `estimatedMaxIdr`, `piiRedacted`).
- **`ServiceIssue`**: Individual repair scope (`id`, `kbId`, `titleEn`, `titleId`, `symptomSummary`, `requiredSkill`, `faultModality`, `sopStepsCompleted`, `preflightDone`, `telemetry`, `repairActions`, `qualityChecks`, `reworkCount`, `lastReworkCause?`, `lastReworkNotes?`).
- **`Quotation` & `QuotationOption`**: Versioned binding quote (`version`, `status`, `options`, `selectedOptionId?`, `approvedVia?`, `approvedAt?`, `preApprovedCeilingIdr?`, `diagnosticFeeIdr`).
- **`QualityCheckItem`**: Four-valued intake-versus-QA diff row (`key`, `labelEn`, `labelId`, `intakeBaseline`, `qaOutcome`, `blockReason?`, `invalidatedByActionId?`).
- **`StockSku`, `PartInstance` & `StockMovement`**: Branch-indexed Stock Keeping Unit (SKU) catalog (`onHandByBranch`, `reservedByBranch`), serialized unit tracker (`serialCode`, `pairingRequired`, `pairedOk`), and append-only ledger entry.
- **`ApprovalRequest`, `PolicyConfig`, `UserAccount` & `ModuleDescriptor`**: Governance, feature flag, authentication, and module-registration contracts.

### Module Registration Contract (`ModuleDescriptor`)

Every auto-discovered module under `prototype/src/modules/<slug>/<Slug>Module.tsx` exports a named `moduleDescriptor` matching this verbatim contract in `prototype/src/types/domain.ts`:

```ts
export interface ModuleDescriptor {
  id: ModuleId;
  order: number; // 1..10
  titleEn: string;
  titleId: string;
  shortTitleEn: string;
  shortTitleId: string;
  iconName: string;
  Component: React.ComponentType;
}
```

### Canonical Domain Unions

| Union Type | Exact Values |
|---|---|
| `TicketStage` (9) | `intake`, `triage_hold`, `diagnosis`, `awaiting_approval`, `awaiting_parts`, `in_repair`, `qa_qc`, `ready_for_pickup`, `closed` |
| `PartGrade` (5) | `oem_new`, `oem_pull`, `oem_refurbished`, `aftermarket_high`, `aftermarket_std` |
| `StockMovementType` (9) | `RECEIPT`, `RESERVE`, `CONSUME`, `RELEASE`, `RETURN`, `TRANSFER`, `ADJUST`, `SCRAP`, `SHOP_DAMAGE` |
| `ReworkCauseCode` (5) | `PART_DEFECT`, `WORKMANSHIP`, `MISDIAGNOSIS`, `NEW_DAMAGE`, `SOFTWARE_OS` |
| `TestOutcome` (4) | `pass`, `fail`, `unable_to_test`, `not_applicable` |
| `EOLStateType` (8) | `TechnicalDeath`, `ClinicalDeath`, `EconomicDeath`, `LegalDeath`, `CorporateDeath`, `SocialDeath`, `EcologicalDeath`, `Hibernation` |
| `SkillTier` (5) | `L1`, `L2`, `L3`, `L4` (4 internal technician tiers) plus `Outsource` |
| `ApprovalKind` (6) | `quotation` (customer approval) plus 5 internal staff approval workflows: `purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, `kb_claim` |
| `BranchId` (3) | `jkt-pusat`, `jkt-selatan`, `bdg-dago` |

## 12-Role / 9-Actor RBAC & Capability Specification (`src/auth/rbac.ts`)

`ACTOR_SHELLS` maps all 12 `UserRole` codes across 9 `actorGroup` interfaces to exact module visibility, bottom navigation slots, and 10 capability flags—including Quality Control Stage 2 (`QC-2`, independent Four-Eyes verification distinct from technician self-check Quality Control Stage 1 (`QC-1`)).

| `UserRole` | `actorGroup` | `defaultModule` | Costs & Margins | Manage Users | Impersonate | Inspect SQLite | Edit Prices | Approve Commercial | Approve Technical | Sign Off `QC-2` | Waive Regression | `techTierLevel` |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `superadmin` | `superadmin` | `ops` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | `4` |
| `owner` | `owner` | `ops` | Yes | Yes | No | No | Yes | Yes | Yes | No | Yes | `0` |
| `front_desk` | `front_desk` | `intake` | No | No | No | No | Yes | No | No | No | No | `0` |
| `lead_tech` | `lead_tech` | `ops` | No | No | No | No | No | No | Yes | Yes | Yes | `4` |
| `tech_l1` | `technician` | `bench` | No | No | No | No | No | No | No | No | No | `1` |
| `tech_l2` | `technician` | `bench` | No | No | No | No | No | No | No | No | No | `2` |
| `tech_l3` | `technician` | `bench` | No | No | No | No | No | No | No | No | No | `3` |
| `tech_l4` | `technician` | `bench` | No | No | No | No | No | No | No | No | No | `4` |
| `qc_tester` | `qc_tester` | `qa` | No | No | No | No | No | No | No | Yes | No | `0` |
| `warehouse` | `warehouse` | `inventory` | No | No | No | No | No | No | No | No | No | `0` |
| `procurement` | `procurement` | `inventory` | Yes | No | No | No | No | No | No | No | No | `0` |
| `customer_portal` | `customer_portal` | `channels` | No | No | No | No | No | No | No | No | No | `0` |

### Module Visibility & Bottom Navigation (`ACTOR_SHELLS`)

Each role defines an ordered `allowedModules` list for the desktop sidebar and mobile drawer plus up to five priority tabs in `bottomNavModules` for the sticky mobile tab bar.

| `UserRole` | `allowedModules` | `bottomNavModules` |
|---|---|---|
| `superadmin` | `ops`, `intake`, `bench`, `pos`, `qa`, `inventory`, `tkms`, `channels`, `analytics`, `admin` | `ops`, `intake`, `bench`, `pos`, `admin` |
| `owner` | `ops`, `pos`, `analytics`, `inventory`, `channels`, `admin` | `ops`, `pos`, `inventory`, `analytics`, `admin` |
| `front_desk` | `ops`, `intake`, `pos`, `channels` | `intake`, `ops`, `pos`, `channels` |
| `lead_tech` | `ops`, `bench`, `qa`, `tkms`, `analytics` | `ops`, `bench`, `qa`, `tkms`, `analytics` |
| `tech_l1` | `ops`, `bench`, `qa`, `tkms` | `bench`, `ops`, `qa`, `tkms` |
| `tech_l2` | `ops`, `bench`, `qa`, `tkms` | `bench`, `ops`, `qa`, `tkms` |
| `tech_l3` | `ops`, `bench`, `qa`, `tkms` | `bench`, `ops`, `qa`, `tkms` |
| `tech_l4` | `ops`, `bench`, `qa`, `tkms` | `bench`, `ops`, `qa`, `tkms` |
| `qc_tester` | `qa`, `ops`, `tkms` | `qa`, `ops`, `tkms` |
| `warehouse` | `inventory`, `ops` | `inventory`, `ops` |
| `procurement` | `inventory`, `analytics` | `inventory`, `analytics` |
| `customer_portal` | `channels` (overridden to `[]` by `getAllowedModulesForRole()` so `<CustomerPortalShell />` renders) | `channels` |

### Role Override, View-As & Demo Persona Rules

- **`solo_counter` override (`getAllowedModulesForRole`)**: When `role === 'customer_portal'`, the function returns `[]` so `App.tsx` renders `<CustomerPortalShell />`. When `policy.shopMode === 'solo_counter'` and `role` is `owner` or `superadmin`, it expands visible modules to all 10 modules (`ACTOR_SHELLS.superadmin.allowedModules`).
- **Superadmin View-As (`setImpersonatedRole`)**: Only an authenticated `superadmin` can set `impersonatedRole`. Switching updates `effectiveRole = state.impersonatedRole ?? currentUser?.role ?? state.role`, navigates to the target role's `defaultModule` (or selects `TKT-2026-003` when viewing as `customer_portal`), and never alters the underlying `currentUser`.
- **`DEMO_PERSONA_IDS` & `LoginScreen`**: `LoginScreen.tsx` presents **4 starter persona cards** (`cs_sari` marked **Recommended Start**, `tech_budi`, `owner`, `customer_dimas`) plus an expandable **Explore All 12 Shop & Admin Roles** accordion covering all 12 seeded accounts (`USR-SUPER`, `USR-OWNER`, `USR-CS`, `USR-LEAD`, `USR-TECH-L1`..`L4`, `USR-QC`, `USR-WH`, `USR-PROC`, `USR-CUST`). All 12 seeded accounts use demo password `budi123`.

## Audited Approval State Machines (`decideApproval`)

The prototype defines **6 `ApprovalKind` values**—**5 internal staff approval workflows** (`purchase_order`, `stock_opname`, `qa_exception`, `warranty_claim`, `kb_claim`) plus customer **`quotation`** approval—all sharing `status: 'pending' | 'approved' | 'rejected'`, enforcing `effectiveRole === 'superadmin'` or `req.approverRoles.includes(effectiveRole)`, requiring a non-empty `reason` on rejection, and appending `APPROVAL_GRANTED` or `APPROVAL_REJECTED` to `auditLogs`.

| `ApprovalKind` | Authorized Approvers | Side-Effects on `approved` in `decideApproval()` | Side-Effects on `rejected` in `decideApproval()` |
|---|---|---|---|
| `stock_opname` | `owner`, `superadmin` | Marks `StockOpnameRecord.status = 'approved'`, sets `sku.onHandByBranch[op.branchId] = op.countedQty`, appends `ADJUST` `StockMovement` | Marks `StockOpnameRecord.status = 'rejected'`; stock unchanged |
| `purchase_order` | `owner`, `superadmin` | Sets matching `PurchaseOrder.status = 'ordered'` | Reverts matching `PurchaseOrder.status = 'draft'` |
| `qa_exception` | `lead_tech`, `owner`, `superadmin` | Moves ticket to `ready_for_pickup`, records `qaSignoff.qc2By = decider` and `managerExceptionNote` | Routes ticket back to `in_repair` for bench rework |
| `kb_claim` | `lead_tech`, `owner`, `superadmin` | Sets `KbClaim.approvalStatus = 'approved'` | Sets `KbClaim.approvalStatus = 'rejected'` |
| `warranty_claim` | `owner`, `superadmin` | Updates `ApprovalRequest` to `approved` with `decidedBy` / `decidedAt` (no extra domain mutation in `decideApproval()`; `PosModule` invokes `createWarrantyReturn()` first to create the linked `Rp 0` `RepairTicket` in `in_repair`, then calls `requestApproval()` with `targetId: created.id`) | Updates `ApprovalRequest` to `rejected` with mandatory `decisionReason`; does not delete or mutate the already-created `RepairTicket` |
| `quotation` | `customer_portal`, `front_desk`, `superadmin` | Updates `ApprovalRequest` to `approved`; live customer quote consent runs directly through `approveQuotation(ticketId, optionId, viaChannel)` (`status = 'approved'`, `stage = 'in_repair'`, `slaPaused = false`) | Updates `ApprovalRequest` to `rejected`; live quote decline uses either `rejectQuotation(ticketId, reason)` (preserves `diagnosticFeeIdr`, logs `QUOTATION_REJECTED` under `effectiveRole`) or `declineQuotation(ticketId, feeIdr)` (overwrites `diagnosticFeeIdr = feeIdr`, logs `QUOTATION_DECLINED` under `effectiveRole`), both moving the ticket to `ready_for_pickup` with `quotation.status = 'declined'` |

## Hard Gate & Policy Specifications

When `policy.workflowEnforcement === 'hard_gates'`, `shopStore.tsx` enforces five deterministic safety, legal, and quality predicates; switching to `flexible_kanban` bypasses `checkStageGate`, the `T03` triage lock, and `submitQaSignoff` blocks.

### Hard Gate Predicates

1. **`checkStageGate(ticket, nextStage, policy)`**:
   - Blocks leaving `triage_hold` (except to `triage_hold` or `closed`) when `ticket.triage.safetyHoldActive === true` or `ticket.triage.lockHoldActive === true`.
   - Blocks entering `qa_qc`, `ready_for_pickup`, or `closed` when `ticket.safety.swollenBattery && !ticket.safety.b3HazmatDisposalLogged` (`KB-C02-02`, Indonesian hazardous waste (`B3`) disposal gate).
   - Blocks entering `ready_for_pickup` or `closed` when any `QualityCheckItem` has `intakeBaseline === 'pass' && qaOutcome === 'fail'` and `!ticket.qaSignoff?.managerExceptionNote`.
2. **`updateTriageStep(ticketId, stepId, answer)`**:
   - Blocks `stepId === 'T03'` when `ticket.triage.safetyHoldActive && state.policy.workflowEnforcement === 'hard_gates'`.
   - Answering `yes` to `T01` (liquid ingress) or `T02` (swollen battery) activates `safetyHoldActive` and moves the ticket to `triage_hold`; `T02 === 'yes'` also forces `heatGunProhibited = true`. Answering `yes` to `T04` activates `lockHoldActive`.
3. **`submitQaSignoff(ticketId, tier, approver, exceptionNote)` & `QaModule` calibration gate**:
   - Accepts `tier` values `'qc1'` (`QC-1` technician self-check), `'qc2'` (`QC-2` independent Four-Eyes verification), or `'qc3'` (customer handover verification).
   - Store-level gate blocks sign-off under `hard_gates` if `ticket.safety.swollenBattery && !ticket.safety.b3HazmatDisposalLogged`, or if any item has `intakeBaseline === 'pass' && qaOutcome === 'fail'` without `exceptionNote`.
   - `QaModule.tsx` additionally computes `requiresCalibration` from assigned `PartInstance.pairingRequired` or `repairActions.some(a => a.calibrationDone === false)` and requires `calibrationVerified`, Liquid Contact Indicator (`LCI`) check, tamper seal ID, and Ingress Protection (`IP`) non-recertification acknowledgment before calling `submitQaSignoff`.
4. **`recordRepairAction(ticketId, action)`**:
   - Automatically resets every existing `QualityCheckItem` on `ticket.issues[0]` to `qaOutcome: 'unable_to_test'`, `blockReason: 'Invalidated by new RepairAction (<actionId>)'`, and `invalidatedByActionId: actionId`.
5. **`completeHandover(ticketId, otpCode)`**:
   - Validates `otpCode.trim() === ticket.handoverOtp` (when `handoverOtp` is set), transitions `stage` to `closed`, records `handoverCompletedAt`, and purges `snapshot.passcodeVaultToken = undefined`.

### Contesting Policy Configuration (`DEFAULT_POLICY_CONFIG`)

| Policy Key | Default Value | Allowed Options | Primary Affected Modules |
|---|---|---|---|
| `shopMode` | `multi_role_branch` | `multi_role_branch`, `solo_counter` | `App.tsx`, `ops`, `qa`, `admin` |
| `passcodePolicy` | `repair_mode_only` | `repair_mode_only`, `owner_only_vault`, `assigned_tech_vault` | `intake`, `bench`, `pos` |
| `workflowEnforcement` | `hard_gates` | `hard_gates`, `flexible_kanban` | `ops`, `intake`, `qa`, `shopStore` |
| `stockMode` | `serialized_part_instance` | `serialized_part_instance`, `batch_sku` | `bench`, `inventory` |
| `tkmsMode` | `link_first_ip_safe` | `link_first_ip_safe`, `multimodal_scraper_ai` | `tkms` |
| `commsChannel` | `whatsapp_first` | `whatsapp_first`, `sms_email_first`, `manual_receipt` | `pos`, `channels` |
| `pricingPolicy` | `multi_tier_quote` | `multi_tier_quote`, `single_itemized` | `pos` |
| `specialOrderDeposit` | `partial_50` | `100_percent`, `partial_50`, `none` | `inventory`, `shopStore` |

## SRO v2.1.0 Canonical Corpus Specification (`src/data/sroCanonical.json`)

`prototype/src/data/sroCanonical.json` embeds the complete bilingual Smartphone Repair Ontology (SRO) v2.1.0 knowledge graph compiled by `prototype/scripts/extract-sro.mjs`.

- **Top-level JSON keys (8)**: `metadata` (ontology version `2.1.0`, `applied_safety_patches`), `counts`, `categories` (**14** entries `C01`–`C14`), `levels` (**4** internal technician tiers `L1`–`L4`; `domain.ts` adds `Outsource` for 5 `SkillTier` values), `triage_steps` (**8** Layer 0.5 steps `T01`–`T08`), `topology_edges` (**10** causal edges `TOPO-01`–`TOPO-10`), `glossary` (**35** Simple Knowledge Organization System (SKOS) terms `GLOS-01`–`GLOS-35`), and `articles` (**68** playbooks `KB-C01-01`..`KB-C14-03`). The 8 End-of-Life (`EOLStateType`) values are modeled in `prototype/src/types/domain.ts` and rendered in `prototype/src/modules/tkms/TkmsModule.tsx` rather than stored as a top-level key in `sroCanonical.json`.
- **5 Council Drift Resolutions enforced across corpus and store**:
  1. **`CorruptedBitFault`**: Classified strictly as `NormativeFault` (never `PrivativeFault`); patched by `extract-sro.mjs` and verified in `shopStore.test.tsx`.
  2. **`KB-C02-02` (Swollen Li-ion)**: `heatGunProhibited = true`, isopropyl alcohol (IPA) + plastic spudger only, resolution blocked until `b3HazmatDisposalLogged = true` (`B3` hazmat disposal).
  3. **`KB-C04-02` (Board Short)**: Diode-mode (`redOnGround`) screening followed by current-limited, voltage-capped Power Supply Unit (PSU) injection (`voltageInjectionCapped = true`).
  4. **`KB-C05-02b` (Null IMEI)**: Factory-original IMEI restoration only across `0..N` SIM/eSIM slots; zero cloning or spoofing.
  5. **`KB-C12-03` (Dead-Board Data Recovery)**: Codifies Android File-Based Encryption (FBE) and Apple Cryptographic Quartet (`SoC` + `NANDFlash` + `BasebandProcessor` + `BiometricEnclaveModule`) key binding so chip-off alone is flagged unreadable.

## Repository Directory & File-Ownership Map

The source tree mirrors the 11 zero-collision work tickets originally tracked in `.scratch/prototype/issues/00-foundation.md` through `10-admin-policy.md`.

```text
prototype/src/
├── main.tsx, index.css, App.tsx           # T00 Foundation shell, router, ICON_MAP
├── test/setup.ts                          # Vitest jest-dom bootstrap
├── auth/rbac.ts, rbac.test.tsx            # 12-role RBAC shells, 12 seeded accounts, FIPS 180-4 SHA-256 auth helpers
├── db/schema.ts, sqliteEngine.ts, *.test  # 27-table DDL, sql.js + IndexedDB bridge, bi-directional sync, SQL guard
├── utils/sha256.ts                        # Pure-TypeScript synchronous FIPS 180-4 SHA-256 implementation
├── data/sroCanonical.json, seedData.ts    # SRO v2.1.0 corpus & TKT-2026-001..009 fixtures
├── i18n/translations.ts                   # EN/ID chrome dictionary & formatIdr()
├── types/domain.ts                        # Shared TypeScript interfaces & unions
├── store/shopStore.tsx, shopStore.test    # ShopProvider, dual sync, CRUD, approvals, hard gates
├── components/
│   ├── UiPrimitives.tsx                   # Crisp Daylight primitives (Button, FormField, Tabs, StatCard, Toast, StepperWizard, SlideOverDrawer, FormSheet, ConfirmActionModal, ApprovalDecisionModal)
│   ├── ImpersonationBar.tsx               # Superadmin View-As role switcher & Exit View-As banner
│   ├── LoginScreen.tsx                    # Salted login + 4 starter cards + expandable 12-role accordion
│   └── CustomerPortalShell.tsx            # Standalone consumer tracker (#/portal), linkedCustomerId-scoped & EN/ID
└── modules/
    ├── moduleLoader.ts, moduleLoader.test # Eager glob auto-discovery & ICON_MAP parity test
    ├── ops/OpsModule.tsx + test           # T01 Operations Hub & Queue (order 1)
    ├── intake/IntakeModule.tsx + test     # T02 Intake & Layer 0.5 Triage (order 2)
    ├── bench/BenchModule.tsx, benchHelpers.ts + test  # T03 Diagnosis & Bench (order 3)
    ├── pos/PosModule.tsx + test           # T04 Quoting, POS & Handover (order 4)
    ├── qa/QaModule.tsx + test             # T05 4-Valued QA/QC & Rework (order 5)
    ├── inventory/InventoryModule.tsx + test           # T06 Inventory & Procurement (order 6)
    ├── tkms/TkmsModule.tsx + test         # T07 TKMS & SRO Ontology (order 7)
    ├── channels/ChannelsModule.tsx + test # T08 Extended Channels & Portal (order 8)
    ├── analytics/AnalyticsModule.tsx + test           # T09 Analytics, KPIs & Commissions (order 9)
    └── admin/AdminModule.tsx, AdminUsersTab.tsx, AdminApprovalsTab.tsx, AdminSqliteTab.tsx + test  # T10 Admin & Shop Settings (order 10)
```
