Qw4M

prompt:
do research for core architecture, workflow, features required for a software tool for smartphone repair services with MoSCoW prioritization method

---

answer:

# Riset Arsitektur, Workflow & Fitur: Software untuk Jasa Servis Smartphone
**Disusun dengan pendekatan domain-driven + MoSCoW (DSDM)**

> **Catatan metode:** ini *desk research* berbasis pengetahuan saya, bukan penelusuran web live. Item bertanda ⚠ (regulasi right-to-repair, akses API vendor, tanggal berlaku) wajib diverifikasi ulang sebelum masuk kontrak/backlog — domain ini bergerak cepat. Di bagian akhir ada rencana validasi lapangan supaya dokumen ini tidak berhenti sebagai fiksi arsitektur yang cantik.

**Asumsi konteks (penting, karena MoSCoW itu kontekstual):** produk SaaS multi-tenant untuk *independent repair provider* (IRP) skala 1–10 cabang, pasar Indonesia-first, model walk-in + mail-in + on-site. Fitur yang prioritasnya berubah untuk ASP resmi (Apple AASP/Samsung ASC) atau enterprise fleet saya tandai **[kondisional]**. Kalau ternyata ini tool internal satu konter, ~30% backlog di bawah langsung rontok — bilang saja, saya potong.

---

## 0. TL;DR — tujuh keputusan kunci

1. **Modular monolith**, bukan microservices. Transaksi `tiket + stok + pembayaran` butuh konsistensi ACID; jangan tukar itu dengan YAML dan doa.
2. **PostgreSQL sebagai sumber kebenaran**, dengan *append-only stock ledger* dan *audit log* — bukan tabel stok yang di-`UPDATE` seenaknya.
3. **Diferensiator bukan POS-nya.** Kasir sudah komoditas. Moat-nya: *chain-of-custody* perangkat/IMEI, inventaris terserialisasi (grade & sumber part), jejak privasi data pelanggan, dan analitik *rework/bounce rate*.
4. **Offline-capable PWA untuk meja teknisi** + aplikasi mobile untuk on-site/kurir. Wi-Fi bengkel servis adalah mitos.
5. **WhatsApp-first notification** (Indonesia), email/SMS sebagai fallback. Status page publik = pengurang 60–70% chat "sudah selesai belum, Bang?".
6. **MVP = Must-have saja, ±150 dev-days ≈ 10–12 minggu** dengan 4 builder. Sisanya buffer de-scope.
7. **Jangan bangun** ledger akuntansi, payment gateway, chat infra, atau ERP. Integrasi.

---

## 1. Lanskap pasar & positioning

### 1.1 Segmen dan konsekuensi arsitekturalnya

| Segmen | Karakter operasional | Implikasi fitur/arsitektur |
|---|---|---|
| IRP walk-in (konter) | Volume tinggi, ticket cepat (LCD/baterai 30–90 menit), kasir + teknisi orang yang sama | Check-in ≤90 detik, POS menyatu, harga flat-rate per model |
| Chain/franchise (3–50 cabang) | Transfer stok antar cabang, harga regional, komisi teknisi | Hierarki tenant, RBAC per cabang, konsolidasi laporan |
| Mail-in / refurb factory | Batch, conveyor, grading, yield, harvesting part | Work order per stasiun, BOM refurb, IMEI bulk scan |
| ASP resmi (AASP/ASC) ⚠ | Terikat sistem vendor (GSX/Samsung portal), klaim warranty, KPI vendor | Adapter API + rekonsiliasi klaim, audit klaim part |
| On-site / door-to-door | Dispatch, geolokasi, stok di mobil, pembayaran di tempat | Mobile app offline, van-as-warehouse, OTP serah terima |
| Insurance / extended warranty ⚠ | Adjudication, deductible, otorisasi, BER | Modul klaim, aturan approval, dokumentasi foto forensik |
| B2B fleet / MDM | SLA ketat, unit pengganti, invoice bulanan | Loaner pool, kontrak SLA, billing periodik |

### 1.2 Benchmark kompetitor (untuk trial, bukan untuk dikagumi)

| Produk | Kekuatan yang layak dicuri | Celah yang bisa dieksploitasi |
|---|---|---|
| RepairDesk | Repair-native POS, buyback/trade-in, RMA, komisi | UX berat, lemah di konteks lokal (QRIS/WA/IMEI) |
| RepairShopr (keluarga Syncro) | Ticketing + komunikasi pelanggan matang, automation | Bias ke MSP/IT, bukan smartphone |
| Orderry | Multi-lokasi, retail+repair, inventory kuat | Kustomisasi workflow terbatas |
| Fixably | Fokus Apple ASP, integrasi GSX ⚠ | Niché, mahal untuk IRP kecil |
| RepairQ | Franchise/retail chain | Overkill konter kecil |
| CellSmart POS | Dealer wireless + repair | Terikat pasar US |
| POS lokal (Moka/Majoo/Olsera) | QRIS, e-faktur, kasir intuitif | **Tidak punya konsep device/IMEI/work order** — ini celah utama |

**Positioning yang saya rekomendasikan:** "Repair-native, custody-grade, WhatsApp-first." Bukan "POS yang bisa servis", tapi *sistem operasi bengkel* yang kebetulan punya kasir.

### 1.3 Konteks regulasi yang mengubah desain ⚠

- **EU Regulation 2023/1670 & 2023/1669** (ecodesign + energy label smartphone/tablet, berlaku Juni 2025): ketersediaan spare part multi-tahun, requirement pembongkaran, *repairability index*. Relevan jika pasar EU/UK.
- **EU Directive 2024/1799** (right to repair, transposisi ~Juli 2026): *European Repair Information Form*, kewajiban repair di luar garansi legal. Artinya: **quotation harus bisa dicetak sebagai dokumen formal standar** — fitur yang tampak sepele, ternyata compliance.
- **US state laws**: California SB 244, Minnesota, New York, Colorado, Oregon (Oregon secara spesifik menyerang *parts pairing*). Konsekuensi: catat **status pairing/kalibrasi** per part.
- **Realitas teknis vendor** ⚠: Apple *System Configuration* / Repair Assistant (iOS 18+), *Parts & Service History*, dan perluasan Activation Lock ke komponen; Samsung *Maintenance Mode*; Pixel *Repair Mode*. Ini bukan trivia — ini menentukan apakah hasil servis memicu warning "Unknown Part" dan berujung komplain pelanggan. **Sistem harus mencatat dan mengingatkan**, bukan pura-pura dunia ini adil.
- **Indonesia**: UU PDP No. 27/2022 (perangkat servis = gudang data pribadi orang lain), registrasi IMEI Kemenperin/Bea Cukai untuk unit impor, e-Faktur/Coretax DJP.

---

## 2. Domain model & bounded contexts

```
┌──────────────────────────────────────────────────────────────┐
│  IDENTITY & TENANT (RBAC/ABAC, cabang, audit)                │
└──────────────────────────────────────────────────────────────┘
   ▲
┌──┴───────────┐   ┌──────────────┐   ┌────────────────┐
│ CUSTOMER &   │──▶│ INTAKE &     │──▶│ DIAGNOSTICS &  │
│ DEVICE (CRM) │   │ CUSTODY      │   │ WORK ORDER     │
└──────────────┘   └──────┬───────┘   └───────┬────────┘
                          │                   │
                   ┌──────▼───────┐   ┌───────▼────────┐
                   │ QUOTE &      │   │ PARTS &        │◀── PROCUREMENT
                   │ APPROVAL     │   │ INVENTORY      │    (PO/GRN/RMA)
                   └──────┬───────┘   └───────┬────────┘
                          │                   │
                   ┌──────▼───────────────────▼────────┐
                   │ BILLING / POS / WARRANTY & REWORK │
                   └──────┬────────────────────────────┘
                          │
        ┌─────────────────▼──────────────────┐
        │ NOTIFICATION │ LOGISTICS │ ANALYTICS│
        └────────────────────────────────────┘
```

**Event domain penting** (dipakai untuk notifikasi, analitik, dan kelak ekstraksi service):
`DeviceCheckedIn`, `DiagnosisCompleted`, `QuoteSent`, `QuoteApproved/Declined`, `PartReserved`, `PartConsumed`, `BackorderCreated`, `RepairStarted/Completed`, `QCPassed/QCFailed`, `DeviceReadyForPickup`, `PaymentCaptured`, `DeviceHandedOver`, `ReworkOpened`, `DeviceAbandoned`.

**Entitas inti (dan yang sering dilupakan):**

| Entitas | Catatan kritis |
|---|---|
| `Device` | Bukan sekadar string. IMEI 1/2, serial, model code, storage, warna, battery health, status Activation Lock / FRP, sumber perolehan |
| `RepairTicket` | Punya *state machine* eksplisit + SLA timer per state |
| `CustodyEvent` | Siapa memegang unit, kapan, di lokasi mana, bukti foto — append-only |
| `ConditionReport` | Foto 6 sisi + checklist goresan/retak/air, ditandatangani pelanggan saat check-in |
| `ConsentRecord` | Persetujuan pengerjaan, risiko data, batas nilai ganti rugi, izin wipe |
| `PartInstance` | Serial/IMEI part, grade (OEM/pulled/aftermarket A/B/C), sumber, harga perolehan, status pairing |
| `StockMovement` | Ledger: `RECEIPT/RESERVE/CONSUME/RETURN/TRANSFER/ADJUST/SCRAP` |
| `WarrantyPolicy` | Durasi per jenis part & jenis servis, exclusion (cair/pecah/segel rusak) |
| `TechnicianAssignment` | Skill-based, untuk komisi & analisis produktivitas |

---

## 3. Arsitektur

### 3.1 Architecture Decision Records (ringkas)

| Keputusan | Pilihan | Alasan | Alternatif & kapan pindah |
|---|---|---|---|
| Gaya arsitektur | **Modular monolith** + outbox pattern | Tim kecil, integritas transaksi, deploy murah | Ekstrak `notification` & `analytics` saat >50 tenant aktif |
| Primary DB | **PostgreSQL 16** | RLS untuk multi-tenant, JSONB untuk spek device, FTS, transaksi | — |
| Multi-tenancy | Shared DB + `tenant_id` + **Row Level Security** | Murah, migrasi mudah | Schema-per-tenant untuk klien enterprise |
| Backend | **Laravel 11 + Filament** (opsi A) / **NestJS + Prisma** (opsi B) | A: velocity + talent pool Indonesia; B: satu bahasa dengan FE | Django/Celery jika tim Python |
| Frontend | Next.js (kasir/admin) + **PWA offline-first** (meja teknisi) | Bengkel butuh IndexedDB + sync queue | Flutter jika butuh scanner/printer native intensif |
| Mobile on-site | Flutter / React Native | Kamera, GPS, tanda tangan, thermal printer BT | — |
| Async | Redis + queue (Horizon/BullMQ) + scheduler | Notifikasi, retry, laporan berat | Kafka: belum perlu, jangan halusinasi skala |
| File | S3-compatible (foto/video condition report), signed URL, lifecycle policy | Bukti sengketa = aset, bukan sampah | — |
| Search | `pg_trgm` + FTS → Meilisearch | Cari IMEI/nama/no tiket harus instan | OpenSearch saat >5 juta tiket |
| Reporting | Read replica + materialized view → ClickHouse | Jangan `GROUP BY` di OLTP | — |
| Observability | OpenTelemetry + Sentry + Grafana/Loki | MTTR | — |
| Deployment | Docker + IaC + CI/CD blue-green, single region | RPO 15 mnt / RTO 4 jam | Multi-region saat SLA enterprise |

### 3.2 Diagram lapisan

```
[Clients]  Kasir Web │ PWA Teknisi (offline) │ App On-site │ Portal Pelanggan (status)
    │ HTTPS/JWT + tenant claim
[Edge]     CDN/WAF · rate limit · idempotency-key
    │
[App]      API Gateway ringan → Modules:
           Intake · Diagnostics · WorkOrder · Inventory · Billing · Warranty · CRM
           ├─ Domain services (invariants di sini, bukan di controller)
           ├─ Outbox → Queue → Workers (WA/SMS/email, label, laporan, sync GSX)
           └─ Anti-Corruption Layer: PaymentGW · Logistics · SupplierAPI · VendorAPI · Accounting
    │
[Data]     Postgres (RLS, ledger, audit) │ Redis │ Object Storage │ Replica/OLAP
    │
[Cross]    KMS/Vault (passcode, API keys) · Audit hash-chain · Backup PITR
```

### 3.3 Non-functional requirements (angka, bukan adjektiva)

| Aspek | Target |
|---|---|
| Latensi | p95 API < 300 ms; pencarian IMEI < 500 ms |
| Check-in lengkap | ≤ 90 detik (ukur di lapangan, bukan di Figma) |
| Ketersediaan | 99,9% bulanan; mode *degraded* kasir tetap bisa transaksi offline |
| Offline | Antrean ≥ 200 operasi, resolusi konflik *last-writer-wins* + log konflik untuk stok (stok: **server-authoritative**, tidak boleh LWW) |
| Skala awal | 10.000 tiket/cabang/bulan, 500rb PartInstance/tenant |
| Foto | Upload progresif di 3G, kompresi client-side ≤ 300 KB/frame |
| Uang | Integer minor unit + kode currency; 금지 float |
| Retensi | Foto sengketa 24 bulan; passcode **hapus otomatis saat tiket closed** |

### 3.4 Keamanan & privasi (di sini produk bisa menang atau dituntut)

- **Passcode vault**: envelope encryption via KMS, akses *per-ticket*, dicatat di audit (siapa, kapan, dari device mana), auto-expire saat serah terima. Tidak pernah masuk log, chat, atau label cetak.
- **Repair/Maintenance Mode flag** wajib di check-in ⚠: kalau pelanggan bisa mengaktifkannya, toko tidak perlu passcode sama sekali. Ini *privacy by design* yang gratis.
- **IMEI masking** untuk role non-privileged; ekspor dibatasi + di-watermark.
- **RBAC + ABAC**: kasir tak boleh lihat margin part; teknisi tak boleh ubah harga; owner wajib 2FA.
- **Audit tamper-evident** (hash-chain per tenant) — nilai jual saat sengketa "layar saya dulu tidak begini".
- **PCI DSS**: pakai hosted payment/QRIS, jangan pernah simpan PAN (SAQ-A).
- **Data wipe certificate** mengacu NIST SP 800-88 (purge/crypto-erase) untuk buyback/refurb, lengkap dengan serial + timestamp + operator.
- **Cek IMEI blacklist / status registrasi** ⚠ sebelum buyback — mitigasi risiko menerima barang curian.

---

## 4. Workflow blueprint

### 4.1 State machine tiket (jantung sistem)

```
DRAFT → CHECKED_IN → TRIAGE → DIAGNOSING → QUOTE_SENT
                                               │
                    ┌──────────────┬───────────┴──────────┐
                    ▼              ▼                      ▼
              APPROVED       DECLINED (→ RETURNED_AS_IS)  NO_RESPONSE (aging)
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
   IN_REPAIR              AWAITING_PARTS (backorder, SLA pause)
        │                       │
        ▼                       └──▶ IN_REPAIR
   QC_TESTING ──fail──▶ IN_REPAIR (rework internal, hitung!)
        │pass
        ▼
 READY_FOR_PICKUP → NOTIFIED → HANDED_OVER → CLOSED (lunas + warranty aktif)

Cabang: BER (beyond economical repair) · OUTSOURCED (L3/microsoldering)
        · UNCOLLECTED_AGING (kebijakan >X hari) · WARRANTY_REOPEN → DIAGNOSING
```
Aturan yang sering hilang di kompetitor: **SLA pause saat menunggu parts atau approval pelanggan**. Tanpa ini, laporan TAT Anda fiksi dan teknisi jadi kambing hitam.

### 4.2 Alur walk-in (target waktu per langkah)

1. **Identifikasi** (10s): scan IMEI/serial → autofill model, riwayat servis, status garansi.
2. **Condition report** (25s): foto 6 sisi + checklist + tanda tangan digital; sistem generate PDF.
3. **Consent & data advisory** (15s): risiko data, backup, Activation Lock, izin wipe, batas tanggung jawab.
4. **Triage & estimasi** (15s): pilih job dari katalog flat-rate per model → estimasi harga & durasi.
5. **Cetak label QR** (5s): tiket + unit + part tray, satu nomor untuk semua.
6. **Diagnosis** → update temuan, foto bukti, opsional revisi quote.
7. **Approval pelanggan** via WhatsApp/link (bukan telepon yang tak terlacak).
8. **Alokasi part**: reserve `PartInstance` (scan serial) → stok terkunci, bukan hilang misterius.
9. **Eksekusi + QC checklist** per jenis perbaikan (mis. uji sentuh seluruh area, Face ID, sinyal, kamera, wireless charge, water seal).
10. **Notifikasi ready** + invoice/QRIS.
11. **Serah terima**: verifikasi identitas/QR, pelanggan uji di tempat, tanda tangan, passcode dihapus, warranty card digital.

### 4.3 Lima alur lain yang wajib didesain sejak awal

| Alur | Titik kritis yang sering bocor |
|---|---|
| **Mail-in** | Label & manifest, scan inbound, **video unboxing**, penanganan discrepancy (unit berbeda dari deskripsi), asuransi kirim, retur |
| **On-site** | Dispatch by skill+geo, van inventory, OTP serah terima, pembayaran mobile, bukti foto lokasi |
| **Warranty/RMA rework** | Deteksi otomatis "tiket baru untuk device+job yang sama dalam masa garansi" → tandai *rework*, bukan omzet baru; biaya ditanggung toko/supplier |
| **Supplier defect return** | Part gagal → klaim vendor, credit note, update *warranty claim rate per supplier & grade* (ini data paling berharga di seluruh sistem) |
| **Trade-in / buyback / refurb** | Grading A/B/C, cek blacklist & Activation Lock, wipe certificate, harvesting part masuk ledger dengan harga perolehan = alokasi nilai unit |

**Edge case yang harus punya jalur eksplisit:** no fault found, pelanggan menolak setelah diagnosis (biaya diagnosis?), unit tidak diambil 90 hari, kerusakan tambahan ditemukan saat pembongkaran (re-consent!), unit mati total sehingga IMEI tak terbaca, part dipinjam dari unit display, teknisi merusak part saat pemasangan (shrinkage vs training issue).

---

## 5. Katalog fitur + MoSCoW

### 5.1 Aturan main (supaya MoSCoW tidak jadi tempat sampah)

- **Must**: tanpa ini rilis **tidak layak/tidak legal/tidak aman**, dan tidak ada workaround manual yang masuk akal. Uji: *"Kalau saya hapus, apakah saya harus membatalkan rilis?"* Kalau jawabannya "agak repot", itu **Should**, bukan Must.
- **Should**: penting, menyakitkan kalau tidak ada, tapi ada workaround sementara (spreadsheet, proses manual).
- **Could**: bernilai, murah, dikerjakan kalau ada sisa kapasitas.
- **Won't (this release)**: **eksplisit keluar scope**, dengan pemicu revisitas. Ini kategori paling jujur dan paling sering dihilangkan.
- **Aturan effort DSDM**: Must ≤ **60%** kapasitas timebox; Should ~20%; Could ~20% → 40% kapasitas adalah *buffer de-scope* yang membuat tanggal rilis bukan fantasi.
- MoSCoW bukan model skoring. Untuk mengurutkan **di dalam** kategori Must, pakai WSJF/RICE (value × urgency ÷ effort) + risiko.

### 5.2 Katalog (R1 = MVP, R2 = 3–6 bln, R3 = 6–12 bln)

**A. Identity, tenant, akses**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| A1 | Auth + 2FA owner, sesi terikat device | Must | R1 | Data pelanggan orang lain |
| A2 | Tenant + cabang (hierarki) | Must | R1 | Pondasi, mahal diubah belakangan |
| A3 | RBAC preset (owner/manajer/kasir/teknisi/gudang) | Must | R1 | Cegah manipulasi harga & stok |
| A4 | ABAC per cabang & shift | Should | R2 | Chain |
| A5 | SSO/SAML, SCIM | Won't | R3+ | Pemicu: klien enterprise |
| A6 | Subscription billing & plan gating | Should **[Must jika SaaS komersial]** | R1/R2 | Tergantung model bisnis |

**B. CRM & device registry**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| B1 | Profil pelanggan + multi-device | Must | R1 | — |
| B2 | Device registry (IMEI/serial/model/storage) | Must | R1 | Kunci diferensiasi |
| B3 | Riwayat servis per device lintas cabang | Must | R1 | Basis deteksi rework |
| B4 | Import pelanggan/unit dari Excel/CSV | Must | R1 | Migrasi = syarat adopsi |
| B5 | Segmentasi & campaign (WA blast opt-in) | Could | R3 | Risiko spam & biaya |
| B6 | Loyalty/poin, referral | Could | R3 | — |

**C. Intake & custody**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| C1 | Check-in cepat + scan IMEI/QR | Must | R1 | ≤90 detik |
| C2 | Condition report foto + checklist | Must | R1 | Asuransi sengketa termurah |
| C3 | Consent digital + tanda tangan + PDF | Must | R1 | Kepatuhan & sengketa |
| C4 | Label QR (tiket/unit/tray) + printer | Must | R1 | Tanpa ini, unit tertukar |
| C5 | Passcode vault terenkripsi + auto-expire | Must | R1 | UU PDP |
| C6 | Flag Repair/Maintenance Mode & Activation Lock ⚠ | Must | R1 | Menghindari deadlock serah terima |
| C7 | Chain-of-custody event log | Must | R1 | Anti "unit hilang" |
| C8 | Rak/lokasi penyimpanan unit + audit stok fisik | Should | R2 | Skala >30 unit/hari |

**D. Diagnostics & QC**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| D1 | Template diagnosis per gejala | Must | R1 | Konsistensi & kecepatan |
| D2 | QC checklist wajib per jenis repair | Must | R1 | Menekan bounce rate |
| D3 | Foto/video before-after tersimpan | Must | R1 | Bukti |
| D4 | Guided troubleshooting tree (knowledge base) | Should | R2 | Onboarding teknisi junior |
| D5 | Integrasi diagnosti vendor (AST/GSX) ⚠ | Could **[Must untuk ASP]** | R3 | Akses terbatas |
| D6 | Board-level/microsoldering worksheet & skema | Could | R3 | Niché L3 |

**E. Quotation & approval**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| E1 | Katalog job flat-rate per model + estimasi | Must | R1 | Harga konsisten |
| E2 | Quote multi-opsi (OEM vs aftermarket) + link approval | Must | R1 | Transparansi grade = fewer komplain |
| E3 | Re-consent saat temuan tambahan | Must | R1 | Sumber sengketa #1 |
| E4 | Deposit/uang muka | Should | R2 | Mail-in & part mahal |
| E5 | Format quotation standar regulasi (EU form) ⚠ | Could **[Must jika EU]** | R3 | Compliance-driven |

**F. Work order & teknisi**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| F1 | Assignment manual + queue board (kanban) | Must | R1 | Visibilitas antrean |
| F2 | Timer kerja + status per tiket | Must | R1 | Basis TAT & komisi |
| F3 | Skill-based auto-routing | Should | R2 | Utilisasi |
| F4 | Komisi/upah per job (flat vs hourly) | Should | R2 | Bisa payroll manual sementara |
| F5 | Offline bench mode (PWA sync) | Should | R2 | Naik Must jika Wi-Fi buruk |
| F6 | Outsourcing/subcontract tracking (L3) | Could | R3 | — |

**G. Parts & inventory**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| G1 | SKU part + kompatibilitas model (fitment) | Must | R1 | Salah part = rework |
| G2 | Stock ledger append-only + stok per lokasi | Must | R1 | Integritas |
| G3 | PartInstance terserialisasi + grade + sumber | Must | R1 | Moat & klaim supplier |
| G4 | Reserve → consume saat repair | Must | R1 | Cegah double-allocation |
| G5 | Stock opname + adjustment beralasan & approval | Must | R1 | Shrinkage |
| G6 | Reorder point / min-max + alert | Should | R2 | Bisa manual awal |
| G7 | Transfer antar cabang + in-transit | Should **[Must jika chain]** | R2 | — |
| G8 | Status pairing/kalibrasi part ⚠ | Should | R2 | Kepatuhan right-to-repair |
| G9 | Consignment stock & supplier catalog sync | Could | R3 | — |

**H. Procurement**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| H1 | Supplier + harga perolehan + lead time | Must | R1 | Margin tak terhitung tanpa ini |
| H2 | PO + receiving (GRN) + scan serial masuk | Must | R1 | Titik masuk data serial |
| H3 | Backorder & alokasi ke tiket | Must | R1 | SLA pause |
| H4 | Supplier defect RMA + credit note | Should | R2 | ROI tinggi |
| H5 | Auto-PO dari forecast, multi-supplier比价 | Could | R3 | — |

**I. Billing / POS**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| I1 | Invoice + item job/part + diskon berizin | Must | R1 | — |
| I2 | Pembayaran tunai/transfer/QRIS + split | Must | R1 | Konteks Indonesia |
| I3 | Struk thermal + invoice digital | Must | R1 | — |
| I4 | Refund/void dengan approval & jejak audit | Must | R1 | Anti-fraud |
| I5 | Tutup kasir (shift reconciliation, blind count) | Must | R1 | Kebocoran kas |
| I6 | Pajak & ekspor akuntansi (CSV) | Must | R1 | Kepatuhan lokal |
| I7 | Integrasi payment gateway + accounting API | Should | R2 | Midtrans/Xendit/Jurnal/Accurate |

**J. Warranty & rework**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| J1 | Warranty policy per job/part + kartu digital | Must | R1 | Ekspektasi pelanggan |
| J2 | Deteksi otomatis rework + tidak dihitung omzet | Must | R1 | Kejujuran metrik |
| J3 | Klaim garansi + verifikasi segel/foto | Must | R1 | — |
| J4 | Analisis klaim per supplier/grade/teknisi | Should | R2 | Senjata negosiasi采购 |
| J5 | Klaim asuransi/extended warranty ⚠ | Could **[Must jika ASP/insurance]** | R3 | Adjudication kompleks |

**K. Logistics & lapangan**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| K1 | Mail-in: instruksi kirim + input resi + scan inbound | Must | R1 | Jika mail-in masuk scope |
| K2 | Video unboxing + discrepancy report | Should | R2 | Sengketa kirim |
| K3 | Integrasi kurir/label otomatis (agregator) | Should | R2 | — |
| K4 | Dispatch on-site + GPS + OTP | Could | R3 | Lini bisnis terpisah |
| K5 | Van inventory & mobile payment | Could | R3 | — |
| K6 | Loaner/unit pengganti + kontrak SLA B2B | Could **[Must jika fleet]** | R3 | — |

**L. Komunikasi**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| L1 | WhatsApp template transaksional (status, quote, ready) ⚠ | Must | R1 | Kanal utama; siapkan lead time approval template |
| L2 | Portal status publik via link/QR | Should | R2 | Effort kecil, ROI besar — kandidat naik Must |
| L3 | Email/SMS fallback + retry | Should | R2 | WA bisa gagal |
| L4 | Inbox percakapan terikat tiket | Could | R3 | Jangan bangun chat sendiri |
| L5 | CSAT/NPS pasca-servis otomatis | Should | R2 | Umpan balik murah |

**M. Analitik**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| M1 | Dashboard operasional (antrean, aging, TAT) | Must | R1 | Manajer butuh hari ini |
| M2 | Laporan penjualan & margin per tiket | Must | R1 | — |
| M3 | Export semua laporan (CSV/XLSX) | Must | R1 | Escape hatch |
| M4 | KPI lanjutan (first-time-fix, fill rate, stock turn) | Should | R2 | — |
| M5 | Forecast part & anomaly detection (fraud) | Could | R3 | Data dulu, model nanti |

**N. Compliance & platform**

| ID | Fitur | Prioritas | Rilis | Catatan |
|---|---|---|---|---|
| N1 | Audit log append-only semua aksi sensitif | Must | R1 | — |
| N2 | Backup PITR + uji restore terjadwal | Must | R1 | Backup tanpa uji restore = mitos |
| N3 | Data subject request (akses/hapus) & retensi | Must | R1 | UU PDP/GDPR |
| N4 | Wipe certificate (NIST 800-88) | Should **[Must jika buyback]** | R2 | — |
| N5 | Cek IMEI blacklist/registrasi ⚠ | Should | R2 | Risiko barang curian |
| N6 | Sertifikasi ISO 27001 / SOC 2 | Won't | R3+ | Pemicu: tender enterprise |
| N7 | API publik + webhook + dokumentasi | Should | R2 | Ekosistem |
| N8 | White-label / marketplace multi-vendor | Won't | R3+ | Model bisnis berbeda total |
| N9 | AI: auto-diagnosis dari foto, price suggestion, ringkasan tiket | Could | R3 | Jangan jadi MVP; data belum ada |

### 5.3 Ledger prioritas & kapasitas (R1 timebox ≈ 250 dev-days)

| Kategori | Dev-days | % kapasitas | Konsekuensi |
|---|---|---|---|
| Must | 148 | 59% | Rilis batal kalau ada yang gagal |
| Should | 50 | 20% | Kandidat drop pertama |
| Could | 52 | 21% | Buffer nyata |
| **Total** | **250** | 100% | MVP (Must saja) ≈ minggu 10–12 |

### 5.4 Contoh acceptance criteria (untuk tiga Must paling berisiko)

```gherkin
# C1/C2 Check-in
Diberikan IMEI valid yang discan
Ketika kasir menyelesaikan check-in
Maka tiket tercipta dengan nomor unik per cabang, condition report ≥6 foto,
     consent bertanda tangan, label QR tercetak, dan CustodyEvent pertama tercatat
Dan seluruh alur selesai ≤90 detik pada perangkat mid-range

# G4 Konsumsi part (konkurensi)
Diberikan satu PartInstance serial S sudah di-reserve tiket T1
Ketika teknisi T2 mencoba mengonsumsi S
Maka sistem menolak dengan konflik eksplisit, stok tidak berubah,
     dan aksi tercatat di audit (idempotency-key mencegah double-consume saat retry)

# J2 Deteksi rework
Diberikan device D pernah servis job J dalam masa garansi aktif
Ketika tiket baru untuk D+J dibuat
Maka tiket ditandai WARRANTY_REWORK, bernilai Rp0 pada laporan omzet,
     dan otomatis terhubung ke tiket asal + PartInstance penyebab
```

---

## 6. Skema data: constraint yang menentukan hidup-mati

```sql
-- Stok adalah hasil ledger, bukan angka yang bisa diketik manual
CREATE TABLE stock_movement (
  id            BIGSERIAL PRIMARY KEY,
  tenant_id     UUID NOT NULL,
  location_id   UUID NOT NULL,
  part_instance_id UUID,          -- wajib untuk part terserialisasi
  sku_id        UUID NOT NULL,
  qty_delta     INT  NOT NULL,    -- +masuk / -keluar
  reason        TEXT NOT NULL,    -- RECEIPT|RESERVE|CONSUME|RETURN|TRANSFER|ADJUST|SCRAP
  ref_type      TEXT, ref_id UUID,
  actor_id      UUID NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);  -- append-only: REVOKE UPDATE, DELETE

-- Invariant yang diuji setiap malam:
-- SUM(qty_delta) per (sku, location) = snapshot stok; selisih ≠ 0 → alert.
```

Aturan lain yang wajib:
- `UNIQUE (tenant_id, imei)` pada device; `UNIQUE (tenant_id, serial)` pada part_instance.
- Nomor tiket dari sequence per cabang per tahun, **bukan** `count(*)+1`.
- Transisi status hanya lewat tabel transisi yang di-whitelist (state machine di domain layer, bukan `UPDATE status` bebas).
- Uang: `BIGINT` minor unit + `currency`; kurs disimpan per transaksi.
- Soft delete + audit untuk entitas finansial; **hard delete hanya untuk data pribadi atas permintaan DSR**, dengan jejak bahwa penghapusan terjadi.
- Semua mutasi lintas-modul lewat *outbox* dalam satu transaksi → tidak ada event yang hilang saat queue mati.

---

## 7. KPI yang harus lahir dari sistem (bukan dari perasaan)

| KPI | Definisi | Target sehat |
|---|---|---|
| TAT median & p90 | check-in → ready, **dikurangi** waktu tunggu approval/part | LCD ≤ 2 jam; p90 ≤ 1 hari |
| First-time-fix rate | tiket selesai tanpa rework internal/pelanggan | ≥ 95% |
| Rework/bounce rate | klaim garansi valid ÷ tiket | ≤ 3% |
| Quote approval rate | approved ÷ sent | ≥ 70% |
| Parts fill rate | tiket tanpa backorder ÷ total | ≥ 90% |
| Stock turns & dead stock | per kuartal; aging >180 hari | turns ≥ 6× |
| Margin per tiket | harga − (part + labor + overhead alokasi) | dipantau per jenis job |
| Warranty claim per supplier/grade | klaim ÷ part terpasang | dasar pemutusan vendor |
| Uncollected aging | unit >30/60/90 hari | < 1% |
| Cash variance per shift | selisih hitung kas | ≈ 0 |

---

## 8. Roadmap, tim, dan realitas fisik

**Tim MVP (16 minggu):** 1 PM/BA (sekaligus researcher lapangan), 1 UI/UX, 2 backend, 1 frontend/PWA, 1 QA part-time, 1 DevOps part-time.

| Fase | Minggu | Output |
|---|---|---|
| Discovery & validasi | 0–2 | 15–20 wawancara toko, time-motion study di meja servis, process map, backlog MoSCoW disetujui |
| Fondasi | 3–5 | Tenant/RBAC, device registry, skema ledger, CI/CD, observability |
| Alur inti | 6–10 | Check-in→QC→serah terima, inventaris terserialisasi, POS/QRIS, WA notifikasi |
| Hardening & pilot | 11–14 | Pilot 2 toko (1 walk-in, 1 mail-in), migrasi data, uji restore, load & security test |
| MVP GA | 15–16 | Must lengkap, dokumentasi, training, pricing |
| R2 | bln 4–6 | Should: portal status, PO/RMA supplier, transfer cabang, komisi, KPI lanjutan |
| R3 | bln 7–12 | Could: on-site, refurb, asuransi, AI assist, API publik |

**Hardware yang harus diuji sejak sprint awal** (sering dilupakan sampai minggu 14): label printer (Zebra/TSC), scanner 2D atau kamera untuk DataMatrix IMEI, thermal receipt printer, cash drawer, timbangan/lightbox foto, ESD mat, printer tanda tangan/BT untuk on-site.

---

## 9. Risiko & mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Akses API vendor (GSX/portal) tertutup ⚠ | Modul ASP mati | Desain adapter + fallback input manual/rekonsiliasi CSV; jangan jadikan MVP bergantung |
| Parts pairing/kalibrasi & warning "Unknown Part" ⚠ | Komplain & retur | Field status pairing, disclosure di quote, checklist kalibrasi pasca-repair |
| Perubahan regulasi right-to-repair | Scope creep | Fitur compliance dibuat *config-driven* per yurisdiksi, bukan hardcode |
| Kebocoran data pelanggan dari unit | Pidana/reputasi | Repair-mode default, passcode vault, audit akses, retensi pendek, larangan foto isi layar |
| Fraud internal (part & kas) | Margin hilang | Ledger append-only, blind cash count, serial scanning, anomaly report |
| Adopsi rendah (teknisi kembali ke Excel) | Produk mati | Ukur waktu check-in, import data, mode offline, training di toko, satu layar untuk kasir+teknisi |
| Scope creep "sekalian ERP" | Rilis tak pernah tiba | Won't-have eksplisit + aturan 60/20/20 dipaksakan PM |
| Ketergantungan WhatsApp BSP | Notifikasi mati | Fallback SMS/email + portal status |

---

## 10. Validasi riset lanjutan (yang membuat dokumen ini bukan asumsi)

1. **Wawancara 15–20 toko** lintas segmen (konter, chain, mail-in, ASP). Pertanyaan kunci: bagaimana mereka menangani sengketa kerusakan awal, unit tak diambil, part cacat, dan komplain "kok ada tulisan layar tidak asli".
2. **Time-motion study**: rekam 30 check-in nyata dengan stopwatch. Kalau rata-rata 4 menit, target 90 detik Anda adalah hipotesis produk yang paling berharga.
3. **Shadowing 2 hari** di meja teknisi — cari *workaround* spreadsheet, sticky note, dan grup WA. Setiap workaround adalah fitur yang belum dinamai.
4. **Trial kompetitor** (RepairDesk, Orderry, RepairShopr) dengan skenario uji identik; catat jumlah klik untuk alur inti.
5. **Verifikasi regulasi & API** ⚠ langsung ke sumber primer: teks Regulation (EU) 2023/1670 & Directive 2024/1799, situs program Apple IRP/AASP, dokumentasi Samsung service portal, UU PDP 27/2022 + aturan pelaksana, regulasi IMEI Kemenperin/Bea Cukai, ketentuan DJP/Coretax.
6. **Concierge MVP**: jalankan alur inti dengan tool no-code di 1 toko selama 2 minggu sebelum menulis kode modul ke-3.
7. **Uji willingness-to-pay**: pricing per cabang/bulan vs per teknisi vs take-rate pembayaran; uji 3 titik harga.

**Pertanyaan terbuka yang saya butuh jawabannya untuk menajamkan MoSCoW:**
(a) SaaS komersial atau tool internal? (b) ASP resmi atau IRP? (c) Mail-in/on-site masuk MVP? (d) Buyback/refurb ada? (e) Jumlah cabang & volume tiket/hari? (f) Pasar: Indonesia saja atau juga EU/US? (g) Sudah ada sistem kasir/akuntansi yang harus dipertahankan?

---

Kalau mau, saya bisa lanjut ke salah satu dari ini: **(1)** ERD lengkap + DDL Postgres siap migrasi, **(2)** backlog CSV siap impor ke Jira/Linear lengkap dengan story point & acceptance criteria, **(3)** diagram BPMN swimlane untuk 6 alur di atas, atau **(4)** versi English dari dokumen ini untuk investor/vendor.

---

prompt:
elaborate more on "Triage & estimasi, Diagnosis, Eksekusi + QC workflow. I'm also thinking a feature like knowledge management which can be huge and complex (e.g., retrieving, collecting, processing and managing tech docs and user guide from manufacturer; previews, reviews, use cases, discussion, and tutorials from manufacturer official sites, blog & social media posts, news media, community forum, youtube)

---

answer:

# Elaborasi: Triage → Diagnosis → Eksekusi/QC, plus Subsistem Knowledge Management

> **Tesis pembuka:** tiga fase ini sering dicampur jadi satu blob bernama "servis", dan di situlah margin bocor. Triage itu **keputusan routing murah**; diagnosis itu **investigasi berbiaya**; eksekusi itu **produksi dengan gerbang mutu**. Ketiganya punya anggaran waktu, output, dan metrik yang berbeda.
>
> Dan soal knowledge management: itu **bukan wiki, bukan folder PDF, bukan chatbot**. Itu rantai pasok pengetahuan yang harus punya provenance, masa berlaku, cakupan model, dan penanggung jawab. Salah desain, Anda membangun perpustakaan berisi racun yang tampil percaya diri.

---

# BAGIAN I — Tiga workflow, dibedah

## I.0 Prinsip pemisahan & sub-state machine

| Fase | Pertanyaan yang dijawab | Anggaran | Output | Siapa |
|---|---|---|---|---|
| Triage | "Ini masuk jalur mana, berapa kira-kira, dan aman tidak?" | 60–180 detik | Routing + estimasi rentang + hazard flag | Kasir/CS terlatih |
| Diagnosis | "Apa akar masalahnya, terbukti dengan apa?" | 10–45 menit (L1/L2), timeboxed | Root cause berkode + evidence + BOM | Teknisi L1–L3 |
| Eksekusi + QC | "Sudah diperbaiki sesuai SOP dan terbukti berfungsi?" | Sesuai flat-rate job | Unit lulus QC + evidence pack + garansi | Teknisi + QC lead |

```
CHECKED_IN
 └─ TRIAGE
     ├─ HAZARD_HOLD (baterai kembung / cairan / panas) ──▶ protokol keselamatan
     ├─ LOCK_HOLD (Activation Lock / FRP, bukti kepemilikan)
     ├─ OEM_ELIGIBLE (program servis resmi ⚠) ──▶ rujuk, jangan tagih
     ├─ DATA_FIRST (permintaan recovery) ──▶ jalur khusus, larangan flash
     ├─ BER_CANDIDATE ──▶ konfirmasi ekonomi ke pelanggan
     └─ TRIAGED → DIAGNOSING
                    ├─ HYPOTHESIS_TESTING ⇄ EVIDENCE_CAPTURE
                    ├─ BUDGET_EXCEEDED → ESCALATE(L2/L3) | OUTSOURCE | STOP_LOSS
                    ├─ NFF (no fault found) → SOAK_TEST → NFF_CLOSE
                    └─ ROOT_CAUSE_CONFIRMED → QUOTE_SENT → APPROVED
                                                              │
        ┌─────────────────────────────────────────────────────┘
        └─ PREFLIGHT_GATE ──▶ IN_REPAIR (step-gated) ──▶ CALIBRATION
                                 │                          │
                                 └─ PAUSED(part/tool/help)   ▼
                                                        QC_TESTING
                                        ├─ fail → REWORK_INTERNAL (kode penyebab)
                                        └─ pass → READY_FOR_PICKUP → CO_TEST → HANDED_OVER
```

Aturan keras: **transisi hanya lewat gate**, dan setiap gate meninggalkan jejak siapa-kapan-bukti. Kalau status bisa di-drag bebas di kanban tanpa bukti, seluruh analitik Anda jadi dekorasi.

---

## I.1 Triage & Estimasi

### I.1.1 Masalah pertama: bahasa pelanggan ≠ bahasa teknis

Pelanggan bilang "mati total". Itu bisa berarti: tidak ada daya, ada daya tapi tidak tampil, bootloop, mati saat baterai 30%, atau mati setelah kena air. Triage harus menerjemahkan **keluhan awam → symptom code kanonik** lewat wizard pertanyaan pendek.

| Keluhan awam | Pertanyaan penyaring (maks 3) | Symptom code kandidat |
|---|---|---|
| "Mati total" | Pernah jatuh/kena air? Dicas ada respons? Layar pernah menyala sekilas? | `PWR-NOPOWER`, `PWR-NODISPLAY`, `PWR-BOOTLOOP`, `PWR-RANDOMSHUTDOWN` |
| "Tidak dicas" | Kabel/charger lain? Port longgar? Wireless charge jalan? | `CHG-NODETECT`, `CHG-SLOW`, `CHG-PORTMECH`, `CHG-IC` |
| "Layar retak" | Sentuh masih respons? Ada garis/blob? Face ID/sidik jari normal? | `DSP-GLASS`, `DSP-LCD`, `DSP-TOUCH`, `DSP-PAIREDWARN` |
| "Cepat panas & boros" | Sejak update OS? Baterai pernah diganti? | `BAT-DRAIN-SW`, `BAT-DRAIN-HW`, `PWR-SHORT` |

**Desain:** ontology symptom dua lapis (layman label ↔ canonical code) dengan sinonim Bahasa Indonesia/daerah. Ini aset yang bisa dijual; jangan hardcode di dropdown.

### I.1.2 Gerbang keselamatan & legal (dieksekusi SEBELUM estimasi)

| Gate | Pemicu | Aksi sistem |
|---|---|---|
| `HAZARD_HOLD` | Baterai kembung, bau elektrolit, panas, cairan aktif | Larang cas/heat, isolasi (LiPo bag/pasir), foto, tiket prioritas, SOP处置 khusus |
| `LOCK_HOLD` | Activation Lock / FRP aktif, IMEI blacklist ⚠ | Minta bukti kepemilikan; tanpa itu, tolak servis tertentu |
| `OEM_ELIGIBLE` ⚠ | Model+serial masuk program servis/garansi resmi | Tampilkan "berpotensi gratis di OEM" — jangan tagih pelanggan untuk kesalahan pabrikan |
| `DATA_FIRST` | Pelanggan butuh data, unit mati | Jalur recovery: **larangan flash/restore**, consent risiko, harga berbeda |
| `WARRANTY_SEAL` | Segel resmi utuh | Peringatan void warranty + persetujuan tertulis |
| `BER_CANDIDATE` | Estimasi > 60–70% nilai pasar perangkat | Skrip percakapan + opsi trade-in |

Gate ini adalah fitur, bukan birokrasi. Satu baterai terbakar di meja kerja lebih mahal daripada seluruh backlog R3 Anda.

### I.1.3 Quick test non-invasif (budget 90 detik)

Urutan berdasarkan informasi per detik:

1. Inspeksi visual + foto (port, segel, bekas bongkar, indikator cairan).
2. Uji arus dengan USB ammeter: `0.00 A` (tidak ada negosiasi), trickle kecil (deep discharge), arus naik-turun berulang (bootloop). *Tanda tangan arus* ini prediktor kuat dan murah.
3. Forced restart / deteksi DFU-recovery via PC → membedakan "mati total" vs "hidup tanpa display".
4. Wireless charging (jika didukung) → mengisolasi port dari IC charger.
5. Known-good screen/baterai dari **jig inventory** (alat uji terlacak, bukan "layar nganggur di laci").
6. Baca battery health / cycle count / status lock ⚠.

**Fitur turunan yang jarang ada di kompetitor:** *known-good jig registry* — setiap layar/baterai uji punya serial, jumlah pemakaian, dan tanggal pensiun. Jig yang sudah sekarat menghasilkan diagnosis palsu, dan tidak ada sistem yang mencatatnya.

### I.1.4 Matriks routing

| Level | Kemampuan | Contoh | Estimasi durasi | Eskalasi otomatis bila |
|---|---|---|---|---|
| L0 | Non-invasif, ganti modul eksternal | Baterai, port modular | ≤ 20 mnt | — |
| L1 | Bongkar-tutup, modul dalam | LCD, kamera, flex | 30–90 mnt | > 45 mnt diagnosis |
| L2 | Board-level diagnosis | Short rail, IC charger | 1–3 jam | > 90 mnt tanpa root cause |
| L3 | Microsoldering, reball, NAND | PMIC, baseband, data recovery | 1–5 hari | butuh tools di luar kapabilitas |
| L4 | Outsource / vendor ⚠ | Klaim OEM, exchange unit | vendor SLA | — |

Routing memperhitungkan **skill matrix teknisi × ketersediaan alat × antrean × ketersediaan part**, bukan sekadar "siapa yang nganggur".

### I.1.5 Model estimasi (estimasi ≠ quotation)

- **Estimasi** (triage): rentang non-binding, `P50–P90`, dengan confidence level.
- **Quotation** (pasca-diagnosis): mengikat, per-item, ada grade part, ada syarat garansi, ada persetujuan.

```
harga = parts_cost × (1 + markup_grade)
      + labor_time × rate_kategori
      + consumables (adhesive, seal, flux)
      + risk_premium (board work / cairan / tanpa garansi penuh)
      + diagnostic_fee (dikreditkan bila lanjut)
      − diskon_berizin
      → enforce margin_floor
      → cek BER terhadap nilai pasar perangkat
```

**Kalibrasi waktu:** `t_est(job, model, tech)` diambil dari distribusi historis, dengan *shrinkage* ke prior global saat n < 5 (jangan percaya satu sampel teknisi baru). Simpan P50 dan P90 — bukan rata-rata, karena distribusi waktu servis itu ekor panjang, dan rata-rata adalah cara sopan untuk berbohong kepada pelanggan.

**Struktur data:**

```
JobCatalog(job_code, model_id, repair_type, flat_time_p50/p90, difficulty,
           required_skill[], required_tool[], bom_option[] {grade, sku, qty},
           warranty_policy_id, risk_flag[], pairing_required ⚠)
PriceBook(branch, channel, effective_from, markup_grade, labor_rate, floor_margin)
Estimate(ticket_id, range_low, range_high, confidence, basis_snapshot, valid_until)
```

`basis_snapshot` wajib: harga part berubah mingguan; Anda harus bisa membuktikan estimasi bulan lalu dihitung dengan harga bulan lalu.

### I.1.6 UI triage (satu layar, keyboard-first)

```
┌ TICKET #JKT-26-014821 ─ iPhone 11 (A2223) 128GB · IMEI …4821 ─────────┐
│ ⚠ HAZARD: riwayat cairan 3 hari lalu  → aktifkan protokol cairan      │
│ Keluhan: [mati total ▾]  Sejak: [3 hari]  Jatuh: [ ] Cair: [✔]        │
│ Quick test: Arus [0.00 A]  DFU [tidak]  Wireless [tidak]  Lock [OFF]  │
│ ─────────────────────────────────────────────────────────────────── │
│ Routing: L2 (board-level) · Teknisi: [Budi ▾] · SLA: 2 hari           │
│ Estimasi: Rp 450.000 – 1.200.000 (confidence: LOW, n=7 job serupa)    │
│ BER check: nilai pasar ±Rp 3.100.000 → OK                             │
│ Part: baterai ✔stok 3 · LCD ✔2 · board-service ✖outsource             │
│ [Cetak label] [Kirim estimasi via WA] [Minta consent bongkar]         │
└──────────────────────────────────────────────────────────────────────┘
```

### I.1.7 KPI & edge case

| KPI | Target |
|---|---|
| Waktu triage | ≤ 120 detik p90 |
| Mis-triage rate (routing direvisi di diagnosis) | ≤ 15% |
| Varians estimasi → invoice final | ≤ ±20% pada 80% tiket |
| Quote conversion | ≥ 70% |

Edge case yang wajib punya jalur: unit mati sehingga IMEI tak terbaca (pakai serial tray/SIM tray + foto), pelanggan menolak biaya diagnosis (kebijakan harus tampil di consent, bukan setelah kerja), perangkat sudah pernah dibongkar pihak lain (foto & disclaimer), kerusakan tambahan ditemukan saat bongkar (**re-consent wajib**), unit impor dengan IMEI belum terdaftar ⚠.

---

## I.2 Diagnosis

### I.2.1 Dari "tebak-tebakan senior" ke mesin hipotesis

Diagnosis yang baik adalah **pengurangan ruang kemungkinan dengan biaya minimum**. Sistem harus memaksa struktur:

```
Symptom + Model + Riwayat
   → Hypothesis Set (dengan prior dari data historis + KB)
   → Test Plan (diurutkan by value-of-information)
   → Evidence (terukur, terfoto, ter-log)
   → Posterior update → confirm / eliminate
   → Root Cause berkode + confidence
```

**Prior** datang dari korpus tiket Anda sendiri: "iPhone 11 + no power + riwayat cairan → 41% short rail, 23% IC charger, 14% baterai, 11% konektor, 11% lain (n=112)". Angka internal ini **lebih berharga** daripada 10.000 komentar YouTube, dan bersih secara hukum.

### I.2.2 Katalog tes (test catalog) — inti yang bisa dipatenkan secara operasional

Setiap tes adalah objek terstruktur:

| Field | Contoh |
|---|---|
| `test_code` | `T-PWR-DCPS-SHORT` |
| Nama | Uji short rail via DC power supply |
| Prasyarat keselamatan | Baterai dilepas, ESD, jangan injeksi tegangan > batas rail |
| Invasiveness | 3 (board exposed) |
| Alat | DCPS, thermal cam/freeze spray, multimeter |
| Durasi | 8 menit |
| Menguatkan/melemahkan | `H-SHORT-VDDMAIN` ↑↑, `H-BATTERY` ↓ |
| Kriteria lulus | Arus tidak clamp; tidak ada hotspot |
| Bukti wajib | Foto thermal + nilai arus |

**Pengurutan tes** memakai heuristik value-of-information:

```
score(test) = Δentropy_diharapkan / (menit × faktor_invasiveness × faktor_risiko)
```

Efeknya: teknisi junior mengerjakan tes murah-informatif dulu, bukan langsung memanaskan board karena "kata senior biasanya itu".

### I.2.3 Matriks isolasi contoh — "no power"

| Hipotesis | Uji murah | Uji penentu | Bukti kuantitatif |
|---|---|---|---|
| Baterai deep discharge | Trickle charge 15 mnt | Ganti known-good battery | Tegangan sel < 2,5 V |
| Layar mati (unit hidup) | Deteksi DFU/getar | Known-good screen | Terdeteksi host |
| Port/IC negosiasi USB | Wireless charge | Arus signature + diode mode | 0,00 A vs 0,9 A |
| Short rail | DCPS clamp | Thermal/freeze + isolasi kapasitor | Lokasi hotspot |
| PMIC / rail sekunder | Diode mode multi-rail | Ukur rail saat boot attempt | Rail absen |
| NAND/baseband (bootloop) | Restore error ⚠ | Log panic / analisis board | Kode error, log |

Kolom terakhir penting: **klaim komunitas seperti "error 4013 = NAND" adalah heuristik lemah**, bukan hukum alam. Sistem harus menampilkannya dengan label confidence dan sumber, bukan sebagai vonis.

### I.2.4 Instrumentasi & parsing otomatis

| Sumber | Yang diambil | Nilai diagnosis |
|---|---|---|
| Android `adb` (`dumpsys battery`, `logcat -b crash`, sensor list) ⚠ | Kesehatan baterai, crash, sensor hilang | Sensor absen → indikasi flex/IC |
| iOS panic log / sysdiagnose ⚠ | Panic string, watchdog, sensor thermal | Panic berulang → komponen spesifik |
| Apple Diagnostics / AST ⚠ | Kode lỗi resmi | Hanya untuk program resmi |
| Samsung Members / test mode ⚠ | Hasil uji modul | Bukti QC standar |
| DCPS + thermal cam | Signature arus & panas | Board-level |
| Programmer layar/baterai ⚠ | EEPROM, True Tone, health reset | Pairing & kalibrasi |

**Fitur:** *diagnostic harness* — satu klik menjalankan skrip, melampirkan output mentah ke tiket, mem-parsing jadi `Finding` terstruktur. Bukti mentah disimpan apa adanya; parsing bisa salah, log tidak boleh hilang.

### I.2.5 Timebox, stop-loss, eskalasi

Setiap level punya **anggaran diagnosis**. Saat 80% anggaran terpakai tanpa root cause, sistem mengusulkan: eskalasi, outsource, atau stop-loss dengan biaya diagnosis saja. Tanpa fitur ini, teknisi perfeksionis akan menenggelamkan 4 jam ke pekerjaan Rp200.000, dan Anda baru tahu bulan depan dari laporan laba rugi yang menghiba.

### I.2.6 Protokol NFF (no fault found)

Gejala intermiten adalah 10–15% kasus nyata dan penyebab utama komplain "di toko bagus, di rumah rusak lagi".

1. Rekam **langkah reproduksi dari pelanggan** (video kalau bisa).
2. Soak test terjadwal: siklus cas-discharge, thermal cycling, uji sinyal di lokasi berbeda.
3. Simpan hasil soak sebagai bukti bertimestamp.
4. Bila tetap NFF: tutup dengan laporan NFF + kebijakan biaya yang sudah disetujui di awal + garansi terbatas.

### I.2.7 Struktur data & KPI

```
DiagnosisSession(ticket_id, level, budget_minutes, started_at, technician_id)
Hypothesis(id, code, prior, posterior, status{open|confirmed|eliminated})
TestRun(hypothesis_id, test_code, result, measurement_jsonb, media[], tool_id, duration)
Finding(code, severity, source{manual|parsed|vendor}, raw_ref)
RootCause(code, confidence, confirmed_by, evidence_refs[])
```

| KPI | Target |
|---|---|
| First-hypothesis accuracy | ≥ 65% |
| Mean time to diagnose per level | turun 20% dalam 6 bulan |
| Jumlah tes per root cause | ≤ 4 (efisiensi, bukan ketekunan) |
| NFF rate | ≤ 8% |
| Escalation rate | dipantau per teknisi (bukan dihukum, dilatih) |

---

## I.3 Eksekusi + QC

### I.3.1 Preflight gate (hard stop, tidak bisa di-bypass tanpa approval tercatat)

| Gate | Validasi |
|---|---|
| Otorisasi | Quote approved + consent invasive + re-consent bila scope berubah |
| Part | Serial ter-scan, grade cocok quote, kompatibilitas model/variant terverifikasi |
| Data | Backup advisory diakui; Repair/Maintenance Mode ⚠ aktif bila memungkinkan |
| Lock | Status Activation Lock/FRP tercatat; persyaratan servis tertentu terpenuhi ⚠ |
| Keselamatan | Baterai tidak kembung; ESD; ventilasi; APD untuk heat/solvent |
| Alat & SOP | SOP versi terverifikasi untuk model+job tersedia; jig kalibrasi tersedia |
| Bukti awal | Foto kondisi sebelum bongkar |

### I.3.2 SOP sebagai objek hidup, bukan PDF mati

SOP terikat pada `(model, variant, job, versi)` dan terdiri dari step berstruktur:

```json
{
  "step": 7,
  "title": "Lepas bracket konektor display",
  "tools": ["obeng pentalobe", "spudger"],
  "params": {"screw_map_ref": "SM-IP11-DISP", "torque_source": "verified_internal"},
  "warnings": ["Panjang sekrup berbeda — salah posisi merusak board (long-screw damage)",
               "Jangan cungkil di area flex Face ID"],
  "evidence_required": "photo",
  "gate": "critical",
  "kb_refs": [{"claim_id":"CLM-8841","trust":"verified_internal","verified_on":"2026-09-14"}],
  "est_seconds": 90
}
```

Tiga desain yang menentukan:
- **Screw map** per model (foto bertanda + panjang sekrup). Kesalahan sekrup adalah kerusakan yang 100% bisa dicegah dan 100% salah teknisi.
- **Critical step gating**: tidak bisa lanjut tanpa bukti foto/parameter.
- **Pause reason codes**: `awaiting_part`, `awaiting_tool`, `awaiting_help`, `defect_found`. Ini mengubah "kok lama?" menjadi data.

### I.3.3 Serial swap & kalibrasi

```
scan OUT part lama → status: CORE_RETURN | SCRAP | CUSTOMER_RETURN | VENDOR_RMA
scan IN  part baru → CONSUME dari reservasi, catat grade & supplier
 pairing/kalibrasi ⚠ → checklist: System Configuration / Repair Assistant /
                       fingerprint recalibration / True Tone transfer /
                       battery health reporting
 hasil pairing → PASS | WARNING_SHOWN_TO_CUSTOMER | BLOCKED
```

Kalau hasil akhirnya menampilkan peringatan komponen non-original ⚠, **itu harus didiskusikan sebelum serah terima, bukan sesudah**. Field `WARNING_SHOWN_TO_CUSTOMER` dengan tanda tangan adalah penghapus 30% sengketa.

### I.3.4 QC berlapis

| Tier | Siapa | Kapan | Sifat |
|---|---|---|---|
| QC-1 self | Teknisi | Selalu | Checklist dihasilkan dari job+model+risk flag |
| QC-2 peer | Bench lead | Board work, cairan, Face ID, garansi tinggi | Independen, tidak boleh orang yang sama |
| QC-3 co-test | Pelanggan + kasir | Serah terima | Skrip uji bersama + tanda tangan |

**Contoh kriteria terukur** (nilai = kebijakan yang bisa dikonfigurasi, bukan kebenaran universal):

| Item | Kriteria | Alat |
|---|---|---|
| Cas | Arus ≥ 1,0 A pada charger sesuai spek, baterai < 80% | USB meter |
| Baterai | Health sesuai grade yang dijanjikan; 0 shutdown saat beban | Diagnostik ⚠ |
| Layar | Grid sentuh 100% sel; 0 dead pixel; kecerahan adaptif respons | App uji |
| Kamera | Semua lensa + flash + OIS + autofocus near/far | Manual |
| Biometrik | Face ID/sidik jari enroll+unlock 5× ⚠ | Manual |
| Radio | Panggilan 2 menit kedua SIM, data, Wi-Fi 5 GHz, BT, NFC, GPS fix | Manual/skrip |
| Sensor | Proximity, accelerometer, gyro, ambient | Test mode ⚠ |
| Stabilitas | 0 panic/crash baru selama soak 30 menit | Log ⚠ |
| Seal | Adhesive baru terpasang; **IP rating tidak disertifikasi ulang** —披露 tertulis | SOP |

Butir terakhir itu penting secara hukum: setelah perangkat dibuka, klaim tahan air tidak bisa dipertahankan. Sistem harus mencetak disclosure itu otomatis, bukan mengandalkan ingatan kasir yang sedang antre 12 orang.

### I.3.5 QC gagal → loop rework dengan kode penyebab

| Kode | Konsekuensi |
|---|---|
| `PART_DEFECT` | Klaim RMA supplier, hitung claim rate per SKU/grade |
| `WORKMANSHIP` | Coaching teknisi, bukan pemotongan gaji refleks |
| `MISDIAGNOSIS` | Umpan balik ke prior hipotesis & test catalog |
| `NEW_DAMAGE` | Insiden, audit custody, review SOP |
| `SOFTWARE/OS` ⚠ | Flag artikel KB untuk re-verifikasi |

Tanpa taksonomi ini, "rework 6%" hanyalah angka yang membuat semua orang gelisah tanpa tahu harus memperbaiki apa.

### I.3.6 Serah terima & pasca

Co-test dengan pelanggan → tanda tangan → kartu garansi digital (durasi, exclusion cairan/fisik/segel) → pengembalian part lama bila diminta (kebijakan + regulasi lokal) → **penghapusan passcode dari vault** → invoice → cek otomatis H+2 → CSAT → jendela deteksi rework.

**Evidence pack PDF** (foto kondisi awal, temuan, part+serial, hasil QC, tanda tangan) dijual sebagai fitur B2B/asuransi. Ini fitur murah yang bikin klien korporat menandatangani kontrak.

| KPI | Target |
|---|---|
| First-pass yield (lulus QC-1 & 2 tanpa ulang) | ≥ 92% |
| Escape rate (cacat ditemukan pelanggan) | ≤ 2% |
| Kepatuhan bukti critical step | 100% |
| Rework per penyebab | Pareto direview mingguan |
| Waktu serah terima | ≤ 5 menit |

---

## I.4 Contoh nyata yang menembus ketiganya

**iPhone 11, "mati total", riwayat kena air 3 hari lalu, pelanggan butuh data.**

| Fase | Yang terjadi | Yang dicatat sistem |
|---|---|---|
| Triage | Hazard cairan + `DATA_FIRST` → larangan restore; routing L2; estimasi Rp600rb–1,8jt, confidence LOW | Consent risiko data, foto awal, hazard protocol |
| Diagnosis | Arus 0,00 A → known-good battery negatif → DCPS clamp → thermal menunjukkan hotspot → isolasi kapasitor short pada rail utama | 4 TestRun, 3 foto, 1 pengukuran, prior dari 112 tiket serupa |
| Quote | Board-level repair, garansi terbatas 30 hari, risiko data tidak dijamin | Approval via WA + re-consent risiko |
| Eksekusi | SOP board-level dengan critical step (suhu & durasi pemanasan dari sumber terverifikasi), part = kapasitor dari stok | Serial part, pause 12 mnt menunggu jig |
| QC | Boot normal, cas 1,2 A, soak 30 mnt tanpa panic, data utuh, Face ID lulus | Evidence pack + disclosure IP rating |
| Feedback | Klaim KB tentang lokasi short terbukti pada model+board rev ini | `InternalOutcome` naik → trust klaim naik |

Perhatikan: **satu tiket menghasilkan satu aset pengetahuan**. Itu baru knowledge management.

---

# BAGIAN II — Knowledge Management: "Repair Knowledge Intelligence"

## II.0 Empat masalah keras (yang membuat fitur ini bukan sekadar RAG)

1. **Applicability.** Fix untuk iPhone 11 ≠ 13; SM-A546E ≠ SM-A546B; board rev berbeda, komponen berbeda. Retrieval tanpa filter cakupan adalah mesin saran yang berbahaya.
2. **Truth decay.** Update OS bisa membatalkan prosedur pairing ⚠; artikel 2 tahun lalu bisa jadi menyesatkan hari ini.
3. **Konflik.** Sumber A bilang panaskan 80°C, B bilang 60°C. Salah satu bisa membakar board.
4. **Legal.** Manual OEM, boardview berlisensi dongle, guide CC non-komersial, ToS YouTube. Ini medan ranjau, bukan detail kecil.

Dan satu aset yang sering diabaikan: **korpus tiket Anda sendiri**. Bersih secara hukum, spesifik secara model, dan terhubung ke outcome nyata. Bangun dari dalam ke luar, bukan sebaliknya.

## II.1 Taksonomi sumber & tier kepercayaan

| Tier | Sumber | Nilai | Catatan lisensi ⚠ |
|---|---|---|---|
| T0 | Manual servis resmi (Apple Self Service Repair, Google/Fairphone/Nokia via kanal resmi), service bulletin & program servis, release notes OS | Prosedur & eligibility otoritatif | Umumnya boleh dirujuk/di-link; redistribusi terbatas |
| T1 | Publisher teknis berlisensi (iFixit, REWA, Phoneboard/borneo-type boardview, distributor part blog) | Teardown, SOP, boardview | **iFixit berlisensi CC BY-NC-SA → penggunaan komersial butuh izin**; boardview ber-dongle tidak boleh disalin |
| T2 | Forum komunitas (iFixit Answers, XDA, Reddit, Badcaps, GSMHosting), milis | Heuristik, kasus langka | UGC, atribusi, kualitas bervariasi |
| T3 | YouTube/TikTok/IG, grup FB/Telegram | Visual, teknik tangan | ToS melarang pengunduhan massal; grup privat butuh izin |
| T4 | Media berita & spesifikasi (GSMArena, 9to5Mac, dsb.) | Konteks: recall, bug OS, tren | Bukan sumber prosedur |
| **T-INT** | **Tiket internal, SOP internal, hasil eksperimen bangku** | **Terkuat: terhubung outcome** | Milik tenant; jangan bocor antar-tenant |

**Insight positioning:** nilai jual bukan "kami punya semua dokumen", tapi "kami tahu dokumen mana yang **berlaku untuk unit di meja Anda, dan terbukti berhasil**".

## II.2 Lapisan legal & lisensi (harus jadi modul, bukan catatan kaki)

| Isu | Kebijakan desain |
|---|---|
| Manual OEM berhak cipta | **Link + metadata + BYO-doc**: tenant mengunggah salinan yang mereka peroleh legal, tersimpan privat per tenant; tidak dipublikasikan lintas tenant |
| iFixit CC BY-NC-SA ⚠ | Jangan ingest untuk produk komersial tanpa lisensi terpisah; tampilkan ringkasan + atribusi + link, atau negosiasi kemitraan |
| Boardview/skematik ber-dongle (ZXW/Borneo/WuXinJi ⚠) | **Integration by reference, not by copy**: deep-link membuka aplikasi berlisensi pada board/komponen yang tepat. Nol penyimpanan file berhak cipta |
| Dokumen OEM bocor | Tolak ingestion, karantina, flag legal. Jangan jadikan "keunggulan kompetitif" yang berujung surat pengacara |
| YouTube | Gunakan API resmi untuk metadata + embed player + timestamp deep-link. **Tidak** mengunduh video/transkrip massal; transkrip hanya untuk konten berlisensi/milik tenant ⚠ |
| Forum & medsos | robots.txt, rate limit, atribusi, hanya konten publik; grup privat butuh consent admin |
| PII dalam screenshot/komentar | Redaksi otomatis IMEI/nomor/wajah sebelum indexing |
| UGC tenant | License grant eksplisit, takedown workflow, registry lisensi per dokumen (jenis, cakupan uso, expiry, atribusi) |

Registry lisensi adalah tabel biasa yang menyelamatkan perusahaan: `document_id, license, permitted_use, attribution, expiry, provenance_attestation, reviewer`.

## II.3 Pipeline: retrieving → collecting → processing → managing

```
[Connectors]  OEM crawler(RSS/sitemap) · YouTube API · Forum API · Newsletter
              · Browser clipper · Upload BYO · Forward WA/Telegram (consent)
      │  (raw + provenance + license check)
[Normalize]   HTML/PDF layout parse · OCR · deteksi bahasa · terjemahan ID/EN/ZH/VI
              · dedup (simhash + embedding) · canonical URL · versioning
      │
[Segment]     Procedure-aware chunking: step + prasyarat + warning + gambar tetap menyatu
      │
[Extract]     Entitas: model/variant/board-rev, komponen, symptom, fault code,
              tool, SKU, versi OS  →  Klaim terstruktur (IF/THEN, parameter, urutan)
      │
[Scope]       Tuple cakupan wajib; tanpa cakupan → karantina, tidak boleh diretrieve
      │
[Score]       Trust = tier + korroborasi + reputasi + outcome internal + freshness
              − penalti konflik − penalti risiko cakupan
      │
[Curate]      Antrean review manusia (L3/steward) → publish | reject | needs-experiment
      │
[Serve]       Retrieval scope-first → jawaban bersitasi + badge verifikasi
      │
[Decay]       Watcher rilis OS ⚠ · TTL per tipe · re-verifikasi terjadwal · outcome monitor
```

**Detail yang menentukan kualitas:**

- **Chunking prosedural**, bukan potong 512 token. Step "panaskan 70°C" yang terpisah dari prasyarat "baterai sudah dilepas" adalah instruksi bom.
- **OCR + terjemahan**: pengetahuan repair terbaik banyak berbahasa Mandarin/Vietnam/Inggris; teknisi Anda membaca Bahasa Indonesia. Ringkasan terjemahan + kutipan asli + link = keunggulan nyata.
- **Video**: simpan metadata, chapter, dan **deep-link bertimestamp** (`…&t=427s`) supaya teknisi mendarat tepat di detik baut ketiga, bukan menonton 18 menit. ASR hanya untuk konten berlisensi ⚠.
- **Ekstraksi klaim** mengubah prosa menjadi objek yang bisa diuji, dinilai, dan dibantah.

```json
{
  "claim_id": "CLM-8841",
  "type": "diagnostic_heuristic",
  "scope": {"brand":"Apple","model":"iPhone 11","variant":["A2223"],
            "board_rev":"820-xxxxx","os_range":">=17,<19","part_grade":"any"},
  "assertion": "No power + riwayat cairan + arus clamp pada rail utama → indikasi kapasitor short area X",
  "parameters": {"measurement":"diode_mode","expected":"< 0.05 V"},
  "evidence": [{"type":"video_timestamp","url":"…&t=427s","license":"link_only"},
               {"type":"internal_tickets","n":9,"first_pass_yield":0.89}],
  "trust": {"tier":"T2","corroboration":3,"internal_wilson":0.52,"score":0.71},
  "status": "verified_internal",
  "verified_by": "tech_L3_budi", "verified_on": "2026-09-14",
  "recheck_due": "2027-03-14",
  "conflicts_with": ["CLM-9002"]
}
```

## II.4 Ontology & knowledge graph

**Node:** `Model`, `Variant`, `BoardRev`, `Component`, `Symptom`, `FaultCode`, `RootCause`, `Test`, `Procedure/Step`, `PartSKU`, `Tool`, `OSVersion`, `Source`, `Claim`, `Ticket`.

**Edge:** `causes`, `indicates`, `confirmed_by`, `requires_tool`, `fits`, `supersedes`, `contradicts`, `applicable_to`, `evidenced_by`, `outcome_of`.

Mulai dengan Postgres (recursive CTE) — Neo4j hanya bila traversal memang jadi bottleneck. Yang mahal bukan graph DB-nya, tapi **ontology curation**: siapa yang memutuskan bahwa "Tristar", "U2", dan "USB IC" adalah entitas yang sama? Tunjuk satu steward, atau graph Anda akan berisi 4 nama untuk 1 komponen dan nol kebenaran.

## II.5 Trust scoring, konflik, dan kesegaran

```
Trust = w1·SourceTier + w2·Corroboration + w3·AuthorRep
      + w4·InternalOutcome + w5·Freshness
      − w6·ConflictPenalty − w7·ScopeRisk
```

`InternalOutcome` memakai **Wilson lower bound** dari first-pass yield tiket yang mengutip klaim tersebut — supaya klaim dengan n=1 dan hasil 100% tidak mengalahkan klaim dengan n=80 dan hasil 92%. Ini detail statistik kecil yang membedakan sistem pengetahuan dari kontes popularitas.

**Resolusi konflik:** deteksi kontradiksi parameter → tampilkan keduanya dengan badge → tugaskan eksperimen internal (board scrap, bukan unit pelanggan) → publikasikan hasil sebagai klaim T-INT berstatus `verified_internal` → `supersedes` klaim lama.

**Kesegaran:** TTL per tipe (fix firmware 90 hari; teardown mekanis 2–3 tahun), watcher rilis OS ⚠ yang otomatis menandai artikel terdampak, badge "terakhir diverifikasi pada model+OS ini tanggal X". Artikel tanpa tanggal verifikasi harus tampil dengan peringatan, bukan dengan percaya diri.

## II.6 Retrieval & pengiriman ke meja kerja

```
Konteks tiket (model, variant, OS, symptom, riwayat)
  → FILTER CAKUPAN (hard filter, bukan semantik)
  → hybrid BM25 + dense multilingual
  → cross-encoder rerank
  → rerank trust & outcome
  → sintesis jawaban: WAJIB sitasi + badge cakupan + confidence
  → bila tidak ada sumber terverifikasi: ABSTAIN + usulkan eksperimen
```

**Abstention adalah fitur keselamatan.** Sistem yang menjawab "tidak ada prosedur terverifikasi untuk kombinasi ini; eskalasi ke L3" jauh lebih berharga daripada yang mengarang suhu pemanasan.

**Permukaan pengiriman:**
- Panel samping di layar diagnosis: 3 hipotesis terurut + tes + sumber.
- SOP viewer di step eksekusi (dengan versi & tanggal verifikasi).
- **Offline SOP pack** per model populer (bengkel Wi-Fi buruk).
- QR di tray → buka SOP di tablet.
- Deep-link ke aplikasi boardview berlisensi ⚠ dan ke detik video yang tepat.
- Drawer "kenapa ini direkomendasikan" — transparansi membangun kepercayaan teknisi senior.

## II.7 Lapisan komunitas: diskusi, review, tutorial

| Fitur | Desain kunci |
|---|---|
| Diskusi per artikel & bench notes per model | Thread terikat klaim, bukan forum lepas; jawaban diterima menaikkan reputasi |
| **Review part/tool terverifikasi** | **Hanya teknisi yang benar-benar memasang SKU itu (terbukti dari `PartInstance` ledger) boleh menulis "verified use"** — ini moat yang tidak bisa ditiru marketplace |
| Tutorial kiriman pengguna | Template + bukti wajib + review keselamatan + license grant + atribusi |
| Q&A & bounty | "Butuh SOP terverifikasi untuk A54 charging port" → hadiah kredit |
| Reputasi & insentif | Berbasis **outcome klaim yang dipakai**, bukan jumlah postingan |
| Mining komentar (T3) | Sinyal lemah untuk **part-quality intelligence**: keluhan ghost touch pada SKU tertentu → alert purchasing |

**Masalah sosiologis yang lebih keras dari masalah teknis:** teknisi senior menyimpan pengetahuan sebagai asuransi kerja. Kalau insentif tidak dirancang, KB Anda akan kosong dan semua orang berpura-pura heran. Solusi: atribusi publik, poin yang berdampak pada jenjang karier/komisi, dan promosi L3 yang mensyaratkan kontribusi terverifikasi.

## II.8 Arsitektur, biaya, evaluasi, isolasi

```
KM Bounded Context (terpisah dari core repair)
 Postgres   : metadata, scope, claims, graph edges, license registry, review
 Object store: original & derivatif (privat per tenant / publik berlisensi)
 pgvector   : embedding (HNSW) → Qdrant bila > 10 juta vektor
 Search     : Meilisearch/OpenSearch (BM25 + facet model)
 Workers    : crawler (egress terpisah, robots, rate limit), OCR, ASR berlisensi, extractor
 LLM Gateway: cache, budget cap per tenant, redaksi PII sebelum kirim, audit prompt
 Eval       : golden set + regression run setiap perubahan prompt/model
```

**Isolasi pengetahuan (krusial untuk SaaS):**
- **Layer global**: sumber publik/berlisensi + klaim terverifikasi yang di-opt-in.
- **Layer privat tenant**: SOP internal, BYO-doc, hasil eksperimen — **tidak pernah** bocor ke kompetitor sebelah.
- **Kontribusi opt-in**: anonimisasi + kredit/insentif. Network effect dibangun atas izin, bukan atas kelalaian.

**Kontrol biaya:** ekstraksi penuh hanya T0/T1/T-INT; T3 cukup metadata + on-demand. ASR adalah pos biaya terbesar per jam video — jadikan fitur berbayar/terbatas. Embedding ulang hanya saat dokumen berubah.

**Evaluasi (tanpa ini, RAG adalah astrologi):** golden set 200 pertanyaan diagnosis nyata dengan jawaban yang diketahui; ukur recall@k, **presisi filter cakupan**, tingkat halusinasi parameter, ketepatan abstain, dan task success teknisi. Jalankan setiap perubahan model/prompt.

## II.9 MoSCoW untuk Knowledge Management

**Rekonsiliasi dengan katalog sebelumnya:** D4 (guided troubleshooting) tetap Should. Yang naik ke Must adalah **versi minimumnya**: SOP viewer + lampiran dokumen ter-scope. Mesin pengetahuannya sendiri bukan MVP.

| ID | Fitur | Prioritas | Rilis | Effort (dev-days) |
|---|---|---|---|---|
| KM-01 | SOP authoring terstruktur (model+job+versi) + lampiran | Must | R1 | 8 |
| KM-02 | Scope tagging + filter cakupan saat retrieval | Must | R1 | 3 |
| KM-03 | SOP tertaut ke step work order + offline cache | Must | R1 | 5 |
| KM-04 | Pencarian dasar (FTS + facet model) | Must | R1 | 3 |
| KM-05 | Catatan internal dari tiket (draft otomatis → edit) | Must | R1 | 4 |
| KM-06 | Link registry + BYO-doc privat (legal-safe) | Must | R1 | 3 |
| KM-07 | Browser clipper "clip to KB" + antrean review | Should | R2 | 6 |
| KM-08 | Review workflow + peran steward + versioning | Should | R2 | 8 |
| KM-09 | Klaim terstruktur + outcome-linked ranking (Wilson) | Should | R2 | 12 |
| KM-10 | Diskusi per klaim + bench notes | Should | R2 | 6 |
| KM-11 | Terjemahan ringkasan multibahasa | Should | R2 | 5 |
| KM-12 | YouTube API metadata + timestamp deep-link (embed) | Should | R2 | 4 |
| KM-13 | Watcher rilis OS ⚠ + badge kesegaran + TTL | Should | R2 | 6 |
| KM-14 | Deep-link launcher boardview berlisensi ⚠ | Could | R3 | 5 |
| KM-15 | Konektor T0/T1 + OCR + license registry otomatis | Could | R3 | 20 |
| KM-16 | Ekstraksi klaim LLM + human verification | Could | R3 | 18 |
| KM-17 | Knowledge graph + conflict detection | Could | R3 | 20 |
| KM-18 | Verified-use part reviews (gate PartInstance) | Could | R3 | 10 |
| KM-19 | Part-quality sentiment mining (T2/T3) | Could | R3 | 12 |
| KM-20 | AI assist bersitasi + abstention + eval harness | Could | R3 | 20 |
| KM-21 | Reputasi, bounty, gamification | Could | R3 | 8 |
| KM-22 | Federated cross-tenant knowledge (opt-in) | Could | R3 | 12 |
| KM-23 | Rehosting manual OEM / boardview | **Won't** | — | Ilegal |
| KM-24 | Unduh massal video/transkrip YouTube ⚠ | **Won't** | — | Melanggar ToS |
| KM-25 | Scraping grup privat Telegram/WA tanpa izin | **Won't** | — | Privasi |
| KM-26 | SOP hasil AI tanpa review manusia | **Won't** | — | Keselamatan |
| KM-27 | Marketplace dokumen berbayar pihak ketiga | **Won't** | R3+ | Butuh lisensi & model bisnis baru |

**Ledger:** KM Must ≈ 26 dev-days (sudah termasuk hitungan R1 sebelumnya), Should ≈ 47, Could ≈ 125. Ditambah **OPEX konten yang tidak pernah selesai**: 0,5 FTE knowledge steward di R2, 1–2 FTE di R3, plus anggaran legal untuk kemitraan lisensi.

**Peringatan strategis:** KM dengan cakupan penuh yang Anda gambarkan itu **perusahaan tersendiri**, bukan fitur. Kalau dijadikan syarat MVP, tanggal rilis Anda akan menjadi konsep filosofis. Jalur yang benar: mulai dari korpus internal → kurasi 50 kombinasi model×job terpopuler (biasanya menutup 70–80% volume) → baru buka keran eksternal.

## II.10 KPI & risiko KM

| KPI | Target |
|---|---|
| Coverage 50 kombinasi model×job teratas dengan SOP terverifikasi | ≥ 90% dalam 6 bulan |
| % tiket diagnosis yang mengutip ≥1 klaim KB | ≥ 60% |
| Delta first-pass yield: tiket dengan KB vs tanpa | +5–10 pp |
| Time-to-competence teknisi junior | −30% |
| Artikel kedaluwarsa tanpa re-verifikasi | ≤ 5% |
| Presisi filter cakupan (eval) | ≥ 98% |
| Halusinasi parameter pada jawaban (eval) | 0 (toleransi nol untuk suhu/tegangan/torsi) |

| Risiko | Mitigasi |
|---|---|
| Instruksi keselamatan hasil halusinasi | Human review wajib untuk parameter; abstain; eval regression |
| Gugatan hak cipta | License registry, link-not-copy, BYO-doc privat, takedown SLA, tolak dokumen bocor |
| Kebocoran SOP antar-tenant | Isolasi layer + uji akses otomatis di CI |
| Sumber busuk / link rot | Arsip metadata + snapshot milik tenant yang legal, monitoring URL |
| Biaya LLM/ASR membengkak | Tiering, cache, budget cap, batch |
| Pengetahuan menumpuk tak terkurasi | Steward berdedikasi + antrean review ber-SLA |
| Senior menahan ilmu | Insentif berbasis outcome + jenjang karier |
| Junior kehilangan kemampuan berpikir | Tampilkan hipotesis & alasan, bukan hanya jawaban; mode latihan |

---

## Keputusan yang saya butuhkan untuk melanjutkan

1. **Cakupan device**: berapa model aktif per bulan, dan berapa % board-level vs ganti modul? Ini menentukan apakah ontology & boardview integration layak di R2 atau R3.
2. **Siapa pemilik pengetahuan** di organisasi Anda sekarang — ada L3 yang bersedia jadi steward, atau pengetahuan ada di kepala satu orang yang bisa resign besok?
3. **Pasar**: Indonesia saja (prioritas: terjemahan + WA + grup lokal) atau juga EU/US (prioritas: compliance + lisensi)?
4. **Anggaran konten**, bukan hanya anggaran engineering. Ini yang biasanya menentukan hidup-mati KM.

**Artefak lanjutan yang bisa saya susun:** (a) spesifikasi lengkap `TestCatalog` + 40 tes awal untuk 6 gejala tersering; (b) template SOP + QC checklist untuk 10 job terpopuler; (c) skema ontology & DDL knowledge graph; (d) desain eval harness RAG dengan 200 pertanyaan golden set; (e) matriks lisensi sumber per yurisdiksi ⚠ untuk direview legal; (f) versi English dokumen ini.

