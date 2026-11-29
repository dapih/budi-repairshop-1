# Guided Scenario Walkthroughs & Tips

This guide walks you through all 9 pre-seeded Indonesian repair scenarios (`TKT-2026-001` through `TKT-2026-009`), 4 governance and compliance tours, and 6 practical power-user tips in the Budi Repair Shop prototype. Each scenario names the exact demo account to sign in as, the controls to select, and the business rule or safety gate you observe in action.

## Before You Start

Open the live prototype or local build and review two navigation habits that keep every walkthrough smooth. All 12 seeded accounts use the universal demo password `budi123` on the login screen (`#/login`), and you can launch a role directly from the **4 starter persona cards** or expand **Explore All 12 Shop & Admin Roles**. If you change data during a walkthrough and want a clean slate, sign in as `superadmin` or `owner`, open **Demo Tools** in the top navigation bar (or the mobile **Menu** drawer), select **Reset Demo DB**, and confirm in the dialog.

## Guided Walkthroughs of the 9 Pre-Seeded Scenarios

Each pre-seeded ticket demonstrates a distinct operational, safety, legal, quality, or commercial gate from the Smartphone Repair Ontology (SRO) v2.1.0 specification. Jump to any ticket using the topbar quick search (`Ctrl/Cmd+K`) or each module's local ticket selector.

### Scenario 1: `TKT-2026-001` — Swollen Li-ion Battery SafetyHold & B3 Hazmat Gate

This scenario demonstrates how Layer 0.5 safety triage locks out unsafe power-on tests and enforces hazardous-waste (B3) logging before a swollen battery repair can move forward. The seeded device is Raka Pratama's Samsung Galaxy A54 5G at `jkt-pusat`, flagged with `KB-C02-02` (**Swollen Li-ion Battery Hazard & Replacement**) and **SafetyHold ACTIVE**.

1. Sign in as **Sari (Front Desk CS)** (`cs_sari`) and open **Ops Hub** (`#/ops`).
2. Locate `TKT-2026-001` in the **Triage Hold** column and note the **Safety Hold** and **SLA Auto-Pause** badges.
3. Try moving `TKT-2026-001` to **Diagnosis** using the card's stage selector and observe the blocked alert: `SafetyHold active: mitigate swollen battery / liquid hazard before advancing.`
4. Open **Intake** (`#/intake`), choose `TKT-2026-001` in **Select Ticket for Triage**, and select the **Layer 0.5 Triage (T01–T08)** tab.
5. Inspect step `T02` (answered `YES` for swollen battery) and observe step `T03` showing the **LOCKED by SafetyHold** badge with both **YES** and **NO** buttons disabled.
6. Review the **SafetyHold: T03 Power-On / Charging Hard-Locked** banner stating that heat guns are prohibited and that you must isolate the battery with isopropyl alcohol (IPA) and a plastic spudger.
7. Enter or keep the default notes in **SafetyHold mitigation notes** and select **Mitigate SafetyHold & Log B3 Hazmat**.
8. Observe that the **SafetyHold ACTIVE** badge clears, `TKT-2026-001` moves to **Diagnosis**, its Service-Level Agreement (SLA) timer resumes, and step `T03` unlocks.
9. Sign in as **Andi (Tech L2)** (`tech_andi`), open **Bench** (`#/bench`), select `TKT-2026-001`, and open **Preflight & Bench Execution** to verify the **HEAT GUN PROHIBITED — KB-C02-02 (Swollen Li-ion)** warning banner now displays **B3 Hazmat Disposal Logged**.

### Scenario 2: `TKT-2026-002` — Liquid Ingress, VDD_MAIN Short, Tier Locks & Donor PMIC

This scenario demonstrates technician skill-tier enforcement (L1–L4) and board-level microsoldering diagnostics on Siti Nurhaliza's liquid-damaged Apple iPhone 13 Pro (`KB-C04-02`, required skill `L4`). The ticket includes seeded Direct Current Power Supply (DCPS) and Diode Mode readings (`0.002V` dead short on `VDD_MAIN`) and links to a donor board carrying Power Management IC (PMIC) `U3300`.

1. Sign in as **Andi (Tech L2)** (`tech_andi`) by expanding **Explore All 12 Shop & Admin Roles** on `#/login`.
2. In **Bench** (`#/bench`), choose `TKT-2026-002` in **Select bench ticket**.
3. Check the **Technician Skill Tier** banner showing **L2 Modular Swap**, **Ticket Requires: L4**, and the **Exceeds Tier L2** warning badge.
4. Scroll through the **Hypothesis & Telemetry** tab and observe the **KB-C04-02** warning requiring current-limited, voltage-capped injection only after `redOnGround` Diode Mode screening.
5. Inspect **5-Stage DCPS Boot Cascade & USB-PD Ammeter** (USB Power Delivery ammeter), **Diode Mode (redOnGround) & Telemetry Log**, and **Donor IC Harvesting & Master Board Recovery** — all three cards display **Tier-Locked** notices with **Escalate to L3/L4 / Lead Tech** buttons.
6. Select **Sign Out** and sign in as **Budi Master (Tech L4)** (`tech_budi_l4`).
7. Re-select `TKT-2026-002` in **Bench** (`#/bench`) and observe that all four skill tiers (**L1** through **L4**) now show unlocked indicators.
8. Inspect the unlocked **5-Stage DCPS Boot Cascade & USB-PD Ammeter** (`3.8V @ 1.85A (Shorted)`), the **Diode Mode (redOnGround) & Telemetry Log** (`0.002V` classified as **SHORT**), and the **Bayesian Fault Probabilities** card showing Shannon entropy (`H` in bits).
9. In **Donor IC Harvesting & Master Board Recovery**, locate `DONOR-IP13P-01` (**iPhone 13 Pro (iCloud Locked Donor)**) and select **Harvest PMIC U3300**.
10. Observe the confirmation banner `Harvested PMIC U3300 from DONOR-IP13P-01 for TKT-2026-002.` and verify that the button updates to `PMIC U3300 (TKT-2026-002)` and disables double-harvesting.

### Scenario 3: `TKT-2026-003` — Multi-Tier Quotation & Live Customer Portal Approval

This scenario demonstrates how a multi-tier quotation flows from the workshop counter to the mobile Customer Portal (`#/portal`) and immediately resumes the workshop SLA upon customer e-signature. The seeded ticket is Dimas Wijaya's Apple iPhone 14 Pro Max with a shattered OLED screen (`KB-C01-01`) and three quotation tiers: **Genuine OEM OLED Assembly** (`Rp 4.800.000`, 180-day warranty), **Refurbished OEM OLED** (`Rp 3.200.000`, 90-day warranty), and **Aftermarket High Soft OLED (120Hz)** (`Rp 1.850.000`, 30-day warranty).

1. Sign in as **Sari (Front Desk CS)** (`cs_sari`) and open **Quoting & POS** (`#/pos`).
2. Select `TKT-2026-003` from the **Select Ticket** dropdown on **1. Quotes & Repair Value**.
3. Inspect the three tier cards and notice the **Cost/Margin Hidden** badge — Front Desk sees customer-facing totals, warranty days, and estimated hours, while internal parts cost and labor margin remain hidden.
4. Notice the **Quotation v1 • SENT** badge and verify in **Ops Hub** (`#/ops`) that `TKT-2026-003` is in **Awaiting Approval** with **SLA Auto-Pause** active.
5. Select **Sign Out** and sign in as **Dimas Wijaya (Customer)** (`customer_dimas`) to open the standalone mobile **Budi Repair Tracker** (`#/portal`).
6. Confirm **Your Repair Ticket** displays only Dimas's linked ticket, `TKT-2026-003 · Apple iPhone 14 Pro Max (Awaiting Approval)`.
7. Choose the radio option **Refurbished OEM OLED (Original Panel + New Glass)** (`Rp 3.200.000`) under **Quotation v1**.
8. Confirm your name (`Dimas Wijaya`) in the e-signature input field and select **Approve Quote**.
9. Observe the confirmation banner `Quotation approved! Workshop queue updated immediately.`, the stage badge changing to **In Repair**, and the **Live Repair Timeline** advancing through **Bench Repair & Calibration**.
10. Optionally select **Simulate QRIS Payment** to record an instant Quick Response Code Indonesian Standard (QRIS) invoice for `Rp 3.200.000`.

### Scenario 4: `TKT-2026-004` — Google FRP LOCK_HOLD Ownership & Stolen-Check Gate

This scenario demonstrates the legal anti-theft gate (`KB-C10-02`) that classifies an unverified activation-locked phone as `LegalDeath` and blocks workshop progress until ownership and blacklist checks pass. The seeded device is Fajar Nugroho's Xiaomi Redmi Note 13 Pro at `jkt-selatan`, stuck at Google Factory Reset Protection (FRP).

1. Sign in as **Sari (Front Desk CS)** (`cs_sari`) and open **Ops Hub** (`#/ops`).
2. Locate `TKT-2026-004` in **Triage Hold** and observe the **LOCK_HOLD** and **SLA Auto-Pause** badges.
3. Attempt to advance `TKT-2026-004` to **Diagnosis** and observe the hard-gate error: `LOCK_HOLD active: verify ownership & stolen check (KB-C10-02) before advancing.`
4. Open **Intake** (`#/intake`), choose `TKT-2026-004` in **Select Ticket for Triage**, and switch to the **Layer 0.5 Triage (T01–T08)** tab.
5. Inspect the **KB-C10-02 Ownership & Stolen-Check Gate (LOCK_HOLD)** card and note step `T04` is marked `YES`.
6. Check both **Ownership Verified (KTP + Invoice)** and **Stolen / Blacklist Check Passed** (representing a verified Indonesian national ID card (KTP), original box/invoice, and clean International Mobile Equipment Identity (IMEI) check).
7. Select **Verify Ownership & Unlock Gate**.
8. Observe that **LOCK_HOLD ACTIVE** disappears, the ticket stage advances to **Diagnosis**, its SLA resumes, and the `LegalDeath` state clears.
9. To inspect the compliance schema check before or after unlocking, sign in as `lead_arif` or `superadmin`, open **TKMS & SRO** (`#/tkms`), select the **Ingestion & VisitSnapshot JSON-LD** tab with `TKT-2026-004` active, and inspect the `KB-C10-02` rule status (**PASS** vs **VIOLATION**).

### Scenario 5: `TKT-2026-005` — Active Bench Execution, Screw Map, Calibration, Loaner Gate & QA Invalidation

This scenario demonstrates active repair execution on Nadia Kusuma's Apple iPhone 13 (`KB-C01-02`), including the interactive Screw Map, True Tone calibration, automatic Quality Assurance (QA) invalidation after a repair action, and the courtesy loaner return gate (`LOAN-01`).

1. Sign in as **Andi (Tech L2)** (`tech_andi`) and open **Bench** (`#/bench`).
2. Select `TKT-2026-005` and open the **Preflight & Bench Execution** tab.
3. Inspect the **Preflight Hard Gate** card showing **Preflight Passed** and the **Step-Gated SOP Checklist** showing `2 / 5` steps complete.
4. Select **10" Tablet Split-View** to display the **Interactive SVG Screw Map** side by side with the execution checklist, then click screw markers `S1` through `S5` to inspect exact screw types and millimeter lengths.
5. Under **Part Serial Swap & Calibration**, observe the installed part `PI-IP13-OLED-01` (`SN-OLED13-9901`) currently displaying **Calibration Pending**.
6. Select **True Tone**, keep or edit **Calibration notes**, and select **Complete Calibration** — the badge updates to **Calibrated: [True Tone] True Tone & ambient light serials synced**.
7. Now test QA invalidation: enter a description in **Repair action description** (for example, `Reseated display flex connector`) and select **Record Repair Action**.
8. Observe the **Prior QualityCheck Items Invalidated** alert banner confirming that recording a new repair action automatically resets prior QA outcomes to `unable_to_test` so the phone must pass Quality Control (QC) again.
9. Sign in as **Sari (Front Desk CS)** (`cs_sari`), open **Channels** (`#/channels`), and select the **Loaner & L3/L4 Outsource** tab.
10. Inspect `LOAN-01` (**Loaner Unit: Samsung A14 4G (Assigned to TKT-2026-005)**) showing the **Loaner Return Gate** warning (`checked_out`), then select **returned** to mark the loaner wiped and returned so customer handover can proceed.

### Scenario 6: `TKT-2026-006` — 4-Valued QC REGRESSION HARD BLOCK, Internal Rework & Four-Eyes Exception

This scenario demonstrates the Intake-vs-QA Baseline Diff Engine and Four-Eyes authority on Hendro Gunawan's Samsung Galaxy S23 Ultra (`bdg-dago`, `KB-C03-01`). Charging was fixed (`fail -> pass`), but **Primary Bottom Microphone** (`mic`) passed at intake and failed in post-repair QA (`pass -> fail`), triggering a **REGRESSION HARD BLOCK** and a pending exception request (`APR-2026-003`).

1. Sign in as **Nadia (QC / Tester)** (`qc_nadia`), which opens directly to **QA / QC** (`#/qa`).
2. Select **Jump to TKT-2026-006 (QA)** (or select `TKT-2026-006` in **Select QA Ticket**).
3. On **Step 1 · 4-Valued Functional Inspection**, inspect the **Four-Eyes Authority** banner: as **QC / Tester**, Nadia owns independent **Sign Off QC-2** and rework rejection, cannot sign **Sign Off QC-1**, and cannot waive regressions herself.
4. Read the **REGRESSION HARD BLOCK** alert listing `Primary Bottom Microphone (pass → fail)` and advance to **Step 2 · Issue Disposition & OEM Calibration**, where the **Pending QA Exception Approval** card (`APR-2026-003`) awaits Lead Tech or Owner decision.
5. Advance to **Step 3 · Seal, Disclosures & Final Sign-Off** and verify that **Sign Off QC-2** enforces the regression hard-gate block until the failure is fixed or waived.
6. To test the **Internal Rework** path, return to **Step 2**, pick a **Coded Root Cause** (such as `PART_DEFECT — Defective Part`), review **Bench Rework Instructions**, and select **Send to Internal Rework**.
7. Observe `TKT-2026-006` moving back to **In Repair** with a **Rework #1 (PART_DEFECT)** badge, and verify the rework count appears in **Analytics** (`#/analytics`) -> **Overview** under **Rework Pareto by Cause Code**.
8. Alternatively, reset or stay before rework, sign in as **Arif (Lead Technician)** (`lead_arif`), open **QA / QC** (`#/qa`) on `TKT-2026-006`, select **Review & Decide Exception** on `APR-2026-003`, enter decision notes, and choose **Approve** (releases to **Ready for Pickup** with a recorded waiver) or **Reject** (returns to **In Repair**; rejection reason is mandatory).

### Scenario 7: `TKT-2026-007` — Split Cash + QRIS Checkout, Receipts, Masked OTP Handover & Passcode Auto-Purge

This scenario demonstrates the full front-counter pickup flow on Taufik Hidayat's POCO F5 (`KB-C02-01`, `Rp 500.000`), which has passed QC-1 and QC-2 and is **Ready for Pickup** with One-Time Password (OTP) `4829` and a stored passcode vault token (`AES256-VAULT-7C11`).

1. Sign in as **Sari (Front Desk CS)** (`cs_sari`) and open **Quoting & POS** (`#/pos`).
2. Select `TKT-2026-007` from the **Select Ticket** dropdown and open **2. Checkout & Handover**.
3. On **Step 1 · Bill & Add-Ons**, optionally add (or remove) a retail accessory such as **Ceramic Tempered Glass (Rp 120.000)** and observe **Subtotal**, **PPN (11% included)**, and **Total Due** updating live, then click **Continue to Payment**.
4. On **Step 2 · Split Payment & Receipt**, select **50% Cash + 50% QRIS** to populate both payment fields automatically, then select **Process Split Checkout**.
5. Observe the **Paid • INV-2026-100** badge appear, preview **Thermal Receipt (80mm)** or **Formal Invoice PDF**, and click **Continue to Handover**.
6. On **Step 3 · Handover & Warranty**, note that **DeviceAccess Passcode Vault** currently displays **Stored (AES256-VAULT-7C11)** and **Digital Warranty Card** displays **PREVIEW**.
7. Check all four **Customer Co-Test Confirmation** boxes (strictly unchecked by default), click **Show OTP** if needed to inspect the masked demo code (`4829`), enter `4829` in **Handover OTP code**, and select **Complete Handover**.
8. Observe the confirmation message, **DeviceAccess Passcode Vault** flipping to **Purged / Cleared**, **Digital Warranty Card** updating to **ISSUED / ACTIVE** (with the IP67/IP68 non-recertification notice), and `TKT-2026-007` closing to **Closed**.

### Scenario 8: `TKT-2026-008` — Linked `Rp 0` Warranty Return & Owner Approval

This scenario demonstrates immutable warranty-return handling on Ayu Lestari's Samsung Galaxy A52s 5G. Instead of reopening closed ticket `TKT-2026-000`, the shop created a linked ticket (`TKT-2026-008`, `priorTicketId: TKT-2026-000`) booked at `Rp 0` with an active Owner approval request (`APR-2026-004`).

1. Sign in as **Pak Hendra (Owner)** (`owner`) and open **Quoting & POS** (`#/pos`).
2. Select `TKT-2026-008` from **Select Ticket** and open **2. Checkout & Handover** to verify the repair line reads `Warranty Claim (Rp 0)` with **Total Due** at `Rp 0`.
3. Switch to **3. Warranty Claims** and locate **Rp 0 Warranty Coverage Approvals**.
4. Locate `APR-2026-004` (**Warranty Return Rp 0 Coverage: TKT-2026-008 (prior TKT-2026-000)**) showing **PENDING** and select **Review Rp 0 Warranty**.
5. In the **Approve / Reject Rp 0 Warranty Coverage** dialog, enter an optional note (for example, `Tamper seal intact, within 30-day warranty`) and select **Approve**.
6. Observe the status badge change to **APPROVED** with `Decided by Pak Hendra (Owner)` logged to the tamper-evident audit chain.
7. To test creating a brand-new linked warranty return from another ticket, walk through the 2-step **Open Linked Warranty Return (Rp 0)** wizard on `TKT-2026-007` — a new ticket (`TKT-2026-010`) opens at `Rp 0` alongside a fresh pending Owner approval request.

### Scenario 9: `TKT-2026-009` — EconomicDeath (BER) Threshold & Trade-In Conversion

This scenario demonstrates how the prototype calculates the Beyond Economical Repair (BER) ratio and guides staff to offer a Trade-In or Refurbishment path instead of an uneconomical board repair. The seeded device is Bambang Pamungkas's Apple iPhone X (`KB-C04-03`, market value `Rp 2.800.000`, repair quote `Rp 2.100.000` — `75%`, which exceeds the `65%` BER threshold).

1. Sign in as **Sari (Front Desk CS)** (`cs_sari`) and open **Quoting & POS** (`#/pos`).
2. Select `TKT-2026-009` from **Select Ticket** on **1. Quotes & Repair Value**.
3. Inspect the alert banner showing **Repair Exceeds 65% of Device Value (75% ratio)** (`Rp 2.100.000 vs. Market Value: Rp 2.800.000`).
4. Select **Offer Trade-In / Refurbish** to queue a WhatsApp trade-in offer and observe the status confirmation.
5. Open **Channels** (`#/channels`) and select the **Trade-In & Refurb** tab to inspect how accepted trade-in devices are graded (`80-Pt Diagnostic`), wiped with a **NIST SP 800-88 Wipe Certificate** (select **Preview Certificate** on `CHN-REFURB-01`), and routed to either **Refurbish Retail SKU** or **Donor Part Harvesting**.

## Bonus Governance, Policy & Compliance Walkthroughs

Run these four short tours to verify multi-role approvals, policy switching, Indonesian privacy law compliance, and grounded AI retrieval.

### Bonus 1: Deciding All 5 Seeded Pending Approvals (`APR-2026-001` through `APR-2026-005`)

The prototype seeds 5 pending approval requests that demonstrate separation of duties across Owner, Lead Tech, and Superadmin roles.

1. Sign in as **Pak Hendra (Owner)** (`owner`) and notice the **5 Approvals** notification pill in the top bar (Owners can decide commercial and technical approvals).
2. Open **Admin & Settings** (`#/admin`) — it lands directly on the **Approvals** tab filtered to **Pending**, showing all 5 pending cards with plain-language kind badges:
   - `APR-2026-001` (**Purchase Order**): 3x iPhone 14 Pro Max OLED OEM (`Rp 10.800.000`) requested by Maya (Procurement).
   - `APR-2026-002` (**Stock Count Adjustment**): `SKU-IP13-OLED` `-1 unit` variance (`OPN-2026-001`) requested by Agus (Warehouse).
   - `APR-2026-003` (**Quality Check Exception**): `TKT-2026-006` S23 Ultra Mic exception requested by Nadia (QC / Tester).
   - `APR-2026-004` (**Warranty Return (Rp 0)**): `TKT-2026-008` `Rp 0` warranty return requested by Sari (Front Desk CS).
   - `APR-2026-005` (**Repair Guide Promotion**): `CLM-001` PMIC U3300 claim promotion requested by Budi (Tech L3 Microsolder).
3. Select **Review & Decide** on `APR-2026-002` and click **Approve** — verify in **Inventory** (`#/inventory`) that `SKU-IP13-OLED` on-hand quantity at `jkt-pusat` updated to `3` and an `ADJUST` movement appeared in the stock ledger.
4. Select **Review & Decide** on `APR-2026-001` and try clicking **Reject** without typing a reason — observe the validation message `Rejection reason is mandatory.`
5. Sign in as **Arif (Lead Technician)** (`lead_arif`) and open **Ops Hub** (`#/ops`) to verify that Lead Tech only sees the 2 technical approvals (`APR-2026-003` and `APR-2026-005`) in the **Pending Approvals Queue**, while commercial approvals stay restricted to Owner and Superadmin.

### Bonus 2: Switching Between `Multi-Role Branch` and `Solo Counter` Mode

This tour shows how one policy toggle adapts the entire application from a multi-staff branch shop to a one-person counter.

1. Sign in as **Pak Hendra (Owner)** (`owner`) and inspect the navigation sidebar — in default `Multi-Role Branch` mode, Owner sees 6 modules (**Ops Hub**, **Quoting & POS**, **Inventory**, **Channels**, **Analytics**, **Admin & Settings**) and does not see **Intake**, **Bench**, **QA / QC**, or **TKMS & SRO**.
2. Open **Admin & Settings** (`#/admin`) and select the **Shop Settings** tab.
3. Under **1. Shop Operating Mode**, select **Solo Counter**.
4. Immediately observe the sidebar expand to all 10 modules.
5. Open **Ops Hub** (`#/ops`) and inspect the **Solo-Counter Unified View** cockpit at the top, giving you one-click **Jump Intake**, **Jump Bench**, and **Jump POS** buttons plus direct links to tickets awaiting customer approval.
6. Switch **1. Shop Operating Mode** back to **Multi-Role Branch** in **Admin & Settings** -> **Shop Settings** when you want to test strict role boundaries again.

### Bonus 3: UU PDP No. 27/2022 PII Erasure & DJP Coretax CSV Redaction

This tour demonstrates how the prototype anonymizes customer Personal Identifiable Information (PII) under Indonesia's Personal Data Protection Law (UU PDP No. 27/2022) without destroying statutory financial ledgers.

1. Sign in as **Pak Hendra (Owner)** (`owner`) and open **Quoting & POS** (`#/pos`).
2. Process a quick checkout on `TKT-2026-007` (Taufik Hidayat) in **2. Checkout & Handover** so an invoice exists for `CUST-007`.
3. Open **Admin & Settings** (`#/admin`) -> **Compliance & Audit** and scroll to **UU PDP No. 27/2022 DSR Erasure**.
4. Choose `CUST-007 — Taufik Hidayat (TKT-2026-007)` in **Select Customer Record** and note that **Statutory Invoices** shows `1 (Rp 500.000)`.
5. Select **Execute DSR PII Erasure**, review the confirmation dialog listing the retained statutory tickets and invoices, enter a mandatory **Legal / DSR Reference**, and click **Confirm Erasure**.
6. Observe **Customer PII Projection** immediately change to `[REDACTED-CUST-007]`, `08XX-XXXX-XXXX`, `redacted@uu-pdp.local`, and badge **PII Redacted**, while **Statutory Invoices** still preserves `1 (Rp 500.000)`.
7. Open **Analytics** (`#/analytics`) -> **Tax & Accounting Export**, and select **DJP Coretax / e-Faktur CSV** (Indonesian tax authority export format) in **Accounting Export Format**.
8. Inspect the preview table (or **Raw CSV Text**) for `TKT-2026-007` and verify the `NAMA` column prints `REDACTED-UU-PDP` while `JUMLAH_DPP` (taxable base) and `JUMLAH_PPN` remain intact for tax reporting.

### Bonus 4: Testing Cited RAG Bench Copilot & Strict Abstention

This tour demonstrates how the Technical Knowledge Management System (TKMS) Retrieval-Augmented Generation (RAG) copilot cites grounded SRO playbooks and refuses to hallucinate when a topic falls outside the knowledge base.

1. Sign in as **Budi (Tech L3 Microsolder)** (`tech_budi`), open **TKMS & SRO** (`#/tkms`), and select the **Claims Flywheel & RAG Copilot** tab.
2. In **Cited RAG Bench Copilot**, enter `swollen battery` and select **Query KB**.
3. Observe the grounded result displaying **Grounded Citations Found**, a **Confidence** badge, clickable `[KB-C02-02]` citation cards (and any matching field claims), and an **Inspect** link that opens the inline Master-Detail Playbook Reader.
4. Next, clear the input, enter an out-of-domain query such as `quantum carburetor calibration`, and select **Query KB**.
5. Observe the refusal banner **Strict Abstention / Refusal — Insufficient Grounded Evidence** (`0% grounded match`) and verify that the query is appended to the **Zero-Hit Backlog** list for ontologist review.

## Practical Tips & Tricks

Use these six shortcuts to demo faster, test edge cases cleanly, and inspect data without losing your place.

### 1. Switch Personas Instantly With Superadmin View-As

Sign in once as **Superadmin Root** (`superadmin`) instead of signing out and back in for every role. Use the **View As Role** dropdown in the top **Superadmin Root Mode** strip to preview any of the 12 roles — including **Customer Portal** (`#/portal`), which lists all non-archived tickets when previewed via **View-As** — and select **Exit View-As** whenever you want to return to full root access. Every action performed while using **View-As** records the simulated role consistently in the audit log.

### 2. Demo Bilingual English and Bahasa Indonesia Live

Select the **EN** / **ID** language toggle button in the top navigation bar on any screen (including `#/login` and `#/portal`). All module titles, ticket stages, SRO v2.1.0 playbooks, triage questions, SKOS glossary entries, shared modal buttons and validation (**Cancel** / **Batal**, **Save** / **Simpan**, **Approve** / **Setujui**, **Reject** / **Tolak**), and Customer Portal notices switch immediately without reloading the page or losing unsaved inputs.

### 3. Use 10" Tablet Split-View on the Bench

In **Bench** (`#/bench`), select **10" Tablet Split-View** so the **SRO KB Guide**, keyboard-accessible **Interactive SVG Screw Map**, and **Diode Mode Reference** stay pinned beside your active diagnostic or execution checklist on widescreen displays and landscape tablets.

### 4. Test Uncollected Device Aging Buckets in One Click

Open **Quoting & POS** (`#/pos`) and select **4. Uncollected Devices**. Toggle the simulation controls (**Live Age**, **+35d Sim**, **+65d Sim**, and **+95d Sim**) to move all seeded tickets across the **>30d (Reminder)**, **>60d (Storage Fee)**, and **>90d (Unclaimed / Hibernation)** buckets and test **Send Notice** without changing your computer clock.

### 5. Export, Inspect, and Restore `.sqlite` Snapshots

As **Superadmin Root** (`superadmin`), open **Admin & Settings** (`#/admin`) -> **System Diagnostics** (or click **Demo Tools** -> **Open DB Inspector** in the topbar) to flush pending changes immediately and download the complete 27-table browser database via **Export .sqlite** (`budi-repair-shop.sqlite`), or run read-only `SELECT`, `WITH`, `PRAGMA`, and `EXPLAIN` queries. Selecting **Import .sqlite** and confirming in the dialog restores an uploaded `.sqlite` snapshot (including older 24-table backups) directly into your live workshop screens and persists it across subsequent clicks and page reloads.

### 6. Recover Cleanly With Reset Demo DB

Whenever you finish testing destructive actions — such as archiving tickets, erasing customer PII under UU PDP, or exhausting stock — open **Demo Tools** in the top navigation bar (or the mobile **Menu** drawer), click **Reset Demo DB**, and confirm in the dialog (available to both `owner` and `superadmin`; as `superadmin`, it is also available inside **Admin & Settings** -> **System Diagnostics**). Resetting restores all 9 seeded tickets, 12 accounts, 5 SKUs, 5 pending approvals, and 8 default policies while keeping your current session signed in.

## Next Steps

Use these companion guides to look up specific screens, follow step-by-step procedures, or resolve workflow blocks.

- Look up every screen, tab, policy toggle, and role capability in the [Product Feature Reference](./feature-reference.md).
- Follow step-by-step procedures for day-to-day shop tasks in [How-To Guides](./how-to-guides.md).
- Diagnose blocked buttons or error banners in [Troubleshooting, Known Limitations & FAQ](./troubleshooting-and-faq.md).
