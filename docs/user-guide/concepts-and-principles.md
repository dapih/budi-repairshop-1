# Concepts and Principles

This guide explains the core ideas and design safeguards behind Budi Repair Shop in plain language. Read it to understand why tickets move through 9 stages, why the shop separates 9 job roles, how safety and quality gates protect your customers and staff, and how the 8 Shop Operating Policies adapt the app to different repair shops. For step-by-step instructions, use [Task How-To Guides](./how-to-guides.md); for a factual catalog of screens and badges, use [Product Feature Reference](./feature-reference.md).

## How a Repair Moves Through the Shop

Every smartphone visit creates one work-order record (`RepairTicket`) that travels through 9 clear lifecycle stages so no device gets lost between counter, bench, and pickup.

| Stage | Plain-Language Meaning | Service-Level Agreement (SLA) Clock |
| --- | --- | --- |
| **Intake** | Front desk records customer contact details, cosmetic condition, accessories, and consent. | Running |
| **Triage Hold** | Safety or legal hard gate pauses bench work until hazards or ownership checks clear. | Paused |
| **Diagnosis** | Technician tests the device to pinpoint the root fault and required spare parts. | Running |
| **Awaiting Approval** | Shop has sent a binding quotation and is waiting for the customer to approve or decline. | Paused |
| **Awaiting Parts** | Customer approved the repair, and the shop is waiting for ordered or transferred stock. | Paused |
| **In Repair** | Technician executes the repair procedure, installs parts, and completes calibration. | Running |
| **QA / QC** | Independent quality tester compares final device checks against intake baselines. | Running |
| **Ready for Pickup** | Quality testing passed and the phone is waiting for checkout and customer pickup. | Paused |
| **Closed** | Customer co-tested the phone, entered the pickup One-Time Password (OTP), and received a Digital Warranty Card. | Stopped |

SLA auto-pause keeps turnaround reporting fair. Your team's repair clock stops whenever progress waits on a customer decision, a safety or legal hold, a backordered part, or customer pickup.

**Closed tickets never change.** When a repaired phone returns under warranty, Budi Repair Shop never reopens or edits the finished record. Instead, it creates a brand-new linked warranty ticket pointing back to the original ticket via `priorTicketId`. Keeping closed tickets immutable preserves an unbroken legal, accounting, and warranty history. Active tickets also cannot be permanently deleted; staff archive canceled tickets with a mandatory audit reason.

## Why the Shop Separates 9 Roles

Budi Repair Shop applies the **Four-Eyes principle**, meaning high-risk financial, inventory, quality, and safety decisions require a second independent person to verify or approve them. Separating work across 9 actor interfaces prevents accidental mistakes and internal fraud while keeping every person's screen uncluttered.

- Warehouse vs. Procurement split: Warehouse (`Gudang`) tracks physical shelves, serialized parts, stock counts, and deliveries, while Procurement manages supplier pricing, Purchase Orders (POs), and supplier Return Merchandise Authorization (RMA) credits. Splitting custody from purchasing stops one person from both ordering stock and confirming its arrival.
- Independent QC-1 vs. QC-2 testing: The technician who fixed the device signs off **QC-1** (self-check), while a separate Quality Control (QC) tester signs off **QC-2** (independent verification). A fresh pair of eyes catches missed screws, muted microphones, or loose adhesive before the customer leaves the counter.
- Cost and margin privacy: Only the Owner / Manager, Superadmin, and Procurement roles see wholesale unit costs and gross profit margins. Front desk, technicians, quality testers, and warehouse staff see masked fields so retail negotiations and supplier pricing stay protected.
- Solo Counter mode for one-person shops: Small owner-operator shops do not always have separate staff for every desk. Turning on **Solo Counter** mode in **Admin & Settings** -> **Shop Settings** unlocks all 10 modules for the Owner / Manager so one person can run the entire shop from a single cockpit.

## Safety, Legal, and Quality Hard Gates

Hard gates are automatic stop signs that refuse to let a ticket advance until a critical physical, legal, or quality requirement is satisfied. Shop owners can compare strict **Hard Gates** against **Flexible Kanban** in **Shop Settings**, though safety and compliance standards exist to protect people and businesses from costly liability.

### Layer 0.5 SafetyHold (Swollen Batteries and Liquid Damage)

Before anyone plugs a phone into a charger or presses the power button, Layer 0.5 triage checks two life-safety hazards: liquid ingress (`T01`) and swollen Lithium-ion (Li-ion) batteries (`T02`). If either is present, the system activates a mandatory **SafetyHold** that locks power-on testing (`T03`).

**For swollen Li-ion batteries (`KB-C02-02`), heat guns are strictly prohibited** because heat can trigger thermal runaway or fire. Technicians must use Isopropyl Alcohol (IPA) and a plastic spudger, place the removed cell in a hazardous waste (`B3`) bin, and log hazardous waste (`B3`) disposal before the ticket can move to quality testing or pickup.

### Ownership and Stolen-Device Gate (LOCK_HOLD)

Devices arriving with Google Factory Reset Protection (FRP), Apple iCloud Activation Lock, Xiaomi Mi Account, or carrier locks trigger **LOCK_HOLD** (`KB-C10-02`). Budi Repair Shop blocks unlocking work until staff confirm both verified customer ownership and a clean stolen-device check. Similarly, International Mobile Equipment Identity (IMEI) restoration (`KB-C05-02b`) strictly enforces restoring factory-original IMEIs across dual-SIM and eSIM slots with zero cloning or spoofing.

### 4-Valued Quality Control and the Regression Hard Block

Standard pass/fail checklists break down when a phone arrives dead or screen-locked, because staff cannot test a microphone on a phone that does not turn on. Budi Repair Shop solves this with 4-valued outcomes: **Pass**, **Fail**, **Unable to Test**, and **Not Applicable**. Selecting **Unable to Test** or **Not Applicable** requires an explicit written reason (`blockReason`) so skipped tests never look like passing tests.

During final quality testing, the app compares every check against its intake baseline. If a feature passed at check-in (for example, the bottom microphone worked) and fails after repair, the **Regression Hard Block** stops the ticket from moving to **Ready for Pickup**. The tester must bounce the device back to coded **Internal Rework** (`PART_DEFECT`, `WORKMANSHIP`, `MISDIAGNOSIS`, `NEW_DAMAGE`, or `SOFTWARE_OS`) unless a Lead Technician or Owner approves a documented pre-existing exception.

Whenever a technician records a new repair action after opening the device again, Budi Repair Shop automatically resets all previous quality checks on that issue. Re-opening a phone can introduce new faults, so prior sign-offs cannot carry over unverified.

## Estimates, Binding Quotations, and Beyond Economical Repair (BER)

Clear price stages protect both your customer and your shop margin before technicians open a device or order expensive parts.

- Non-binding Estimate: Shown at walk-in check-in as a realistic `P50–P90` Indonesian Rupiah (`Rp`) range based on the reported symptom before a technician opens the phone.
- Binding Quotation: Created after bench diagnosis as a versioned contract (`v1`, `v2`, and so on) with itemized options across up to 5 standardized part grades: **Genuine OEM**, **OEM Pulled**, **Refurbished OEM**, **Aftermarket High**, and **Aftermarket Standard**.
- Pre-approved cost ceiling and mid-repair re-consent: Customers can pre-authorize repairs up to a fixed rupiah limit to save time. If a technician discovers hidden damage mid-repair that exceeds the approved quote, the shop pauses the SLA clock, creates a new quotation version with photo notes, and waits for fresh customer consent.
- Beyond Economical Repair (BER): When the quoted repair exceeds **65%** of the phone's current market replacement value, Budi Repair Shop flags an `EconomicDeath (BER)` alert. Instead of spending money on an uneconomical repair, front desk staff can immediately offer a Trade-In or Refurbishment option.

## The Smartphone Repair Ontology (SRO v2.1.0) and Knowledge Base

Instead of relying on scattered chat messages or memory, Budi Repair Shop organizes workshop expertise using the bilingual (`EN / ID`) Smartphone Repair Ontology (SRO) v2.1.0 inside the Technical Knowledge Management System (TKMS).

- Structured repair playbooks: 68 playbooks across 14 categories link customer symptoms, required technician skill tiers (`L1` through `L4`), tools, compliance gates, and realistic turnaround ranges.
- Two-layer Indonesian layman symptom mapping: Customers rarely say "shorted `VDD_MAIN` power rail"; they say `"mati total"` (completely dead), `"sentuh hantu"` (ghost touch), or `"baterai kembung"` (swollen battery). The intake screen maps everyday Indonesian phrases onto 35 controlled glossary terms and matching playbooks so front desk staff route devices accurately in under 90 seconds.
- Ticket-to-KB flywheel and Wilson trust scores: When technicians solve tricky edge cases, they can draft new shop knowledge claims directly from tickets. Lead Technicians or Owners review and approve those claims, and each claim carries a Wilson confidence score that balances thumbs-up confirmations against sample size so a single lucky fix never outranks a battle-tested procedure.
- Cited Bench Copilot with strict refusal: Technicians can ask the built-in assistant repair questions and receive answers tied directly to SRO playbook IDs and approved shop claims. If the knowledge base does not contain verified evidence for a question, the assistant refuses to guess rather than inventing unsafe instructions.
- Link-First IP-Safe mode: By default, TKMS stores outbound links and short shop notes rather than copying copyrighted factory schematics or third-party manuals, protecting the shop from Intellectual Property (IP) violations.

## The 8 Shop Operating Policies

No two smartphone repair shops operate identically. A solo mall kiosk needs speed, while a three-branch flagship shop needs strict separation of duties and audit controls. **Admin & Settings** (`#/admin`) -> **Shop Settings** exposes 8 live operating policies so owners can test how each shop rule changes the app immediately.

| Policy Area | Options | Plain-Language Impact |
| --- | --- | --- |
| **1. Shop Operating Mode** | **Multi-Role Branch** vs. **Solo Counter** | Strict desk separation for teams vs. all-in-one access for a solo owner-operator. |
| **2. Device Passcode & Access Policy** | **Repair Mode Only** vs. **Owner-Only Vault** vs. **Assigned-Tech Vault** | Blocks raw passcodes completely (preferring manufacturer repair modes) vs. encrypted vault access limited to owners or assigned techs. |
| **3. Workflow Gate Enforcement** | **Hard Gates** vs. **Flexible Kanban** | Enforces mandatory safety, lock, and regression stops vs. allowing free stage movement on the board. |
| **4. Inventory Tracking Granularity** | **Serialized PartInstance** vs. **Batch SKU** | Tracks every individual screen or battery by serial number for warranty traceability vs. faster quantity-only stock counting. |
| **5. Knowledge Library Capture Mode** | **Link-First Safe References** vs. **Structured Assist Capture** | Stores copyright-safe reference links vs. simulated Artificial Intelligence (AI) extraction from pasted repair guides. |
| **6. Primary Customer Comms Channel** | **WhatsApp First** vs. **SMS / Email First** vs. **Manual Receipt** | Chooses the shop's primary customer notification workflow for Indonesian or manual-counter habits. |
| **7. Quotation Pricing Structure** | **Multi-Tier Quote** vs. **Single Itemized** | Offers customers 3 part-grade choices (Good, Better, Best) vs. one single itemized price. |
| **8. Special-Order Part Deposit** | **100% Upfront** vs. **50% Partial** vs. **No Deposit** | Controls how much deposit Procurement collects before ordering rare non-stock components. |

## How Browser Storage Works in This Prototype

Budi Repair Shop runs completely inside your web browser with zero external server or cloud login required, making it safe to test freely at any counter or during training.

- Local persistence and snapshot backups: Every shop record—including tickets, quotes, stock reservations, customer notifications, offline queue items, approvals, and policies—saves inside your browser's 27-table SQLite database and local storage. Refreshing the page keeps your work intact on that device, and Superadmin can export or import a `.sqlite` file in **System Diagnostics** to back up or restore a complete workshop snapshot.
- No cross-device sync: Because no central server sits behind the prototype, a ticket created on your laptop will not appear on a colleague's phone or in a separate private or incognito window.
- Safe experimentation with **Reset Demo DB**: Whenever you want to clear test edits and return to the original 9 pre-seeded scenarios (`TKT-2026-001` through `TKT-2026-009`), sign in as **Pak Hendra (Owner)** or **Superadmin Root**, open **Demo Tools** in the top header bar, click **Reset Demo DB**, and confirm in the dialog.

To put these principles into action for your specific desk, continue to [Workflows by Role](./workflows-by-role.md) or jump straight to a task in [Task How-To Guides](./how-to-guides.md).
