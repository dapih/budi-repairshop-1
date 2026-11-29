# End-to-End Workflows by Role

This guide maps daily shop playbooks, permissions, and handoffs for all 9 actor groups in the Budi Repair Shop prototype. Every staff member and customer can see what they own, which guardrails apply, and who takes the ticket next. For step-by-step button clicks, follow the [How-To Guides](./how-to-guides.md); for complete screen and policy tables, consult the [Feature Reference](./feature-reference.md).

## End-to-End Shop Lifecycle and Handoffs

Every repair ticket moves through a structured chain of custody from walk-in check-in to verified **One-Time Password (OTP)** handover, with built-in safety, legal, and Four-Eyes approval checkpoints.

```mermaid
flowchart TD
    CUST["Customer (customer_dimas on #/portal)"]
    FD_IN["Front Desk / CS (cs_sari): Intake & Layer 0.5 Triage"]
    HOLD["SafetyHold / LOCK_HOLD Gate (T01, T02, T04)"]
    TECH["Technicians L1-L4 (tech_citra to tech_budi_l4): Bench Diagnosis & Repair"]
    LEAD["Lead Technician (lead_arif): Queue Dispatch, QA Exceptions & KB Claims"]
    WH["Warehouse (gudang_agus): Reserve, Consume, Transfer & GRN"]
    PROC["Procurement (proc_maya): PO Creation & Vendor RMA"]
    QC["QC / Tester (qc_nadia): Independent 4-Valued QC-2"]
    FD_OUT["Front Desk / CS (cs_sari): Quoting, Split POS & OTP Handover"]
    OWN["Owner / Manager (owner): Commercial Approvals, Margins & Policies"]
    SA["Superadmin (superadmin): Root Users, View-As & SQLite WASM"]

    CUST -->|"Drop-off device"| FD_IN
    FD_IN -->|"Liquid, swollen battery, or FRP lock"| HOLD
    HOLD -->|"Mitigated + B3 logged or Ownership verified"| TECH
    FD_IN -->|"Clean intake"| TECH
    TECH -->|"Needs part or serial"| WH
    WH -->|"Low stock or DOA part"| PROC
    PROC -->|"PO approval needed"| OWN
    OWN -->|"PO approved -> ordered"| WH
    TECH -->|"Exceeds skill tier or 80% timebox"| LEAD
    LEAD -->|"Reassigns tier or specialist"| TECH
    TECH -->|"Diagnostic estimate ready"| FD_OUT
    FD_OUT -->|"Sends quote via portal / WhatsApp"| CUST
    CUST -->|"Approves & e-signs quote"| TECH
    TECH -->|"Repair done + QC-1 self-check"| QC
    QC -->|"Regression or fail (Internal Rework)"| TECH
    QC -->|"Pre-existing defect exception request"| LEAD
    LEAD -->|"Approves waiver or rejects to rework"| QC
    QC -->|"Independent QC-2 pass"| FD_OUT
    FD_OUT -->|"Split POS checkout + QC-3 + OTP handover"| CUST
    OWN -.->|"Oversight, policies & UU PDP erasure"| FD_OUT
    SA -.->|"Platform governance & View-As support"| OWN
```

In plain text, the flow starts when a customer drops off a phone with Front Desk staff. Front Desk logs custody and runs Layer 0.5 triage; any liquid, swollen battery, or **Factory Reset Protection (FRP)** issue pauses at a safety or ownership gate before diagnosis begins. Technicians diagnose the device using the **Smartphone Repair Ontology (SRO)** knowledge base, request parts from Warehouse (backed by Procurement for **Purchase Orders (POs)** and **Return Merchandise Authorization (RMA)**), and escalate to the Lead Technician if the fault exceeds their skill tier. Front Desk sends the quotation to the customer on the Customer Portal, collects approval, and passes the job back to the bench for repair and **Quality Control (QC)** self-check (`QC-1`). An independent **Quality Assurance (QA)** tester runs four-valued `QC-2` verification, bouncing regressions back for coded rework or requesting a Lead Technician exception. Once `QC-2` passes, Front Desk processes split **Point of Sale (POS)** payment, completes OTP handover, and activates digital warranty coverage under Owner and Superadmin oversight.

| Actor Group | Demo Account | Default Route | Allowed Modules | Primary Handoff Target |
| :--- | :--- | :--- | :--- | :--- |
| Front Desk / Customer Service (CS) | `cs_sari` | `#/intake` | `ops`, `intake`, `pos`, `channels` | Technicians (`diagnosis`), Customer (`awaiting_approval` / `ready_for_pickup`) |
| Technicians L1–L4 | `tech_citra`, `tech_andi`, `tech_budi`, `tech_budi_l4` | `#/bench` | `ops`, `bench`, `qa`, `tkms` | Front Desk (quote ready), Lead Tech (escalation), QC Tester (`qa_qc`) |
| Lead Technician | `lead_arif` | `#/ops` | `ops`, `bench`, `qa`, `tkms`, `analytics` | Technicians (reassigned queue), QC Tester (waiver decision) |
| QC / Tester | `qc_nadia` | `#/qa` | `qa`, `ops`, `tkms` | Front Desk (`ready_for_pickup`), Technicians (`in_repair` rework), Lead Tech (exception) |
| Warehouse (Gudang) | `gudang_agus` | `#/inventory` | `inventory`, `ops` | Technicians (reserved serials), Procurement (low stock / DOA), Owner (opname approval) |
| Procurement | `proc_maya` | `#/inventory` | `inventory`, `analytics` | Owner (PO approval), Warehouse (inbound **Goods Receipt Note (GRN)**) |
| Owner / Manager | `owner` | `#/ops` | `ops`, `pos`, `analytics`, `inventory`, `channels`, `admin` | Procurement (approved POs), Warehouse (approved opname), Front Desk (approved warranty) |
| Superadmin | `superadmin` | `#/ops` | All 10 modules | All roles via **View-As** support and root administration |
| Customer | `customer_dimas` | `#/portal` | Standalone Customer Portal (`#/portal`) | Front Desk & Bench (quote approval, QRIS payment, WhatsApp reply) |

## Front Desk and Customer Service

Front Desk staff (`cs_sari`, role `front_desk`, branches `jkt-pusat` and `jkt-selatan`) own customer check-in, safety screening, quoting, checkout, extended channels, and final handover.

### What you own

You run the customer-facing counter across **Operations Hub** (`#/ops`), **Intake** (`#/intake`), **Quoting & POS** (`#/pos`), and **Channels** (`#/channels`). You capture customer details, **International Mobile Equipment Identity (IMEI)** checks, 15-point pre-repair baselines, cosmetic condition, and legal waivers through the 5-step intake wizard. You also manage quotations, 3-step split checkout and masked OTP handovers, **End-of-Shift Cash Count**, 2-step `Rp 0` warranty returns, and non-walk-in channels such as Mail-In and On-Site orders.

### Daily shift routine

1. Check incoming and pickup-ready queues via the clickable KPI strip in **Operations Hub** (`#/ops`), click any ticket to open the **Ticket Detail Drawer**, or click **+ New Walk-In** to start an intake; see [Filter tickets and switch queue views](./how-to-guides.md#filter-tickets-and-switch-queue-views).
2. Check in new walk-in devices through the 5-step wizard in **Intake** (`#/intake`) with Luhn IMEI validation, layman symptom mapping, 15-point checklist, wireframe damage notes, consent checkboxes, and **Quick Response (QR)** custody slip printing; see [Create a walk-in repair ticket and generate a QR custody slip](./how-to-guides.md#create-a-walk-in-repair-ticket-and-generate-a-qr-custody-slip).
3. Run Layer 0.5 safety triage (`T01`–`T08`) immediately when a customer reports liquid exposure, a swollen battery, or an activation lock; see [Run Layer 0.5 safety triage steps T01 to T08](./how-to-guides.md#run-layer-05-safety-triage-steps-t01-to-t08).
4. Review **Beyond Economical Repair (BER)** ratios in **Quoting & POS** (`#/pos`) -> **1. Quotes & Repair Value**, send multi-tier or itemized quotations, and follow up on mid-repair re-consent quotes; see [Create, revise, reject, or delete a quotation](./how-to-guides.md#create-revise-reject-or-delete-a-quotation).
5. Track Mail-In, On-Site, Trade-In, Business-to-Business (B2B) Fleet, Loaner, and Outsource orders in **Channels** (`#/channels`) and send policy-aware WhatsApp, **Short Message Service (SMS)**, or Email updates; see [Create, edit, advance, or archive an extended channel order](./how-to-guides.md#create-edit-advance-or-archive-an-extended-channel-order).
6. Collect payment via the 3-step **2. Checkout & Handover** wizard (Cash, **Quick Response Code Indonesian Standard (QRIS)**, Bank Transfer, or Midtrans/Xendit link), complete the 4-point co-test and masked OTP verification, and issue the digital warranty card; see [Process unified repair and retail split checkout](./how-to-guides.md#process-unified-repair-and-retail-split-checkout) and [Complete a verified OTP customer handover](./how-to-guides.md#complete-a-verified-otp-customer-handover).
7. Open linked `Rp 0` warranty return tickets in **3. Warranty Claims** for returning customers within coverage and submit your drawer count via the **End-of-Shift Cash Count** slide-over drawer at shift close; see [Submit an end-of-shift cash count](./how-to-guides.md#submit-an-end-of-shift-cash-count).

### Guardrails and restrictions

In standard **Multi-Role Branch** mode, internal part **Cost of Goods Sold (COGS)** and profit margins stay hidden from your view (**Cost/Margin Hidden**). POS discounts clamp automatically at a maximum of **15%** of gross subtotal. You cannot access the technician bench, independent `QC-2` sign-off, inventory adjustments, analytics, or commercial approvals.

### Who you hand off to next

After intake, clean tickets go to **Technicians** in `diagnosis`, while hazard or lock-flagged units stay in `triage_hold` until cleared. After customer quote approval, tickets return to **Technicians** in `in_repair`. New `Rp 0` warranty claims route to the **Owner** for commercial sign-off.

## Technicians L1 to L4

Technicians (`tech_citra`, `tech_andi`, `tech_budi`, and `tech_budi_l4`) execute tiered diagnosis, board telemetry, **Standard Operating Procedure (SOP)** repairs, part swaps, calibration, and `QC-1` self-checks.

### What you own

You work inside **Bench** (`#/bench`), **Ops Hub** (`#/ops`), **QA / QC** (`#/qa`), and **TKMS & SRO** (`#/tkms`, **Technical Knowledge Management System (TKMS)**). Your account tier (`L1` through `L4`) determines which bench tools unlock automatically in your workspace. For full policy and tier rules, check the [Feature Reference](./feature-reference.md).

| Skill Tier | Demo Account | Branches | Unlocked Bench Capabilities | Tier-Locked Tools |
| :--- | :--- | :--- | :--- | :--- |
| `L1` (Triage / Software) | `tech_citra` | `jkt-selatan` | Bayesian **Value of Information (VoI)** tests (**USB Power Delivery (USB-PD)**, crash logs), **Personally Identifiable Information (PII)** log scrubber, SOP checklist, milestone photos, `QC-1` self-check, escalation | Hardware part swap & calibration (`L2+`), **Direct Current Power Supply (DCPS)** & Diode Mode (`L3+`), Donor IC harvesting (`L4`) |
| `L2` (Modular Swap) | `tech_andi` | `jkt-pusat` | Everything in `L1` plus serialized part swaps, **Original Equipment Manufacturer (OEM)** calibration (**True Tone**, **Repair Assistant**, **Battery Management System (BMS)**), **Dead on Arrival (DOA)** RMA flagging, breakage logging | 5-Stage DCPS cascade & Diode Mode (`L3+`), Donor IC harvesting (`L4`) |
| `L3` (Microsolder / **Optically Clear Adhesive (OCA)**) | `tech_budi` | `jkt-pusat` | Everything in `L2` plus 5-Stage DCPS boot cascade and `redOnGround` Diode Mode probing (`KB-C04-02` capped injection) | Donor board **Integrated Circuit (IC)** harvesting & master data recovery (`L4`) |
| `L4` (Master Board / Data) | `tech_budi_l4` | `jkt-pusat`, `bdg-dago` | Full bench cockpit including donor board (`kanibal`) IC harvesting and **System on a Chip (SoC)** **File-Based Encryption (FBE)** / Cryptographic Quartet recovery (`KB-C12-03`) | None on the bench; still blocked from independent `QC-2` sign-off |

### Daily shift routine

1. Pick your assigned ticket from **Ops Hub** (`#/ops`) or the global quick search (`Ctrl/Cmd+K`) in the topbar, and open **Bench** (`#/bench`).
2. Start on the **Hypothesis & Telemetry** tab to run the highest-ranked VoI diagnostic test, watch Bayesian fault probabilities and Shannon entropy (`H`) update, and scrub PII from `panic-full` or `adb` crash logs; see [Run a Value of Information diagnostic test and check Bayesian probabilities](./how-to-guides.md#run-a-value-of-information-diagnostic-test-and-check-bayesian-probabilities).
3. At `L3` or `L4`, log `redOnGround` Diode Mode measurements and 5-Stage DCPS readings; at `L4`, harvest matching donor ICs when needed; see [Log Diode Mode or DCPS telemetry](./how-to-guides.md#log-diode-mode-or-dcps-telemetry).
4. Start the real-time **Diagnosis Timebox** (30-minute timer) and **NFF Soak Timer** as needed: at **80%** (24 minutes) or whenever you hit a tier-locked panel, click **Request Escalation / Lead Review** immediately; see [Escalate a ticket to a higher skill tier or Lead Technician](./how-to-guides.md#escalate-a-ticket-to-a-higher-skill-tier-or-lead-technician).
5. Switch to **Preflight & Bench Execution** and verify all 4 gates (**Quote Approved**, **Parts Reserved**, **Hazard / B3 Clear**, **Backup & Access Consent**) before clicking **Confirm Preflight Gate**; see [Confirm the Preflight Hard Gate](./how-to-guides.md#confirm-the-preflight-hard-gate).
6. Toggle **10" Tablet Split-View** to keep the SRO guide and interactive screw map (`S1`–`S5`) visible while you check off SOP steps, log milestone photos, install serialized parts, and complete calibration (`L2+`); see [Complete the SOP checklist, milestone photos, part swap, and calibration](./how-to-guides.md#complete-the-sop-checklist-milestone-photos-part-swap-and-calibration).
7. If a replacement part fails out of the box, log it to Vendor RMA; if bench handling damages a part, record it under `SHOP_DAMAGE` so the customer is never billed; see [Flag a dead-on-arrival part to Vendor RMA](./how-to-guides.md#flag-a-dead-on-arrival-part-to-vendor-rma) and [Log shop breakage to the breakage ledger](./how-to-guides.md#log-shop-breakage-to-the-breakage-ledger).
8. Open **QA / QC** (`#/qa`) to complete your **QC-1 · Technician Self-Check**, and promote proven field findings in **TKMS & SRO** (`#/tkms`) for Lead Tech review; see [Verify calibration and complete 3-tier QC sign-off](./how-to-guides.md#verify-calibration-and-complete-3-tier-qc-sign-off).

### Guardrails and restrictions

Every recorded repair action automatically invalidates prior QA checks on that issue so stale passes cannot slip through. Under **Hard Gates** mode, you cannot pass preflight without quote approval, reserved stock, cleared hazards, and backup consent, and heat guns remain strictly prohibited on swollen lithium-ion batteries (`KB-C02-02`). Under Four-Eyes rules in **Multi-Role Branch** mode, bench technicians (`L1`–`L4`) can sign `QC-1` only — **Sign Off QC-2** and regression waivers stay disabled. All COGS and margin fields stay masked.

### Who you hand off to next

Hand diagnosed tickets to **Front Desk** for customer quoting, tier-exceeding tickets to the **Lead Technician**, DOA parts to **Warehouse / Procurement**, and completed repairs (after `QC-1`) to **QC / Tester** for independent `QC-2`.

## Lead Technician

The Lead Technician (`lead_arif`, role `lead_tech`, all 3 branches) supervises L1–L4 technicians and QC testers, balances bench capacity, approves technical exceptions, and curates verified shop knowledge.

### What you own

You operate across **Ops Hub** (`#/ops`), **Bench** (`#/bench`), **QA / QC** (`#/qa`), **TKMS & SRO** (`#/tkms`), and **Analytics** (`#/analytics`). You hold full `L4` bench capability plus authority to approve technical exceptions, sign off independent `QC-2` checks, and waive documented pre-existing regressions.

### Daily shift routine

1. Open **Ops Hub** (`#/ops`) and switch to **Workload** view to inspect every technician's active ticket count against the **4-ticket capacity cap**; see [Filter tickets and switch queue views](./how-to-guides.md#filter-tickets-and-switch-queue-views).
2. Reassign overloaded or escalated tickets to technicians with the right `L1`–`L4` skill tier or route complex jobs to `Outsource`; see [Reassign a technician or change the skill tier](./how-to-guides.md#reassign-a-technician-or-change-the-skill-tier).
3. Review pending technical approvals from the **Pending Approvals Queue** in **Ops Hub** (`#/ops`) or directly in **QA / QC** (`#/qa`) and **TKMS & SRO** (`#/tkms`).
4. Decide **QA Pre-Existing Exception** requests submitted by QC Testers: approve with a customer disclosure note to release to `ready_for_pickup`, or reject with a mandatory reason to return the device to `in_repair`; see [Decide a QA Pre-Existing Exception as Lead Technician or Owner](./how-to-guides.md#decide-a-qa-pre-existing-exception-as-lead-technician-or-owner).
5. Review field **Knowledge Base (KB)** claims in **TKMS & SRO** (`#/tkms`) and approve valid findings so they promote into verified shop guidance; see [Promote an active ticket to a KB claim and manage claim approvals](./how-to-guides.md#promote-an-active-ticket-to-a-kb-claim-and-manage-claim-approvals).
6. Monitor operational **Key Performance Indicators (KPIs)** in **Analytics** (`#/analytics`) — turnaround time, first-pass yield, warranty escape rate, and rework Pareto causes — to coach technicians and eliminate recurring workmanship errors.

### Guardrails and restrictions

Even as Lead Technician, financial COGS, breakage dollar losses, dead-stock values, and gross margins remain masked (`Rp ••••••`) in **Multi-Role Branch** mode. You cannot approve commercial requests (Purchase Orders, Stock Opname variances, or `Rp 0` warranty returns), edit prices, manage user accounts, or change shop policies.

### Who you hand off to next

You dispatch rebalanced tickets back to **Technicians L1–L4**, send approved QA waivers to **Front Desk** (`ready_for_pickup`), bounce rejected QA exceptions back to **Technicians** (`in_repair`), and escalate systemic part defects to **Procurement** and the **Owner**.

## Quality Control and Tester

The QC / Tester (`qc_nadia`, role `qc_tester`, branches `jkt-pusat` and `jkt-selatan`) acts as the independent Four-Eyes gatekeeper between the repair bench and customer pickup.

### What you own

You operate in **QA / QC** (`#/qa`), **Ops Hub** (`#/ops`), and **TKMS & SRO** (`#/tkms`). Your primary mission is verifying that every repair fixed the original fault without introducing any new failure (regression).

### Daily shift routine

1. Open **QA / QC** (`#/qa`) and select the next `qa_qc` ticket using **Select QA Ticket** (or click **Jump to TKT-2026-006 (QA)** to inspect the seeded regression case).
2. On **Step 1 · 4-Valued Functional Inspection**, test every checkpoint and record `Pass`, `Fail`, `Unable to Test`, or `Not Applicable`. Whenever you choose `Unable to Test` or `Not Applicable`, enter a mandatory `blockReason` before saving; see [Record 4-valued QA outcomes with mandatory block reasons](./how-to-guides.md#record-4-valued-qa-outcomes-with-mandatory-block-reasons).
3. Watch for the **REGRESSION HARD BLOCK** alert, which triggers automatically whenever any feature that passed at intake now fails in QA, then advance to **Step 2 · Issue Disposition & OEM Calibration**.
4. For workmanship, part defect, misdiagnosis, new damage, or software failures, complete the **Coded Internal Rework** form in Step 2 to send the ticket back to `in_repair` with a root cause code and bench instructions; see [Route a failing or regressed ticket to coded Internal Rework](./how-to-guides.md#route-a-failing-or-regressed-ticket-to-coded-internal-rework).
5. If a failure is genuinely pre-existing and disputed, click **Request QA Exception** in Step 2 to escalate the decision to the Lead Technician or Owner; see [Request a QA Pre-Existing Exception as QC Tester](./how-to-guides.md#request-a-qa-pre-existing-exception-as-qc-tester).
6. When zero unwaived regressions remain, advance to **Step 3 · Seal, Disclosures & Final Sign-Off** to verify the **Liquid Contact Indicator (LCI)** sticker, tamper-evident warranty seal, **requiresCalibration** check, and legal disclosures, then click **Sign Off QC-2**; see [Verify calibration and complete 3-tier QC sign-off](./how-to-guides.md#verify-calibration-and-complete-3-tier-qc-sign-off).

### Guardrails and restrictions

Strict Four-Eyes separation prevents you from signing **Sign Off QC-1** (technician self-check) and prevents you from directly waiving a regression (**Approve Exception & Release (QC-2)** stays disabled for your role). You cannot edit bench actions, touch inventory stock, view COGS or margins, or process customer payments.

### Who you hand off to next

Passing tickets move to `ready_for_pickup` for **Front Desk** checkout and customer handover. Failing tickets return to **Technicians** in `in_repair` via coded Internal Rework. Disputed pre-existing failures route to the **Lead Technician** or **Owner** for formal approval.

## Warehouse

Warehouse staff (`gudang_agus`, role `warehouse`, all 3 branches) control physical part inventory, serialized component custody, inter-branch transfers, cycle counts, donor boards, test jigs, and inbound deliveries.

### What you own

You work in **Inventory** (`#/inventory`) — landing directly on the **Stock, Fitment & Ledger** tab — and monitor parts demand in **Ops Hub** (`#/ops`). You keep physical shelf counts synchronized with the immutable append-only stock movement ledger.

### Daily shift routine

1. Review tickets in `awaiting_parts` or `diagnosis` in **Ops Hub** (`#/ops`), then open **Inventory** (`#/inventory`) to reserve matching **Stock Keeping Units (SKUs)** for active tickets; see [Reserve and consume parts in Serialized or Batch mode](./how-to-guides.md#reserve-and-consume-parts-in-serialized-or-batch-mode).
2. Issue serialized `PartInstance` items (or consume batch stock when `batch_sku` policy is active) as technicians install parts on the bench.
3. Rebalance inventory across `jkt-pusat`, `jkt-selatan`, and `bdg-dago` using **Multi-Branch Stock Transfer** whenever one branch runs low; see [Execute a multi-branch stock transfer](./how-to-guides.md#execute-a-multi-branch-stock-transfer).
4. Submit physical shelf counts via **Stock Opname** (`Submit Opname Count`) with mandatory audit variance notes for Owner review; see [Submit and approve a Stock Opname count](./how-to-guides.md#submit-and-approve-a-stock-opname-count).
5. Open **Donor Boards (Kanibal) & Test Jigs** to track harvested donor ICs and log **Known-Good Test Jig** wear cycles (**Log Use**) before jigs retire at their cycle limit; see [Harvest donor board ICs and log test jig cycles](./how-to-guides.md#harvest-donor-board-ics-and-log-test-jig-cycles).
6. Open **Suppliers, PO/GRN & Vendor RMA** when courier packages arrive and click **Receive GRN** on open Purchase Orders to book inbound stock into the branch ledger; see [Create, edit, cancel, and receive a Purchase Order](./how-to-guides.md#create-edit-cancel-and-receive-a-purchase-order).

### Guardrails and restrictions

Unit costs, supplier totals, deposits, and margins stay completely hidden from Warehouse so physical custody stays separate from commercial pricing. You cannot self-approve Stock Opname adjustments or Purchase Orders; every variance adjustment waits for **Owner** or **Superadmin** sign-off.

### Who you hand off to next

Reserved and serialized parts go to **Technicians** on the bench. Low-stock alerts and quarantined DOA parts go to **Procurement**. Stock Opname variance counts go to the **Owner** for approval.

## Procurement

Procurement staff (`proc_maya`, role `procurement`, all 3 branches) manage vendor relationships, Purchase Orders, special-order deposits, Vendor RMAs, and inventory turnover health.

### What you own

You operate in **Inventory** (`#/inventory`) — landing directly on the **Suppliers, PO/GRN & Vendor RMA** tab — and **Analytics** (`#/analytics`). Unlike Warehouse, you have full financial visibility into unit costs, PO totals, deposits, and dead-stock valuation.

### Daily shift routine

1. Review the **Low Stock Alerts** count and supplier defect scorecards in **Inventory** (`#/inventory`) under **Suppliers, PO/GRN & Vendor RMA**.
2. Click **Auto-Draft PO** on low-stock items or submit manual Purchase Orders; the system calculates **Special-Order Part Deposit** automatically (`100% Upfront`, `50% Partial`, or `No Deposit`) from the active shop policy; see [Create, edit, cancel, and receive a Purchase Order](./how-to-guides.md#create-edit-cancel-and-receive-a-purchase-order).
3. Adjust open order quantities via **Edit Qty** or void unneeded orders via **Cancel PO** with a mandatory audit reason.
4. Monitor the **Vendor RMA Quarantine Tracker** for DOA parts flagged by technicians or warehouse staff, create new RMAs as needed, and advance each item from `Pending_Return` to `Shipped` and finally `Credited` or `Replaced`; see [Create and advance a Vendor RMA](./how-to-guides.md#create-and-advance-a-vendor-rma).
5. Add, edit, or archive supplier profiles and review **Stock Turns & Dead Stock** (>180 days) in **Analytics** (`#/analytics`) to trim slow-moving inventory and retire high-defect vendors; see [Add, edit, or archive a stock SKU or supplier](./how-to-guides.md#add-edit-or-archive-a-stock-sku-or-supplier).

### Guardrails and restrictions

You cannot self-approve Purchase Orders or Stock Opname adjustments — every pending PO approval routes to the **Owner** or **Superadmin**. You do not have access to Intake, Bench, POS checkout, QA sign-off, or Admin policy settings.

### Who you hand off to next

Pending Purchase Orders go to the **Owner** for commercial approval. Approved Purchase Orders and vendor RMA replacements hand off to **Warehouse** for physical **Receive GRN** booking.

## Owner and Manager

The Owner / Manager (`owner`, Pak Hendra, all 3 branches) oversees multi-branch operations, commercial approvals, financial margins, technician payroll simulations, tax exports, shop policies, and data privacy compliance.

### What you own

You work across **Ops Hub** (`#/ops`), **Quoting & POS** (`#/pos`), **Inventory** (`#/inventory`), **Channels** (`#/channels`), **Analytics** (`#/analytics`), and **Admin & Settings** (`#/admin`). You hold full financial visibility, commercial and technical approval authority, user management for non-Superadmin roles, and live control over all 8 shop operating policies.

### Daily shift routine

1. Check the **Approvals** notification pill in the topbar or open **Admin & Settings** (`#/admin`) -> **Approvals** (defaulting to **Pending**) to decide all pending commercial and technical requests: Purchase Orders, Stock Opname variances, `Rp 0` Warranty Returns, QA Pre-Existing Exceptions, and KB Claims; see [Decide pending requests in the Approvals Queue](./how-to-guides.md#decide-pending-requests-in-the-approvals-queue).
2. Review multi-branch queues and overdue **Service Level Agreement (SLA)** tickets in **Ops Hub** (`#/ops`), stepping in to reassign or archive voided tickets when necessary.
3. Inspect **Analytics** (`#/analytics`) across **Overview** (with global Branch & Date Range filters) and **Commissions** to audit gross margin, **Part COGS**, and `SHOP_DAMAGE` breakage losses, then simulate payroll in the **Technician Commission Engine** (**Tiered Profit-Split** vs **Flat Rate**); see [Simulate technician commission payouts](./how-to-guides.md#simulate-technician-commission-payouts).
4. Open **Analytics** -> **Tax & Accounting Export** to inspect formatted table/raw CSV previews and download accounting and Indonesian tax authority (**DJP**) **Comma-Separated Values (CSV)** files (`Jurnal.id`, `Accurate`, `DJP Coretax / e-Faktur CSV`, `QuickBooks`, `Xero`); see [Copy or download an accounting and tax CSV export](./how-to-guides.md#copy-or-download-an-accounting-and-tax-csv-export).
5. Use **Admin & Settings** (`#/admin`) -> **Shop Settings** to tune any of the 8 **Shop Operating Policies** (including switching to **Solo Counter** mode when operating a single-person shop), and **Compliance & Audit** to verify the tamper-evident hash-chain audit log and execute confirmed **Undang-Undang Pelindungan Data Pribadi (UU PDP)** No. 27/2022 **Data Subject Request (DSR)** PII erasure while retaining statutory tax invoices; see [Toggle any of the 8 Shop Operating Policies](./how-to-guides.md#toggle-any-of-the-8-shop-operating-policies) and [Execute a UU PDP PII erasure request](./how-to-guides.md#execute-a-uu-pdp-pii-erasure-request).
6. Manage staff accounts, branches, and the 12-role access matrix under **Users & Branches**; see [Create, edit, or deactivate user accounts](./how-to-guides.md#create-edit-or-deactivate-user-accounts).

### Guardrails and restrictions

In **Multi-Role Branch** mode, you do not have direct sidebar access to **Intake**, **Bench**, **QA / QC**, or **TKMS** (switch **1. Shop Operating Mode** to **Solo Counter** to unlock all 10 modules in one cockpit). You cannot see the Superadmin-only **System Diagnostics** tab (Offline Sync & SQLite Inspector), use **View-As** role impersonation, or create, edit, or deactivate `superadmin` accounts.

### Who you hand off to next

Approved Purchase Orders flow to **Warehouse** for receiving; approved Stock Opname counts adjust branch inventory immediately; approved `Rp 0` warranty returns clear **Front Desk** and **Technicians** to finish warranty service; escalated platform or database issues go to the **Superadmin**.

## Superadmin

Superadmin (`superadmin`, Superadmin Root, all 3 branches) holds unrestricted access to all 10 modules plus exclusive root user administration, **View-As** role impersonation, and the browser **WebAssembly (WASM)** SQLite database inspector.

### What you own

You can open all 10 modules (`ops`, `intake`, `bench`, `pos`, `qa`, `inventory`, `tkms`, `channels`, `analytics`, `admin`) and act as an authorized fallback approver for every approval workflow. Three capabilities belong exclusively to you: assigning or editing `superadmin` accounts, impersonating any of the 12 roles with **View-As**, and accessing the **System Diagnostics** tab in **Admin & Settings** (`#/admin`) for the Offline PWA Sync simulator, read-only **Structured Query Language (SQL)** queries, and `.sqlite` snapshots.

### Daily shift routine

1. Use the **View As Role** selector in the top impersonation bar to step into any staff role or the standalone **Customer Portal** (`#/portal`) for training, permission audits, or troubleshooting, then click **Exit View-As** to return to **Superadmin Root Mode**; see [Impersonate another role with View-As](./how-to-guides.md#impersonate-another-role-with-view-as).
2. Provision, update, or deactivate accounts (including other `superadmin` users) in **Admin & Settings** -> **Users & Branches**; see [Create, edit, or deactivate user accounts](./how-to-guides.md#create-edit-or-deactivate-user-accounts).
3. Inspect the live 27-table browser database in **Admin & Settings** -> **System Diagnostics** (or via **Demo Tools** -> **Open DB Inspector** in the topbar), run read-only `SELECT` / `PRAGMA` / `EXPLAIN` / `WITH` queries, export or restore `.sqlite` backups, or confirm **Reset Demo DB** to restore a clean training sandbox; see [Run read-only SQL queries and export or import SQLite snapshots](./how-to-guides.md#run-read-only-sql-queries-and-export-or-import-sqlite-snapshots).
4. Verify audit hash-chain integrity in **Compliance & Audit** and test **Offline PWA Sync Queue** (**Progressive Web App (PWA)**) conflict handling in **System Diagnostics** before rolling out policy changes across branches.

### Guardrails and restrictions

The SQLite runner enforces a strict read-only guard: write statements (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`) are blocked by design. The root account `USR-SUPER` is permanently marked **Protected** and cannot be deactivated. Importing a `.sqlite` file restores that snapshot directly into your live workshop screens and persists across page reloads (including older 24-table backups), replacing your current browser state. Every action performed while using **View-As** records the simulated role consistently in the cryptographic SHA-256 audit log.

### Who you hand off to next

After resolving account permissions, policy conflicts, or data resets, hand day-to-day operational queues back to the **Owner**, **Lead Technician**, and branch staff.

## Customer Portal

Customers (`customer_dimas`, Dimas Wijaya, on `#/portal`) get a focused, mobile-first self-service tracker with zero internal staff menus or shop financial data.

### What you own

When you sign in as a customer, the app launches **Budi Repair Tracker** (`#/portal`) automatically. You can track live repair milestones, compare and approve or decline multi-tier quotations with an electronic signature, pay via simulated QRIS, check your pickup OTP and digital warranty notice, and message Front Desk on the WhatsApp thread.

### Customer journey routine

1. Select your ticket from **Your Repair Ticket** to inspect device details, masked IMEI, stored intake photo count, and any active **Safety Hold Active** or **Ownership / Lock Hold** notice.
2. Follow the 7-step **Live Repair Timeline** from **Checked In & Custody Verified** through **Handed Over & Warranty Active**.
3. When a quotation arrives (`sent`), compare each repair tier's price, warranty days, and estimated hours, type your full name in **Type full name to e-sign**, and click **Approve Quote** — or click **Decline**, enter a reason, and click **Confirm Decline**; see [Track progress, decide quotes, and pay QRIS in the standalone Customer Portal](./how-to-guides.md#track-progress-decide-quotes-and-pay-qris-in-the-standalone-customer-portal).
4. Pay online by clicking **Simulate QRIS Payment**, note your pickup **OTP** badge under **Payment & Digital Warranty**, and read the non-recertification water-resistance notice.
5. Reply directly to counter staff under **WhatsApp Updates** by typing in **Reply to Budi CS...** and clicking **Send**.

### Guardrails and restrictions

You cannot access any internal workshop modules (`#/ops` through `#/admin`), view internal part costs, edit technical checklists, or close your own ticket. Signing in as a customer account (such as `customer_dimas`) scopes **Your Repair Ticket** strictly to that customer's linked tickets (such as `TKT-2026-003`), while Superadmin **View-As** -> **Customer Portal** displays all non-archived tickets for support and demo inspection. Switching tickets resets the e-signature, decline form, and quotation selection, and once you approve a quotation, the tier selection locks to preserve audit integrity. Both **EN** and **ID** modes translate all Customer Portal notices, payment messages, and WhatsApp updates.

### Who you hand off to next

Approving a quote sends your device straight to **Technicians** (`in_repair`) and resumes the SLA clock. Declining a quote or paying via QRIS notifies **Front Desk** to prepare your device for verified OTP pickup.

## Related Guides

Continue with the exact guide that matches your next goal.

- [How-To Guides](./how-to-guides.md) — Step-by-step numbered procedures for every task mentioned in these playbooks.
- [Feature Reference](./feature-reference.md) — Complete lookup of all 10 modules, status badges, approval rules, and role capabilities.
- [Concepts and Principles](./concepts-and-principles.md) — Plain-language explanations of Four-Eyes governance, Layer 0.5 safety holds, 4-valued QC, and the 8 shop operating policies.
- [Scenario Walkthroughs and Tips](./walkthroughs-and-tips.md) — Interactive tours of the 9 pre-seeded Indonesian repair tickets (`TKT-2026-001` through `TKT-2026-009`).
- [Troubleshooting and FAQ](./troubleshooting-and-faq.md) — Symptom-to-fix answers when a button is disabled or a hard gate blocks your transition.
