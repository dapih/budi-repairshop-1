# Quickstart Tutorial: Your First 7-Minute Shift

This hands-on tutorial guides you through one complete demo shift in Budi Repair Shop using the pre-seeded workshop database. In about 7 minutes, you'll sign in as Front Desk staff, walk through the 5-step intake wizard to create a repair ticket, settle a ready-for-pickup ticket through the 3-step Checkout & Handover wizard with split payment and masked One-Time Password (OTP) verification, and then sign in as a customer to approve a multi-tier quotation. To understand why each safeguard works this way, read [Concepts and Principles](./concepts-and-principles.md); if anything looks unexpected, check [Troubleshooting and FAQ](./troubleshooting-and-faq.md).

## Before You Begin

Confirm that you have a modern browser open so every step runs without setup or installation.

- Open https://dapih.github.io/budi-repairshop-1/ in a modern desktop, tablet, or mobile browser.
- Leave the language button in the top header bar set to **EN** so every button and field matches the labels below.

## Part 1: Your First 5-Minute Shift (Counter to Handover)

You'll act as Sari at the front counter to check in a new smartphone, collect a split Cash and Quick Response Code Indonesian Standard (QRIS) payment, and issue an active digital warranty.

1. Open https://dapih.github.io/budi-repairshop-1/ in your browser. You see the **Budi Repair Shop** login screen (`#/login`) featuring four starter persona cards plus an expandable **Explore All 12 Shop & Admin Roles** accordion and a standard username/password form.
2. Select **Sari (Front Desk CS)** (marked **Recommended Start**). The app signs you in automatically and opens **Intake & Layer 0.5 Triage** (`#/intake`) with the 5-step walk-in wizard active.
3. On **Step 1 · Customer & Device Details**, enter `Rani Kartika` into **Customer Name**, `0812-5555-0199` into **Phone / WhatsApp**, choose `Samsung` and `Galaxy A54 5G`, type `354829104829118` into **IMEI 1** (showing the **Luhn Valid** badge), and select **Next**.
4. On **Step 2 · Safety Screening & Reported Problem**, leave liquid and swollen battery unchecked, select the first symptom playbook card (`KB-C01-01`) so the non-binding estimate updates in Indonesian Rupiah (`Rp`), and select **Next**.
5. On **Step 3 · Physical Condition & Quick Check**, inspect the interactive 2D cosmetic wireframe and 15-point pre-repair checklist, then select **Next**.
6. On **Step 4 · Screen Unlock & Customer Consent**, check the customer custody/consent acknowledgments, type `Rani Kartika` into **Customer E-Signature**, and select **Next**.
7. On **Step 5 · Review & Generate Claim Slip**, review the summary and select **Create Walk-In Ticket & Generate QR Slip**. The **Custody & Triple QR Claim Slip Preview** displays your new ticket code (such as `TKT-2026-010`) and 58mm thermal slip preview.
8. Select **Quoting & POS** (`#/pos`) in the left sidebar (or mobile bottom navigation bar). The **Quoting, Checkout & Handover** workspace opens.
9. In the **Select Ticket** dropdown at the top of the workspace, choose `TKT-2026-007` (`POCO F5` — **Ready for Pickup**).
10. Open the **2. Checkout & Handover** tab to launch the 3-step checkout wizard. On **Step 1 · Bill & Add-Ons**, verify the itemized repair lines and **Total Due** (`Rp 500.000`), optionally add or remove retail accessories, and select **Continue to Payment**.
11. On **Step 2 · Split Payment & Receipt**, select **50% Cash + 50% QRIS** (auto-filling `250000` for both **Cash (IDR)** and **QRIS (IDR)**), then select **Process Split Checkout**. A **Paid** invoice badge appears along with **Thermal Receipt (80mm)** and **Formal Invoice PDF** preview buttons. Preview the receipt if desired, then select **Continue to Handover**.
12. On **Step 3 · Handover & Warranty**, check all four **Customer Co-Test Confirmation** boxes (**Display & Touch Verified**, **Charging & Battery Verified**, **Speaker & Mic Verified**, and **Biometrics & Camera Verified**), click **Show OTP** if you need to confirm the masked pickup code (`4829`), type `4829` into **Handover OTP code**, and select **Complete Handover**. The passcode vault token clears (**Purged / Cleared**), the **Digital Warranty Card** switches to **ISSUED / ACTIVE**, and the ticket closes.

## Part 2: 2-Minute Customer Portal Preview

Now switch to the customer's mobile tracker to review live milestones and e-sign a multi-tier repair quotation.

1. Select **Sign Out** in the top header bar. The app returns you to the login screen (`#/login`).
2. Select **Dimas Wijaya (Customer)** from the starter persona cards. The standalone mobile **Budi Repair Tracker** (`#/portal`) opens showing Dimas's linked ticket (`TKT-2026-003`, `Apple iPhone 14 Pro Max`) with status **Awaiting Approval**.
3. Scroll through **Live Repair Timeline** to see checkmarks through **Quotation Sent**, then under **Quotation v1** select the radio option **Genuine OEM OLED Assembly (Apple Repair Assistant)** (`Rp 4.800.000`).
4. Confirm `Dimas Wijaya` is entered in the **Type full name to e-sign** box, then select **Approve Quote**. A confirmation toast/banner confirms approval, the quotation status switches to **APPROVED**, and the ticket moves to **In Repair**.

## What You Accomplished

In 7 minutes, you completed both sides of the repair counter experience in a single browser session.

- Checked in a walk-in smartphone through the 5-step intake wizard with Luhn-verified IMEI, Smartphone Repair Ontology (SRO) v2.1.0 symptom mapping, customer e-signature, and Triple Quick Response (QR) claim slip.
- Settled a ready-for-pickup repair through the 3-step Checkout & Handover wizard using a split 50% Cash and 50% QRIS payment and previewed an 80mm thermal receipt.
- Completed a 4-point co-test and masked OTP handover that purged the device passcode token, closed the ticket, and activated the Digital Warranty Card.
- Reviewed a live repair timeline and e-signed a multi-tier quotation from the customer's mobile portal.

## Next Steps

Choose where to go next based on your role or curiosity.

- Learn your daily shift routine by role in [Workflows by Role](./workflows-by-role.md).
- Follow step-by-step instructions for bench diagnostics, independent quality testing, warehouse stock counts, or supplier orders in [Task How-To Guides](./how-to-guides.md).
- Explore all 9 pre-seeded shop scenarios — including swollen batteries, liquid damage, Google lock holds, and quality regressions — in [Scenario Walkthroughs and Tips](./walkthroughs-and-tips.md).
- Understand the safety rules, Four-Eyes approvals, and 8 shop operating policies behind these screens in [Concepts and Principles](./concepts-and-principles.md).
