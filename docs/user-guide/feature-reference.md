# Product Feature Reference

This reference catalogs the complete end-user surface of the Budi Repair Shop prototype: navigation routes, all 12 seeded accounts across 9 actor interfaces, all 10 workshop modules plus the standalone Customer Portal, lifecycle stages, inventory and quality codes, 5 audited approval workflows, 8 shop operating policies, and the pre-seeded Indonesian demo dataset. Use this document to look up exact screen labels, permissions, and system rules; for task instructions, see [How-To Guides](./how-to-guides.md).

## Navigation Shell & Routes

The application uses dual `?module=<id>` query-parameter and hash (`#/...`) routing and adapts its **Crisp Daylight** layout across desktop and mobile screens based on your signed-in role.

### Application Routes

| Route | Surface | Primary Audience |
| --- | --- | --- |
| `#/login` | Sign-In Form, 4 Starter Persona Cards, and Expandable **Explore All 12 Shop & Admin Roles** Accordion | All unauthenticated visitors |
| `#/portal` | Standalone mobile **Budi Repair Tracker** (Customer Portal) | `customer_portal` and Superadmin **View-As** |
| `#/ops` | **Operations Hub & Queue** (**Ops Hub**) | All staff except `procurement` |
| `#/intake` | **Intake & Layer 0.5 Triage** (**Intake**) | `superadmin`, `front_desk` (plus `owner` in **Solo Counter**) |
| `#/bench` | **Diagnosis & Bench Execution** (**Bench**) | `superadmin`, `lead_tech`, `tech_l1`–`tech_l4` (plus `owner` in **Solo Counter**) |
| `#/pos` | **Quoting, POS & Handover** (**Quoting & POS**) | `superadmin`, `owner`, `front_desk` |
| `#/qa` | **4-Valued QA / QC & Rework** (**QA / QC**) | `superadmin`, `lead_tech`, `tech_l1`–`tech_l4`, `qc_tester` (plus `owner` in **Solo Counter**) |
| `#/inventory` | **Inventory, Donors & Procurement** (**Inventory**) | `superadmin`, `owner`, `warehouse`, `procurement` |
| `#/tkms` | **TKMS & SRO Ontology** (**TKMS & SRO**) | `superadmin`, `lead_tech`, `tech_l1`–`tech_l4`, `qc_tester` (plus `owner` in **Solo Counter**) |
| `#/channels` | **Extended Channels & Portal** (**Channels**) | `superadmin`, `owner`, `front_desk` |
| `#/analytics` | **Analytics, KPIs & Commissions** (**Analytics**) | `superadmin`, `owner`, `lead_tech`, `procurement` |
| `#/admin` | **Admin & Shop Settings** (**Admin & Settings**) | `superadmin`, `owner` |

### Desktop vs. Mobile Layout Structure

On large screens (`1024px` wide or more), the workspace renders a clean single-row elevated topbar above a grouped role-scoped navigation sidebar and main content pane.

- **Superadmin View-As Strip** (visible only when signed in as `superadmin`): Displays **Superadmin Root Mode** or **Viewing As:** `<Role>`, a **View As Role** dropdown listing all 12 roles, and an **Exit View-As** button while impersonating. Every action performed during **View-As** records the simulated role consistently in the audit log.
- **Single-Row Sticky Topbar**: Displays the **Budi Repair Shop** brand mark, global quick search (`Ctrl/Cmd+K`) across active tickets/customers/IMEIs, **Branch** selector, active role badge, pending **Approvals** counter button (when approvals await your role), **EN** / **ID** language toggle, **Demo Tools** dropdown (containing confirmed **Reset Demo DB** for `owner`/`superadmin` and **Open DB Inspector** for `superadmin`), and **Sign Out**.
- **Desktop Navigation Sidebar**: Groups permitted modules under *Counter & Service*, *Workshop Floor*, *Stock & Reports*, and *Administration* alongside the active user profile.
- **Mobile Layout (below `1024px`)**: Replaces the navigation sidebar with a **Menu** button that opens a slide-over navigation drawer, paired with a sticky bottom tab bar displaying up to 5 role-prioritized module shortcuts.

## 9-Actor Role & Permission Matrix

The prototype seeds 12 user accounts mapped to 9 actor workspaces with Role-Based Access Control (RBAC), field-level financial masking, technician tier locks, and approval scopes; every seeded account uses the password `budi123`. On `#/login`, these **12 seeded demo accounts** appear as **4 starter persona cards** (with **Sari (Front Desk CS)** highlighted as **Recommended Start**) plus an expandable **Explore All 12 Shop & Admin Roles** directory grouped by role family.

| Display Name | Username | Role Code | Branches | Default Screen | Accessible Modules (Multi-Role) | Cost & Margin Visible | POS Discount Cap | Tech Tier | Approval & Sign-Off Powers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Superadmin Root** | `superadmin` | `superadmin` | All 3 | **Ops Hub** (`#/ops`) | All 10 modules | Yes | 100% | L4 | All commercial & technical approvals, QC-1/QC-2/QC-3, User account management (incl. Superadmin), SQLite Inspector, **View-As** |
| **Pak Hendra (Owner)** | `owner` | `owner` | All 3 | **Ops Hub** (`#/ops`) | `ops`, `pos`, `inventory`, `channels`, `analytics`, `admin` (all 10 in **Solo Counter**) | Yes | 100% | Oversight (L4 equiv. in Bench) | PO, Stock Opname, Warranty `Rp 0`, QA Exception, KB Claim, User account management (non-Superadmin) |
| **Sari (Front Desk CS)** | `cs_sari` | `front_desk` | `jkt-pusat`, `jkt-selatan` | **Intake** (`#/intake`) | `ops`, `intake`, `pos`, `channels` | No (`Rp ••••••`) | 15% of subtotal | None | Creates tickets, quotes, POS checkout, handover, warranty requests |
| **Arif (Lead Technician)** | `lead_arif` | `lead_tech` | All 3 | **Ops Hub** (`#/ops`) | `ops`, `bench`, `qa`, `tkms`, `analytics` | No (`Rp ••••••`) | Blocked (0%) | L4 | QA Exception, KB Claim, QC-1/QC-2/QC-3, ticket reassignment & escalation |
| **Citra (Tech L1)** | `tech_citra` | `tech_l1` | `jkt-selatan` | **Bench** (`#/bench`) | `ops`, `bench`, `qa`, `tkms` | No | Blocked (0%) | L1 | Software/triage, USB Power Delivery (USB-PD) & Panic/ADB telemetry, QC-1 self-check only |
| **Andi (Tech L2)** | `tech_andi` | `tech_l2` | `jkt-pusat` | **Bench** (`#/bench`) | `ops`, `bench`, `qa`, `tkms` | No | Blocked (0%) | L2 | L1 + modular hardware swap, Screw Map, calibration, QC-1 self-check only |
| **Budi (Tech L3 Microsolder)** | `tech_budi` | `tech_l3` | `jkt-pusat` | **Bench** (`#/bench`) | `ops`, `bench`, `qa`, `tkms` | No | Blocked (0%) | L3 | L1–L2 + 5-Stage Direct Current Power Supply (DCPS) cascade, Diode Mode (`redOnGround`), QC-1 only |
| **Budi Master (Tech L4)** | `tech_budi_l4` | `tech_l4` | `jkt-pusat`, `bdg-dago` | **Bench** (`#/bench`) | `ops`, `bench`, `qa`, `tkms` | No | Blocked (0%) | L4 | L1–L3 + Donor Integrated Circuit (IC) harvesting & master board recovery, QC-1 only |
| **Nadia (QC / Tester)** | `qc_nadia` | `qc_tester` | `jkt-pusat`, `jkt-selatan` | **QA / QC** (`#/qa`) | `qa`, `ops`, `tkms` | No | Blocked (0%) | None | Independent QC-2 sign-off, coded Internal Rework rejection, **Request QA Exception** (cannot sign QC-1 or waive regressions) |
| **Agus (Warehouse)** | `gudang_agus` | `warehouse` | All 3 | **Inventory** (`#/inventory`) | `inventory`, `ops` | No (`Rp ••••••`) | Blocked (0%) | None | Physical stock, serials, reservations, transfers, Stock Opname submission, Goods Receipt Note (GRN), Donor Boards & Test Jigs |
| **Maya (Procurement)** | `proc_maya` | `procurement` | All 3 | **Inventory** (`#/inventory`) | `inventory`, `analytics` | Yes | Blocked (0%) | None | Suppliers & scorecards, Purchase Orders (POs), special-order deposits, Vendor Return Merchandise Authorization (RMA) |
| **Dimas Wijaya (Customer)** | `customer_dimas` | `customer_portal` | `jkt-pusat` | **Customer Portal** (`#/portal`) | Standalone portal only | No | N/A | None | Track repair timeline, approve/decline quotes, simulate Quick Response Code Indonesian Standard (QRIS) payment, send WhatsApp reply |

## Complete 10-Module & Customer Portal Reference

Each module registers automatically into the shell and exposes focused sub-tabs, filters, status badges, and actions tailored to its operational domain.

### 1. Operations Hub & Queue (`#/ops`)

Displays shop-wide ticket flow, Service-Level Agreement (SLA) timers, pending approvals for your role, and quick jumps into module workspaces.

- **Views**: **Kanban** (9 lifecycle stage columns with horizontal mobile stage pills), **List** (compact table), and **Workload** (grouped by assigned technician).
- **Filters & Controls**: Search bar (Ticket ID, International Mobile Equipment Identity (IMEI), customer, phone, device), **Filter Branch**, **Filter Stage**, **Filter Skill Tier**, **Overdue Only**, and **Show Archived** (`<n>`).
- **KPI Strip**: Clickable branch-scoped `StatCard` metrics (**Active Tickets**, **Active Safety Holds**, **SLA Auto-Paused**, and **Overdue Aging**) plus **+ New Walk-In** CTA.
- **Ticket Card Badges, Drawer & Actions**: Badges for **Safety Hold**, **Activation Lock / LOCK_HOLD**, **SLA Auto-Pause**, **Urgent Walk-In**, **Overdue**, and **Archived**. Clicking a ticket opens the **Slide-Over Ticket Detail Drawer** (with persisted urgent walk-in toggle and quick module jumps), alongside inline stage transitions, **Edit**, **Reassign**, and **Archive / Void**.
- **Contextual Panels**: **Solo-Counter Unified View** cockpit (when `shopMode` is `solo_counter`) and **Pending Approvals Queue** with humanized kind labels (for `lead_tech`, `owner`, and `superadmin`).

### 2. Intake & Layer 0.5 Triage (`#/intake`)

Handles walk-in check-in through a 5-step guided wizard, custody evidence capture, consent recording, and safety-gated triage under Smartphone Repair Ontology (SRO) v2.1.0.

- **Header Controls**: **Select Ticket for Triage**, **Edit Customer / Device Info**, and two tabs: **Walk-In Intake & Custody** and **Layer 0.5 Triage (T01–T08)**.
- **Walk-In Intake & Custody Tab (5-Step Wizard)**:
  - **Step 1 · Customer & Device Details**: Clean empty defaults for customer name, phone/WhatsApp, brand, model, 15-digit Luhn IMEI validation (**Luhn Valid** / **Invalid Luhn**), **IMEI_UNVERIFIED (Dead phone)** bypass, **Check GSMA / Kemenperin** simulation, and duplicate-IMEI warranty warning.
  - **Step 2 · Safety Screening & Reported Problem**: **Liquid (T01)** / **Swollen Batt (T02)** hazard toggles, free-text search, 6 Indonesian quick-symptom chips, SKOS glossary matches, and SRO playbook selection with P50–P90 non-binding estimate.
  - **Step 3 · Physical Condition & Quick Check**: Keyboard-accessible interactive 2D cosmetic wireframe (`Clean` -> `Scratch` -> `Crack` -> `Dent` -> `Missing Screw`), **LCI Triggered (Red)** checkbox, 6 photo slots, 4 accessory checkboxes, and **15-Point Adaptive Pre-Repair Checklist** (**Bootable** vs **Dead / Locked**).
  - **Step 4 · Screen Unlock & Customer Consent**: Backup, wipe-risk, liquid-waiver, ownership-verified, and stolen-check checkboxes (unchecked by default); **DeviceAccess** panel honoring `passcodePolicy`; **Customer E-Signature**.
  - **Step 5 · Review & Generate Claim Slip**: Full summary review + **Create Walk-In Ticket & Generate QR Slip** generating **Custody & Triple QR Claim Slip Preview** (Thermal 58mm, electrostatic-safe (ESD) bin, SIM-tray tag) while persisting all captured fields.
- **Layer 0.5 Triage (T01–T08) Tab**: Selected ticket summary, **SafetyHold: T03 Power-On / Charging Hard-Locked** banner with **Mitigate SafetyHold & Log B3 Hazmat**, **KB-C10-02 Ownership & Stolen-Check Gate (LOCK_HOLD)** card with **Verify Ownership & Unlock Gate**, and all 8 SRO triage step cards (`T01`–`T08`) with **YES** / **NO** controls and routing notes.

### 3. Diagnosis & Bench Execution (`#/bench`)

Provides skill-tiered diagnostic telemetry, Bayesian hypothesis tracking, Standard Operating Procedure (SOP) execution, and board-level recovery tools.

- **Header & Persistent Elements**: Compact 1-line **Technician Skill Tier** bar (with collapsible Skill Matrix toggle and **Request Escalation / Lead Review**), **Select bench ticket**, **10" Tablet Split-View** toggle, Draft Quote / Send to QA quick handoffs, and Reference Sidebar (**SRO KB Guide**, keyboard-accessible **Interactive SVG Screw Map** `S1`–`S5`, and **Diode Mode Reference**).
- **Hypothesis & Telemetry Tab**: Safety banners (`KB-C04-02` capped voltage injection, `KB-C12-03` Cryptographic Quartet), live `setInterval`-driven **Diagnosis Timebox** (30-minute timer with **80% Timebox Warning** at 24+ min) and **NFF Soak Timer** (1-second interval, Start/Pause/Reset, auto-reset on ticket switch), **Bayesian Fault Probabilities** with Shannon entropy (`H` bits), **VoI-Ranked TestCatalog** (L3+ locked for L1/L2), **5-Stage DCPS Boot Cascade & USB-PD Ammeter** (L3+ locked for L1/L2), **Diode Mode (redOnGround) & Telemetry Log** with **Log Telemetry Reading** sheet (L3+ locked for L1/L2), **Donor IC Harvesting & Master Board Recovery** (L4 locked for L1–L3), and **panic-full / adb Log Parser (PII-Scrubbed)**.
- **Preflight & Bench Execution Tab**: **HEAT GUN PROHIBITED — KB-C02-02 (Swollen Li-ion)** banner when applicable, **Prior QualityCheck Items Invalidated** banner, **Preflight Hard Gate** (4 checks + **Confirm Preflight Gate**), **Step-Gated SOP Checklist**, **Bench Milestone Photos** (**Disassembly**, **Mid-Repair**, **Post-Seal**), **Part Serial Swap & Calibration** (L2+ locked for L1; explicit Affected SKU selector, **Record Repair Action**, **Log Repair Action** sheet, and **True Tone** / **Repair Assistant** / **BMS** calibration), and confirmed **Mid-Repair Exception Actions** (**Flag Part DOA → Vendor RMA** and **Log Shop Damage → Breakage Ledger**).

### 4. Quoting, POS & Handover (`#/pos`)

Manages Beyond Economical Repair (BER) screening, multi-tier or single quotations, 3-step checkout and masked OTP handover, shift cash counts, 2-step warranty claims, and uncollected device aging.

- **Header Controls**: Dynamic **Select Ticket** dropdown (all non-archived tickets), **End-of-Shift Cash Count** `SlideOverDrawer` trigger, and 4 sub-tabs.
- **1. Quotes & Repair Value**: Repair feasibility alert (`> 65%` triggers **Repair Exceeds 65% of Device Value** and **Offer Trade-In / Refurbish**), **Pre-Approved Cost Ceiling** checker, **Include Secondary Fault (+Rp 250.000)** toggle, **Quote Summary Preview**, **Create / Revise Quote**, unified **Decline Quote** modal (reason + diagnostic fee), **Delete Quote**, **Multi-Tier Quote** cards or **Single Itemized Quotation Builder** (per `pricingPolicy`), and **Mid-Repair Photo Re-Consent** (**Send Re-Consent (v+1)**).
- **2. Checkout & Handover (3-Step Wizard)**:
  - **Step 1 · Bill & Add-Ons**: Active ticket repair line, add/remove retail accessories (**Ceramic Tempered Glass**, **20W USB-C PD Fast Charger**, **MagSafe Shockproof Case**), permissioned **Discount (IDR)** and **Deposit / Credit Applied (IDR)**, PPN 11% tax breakdown.
  - **Step 2 · Split Payment & Receipt**: **Split Payment Methods** (**Cash**, **QRIS**, **Bank Transfer**, **Midtrans / Xendit Link**, plus **50% Cash + 50% QRIS** and **Full Cash** presets), **Process Split Checkout**, **Thermal Receipt (80mm)** modal, and **Formal Invoice PDF** modal.
  - **Step 3 · Handover & Warranty**: 4 unchecked-by-default **Customer Co-Test Confirmation** checkboxes, **DeviceAccess Passcode Vault** status (**Stored** vs **Purged / Cleared**), masked **Handover OTP** (**Show OTP** reveal toggle + input) and **Complete Handover**, and **Digital Warranty Card** (**PREVIEW** vs **ISSUED / ACTIVE** with IP67/IP68 non-recertification notice).
- **3. Warranty Claims**: 2-step **Open Linked Warranty Return (Rp 0)** wizard and **Rp 0 Warranty Coverage Approvals** (**Review Rp 0 Warranty** for Owner/Superadmin).
- **4. Uncollected Devices**: Aging table across all tickets with collapsible simulation controls (**Live Age**, **+35d Sim**, **+65d Sim**, **+95d Sim**), aging buckets (`<30d`, `>30d`, `>60d`, `>90d`), and **Send Notice** WhatsApp reminder trigger.

### 5. 4-Valued QA / QC & Rework (`#/qa`)

Enforces Intake-vs-QA baseline comparison, mandatory block reasons, non-spoofable Four-Eyes sign-off separation, calibration gates, and coded rework routing through a 3-step guided wizard.

- **Header Controls**: **Select QA Ticket** dropdown and **Jump to TKT-2026-006 (QA)** button.
- **Step 1 · 4-Valued Functional Inspection**: **Four-Eyes Authority** banner, **REGRESSION HARD BLOCK** alert listing every `intake: pass -> qa: fail` item, and **Intake-vs-QA Baseline Diff & 4-Valued QC Matrix** with 4 touch outcome buttons (**Pass**, **Fail**, **Unable to Test**, **Not Applicable**) and inline mandatory `blockReason` prompt.
- **Step 2 · Issue Disposition & OEM Calibration**: **Coded Internal Rework** form (**Coded Root Cause**, **Bench Rework Instructions**, **Send to Internal Rework**), **Request QA Exception** (`qc_tester`), **Pending QA Exception Approval** card (**Review & Decide Exception** for `lead_tech`/`owner`/`superadmin`), direct exception waiver (**Approve Exception & Release (QC-2)**), and **requiresCalibration** / **Verify Calibration** gate.
- **Step 3 · Seal, Disclosures & Final Sign-Off**: Persisted checkboxes for **LCI sticker inspected & intact post-repair**, **Tamper-Evident Warranty Seal** input, **Mandatory IP water-resistance non-recertification disclosure acknowledged**, and **Non-OEM / aftermarket part disclosure**; non-spoofable signed-in approver identity with **Sign Off QC-1**, **Sign Off QC-2**, and **Sign Off QC-3** controls.

### 6. Inventory, Donors & Procurement (`#/inventory`)

Separates physical Warehouse stock control from commercial Procurement while giving Owner and Superadmin unified oversight and approval controls.

- **Header & Banners**: Header **Active Ticket Context** selector, role-tailored workspace banner (**Warehouse**, **Procurement**, or **Owner / Oversight**), stock mode badge (**Serialized PartInstance** or **Batch SKU Mode**), **Low Stock Alerts** badge, **Stock Opname** button, and **Pending PO & Stock Opname Approvals** panel (Owner/Superadmin).
- **Stock, Fitment & Ledger Tab** (default for Warehouse/Owner/Superadmin): **Part Catalog & Fitment Matrix** (`available = onHand - reserved`, search, category/grade filters, **Add SKU**, **Reserve**, **Edit** including editable **Compatible Models**, **Archive**; unit cost and margin hidden for `warehouse`), **Serialized PartInstances** table (hidden cleanly with an `InlineAlert` when `batch_sku` mode is active), **Multi-Branch Stock Transfer** form, **Stock Opname Variance Records**, and filterable **Immutable Stock Movement Ledger** (with `EmptyState` when empty).
- **Donor Boards (Kanibal) & Test Jigs Tab**: Donor boards (`DONOR-IP13P-01`, `DONOR-S22U-01`) with IC cross-map and one-click harvest action, plus **Known-Good Test Jigs** (`JIG-IP13-DISP`, `JIG-USBC-PD`) with a cycle counter showing uses out of the maximum cycle limit and retirement indicator.
- **Suppliers, PO/GRN & Vendor RMA Tab** (default for Procurement): **Suppliers & Defect Scorecards** (**Add Supplier**, **Edit**, **Archive**), **Purchase Orders & Special-Order Deposits** honoring `specialOrderDeposit` (`100%`, `50%`, or `0%`) with **Edit**, **Cancel**, and confirmed **Receive GRN**, and **Vendor RMA Quarantine Tracker** (**Create Vendor RMA** and status advancement across `Pending_Return`, `Shipped`, `Credited`, `Replaced`).

### 7. TKMS & SRO Ontology Hub (`#/tkms`)

Serves as the shop's canonical repair knowledge base, bilingual glossary, fault-topology visualizer, atomic claims flywheel, Retrieval-Augmented Generation (RAG) copilot, and JSON-LD compliance validator.

- **Header Controls**: `SRO v2.1.0` badge, active `tkmsMode` badge, and role-gated **Ontologist Dev-Mode** toggle (visible to `owner`, `lead_tech`, `superadmin`).
- **Playbooks (68) Tab**: Search input, filters for skill level (`L1_BASIC`–`L4_MASTER_BOARD_DATA`), service channel, OS scope, compliance gates, and 14 category pills (`C01`–`C14`), opening into an inline **Master-Detail Playbook Reader** (`← Back to Playbooks`) with root causes, remediation steps, and clickable related KB links.
- **SKOS Glossary (35) Tab**: Bilingual searchable index of all 35 SKOS repair terms (`GLOS-01`–`GLOS-35`) with Indonesian synonyms and mapped SRO IRIs.
- **Topology SVG & EOL / Quartet Tab** (role-gated to `owner`, `lead_tech`, `superadmin`): Keyboard-accessible Scalable Vector Graphics (SVG) graph of 10 acyclic fault-topology edges (`TOPO-01`–`TOPO-10`), 8 End of Life (EOL) jurisdiction cards, Diode Mode reference baselines, and the 4-part Cryptographic Quartet table.
- **Claims Flywheel & RAG Copilot Tab**: **Pending KB Claim Approvals** (Lead Tech/Owner/Superadmin), **Promote Active Ticket to KB Claim** builder with ticket selector and scope tuple, Wilson trust-scored claims list (`T1 Verified`, `T2 Field-Proven`, `T3 Provisional`, `T-INT Draft`) with **Edit** and role-gated **Delete**, and **Cited RAG Bench Copilot** displaying cited playbooks and matched claims (`matchedClaims`) with strict abstention and **Zero-Hit Backlog**.
- **Ingestion & VisitSnapshot JSON-LD Tab** (role-gated to `owner`, `lead_tech`, `superadmin`): Live `tkmsMode` switcher and **Live VisitSnapshot JSON-LD & Section 10 Validator** evaluating `KB-C02-02`, `KB-C05-02b`, and `KB-C10-02` with interactive override checkboxes and live `pii_redacted: true` JSON-LD preview.

### 8. Extended Channels & Portal (`#/channels`)

Supports multi-channel repair intake, customer notification outbox, mail-in logistics, on-site dispatch, certified trade-in wiping, B2B fleet batches, loaners, and L3/L4 outsourcing.

- **Header Controls**: **Comms Policy** badge, **Show Archived** toggle, and **New Channel Order** slide-up form button (with constrained per-type status selectors and full metadata inputs).
- **Customer Portal & Outbox Tab**: Embedded mobile **Customer Portal Preview** alongside the **Omnichannel Notification Composer** and **Notification Outbox Log** honoring `commsChannel`.
- **Mail-In Repair / On-Site Dispatch / Trade-In & Refurb / B2B Fleet & Insurance / Loaner & L3/L4 Outsource Tabs**: Per-order isolated checklists, humanized channel status buttons (`CHANNEL_STATUS_LABELS`), **NIST SP 800-88 Wipe Certificate** modal (**Preview Certificate**), **NET-30 PDF Preview** evidence pack modal, **Loaner Return Gate**, and **Edit** / **Archive** forms.

### 9. Analytics, KPIs & Commissions (`#/analytics`)

Computes live operational quality metrics, rework Pareto charts, financial margins, technician commission payouts, and Indonesian accounting/tax CSV exports across three tabs with global **Branch** and **Date Range** (`All Time`, `Last 30 Days`, `Last 7 Days`) filters.

- **Visibility Indicator**: Displays **Full Financial Visibility** for `superadmin`, `owner`, `procurement` (and in **Solo Counter** mode) or **Cost & Margin Masked** (`Rp ••••••`) for `lead_tech` and other non-financial roles across all tabs and CSV previews.
- **Overview Tab**: Balanced 4-card Operational KPI `StatCard` row (**Turnaround Time (TAT)**, **First-Pass Yield (FPY)**, **Warranty / Escape Rate**, **Quote Conversion**), **Rework Pareto by Cause Code**, and **Financial Margin, SHOP_DAMAGE & Stock Efficiency** panels.
- **Commissions Tab**: Dynamic technician roster from store users, toggle between **Tiered Profit-Split** (+5% bonus when completed jobs ≥ 2 and redo count = 0) and **Flat Rate**, configurable split percentage and redo penalty (IDR), and **Total Commission Pool**.
- **Tax & Accounting Export Tab**: Format selector for **Jurnal.id**, **Accurate**, Indonesian tax authority (**DJP Coretax / e-Faktur CSV**, honoring UU PDP redaction as `REDACTED-UU-PDP`), **QuickBooks**, and **Xero**, with formatted preview table + **Raw CSV Text** toggle, **Copy CSV**, and **Download CSV**.

### 10. Admin & Shop Settings (`#/admin`)

Organizes governance into five focused tabs separating daily decisions, shop configuration, team access, legal compliance, and Superadmin diagnostics.

- **Approvals Tab** (default): **Approvals Queue** defaulting to **Pending** (plus **Approved**, **Rejected**, **All** filters) with humanized kind badges (`APPROVAL_KIND_LABELS`) and **Review & Decide** modal.
- **Shop Settings Tab**: **Shop Operating Policies** with plain-language toggle cards for all 8 shop policies (no internal researcher codes).
- **Users & Branches Tab**: Responsive staff directory with search/role filter, **Add User** / **Edit** sheets (with password show/hide toggle and minimum-1-branch guard hint), **Activate** / **Deactivate** confirmation modal (`USR-SUPER` is **Protected**), **Shop Branches (3 Locations)** switcher, **Cost/Margin Masking Preview**, and **Role Access & Privacy Matrix (All 12 Roles)**.
- **Compliance & Audit Tab**: **Tamper-Evident Hash-Chain Audit Log** (FIPS 180-4 SHA-256 with **Verify Hash Chain** check) and **UU PDP No. 27/2022 DSR Erasure** (Customer PII projection + confirmation modal listing retained statutory tickets and invoice totals + mandatory DSR reference).
- **System Diagnostics Tab** (`superadmin` only — completely hidden from `owner` and all other roles): **Offline PWA Sync Queue Simulator** (**Simulated: ONLINE / OFFLINE**, presets, **Sync Queue**) and **SQLite WASM DB Inspector** (**Export .sqlite**, confirmed **Import .sqlite** with legacy 24-table compatibility, confirmed **Reset Demo DB**, clickable 27-table row counts, sample queries, and **Read-Only SQL Query Runner**).

### Standalone Customer Portal (`#/portal`)

Provides a mobile-first consumer tracker (`Budi Repair Tracker`) with no workshop top bar and navigation menus.

- **Header**: **Budi Repair Tracker**, customer display name, **EN** / **ID** language toggle, **Sign Out**, and **Exit View-As** strip when previewed by `superadmin`.
- **Sections**: **Your Repair Ticket** selector (scopes to the signed-in customer's linked tickets such as `TKT-2026-003` for `customer_dimas`, or lists all non-archived tickets when previewed via Superadmin **View-As**; switching tickets resets the e-signature, decline form, and quotation selection), **Safety Hold Active** / **Ownership / Lock Hold** notice when active, 7-step **Live Repair Timeline**, **Quotation** `v<n>` option selector with e-signature input and **Approve Quote** / **Decline** (**Confirm Decline**), **Payment & Digital Warranty** card with handover OTP badge and **Simulate QRIS Payment**, and **WhatsApp Updates** thread with **Send** reply box.

## Ticket Lifecycle Stages & SLA Rules

Every repair ticket progresses through 9 defined lifecycle stages with automatic SLA pause and overdue rules enforced in **Ops Hub** (`#/ops`).

| Order | Stage Code | English Label | Bahasa Indonesia Label | SLA Auto-Paused? | Typical Transition Rule |
| --- | --- | --- | --- | --- | --- |
| 1 | `intake` | **Intake** | **Penerimaan** | No (unless flagged) | Entry stage for newly logged devices |
| 2 | `triage_hold` | **Safety / Hold** | **Triase / Tahan** | **Yes (Auto-Paused)** | Blocked from advancing while **Safety Hold** or **LOCK_HOLD** is active in **Hard Gates** mode |
| 3 | `diagnosis` | **Diagnosis** | **Diagnosis** | No | Technician runs telemetry and builds quotation |
| 4 | `awaiting_approval` | **Awaiting Approval** | **Menunggu Persetujuan** | **Yes (Auto-Paused)** | Waiting for customer tier selection and e-signature |
| 5 | `awaiting_parts` | **Awaiting Parts** | **Menunggu Suku Cadang** | **Yes (Auto-Paused)** | Waiting for reserved stock or PO inbound GRN |
| 6 | `in_repair` | **In Repair** | **Dalam Perbaikan** | No | Active bench execution, calibration, or Internal Rework |
| 7 | `qa_qc` | **QA / QC** | **Uji Kualitas (QC)** | No | 4-valued QC diff engine; blocked until hazardous waste (B3) disposal is logged on swollen batteries |
| 8 | `ready_for_pickup` | **Ready for Pickup** | **Siap Diambil** | Paused on seeded ready tickets | Blocked by **REGRESSION HARD BLOCK** unless a Manager/Lead Tech exception waiver exists |
| 9 | `closed` | **Closed** | **Selesai** | Stopped | Closed via verified OTP handover (auto-purges passcode token) or **Archive / Void** |

**Overdue SLA Rule**: Any non-archived, non-closed ticket whose SLA is not auto-paused and whose elapsed active time reaches `120 minutes` (`2 hours`) or more displays the **Overdue** (**Lewat SLA**) badge and matches the **Overdue Only** filter in **Ops Hub**.

## Part Grades, Stock Movements, Rework Codes, QA Outcomes & EOL States

The prototype uses standardized, immutable domain vocabularies across Inventory, Bench, QA, and TKMS.

### 5 Part Grades (`PartGrade`)

| Code | English Label | Bahasa Indonesia Label |
| --- | --- | --- |
| `oem_new` | **Genuine OEM** | **OEM Asli Baru** |
| `oem_pull` | **OEM Pulled** | **OEM Cabutan** |
| `oem_refurbished` | **Refurbished OEM** | **OEM Rekondisi** |
| `aftermarket_high` | **Aftermarket High** | **Aftermarket Tinggi** |
| `aftermarket_std` | **Aftermarket Standard** | **Aftermarket Standar** |

### 9 Stock Movement Types (`StockMovementType`)

| Type | Triggering Operation |
| --- | --- |
| `RECEIPT` | Inbound GRN receipt from a Purchase Order |
| `RESERVE` | Stock reservation allocated to an active ticket |
| `CONSUME` | Part consumed/installed during bench repair |
| `RELEASE` | Reserved stock returned to available pool |
| `RETURN` | Defective part quarantined for Dead on Arrival (DOA) Vendor RMA |
| `TRANSFER` | Inter-branch stock transfer between two locations |
| `ADJUST` | Owner-approved Stock Opname variance adjustment |
| `SCRAP` | Written-off unusable component |
| `SHOP_DAMAGE` | Technician bench breakage logged to internal loss ledger (never billed to customer) |

### 5 Rework Cause Codes (`ReworkCauseCode`)

| Code | English Description | Bahasa Indonesia Description |
| --- | --- | --- |
| `PART_DEFECT` | Defective Part / DOA | Suku Cadang Cacat / DOA |
| `WORKMANSHIP` | Assembly / Soldering | Pengerjaan / Solder |
| `MISDIAGNOSIS` | Root Cause Missed | Salah Diagnosis |
| `NEW_DAMAGE` | Bench / Handling Damage | Kerusakan Baru |
| `SOFTWARE_OS` | Firmware / Calibration | Firmware / Kalibrasi |

### 4 QA Checkpoint Outcomes (`TestOutcome`)

| Outcome | English Label | Bahasa Indonesia Label | Mandatory `blockReason`? |
| --- | --- | --- | --- |
| `pass` | **Pass** | **Lulus** | No |
| `fail` | **Fail** | **Gagal** | No (triggers **REGRESSION HARD BLOCK** if intake baseline was `pass`) |
| `unable_to_test` | **Unable to Test** | **Tidak Dapat Diuji** | **Yes** (written explanation required) |
| `not_applicable` | **Not Applicable** | **Tidak Berlaku** | **Yes** (written explanation required) |

### 8 End-of-Life States (`EOLStateType`)

| State | Declaring Authority | Definition |
| --- | --- | --- |
| `TechnicalDeath` | Technician / RepairShop | Physically unrepairable PCB delamination or cracked SoC die |
| `ClinicalDeath` | DiagnosticTool / Technician | Vital metric breach (such as battery health below 80% or swollen cell) |
| `EconomicDeath` | RepairShop / Insurer | Beyond Economical Repair (repair quote exceeds 65% of market value) |
| `LegalDeath` | Carrier / Regulator / Manufacturer | Blacklisted IMEI, stolen device, or unverified Activation Lock / FRP |
| `CorporateDeath` | Manufacturer | Vintage/obsolete OEM device with retired spare parts or signing servers |
| `SocialDeath` | AppDeveloper | Device OS below minimum API required by banking or messaging apps |
| `EcologicalDeath` | Recycler | End-of-life material disposal and B3 hazardous battery routing |
| `Hibernation` | User | Uncollected device exceeding 90 days after pickup notice |

## 5 Audited Approval Workflows

All commercial and technical exceptions pass through role-scoped approval requests that append `APPROVAL_GRANTED` or `APPROVAL_REJECTED` entries to the tamper-evident audit chain (rejection always requires a written reason).

| Request Kind | Trigger / Requester | Authorized Approvers | Effect When Approved | Effect When Rejected |
| --- | --- | --- | --- | --- |
| `purchase_order` | Flagship or high-value PO submitted by `procurement` | `owner`, `superadmin` | PO status confirmed as `ordered` for supplier dispatch and GRN receipt | PO status reverted to `draft` with recorded rejection reason |
| `stock_opname` | Physical count variance submitted via **Stock Opname** by `warehouse` | `owner`, `superadmin` | Branch `onHand` updated to `countedQty` and `ADJUST` movement appended to ledger | Opname marked `rejected`; system on-hand quantity remains unchanged |
| `qa_exception` | Pre-existing defect waiver requested by `qc_tester` in **QA / QC** | `lead_tech`, `owner`, `superadmin` | Ticket released to `ready_for_pickup` with `qc2By` and `managerExceptionNote` recorded | Ticket returned to `in_repair` for corrective bench work |
| `warranty_claim` | Linked `Rp 0` warranty return opened by `front_desk` in **Quoting & POS** | `owner`, `superadmin` | Warranty coverage status set to `approved` in audit trail | Warranty coverage marked `rejected` with mandatory reason |
| `kb_claim` | Field repair finding promoted to KB by technicians (`tech_l1`–`tech_l4`) | `lead_tech`, `owner`, `superadmin` | Atomic `KbClaim` marked `approved` for shop SOP inclusion | Atomic `KbClaim` marked `rejected` with mandatory reason |

*(Note: The domain model also defines `quotation` for customer-side quote approval handled directly via `#/portal` or `#/pos`.)*

## 8 Shop Operating Policies

**Admin & Settings** (`#/admin`) -> **Shop Settings** exposes 8 live toggles representing key operational rules for different repair shop setups; changing any toggle immediately updates behavior across modules and records a `POLICY_UPDATE` audit entry.

| # | Policy Key | UI Options | Default Value | Live Behavioral Impact Across Modules |
| --- | --- | --- | --- | --- |
| 1 | `shopMode` | **Multi-Role Branch**, **Solo Counter** | `multi_role_branch` | **Solo Counter** unlocks all 10 modules for `owner`/`superadmin`, reveals **Solo-Counter Unified View** in **Ops Hub**, unmasks costs/margins, enables 100% POS discount authority, and clears Role View Notices. |
| 2 | `passcodePolicy` | **Repair Mode Only**, **Owner-Only Vault**, **Assigned-Tech Vault** | `repair_mode_only` | **Repair Mode Only** hides passcode collection in **Intake**; **Owner-Only Vault** masks and disables the passcode input for non-owners; **Assigned-Tech Vault** unlocks vault input for assigned staff. |
| 3 | `workflowEnforcement` | **Hard Gates**, **Flexible Kanban** | `hard_gates` | **Hard Gates** blocks stage moves on `SafetyHold`, `LOCK_HOLD`, missing B3 hazmat log, QA regression, unverified calibration, and incomplete Preflight; **Flexible Kanban** allows unrestricted stage movement and bypasses those blocks. |
| 4 | `stockMode` | **Serialized PartInstance**, **Batch SKU** | `serialized_part_instance` | Switches **Inventory** badge and controls between individual serialized part tracking (serial code + pairing status) and aggregate SKU batch quantities (hiding serialized PartInstances in `batch_sku` mode). |
| 5 | `tkmsMode` | **Link-First Safe References**, **Structured Assist Capture** | `link_first_ip_safe` | Switches **TKMS & SRO** ingestion tab between timestamped external links and licensed schematic launchers versus the simulated structured extraction pipeline. |
| 6 | `commsChannel` | **WhatsApp First**, **SMS / Email First**, **Manual Receipt** | `whatsapp_first` | Sets the default notification channel and message template in **Channels** Outbox and mid-repair re-consent notices. |
| 7 | `pricingPolicy` | **Multi-Tier Quote**, **Single Itemized** | `multi_tier_quote` | Switches **Quoting & POS** Tab 1 between side-by-side multi-grade tier cards and the **Single Itemized Quotation Builder**. |
| 8 | `specialOrderDeposit` | **100% Upfront**, **50% Partial**, **No Deposit** | `partial_50` | Calculates the automatic supplier deposit (`100%`, `50%`, or `0%`) when creating new Purchase Orders in **Inventory**. |

## Pre-Seeded Demo Data Summary

Fresh sessions (and **Reset Demo DB**) load a deterministic Indonesian multi-branch repair dataset into browser storage and the 27-table SQLite WebAssembly (WASM) database.

### 3 Branches

| Branch ID | Branch Name | City | Capability Tier |
| --- | --- | --- | --- |
| `jkt-pusat` | **Jakarta Pusat — Flagship** | Jakarta Pusat | L1–L4 Flagship + Microsoldering Lab |
| `jkt-selatan` | **Jakarta Selatan — Express** | Jakarta Selatan | L1–L2 Express Counter |
| `bdg-dago` | **Bandung — Dago Hub** | Bandung | L1–L3 Regional Hub |

### 9 Pre-Seeded Repair Tickets

| Ticket ID | Branch | Customer | Device | Stage | Primary KB & Skill | Key Scenario / Gate |
| --- | --- | --- | --- | --- | --- | --- |
| `TKT-2026-001` | `jkt-pusat` | Raka Pratama | Samsung Galaxy A54 5G | `triage_hold` | `KB-C02-02` (`L2`) | Swollen Li-ion **Safety Hold**, `T03` locked, B3 hazmat pending |
| `TKT-2026-002` | `jkt-pusat` | Siti Nurhaliza | Apple iPhone 13 Pro | `diagnosis` | `KB-C04-02` (`L4`) | Liquid ingress, `VDD_MAIN` `0.002V` short, `DONOR-IP13P-01` Power Management IC (PMIC) |
| `TKT-2026-003` | `jkt-pusat` | Dimas Wijaya | Apple iPhone 14 Pro Max | `awaiting_approval` | `KB-C01-01` (`L2`) | 3-tier quote (`Rp 4.8M` / `Rp 3.2M` / `Rp 1.85M`), linked to `customer_dimas` |
| `TKT-2026-004` | `jkt-selatan` | Fajar Nugroho | Xiaomi Redmi Note 13 Pro | `triage_hold` | `KB-C10-02` (`L1`) | Google FRP **LOCK_HOLD**, `LegalDeath`, ownership & stolen check |
| `TKT-2026-005` | `jkt-pusat` | Nadia Kusuma | Apple iPhone 13 | `in_repair` | `KB-C01-02` (`L2`) | Active bench swap (`PI-IP13-OLED-01`), calibration pending, `LOAN-01` out |
| `TKT-2026-006` | `bdg-dago` | Hendro Gunawan | Samsung Galaxy S23 Ultra | `qa_qc` | `KB-C03-01` (`L2`) | **REGRESSION HARD BLOCK** (`mic: pass -> fail`), `APR-2026-003` pending |
| `TKT-2026-007` | `jkt-pusat` | Taufik Hidayat | POCO F5 | `ready_for_pickup` | `KB-C02-01` (`L2`) | `Rp 500.000` POS checkout, OTP `4829`, vault token `AES256-VAULT-7C11` |
| `TKT-2026-008` | `jkt-pusat` | Ayu Lestari | Samsung Galaxy A52s 5G | `in_repair` | `KB-C01-02` (`L2`) | Linked `Rp 0` warranty return (`priorTicketId: TKT-2026-000`), `APR-2026-004` |
| `TKT-2026-009` | `jkt-pusat` | Bambang Pamungkas | Apple iPhone X | `awaiting_approval` | `KB-C04-03` (`L3`) | **EconomicDeath (BER)** (`75% > 65%` threshold), Trade-In conversion |

### 5 Stock SKUs & 2 Suppliers

- **SKUs**: `SKU-IP14PM-OLED-OEM` (`Rp 3.600.000` cost / `Rp 4.200.000` retail), `SKU-IP13-OLED` (`Rp 1.650.000` / `Rp 1.950.000`), `SKU-A54-BAT` (`Rp 280.000` / `Rp 450.000`), `SKU-S23U-SUB` (`Rp 380.000` / `Rp 550.000`), and `SKU-POCOF5-BAT` (`Rp 220.000` / `Rp 350.000`), accompanied by 3 serialized `PartInstance` records (`PI-IP13-OLED-01`, `PI-IP13-OLED-02`, `PI-IP14PM-01`), 2 donor boards, 2 test jigs, 1 PO (`PO-2026-041`), 1 Stock Opname (`OPN-2026-001`), and 1 Vendor RMA (`RMA-2026-011`).
- **Suppliers**: `SUP-JKT-01` (**PT Nusantara Sparepartindo (Roxy Mas)**, Jakarta, 1d lead time, 2.1% defect rate, 4.8 rating) and `SUP-SBY-02` (**CV Mitra Komponen Seluler**, Surabaya, 3d lead time, 4.4% defect rate, 4.3 rating).

### 6 Extended Channel Orders & 5 Pending Approvals

- **Channel Orders**: `CHN-MAIL-01` (Mail-In Vivo X100 Pro, JNE YES), `CHN-ONSITE-01` (On-Site Van iPhone 15 Battery, SCBD), `CHN-REFURB-01` (Trade-In iPhone 12 Pro Grade B, NIST wipe certified), `CHN-B2B-01` (12x Samsung A15 fleet batch, NET-30), `LOAN-01` (Samsung A14 4G loaner linked to `TKT-2026-005`), and `OUT-01` (Outsource L4 Huawei Mate 50 Pro CPU reball at Bandung MicroLab).
- **Pending Approvals**: `APR-2026-001` (`purchase_order` for `PO-2026-041`), `APR-2026-002` (`stock_opname` for `OPN-2026-001`), `APR-2026-003` (`qa_exception` for `TKT-2026-006`), `APR-2026-004` (`warranty_claim` for `TKT-2026-008`), and `APR-2026-005` (`kb_claim` for `CLM-001`).

## Related Documentation

Continue to these companion guides for conceptual explanations, hands-on scenario walkthroughs, and domain term definitions.

- Explore the mental models behind these rules in [Concepts and Principles](./concepts-and-principles.md).
- Follow guided tours of all 9 scenarios in [Guided Scenario Walkthroughs & Tips](./walkthroughs-and-tips.md).
- Consult domain term definitions in the canonical [Domain Glossary](../../GLOSSARY.md).
