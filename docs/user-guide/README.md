# Budi Repair Shop End-User Guidelines

Welcome to the non-technical handbook for Budi Repair Shop, a mobile-first smartphone repair workspace built for Indonesian repair teams and their customers. You can open the live prototype in any modern browser at https://dapih.github.io/budi-repairshop-1/ to manage walk-in intake, safety checks, technician benches, independent quality testing, spare parts, checkout, and customer quote approvals without installing software.

## Why Budi Repair Shop Exists

Smartphone repair counters face six recurring operational risks that manual notebooks and generic Point of Sale (POS) apps cannot prevent.

- Counter custody disputes happen when a customer claims a scratch, broken microphone, or missing Subscriber Identity Module (SIM) tray happened inside the shop; Budi Repair Shop captures a 2D cosmetic wireframe, 6 photo slots, and a 15-point pre-repair checklist at check-in.
- Safety and legal hazards arise when staff plug in a swollen Lithium-ion (Li-ion) battery, power on a liquid-damaged board, or bypass an activation lock without proof of ownership; mandatory **SafetyHold** and **LOCK_HOLD** hard gates block unsafe actions until mitigated.
- Post-repair regressions occur when fixing one part breaks another working feature; independent 4-valued Quality Control (QC) automatically compares intake checks against final testing and blocks pickup if a working feature now fails.
- Stock shrinkage and part mix-ups erode profits when technicians grab untracked screens or cannot prove a dead-on-arrival part came from a specific supplier; serialized part tracking, warehouse stock counts, and Vendor Return Merchandise Authorization (RMA) records close the gap.
- Margin leaks and unauthorized discounts happen when every counter user sees wholesale costs or edits prices freely; role-based screens mask costs and margins from front desk, technician, quality, and warehouse staff while routing approvals to managers.
- Lost repair know-how slows down junior technicians whenever senior staff leave; the built-in Technical Knowledge Management System (TKMS) stores 68 bilingual Smartphone Repair Ontology (SRO) v2.1.0 playbooks and turns solved tickets into approved shop knowledge.

## Start-Here Signpost

Use the table below to jump straight to the guide that matches what you need right now.

| If you want to... | Open this guide |
| --- | --- |
| Try the app for the first time in 7 minutes with zero guesswork | [Quickstart Tutorial](./quickstart-tutorial.md) |
| Learn how a typical shift works for your specific job role | [Workflows by Role](./workflows-by-role.md) |
| Follow step-by-step instructions for one specific task | [Task How-To Guides](./how-to-guides.md) |
| Understand why safety gates, 9 roles, and shop policies exist | [Concepts and Principles](./concepts-and-principles.md) |
| Walk through all 9 pre-seeded shop scenarios and Shop Settings tips | [Scenario Walkthroughs and Tips](./walkthroughs-and-tips.md) |
| Look up any screen, tab, status badge, or role permission | [Product Feature Reference](./feature-reference.md) |
| Fix an error message, reset demo data, or check prototype limits | [Troubleshooting and FAQ](./troubleshooting-and-faq.md) |
| Look up a repair term like `BER`, `LCI`, or `QC-2` | [Domain Glossary](../../GLOSSARY.md) |

## Who This Guide Is For

Budi Repair Shop separates daily work across 9 actor interfaces so every person sees only the screens and approvals relevant to their job. Every seeded demo account uses the password `budi123`, or you can launch a role directly from the **4 starter persona cards** (with **Sari (Front Desk CS)** highlighted as **Recommended Start**) or expand **Explore All 12 Shop & Admin Roles** on the login screen (`#/login`), covering all **12 seeded demo accounts**.

| Actor Interface | Demo Account Name | Username | What You Do Here |
| --- | --- | --- | --- |
| Front Desk / Customer Service (CS) | Sari (Front Desk CS) | `cs_sari` | Check in walk-in devices, run Layer 0.5 safety triage, issue quotes, process split POS checkout, hand over phones, and message customers. |
| Technician (`L1`–`L4`) | Budi (Tech L3 Microsolder) plus `tech_citra` (`L1`), `tech_andi` (`L2`), and `tech_budi_l4` (`L4`) | `tech_budi` | Diagnose faults, record bench readings, follow Standard Operating Procedures (SOPs), log repairs, and sign off technician self-check (`QC-1`). |
| Lead Technician | Arif (Lead Technician) | `lead_arif` | Supervise `L1`–`L4` technicians and quality testers, assign or escalate tickets, approve pre-existing quality exceptions, and approve new knowledge claims. |
| QC / Tester | Nadia (QC / Tester) | `qc_nadia` | Run independent Four-Eyes final testing (`QC-2`), block regressions, and bounce failed repairs back to coded internal rework. |
| Warehouse (`Gudang`) | Agus (Warehouse) | `gudang_agus` | Manage physical stock, reserve serials, transfer parts between branches, submit physical stock counts, receive deliveries, and track donor boards and test jigs. |
| Procurement | Maya (Procurement) | `proc_maya` | Manage suppliers and defect scorecards, create or edit Purchase Orders (POs), manage special-order deposits, and track Vendor RMA credits. |
| Owner / Manager | Pak Hendra (Owner) | `owner` | Oversee all 3 branches (`Jakarta Pusat — Flagship`, `Jakarta Selatan — Express`, and `Bandung — Dago Hub`), inspect margins and analytics, toggle shop policies, and approve POs, stock variances, and `Rp 0` warranty returns. |
| Superadmin | Superadmin Root | `superadmin` | Access all 10 modules, manage all user accounts, inspect the in-browser database, and preview any role using **View As Role**. |
| Customer Portal | Dimas Wijaya (Customer) | `customer_dimas` | Track live repair milestones, choose and e-sign a quotation option, simulate Quick Response Code Indonesian Standard (QRIS) payment, and view your warranty card on mobile (`#/portal`). |

## System Requirements and Access

You do not need to install desktop software, create a cloud account, or configure a server to use Budi Repair Shop.

- Open the live hosted prototype at https://dapih.github.io/budi-repairshop-1/ on any modern desktop, tablet, or mobile browser (Chrome, Edge, Safari, or Firefox) with JavaScript enabled.
- Switch the interface and all 68 repair playbooks between English and Bahasa Indonesia anytime by selecting the **EN** / **ID** language toggle button in the top header bar. Both languages use the **Crisp Daylight** interface with plain-language step names and guided step-by-step wizards for sequential workflows (5-step Walk-In Intake, 3-step Quality Check, 3-step POS Checkout & Handover, and 2-step Warranty Return).
- Remember that this interactive prototype stores all your changes locally inside your own browser storage. Changes do not sync to another phone, computer, or remote server, and you can restore the original 9 demo tickets anytime when signed in as an owner or superadmin by selecting **Reset Demo DB** in the confirmation dialog.
- If you want to run a local copy on your own machine instead of GitHub Pages, see [Installation and Local Setup](../technical/installation-and-setup.md).

## How to Read This Guide

These guidelines follow consistent formatting and accessibility conventions so every reader can follow them reliably on screen or with assistive technology.

- Exact buttons, tabs, field labels, and screen badges appear in **bold** (for example, select **Process Split Checkout** or open **2. Checkout & Handover**).
- Ticket numbers, usernames, routes, and system codes appear in inline code (for example, `TKT-2026-007`, `cs_sari`, `#/pos`).
- Critical safety and compliance rules appear in **bold** so life-safety warnings (such as **never using a heat gun on a swollen battery**) stand out immediately.
- Instructions always identify controls by their exact text label rather than color or screen position alone, so every step works reliably on mobile phones, tablets, desktops, and screen readers.
- If you are a developer or Artificial Intelligence (AI) coding agent looking for code architecture, SQLite tables, or test commands, switch to the [Technical Documentation Hub](../technical/README.md).
