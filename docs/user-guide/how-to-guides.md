# How-To Guides

Follow these task-oriented procedures to complete any action across all 10 Budi Repair Shop modules and the standalone Customer Portal. Every task lists exact prerequisites, one-action numbered steps using live interface labels, and the expected visible result. To understand the reasoning behind safety gates, Four-Eyes rules, or shop policies, read [Concepts and Principles](./concepts-and-principles.md); if a control is blocked or returns an error, check [Troubleshooting and FAQ](./troubleshooting-and-faq.md).

## Account, Navigation, and Global Controls

Use the login screen and sticky topbar controls to sign in, switch working context, impersonate roles, or reset your browser sandbox.

### Sign in with credentials or starter persona cards

**Prerequisites:** Open the prototype in your browser at `#/login`.

1. For credential login, type a username such as `cs_sari` into the **Username** field.
2. Type `budi123` into the **Password** field.
3. Click **Sign In**.
4. For 1-click demo login instead, select one of the **4 starter persona cards** (with **Sari (Front Desk CS)** marked **Recommended Start**), or expand **Explore All 12 Shop & Admin Roles** to choose any staff or admin account.

**Expected result:** The workspace opens at your role's default module (or `#/portal` for `customer_dimas`) and displays your role title in the single-row topbar.

### Switch language, active branch, or search tickets

**Prerequisites:** Sign in as any staff account.

1. Click the language toggle button (**EN** or **ID**) in the topbar to switch between English and Indonesian.
2. Open the **Branch** dropdown in the topbar and select `Jakarta Pusat — Flagship`, `Jakarta Selatan — Express`, or `Bandung — Dago Hub`.
3. Press `Ctrl+K` (or `Cmd+K` on macOS) or click the topbar quick search box to jump directly to any active ticket by ID, customer name, phone, model, or IMEI — or pick a ticket from the local **Select Ticket** dropdown inside **Intake**, **Bench**, **Quoting & POS**, **QA / QC**, or **Inventory**.

**Expected result:** All module labels, shared confirmation dialogs, and Customer Portal notices update to your selected language, and every module synchronizes immediately to the selected branch and ticket.

### Impersonate another role with View-As

**Prerequisites:** Sign in as `superadmin`.

1. Locate the **Superadmin Root Mode** bar at the top of the window.
2. Open the **View As Role** dropdown and select any of the 12 roles (including **Customer Portal**).
3. Test the role's allowed modules, approval gates, and cost masking.
4. Click **Exit View-As** when finished.

**Expected result:** While active, the bar displays **Viewing As: &lt;Role&gt;**, navigates to that role's default workspace, and records the simulated role consistently in the audit log for every action; clicking **Exit View-As** restores **Superadmin Root Mode**.

### Reset demo data to the initial seed state

**Prerequisites:** Sign in as `owner` or `superadmin`.

1. Open **Demo Tools** in the topbar (or the mobile **Menu** drawer) and click **Reset Demo DB**. As `superadmin` only, you can also click **Reset Demo DB** on **Admin & Settings** -> **System Diagnostics**.
2. Review the **Reset Demo Data?** confirmation dialog and click **Confirm Reset**.

**Expected result:** All tickets, inventory, approvals, policies, and **WebAssembly (WASM)** SQLite tables reset to their initial demo seed state while keeping your current session signed in.

## Operations Hub

Manage multi-branch queues, stage transitions, technician workload, ticket edits, and pending approvals in **Ops Hub** (`#/ops`).

### Filter tickets and switch queue views

**Prerequisites:** Sign in as any role with `ops` access (all staff except `procurement`).

1. Open **Ops Hub** (`#/ops`).
2. Click **Kanban**, **List**, or **Workload** to choose your queue layout.
3. Enter a ticket ID, **International Mobile Equipment Identity (IMEI)**, customer name, or device model in the **Search ticket ID, IMEI, customer, device...** box.
4. Narrow the queue with **Filter Branch**, **Filter Stage**, or **Filter Skill Tier**.
5. Toggle **Overdue Only** to isolate tickets past the 120-minute **Service Level Agreement (SLA)** threshold, or toggle **Show Archived** to view voided tickets.

**Expected result:** Only matching tickets appear, with urgent preempts and highest SLA elapsed times sorted to the top, and **Workload** cards show each technician's **Active capacity** out of 4.

### Move a ticket to a new lifecycle stage

**Prerequisites:** Open **Ops Hub** (`#/ops`) in **Kanban** view.

1. Locate the ticket card you want to advance.
2. Open the **Move stage for &lt;Ticket ID&gt;** dropdown on that card.
3. Select the target stage (for example, `Diagnosis` or `In Repair`).

**Expected result:** The ticket moves to the new column and logs a `STAGE_TRANSITION` audit event; if a **Hard Gates** rule blocks the move, a gate alert banner explains which requirement to clear first.

### Flag an urgent walk-in preempt

**Prerequisites:** Open **Ops Hub** (`#/ops`) in **Kanban** view.

1. Locate the urgent walk-in ticket card.
2. Click **Mark Urgent Walk-in Preempt** (click **Preempted** again to clear the flag).

**Expected result:** The card displays the **Urgent Preempt** badge and floats to the top of its column.

### Edit ticket details from Operations Hub

**Prerequisites:** Open **Ops Hub** (`#/ops`) in **Kanban** or **List** view.

1. Click **Edit** on the target ticket.
2. Update **Priority**, **Customer Name**, **Phone / WhatsApp**, **Cosmetic Notes**, or **Primary Symptom Summary** in the **Edit Ticket** sheet.
3. Click **Save Changes**.

**Expected result:** The sheet closes, the ticket reflects your edits, and a `TICKET_UPDATED` audit entry records the change.

### Reassign a technician or change the skill tier

**Prerequisites:** Sign in as any role with `ops` access and open **Ops Hub** (`#/ops`) in **Kanban**, **List**, or **Workload** view (all roles with `ops` access can open **Reassign**; the button is highlighted for `lead_tech`, `owner`, and `superadmin`).

1. Click **Reassign** on the target ticket.
2. Choose a specialist from **Assigned Technician**.
3. Choose the required tier (`L1`–`L4` or `Outsource`) from **Required Skill Tier**.
4. Click **Apply Assignment**.

**Expected result:** The ticket updates its assigned technician and skill badge, updates **Workload** counts, and logs `TICKET_REASSIGNED`.

### Archive or void a ticket with an audit reason

**Prerequisites:** Open **Ops Hub** (`#/ops`) on a non-archived ticket.

1. Click **Archive** on the ticket card or list row.
2. Type a mandatory explanation in **Void / Archive Reason**.
3. Click **Archive / Void Ticket**.

**Expected result:** The ticket closes, hides from the active queue, and displays an **Archived** badge only when **Show Archived** is active.

### Review pending approvals from Operations Hub

**Prerequisites:** Sign in as `owner`, `lead_tech`, or `superadmin` with at least one pending approval for your role.

1. Open **Ops Hub** (`#/ops`) and locate the **Pending Approvals Queue** card.
2. Click **Review & Decide** on any request.
3. Enter optional approval notes — or a mandatory reason if rejecting — in **Decision Notes / Rejection Reason**.
4. Click **Approve** or **Reject**.

**Expected result:** The approval updates status, executes its linked operational action, and appends a decision record to the audit log.

## Intake and Layer 0.5 Triage

Register walk-in devices, capture pre-repair custody baselines, and clear safety or ownership holds in **Intake** (`#/intake`).

### Create a walk-in repair ticket and generate a QR custody slip

**Prerequisites:** Sign in as `cs_sari` or `superadmin` (or `owner` in **Solo Counter** mode) and open **Intake** (`#/intake`) on the **Walk-In Intake & Custody** tab.

1. On **Step 1 · Customer & Device Details**, enter **Customer Name**, **Phone / WhatsApp**, **Device Brand**, **Device Model**, and a valid 15-digit IMEI into **IMEI 1** (or check **IMEI_UNVERIFIED (Dead phone)**), optionally click **Check GSMA / Kemenperin**, and click **Next**.
2. On **Step 2 · Safety Screening & Reported Problem**, check **Liquid (T01)** or **Swollen Batt (T02)** if applicable, type or tap a symptom chip (such as `baterai kembung` or `kena air`), select the matching **Smartphone Repair Ontology (SRO)** playbook card so the estimate updates, and click **Next**.
3. On **Step 3 · Physical Condition & Quick Check**, click damaged zones on the keyboard-accessible 2D cosmetic wireframe, toggle **LCI Triggered (Red)** if tripped, mark captured photo slots (`1`–`6`), choose **Bootable** or **Dead / Locked** on the 15-point checklist, and click **Next**.
4. On **Step 4 · Screen Unlock & Customer Consent**, choose **Device Access Mode** (respecting active `passcodePolicy`), check customer waivers/consents, type the customer's name in **Customer E-Signature**, and click **Next**.
5. On **Step 5 · Review & Generate Claim Slip**, verify the captured summary and click **Create Walk-In Ticket & Generate QR Slip** (**Quick Response (QR)**).

**Expected result:** A new ticket is created in `triage_hold` (if liquid or swollen battery is checked) or `diagnosis`, persists all captured custody/consent fields, and displays the **Custody & Triple QR Claim Slip Preview**.

### Run Layer 0.5 safety triage steps T01 to T08

**Prerequisites:** Open **Intake** (`#/intake`) and switch to the **Layer 0.5 Triage (T01–T08)** tab.

1. Pick the target ticket from **Select Ticket for Triage**.
2. Read step **T01** (liquid exposure) and click **YES** or **NO**.
3. Read step **T02** (swollen or overheating battery) and click **YES** or **NO**.
4. Continue answering steps **T03** through **T08** with **YES** or **NO** (note that **T03** stays disabled under **Hard Gates** if `T01` or `T02` triggered a `SafetyHold`, and answering **YES** to **T04** triggers a `LOCK_HOLD`).

**Expected result:** Each step records your answer and displays its recommended SRO route; answering **NO** to both **T01** and **T02** automatically clears an active `SafetyHold`.

### Mitigate a SafetyHold and log B3 hazmat disposal

**Prerequisites:** Select a ticket with **SafetyHold ACTIVE** on **Intake** (`#/intake`) -> **Layer 0.5 Triage (T01–T08)**.

1. Locate the **SafetyHold: T03 Power-On / Charging Hard-Locked** card.
2. Enter your isolation and hazardous waste (**Bahan Berbahaya dan Beracun (B3)**) disposal steps into **SafetyHold mitigation notes** (never use a heat gun on a swollen battery).
3. Click **Mitigate SafetyHold & Log B3 Hazmat**.

**Expected result:** The active SafetyHold clears, hazardous waste (B3) disposal records as completed for swollen battery cases, **T03** unlocks, and the ticket advances to `diagnosis` (unless a `LOCK_HOLD` is also active).

### Clear a LOCK_HOLD ownership gate

**Prerequisites:** Select a ticket with **LOCK_HOLD ACTIVE** or **Factory Reset Protection (FRP)** (`KB-C10-02`) on **Intake** (`#/intake`) -> **Layer 0.5 Triage (T01–T08)**.

1. Locate the **KB-C10-02 Ownership & Stolen-Check Gate (LOCK_HOLD)** card.
2. Verify the customer's Indonesian national ID card (KTP) and original purchase proof, then check **Ownership Verified (KTP + Invoice)**.
3. Confirm the IMEI blacklist check is clean, then check **Stolen / Blacklist Check Passed**.
4. Click **Verify Ownership & Unlock Gate**.

**Expected result:** When both boxes are checked, `LOCK_HOLD` clears, SLA unpauses, and the ticket advances to `diagnosis`; submitting with either box unchecked keeps `LOCK_HOLD` active and marks the device `LegalDeath`.

### Edit customer and device details on an existing ticket

**Prerequisites:** Sign in as `cs_sari`, `superadmin`, or `owner` (when **Solo Counter** mode is active) and open **Intake** (`#/intake`) with an existing ticket selected.

1. Click **Edit Customer / Device Info** in the section header.
2. Update **Customer Name \***, **Phone / WhatsApp \***, **Cosmetic Notes**, or **Symptom Summary**.
3. Click **Save Info**.

**Expected result:** The ticket updates across all modules without creating a duplicate record.

## Diagnosis and Bench Execution

Run structured diagnostics, inspect board telemetry, confirm preflight gates, and execute repairs in **Bench** (`#/bench`).

### Run a Value of Information diagnostic test and check Bayesian probabilities

**Prerequisites:** Sign in as any technician (`L1`–`L4`), `lead_tech`, or `superadmin`, select a ticket, and open **Bench** (`#/bench`) -> **Hypothesis & Telemetry**.

1. Inspect the 4 fault hypotheses and Shannon entropy (`H`) in the **Bayesian Fault Probabilities** card.
2. Locate the highest-ranked unlocked test in **VoI-Ranked TestCatalog** (**Value of Information (VoI)**).
3. Click **Run Test** on that row.

**Expected result:** A telemetry record appends to the ticket, Shannon entropy drops, and the 4 fault probabilities recalculate immediately.

### Parse and scrub PII from a crash log

**Prerequisites:** Open **Bench** (`#/bench`) -> **Hypothesis & Telemetry** (`L1` or higher).

1. Paste a `panic-full` or `adb` log into **Panic or ADB log input** (or use the preloaded sample).
2. Click **Parse & Scrub PII**.
3. Review the detected fault signature and verify that IMEIs, phone numbers, and emails show `[REDACTED_*]`.
4. Click **Log to Telemetry**.

**Expected result:** The **Personally Identifiable Information (PII)**-scrubbed crash summary saves directly to the ticket's telemetry log.

### Log Diode Mode or DCPS telemetry

**Prerequisites:** Sign in as `tech_budi` (`L3`), `tech_budi_l4` (`L4`), `lead_arif`, or `superadmin` and open **Bench** (`#/bench`) -> **Hypothesis & Telemetry**.

1. Click **Log Telemetry Reading** to open the **Add Telemetry Reading** sheet (or use the inline form inside **Diode Mode (redOnGround) & Telemetry Log**).
2. Select `diode_mode` or `dcps_rail` from **Telemetry Kind** (**Direct Current Power Supply (DCPS)**).
3. Enter the probe point in **Rail / Probe Label** (for example, `VDD_MAIN`) and the reading in **Measured Reading** (for example, `0.002V` or `OL`).
4. For Diode Mode, confirm **redOnGround polarity verified** is checked.
5. Click **Save Telemetry Reading** (or **Add Telemetry** in the inline form).

**Expected result:** The reading appends to the telemetry table with an automatic classification (`SHORT`, `NOMINAL`, `OPEN`, or `LEAKAGE / ABNORMAL`) and updates the 5-stage DCPS cards.

### Harvest a donor board IC at tier L4

**Prerequisites:** Sign in as `tech_budi_l4` (`L4`), `lead_arif`, or `superadmin` and open **Bench** (`#/bench`) -> **Hypothesis & Telemetry**.

1. Scroll to the **Donor IC Harvesting & Master Board Recovery** card and verify the **L4 Unlocked** badge.
2. Locate an available **Integrated Circuit (IC)** on a matching donor board.
3. Click **Harvest &lt;IC Name&gt;**.

**Expected result:** The IC marks as harvested for the active ticket, disables further harvesting, and appends a `DONOR_IC_HARVEST` event to the audit log.

### Confirm the Preflight Hard Gate

**Prerequisites:** Open **Bench** (`#/bench`) -> **Preflight & Bench Execution** on a ticket with an approved quote (or warranty claim), reserved part, cleared hazard/B3 log, and backup consent.

1. Check all 4 indicators inside **Preflight Hard Gate**: **Quote Approved**, **Parts Reserved**, **Hazard / B3 Clear**, and **Backup & Access Consent**.
2. Click **Confirm Preflight Gate**.

**Expected result:** The badge updates to **Preflight Passed** and records the preflight gate as completed for the active repair issue.

### Complete the SOP checklist, milestone photos, part swap, and calibration

**Prerequisites:** Sign in as `tech_andi` (`L2`) or higher and open **Bench** (`#/bench`) -> **Preflight & Bench Execution**.

1. Check off each step (`#1` through `#N`) in **Step-Gated SOP Checklist** (**Standard Operating Procedure (SOP)**).
2. Toggle **Disassembly**, **Mid-Repair**, and **Post-Seal** in **Bench Milestone Photos** so each reads **Captured**.
3. Under **Part Serial Swap & Calibration**, pick a reserved item from **Serialized PartInstance**, type your work summary in **Repair action description**, and click **Record Repair Action** (or click **Log Repair Action** to use the guided sheet).
4. Select **True Tone**, **Repair Assistant**, or **BMS** (**Battery Management System (BMS)**), enter verification details in **Calibration notes**, and click **Complete Calibration**.

**Expected result:** The serialized part action logs with its calibration note, and any prior **Quality Assurance (QA)** checks on this issue automatically invalidate (`Prior QualityCheck Items Invalidated`) so fresh QA verification runs before handover.

### Flag a dead-on-arrival part to Vendor RMA

**Prerequisites:** Sign in as `L2` or higher on **Bench** (`#/bench`) -> **Preflight & Bench Execution**.

1. Locate **Vendor RMA (Defective Part)** inside **Mid-Repair Exception Actions**.
2. Type the failure detail into **DOA defect reason** (**Dead on Arrival (DOA)**).
3. Click **Flag Part DOA → Vendor RMA**.

**Expected result:** The part quarantines (`quarantined_doa`), a `Pending_Return` **Return Merchandise Authorization (RMA)** appears in Inventory Procurement, and a `RETURN` ledger entry is recorded.

### Log shop breakage to the breakage ledger

**Prerequisites:** Sign in as `L2` or higher on **Bench** (`#/bench`) -> **Preflight & Bench Execution**.

1. Locate **Shop Breakage Ledger (Never billed to customer)** inside **Mid-Repair Exception Actions**.
2. Enter what broke during handling in **Shop breakage notes**.
3. Click **Log Shop Damage → Breakage Ledger**.

**Expected result:** A `SHOP_DAMAGE` movement posts to the stock ledger and Owner Analytics loss table without adding any charge to the customer invoice.

### Escalate a ticket to a higher skill tier or Lead Technician

**Prerequisites:** Open **Bench** (`#/bench`) on a ticket that exceeds your skill tier or hits the 80% (24-minute) diagnosis timebox warning.

1. Click **Request Escalation / Lead Review** in the **Technician Skill Tier** banner (or **Escalate to L3/L4 / Lead Tech** inside any tier-locked card).
2. Select the required level in **Target Skill Tier**.
3. Choose a specialist or `Arif (Lead Technician)` in **Assign To Specialist / Lead**.
4. Enter your findings in **Escalation Findings / Timebox Notes**.
5. Click **Escalate & Reassign Ticket**.

**Expected result:** The ticket reassigns to the selected specialist, updates its required skill tier, and logs an escalation audit entry.

### Toggle 10-inch Tablet Split-View

**Prerequisites:** Open **Bench** (`#/bench`).

1. Click **10" Tablet Split-View** in the section header (click **10" Tablet Split-View: ON** to return to single-column layout).
2. Use the reference panel to read the SRO guide, click screw pins **S1** through **S5** on **Interactive SVG Screw Map** (**Scalable Vector Graphics (SVG)**), or check **Diode Mode Reference**.

**Expected result:** Your active bench tab stays visible beside the SRO playbook, screw map, and diode reference table.

## Quoting, POS, and Handover

Manage customer pricing, re-consent approvals, split **Point of Sale (POS)** payments, shift cash-ups, verified handovers, warranties, and abandoned device notices in **Quoting & POS** (`#/pos`).

### Check Beyond Economical Repair ratio and send a Trade-In offer

**Prerequisites:** Sign in as `cs_sari`, `owner`, or `superadmin` and open **Quoting & POS** (`#/pos`) -> **1. Quotes & Repair Value**.

1. Select the target ticket from the **Select Ticket** dropdown (for example, `TKT-2026-009`).
2. Read the repair value alert banner (**Repair Exceeds 65% of Device Value** when the **Beyond Economical Repair (BER)** ratio exceeds 65%).
3. If the ratio exceeds 65%, click **Offer Trade-In / Refurbish**.

**Expected result:** A trade-in and refurbishment offer queues into the customer notification outbox using the active shop communication channel.

### Create, revise, reject, or delete a quotation

**Prerequisites:** Open **Quoting & POS** (`#/pos`) -> **1. Quotes & Repair Value** on a ticket without an approved quote.

1. To create or revise a quote, click **Create Quote** (or **Create / Revise Quote**), fill in **Tier Label**, **Part Grade**, cost/price fields, **Warranty (Days)**, and **ETA (Hours)** (click **+ Add Quotation Tier** or **Remove** as needed), then click **Save Quotation**.
2. To preview a standardized printout, click **Quote Summary Preview** and click **Close** when done.
3. To decline or reject an unapproved quote (with an optional diagnostic fee), click **Decline Quote**, enter a mandatory reason and diagnostic fee, and click **Confirm Decline**.
4. To remove an unapproved draft quote, click **Delete Quote**, then confirm in **Delete Unapproved Quotation**.

**Expected result:** Saving increments the quotation version (`v+1`), moves the ticket to `awaiting_approval`, and pauses SLA; declining moves the ticket to `ready_for_pickup`; deleting clears the draft.

### Approve a Multi-Tier or Single Itemized quotation

**Prerequisites:** Sign in as `cs_sari`, `owner`, or `superadmin` and open **Quoting & POS** (`#/pos`) -> **1. Quotes & Repair Value**. Use this flow when recording a walk-in counter approval; for remote self-service customer approval and e-signature, see [Track progress, decide quotes, and pay QRIS in the standalone Customer Portal](#track-progress-decide-quotes-and-pay-qris-in-the-standalone-customer-portal).

1. When **Multi-Tier Quote** is active, check **Include Secondary Fault (+Rp 250.000)** if needed, then click **Approve &lt;Tier Label&gt;** on the customer's chosen tier (for example, **Genuine OEM**, **Refurbished OEM**, or **Aftermarket High**).
2. When **Single Itemized** is active, fill in the cost/price fields and **Warranty (Days)**, click **Send Itemized Quote**, and click **Approve Quote**.

**Expected result:** The quotation marks **Approved**, the ticket moves to `in_repair`, and the SLA clock resumes.

### Send a mid-repair photo re-consent quotation

**Prerequisites:** Open **Quoting & POS** (`#/pos`) -> **1. Quotes & Repair Value** on an active repair ticket with a newly discovered fault.

1. Locate **Mid-Repair Photo Re-Consent**.
2. Describe the secondary finding in **Mid-repair finding note** and enter the extra amount in **Additional cost IDR**.
3. Click **Send Re-Consent (v+1)**.

**Expected result:** An immutable `v+1` quotation is issued with the added labor cost, the ticket moves to `awaiting_approval`, SLA pauses, and a customer alert queues in the outbox.

### Decline a quotation and charge a diagnostic fee

**Prerequisites:** Open **Quoting & POS** (`#/pos`) -> **1. Quotes & Repair Value** on an unapproved ticket.

1. Click **Decline Quote** to open the unified decline dialog.
2. Enter the inspection fee in **Diagnostic fee (IDR)** (default `100000`) and a mandatory reason.
3. Click **Confirm Decline**.

**Expected result:** The quotation marks `declined`, reserved parts release, the ticket moves to `ready_for_pickup`, and POS checkout bills only the diagnostic fee.

### Process unified repair and retail split checkout

**Prerequisites:** Open **Quoting & POS** (`#/pos`) -> **2. Checkout & Handover** on an unpaid ticket.

1. On **Step 1 · Bill & Add-Ons**, optionally add or remove retail accessories (**Ceramic Tempered Glass**, **20W USB-C PD Fast Charger**, or **MagSafe Shockproof Case**), enter any authorized **Discount (IDR)** (clamped at 15% for `front_desk`) and **Deposit / Credit Applied (IDR)**, verify **Subtotal**, **PPN (11% included)** (**Value-Added Tax (PPN)**), and **Total Due**, then click **Continue to Payment**.
2. On **Step 2 · Split Payment & Receipt**, click **50% Cash + 50% QRIS** or **Full Cash**, or type custom split amounts across **Cash (IDR)**, **QRIS (IDR)** (**Quick Response Code Indonesian Standard (QRIS)**), **Bank Transfer (IDR)**, and **Midtrans / Xendit Link (IDR)**.
3. Click **Process Split Checkout**.
4. Click **Thermal Receipt (80mm)** or **Formal Invoice PDF** (**Portable Document Format (PDF)**) to inspect the receipts, then click **Close** and advance to **Step 3 · Handover & Warranty**.

**Expected result:** A paid invoice (`INV-2026-XXX`) attaches to the ticket including all retail cart items, discounts, and deposits, displays the **Paid** badge, and unlocks both receipt previews.

### Submit an end-of-shift cash count

**Prerequisites:** Open **Quoting & POS** (`#/pos`).

1. Click **End-of-Shift Cash Count** in the module header to open the slide-over drawer.
2. Type the physical cash drawer total into **Counted Cash (IDR)**.
3. Enter optional handover remarks in **Shift Notes**.
4. Click **Submit Cash Count**.

**Expected result:** Only after submission does the drawer reveal **Expected Cash**, **Counted Cash**, and **Variance**, and logs a `SHIFT_CASH_UP` audit entry.

### Complete a verified OTP customer handover

**Prerequisites:** Open **Quoting & POS** (`#/pos`) -> **2. Checkout & Handover** on a `ready_for_pickup` ticket (such as `TKT-2026-007`) and proceed to **Step 3 · Handover & Warranty**.

1. Check all 4 **Customer Co-Test Confirmation** boxes (strictly unchecked by default): **Display & Touch Verified**, **Charging & Battery Verified**, **Speaker & Mic Verified**, and **Biometrics & Camera Verified**.
2. Ask the customer for their pickup verification code (or click **Show OTP** to reveal the masked demo code) and enter it into **Handover OTP code** (**One-Time Password (OTP)**).
3. Click **Complete Handover**.

**Expected result:** The ticket transitions to `closed`, **DeviceAccess Passcode Vault** updates to **Purged / Cleared**, and **Digital Warranty Card** activates with status **ISSUED / ACTIVE**.

### Open and approve a linked Rp 0 warranty return

**Prerequisites:** Select a closed or previously serviced ticket on **Quoting & POS** (`#/pos`) -> **3. Warranty Claims**.

1. Walk through the 2-step **Open Linked Warranty Return (Rp 0)** wizard: confirm the source ticket on Step 1, enter the returning issue in **Warranty return reason** on Step 2, and click **Open Linked Warranty Return (Rp 0)**.
2. Sign in as `owner` or `superadmin`, locate **Rp 0 Warranty Coverage Approvals**, and click **Review Rp 0 Warranty**.
3. Enter notes in **Decision Notes / Rejection Reason** and click **Approve** or **Reject**.

**Expected result:** Step 1 creates a brand-new `Rp 0` ticket linked via `priorTicketId` (keeping the original ticket immutable) plus a pending approval; step 3 records the commercial decision.

### Send abandoned device aging notices

**Prerequisites:** Open **Quoting & POS** (`#/pos`) -> **4. Uncollected Devices**.

1. Toggle simulation controls if desired (**Live Age**, **+35d Sim**, **+65d Sim**, or **+95d Sim**) to inspect tickets across the `<30d`, `>30d (Reminder)`, `>60d (Storage Fee)`, and `>90d (Unclaimed / Hibernation)` buckets.
2. Click **Send Notice** on any overdue ticket row.

**Expected result:** A pickup reminder logs immediately to the customer notification outbox.

## 4-Valued QA, QC, and Rework

Verify post-repair quality against intake baselines, enforce Four-Eyes **Quality Control (QC)** sign-offs, and route regressions in **QA / QC** (`#/qa`).

### Record 4-valued QA outcomes with mandatory block reasons

**Prerequisites:** Sign in as `qc_nadia`, a technician, `lead_arif`, `superadmin`, or `owner` (when **Solo Counter** mode is active) and open **QA / QC** (`#/qa`).

1. Pick a ticket from **Select QA Ticket** (or click **Jump to TKT-2026-006 (QA)**).
2. On **Step 1 · 4-Valued Functional Inspection**, click **Pass**, **Fail**, **Unable to Test**, or **Not Applicable** for each checkpoint.
3. Whenever you select **Unable to Test** or **Not Applicable**, type the explanation in **Enter mandatory blockReason...** and click **Save Outcome**.

**Expected result:** Each checkpoint saves its 4-valued result, clears any prior invalidation badge, and immediately flags any `pass -> fail` regression with **REGRESSION (pass → fail)** and the **REGRESSION HARD BLOCK** alert.

### Route a failing or regressed ticket to coded Internal Rework

**Prerequisites:** Open **QA / QC** (`#/qa`) on a ticket with a failing checkpoint or active regression and advance to **Step 2 · Issue Disposition & OEM Calibration**.

1. Choose a root cause in **Coded Root Cause** (`PART_DEFECT`, `WORKMANSHIP`, `MISDIAGNOSIS`, `NEW_DAMAGE`, or `SOFTWARE_OS`).
2. Type actionable correction steps in **Bench Rework Instructions**.
3. Click **Send to Internal Rework**.

**Expected result:** The ticket increments its rework counter, returns to `in_repair`, and records an `INTERNAL_REWORK` audit event.

### Request a QA Pre-Existing Exception as QC Tester

**Prerequisites:** Sign in as `qc_nadia` (`qc_tester`) and open **QA / QC** (`#/qa`) -> **Step 2 · Issue Disposition & OEM Calibration** on a ticket with a disputed pre-existing failure.

1. Click **Request QA Exception**.
2. Explain the pre-existing condition and customer disclosure context in **Pre-Existing Defect & Disclosure Notes**.
3. Click **Submit Exception Request**.

**Expected result:** A pending **QA Exception Approval** card appears on the ticket and routes to `lead_tech`, `owner`, and `superadmin` for decision.

### Decide a QA Pre-Existing Exception as Lead Technician or Owner

**Prerequisites:** Sign in as `lead_arif`, `owner`, or `superadmin` on a ticket with a pending exception (such as `TKT-2026-006`). In default **Multi-Role Branch** mode, `owner` approves QA exceptions via **Ops Hub** → **Pending Approvals Queue** or **Admin & Settings** → **Approvals**, and accesses **QA / QC** (`#/qa`) directly only when **Solo Counter** mode is active.

1. To decide a submitted request, click **Review & Decide Exception** on the **Pending QA Exception Approval** card in **QA / QC** (`#/qa`) — or click **Review & Decide** in **Ops Hub** → **Pending Approvals Queue** or **Admin & Settings** → **Approvals** — enter notes in **Decision Notes / Rejection Reason**, and click **Approve** or **Reject**.
2. To record a direct waiver inside **QA / QC** (`#/qa`) -> **Step 2** instead (available to `lead_arif`, `superadmin`, and `owner` in **Solo Counter** mode), type the customer disclosure in **Customer disclosure note** and click **Approve Exception & Release (QC-2)**.

**Expected result:** Approving records the waiver, signs `QC-2`, and releases the ticket to `ready_for_pickup`; rejecting returns the ticket to `in_repair`.

### Verify calibration and complete 3-tier QC sign-off

**Prerequisites:** Open **QA / QC** (`#/qa`) on a ticket with zero unwaived regressions and cleared B3 hazmat checks.

1. On **Step 2 · Issue Disposition & OEM Calibration**, if **requiresCalibration** is active, click **Verify Calibration** so **Calibration & OEM pairing verified** marks checked, then advance to **Step 3 · Seal, Disclosures & Final Sign-Off**.
2. Check **LCI sticker inspected & intact post-repair** and enter or confirm **Tamper-Evident Warranty Seal**.
3. Check **Mandatory IP water-resistance non-recertification disclosure acknowledged** and (if aftermarket parts were used) **Non-OEM / aftermarket part disclosure (if applicable) acknowledged**.
4. Review the signed-in approver identity (read-only for non-spoofable Four-Eyes integrity) and click the tier button authorized for your role: **Sign Off QC-1** (technicians `L1`–`L4`, Lead Tech, Superadmin, or Owner in **Solo Counter** mode), **Sign Off QC-2** (QC Tester, Lead Tech, Superadmin, or Owner in **Solo Counter** mode), or **Sign Off QC-3** (customer co-test).

**Expected result:** Your sign-off, LCI state, tamper seal ID, and disclosures persist on the ticket and advance it to `ready_for_pickup`.

## Inventory, Donors, and Procurement

Manage physical stock, serialized parts, branch transfers, cycle counts, donor boards, test jigs, **Purchase Orders (POs)**, **Goods Receipt Notes (GRNs)**, and Vendor RMAs in **Inventory** (`#/inventory`).

### Reserve and consume parts in Serialized or Batch mode

**Prerequisites:** Sign in as `gudang_agus`, `owner`, or `superadmin`, open **Inventory** (`#/inventory`) -> **Stock, Fitment & Ledger**, and select the target ticket in the header **Active Ticket Context** dropdown.

1. Locate the required **Stock Keeping Unit (SKU)** using **Search SKU or model...**, **Filter category**, or **Filter part grade**.
2. Click **Reserve for &lt;Ticket ID&gt;** on the SKU row.
3. In **Serialized PartInstance** mode, locate an `available` or `reserved` item in **Serialized PartInstances** and click **Consume**.
4. In **Batch SKU Mode**, the serialized PartInstances table hides automatically and you can click **Consume Batch** directly on the catalog row.

**Expected result:** Reservations increment `reserved` stock and log a `RESERVE` movement; consuming decrements `onHand` stock, marks serialized items `installed`, and appends a `CONSUME` movement to the immutable ledger.

### Add, edit, or archive a stock SKU or supplier

**Prerequisites:** Sign in as `gudang_agus` (Warehouse — manages physical stock SKUs with unit costs hidden), `proc_maya` (Procurement — manages suppliers and views full unit costs), `owner`, or `superadmin` and open **Inventory** (`#/inventory`).

1. For a SKU on **Stock, Fitment & Ledger**, click **Add SKU**, fill in **Part Name**, **Category**, **Part Grade**, **Compatible Models (comma-separated)**, **Retail Price (IDR)** (plus **Unit Cost (IDR)** if your role sees costs), **Initial On-Hand**, **Reorder Point**, and **Supplier**, then click **Create SKU**.
2. For a supplier on **Suppliers, PO/GRN & Vendor RMA**, click **Add Supplier**, complete **Supplier Name**, **City**, **Lead Time (days)**, **Defect Rate (%)**, and **Rating (1–5)**, then click **Create Supplier**.
3. To modify an entry, click **Edit**, update fields, and click **Save Changes** or **Save Supplier**.
4. To soft-archive an entry, click **Archive**, type a mandatory audit reason, and confirm **Archive SKU** or **Archive Supplier** (toggle **Archived** to inspect hidden records).

**Expected result:** The catalog or supplier directory updates immediately and appends an audit entry (`SKU_CREATED`, `SUPPLIER_CREATED`, or archive record).

### Execute a multi-branch stock transfer

**Prerequisites:** Open **Inventory** (`#/inventory`) -> **Stock, Fitment & Ledger**.

1. Scroll to **Multi-Branch Stock Transfer**.
2. Select a **SKU**, choose different branches in **From** and **To**, and enter a positive **Qty**.
3. Click **Execute Transfer**.

**Expected result:** On-hand stock deducts from the source branch, adds to the destination branch, and appends a `TRANSFER` movement to the ledger.

### Submit and approve a Stock Opname count

**Prerequisites:** Open **Inventory** (`#/inventory`) -> **Stock, Fitment & Ledger**.

1. Click **Stock Opname** in the header (or **Submit Opname Count** in **Stock Opname Variance Records**).
2. Choose a part in **Select SKU**, type the shelf count in **Physical Counted Qty**, and explain any variance in **Audit Reason / Notes**.
3. Click **Submit Opname**.
4. Sign in as `owner` or `superadmin`, locate the pending request in **Pending PO & Stock Opname Approvals**, click **Review & Decide**, add optional notes (mandatory if rejecting), and click **Approve** or **Reject**.

**Expected result:** Submitting creates a pending variance record without changing stock yet; Owner approval adjusts branch on-hand stock to the physical count and logs an `ADJUST` movement.

### Harvest donor board ICs and log test jig cycles

**Prerequisites:** Open **Inventory** (`#/inventory`) -> **Donor Boards (Kanibal) & Test Jigs**.

1. In **Donor Boards (Kanibal) & IC Cross-Map**, click **Harvest for &lt;Ticket ID&gt;** on any available donor IC.
2. In **Known-Good Test Jig Registry**, click **Log Use** on an active test jig after each diagnostic cycle.

**Expected result:** The harvested IC updates to **Harvested (&lt;Ticket ID&gt;)** and logs `DONOR_IC_HARVEST`; test jig cycle count increments and automatically marks the jig **Retired** when it reaches its maximum cycle limit.

### Create, edit, cancel, and receive a Purchase Order

**Prerequisites:** Open **Inventory** (`#/inventory`) -> **Suppliers, PO/GRN & Vendor RMA**.

1. Click **Auto-Draft PO** on a low-stock suggestion, or select **SKU**, **Supplier**, and **Qty** under **Auto-Draft & Manual Purchase Order** and click **Create Purchase Order**.
2. To change quantity on an open PO, click **Edit Qty**, update **Order Quantity**, and click **Update Qty**.
3. To cancel an unreceived PO, click **Cancel PO**, enter a mandatory audit reason, and confirm **Cancel PO**.
4. If a PO requires commercial approval, sign in as `owner` or `superadmin` and approve it under **Pending PO & Stock Opname Approvals**.
5. When stock arrives physically, click **Receive GRN** on the open PO.

**Expected result:** Creating a PO calculates the special-order deposit from active shop policy; clicking **Receive GRN** marks the PO `received`, adds `qty` to branch on-hand stock, and logs a `RECEIPT` ledger entry.

### Create and advance a Vendor RMA

**Prerequisites:** Open **Inventory** (`#/inventory`) -> **Suppliers, PO/GRN & Vendor RMA**.

1. Click **Create Vendor RMA** under **Vendor RMA Quarantine Tracker**.
2. Select **Supplier** and **SKU**, optionally enter **Linked Ticket ID (Optional)**, fill in **Defect / Quarantine Reason**, and click **Submit RMA**.
3. When the defective part ships back, click **Mark Shipped** on the `Pending_Return` RMA card.
4. Once resolved by the vendor, click **Mark Credited** or **Mark Replaced** on the `Shipped` RMA card.

**Expected result:** The RMA progresses cleanly through `Pending_Return` -> `Shipped` -> `Credited` or `Replaced`.

## TKMS and SRO Ontology

Explore the **Technical Knowledge Management System (TKMS)**, 68 canonical SRO v2.1.0 playbooks, glossary, fault topology, field claims, and **JavaScript Object Notation for Linked Data (JSON-LD)** compliance validator in **TKMS & SRO** (`#/tkms`).

### Search and filter the 68 SRO playbooks

**Prerequisites:** Sign in as any technician (`L1`–`L4`), `lead_arif`, `qc_nadia`, or `superadmin` and open **TKMS & SRO** (`#/tkms`) -> **Playbooks (68)**.

1. Type a KB ID, fault class, or symptom into **Search KB ID, fault class, symptom, tag...**.
2. Narrow results with **Filter skill level**, **Filter service channel**, **Filter OS scope**, **Filter compliance gate**, or category pills (`All`, `C01`–`C14`).
3. As `owner`, `lead_arif`, or `superadmin`, click **Ontologist Dev-Mode** in the header to expose `Modality`, `Faults`, and `SLA Review` dates on each card (hidden from frontline technicians to keep playbooks uncluttered).
4. Click **Open Playbook →** on any card to read root causes, remediation steps, tools, and linked **Related** playbooks inside the inline Master-Detail Playbook Reader, then click **← Back to Playbooks**.

**Expected result:** Matching bilingual playbooks appear with active safety and legal gate badges, and the inline reader displays the complete SOP and related links without nested popups.

### Look up SKOS glossary terms and Indonesian synonyms

**Prerequisites:** Open **TKMS & SRO** (`#/tkms`) -> **SKOS Glossary (35)** (**Simple Knowledge Organization System (SKOS)**).

1. Enter an English term, Indonesian shop slang (such as `mati total` or `kembung`), or `sro:` identifier into **Search SKOS terms, Indonesian synonyms (e.g. mati total, kembung), or sro: IRIs...**.
2. Review the matching term cards, definitions, synonym badges, and `rdfs:seeAlso` ontology links.

**Expected result:** Matching terms from the 35-term glossary filter live as you type.

### Explore the fault topology diagram and hardware baselines

**Prerequisites:** Open **TKMS & SRO** (`#/tkms`) -> **Topology SVG & EOL / Quartet**.

1. Click any `KB-*` node inside the 10-edge fault topology diagram (`TOPO-01` through `TOPO-10`) to open its full playbook modal.
2. Review the 8 **End of Life (EOL)** state jurisdictions under **8 EOLState Jurisdictions (SQL / SHACL S2 Aligned)**.
3. Check standard reference readings in **sro:redOnGround Diode-Mode Baselines** and hardware pairing limits in **Cryptographic Quartet (KB-C12-03 / KB-C05-02b)**.

**Expected result:** Clicking any topology node opens its canonical SRO playbook, and all baseline engineering reference tables remain visible on one page.

### Promote an active ticket to a KB claim and manage claim approvals

**Prerequisites:** Open **TKMS & SRO** (`#/tkms`) -> **Claims Flywheel & RAG Copilot**.

1. Enter the device scope in **Scope tuple** and your verified finding in **Claim summary** (or leave blank to use the active ticket's symptom).
2. Click **Promote Active Ticket to KB Claim**.
3. To update or remove a claim, click **Edit** (fill in both **Claim Text (English)** and **Claim Text (Indonesian)**, then click **Save Claim**) or click **Delete** and confirm **Delete Claim**.
4. As `lead_arif`, `owner`, or `superadmin`, locate pending items in **Pending KB Claim Approvals**, click **Approve / Reject**, enter notes, and click **Approve** or **Reject**.

**Expected result:** Promoting creates a `CLM-*` provisional claim (`Wilson: 0.56`); Lead Tech or Owner approval marks the claim `Approved` in the audit chain.

### Query the Cited RAG Bench Copilot

**Prerequisites:** Open **TKMS & SRO** (`#/tkms`) -> **Claims Flywheel & RAG Copilot**.

1. Type a diagnostic question (for example, `swollen battery` or `ghost touch`) into **RAG Copilot query** (**Retrieval-Augmented Generation (RAG)**).
2. Click **Query KB**.
3. Click **Inspect** on any cited result card to open its underlying SRO playbook.

**Expected result:** Grounded playbooks and claims meeting the 45% token overlap threshold appear with citations; unsupported queries trigger **Strict Abstention / Refusal — Insufficient Grounded Evidence** and append to **Zero-Hit Backlog**.

### Switch TKMS ingestion mode and validate VisitSnapshot JSON-LD

**Prerequisites:** Open **TKMS & SRO** (`#/tkms`) -> **Ingestion & VisitSnapshot JSON-LD**.

1. Click **Link-First IP-Safe** or **Multimodal Scraper AI** under **Content Ingestion Pipeline**.
2. When **Multimodal Scraper AI** is active, click **Run Keyframe CV + Whisper + PDF OCR Simulator** to simulate automated claim extraction.
3. Under **Live VisitSnapshot JSON-LD & Section 10 Validator**, toggle **ownershipVerified**, **stolenCheckPassed**, **b3HazmatDisposalLogged**, and **originalImeiVerified** to test rule validation against the active ticket.

**Expected result:** The ingestion workspace switches immediately between link-first tools and the scraper simulator, and the validator updates between **Section 10 PASS** and **Section 10 VIOLATION** on the PII-redacted JSON-LD payload.

## Extended Channels and Customer Portal

Coordinate omnichannel customer updates, Mail-In, On-Site, Trade-In, B2B Fleet, Loaner, and Outsource workflows in **Channels** (`#/channels`), and run self-service actions in `#/portal`.

### Preview the Customer Portal and send an outbox notification

**Prerequisites:** Sign in as `cs_sari`, `owner`, or `superadmin` and open **Channels** (`#/channels`) -> **Customer Portal & Outbox**.

1. Choose a ticket from **Portal Ticket** inside **Customer Portal Preview**.
2. Optionally test customer actions in the preview: pick a quotation tier, type a name in **Digital E-Signature (Full Name)**, click **Approve & E-Sign** (or **Decline**), or click **Simulate QRIS Payment**.
3. In **Omnichannel Notification Composer**, select **WHATSAPP**, **SMS** (**Short Message Service (SMS)**), or **EMAIL** (or click **Reset Policy Template** to restore the active policy default).
4. Edit the message text in **Template Message** and click **Send Notification**.

**Expected result:** The message appends to **Notification Outbox Log** and immediately appears in the customer's **WhatsApp Updates** thread on `#/portal`.

### Create, edit, advance, or archive an extended channel order

**Prerequisites:** Sign in as `cs_sari`, `owner`, or `superadmin` and open **Channels** (`#/channels`).

1. Click **New Channel Order** in the header.
2. Select **Channel Type** (**Mail-In Repair**, **On-Site Dispatch**, **Trade-In & Refurb**, **B2B Fleet & Insurance**, **Loaner Unit**, or **L3/L4 Outsource**), enter **Reference Code**, **Order Title**, the type-specific detail field, and optional **Linked Ticket (Optional)**, then click **Create Order**.
3. On the order card, check any operational checklists (such as the 4 Mail-In unboxing boxes or 3 On-Site van inventory items) and click a status button (for example, `unboxing_video_verified`, `otp_handover_done`, or `returned`) to advance the workflow.
4. Click **Edit** to update fields and click **Save Changes**, or click **Archive**, enter a mandatory **Archive Reason**, and confirm **Archive Order** (toggle **Show Archived** to view archived orders).

**Expected result:** The app switches automatically to the matching channel tab, updates status badges live (including unlocking **Loaner Return Gate** when set to `returned`), and logs archive actions.

### Preview a NIST SP 800-88 wipe certificate or B2B NET-30 invoice

**Prerequisites:** Sign in as `cs_sari`, `owner`, or `superadmin` and open **Channels** (`#/channels`).

1. For a Trade-In wipe certificate, open **Trade-In & Refurb** and click **Preview Certificate** on a certified device card (**National Institute of Standards and Technology (NIST)** SP 800-88).
2. For a corporate fleet statement under 30-day corporate invoice terms (`NET-30`), open **B2B Fleet & Insurance** and click **PDF Preview** inside **NET-30 Consolidated Invoice & Evidence Pack**.
3. Click **Close** after reviewing the document modal.

**Expected result:** The modal displays the complete sanitization certificate or consolidated NET-30 evidence pack for verification.

### Track progress, decide quotes, and pay QRIS in the standalone Customer Portal

**Prerequisites:** Sign in as `customer_dimas` (or use Superadmin **View As Role** -> **Customer Portal**) to open `#/portal`.

1. Review your ticket in **Your Repair Ticket** (customer accounts such as `customer_dimas` see only their linked tickets like `TKT-2026-003`, while Superadmin **View As Role** -> **Customer Portal** lists all non-archived tickets for support inspection; switching tickets resets the e-signature, decline form, and quotation selection) and inspect **Live Repair Timeline**.
2. When a quotation status is `sent`, choose a repair tier radio option, enter your full name in **Type full name to e-sign**, and click **Approve Quote**.
3. To decline instead, click **Decline**, enter a reason in **Reason for declining...**, and click **Confirm Decline**.
4. Under **Payment & Digital Warranty**, click **Simulate QRIS Payment** and note your pickup **OTP** badge.
5. Under **WhatsApp Updates**, type a message in **Reply to Budi CS...** and click **Send**.

**Expected result:** Approving moves the shop queue to `in_repair`, declining moves it to `ready_for_pickup`, QRIS payment generates an invoice and activates the warranty notice, and your reply posts to the shop outbox.

## Analytics, KPIs, and Commissions

Review operational metrics, simulate technician payouts, and generate Indonesian and international accounting **Comma-Separated Values (CSV)** exports across three focused tabs (**Overview**, **Commissions**, and **Tax & Accounting Export**) with global **Branch** and **Date Range** (`All Time`, `Last 30 Days`, `Last 7 Days`) filters in **Analytics** (`#/analytics`).

### Simulate technician commission payouts

**Prerequisites:** Sign in as `owner`, `superadmin`, `lead_arif`, or `proc_maya` and open **Analytics** (`#/analytics`) -> **Commissions**.

1. Click **Tiered Profit-Split** (awards a +5% bonus when completed jobs >= 2 and redo count = 0) or **Flat Rate**.
2. Adjust **Split %** (`0`–`100`) and **Redo Penalty (Rp)**.

**Expected result:** Every technician's **Effective %**, **Payout (Rp)**, and **Total Commission Pool** recalculate immediately from the live staff roster (profit figures stay masked for non-financial roles).

### Copy or download an accounting and tax CSV export

**Prerequisites:** Open **Analytics** (`#/analytics`) -> **Tax & Accounting Export** (sign in as `owner` or `superadmin` for unmasked **Cost of Goods Sold (COGS)** audit).

1. Open **Accounting Export Format** and select `Jurnal.id`, `Accurate`, `DJP Coretax / e-Faktur CSV` (Indonesian tax authority export), `QuickBooks`, or `Xero`.
2. Inspect the formatted preview table (or toggle **Raw CSV Text**), verifying that cost-masked roles see redacted cost/margin columns and anonymized customers render as `REDACTED-UU-PDP` in Coretax format.
3. Click **Copy CSV** to copy to your clipboard or **Download CSV** to save `budi-repair-<format>-<branchId>.csv`.

**Expected result:** **Copy CSV** confirms via toast notification, and **Download CSV** downloads a ready-to-import CSV file scoped to your selected branch and date range.

## Admin and Shop Settings

Review pending approvals, configure the 8 shop operating policies, manage staff and branches, audit hash-chain integrity, execute confirmed UU PDP PII erasure, and inspect SQLite diagnostics across five focused tabs in **Admin & Settings** (`#/admin`).

### Toggle any of the 8 Shop Operating Policies

**Prerequisites:** Sign in as `owner` or `superadmin` and open **Admin & Settings** (`#/admin`) -> **Shop Settings**.

1. Locate any of the 8 plain-language policy cards under **Shop Operating Policies** (`1. Shop Operating Mode` through `8. Special-Order Part Deposit`).
2. Click the desired option button (for example, **Solo Counter** or **Flexible Kanban**).

**Expected result:** The policy switches live across all 10 modules immediately and appends a `POLICY_UPDATE` entry to the hash-chain audit log.

### Verify the hash-chain audit log

**Prerequisites:** Sign in as `owner` or `superadmin` and open **Admin & Settings** (`#/admin`) -> **Compliance & Audit**.

1. Locate **Tamper-Evident Hash-Chain Audit Log**.
2. Click **Verify Hash Chain**.

**Expected result:** The system recomputes every cryptographic SHA-256 `prevHash -> hash` link from genesis and displays **Intact (&lt;N&gt; entries verified)** (or flags any tampered index).

### Test the Offline PWA Sync Queue simulator

**Prerequisites:** Sign in as `superadmin` and open **Admin & Settings** (`#/admin`) -> **System Diagnostics** (Superadmin-only tab).

1. Locate **Offline PWA Sync Queue Simulator** (**Progressive Web App (PWA)**).
2. Click **Simulated: ONLINE** to toggle to **Simulated: OFFLINE**.
3. Click **+ Queue Stock Reserve (Conflict Demo)**, **+ Queue Intake Note**, or type a label in **Custom offline action label...** and click **Queue**.
4. Click **Sync Queue**.

**Expected result:** Queued items synchronize and log `OFFLINE_QUEUE_SYNC`; if the first queued action contains `reserve`, it demonstrates conflict handling with status `conflict` (`Server-authoritative stock already reserved.`).

### Execute a UU PDP PII erasure request

**Prerequisites:** Sign in as `owner` or `superadmin` and open **Admin & Settings** (`#/admin`) -> **Compliance & Audit**.

1. Scroll to **UU PDP No. 27/2022 DSR Erasure** (**Undang-Undang Pelindungan Data Pribadi (UU PDP)** **Data Subject Request (DSR)**).
2. Choose a customer from **Select Customer Record**.
3. Review the **Customer PII Projection** card and click **Execute DSR PII Erasure**.
4. Review the confirmation dialog showing the retained statutory tickets and invoice totals, type a mandatory **Legal / DSR Reference**, and click **Confirm Erasure**.

**Expected result:** The customer's name, phone, WhatsApp, email, KTP digits, and passcode vault token redact permanently (`PII Redacted`), statutory invoices remain intact for tax compliance, and `UU_PDP_DSR_ERASURE` logs to the audit chain.

### Create, edit, or deactivate user accounts

**Prerequisites:** Sign in as `owner` or `superadmin` and open **Admin & Settings** (`#/admin`) -> **Users & Branches**.

1. To create an account, click **Add User**, complete **Username**, **Display Name**, **Email**, **Role** (`superadmin` is visible only to Superadmin), at least one branch under **Branch Scope**, and **Initial Password** (with show/hide toggle), then click **Create User**.
2. To modify an account, click **Edit** on the user row, adjust fields (leave **New Password** blank to keep the existing password), and click **Save Changes**.
3. To disable or re-enable sign-in, click **Deactivate** (or **Activate**) on any non-protected row and click **Confirm Deactivate** (or **Confirm Activate**).

**Expected result:** The directory updates immediately, persists to the SQLite `users` table, and logs `USER_CREATED`, `USER_UPDATED`, or `USER_TOGGLE_ACTIVE` (`USR-SUPER` remains **Protected**). The same tab also displays the 3 branch switchers, Cost/Margin masking preview, and complete **Role Access & Privacy Matrix (All 12 Roles)**.

### Decide pending requests in the Approvals Queue

**Prerequisites:** Sign in as `owner` or `superadmin` and open **Admin & Settings** (`#/admin`) -> **Approvals** (defaults to **Pending**).

1. Click **Pending**, **Approved**, **Rejected**, or **All** under **Filter Approvals**.
2. Click **Review & Decide** on any pending request (displayed with plain-language labels such as **Purchase Order**, **Stock Count Adjustment**, **Quality Check Exception**, **Warranty Return (Rp 0)**, or **Repair Guide Promotion**).
3. Enter optional approval notes — or a mandatory reason if rejecting — in **Decision Notes / Rejection Reason**.
4. Click **Approve** or **Reject**.

**Expected result:** The decision automatically runs its linked shop action (ordering a PO, adjusting opname stock, releasing or returning a QA ticket, recording warranty coverage, or approving a KB claim) and appends to the audit log.

### Run read-only SQL queries and export or import SQLite snapshots

**Prerequisites:** Sign in as `superadmin` (exit any active **View-As** session) and open **Admin & Settings** (`#/admin`) -> **System Diagnostics** (or click **Demo Tools** -> **Open DB Inspector** in the topbar).

1. Wait for the **DB: ready** badge and tap any card under **Table Row Counts (tap to query)** or any preset button (**Tickets**, **Users**, **Approvals**, **SKUs**, **PRAGMA**), or type a read-only **Structured Query Language (SQL)** `SELECT`, `WITH`, `PRAGMA`, or `EXPLAIN` query in **SQL Query**.
2. Click **Run Query** to inspect rows and execution time.
3. Click **Export .sqlite** to flush pending changes immediately and download the complete 27-table `budi-repair-shop.sqlite` backup.
4. Click **Import .sqlite**, choose a `.sqlite` or `.db` snapshot (including older 24-table backups), and confirm in the dialog to restore that snapshot directly into your live workshop screens and persist it across subsequent clicks and page reloads.

**Expected result:** Query results render in a scrollable table with row count and elapsed milliseconds; write keywords (`INSERT`, `UPDATE`, `DELETE`, `DROP`) are blocked by the read-only guard, and confirmed `.sqlite` imports restore all live workshop screens immediately.
