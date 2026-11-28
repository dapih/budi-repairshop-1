# Ticket 08: Extended Channels & Customer Portal (`t08-channels-portal`)

**Status:** done (verified PASS; upgraded in v2)
**Outcome:** Build the `channels` module (`ChannelsModule`) featuring the live interactive Mobile-Frame **Customer Tracking & Approval Portal**, simulated WhatsApp/SMS/Email notification outbox (`commsChannel`), Mail-In repair, On-Site dispatch, Trade-In & Refurbishment (with 80-pt check & NIST SP 800-88 wipe cert), B2B Corporate Fleet & Insurance, Loaner Device custody, and L3/L4 Outsource tracking.

## Exclusive Files Owned
- `prototype/src/modules/channels/ChannelsModule.tsx`
- `prototype/src/modules/channels/ChannelsModule.test.tsx`
- (Optional helpers solely inside `prototype/src/modules/channels/`)

**BOUNDARY:** Read-only access to shared files. NEVER modify files outside `prototype/src/modules/channels/`.

## Requirements
1. Export `moduleDescriptor: ModuleDescriptor` with `id: 'channels'`, `order: 8`, bilingual titles (`Extended Channels & Portal` / `Kanal Lanjutan & Portal Pelanggan`), `iconName: 'Smartphone'`.
2. **Live Customer Tracking & Approval Portal (Mobile Frame)**:
   - Synced live with `selectedTicketId` (defaulting cleanly to `TKT-2026-003` when user previews customer portal).
   - Shows tokenized QR tracking timeline, transparent hold reason (e.g., awaiting approval / safety hold / awaiting parts), interactive **Multi-Tier Quote Selector + 1-Click E-Signature Approval** (`approveQuotation`), simulated QRIS payment, and Digital Warranty Card.
   - **Notification Outbox (`policy.commsChannel`)**: Displays WhatsApp Business templates (`whatsapp_first`), SMS/Email (`sms_email_first`), or Manual Receipt (`manual_receipt`), with 1-click send + delivery status log (`sendChannelNotification`).
3. **Extended Revenue & Service Channels**:
   - **Mail-In Repair**: Courier JNE/J&T resi tracking, inbound scan, mandatory **unboxing video & discrepancy checklist**.
   - **On-Site / Door-to-Door**: Technician skill+geo dispatch, van inventory list, GPS + OTP handover confirmation.
   - **Trade-In & Refurbishment Pipeline**: 80-point automated diagnostic summary, Grade `A`/`B`/`C` valuation in `Rp`, **NIST SP 800-88 Wipe Certificate** preview, and routing to Refurbish Retail SKU vs. Donor Part Harvesting.
   - **B2B Fleet & Insurance**: Corporate batch intake (`PT Nusantara Logistik`), NET-30 consolidated invoice & Evidence Pack PDF preview.
   - **Loaner Devices & L3/L4 Outsource**: Courtesy loaner (`LOAN-01`) custody & return-gate status, plus external microsoldering vendor (`OUT-01`) SLA tracker.

## Verification Test (`prototype/src/modules/channels/ChannelsModule.test.tsx`)
1. Renders the Customer Portal mobile preview for `TKT-2026-003` with all 3 quotation options; clicking Approve updates `TKT-2026-003` stage in the store.
2. Sending a notification appends an entry to `notificationOutbox` respecting `policy.commsChannel`.
3. Renders Mail-In, On-Site, Trade-In (showing NIST SP 800-88 wipe cert), B2B Fleet, Loaner, and Outsource tabs/records and allows updating a channel order status.
