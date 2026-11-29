# Troubleshooting, Known Limitations & FAQ

This guide helps you resolve error messages, disabled buttons, and workflow blocks in the Budi Repair Shop prototype using exact Symptom, Cause, and Fix entries. It also answers 14 recurring end-user questions, lists explicit prototype limitations, and explains how to recover safely with **Reset Demo DB**.

## Troubleshooting: Login & Access Issues

These entries explain authentication errors, missing navigation modules, masked financial figures, and Point of Sale (POS) discount limits caused by Role-Based Access Control (RBAC).

### Symptom: `User account not found.`

**Cause**: The username entered on `#/login` does not match any active or inactive account in the browser users list.

**Fix**:
1. Check spelling against the 12 seeded usernames (for example, `superadmin`, `owner`, `cs_sari`, `lead_arif`, `tech_budi`, `qc_nadia`, `gudang_agus`, `proc_maya`, or `customer_dimas`).
2. Or select one of the **4 starter persona cards** or expand **Explore All 12 Shop & Admin Roles** on `#/login`.

### Symptom: `Account is deactivated. Contact Superadmin.`

**Cause**: An Owner or Superadmin deactivated that user account on the **Users & Branches** tab of **Admin & Settings** (`#/admin`).

**Fix**:
1. Sign in as **Superadmin Root** (`superadmin`) or **Pak Hendra (Owner)** (`owner`) with password `budi123`.
2. Open **Admin & Settings** (`#/admin`) and select the **Users & Branches** tab.
3. Locate the user row showing the **Inactive** badge, select **Activate**, and select **Confirm Activate**.

### Symptom: `Invalid password (demo password: budi123).`

**Cause**: The password entered does not match the account's saved password (or a password changed earlier via **Edit User**).

**Fix**:
1. Enter `budi123` (all lowercase) for any unmodified seeded demo account.
2. If you changed an account's password earlier and forgot it, sign in as `superadmin` and either update the password under **Users & Branches** -> **Edit** or open **Demo Tools** -> **Reset Demo DB**.

### Symptom: Expected sidebar modules are missing

**Cause**: In default **Multi-Role Branch** mode, each of the 9 actor interfaces displays only the modules assigned to that role (for example, `owner` sees 6 modules and `qc_tester` sees 3).

**Fix**:
1. Check your active role badge in the top navigation bar.
2. Sign out and sign in as an actor whose role includes the target module (see the [9-Actor Role & Permission Matrix](./feature-reference.md#9-actor-role--permission-matrix)), or use **Superadmin Root** (`superadmin`) with the **View As Role** selector.
3. If you want `owner` to access all 10 modules at once, open **Admin & Settings** (`#/admin`) -> **Shop Settings** and switch **1. Shop Operating Mode** to **Solo Counter**.

### Symptom: `Role View Notice` banner appears at the top of a module

**Cause**: You navigated to a module designed for a different primary role while in **Multi-Role Branch** mode (such as viewing **Inventory** as a non-warehouse role).

**Fix**:
1. Read the recommended role list inside the **Role View Notice** banner.
2. Switch to one of those roles via **Sign Out** or Superadmin **View As Role**, or enable **Solo Counter** in **Admin & Settings** (`#/admin`) -> **Shop Settings** if operating as a single-person shop.

### Symptom: Unit costs or margins display as `Rp ••••••` or **Cost & Margin Masked**

**Cause**: Field-level financial masking hides parts Cost of Goods Sold (COGS), unit costs, and gross margins from non-financial roles (`front_desk`, `lead_tech`, `tech_l1`–`tech_l4`, `qc_tester`, `warehouse`) in **Multi-Role Branch** mode.

**Fix**:
1. Sign in as **Pak Hendra (Owner)** (`owner`), **Maya (Procurement)** (`proc_maya`), or **Superadmin Root** (`superadmin`) to inspect full cost and margin figures.
2. Or switch **1. Shop Operating Mode** to **Solo Counter** in **Admin & Settings** (`#/admin`) -> **Shop Settings**.

### Symptom: **Discount (IDR)** is disabled (`Blocked for <role>`) or capped at 15%

**Cause**: In **Multi-Role Branch** mode, only `owner`, `superadmin`, and `front_desk` can apply POS discounts, and `front_desk` is capped at 15% of the combined repair and retail subtotal.

**Fix**:
1. If you are signed in as a non-cashier role, switch to **Sari (Front Desk CS)** (`cs_sari`) for discounts up to 15%.
2. For discounts above 15%, sign in as **Pak Hendra (Owner)** (`owner`) or **Superadmin Root** (`superadmin`), or enable **Solo Counter** mode.

## Troubleshooting: Intake & Triage Blocks

These entries cover International Mobile Equipment Identity (IMEI) validation, safety holds, activation-lock blocks, passcode policy restrictions, and locked intake checklists in **Intake** (`#/intake`).

### Symptom: `IMEI must pass 15-digit Luhn validation or toggle IMEI_UNVERIFIED for dead phones.`

**Cause**: The value entered in **IMEI 1 (15-digit Luhn & Kemenperin CEIR)** (Indonesia's Ministry of Industry IMEI registry) does not contain 15 digits passing the Luhn checksum (badge shows **Invalid Luhn**).

**Fix**:
1. Re-enter a valid 15-digit IMEI until the badge changes to **Luhn Valid** (for example, `354829104829118`).
2. If the customer's device will not power on and the SIM tray lacks a readable IMEI, check **IMEI_UNVERIFIED (Dead phone)** and submit the intake form again.

### Symptom: Step `T03` is disabled (**LOCKED by SafetyHold**) or advancing fails with `SafetyHold active`

**Cause**: Step `T01` (liquid ingress) or `T02` (swollen Li-ion battery) is answered `YES` while **Workflow Gate Enforcement** is set to **Hard Gates**, locking out power-on/charging checks (`T03`) and stage advancement.

**Fix**:
1. Open **Intake** (`#/intake`), select the ticket in **Select Ticket for Triage**, and open **Layer 0.5 Triage (T01–T08)**.
2. Review the **SafetyHold: T03 Power-On / Charging Hard-Locked** banner and follow the non-heat-gun isolation guidance.
3. Enter mitigation notes in **SafetyHold mitigation notes** and select **Mitigate SafetyHold & Log B3 Hazmat** (or answer `NO` to both `T01` and `T02` if flagged in error).

### Symptom: Advancing a ticket fails with `LOCK_HOLD active: verify ownership & stolen check (KB-C10-02) before advancing.`

**Cause**: The device has an active Activation Lock or Google Factory Reset Protection (FRP) (`T04 = YES`, as on `TKT-2026-004`) and lacks verified ownership and clean blacklist confirmation.

**Fix**:
1. Open **Intake** (`#/intake`) -> **Layer 0.5 Triage (T01–T08)** with the held ticket selected.
2. In the **KB-C10-02 Ownership & Stolen-Check Gate (LOCK_HOLD)** card, check **Ownership Verified (KTP + Invoice)** (Indonesian national ID card and purchase proof) and **Stolen / Blacklist Check Passed**.
3. Select **Verify Ownership & Unlock Gate** to clear **LOCK_HOLD** and move the ticket to **Diagnosis**.

### Symptom: **AES-256 Vault Passcode** field is missing or disabled (`Masked (owner_only_vault)`)

**Cause**: **2. Device Passcode & Access Policy** in **Admin & Settings** (`#/admin`) -> **Shop Settings** defaults to **Repair Mode Only** (`repair_mode_only`), which disables passcode collection entirely; **Owner-Only Vault** (`owner_only_vault`) disables the input for all non-owner roles.

**Fix**:
1. Under **Repair Mode Only**, instruct the customer to enable OEM Repair/Maintenance Mode or use **Limited-Test Waiver** instead of sharing a PIN.
2. To test vault passcode entry, sign in as `owner` or `superadmin`, open **Admin & Settings** (`#/admin`) -> **Shop Settings**, and switch **2. Device Passcode & Access Policy** to **Owner-Only Vault** (for `owner`) or **Assigned-Tech Vault** (for assigned technicians and front desk).

### Symptom: All 15 dropdowns in **15-Point Adaptive Pre-Repair Checklist** are disabled

**Cause**: The checklist toggle is set to **Dead / Locked**, which automatically sets all 15 checkpoints to `unable_to_test` and disables individual dropdown edits.

**Fix**:
1. If the device boots and can be tested, select **Bootable** on **Step 3 · Physical Condition & Quick Check** in **Intake** (`#/intake`).
2. Adjust individual checkpoint dropdowns (`pass`, `fail`, or `unable_to_test`) as needed.

## Troubleshooting: Bench & Tier Locks

These entries resolve locked bench controls, Preflight blocks, timebox alerts, and Quality Assurance (QA) invalidations in **Bench** (`#/bench`).

### Symptom: **Confirm Preflight Gate** button is disabled (**Gate Blocked**)

**Cause**: Under **Hard Gates** mode, one or more of the four Preflight prerequisites (**Quote Approved**, **Parts Reserved**, **Hazard / B3 Clear**, or **Backup & Access Consent**) is still unmet.

**Fix**:
1. Check which of the four cards under **Preflight Hard Gate** is unmet.
2. If **Quote Approved** is unmet, approve a quotation in **Quoting & POS** (`#/pos`) or **Customer Portal** (`#/portal`).
3. If **Parts Reserved** is unmet, open **Inventory** (`#/inventory`) and select **Reserve** on a compatible Stock Keeping Unit (SKU) for the active ticket.
4. If **Hazard / B3 Clear** is unmet, open **Intake** (`#/intake`) -> **Layer 0.5 Triage (T01–T08)** and select **Mitigate SafetyHold & Log B3 Hazmat**.
5. Return to **Bench** (`#/bench`) -> **Preflight & Bench Execution** and select **Confirm Preflight Gate**.

### Symptom: Bench tools display **Tier-Locked** notices (L2, L3, or L4 required)

**Cause**: Your signed-in technician skill tier is lower than the tool's requirement: L1 cannot perform L2 modular swaps, L1–L2 cannot run L3 Direct Current Power Supply (DCPS) or Diode Mode tests, and L1–L3 cannot harvest L4 Donor Integrated Circuits (ICs).

**Fix**:
1. Select **Escalate to L3/L4 / Lead Tech** inside the locked card (or **Request Escalation / Lead Review** in the **Technician Skill Tier** banner) to reassign the ticket to a qualified specialist.
2. To execute the work directly in the demo, sign out and select **Andi (Tech L2)** (`tech_andi`), **Budi (Tech L3 Microsolder)** (`tech_budi`), **Budi Master (Tech L4)** (`tech_budi_l4`), or **Arif (Lead Technician)** (`lead_arif`).

### Symptom: **80% Timebox Warning: Escalate to L3/L4 specialist or Outsource.** appears

**Cause**: The live **Diagnosis Timebox** timer has reached `24 minutes` or higher out of the `30-minute` limit (`>= 80%`).

**Fix**:
1. Select **Request Escalation / Lead Review** in the **Technician Skill Tier** bar to route the ticket to an L3/L4 specialist or external MicroLab vendor.
2. Or pause/reset the **Diagnosis Timebox** timer if you were testing the threshold indicator.

### Symptom: Prior QA checks show **Prior QualityCheck Items Invalidated**

**Cause**: Recording a new **Repair Action** on a `ServiceIssue` automatically invalidates all prior Quality Control (QC) check outcomes on that issue so post-repair changes cannot bypass re-testing.

**Fix**:
1. Open **QA / QC** (`#/qa`) with the same ticket selected.
2. Re-evaluate every checkpoint in **Intake-vs-QA Baseline Diff & 4-Valued QC Matrix** and record fresh outcomes before signing off.

## Troubleshooting: POS, Handover & QA Blocks

These entries address checkout validation errors, One-Time Password (OTP) handover failures, regression blocks, calibration gates, and Four-Eyes sign-off restrictions across **Quoting & POS** (`#/pos`) and **QA / QC** (`#/qa`).

### Symptom: `Payment total (...) is less than Total Due (...).` or `Enter at least one payment amount before checkout.`

**Cause**: The combined amount entered across **Cash**, **QRIS**, **Bank Transfer**, and **Midtrans / Xendit Link** is smaller than **Total Due**.

**Fix**:
1. Select a preset button (**50% Cash + 50% QRIS** or **Full Cash**) to populate the exact **Total Due** automatically.
2. Or adjust the split payment fields so their sum equals or exceeds **Total Due**, then select **Process Split Checkout**.

### Symptom: `All customer co-test checkboxes must be confirmed before handover.`

**Cause**: One or more of the four checkboxes under **Customer Co-Test Confirmation** (**Display & Touch Verified**, **Charging & Battery Verified**, **Speaker & Mic Verified**, **Biometrics & Camera Verified**) is unchecked (all four start unchecked by default for honest confirmation).

**Fix**:
1. Verify all four functional areas with the customer at the counter on **2. Checkout & Handover** -> **Step 3 · Handover & Warranty**.
2. Check all four **Customer Co-Test Confirmation** checkboxes and select **Complete Handover** again.

### Symptom: `Invalid handover OTP code.`

**Cause**: The code entered in **Handover OTP code** does not match the ticket's assigned handover OTP (for example, `4829` on `TKT-2026-007`).

**Fix**:
1. Ask the customer for the OTP shown in their **Budi Repair Tracker** portal (or click **Show OTP** beside the masked demo code on **Step 3 · Handover & Warranty**).
2. Enter that exact code into **Handover OTP code** and select **Complete Handover**.

### Symptom: **REGRESSION HARD BLOCK** prevents signing off QA or moving to **Ready for Pickup**

**Cause**: A feature that passed at intake (`intakeBaseline: pass`) failed in post-repair QA (`qaOutcome: fail`), such as `mic` on `TKT-2026-006`. Under **Hard Gates** mode, release is blocked unless the ticket is fixed via Internal Rework or granted a Manager/Lead Tech exception waiver.

**Fix**:
1. To fix the regression, advance to **Step 2 · Issue Disposition & OEM Calibration**, pick a **Coded Root Cause**, enter **Bench Rework Instructions**, and select **Send to Internal Rework** (moves the ticket back to **In Repair**).
2. If the failure is an accepted pre-existing defect and you are signed in as `qc_tester`, select **Request QA Exception** so **Lead Technician** (`lead_arif`) or **Owner** (`owner`) can approve the disclosure waiver. In default **Multi-Role Branch** mode, `owner` approves QA exceptions via **Ops Hub** → **Pending Approvals Queue** or **Admin & Settings** → **Approvals**, and accesses **QA / QC** (`#/qa`) directly only when **Solo Counter** mode is active.
3. Once repaired and re-tested to **Pass** (or waived by Lead Tech/Owner), complete QC sign-off on **Step 3**.

### Symptom: `blockReason is required when setting "unable_to_test"` (or `"not_applicable"`)

**Cause**: The 4-valued QC checklist requires a written block reason so staff cannot skip a checkpoint without recording a justification.

**Fix**:
1. Type a concise explanation in the inline **Enter mandatory blockReason...** input field (for example, `Customer declined PIN under Limited-Test Waiver`).
2. Select **Save Outcome**.

### Symptom: `Release blocked: requiresCalibration is active and calibration is unverified.`

**Cause**: The ticket has a pairing-required part or an uncalibrated repair action, and the **requiresCalibration** checkbox is checked under **3-Tier Sign-Off & Hygiene / Legal Release Gate**.

**Fix**:
1. Complete part pairing on the bench (**Bench** -> **Complete Calibration**) or select **Verify Calibration** inside the **3-Tier Sign-Off & Hygiene / Legal Release Gate** card in **QA / QC** (`#/qa`).
2. Confirm **Calibration & OEM pairing verified** is checked, then select **Sign Off QC-1**, **Sign Off QC-2**, or **Sign Off QC-3**.

### Symptom: **Sign Off QC-1** or **Sign Off QC-2** button is disabled

**Cause**: Four-Eyes separation prevents a single actor from owning both technician self-check and independent QA release: **QC / Tester** (`qc_tester`) cannot sign **Sign Off QC-1**, and bench technicians (`tech_l1`–`tech_l4`) cannot sign **Sign Off QC-2**.

**Fix**:
1. Have the assigned technician (`tech_l1`–`tech_l4`) or **Lead Technician** (`lead_arif`) complete **Sign Off QC-1**.
2. Have **Nadia (QC / Tester)** (`qc_nadia`), **Arif (Lead Technician)** (`lead_arif`), **Superadmin Root** (`superadmin`), or **Pak Hendra (Owner)** (`owner`, when **Solo Counter** mode is active) complete **Sign Off QC-2** in **QA / QC** (`#/qa`). In default **Multi-Role Branch** mode, `owner` approves QA exceptions via **Ops Hub** → **Pending Approvals Queue** or **Admin & Settings** → **Approvals** instead of opening **QA / QC** directly.

## Troubleshooting: Inventory, TKMS & Admin Issues

These entries explain stock reservation limits, inter-branch transfer errors, Retrieval-Augmented Generation (RAG) copilot abstentions, schema violations, SQLite access guards, and mandatory audit reasons.

### Symptom: **Reserve** button is disabled or shows `Insufficient available stock for reservation.`

**Cause**: Available quantity (`onHand - reserved`) for that SKU in the currently selected branch is `0` (or the SKU is archived).

**Fix**:
1. Check the **Branch** selector in the context bar and verify stock levels in another branch.
2. Use **Multi-Branch Stock Transfer** on **Stock, Fitment & Ledger** to move available units from another branch, or create a Purchase Order and click **Receive GRN** on **Suppliers, PO/GRN & Vendor RMA** to replenish stock.

### Symptom: `Source and destination branches must differ.`

**Cause**: Both the source and destination dropdowns in **Multi-Branch Stock Transfer** are set to the same branch.

**Fix**:
1. Select a different branch in the destination branch dropdown (for example, `jkt-pusat` to `jkt-selatan`).
2. Enter the transfer quantity and submit the transfer again.

### Symptom: **Strict Abstention / Refusal — Insufficient Grounded Evidence** in RAG Copilot

**Cause**: Your query in **Cited RAG Bench Copilot** (`#/tkms` -> **Claims Flywheel & RAG Copilot**) scored below the `45%` token-match threshold across all 68 SRO playbooks and atomic claims; the copilot refuses to guess and adds the query to **Zero-Hit Backlog**.

**Fix**:
1. Rephrase using concrete smartphone repair symptoms or component names (for example, `swollen battery`, `VDD_MAIN`, `ghost touch`, `FRP`, or `USB-C`).
2. Browse all 68 canonical articles directly on the **Playbooks (68)** tab or look up Indonesian terminology on the **SKOS Glossary (35)** tab.

### Symptom: `Section 10 VIOLATION` badge in **Live VisitSnapshot JSON-LD & Section 10 Validator**

**Cause**: One of the three mandatory SRO compliance gates triggered by the active ticket (`KB-C02-02` swollen battery B3 logging, `KB-C05-02b` original IMEI verification, or `KB-C10-02` ownership + stolen check) evaluates to `false`.

**Fix**:
1. Inspect the individual rule cards showing **VIOLATION** to see which required compliance check is currently unchecked.
2. Resolve the gate permanently in **Intake** (`#/intake`) -> **Layer 0.5 Triage (T01–T08)**, or toggle the matching override checkbox (`ownershipVerified`, `stolenCheckPassed`, `b3HazmatDisposalLogged`, `originalImeiVerified`) in **TKMS & SRO** (`#/tkms`) to test how the JSON-LD validator flips to **Section 10 PASS**.

### Symptom: **System Diagnostics** (SQLite Inspector) tab is not visible in **Admin & Settings**

**Cause**: The **System Diagnostics** tab (Offline PWA Sync Simulator, **SQLite WASM DB Inspector**, read-only SQL runner, and `.sqlite` export/import controls) is restricted exclusively to the `superadmin` role and hidden from `owner` and other roles.

**Fix**:
1. Select **Sign Out** and sign in as **Superadmin Root** (`superadmin`, password `budi123`).
2. Reopen **Admin & Settings** (`#/admin`) and select the **System Diagnostics** tab (or click **Demo Tools** -> **Open DB Inspector** in the topbar).

### Symptom: `Read-only guard: only SELECT, WITH, PRAGMA, and EXPLAIN statements are permitted.`

**Cause**: You attempted to run a write or schema-altering SQL statement (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `REPLACE`, `TRUNCATE`, `ATTACH`, `DETACH`, or `VACUUM`) in the **Read-Only SQL Query Runner**.

**Fix**:
1. Perform all data edits through the application's forms so business rules, RBAC checks, and the tamper-evident audit chain stay synchronized.
2. Use only read-only `SELECT`, `WITH`, `PRAGMA`, or `EXPLAIN` queries (or click one of the 5 sample query buttons: **Tickets**, **Users**, **Approvals**, **SKUs**, **PRAGMA**).

### Symptom: `Rejection reason is mandatory.` or `Reason is required for audit compliance.`

**Cause**: You clicked **Reject** in an approval dialog or **Confirm** in an archive/void modal without entering a written justification.

**Fix**:
1. Enter a clear explanation in **Decision Notes / Rejection Reason** or **Reason / Notes**.
2. Select **Reject** or the confirmation button again so the justification is recorded in the audit chain.

## Frequently Asked Questions (FAQ)

These 14 answers address recurring questions from shop owners, counter staff, technicians, and evaluators testing the prototype.

### 1. What is the password for all demo accounts?

Every pre-seeded account uses `budi123`. You can also skip typing credentials by selecting one of the **4 starter persona cards** or expanding **Explore All 12 Shop & Admin Roles** on `#/login`.

### 2. Where is my data saved, and does the app work offline?

All data stays strictly inside your browser using `localStorage` and an in-browser SQLite WebAssembly (WASM) database persisted in IndexedDB — no remote server receives your inputs. Once the page has loaded, you can work without an internet connection, and changes survive page reloads in the same browser profile.

### 3. Why did my changes disappear when I opened another browser or Incognito window?

Browser storage (`localStorage` and IndexedDB) is isolated per browser profile and cleared automatically when an Incognito or Private window closes. Use a standard browser profile if you want demo changes to persist between sessions.

### 4. How do I switch between English and Bahasa Indonesia?

Select the **EN** / **ID** button in the top navigation bar at any time (available on `#/login`, all 10 staff modules, and `#/portal`). All module labels, stage badges, triage questions, SRO playbooks, shared modal buttons and validation (**Cancel** / **Batal**, **Save** / **Simpan**, **Approve** / **Setujui**, **Reject** / **Tolak**), and Customer Portal notices, payment messages, and WhatsApp updates translate immediately without losing your current screen.

### 5. Why do unit costs and margins show as `Rp ••••••`?

In **Multi-Role Branch** mode, internal part costs and gross margins are masked for `front_desk`, `lead_tech`, `tech_l1`–`tech_l4`, `qc_tester`, and `warehouse` to prevent leakage of wholesale pricing. Sign in as `owner`, `proc_maya`, or `superadmin` (or enable **Solo Counter**) to view full financial figures.

### 6. Why can't I reopen or edit a closed ticket for a warranty comeback?

Closed tickets are preserved as immutable historical custody and invoice records. Under **Quoting & POS** -> **3. Warranty Claims**, walk through the 2-step **Open Linked Warranty Return (Rp 0)** wizard to create a brand-new ticket referencing the closed ticket via `priorTicketId` and route it for Owner approval.

### 7. What is the difference between **Multi-Role Branch** and **Solo Counter** mode?

**Multi-Role Branch** separates duties across specialized staff roles (Front Desk, L1–L4 Techs, QC, Warehouse, Procurement, Owner). **Solo Counter** adapts the app for a one-person repair counter by unlocking all 10 modules for Owner/Superadmin, displaying the **Solo-Counter Unified View** cockpit in **Ops Hub**, and unmasking costs and discounts.

### 8. Does the app send real WhatsApp messages or process real QRIS payments?

No. WhatsApp notifications, SMS/email messages, QRIS/Midtrans checkouts, and global stolen-device and Indonesia's Ministry of Industry IMEI checks (GSMA/Kemenperin) are client-side simulations designed for safe training and workflow validation. Sent messages appear in the **Notification Outbox Log** (`#/channels`) and in the Customer Portal's **WhatsApp Updates** thread.

### 9. Which tickets appear in the Customer Portal (`#/portal`) dropdown?

Signing in as a customer account (such as `customer_dimas`) scopes **Your Repair Ticket** strictly to that customer's linked tickets (`TKT-2026-003`). To inspect all non-archived demo tickets in `#/portal` (such as `TKT-2026-001` safety holds or `TKT-2026-007` pickup OTPs) for support or evaluation, sign in as **Superadmin Root** (`superadmin`) and switch **View As Role** to **Customer Portal**. Switching tickets resets the e-signature, decline form, and quotation selection.

### 10. What happens if I import a `.sqlite` file on the **System Diagnostics** tab?

After confirming in the import dialog, **Import .sqlite** restores the uploaded 27-table snapshot (including older 24-table backups) directly into your live workshop screens and persists it across subsequent clicks and page reloads, replacing the current browser session data. Exporting via **Export .sqlite** flushes pending changes immediately so your downloaded backup captures the latest state.

### 11. How can I test all 9 roles quickly without logging out each time?

Sign in once as **Superadmin Root** (`superadmin`) and use the **View As Role** dropdown in the top **Superadmin Root Mode** strip. Every action performed during **View-As** records the simulated role consistently in the audit log. Select **Exit View-As** whenever you want to return to full root permissions.

### 12. Why did **QA / QC** say my prior checks were invalidated?

Whenever a technician records a new **Repair Action** on a ticket in **Bench**, the system invalidates previous QA check outcomes on that issue so post-repair adjustments cannot ship without fresh verification.

### 13. Can I bypass **Hard Gates** if I want to drag tickets freely during a demo?

Yes. As `owner` or `superadmin`, open **Admin & Settings** (`#/admin`) -> **Shop Settings** and switch **3. Workflow Gate Enforcement** from **Hard Gates** to **Flexible Kanban**. Switch back to **Hard Gates** to re-enable safety, lock, B3 hazmat, Preflight, calibration, and regression enforcement.

### 14. How do I undo mistakes or restore the original 9 demo scenarios?

Sign in as `owner` or `superadmin`, open **Demo Tools** in the top navigation bar (or in the mobile **Menu** drawer), select **Reset Demo DB**, and confirm in the dialog. As `superadmin` only, you can also select **Reset Demo DB** on **Admin & Settings** -> **System Diagnostics**. All tickets, stock counts, users, approvals, and policies immediately return to their clean initial seed state.

## Known Prototype Limitations & Explicit Assumptions

Because this application is an interactive, client-only prototype built for workflow evaluation and GitHub Pages hosting, several production integrations are intentionally simulated or scoped to your local browser.

| Area | Current Prototype Behavior & Assumption |
| --- | --- |
| **Client-Only Browser Storage** | All 27 SQLite WebAssembly (WASM) tables and local session data live strictly inside your browser (`IndexedDB` + `localStorage`). There is no multi-device cloud sync or backend server. |
| **Simulated External Services** | WhatsApp/SMS/Email delivery, QRIS/Midtrans/Xendit payment confirmation, GSMA/Kemenperin CEIR IMEI lookups (flags any IMEI ending in `0`), `panic-full`/`adb` parsing, Offline Progressive Web App (PWA) sync conflict (triggers a conflict when the first queued item contains `"reserve"`), and Multimodal Scraper AI (Keyframe CV + Whisper + PDF OCR) are simulated locally. |
| **Demo-Grade Client Credentials** | Local password hashing and the tamper-evident audit hash chain use genuine cryptographic SHA-256 (FIPS 180-4), but credentials stay in client-side browser storage and all seeded accounts share the demo password `budi123` with no production server-side authentication. Do not store real customer KTP numbers, real device PINs, or real financial records in this demo. |

## Getting More Help & Safe Recovery

If a screen behaves unexpectedly during testing, recover safely or consult the deeper documentation links below.

1. **Safe Recovery**: Sign in as `owner` or `superadmin` and select **Reset Demo DB** in the top navigation bar. If the app still looks stuck from stale browser storage, clear site data for the page in your browser settings and reload.
2. **Domain Definitions**: Look up unfamiliar repair or ontology acronyms in the canonical [Domain Glossary](../../GLOSSARY.md).
3. **Developer & Build Issues**: For Node.js setup, Windows PowerShell `npm.cmd`, `sql-wasm.wasm` loading, Vite base paths, or Vitest issues, read [Technical Troubleshooting & Limitations](../technical/troubleshooting-and-limitations.md).
4. **Report a Bug or Suggestion**: Open an issue on GitHub at [dapih/budi-repairshop-1](https://github.com/dapih/budi-repairshop-1/issues) with the active role, ticket ID, exact error text, and steps to reproduce.
