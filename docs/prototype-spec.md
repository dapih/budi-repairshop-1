# Budi Repair Shop — Interactive Prototype Specification

## 1. Goal & Context
Build a modular, stateful frontend web prototype in `prototype/` showcasing **all** operational, diagnostic, inventory, knowledge-management, extended-channel, and governance capabilities synthesized from `initial-sources/previous-brainstorming/research-lanjut/` and `council-results/` (ignoring MVP/MoSCoW cuts).

- **Brand & Locale**: **Budi Repair Shop** (Indonesia), integer **IDR (`Rp`)** currency formatting, Indonesian market compliance (WhatsApp Business notifications, QRIS / Cash / Bank Transfer split checkout, B3 hazmat Li-ion disposal, Kemenperin original-IMEI check, UU PDP No. 27/2022 PII masking/erasure).
- **Bilingual UI**: Live `EN / ID` toggle in the global topbar (defaults to `EN`, switching both UI chrome and SRO v2.1.0 bilingual content).
- **Persistence & Database**: Browser-only **WASM SQLite (`sql.js` + `public/sql-wasm.wasm`)** persisted to **IndexedDB** (`budi-repair-sqlite-v2`) with 24 normalized SQLite tables + reactive React Context store (`useShopStore()`), 1-click **Reset Demo DB**, and `.sqlite` export/import. Built for zero-backend deployment to **GitHub Pages** (`.github/workflows/deploy-pages.yml` with hash routing `#/login`, `#/portal`, `#/<module>`).
- **Mobile-First & 9-Actor Auth**: Responsive `375px` mobile-first layout (compact topbar, sticky bottom tab bar, slide-over drawer, `FormSheet` bottom-sheet CRUD/approval dialogs) with real SQLite-backed SHA-256 salted login + 1-click Demo Login cards for **9 actors** (`superadmin`, `owner`, `front_desk`, `lead_tech`, `tech_l1..l4`, `qc_tester`, `warehouse`, `procurement`, and standalone `customer_portal`), plus Superadmin View-As impersonation.

---

## 2. Tech Stack & Directory Layout
- **Framework**: Vite + React 19 + TypeScript (`strict: true`) + Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react`
- **Testing**: Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`
- **Root**: `prototype/`

```
prototype/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── scripts/extract-sro.mjs
└── src/
    ├── main.tsx
    ├── index.css
    ├── App.tsx
    ├── test/setup.ts
    ├── data/
    │   ├── sroCanonical.json          # Extracted from sro-kb-portal.html (+ drift fixes)
    │   └── seedData.ts                # 8+ pre-seeded Indonesian repair scenarios & channels
    ├── types/domain.ts                # All canonical TypeScript interfaces & unions
    ├── i18n/translations.ts           # Bilingual EN/ID dictionary & currency/date helpers
    ├── store/
    │   ├── shopStore.tsx              # Central reactive store + localStorage + gates + audit hash chain
    │   └── shopStore.test.tsx
    ├── components/UiPrimitives.tsx    # Shared industrial workbench chrome, pills, modals, formatters
    └── modules/
        ├── moduleLoader.ts            # Auto-discovers ./*/*Module.tsx via import.meta.glob
        ├── ops/OpsModule.tsx
        ├── intake/IntakeModule.tsx
        ├── bench/BenchModule.tsx
        ├── pos/PosModule.tsx
        ├── qa/QaModule.tsx
        ├── inventory/InventoryModule.tsx
        ├── tkms/TkmsModule.tsx
        ├── channels/ChannelsModule.tsx
        ├── analytics/AnalyticsModule.tsx
        └── admin/AdminModule.tsx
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
  iconName: string;
  Component: React.ComponentType;
}
```
`moduleLoader.ts` uses `import.meta.glob('./*/*Module.tsx', { eager: true })`, extracts each `moduleDescriptor`, sorts by `order`, and gracefully renders whatever subset of modules is currently present.

### 3.2 Global Chrome Controls (`App.tsx`)
Sticky `#0f172a` topbar with `#2563eb` bottom accent border containing:
1. **Brand & Branch Switcher**: `jkt-pusat` (Jakarta Pusat — Flagship), `jkt-selatan` (Jakarta Selatan — Express), `bdg-dago` (Bandung Dago).
2. **Role Switcher**: `owner` | `front_desk` | `tech_l1` | `tech_l2` | `tech_l3` | `tech_l4` | `warehouse` | `customer_portal`.
3. **Active Ticket Pill**: Displays currently selected `RepairTicket` (`selectedTicketId`) with quick selector.
4. **Language Toggle**: `EN` / `ID`.
5. **Contesting Policy Badge + Quick Drawer/Jump** & **Reset Demo Data** button.

### 3.3 Contesting Policy Switcher (`PolicyConfig`)
All 8 researcher tensions are live-configurable and immediately affect module UI & business gates:
1. `shopMode`: `'multi_role_branch'` | `'solo_counter'` (unified Cashier+Tech cockpit vs. strict role separation)
2. `passcodePolicy`: `'repair_mode_only'` | `'owner_only_vault'` | `'assigned_tech_vault'`
3. `workflowEnforcement`: `'hard_gates'` | `'flexible_kanban'` (enforces Layer 0.5/Preflight/QC locks vs. free Kanban drag)
4. `stockMode`: `'serialized_part_instance'` | `'batch_sku'`
5. `tkmsMode`: `'link_first_ip_safe'` | `'multimodal_scraper_ai'`
6. `commsChannel`: `'whatsapp_first'` | `'sms_email_first'` | `'manual_receipt'`
7. `pricingPolicy`: `'multi_tier_quote'` | `'single_itemized'`
8. `specialOrderDeposit`: `'100_percent'` | `'partial_50'` | `'none'`

---

## 4. The 10 Modules & Feature Coverage

1. **`ops` — Operations Hub & Queue**: Multi-view Kanban (stages: `intake`, `triage_hold`, `diagnosis`, `awaiting_approval`, `awaiting_parts`, `in_repair`, `qa_qc`, `ready_for_pickup`, `closed`), Filterable List, Technician Workload, Aging/Overdue queue, Urgent Walk-in Preemption, SLA Auto-Pause timers, and **Solo-Counter Unified View** when `shopMode === 'solo_counter'`.
2. **`intake` — Intake, Custody & Layer 0.5 Triage**: Walk-in <90s wizard, Customer CRM & Device Registry (IMEI Luhn check, GSMA/Kemenperin lookup simulation), 2D Interactive Cosmetic Wireframe + 6-angle photo slots, `ConsentGate` & digital waiver signature, `DeviceAccess` (Repair Mode vs. AES-256 Vault respecting `passcodePolicy`), 15-point adaptive pre-repair checklist, QR/Barcode claim label preview, and **hard-gated Layer 0.5 Triage (`T01`–`T08`)** where `T01`/`T02` YES triggers `SafetyHold` and locks `T03`.
3. **`bench` — Diagnosis & Bench Execution**: Hypothesis-driven Bayesian probability engine with Value-of-Information `TestCatalog`, 5-stage DCPS power-rail cascade + inline USB-PD ammeter + `redOnGround` diode-mode table + `panic-full`/`adb` diagnostic harness simulator, Diagnosis timebox (80% escalation alert) & NFF soak timer, Preflight Hard Gate, interactive step-gated SOPs + Screw Map, `PartInstance` serial swap + calibration (`True Tone` / `Repair Assistant` / `BMS`), 1-click DOA `Vendor RMA` & `SHOP_DAMAGE` breakage ledger, plus **10" Tablet Split-View** toggle.
4. **`pos` — Quoting, POS & Handover**: `Estimate` vs. versioned binding `Quotation`, Multi-Tier option selector + Primary/Secondary faults, Pre-approved cost ceiling, Mid-repair photo re-consent, `EconomicDeath (BER)` calculator (>65% market value), Unified Repair + Retail Accessories POS, Split payments (`Cash` + `QRIS` + `Transfer` + `Midtrans/Xendit` link), Shift End-of-Day blind cash-up, Thermal receipt / EU-style quote preview, Verified Handover (OTP/QR + customer co-test + auto passcode purge + Digital Warranty Card + `Warranty Return` creator), and Abandoned Device Aging (>30/60/90d).
5. **`qa` — 4-Valued QA / QC & Rework**: Interactive 4-valued matrix (`pass`, `fail`, `unable_to_test`, `not_applicable`, requiring `blockReason` on `unable_to_test`/`not_applicable`), **Intake-vs-QA Baseline Diff Engine** with Regression Hard Block, 3-tier `QC-1` / `QC-2` / `QC-3` sign-offs, Manager Exception waiver, Tamper seal & IP-water-resistance disclosure checklist, automatic QC invalidation on new `RepairAction`, and coded `Internal Rework` loop.
6. **`inventory` — Inventory, Donor Boards & Procurement**: Part Catalog & Fitment Matrix, append-only `StockMovement` ledger, concurrency-safe `StockReservation`, serialized `PartInstance` + Known-Good Test Jig registry (usage & retirement), Donor Board IC Cross-Compatibility graph (`icCrossMap` & kanibal pulls), Multi-branch transfers, Stock Opname audit, Suppliers & defect scorecards, Auto-PO + GRN inbound scan, Special-Order deposit rules, and `Vendor RMA` quarantine lifecycle.
7. **`tkms` — TKMS & SRO Ontology**: Full 68 bilingual `@en`/`@id` playbooks with category/L1-L4/channel/gate filters + detail modal, 35 SKOS Glossary search, interactive 10-edge Topology SVG (`TOPO-01`..`TOPO-10`), 8 `EOLState`s (SQL/SHACL `S2` aligned) + Diode/Quartet reference, Ticket-to-KB flywheel + Atomic Claims with Wilson trust scores, Cited RAG Bench Copilot with strict **Abstention** + golden eval badge, Link-First vs. Multimodal Ingestion toggle (`tkmsMode`), and live `VisitSnapshot` JSON-LD generator with Section 10 `allOf` validator.
8. **`channels` — Extended Channels & Customer Portal**: Interactive Mobile-Frame **Public Customer Portal** (live-synced to `TKT-2026-003` / selected ticket so approving a quote advances it in the shop!), simulated **WhatsApp / SMS / Email Outbox**, Mail-In (courier resi + unboxing video check), On-Site Dispatch (van stock + GPS/OTP), Trade-In & Refurbishment (80-pt check + Grade A/B/C + NIST SP 800-88 wipe cert), B2B Fleet & Insurance NET-30 batch portal, Loaner Device Custody (`LOAN-01` return gate), and L3/L4 Outsource tracker.
9. **`analytics` — Analytics, KPIs & Commissions**: Operational & Repair Quality KPIs (Median/P90 TAT excluding hold waits, First-Pass Yield, Escape/Bounce rate, Rework Pareto by cause code, Stock Turns), Gross Margin & `SHOP_DAMAGE` breakage breakdown, Technician Commission Calculator (tiered split + redo penalty), and Accounting Export simulator (`Jurnal`, `Accurate`, `QuickBooks`, `Xero`, `Coretax CSV`).
10. **`admin` — Admin, Audit & Policy Lab**: Contesting **Policy & Mode Switcher** (all 8 toggles with researcher attribution), Branch & RBAC Matrix + field-level cost/margin masking toggle, **Tamper-Evident Hash-Chain Audit Log** (with live integrity verifier), **Offline PWA Sync Queue Simulator** (queue offline ops, simulate reconnect & server-authoritative stock conflict), and **UU PDP No. 27/2022 DSR Erasure** (anonymizes PII while preserving statutory financial ledgers).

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
