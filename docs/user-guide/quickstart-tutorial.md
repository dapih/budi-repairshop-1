# Quickstart Tutorial: Your First 7-Minute Shift

This hands-on tutorial guides you through one complete demo shift in Budi Repair Shop using the pre-seeded workshop database. In about 7 minutes, you'll sign in as Front Desk staff, create a walk-in repair ticket, collect a split Cash and Quick Response Code Indonesian Standard (QRIS) payment, complete an authenticated handover with a Digital Warranty Card, and then sign in as a customer to approve a multi-tier quotation. To understand why each safeguard works this way, read [Concepts and Principles](./concepts-and-principles.md); if anything looks unexpected, check [Troubleshooting and FAQ](./troubleshooting-and-faq.md).

## Before You Begin

Confirm that you have a modern browser open so every step runs without setup or installation.

- Open https://dapih.github.io/budi-repairshop-1/ in a modern desktop, tablet, or mobile browser.
- Leave the language button in the top header bar set to **EN** so every button and field matches the labels below.

## Part 1: Your First 5-Minute Shift (Counter to Handover)

You'll act as Sari at the front counter to check in a new smartphone, settle a ready-for-pickup ticket with split payment, and issue an active digital warranty.

1. Open https://dapih.github.io/budi-repairshop-1/ in your browser. You see the **Sign In to Workspace** login page (`#/login`) with the **1-Click Quick Demo Login (9 Actors)** section and the `SQLite WASM: ready` status pill in the header (meaning the in-browser demo database is loaded).
2. Under **1-Click Quick Demo Login (9 Actors)**, select **Sari (Front Desk CS)**. The app signs you in automatically and opens **Walk-In Intake, Custody & Layer 0.5 Triage** (`#/intake`) with **Front Desk / CS** shown beneath the **Budi Repair Shop** brand header.
3. Under **1. Customer CRM & Device Registry**, type `Rani Kartika` into **Customer Name \*** and `0812-5555-0199` into **Phone / WhatsApp \***. Keep the pre-filled **Device Brand** (`Samsung`), **Device Model** (`Galaxy A54 5G`), and 15-digit International Mobile Equipment Identity (IMEI) `354829104829118`, which displays the **Luhn Valid** badge (confirming it passes the standard 15-digit IMEI check).
4. Scroll to **2. Two-Layer Layman Symptom Mapper (SRO v2.1.0)** and select the first symptom playbook card (`KB-C01-01`). The card highlights, and the **Non-binding Estimate (P50–P90):** box updates with the Indonesian Rupiah (`Rp`) estimate range.
5. Scroll to **5. ConsentGate & DeviceAccess**, type `Rani Kartika` into **Customer E-Signature**, and select **Create Walk-In Ticket & Generate QR Slip**. The **Custody & Triple QR Claim Slip Preview** card appears directly underneath, displaying your new ticket code (such as `TKT-2026-010`), storage bin label, and 58mm thermal slip preview.
6. Select **Quoting & POS** (`#/pos`) in the navigation menu (the desktop sidebar or the mobile bottom tab bar). The **Quoting, POS & Handover** workspace opens.
7. In the **Quoting, POS & Handover** header row, select the **TKT-2026-007** ticket quick-switcher button. The header subtitle updates to show `TKT-2026-007` for the POCO F5 (displayed as `POCO POCO F5` from brand plus model) with stage **Ready for Pickup**.
8. Select the **2. Unified POS & Cash-Up** tab. You see `Unified Repair + Retail POS (TKT-2026-007)` with **Total Due** set to `Rp 500.000`.
9. Under **Split Payment Methods**, select **50% Cash + 50% QRIS**. Both **Cash (IDR)** and **QRIS (IDR)** fill automatically with `250000`.
10. Select **Process Split Checkout**. A **Paid** invoice badge appears next to the card title, and the **Thermal Receipt (80mm)** and **Formal Invoice PDF** preview buttons appear beside the checkout button.
11. Select **Thermal Receipt (80mm)** to inspect the formatted receipt preview modal, then select **Close**. The receipt dialog closes and returns you to the Point of Sale (POS) tab.
12. Select the **3. Handover & Warranty** tab. You see `Verified OTP / QR Handover (TKT-2026-007)` showing badge **OTP: 4829**, the four checked boxes under **Customer Co-Test Confirmation**, and the **Digital Warranty Card** card showing **PREVIEW**.
13. Confirm all four checkboxes under **Customer Co-Test Confirmation** (**Display & Touch Verified**, **Charging & Battery Verified**, **Speaker & Mic Verified**, and **Biometrics & Camera Verified**) are checked, type `4829` into the **Handover OTP code** input box, and select **Complete Handover**. A confirmation banner reports `Handover verified! DeviceAccess passcode purged and Digital Warranty Card issued.`, the **DeviceAccess Passcode Vault:** badge changes to **Purged / Cleared**, the **Digital Warranty Card** badge changes to **ISSUED / ACTIVE**, and the ticket stage changes to **Closed**.

## Part 2: 2-Minute Customer Portal Preview

Now switch to the customer's mobile tracker to review live milestones and e-sign a multi-tier repair quotation.

1. Select **Sign Out** in the top header bar. The app returns you to the **Sign In to Workspace** page (`#/login`).
2. Under **1-Click Quick Demo Login (9 Actors)**, select **Dimas Wijaya (Customer)**. The standalone mobile **Budi Repair Tracker** (`#/portal`) opens automatically showing only Dimas's linked ticket (`TKT-2026-003`, `Apple iPhone 14 Pro Max`) with status **Awaiting Approval**.
3. Scroll through **Live Repair Timeline** to see checkmarks through **Quotation Sent**, then under **Quotation v1** select the radio option **Genuine OEM OLED Assembly (Apple Repair Assistant)** (`Rp 4.800.000`). The option card highlights to show your selection.
4. Confirm `Dimas Wijaya` is entered in the **Type full name to e-sign** text box, then select **Approve Quote**. A confirmation banner displays `Quotation approved! Workshop queue updated immediately.`, the quotation status badge switches to **APPROVED**, and the ticket status updates to **In Repair**.

## What You Accomplished

In 7 minutes, you completed both sides of the repair counter experience in a single browser session.

- Checked in a walk-in smartphone with a Luhn-verified IMEI, Smartphone Repair Ontology (SRO) v2.1.0 symptom mapping, customer e-signature, and Triple Quick Response (QR) claim slip.
- Settled a ready-for-pickup repair using a split 50% Cash and 50% QRIS checkout and previewed an 80mm thermal receipt.
- Verified a One-Time Password (OTP) handover that automatically cleared the device passcode vault token, closed the ticket, and activated the Digital Warranty Card.
- Reviewed a live repair timeline and approved a multi-tier quotation from the customer's mobile portal.

## Next Steps

Choose where to go next based on your role or curiosity.

- Learn your daily shift routine by role in [Workflows by Role](./workflows-by-role.md).
- Follow step-by-step instructions for bench diagnostics, independent quality testing, warehouse stock counts, or supplier orders in [Task How-To Guides](./how-to-guides.md).
- Explore all 9 pre-seeded shop scenarios — including swollen batteries, liquid damage, Google lock holds, and quality regressions — in [Scenario Walkthroughs and Tips](./walkthroughs-and-tips.md).
- Understand the safety rules, Four-Eyes approvals, and 8 shop policies behind these screens in [Concepts and Principles](./concepts-and-principles.md).
