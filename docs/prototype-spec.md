# Budi Repair Shop — Interactive Prototype Specification

## 1. Goal & Context
Build a modular, stateful, mobile-first frontend web prototype in `prototype/` showcasing **all** operational, diagnostic, inventory, knowledge-management, extended-channel, and governance capabilities synthesized from `initial-sources/previous-brainstorming/research-lanjut/` and `council-results/` (ignoring MVP/MoSCoW cuts).

- **Brand & Locale**: **Budi Repair Shop** (Indonesia), integer **IDR (`Rp`)** currency formatting, Indonesian market compliance (WhatsApp Business notifications, QRIS / Cash / Bank Transfer split checkout, B3 hazmat Li-ion disposal, Kemenperin original-IMEI check, UU PDP No. 27/2022 PII masking/erasure).
- **Bilingual UI**: Live `EN / ID` toggle in the global topbar (defaults to `EN`, switching both UI chrome and SRO v2.1.0 bilingual content).
- **Persistence & Database**: Browser-only **WASM SQLite (`sql.js` + `public/sql-wasm.wasm`)** persisted to **IndexedDB** (`budi-repair-sqlite-v2`) with 27 normalized SQLite tables + reactive React Context store (`useShopStore()`), confirmed **Reset Demo DB**, and bi-directional `.sqlite` export/import hydration (with legacy 24-table import compatibility). Built for zero-backend deployment to **GitHub Pages** (`.github/workflows/deploy-pages.yml` with dual `?module=` query sync + hash routing `#/login`, `#/portal`, `#/<module>`).
- **Mobile-First Crisp Daylight UI & 9-Actor Auth**: Responsive `375px` mobile-first Crisp Daylight layout (`#F8FAFC` canvas, `#FFFFFF` cards, Deep Indigo `#4338CA` accent, self-hosted IBM Plex Sans & Mono) featuring a single-row sticky topbar, sticky bottom tab bar, slide-over drawer, and accessible `StepperWizard` / `FormSheet` / `SlideOverDrawer` dialogs. Uses SQLite-backed FIPS 180-4 SHA-256 salted login (`src/utils/sha256.ts`) + 4 starter persona cards and an expandable **Explore All 12 Shop & Admin Roles** accordion for **9 actors** (`superadmin`, `owner`, `front_desk`, `lead_tech`, `tech_l1..l4`, `qc_tester`, `warehouse`, `procurement`, and standalone `customer_portal`), plus Superadmin View-As impersonation (`ImpersonationBar.tsx`).

---

## 2. Tech Stack & Directory Layout
- **Framework**: Vite 7 (with `manualChunks` splitting `vendor-sqljs`, `data-sro-ontology`, `vendor-icons`, `vendor-react`) + React 19 + TypeScript (`strict: true`) + Tailwind CSS v4 (`@tailwindcss/vite`) + `@fontsource/ibm-plex-sans` / `ibm-plex-mono` + `lucide-react` + `sql.js` (WASM SQLite)
- **Testing**: Vitest 3 + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`
- **Root**: `prototype/`

```
.github/workflows/deploy-pages.yml    # Builds prototype/dist (base=/budi-repairshop-1/) & deploys to GitHub Pages
prototype/
├── package.json                      # dev, build, build:pages, typecheck, test, copy:wasm, extract:sro
├── vite.config.ts                    # Dynamic base ('./' or '/budi-repairshop-1/'), Vitest testTimeout=15000
├── tsconfig.json / tsconfig.app.json
├── index.html
├── public/sql-wasm.wasm              # Locally bundled WASM binary (zero CDN)
├── scripts/
│   ├── copy-wasm.mjs                 # Copies sql-wasm.wasm into public/
│   └── extract-sro.mjs               # Extracts SRO v2.1.0 JSON from sro-kb-portal.html
└── src/
    ├── main.tsx
    ├── index.css
    ├── App.tsx                       # Auth guard, hash router, mobile bottom bar + drawer + desktop sidebar, ICON_MAP
    ├── test/setup.ts
    ├── auth/
    │   ├── rbac.ts                   # 9-actor ACTOR_SHELLS, salted FIPS 180-4 SHA-256 helpers, 12 seeded accounts
    │   └── rbac.test.tsx
    ├── db/
    │   ├── schema.ts                 # 27 normalized SQLite DDL tables
    │   ├── sqliteEngine.ts           # sql.js + IndexedDB bridge, read-only SQL guard, bi-directional export/import
    │   └── sqliteEngine.test.ts
    ├── utils/
    │   └── sha256.ts                 # Synchronous pure-TypeScript FIPS 180-4 SHA-256 utility
    ├── data/
    │   ├── sroCanonical.json         # Extracted SRO v2.1.0 (14 cats, 68 articles, 8 steps, 10 edges, 35 glossary)
    │   └── seedData.ts               # 9 scenarios (TKT-2026-001..009), stock, donors, jigs, approvals, audit chain
    ├── types/domain.ts               # Canonical TypeScript interfaces & unions
    ├── i18n/translations.ts          # Bilingual EN/ID dictionary & IDR currency formatter
    ├── store/
    │   ├── shopStore.tsx             # Reactive store + SQLite sync + CRUD + 5 approval workflows + gates
    │   └── shopStore.test.tsx
    ├── components/
    │   ├── UiPrimitives.tsx          # Button, FormField, Tabs, StatCard, StatusBadge, Toast, StepperWizard, SlideOverDrawer, FormSheet, ConfirmActionModal, ApprovalDecisionModal
    │   ├── ImpersonationBar.tsx      # Superadmin View-As role switcher & Exit View-As banner
    │   ├── LoginScreen.tsx           # Username/password auth + 4 starter cards + expandable 12-role directory
    │   └── CustomerPortalShell.tsx   # Standalone consumer mobile tracker & quote approval shell
    └── modules/
        ├── moduleLoader.ts           # Auto-discovers ./*/*Module.tsx via import.meta.glob
        ├── moduleLoader.test.ts      # Verifies 10 modules + App.tsx ICON_MAP key parity
        ├── ops/                      # OpsModule.tsx + OpsModule.test.tsx
        ├── intake/                   # IntakeModule.tsx + IntakeModule.test.tsx
        ├── bench/                    # BenchModule.tsx + benchHelpers.ts + BenchModule.test.tsx
        ├── pos/                      # PosModule.tsx + PosModule.test.tsx
        ├── qa/                       # QaModule.tsx + QaModule.test.tsx
        ├── inventory/                # InventoryModule.tsx + InventoryModule.test.tsx
        ├── tkms/                     # TkmsModule.tsx + TkmsModule.test.tsx
        ├── channels/                 # ChannelsModule.tsx + ChannelsModule.test.tsx
        ├── analytics/                # AnalyticsModule.tsx + AnalyticsModule.test.tsx
        └── admin/                    # AdminModule.tsx + AdminUsersTab/ApprovalsTab/SqliteTab + AdminModule.test.tsx
```

---

## 3. Shared Contracts

### 3.1 `ModuleDescriptor` (`prototype/src/modules/moduleLoader.ts`)
Every module file `prototype/src/modules/<slug>/*Module.tsx` exports `moduleDescriptor: ModuleDescriptor` (named export):
```ts
export type ModuleId =
  | 'ops'
  | 'intake'
  | 'bench'
  | 'pos'
  | 'qa'
  | 'inventory'
  | 'tkms'
  | 'channels'
  | 'analytics'
  | 'admin';

export interface ModuleDescriptor {
  id: ModuleId;
  order: number; // 1..10
  titleEn: string;
  titleId: string;
  shortTitleEn: string;
  shortTitleId: string;
  iconName: string; // Must exist in App.tsx ICON_MAP
  Component: React.ComponentType;
}
```
`moduleLoader.ts` uses `import.meta.glob('./*/*Module.tsx', { eager: true })`, extracts each `moduleDescriptor`, sorts by `order`, and gracefully renders whatever subset of modules is currently present. `moduleLoader.test.ts` enforces that every `iconName` exists in `App.tsx`'s `ICON_MAP`.

### 3.2 Mobile-First Global Shell & Routing (`App.tsx`)
- **Dual URL & Hash Router**: Syncs `#/login` (unauthenticated), `#/portal` (`customer_portal`), and `?module=<moduleId>#/<moduleId>` (shop roles) via `history.replaceState` so deep-links and browser refreshes work cleanly on GitHub Pages.
- **Superadmin View-As Strip (`ImpersonationBar.tsx`)**: When signed in as `superadmin`, renders a dedicated impersonation banner allowing live switching across all 12 role codes (including `customer_portal`) with a 1-click **Exit View-As** button.
- **Single-Row Crisp Daylight Topbar (`data-testid="topbar-primary"`)**: Light elevated `#FFFFFF` bar holding the mobile menu button, brand mark, global quick search (`Ctrl/Cmd+K`), Branch selector, active role badge, pending approvals counter pill, `EN/ID` toggle, **Demo Tools** dropdown (with confirmed **Reset Demo DB** and Superadmin **Open DB Inspector**), and **Sign Out**.
- **Mobile (`<lg`) & Desktop (`lg+`) Navigation**: Sticky **bottom tab bar** (each actor's top 4–5 modules) + slide-over navigation drawer on mobile; grouped left sidebar on desktop filtered strictly by `ACTOR_SHELLS[effectiveRole].allowedModules` (expanding to all 10 modules when `policy.shopMode === 'solo_counter'` for `owner` / `superadmin`).
- **Standardized UI, Wizard & Dialog Primitives (`UiPrimitives.tsx`)**:
  - `StepperWizard`: Progressive numbered step bar (`Step 1..N`) with validation guards for sequential flows (`Intake`, `QA`, `POS` Checkout & Warranty).
  - `SlideOverDrawer`: Right-aligned accessible slide-over panel (Ops Ticket Detail Drawer & POS End-of-Shift Cash Count).
  - `FormSheet`: Full-screen bottom sheet on mobile (`rounded-t-2xl`), centered modal on `sm:+` for Add / Edit operations.
  - `ConfirmActionModal`: Domain-safe Remove / Archive / Reject / Reset / Import / DSR Erasure confirmation dialog.
  - `ApprovalDecisionModal`: Consistent Approve / Reject form with mandatory rejection reason wired to `decideApproval`.

### 3.3 Shop Operating Policies (`PolicyConfig`)
All 8 shop operating policies are live-configurable in **Admin & Shop Settings → Shop Settings** and immediately affect module UI & business gates:
1. `shopMode`: `'multi_role_branch'` | `'solo_counter'`
2. `passcodePolicy`: `'repair_mode_only'` | `'owner_only_vault'` | `'assigned_tech_vault'`
3. `workflowEnforcement`: `'hard_gates'` | `'flexible_kanban'`
4. `stockMode`: `'serialized_part_instance'` | `'batch_sku'`
5. `tkmsMode`: `'link_first_ip_safe'` | `'multimodal_scraper_ai'`
6. `commsChannel`: `'whatsapp_first'` | `'sms_email_first'` | `'manual_receipt'`
7. `pricingPolicy`: `'multi_tier_quote'` | `'single_itemized'`
8. `specialOrderDeposit`: `'100_percent'` | `'partial_50'` | `'none'`

### 3.4 9-Actor RBAC & 5 Approval Workflows (`src/auth/rbac.ts`)
| Actor | Allowed Modules | Financial Costs/Margins | Approval Authority |
|---|---|---|---|
| `superadmin` | All 10 + SQLite Inspector + View-As | Visible | All queues + User/Superadmin CRUD |
| `owner` | `ops`, `pos`, `analytics`, `inventory`, `channels`, `admin` | Visible | Commercial (`purchase_order`, `stock_opname`, `warranty_claim`) + Technical + Non-superadmin Users |
| `front_desk` | `ops`, `intake`, `pos`, `channels` | Masked | Records customer consent / submits `warranty_claim` requests |
| `lead_tech` | `ops`, `bench`, `qa`, `tkms`, `analytics` | Masked | Technical (`qa_exception`, `kb_claim`) + Bench assignment & escalation |
| `tech_l1`..`tech_l4` | `ops`, `bench`, `qa`, `tkms` | Masked | `QC-1` self-check; bench tools scoped by `techTierLevel` (1..4) |
| `qc_tester` | `qa`, `ops`, `tkms` | Masked | Four-Eyes `QC-2` sign-off & coded `Internal Rework` reject; requests `qa_exception` |
| `warehouse` | `inventory`, `ops` | Masked | Physical stock, serials, Opname submissions, GRN, donor boards, test jigs |
| `procurement` | `inventory`, `analytics` | Visible | Suppliers, PO create/edit/cancel, special-order deposits, Vendor RMA |
| `customer_portal` | Standalone `<CustomerPortalShell />` | N/A | Approves/declines multi-tier `quotation` directly |

### 3.5 27-Table WASM SQLite Engine (`src/db/`)
`sqliteEngine.ts` initializes `sql.js` (`public/sql-wasm.wasm`) from IndexedDB (`budi-repair-sqlite-v2`) or seeds 27 normalized tables:
`branches`, `users`, `sessions`, `policies`, `customers`, `devices`, `tickets`, `quotations`, `quality_checks`, `stock_skus`, `part_instances`, `stock_movements`, `stock_reservations`, `stock_opnames`, `suppliers`, `purchase_orders`, `vendor_rmas`, `donor_boards`, `test_jigs`, `kb_claims`, `channel_orders`, `notification_outbox`, `offline_sync_queue`, `pos_invoices`, `shift_cashups`, `audit_logs`, `approval_requests`.
Includes a read-only SQL guard (`SELECT`/`WITH`/`PRAGMA`/`EXPLAIN` only), synchronous state flush (`flushStateToSqliteSync`) before `.sqlite` export, bi-directional `.sqlite` import hydration (`readStateFromSqlite` + `ensureOptionalColumns` for legacy 24-table snapshots), and Vitest `jsdom` compatibility via `fs.readFileSync`.

---

## 4. The 10 Modules & Feature Coverage

1. **`ops` — Operations Hub & Queue**: Clickable branch-scoped KPI `StatCard` strip, mobile stage pills + stacked cards (`<md`), horizontal Kanban (`md:+`), List, Technician Workload, Slide-Over Ticket Detail Drawer with persisted Urgent Walk-in toggle, `+ New Walk-In` CTA, SLA Auto-Pause, Solo-Counter cockpit, **Edit Ticket / Reassign Tech & Tier / Archive Ticket** `FormSheet`s, and role-matched **Pending Approvals Card**.
2. **`intake` — Intake & Layer 0.5 Triage**: 5-step guided walk-in wizard (`Step 1 · Customer & Device Details` through `Step 5 · Review & Generate Claim Slip`) with clean empty defaults, duplicate-IMEI check, IMEI Luhn + GSMA/Kemenperin lookup, keyboard-accessible 2D Cosmetic Wireframe + 6 photo slots, `ConsentGate`, `DeviceAccess` (respecting `passcodePolicy`), 15-pt adaptive checklist, QR slip preview, **Edit Customer/Device Info** `FormSheet`, and hard-gated Layer 0.5 `T01`–`T08` triage.
3. **`bench` — Diagnosis & Bench Execution**: `L1`–`L4` skill-tier-locked workbench (`techTierLevel`) with compact skill bar & Lead Tech escalation (`reassignTicket`), Bayesian hypothesis engine + VoI `TestCatalog`, 5-stage DCPS + `redOnGround` diode mode + `panic-full`/`adb` harness, real `setInterval` timebox & NFF soak timers, Preflight Gate, step-gated SOPs & keyboard-accessible Screw Map, explicit Affected SKU attribution, serial swap + calibration, confirmed DOA RMA / `SHOP_DAMAGE` ledger, **Log Telemetry & Log Repair Action** `FormSheet`s, and Tablet Split-View.
4. **`pos` — Quoting, POS & Handover**: 4 tabs (**1. Quotes & Repair Value**, **2. Checkout & Handover** 3-step wizard, **3. Warranty Claims** 2-step wizard, **4. Uncollected Devices**), Multi-Tier vs. Single Itemized quoting, **Create / Revise / Decline / Delete Unapproved Quote** forms, Pre-approved ceiling, Mid-repair re-consent, `EconomicDeath (BER)` feasibility alert, Unified Repair+Retail POS (split Cash/QRIS/Transfer/Midtrans with cart item removal), **End-of-Shift Cash Count** `SlideOverDrawer`, masked OTP handover + passcode purge + Warranty Card, **`Rp 0` Warranty Return approval workflow**, and role cost/margin masking.
5. **`qa` — 4-Valued QA / QC & Rework**: 3-step guided QA wizard (`Step 1 · 4-Valued Functional Inspection`, `Step 2 · Issue Disposition & OEM Calibration`, `Step 3 · Seal, Disclosures & Final Sign-Off`), `QC-1` vs. `QC-2` (`qc_tester`) non-spoofable Four-Eyes authority banner, mobile 4-valued checkpoint cards (`pass`/`fail`/`unable_to_test`/`not_applicable` w/ mandatory `blockReason`), Intake-vs-QA Regression Hard Block, **Request QA Exception** form + Lead Tech/Owner **Approval/Reject modal**, persisted Tamper seal / LCI & mandatory IP disclosure checklist, automatic QC invalidation, and coded `Internal Rework` form.
6. **`inventory` — Inventory, Donors & Procurement**: Header `Active Ticket Context` selector, role-aware **Warehouse** vs. **Procurement** views (unit costs hidden for `warehouse`), `batch_sku` mode hiding serialized `PartInstance` panels, **SKU (with editable `compatibleModels`) & Supplier Add/Edit/Archive** forms, append-only `StockMovement`, concurrency-safe `StockReservation`, `PartInstance` serials, Test Jigs, Donor Board IC Cross-Compatibility (`kanibal` pulls), multi-branch transfers, **Stock Opname submission**, **PO Edit/Cancel**, confirmed GRN receive, **Vendor RMA Add/Advance**, and Owner/Superadmin **Pending PO & Opname Approvals**.
7. **`tkms` — TKMS & SRO Ontology**: 68 bilingual `@en`/`@id` playbooks (`sroCanonical.json`) with inline Master-Detail Playbook Reader (`← Back to Playbooks`), 35 SKOS glossary terms, keyboard-accessible 10-edge Topology SVG (`overflow-x-auto`), role-gated Ontology / SQL-SHACL `S2` 8 `EOLState`s & Diode/Quartet reference (`owner`, `lead_tech`, `superadmin`), Ticket-to-KB flywheel + **Edit/Delete KB Claim** forms + Lead Tech/Owner **KB Claim Approval**, Cited RAG Bench Copilot with visible `matchedClaims` & Strict Abstention, Link-First vs. Structured Assist Capture (`tkmsMode`), and live `VisitSnapshot` JSON-LD Section 10 validator.
8. **`channels` — Extended Channels & Portal**: Mobile-frame Customer Portal preview + simulated WhatsApp/SMS/Email outbox (`commsChannel`), Mail-In, On-Site, Trade-In/Refurb (80-pt + NIST SP 800-88 wipe cert), B2B Fleet, Loaner (`LOAN-01`), L4 Outsource (`OUT-01`), constrained channel status selectors (`CHANNEL_STATUS_LABELS`), per-order state, plus **Create / Edit / Archive Channel Order** `FormSheet`s.
9. **`analytics` — Analytics, KPIs & Commissions**: 3 tabs (**Overview**, **Commissions**, **Tax & Accounting Export**) with global `Branch` & `Date Range` (`all | 30d | 7d`) filters, balanced 4-card KPI `StatCard` row (P50/P90 TAT excluding holds, FPY, Escape rate, Stock Turns), Rework Pareto chart, role-based financial masking across all views and CSV table/raw previews (hidden for `front_desk`, `lead_tech`, `tech_*`, `qc_tester`, `warehouse`; visible for `owner`, `superadmin`, `procurement`), dynamic Technician Commission Calculator, and Accounting/Tax CSV exports (`Jurnal`, `Accurate`, `Coretax`, `QuickBooks`, `Xero`).
10. **`admin` — Admin & Shop Settings**: 5 focused tabs — **Approvals** (defaulting to `Pending` with humanized `APPROVAL_KIND_LABELS`), **Shop Settings** (8 plain-language Shop Operating Policy toggles), **Users & Branches** (`createUser`, `updateUser`, `toggleUserActive`, 3 branches, Cost/Margin masking preview, and complete 12-role RBAC Matrix), **Compliance & Audit** (FIPS 180-4 SHA-256 Hash-Chain Audit Log + integrity verifier and confirmed UU PDP No. 27/2022 DSR PII Erasure listing retained invoices), and Superadmin-only **System Diagnostics** (Offline PWA Sync Queue Simulator + SQLite WASM DB Inspector with 27 table counts, read-only SQL runner, bi-directional `.sqlite` export/import, and confirmed Reset Demo DB).

---

## 5. Pre-Seeded Scenarios (Exact IDs)
- `TKT-2026-001`: **Swollen Li-ion (`KB-C02-02`)** — Samsung Galaxy A54, `triage_hold` (`SafetyHold`), heat gun prohibited, `b3HazmatDisposalLogged: false`.
- `TKT-2026-002`: **Liquid Ingress + Board Short (`KB-C11-01` / `KB-C04-02`)** — iPhone 13 Pro, `diagnosis`, 5-stage DCPS readings, `redOnGround` diode (`0.002V` on `VDD_MAIN`), donor-board PMIC `U3300` match.
- `TKT-2026-003`: **Display + Biometrics (`KB-C01-01` / `KB-C13-02`)** — iPhone 14 Pro Max, `awaiting_approval`, 3-tier quotation (`Rp 4.800.000` / `Rp 3.200.000` / `Rp 1.850.000`), live in Customer Portal.
- `TKT-2026-004`: **Google FRP / Activation Lock (`KB-C10-02`)** — Redmi Note 13 Pro, `triage_hold` (`LOCK_HOLD`), `ownershipVerified: false`, `stolenCheckPassed: false`.
- `TKT-2026-005`: **Active Bench Repair (`KB-C01-02`)** — iPhone 13, `in_repair`, interactive SOP + Screw Map + True Tone calibration + DOA RMA / Breakage demo buttons.
- `TKT-2026-006`: **4-Valued QC Regression (`KB-C03-01`)** — Samsung S23 Ultra, `qa_qc`, intake `mic: pass` vs. QA `mic: fail`, triggers Regression Hard Block → `Internal Rework`.
- `TKT-2026-007`: **Ready for Handover + Split POS (`KB-C02-01`)** — POCO F5, `ready_for_pickup`, passed QC, ready for Cash + QRIS split payment, OTP handover, passcode purge, warranty card.
- `TKT-2026-008`: **Linked `Warranty Return`** — Samsung A52s (`priorTicketId: 'TKT-2026-000'`), `in_repair`, `Rp 0` warranty claim.
- `TKT-2026-009`: **`EconomicDeath (BER)` Candidate** — iPhone X (`KB-C04-03`), repair `Rp 2.100.000` vs. market value `Rp 2.800.000` (75% > 65% threshold), trade-in salvage prompt.

---

## 6. SRO Canonical Data Extraction Rules
`prototype/scripts/extract-sro.mjs` extracts `#sro-canonical-data` JSON from `initial-sources/previous-brainstorming/council-results/sro-kb-portal.html` and enforces the Council drift fixes:
1. Ensure any `KB-C12-01` / `CorruptedBitFault` modality reference reports `NormativeFault`.
2. Ensure EOL jurisdiction metadata matches SQL/SHACL `S2` (`ClinicalDeath`: `DiagnosticTool | Technician`, vital metric e.g. `<80%` battery SoH; `LegalDeath`: `Carrier | Regulator | Manufacturer`).

---

## 7. Verification & GitHub Pages Deployment
- **Typecheck**: `npm.cmd run typecheck` (`tsc -b --noEmit`) — exit 0
- **Tests**: `vitest run` — **14 test files, 87 tests passing** (`sqliteEngine`, `shopStore`, `rbac`, `moduleLoader`, plus all 10 modules)
- **Production Pages Build**: `npm.cmd run build:pages` (`vite build --base=/budi-repairshop-1/`) outputting `dist/index.html`, `dist/sql-wasm.wasm`, and split chunks (`vendor-icons`, `vendor-sqljs`, `vendor-react`, `data-sro-ontology`, `index`)
- **Live URL**: https://dapih.github.io/budi-repairshop-1/ (deployed via `.github/workflows/deploy-pages.yml`)
