# The Unified Master Ontology of Mobile/Smartphone Troubles, Diagnosis, and Repair

**Version:** `2.1.0` (`owl:priorVersion <https://example.org/sro/2.0.0>`, Policy Tag: `2026.11`, Next 6-Month Review: `2027-05-15`)  
**Synthesis Methodology:** Dual-Stage Multi-Perspective LLM Council & Blind Peer Review — (1) Foundational `v2.0.0` synthesis across `arg4`, `ds41`, `gr47`, `qw4`, `sol61` in [`init-sources/`](../init-sources/); (2) `v2.1.0` comparative integration & safety refactoring against legacy KM corpus in [`old-works/`](../old-works/) (kept read-only)  
**Council Briefings & Transcripts:** [`council-report-20261115.html`](council-report-20261115.html) | [`council-transcript-20261115.md`](council-transcript-20261115.md) | [`council-old-vs-current-report-20261115.html`](council-old-vs-current-report-20261115.html) | [`council-old-vs-current-transcript-20261115.md`](council-old-vs-current-transcript-20261115.md)  
**Interactive Portal (Offline Zero-CDN):** [`sro-kb-portal.html`](sro-kb-portal.html)

---

## 0. Executive Summary, Council Verdict & Cross-Artifact Seam Contract

### 0.1 Why Five Sources Required an Architectural Seam Rather Than Naive Merging
A rigorous LLM Council audit demonstrated that the five source specifications perform five fundamentally different epistemological jobs:

| Source Document | Core Paradigm | Primary Contribution | Incompatible Assumption Resolved by Council |
|---|---|---|---|
| [`arg4`](../init-sources/arg4-ontology-smartphone-repairment.md) | Physical Failure Topology & Socio-Technical Philosophy | 4-level hardware/software meronymy; chronological power-rail boot cascade; Bayesian probe reduction; Diode Mode & IR thermography; Heidegger (*Zuhandenheit*/*Vorhandenheit*); **Cryptographic Quartet** (`SoC + NAND + Baseband + Biometric`) | Assumed Apple-centric Quartet covers all ecosystems (extended to Android **FRP**, **Samsung Knox e-fuses**, **EDL auth**; Diode Mode **probe polarity** made explicit). |
| [`ds41`](../init-sources/ds41-ontology-smartphone-repairment.md) | Realist Upper Ontology (BFO / CCO / FDDO) | Grounding of `Function` as intentional realizable entity, privative `Malfunction`, relational `Breakdown`, intrinsic `Repairability`, empirical 10-category & 23-category defect taxonomies | Defined *all* malfunction privatively against intrinsic BFO dispositions—directly clashing with `qw4`’s agent-ascribed functions and 4 disjoint fault modes. Kept via `skos:exactMatch`/`skos:closeMatch` annotations outside `qw4`’s disjoint TBox. |
| [`gr47`](../init-sources/gr47-ontology-smartphone-repairment.md) | Frontline Triage & Technician Playbook | 20-row customer-to-domain Quick Triage Matrix; 6-layer ordered flow; 6 expanded sub-ontologies; 4-tier Repair Action Hierarchy; 3-level tooling & diagnostic codes | `Hybrid / Environmental` fault bucket violated `qw4`’s disjoint modalities (demoted to `UsageEvent`); Layers 1–2 triggered force-restarts/chargers *before* liquid/short checks (patched with **Layer 0.5 Safety Gate**); flagged deprecated carrier `*#0*#` menus. |
| [`qw4`](../init-sources/qw4-ontology-smartphone-repairment.md) | Formal OWL 2 DL (`SROIQ`) + SWRL + SPARQL + SHACL | Reified multi-perspective `FaultAssessment` (Mol’s multiplicity, `DisputedDevice`, `NFFVerdict`); 8 non-disjoint EOL jurisdictions with authority gates; 4 disjoint fault modalities; causality split | Timeless `Device`-flat triples broke multi-issue tickets & warranty returns (re-anchored to `VisitSnapshot`/`ServiceIssue`); `FunctionalProperty` `hasIMEI` on `Board` broke Dual-SIM & Quartet swaps; `CorruptedBitFault` misclassified as `PrivativeFault`; OWA blocked `RefurbishCandidateDevice`; `S4` blocked thermal feedback loops; `STRUUID()` prevented idempotent ETL. |
| [`sol61`](../init-sources/sol61-ontology-smartphone-repairment.md) | Repair-Shop Transactional Ledger & Knowledge Management | `Ticket → Issue → Symptom → Diagnosis ← Evidence` model; diagnosis-outcome independence; 4-valued test outcomes; calibration gates; claim/source/applicability KM schema | Needed explicit schema-level PII isolation (`custody_pii`), post-rework QC invalidation, Layer 0.5 hazmat interlocks, part grading (`part_grade`) & RMA/DOA confounders, consent/custody baselines, and ontology version pinning. |

### 0.2 Governing Principle: Two-Plane Architecture + Cross-Artifact Seam Contract (ADR-001)
Rather than forcing Open-World OWL 2 DL reasoning into live shop checkouts—or flattening rich multi-jurisdictional semantics into unvalidated CRUD—the unified architecture establishes **two strict computational planes** joined by a deterministic, PII-scrubbed serialization contract:

1. **Plane 1 — Runtime Operational Write Store (Closed-World PostgreSQL: [`repair-shop-schema.sql`](repair-shop-schema.sql)):** Sole authority for live transactional state (`Ticket → VisitSnapshot → ServiceIssue`), 4-valued test outcomes (`pass | fail | unable_to_test | not_applicable`), Layer 0.5 hazmat interlocks, legal/data consent gates, post-rework QC invalidation, part-lot provenance, and attribution-gated Bayesian priors. Customer PII (`customer_device_pii`) lives inside an isolated `custody_pii` schema with crypto-shredding keys.
2. **Plane 2 — Stateless Semantic & Policy Classifier (OWL 2 DL + DL-safe SWRL + SHACL + SPARQL: [`sro-ontology.ttl`](sro-ontology.ttl), [`sro-shapes-and-queries.ttl`](sro-shapes-and-queries.ttl)):** Receives immutable, PII-redacted `VisitSnapshot` exports asynchronously via ETL. Performs taxonomic inference, cross-jurisdictional `EOLAssessment` auditing, `DonorCandidateComponent` / `RefurbishCandidateSnapshot` / `DisputedSnapshot` classification, and SHACL policy validation.
3. **Contract Bridge ([`repair-shop-schema.json`](repair-shop-schema.json)):** A strict JSON Schema (Draft 2020-12) validation envelope embedding the canonical JSON-LD `@context`, preventing four-way drift across SQL, JSON, OWL, and Mermaid diagrams.

#### Cross-Artifact Seam Mapping Table (ADR-001)

| SQL Entity / Column (`sro_ops`) | JSON Schema Path | Canonical RDF / OWL IRI | Semantic Role & Reconciliation Rule |
|---|---|---|---|
| `visit_snapshot` | `$.@type` / `$.@id` | `sro:VisitSnapshot` (`prov:specializationOf sro:Device`) | Time-indexed, immutable snapshot anchored to ticket visit; replaces timeless `Device` assertions. |
| `visit_snapshot.ontology_version`, `policy_version` | `$.ontology_version`, `$.policy_version` | `sro:ontologyVersion`, `sro:policyVersion` | Pins every exported snapshot to exact TBox/OEM policy versions for historical audit reproducibility. |
| `custody_pii.customer_device_pii` | *Excluded (`pii_redacted: true`)* | *Never projected to RDF* | Customer names, passcodes, accounts, raw IMEIs, and raw `panic-full` serials stay isolated from exports. |
| `mounted_assembly` | `$.mounted_assemblies[*]` | `sro:hasMountedAssembly` → `sro:Component` | Tracks 4-level meronymy, `quartet_binding_id`, `0..N` tokenized `imei_tokens`, `functional_status`, `donor_clearance`. |
| `service_issue` | `$.issues[*]` | `sro:ServiceIssue` | Scopes symptoms, candidate faults, test runs, repair actions, and QC independently per problem on a ticket. |
| `test_run.outcome` + `block_reason` | `$.issues[*].test_runs[*]` | `sro:TestRun` + `sro:hasTestOutcome` + `sro:blockReason` | 4-valued CWA outcomes (`testPass`, `testFail`, `testUnableToTest`, `testNotApplicable`) prevent OWA silence from mimicking passes. |
| `rail_measurement` (`is_absence_finding`) | `$.issues[*].test_runs[*].rail_measurements[*]` | `sro:RailMeasurement` (`sro:AbsenceObservation`) | Explicitly asserts `0.000V` rail absence to satisfy OWA/SHACL `S3` for `PrivativeFault`. |
| `diode_mode_reading.probe_polarity` | `$.issues[*].test_runs[*].diode_mode_readings[*].probe_polarity` | `sro:DiodeModeReading` + `sro:hasProbePolarity` | Explicitly distinguishes `sro:redOnGround` (ZXW/Borneo standard) from `sro:blackOnGround`. |
| `fault_assessment` | `$.issues[*].fault_assessments[*]` | `sro:FaultAssessment` | Reifies Mol’s `Perspective` (`userLifeworld` / `benchClinic`) and `Polarity` (`affirmed` / `denied` / `inconclusive`). |
| `eol_assessment` | `$.eol_assessments[*]` | `sro:EOLAssessment` | Enforces 8 jurisdictional EOL states with SHACL `S2` & SQL `CHECK` issuer authority gates. |

### 0.3 Standalone Deliverables Suite in this folder (12 Artifacts)

| Deliverable | File Link | Purpose |
|---|---|---|
| **Master Ontology Report** *(this file)* | [`ontology-smartphone-repairment-final.md`](ontology-smartphone-repairment-final.md) | Complete `v2.1.0` philosophical, formal, diagnostic, operational KM, and software architecture synthesis. |
| **Interactive KB Portal (Zero-CDN)** | [`sro-kb-portal.html`](sro-kb-portal.html) | Offline dual-persona (`Frontline` / `Ontologist`) HTML5 portal embedding the canonical `@en`/`@id` 68-fault KB, Safety-First Triage Wizard, SVG Topology Explorer, Diode/Quartet reference, and `custody_pii`-free JSON-LD payload exporter. |
| **OWL 2 DL + SWRL + KM Core** | [`sro-ontology.ttl`](sro-ontology.ttl) | Formal Turtle TBox (`SROIQ`, `v2.1.0` with `owl:priorVersion 2.0.0`), 4 disjoint modalities, 20 new fault subclasses, 6 component subclasses, DL-safe SWRL `R1`–`R8`, 4 Golden ABox tests, `14` `DamageCategory`, `68` `KnowledgeArticle`, `8` `TriageStep`, `10` non-cyclic `kbTopologyLink` edges, and `35` `@en`/`@id` SKOS `GlossaryTerm`s. |
| **SHACL & SPARQL Queries** | [`sro-shapes-and-queries.ttl`](sro-shapes-and-queries.ttl) | Closed-world SHACL shapes (`S1`–`S10`, adding KM IRI/6-mo SLA `S8`, legal IMEI/FRP `S9`, swollen-cell/bench safety `S10`), SPARQL `CONSTRUCT` (`C1`–`C3`), and Competency Queries (`CQ1`–`CQ14`). |
| **PostgreSQL DDL & Seeded KM Ledger** | [`repair-shop-schema.sql`](repair-shop-schema.sql) | Full relational schema (`v2.1.0`, `DEFAULT '2.0.0'` snapshot compatibility), isolated `custody_pii`, expanded `data_risk_enum` (`none`–`critical`) & `tier_4_board_data`, seeded `ontology_*` & `knowledge_source_revision`, seeded `km_*` tables (`14`/`68`/`8`/`10`/`35`), 68 projected `technical_claim` + `applicability_scope` rows, `case_reference -> claim_review_decision` feedback, and KM compliance triggers/views. |
| **JSON Schema + JSON-LD** | [`repair-shop-schema.json`](repair-shop-schema.json) | Draft 2020-12 contract (`v2.1.0`), expanded `@context` & `ServiceIssue` KM/safety properties, and conditional `allOf` gates for `KB-C02-02`, `KB-C05-02b`, and `KB-C10-02`. |
| **Field Triage & 68-Fault KM Reference** | [`triage-and-subontologies-reference.md`](triage-and-subontologies-reference.md) | Layer 0/0.5 safety gates, Section 1.6 Safety-Patched 8-Step CS Triage, 25-row matrix, 7 sub-ontologies, L1–L4 alignment (Section 6), 14-Category / 68-Fault catalog (Section 7), 10 topological edges (Section 8), 35-term SKOS glossary (Section 9), and Section 10 Legal/Hazmat/SLA rules. |
| **Mermaid Diagram Atlas** | [`ontology-diagrams.md`](ontology-diagrams.md) | 10 synchronized Mermaid visual architectures (`v2.0.0` Diagrams 1–7 plus `v2.1.0` C01–C14/Topology network, Safety-Patched Triage Flowchart, and L1–L4 SKOS/Compliance Pipeline). |
| **First Council Briefing & Transcript** | [`council-report-20261115.html`](council-report-20261115.html) & [`council-transcript-20261115.md`](council-transcript-20261115.md) | Initial Karpathy LLM Council HTML briefing and transcript synthesizing `arg4`/`ds41`/`gr47`/`qw4`/`sol61` into `SRO v2.0.0`. |
| **Second Council Briefing & Transcript** | [`council-old-vs-current-report-20261115.html`](council-old-vs-current-report-20261115.html) & [`council-old-vs-current-transcript-20261115.md`](council-old-vs-current-transcript-20261115.md) | Comparative Karpathy LLM Council briefing and verbatim transcript evaluating `./` vs. `../old-works/` (`v1.0`/`v2.0-KM`) and producing the `v2.1.0` upgrade contract. |

### 0.4 Second LLM Council Synthesis: Integrating Legacy KM (`../old-works/`) & Safety Refactoring (`v2.0.0 -> v2.1.0`)
A second blind 5-advisor / 5-reviewer / Chairman `/llm-council` comparison between `./` (`SRO v2.0.0`) and `../old-works/` (`KM Android v1.0 / v2.0-KM`) unanimously selected the **Two-Plane KM Integration Pattern** while rejecting raw `.ttl`/`.jsonld` import due to OWL 2 DL corruption (string literals attached to `owl:ObjectProperty`), unguarded hazards, and enum drift. Eight mandatory structural and safety patches were enforced across all `v2.1.0` artifacts:

1. **Two-Plane `InformationEntity` Separation (`ADR-001` Extension):** All `14` categories (`C01`–`C14`), `68` playbooks (`KB-C01-01`..`KB-C14-03`), `8` triage steps, and `35` SKOS glossary terms reside strictly under `sro:InformationEntity` / `skos:ConceptScheme`—never conflated with physical `sro:Fault` or `sro:MaterialEntity` instances—and carry **1:N** `sro:describesFaultClass` + `sro:osFamilyScope` bindings.
2. **Layer 0.5 Reordering in Intake Triage (`T01`–`T02` -> `T03`):** Legacy Step 1 (*"charge dead phone 15 minutes"*) was demoted to gated Step `T03`, preceded strictly by **Liquid Ingress (`T01`)** and **Swollen Li-Ion / Thermal Hazard (`T02`)** holds.
3. **`KB-C02-02` Swollen Battery Hazmat Fix:** Stripped dangerous `"Heat gun"` tool advice; enforced IPA + non-metallic plastic spudger removal, B3 hazmat containment (`b3_hazmat_disposal_logged`), and corrected inconsistent `L4`/`board-data` routing to **`L2` / `WALKIN_HARDWARE` / `TECHNICIAN_REQUIRED`**.
4. **`KB-C04-02` Voltage-Capped Bench PSU Injection:** Replaced bare `"Injeksi tegangan"` with Diode-Mode screening first followed by strictly current-limited, voltage-capped (`<= rated rail voltage`) DC bench PSU injection (`voltage_injection_capped = TRUE`).
5. **`KB-C10-02` Ownership Verification Gate & `KB-C05-02b` Original-Only IMEI Rule:** Upgraded FRP/Activation unlocks from unguarded `L1` DIY to mandatory `ownership_verified = TRUE` + `stolen_check_passed = TRUE`, and locked Dual-SIM/eSIM IMEI repair (`0..N` `sro:IMEI`) strictly to verified original factory IMEIs (`original_imei_verified = TRUE`).
6. **`KB-C01-01` OCA Display Channel & `KB-C12-03` FBE Key Binding:** Routed front glass lamination to **`SPECIALIZED_DISPLAY_REFURB`** distinct from microsoldering, and codified the modern Android FBE / iOS Cryptographic Quartet prerequisite (`SoC`-bound hardware key required; bare chip-off unreadable).
7. **Non-Cyclic Topology (`TOPO-09` & `TOPO-10`):** Separated all `10` topological edges onto non-transitive `sro:kbTopologyLink` sub-properties so `sro:causes+` (`S4`) remains acyclic; modeled `C13-02 -> C01-02` (`TOPO-09`) as a `CalibrationAct` component dependency on `DisplayAssembly`, and fixed causal inversion on `TOPO-10` (`C14-03` thermal stress -> `C04-01` `ColdJointFault`).
8. **Enum & Backward Compatibility Alignment:** Extended `data_risk_enum` (`none`, `low`, `medium`, `high`, `critical`), bridged `L1`–`L4` to `tech_skill_tier_enum` (`tier_1_triage`–`tier_4_board_data`), kept `visit_snapshot.ontology_version DEFAULT '2.0.0'`, seeded empty `ontology_*`/`knowledge_source_revision` SQL catalogs, and eliminated split-brain drift by projecting all `68` articles into `technical_claim` + `applicability_scope` with closed `case_reference -> claim_review_decision` feedback.

---

## 1. Philosophical & Socio-Technical Ontology of the Smartphone

Before modeling a single table or OWL restriction, an ontological inquiry must answer three foundational questions: *(1) What kind of entity is a smartphone? (2) What kind of entity is a fault or malfunction? (3) What do diagnosis and repair do to the identity and status of the artifact?*

### 1.1 Function, Privative Malfunction, and Lifeworld Repair (`ds41`)
In philosophy of technology and Basic Formal Ontology (BFO) / Common Core Artifact Ontology traditions (`ds41`), a technical artifact is constituted by its **intended function**—an *"intentional realizable entity"* (a disposition or capability that designers and users intend the device to realize).
- **Malfunction as Privation:** An artifact malfunctions when a relevant intended function fails to be realized. Crucially, a broken smartphone remains a member of its artifactual kind (a dead phone is still ontologically a phone, unlike raw e-waste), carrying **repairability** as a disposition to regain its lost realizable capability.
- **Breakdown as Relational & Lifeworld Phenomenon:** In Science and Technology Studies (STS), breakdown is not purely an objective thermodynamic state; what counts as "broken" depends on the user's expectations and practices. Repair does not merely restore electrical continuity—it restores the *meaning* and usability of the artifact inside the user's lifeworld using tacit, contextual bench knowledge.

### 1.2 Heidegger’s *Zuhandenheit* vs. *Vorhandenheit* (`arg4`)
Martin Heidegger’s tool-analysis captures the phenomenology of smartphone failure:
- **Readiness-to-Hand (*Zuhandenheit*):** In healthy operation, a smartphone is phenomenologically transparent. The user does not perceive Gorilla Glass, MIPI DSI lanes, PMIC buck converters, or LTE handshakes; they act *through* the phone into their social, financial, and personal world.
- **Un-Readiness-to-Hand / Presence-at-Hand (*Vorhandenheit*):** The instant a fault strikes—a black screen, a boot loop, a dead charging rail—the transparent portal collapses into an opaque, stubborn slab of glass and anodized aluminum (*"a dead phone screen is the only truly honest mirror; Narcissus suddenly sees his own face, not his feed"* — `qw4`). For the user, it is a monolithic "broken phone." For the technician, it must be analytically deconstructed into an **assemblage of discrete, measurable physical and symbolic nodes** (rails, capacitors, BGA balls, registers, and partitions).

### 1.3 Annemarie Mol’s Multiplicity & Georges Canguilhem’s Normativity (`qw4`)
If naive realism assumes a single boolean flag `isBroken(phone) ∈ {true, false}`, real repair shops immediately break that assumption whenever a customer says *"my phone randomly reboots every night"* while the shop’s 15-minute bench diagnostic passes (**No Fault Found / NFF**).
- **Mol’s Ontological Multiplicity:** "Brokenness" is enacted differently across contexts. Instead of flattening reality to one verdict, the unified ontology reifies **`sro:FaultAssessment`** indexed by **`Perspective`** (`sro:userLifeworld` vs. `sro:benchClinic`), **`Polarity`** (`affirmed`, `denied`, `inconclusive`), **`issuedBy`**, **`basedOn`** evidence, and timestamp **`assessedAt`**. Consequently, `sro:NFFVerdict` is an epistemic verdict from the `benchClinic` perspective—it *never deletes or invalidates* the customer's `userLifeworld` report, yielding the logically consistent class **`sro:DisputedSnapshot`**.
- **Canguilhem’s Vital Normativity:** In *The Normal and the Pathological*, pathology is the violation of a norm below a threshold of viability. A lithium-ion battery at 76% State-of-Health (`batteryHealthPct < 80`) has no cracked glass or dead short, yet it violates `sro:batteryHealthNorm` (`sro:NormativeFault`), triggering peak-performance throttling and `clinicalDeath`.

### 1.4 Material, Epistemic & Cryptographic Closure and Theseus’s Paradox (`arg4` & `qw4`)
Modern smartphones sit at the frontier of Steven J. Jackson’s *"broken world thinking"*, confronting three forms of manufacturer-imposed closure:
1. **Material Closure:** Structural adhesives, ultra-thin dual-layer sandwich PCBs, and epoxy underfill turn reversible screws into quasi-irreversible chemical bonds.
2. **Epistemic Closure:** Withholding schematics, boardviews, and diagnostic binaries forces independent repair communities to reverse-engineer multilayer PCBs layer by layer, constructing crowdsourced topological ontologies (ZXW, Borneo Schematics, XinZhiZao).
3. **Cryptographic Closure (Matter vs. State):** A replacement OEM OLED display, battery, or FaceID flood illuminator pulled from an identical donor phone can be 100% electrically sound yet **ontologically "broken"** inside a host phone because its serial hash fails Secure Enclave pairing (`sro:RelationalFault` → `sro:PairingMismatchFault`). Brokenness is increasingly a **juridical and cryptographic state**, not purely physical entropy.

**Theseus’s Paradox & Role-Dependent Device Identity:**
When a water-damaged sandwich motherboard is beyond repair, a specialist transfers four chips onto a clean donor `CarrierPCB`. What *is* the identity of the phone? The Council synthesized three role-dependent identity anchors:
- **Hardware / Cryptographic Identity:** Follows the **Cryptographic Quartet** (`SoC` + `NANDFlash` + `BasebandProcessor` + `BiometricEnclaveModule`), plus serialized `ModularFRU` pairings—*not* the disposable `CarrierPCB`.
- **Network / Legal Identity:** Follows `0..N` **`IMEI`** identifiers bound to the `BasebandProcessor` / eSIM slots (fixing `qw4`’s single-IMEI-per-Board assumption).
- **Owner / Lifeworld Identity:** Follows the encrypted **`UserDataPartition`**, eSIM profile, and cloud account (`Apple ID`, `Google FRP`, `Xiaomi Mi Account`)—explaining why **destructive data recovery** (chip-off/ISP extraction) succeeds for the owner even as the hardware enters `technicalDeath`.

### 1.5 The Eight Jurisdictions of Device Death (`qw4`)
"Death" in smartphones is not binary; it is a **jurisdiction-indexed gradient** across eight non-disjoint `sro:EOLStateType` verdicts, each enforceable only by its legitimate issuing authority:

| EOL State (`sro:EOLStateType`) | Legitimate Issuing Authority (`sro:Agent`) | Criterion / Meaning | Cross-Jurisdiction Consequence |
|---|---|---|---|
| `sro:technicalDeath` | `Technician` / `RepairShop` | Bench `CompletedProtocol` confirms unrecoverable boot/hardware failure | Blocks `technicallyViable` clearance |
| `sro:clinicalDeath` | `DiagnosticTool` / `Technician` | Metric violates vital threshold (`batteryHealthPct < 80`) | Triggers `BatteryReplacement` norm restoration |
| `sro:economicDeath` | `RepairShop` / `Insurer` | `estimatedRepairCost > replacementValue` | Coupled with `technicallyViable` → **`RefurbishCandidateSnapshot`** |
| `sro:legalDeath` | `Carrier` / `Regulator` / `Manufacturer` | Blacklisted IMEI, unresolved activation/FRP lock | Coupled with functional non-identity FRUs → **`DonorCandidateComponent`** |
| `sro:corporateDeath` | `Manufacturer` | Placed on OEM Vintage/Obsolete list; official parts/updates terminated | Forces third-party / circular-economy repair paths |
| `sro:socialDeath` | `AppDeveloper` | Essential apps enforce `requiresMinApi > maxSupportedApi` | Functional silicon exiled from daily utility |
| `sro:ecologicalDeath` | `Recycler` | `DisposalAct` executed (shredding / smelting / material recovery) | Terminal material exit |
| `sro:hibernation` | `User` | Functional device left unused in drawer `> N` months | Dormant latent salvage stock |

---

## 2. Formal Ontology & Reasoning Architecture (`SRO` v2.1.0)

### 2.1 Expressivity Layering (Solving OWL 2 DL Limits Cleanly)
Most diagnostic ontologies fail by demanding that OWL 2 DL compute closed-world gates or arithmetic it is mathematically incapable of expressing. Our unified architecture assigns every logic requirement to the exact computational layer that handles it cleanly:

| Requirement | Computable in OWL 2 DL (`SROIQ`)? | Production Solution in Unified Architecture |
|---|---|---|
| Literal threshold (`batteryHealthPct < 80`) | Yes (Datatype Facet) | Defined class `sro:LowBatteryHealthReading` + SWRL `R1` |
| Cross-property arithmetic (`cost > replacementValue`) | No | PostgreSQL query + DL-safe SWRL `R2` (`swrlb:greaterThan`) |
| Physical absence vs. unrecorded triple (`0.000V` vs. OWA unknown) | No (Open-World Assumption) | Reified `sro:AbsenceObservation` (`is_absence_finding`) + SQL 4-valued `TestOutcome` + SHACL `S3`/`S6` |
| Deterministic IRI minting for assessments | No (SWRL heads cannot create individuals) | Idempotent SPARQL `CONSTRUCT` (`C1`–`C2`) / SHACL `S5` using deterministic snapshot suffixes (replacing `STRUUID()`) |
| Intra-snapshot acyclicity vs. physical runaway feedback loops | Partial (`SROIQ` forbids transitive + asymmetric on one property) | Split `directlyCauses` (asymmetric/irreflexive) ⊑ `causes` (transitive, acyclic per snapshot via SHACL `S4`) vs. cross-snapshot `triggersNextState` |
| Temporal non-monotonic rework & warranty returns | No (OWL is monotonic & timeless) | PostgreSQL event ledger (`VisitSnapshot` + rework QC invalidation triggers) projecting immutable snapshots |
| Donor / Refurbish negation (`¬TechnicallyDead`) | Unsafe under OWA | Explicit `AllDisjointClasses` across component tiers + positive SQL-projected flag `hasTechnicalClearance value sro:technicallyViable` |

### 2.2 Reconciled TBox Partition, Temporal Scoping & Meronymy
- **Top-Level 12-Class Pairwise Partition (`sro-ontology.ttl`):** `MaterialEntity`, `DigitalEntity`, `Agent`, `InformationEntity`, `Fault`, `Symptom`, `Function`, `Norm`, `Identifier`, `Event`, `Procedure`, `StateType`. BFO/FDDO concepts from `ds41` map via `skos:exactMatch` / `skos:closeMatch` annotations (`BFO_0000040`, `CCO:Artifact`, `FDDO_FailureMode`, `FDDO_Symptom`), preserving philosophical traceability without importing contradicting BFO `Continuant`/`Disposition` axioms.
- **Temporal & Issue Scoping (`VisitSnapshot` + `ServiceIssue`):** Every mutable state (`hasMountedAssembly`, `batteryHealthPct`, `estimatedRepairCost`, `replacementValue`, `quotedBy`, `completedProtocol`, `hasLockState`, `exhibitsFault`) is anchored to a version-pinned `sro:VisitSnapshot` (`ontologyVersion: "2.0.0"`, `policyVersion: "2026.11"`, `capturedAt`, `snapshotHash`), linked via `prov:specializationOf` to the persistent `sro:Device`, and scoped per problem inside `sro:ServiceIssue`.
- **4-Level Meronymy & Identity:**
  - *Level 1 (`sro:ModularFRU`):* `DisplayAssembly`, `BatteryCell`, `CameraModule`, `ChargingPortFlex`, `AudioTransducer`, `HapticMotor`, `EnclosureChassis`, `AntennaModule`, `SIMTraySlot` (pairwise disjoint).
  - *Level 2 (`sro:BoardLevelComponent`):* **`CarrierPCB` separated from the Cryptographic Quartet** (`SoC`, `NANDFlash`, `BasebandProcessor`, `BiometricEnclaveModule`), plus `PMIC`, `USBPDController`, `RFTransceiver`, `AudioCodecIC`, `BacklightDriverIC` (pairwise disjoint). `BasebandProcessor` holds `0..N` `sro:IMEI`s for Dual-SIM/eSIM parity.
  - *Level 3 (`sro:PassiveAndInterconnect`):* `SMDCapacitor`, `SMDResistor`, `InductorCoil`, `SeriesFilter`, `FPCConnector`, `BGASolderBall`, `InterposerLayer`, `CopperTraceVia`, `PowerRail` (pairwise disjoint).
  - *Level 4 (`sro:DigitalEntity`):* `BootROM`, `Bootloader`, `Firmware`, `BasebandFirmware`, `Kernel`, `FileSystem`, `OperatingSystem`, `Application`, `Account`, `CloudService`, `RegistryRecord`, `Credential`, `CryptographicPairingRecord`, `UserDataPartition`.

### 2.3 Four Disjoint Fault Modalities + Cross-Cutting Origin
Dissolving `gr47`’s `Hybrid / Environmental` class cleanly separates **environmental triggers** (`UsageEvent`: `DropEvent`, `WaterIngressEvent`, `ThermalStressEvent`, `ElectricalSurgeEvent`) from **four pairwise-disjoint fault modalities**:

1. **`sro:PositiveFault`:** Presence of an unwanted physical `MaterialAnomaly` (`CrackFault`, `CorrosionFault`, `SolderBridgeFault`, `ShortToGroundFault`, `SwollenCellFault`).
2. **`sro:PrivativeFault`:** Absence of a required physical `MaterialEntity` or electrical continuity (`MissingRailFault`, `ColdJointFault`, `OpenCircuitFault`, `PadCrateringFault`), strictly gated by SHACL `S3` requiring an `AbsenceObservation`.
3. **`sro:RelationalFault`:** Locus lies in an authority/network/pairing entity (`ActivationLockFault`, `FRPFault`, `KnoxEfuseFault`, `PairingMismatchFault`, `BlacklistFault`, `CarrierLockFault`, `IncompatibilityFault`), repaired via `AuthorizationProcedure` / `PairingProcedure`.
4. **`sro:NormativeFault`:** Violation of a vital/integrity norm (`BatteryWearFault`, `ThrottlingFault`, `LagFault`, and reclassified **`CorruptedBitFault`**—fixing `qw4`’s misclassification of logical bit corruption as physical absence).

Cross-cutting origin: **`sro:IatrogenicFault`** (`Fault ⊓ ∃causedByRepairAct.RepairAct`) explicitly classifies technician-induced damage (long-screw PCB trace rupture, torn FPC flexes, ESD zaps).

### 2.4 Formal Verification Artifacts & Golden Fixtures
The complete formal specification in [`sro-ontology.ttl`](sro-ontology.ttl) and [`sro-shapes-and-queries.ttl`](sro-shapes-and-queries.ttl) encodes:
- **8 DL-Safe SWRL Rules (`R1`–`R8`):** Populating primitive `*Candidate` classes (Clinical, Economic, Social, Activation Lock, Google FRP, Privative Abduction, Safety Hazard Hold) without creating duplicate existential witnesses.
- **10 SHACL Shapes (`S1`–`S10`):** Enforcing `FaultAssessment` n-ary completeness (`S1`), EOL issuer authority (`S2`), physical `AbsenceObservation` gate (`S3`), intra-snapshot causal acyclicity (`S4`), deterministic `NFFVerdict` minting (`S5`), 4-valued `TestRun` `blockReason` completeness (`S6`), mandatory post-repair `CalibrationAct` (`S7`), KM `InformationEntity` separation + enum IRIs + 6-month `nextReviewDate` SLA (`S8`), legal Original-IMEI & FRP ownership verification (`S9`), and Layer 0.5 swollen-cell heat-gun ban / B3 disposal / voltage-capped bench injection safety (`S10`).
- **14 SPARQL Competency Queries (`CQ1`–`CQ14`):** `CQ1`–`CQ10` covering clinical/legal/donor/NFF/causal queries plus `CQ11`–`CQ14` covering shared combo-IC non-cyclic topology traversal, `L1`–`L4` operational channel routing, bilingual `@en`/`@id` SKOS synonym resolution, and KM compliance/SLA auditing.
- **v2.1.0 KM & SKOS Population (Section 11):** `14` `DamageCategory` (`C01`–`C14`), `68` `KnowledgeArticle` playbooks (`KB-C01-01`..`KB-C14-03` with 1:N `describesFaultClass` annotations and `StateType` enums), `8` `TriageStep`s, `10` non-transitive `kbTopologyLink` assertions, `35` `@en`/`@id` SKOS `GlossaryTerm`s, `20` additional modality-aligned `Fault` subclasses, and `6` component subclasses—preserving `<https://example.org/sro>` namespace and `owl:priorVersion <https://example.org/sro/2.0.0>`.
- **4 Golden ABox Test Fixtures:**
  1. `ex:snap-iphone13-v1`: Dual-SIM iPhone 13 (`2` IMEIs on `BasebandProcessor`), cracked glass, 76% battery, carrier blacklist (`legalDeath`), repair quote > value (`economicDeath`) → infers `LegallyDeadSnapshot`, `BatteryWornSnapshot`, `ClinicallyDegradedSnapshot`, `EconomicallyDeadSnapshot`, `RefurbishCandidateSnapshot`, `DonorCandidateComponent(ex:cam-13)`, while blocking `ex:soc-13` and `ex:bb-13` as `IdentityBearingComponent`.
  2. `ex:snap-pixel2-v1`: User affirms intermittent reboot; bench protocol denies it → infers `DisputedSnapshot` + deterministic `NFFVerdict` while keeping user assessment intact.
  3. `ex:snap-iphone16-v1`: Intermittent USB-C charging port damage (`sol61` reference case).
  4. `ex:snap-wetphone-v1`: Liquid ingress → `CorrosionFault` → `MissingRailFault` (`0.0V` `AbsenceObservation`), `SafetyHazardObservation` hold, plus `dataRecoveredDestructiveHardware` via ISP/chip-off.

---

## 3. Diagnostic Epistemology & Bayesian State-Space Reduction

Diagnosing a smartphone is **cost-ordered Bayesian state-space reduction** (`arg4`): eliminating broad hypothesis classes using the lowest-cost, lowest-risk, highest-information-gain probes first, bounded by the ticket’s `diagnostic_cost_cap`.

### 3.1 The Safe 6-Layer Diagnostic Protocol (Council-Patched Flow)

```mermaid
flowchart LR
    L0["Layer 0: Intake, Verbatim Symptom & Custody/Consent Gates"] --> L05["Layer 0.5: Hazmat (Swollen Li-ion), Liquid & DC Pre-Boot Short Gate"]
    L05 -->|Hazard Hold| BLOCK["HARD STOP: Power-On & Charging Forbidden"]
    L05 -->|Safe| L1["Layer 1: Non-Invasive Software Triage (Safe Mode / Health / Storage)"]
    L1 -->|Persists| L2["Layer 2: Known-Good Isolation & Diagnostics (Cable / SIM / Codes)"]
    L2 -->|Fails / Ambiguous| L3["Layer 3: Bench Hardware (PSU Boot Curve / Diode Mode / IR Thermal / Panic Logs)"]
    L3 --> L4["Layer 4: Authorized Quote -> Repair / Calibration / Destructive DR"]
    L4 --> L5["Layer 5: Post-Rework 4-Valued QC & Clean Case Archival"]
```

1. **Layer 0 — Intake, Custody Baseline & Consent Gates:** Record verbatim symptom + `sro:Symptom`, cosmetic baseline (scratches, bent frame, LCI), accessories/loaner custody, ownership/stolen check, **Data-vs-Wipe Consent**, and `diagnostic_cost_cap`.
2. **Layer 0.5 — Mandatory Hazmat & Pre-Boot Electrical Gate *(Safety Patch)*:** Inspect for swollen Li-ion cells, active liquid ingress, or primary-rail dead shorts *before* ever forcing a restart or connecting a 20W+ USB-PD wall brick.
3. **Layer 1 — Non-Invasive Software Triage:** Soft/force restart (only post-Layer 0.5!), Safe Mode third-party isolation, battery health & usage review, free storage check (>15–20%), app cache clear, OS/carrier update check *(never factory reset without signed `factory_wipe_waiver`!)*.
4. **Layer 2 — Isolation & Manufacturer Diagnostics:** Swap known-good USB-PD cable/wall adapter, test wireless charging, swap carrier SIM / Wi-Fi hotspot, remove magnetic cases/screen protectors, run recovery cache wipe, inspect diagnostic menus (`*#*#4636#*#*`, Xiaomi CIT `*#*#6484#*#*`, Apple Console/`Analytics`, noting Samsung `*#0*#` carrier/Auto-Blocker deprecation).
5. **Layer 3 — Electrical Bench Confirmation & Power-Rail Sequencing (`arg4`):**
   - **Probe A — Inline USB-PD Ammeter:** Checks whether USB-PD controller negotiates 5V → 9V/15V or stalls at 0.00A / 5V 0.05A–0.20A (typical Tristar/Hydra/USB-PD fault).
   - **Probe B — PC Host Handshake:** Detects DFU / EDL / Fastboot, immediately distinguishing alive SoC/BootROM (black display/backlight fault) from dead primary power.
   - **Probe C — Chronological 5-Stage Boot Cascade on DC Bench Power Supply:**
     1. `VBUS` (5V/9V input) → `USBPDController`
     2. `VDD_MAIN` / `VBAT` (~3.8V–4.2V primary rail) → **Immediate current draw *before* pressing power key** = dead short on primary rail → route to **IR Thermography / Rosin Smoke**.
     3. Press Power Key → PMIC wake-up → **0.000A** = open power button flex, missing `VBAT`, or dead PMIC.
     4. Secondary LDO/Buck rails fire (`1.8V`, `1.2V`, `0.8V`) → **Stuck at 60mA–120mA** = CPU awake, failing I2C/PMIC/NAND handshake.
     5. BootROM → NAND → Kernel → **Boot spike then drop/loop** = inspect `panic-full` (3-minute watchdog missing I2C sensor!) or UART serial output.
   - **Probe D — Diode Mode Pin Mapping:** Measure FPC connector pins under **`redOnGround`** convention (Red probe to GND, Black probe to pad; reverse polarity tagged `blackOnGround`) against boardview baselines (ZXW/Borneo/XinZhiZao): `0.000V` = short to ground; `OL` = open trace / pad cratering / blown series filter.
6. **Layer 4 & Layer 5 — Authorized Repair, Calibration & Post-Rework QC Gate:** Execute authorized quote, track `PartLot` grade, perform `CalibrationAct` if required, invalidate prior QCs on rework, and verify all 4-valued QCs (`pass` / `not_applicable`) prior to `ReleaseDisposition`.

### 3.2 Four-Layer Diagnostic Synthesis Matrix (`arg4`)

| Layer | Ontological Nature | Primary Failure Mode | Diagnostic Epistemology | Intervention |
|---|---|---|---|---|
| **1. Mechanical / Modular** | Macroscopic matter & geometry | Kinetic fracture, battery pouch swelling, liquid ingress | Visual/microscope, Layer 0.5 hold, known-good FRU test | Disassembly, adhesive heat, FRU replacement (IP68 caveat) |
| **2. Micro-Electrical (Board)** | Thermodynamics & electromagnetism | Dead shorts, electrochemical corrosion, pad cratering | USB/DC PSU boot curves, `redOnGround` Diode Mode, IR thermal | Ultrasonic clean, BGA reballing, SMD swap, jumper reconstruction |
| **3. Logical / Firmware** | Symbolic state & storage | Kernel panics, `CorruptedBitFault` NAND rot, bootloops | Scrubbed `panic-full`, UART, DFU/EDL handshakes | Non-destructive flash, partition recovery, ISP/chip-off DR |
| **4. Cryptographic / DRM** | Corporate sovereignty & digital identity | Pairing mismatch, iCloud/FRP lock, Samsung Knox `0x1` | System prompts, ownership verification, AST2/Repair Assistant | Authorized OEM calibration, EEPROM/IC transplant, credential recovery |

---

## 4. Domain Sub-Ontologies, Empirical Taxonomies & Field Tooling

### 4.1 Alignment with Empirical Repair Taxonomies (`ds41`)
Empirical shop literature (`ds41`) tracks **10 recurring motherboard defect categories** (*power on/off, rebooting, speaker/receiver, heating/battery life, appearance, signal/antenna, display, camera, microphone, card socket*) and **23 iPhone diagnostic categories**, while consumer triage narrows nonresponsive handsets to **4 primary FRUs** (*screen, battery, charging port, motherboard*). Our unified ontology accommodates both **multi-granular abstraction** levels (`ServiceIssue.affected_function_id` for shop analytics; 4-level `mounted_assembly` + `rail_measurement` for microsoldering).

### 4.2 Summary of Master Triage, 14-Category / 68-Fault KM Playbooks & L1–L4 Routing (v2.1.0)
Full operational tables and bilingual (`@en` / `@id`) playbooks are maintained in [`triage-and-subontologies-reference.md`](triage-and-subontologies-reference.md):
- **Safety-Patched 8-Step CS Intake Triage Tree (Section 1.6):** Places Layer 0.5 Liquid Ingress (`T01`) and Swollen Li-Ion Battery (`T02`) holds *before* gating `T03` (supervised 15-minute charging probe).
- **25-Row Master Quick Triage Matrix:** Covers frontline symptoms plus bench/authority states (`liquidIngress`, `pairingWarning`, `activationLocked/FRP/Knox`, `postRepairFailure`, `dataRecoveryNeeded`).
- **7 Expanded Sub-Ontologies & L1–L4 Operational Alignment (Section 6):** Maps legacy shop technician tiers (`L1`–`L4`) to SQL `tech_skill_tier_enum` (`tier_1_triage`..`tier_4_board_data`), `repair_tier` (`1–4`), and 6 Service Channels (separating `SPECIALIZED_DISPLAY_REFURB` OCA lamination from `ADVANCED_MICROSOLDERING`).
- **14-Category / 68-Fault Master Playbook Catalog (`C01`–`C14`, Section 7):** Full bilingual `@en`/`@id` symptom/cause/solution/tool matrix covering `KB-C01-01` through `KB-C14-03` (including `KB-C05-02b`), tagged by `os_family_scope` and bound 1:N to `sro:Fault` modalities.
- **10 Corrected Cross-Fault Edges & 35 SKOS Glossary Terms (Sections 8–9):** Non-cyclic `sro:kbTopologyLink` network plus bilingual SKOS synonyms bridging lay terms (*"sentuh hantu"*, *"baterai kembung"*) to clinical `sro:` concepts.
- **Section 10 Compliance Rules & 3-Level Tooling:** Mandates B3 Li-ion hazmat disposal, voltage-capped bench injection, legal original-IMEI-only repair, FRP ownership proof, `redOnGround` Diode Mode convention, and carrier `*#0*#` deprecation notes.

---

## 5. Repair-Shop Software, Relational Schema, JSON Contract & Knowledge Management

### 5.1 Ticket Workflow & Six Enforced Software Rules (`sol61` + Council Enhancements)
In [`repair-shop-schema.sql`](repair-shop-schema.sql), every service event flows through `repair_ticket` → `visit_snapshot` → `service_issue` and enforces six invariants via database constraints and PL/pgSQL triggers:
1. **Diagnosis-Outcome Independence:** `fault_assessment` records remain separate from `repair_action` and `quality_check`; if multiple speculative fixes ran together, `attributed_single_cause = FALSE` prevents false root-cause attribution.
2. **Four-Valued Test Outcome Semantics:** Every `test_run` and `quality_check` uses `'pass' | 'fail' | 'unable_to_test' | 'not_applicable'`; `chk_block_reason_required` mandates a non-empty `block_reason` for blocked/inapplicable tests.
3. **Layer 0.5 Safety Interlock Trigger (`trg_block_power_test_on_hazard`):** Database trigger raises an exception if a technician attempts to insert a power-applying `test_run` while an unmitigated `safety_hazard_observation` hold (`swollen_li_ion`, `active_liquid_ingress`, `primary_rail_dead_short`) is active.
4. **Quote & Part-Lot Traceability:** Every `repair_action` must reference an approved `quote_revision` (supporting mid-repair re-quotes) and graded `part_lot` (`oem_new`, `oem_pull`, `oem_refurbished`, `aftermarket_high`, `aftermarket_std`) with `rma_status` tracking DOA parts.
5. **Post-Rework QC Invalidation Trigger (`trg_invalidate_qc_after_repair_action`):** Inserting a `repair_action` automatically timestamps `invalidated_at` on all earlier `quality_check` rows for that `service_issue`, forcing fresh post-rework verification.
6. **Release Readiness & Calibration Gate (`trg_release_readiness_gate`):** Setting `release_disposition = 'repaired_released'` is blocked if any un-invalidated `quality_check` is `'fail'` or `'unable_to_test'`, or if any `repair_action` with `requires_calibration = TRUE` lacks a passing `calibration_step`.

### 5.2 End-to-End Worked Case Trace: iPhone 16 USB-C Charging & Calibration (`sol61`)
1. **Intake (Layer 0):** Customer reports *"It only charges sometimes"* (verbatim kept in `symptom_report` alongside `sro:intermittentCharging`). Custody baseline records intact frame and LCI clear; data backup confirmed.
2. **Safety & Diagnosis (Layers 0.5–3):** Visual port check clears liquid/swelling; wireless charging passes; two known-good USB-PD cables reproduce dropouts; microscope reveals bent internal pin. `fault_assessment` (`bench_clinic`, `affirmed`) links `diagnostic_evidence_link` (`supports`) to `sro:CrackFault` on `ChargingPortFlex`.
3. **Quote, Repair & Calibration (Layer 4):** Customer approves `quote_revision` v1; `part_lot` (`oem_new`, `requires_calibration = TRUE`) installed; `calibration_step` passes via Apple Repair Assistant.
4. **Quality Control & Rework Loop (Layer 5):** Charging passes (`testPass`), **USB data transfer fails (`testFail`)** → `trg_release_readiness_gate` blocks release! Ticket routes back to bench, flex connector reseated (`repair_action` #2 triggers `trg_invalidate_qc_after_repair_action` invalidating prior QC), both Charging and USB Data re-tested (`testPass`), device released as `repaired_released`.
5. **Warranty Return & Attribution:** If the device returns later, a new `repair_ticket` links via `prior_ticket_id` and creates a new `visit_snapshot` preserving full longitudinal history.

### 5.3 Unified KM Projection, Legal Triggers & Closed Bayesian Feedback (`v2.1.0`)
- **Single-Source Catalog Seeded & Projected:** In `repair-shop-schema.sql` (`v2.1.0`), empty base catalogs (`ontology_function`, `ontology_symptom`, `ontology_fault`, `ontology_test_definition`, `ontology_repair_procedure`, and `knowledge_source_revision` with mandatory `reuse_license_terms`) are seeded first, then all `14` categories, `8` Layer-0.5-first triage steps, `68` articles, `10` topological edges, and `35` glossary terms populate `km_*` tables and project directly into `technical_claim` + `applicability_scope` (`os_family`, `est_duration_min`, `required_tools`) + `claim_review_decision`.
- **Runtime Legal & Hazmat Enforcement (`trg_enforce_km_compliance_on_issue`):** Service issues linked via `service_issue.kb_code` block resolution unless `KB-C02-02` logs `b3_hazmat_disposal_logged = TRUE`, `KB-C05-02b` logs `original_imei_verified = TRUE`, and `KB-C10-02` passes `consent_gate` (`ownership_verified AND stolen_check_passed`).
- **Attribution-Gated Bayesian & Claim Feedback:** `vw_clean_bayesian_training_cases` updates `bayesian_probe_prior` strictly from verified single-cause `case_reference` records (`is_clean_attribution = TRUE`), while `case_reference.source_claim_id` -> `feedback_review_id` (`vw_claim_case_feedback_audit`) loops empirical field outcomes back into `claim_review_decision`.

### 5.4 JSON Schema & JSON-LD Export Contract ([`repair-shop-schema.json`](repair-shop-schema.json))
Every closed-world snapshot exported to Plane 2 must validate against Draft 2020-12 (`additionalProperties: false`, `"pii_redacted": true`, supporting both `2.0.0` legacy and `2.1.0` snapshots) with extended `data_risk` (`none`, `low`, `medium`, `high`, `critical`), `@context` KM IRIs, `ServiceIssue` routing attributes, and root/issue-level `allOf` conditional safety & ownership gates.

---

## 6. Integrated Visual Architecture & Interactive Portal (`sro-kb-portal.html`)

All ten architectural Mermaid diagrams live in [`ontology-diagrams.md`](ontology-diagrams.md) (Diagrams 1–7 core architecture + Diagrams 8–10 KM taxonomy, Layer 0.5 CS triage flow, and L1–L4 SKOS/Compliance pipeline). For frontline customer service and bench exploration without network/CDN access, [`sro-kb-portal.html`](sro-kb-portal.html) embeds the verified canonical dataset inline in `<script type="application/json" id="sro-canonical-data">` with `@en`/`@id` language switching, Frontline-vs-Ontologist view modes, an interactive Safety-First Triage Wizard, inline SVG cross-fault topology explorer, 8 EOL Jurisdictions & Cryptographic Quartet reference, 35-term SKOS Glossary search, and `custody_pii`-free `VisitSnapshot` JSON-LD preview/export. Below are the two core architectural state machines:

```mermaid
stateDiagram-v2
    [*] --> Layer0_IntakeCustody
    Layer0_IntakeCustody : "Layer 0: Intake, Verbatim Symptom, Custody Baseline & Consent Gates"
    Layer0_IntakeCustody --> Layer0_5_SafetyGate

    Layer0_5_SafetyGate : "Layer 0.5: Visual Liquid/Swollen Li-ion & DC Pre-Boot Short Check"
    Layer0_5_SafetyGate --> SafetyHold : "SwollenCell / Active Liquid / Dead Short"
    SafetyHold : "HARD BLOCK: Power-On & Charging Forbidden Until Mitigated"
    SafetyHold --> Layer3_HardwareBench : "Battery Removed / Ultrasonic Cleaned / Short Cleared"
    SafetyHold --> DestructiveDR : "Customer Waived Hardware for Chip-Off / ISP"

    Layer0_5_SafetyGate --> Layer1_SoftwareTriage : "Cleared Safe to Power"
    Layer1_SoftwareTriage : "Layer 1: Safe Mode, Storage/Health, Non-Destructive Checks"
    Layer1_SoftwareTriage --> Layer5_CalibrationQC : "Software Resolved (Consent Checked for Reset)"
    Layer1_SoftwareTriage --> Layer2_Isolation : "Persists in Safe Mode"

    Layer2_Isolation : "Layer 2: Known-Good Cable/SIM/Network, Diagnostics (*#0#*/CIT/Console)"
    Layer2_Isolation --> Layer5_CalibrationQC : "Accessory / Network / Cache Resolved"
    Layer2_Isolation --> Layer3_HardwareBench : "Hardware Test Fails / Unable to Test"

    Layer3_HardwareBench : "Layer 3: Disassembly, DC PSU Curves, Diode Mode, Thermal"
    Layer3_HardwareBench --> Layer4_RepairExecution : "Fault Isolated (Modular FRU or Board Level)"

    Layer4_RepairExecution : "Layer 4: Approved Quote -> FRU Swap / Microsoldering / CalibrationAct"
    Layer4_RepairExecution --> Layer5_CalibrationQC : "RepairAct Completed (Invalidates Any Prior QC)"

    Layer5_CalibrationQC : "Layer 5: Post-Repair Calibration & 4-Valued Quality Checks"
    Layer5_CalibrationQC --> Layer4_RepairExecution : "QC Fail / Calibration Unverified (Rework Loop)"
    Layer5_CalibrationQC --> [*] : "All Required QC Pass -> ReleaseDisposition"
    DestructiveDR --> [*] : "Data Recovered / Hardware Technical Death"
```

```mermaid
flowchart LR
    UE["UsageEvent: DropEvent / WaterIngressEvent / ThermalStress / Surge"] -->|inducesFault| POS
    RA["RepairAct (Screw / Heat / Pry)"] -->|causedByRepairAct| IAT["IatrogenicFault (Cross-Cutting Origin)"]

    subgraph M1 ["1. PositiveFault (Physical Presence)"]
        POS["CrackFault / CorrosionFault / SolderBridgeFault / ShortToGroundFault / SwollenCellFault"]
    end

    subgraph M2 ["2. PrivativeFault (Physical Absence + AbsenceObservation)"]
        PRIV["MissingRailFault / ColdJointFault / OpenCircuitFault / PadCrateringFault"]
    end

    subgraph M3 ["3. RelationalFault (Authority & Pairing Locus)"]
        REL["ActivationLockFault / FRPFault / KnoxEfuseFault / BlacklistFault / PairingMismatchFault"]
    end

    subgraph M4 ["4. NormativeFault (Norm Threshold & Bit Integrity)"]
        NORM["BatteryWearFault / ThrottlingFault / LagFault / CorruptedBitFault"]
    end

    POS -->|"directlyCauses (acyclic within snapshot)"| PRIV
    POS -->|"triggersNextState (t1 -> t2 feedback)"| NORM
    NORM -->|"triggersNextState (thermal runaway loop)"| POS
    REL -->|unlockedVia| AUTH["AuthorizationProcedure / CalibrationAct"]
    PRIV -->|restoredVia| MIC["Microsoldering / Jumper Wire"]
```
