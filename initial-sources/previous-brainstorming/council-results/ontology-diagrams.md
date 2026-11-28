# Smartphone Diagnosis & Repair Ontology — Visual Mermaid Atlas (v2.1.0)

This atlas provides the ten synchronized visual architectures (v2.0.0 Diagrams 1–7 plus v2.1.0 KM/Triage/Topology Diagrams 8–10) derived directly from [`sro-ontology.ttl`](sro-ontology.ttl), [`sro-shapes-and-queries.ttl`](sro-shapes-and-queries.ttl), [`repair-shop-schema.sql`](repair-shop-schema.sql), [`repair-shop-schema.json`](repair-shop-schema.json), and [`sro-kb-portal.html`](sro-kb-portal.html).

---

## 1. Upper-Level Partition & BFO/FDDO–SRO Alignment (`classDiagram`)

Shows the 12 pairwise-disjoint top-level SRO classes, how `VisitSnapshot` decouples temporal state from persistent `Device`, and how `ds41` (BFO/FDDO) links via SKOS without axiom collision.

```mermaid
classDiagram
    class MaterialEntity {
        <<BFO_0000040 skos:exactMatch>>
    }
    class Device {
        +UUID deviceToken
        +String brandModel
    }
    class Component {
        +FunctionalStatus functionalStatus
        +ClearanceStatus donorClearance
    }
    class DigitalEntity
    class InformationEntity
    class VisitSnapshot {
        <<prov:Entity>>
        +String ontologyVersion
        +String policyVersion
        +DateTime capturedAt
        +String snapshotHash
        +Int batteryHealthPct
        +LockStateType[] lockStates
        +ClearanceStatus technicalClearance
    }
    class Fault {
        <<FDDO_FailureMode skos:closeMatch>>
    }
    class FaultAssessment {
        +Perspective perspective
        +Polarity polarity
        +Decimal confidence
        +DateTime assessedAt
    }
    class EOLAssessment {
        +EOLStateType outcome
        +DateTime assessedAt
    }
    class Event {
        <<prov:Activity>>
        +DateTime occurredAt
    }
    class Procedure
    class Agent

    MaterialEntity <|-- Device
    MaterialEntity <|-- Component
    MaterialEntity <|-- MaterialAnomaly
    InformationEntity <|-- VisitSnapshot
    InformationEntity <|-- ServiceIssue
    InformationEntity <|-- Observation
    InformationEntity <|-- FaultAssessment
    InformationEntity <|-- EOLAssessment
    VisitSnapshot --> Device : snapshotOfDevice
    VisitSnapshot --> Component : hasMountedAssembly
    VisitSnapshot --> ServiceIssue : hasServiceIssue
    VisitSnapshot --> FaultAssessment : subjectOf
    VisitSnapshot --> EOLAssessment : subjectOf
    FaultAssessment --> Fault : assessedFault
    FaultAssessment --> Agent : issuedBy
    EOLAssessment --> Agent : issuedBy
    Event <|-- UsageEvent
    Event <|-- DiagnosticAct
    Event <|-- RepairAct
```

---

## 2. 4-Level Hardware-to-Software Meronymy & Identity Model (`flowchart TD`)

Distinguishes the disposable `CarrierPCB` from the `CryptographicQuartet`, supports `0..N` Dual-SIM/eSIM `IMEI`s on `BasebandProcessor`, and captures serialized `ModularFRU` pairings plus Android `Knox`/`FRP`.

```mermaid
flowchart TD
    D["Device Snapshot (VisitSnapshot)"] --> L1["Level 1: Modular FRUs"]
    D --> L2["Level 2: Board-Level Micro-Components"]
    D --> L3["Level 3: Passives, Rails & Interconnects"]
    D --> L4["Level 4: Logical, OS & Cryptographic Stack"]

    L1 --> DISP["DisplayAssembly (Paired / TrueTone)"]
    L1 --> BATT["BatteryCell (BMS / Serialized)"]
    L1 --> CAM["CameraModule (Paired / Donor Candidate)"]
    L1 --> PORT["ChargingPortFlex & Audio / Haptics"]

    L2 --> PCB["CarrierPCB (Disposable Substrate)"]
    L2 --> QUARTET["Cryptographic Quartet (Identity Core)"]
    L2 --> POWER_IC["PMIC / USBPDController (Hydra/Tristar) / BacklightIC"]

    QUARTET --> SOC["SoC (CPU/GPU/Secure Enclave)"]
    QUARTET --> NAND["NANDFlash (Encrypted UserData + SysCfg)"]
    QUARTET --> BB["BasebandProcessor (0..N IMEI Slots / eSIM)"]
    QUARTET --> BIO["BiometricEnclaveModule (FaceID / Pixel FP)"]

    L3 --> PASS["SMDCapacitor / Resistor / Inductor / SeriesFilter"]
    L3 --> INTER["FPCConnector / BGASolderBall / InterposerLayer / PowerRail"]

    L4 --> BOOT["BootROM -> Bootloader -> Kernel -> BasebandFW"]
    L4 --> OS["OS / FileSystem / UserDataPartition"]
    L4 --> AUTH["Apple Activation / Google FRP / Samsung Knox e-Fuse"]
```

---

## 3. Four Disjoint Fault Modalities, `UsageEvent` Triggers & Temporal Causality (`flowchart LR`)

Replaces `gr47`'s ambiguous `Hybrid` fault bucket with `UsageEvent` causal chains across `qw4`'s four pairwise-disjoint fault modalities, fixes `CorruptedBitFault` as `NormativeFault`, adds `IatrogenicFault`, and separates intra-snapshot `directlyCauses` from cross-snapshot `triggersNextState`.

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

---

## 4. Power-Rail Boot Cascade & Bench State-Space Reduction (`flowchart TD`)

Models `arg4`'s chronological power-rail boot sequence and Bayesian elimination via USB-PD Ammeter, DC Bench PSU pre/post-boot current draw, Diode Mode (`red-on-ground` convention), and `panic-full` / UART telemetry.

```mermaid
flowchart TD
    START["Layer 0.5 Safety Check: Swollen Battery / Liquid / Visual Inspection"] -->|Safe| USB["Probe 1: Inline USB-PD Ammeter"]
    START -->|Hazard Detected| HOLD["HARD BLOCK: SafetyHoldSnapshot (No Power / No Charger)"]

    USB -->|"5V -> 9V/15V PD Negotiated"| DFU["Probe 2: PC Host Handshake (DFU / EDL / Fastboot)"]
    USB -->|"0.00A or Stuck 5V / 0.05A-0.20A"| DC_PRE["Probe 3: DC Bench PSU (Before Pressing Power Key)"]

    DFU -->|"Detected in DFU / EDL"| LOGIC["Isolate Level 4 Logical/NAND vs Display/Backlight"]
    DFU -->|"Not Detected"| DC_PRE

    DC_PRE -->|"Immediate High Draw (>50mA - 2A)"| PRIMARY_SHORT["Short on VBUS / VDD_MAIN / VBAT -> IR Thermal / Rosin"]
    DC_PRE -->|"0.000A Idle -> Press Power Key"| DC_POST["Probe 4: Post-Power-Key Current Curve"]

    DC_POST -->|"Remains 0.000A"| OPEN_PMIC["Open Power Key Line / Dead PMIC / Missing VBAT"]
    DC_POST -->|"Stuck 60mA - 120mA"| CPU_STALL["CPU Awake: Missing LDO/Buck Rail / I2C / BootROM -> NAND"]
    DC_POST -->|"Normal Boot Spike -> Drops / Reboots"| PANIC["Probe 5: panic-full / UART / Diode Mode (Red-on-Ground)"]

    PANIC -->|"0.000V Drop"| SHORT_LINE["Short to Ground -> Filter/Cap Isolation"]
    PANIC -->|"OL (Open Loop)"| OPEN_LINE["Pad Cratering / Broken Trace / Blown Series Filter"]
```

---

## 5. 6-Layer Diagnostic & Safety-Gated Escalation State Machine (`stateDiagram-v2`)

Corrects `gr47`'s unsafe Layer 1 power-on order by inserting mandatory **Layer 0.5 Safety, Liquid & DC Pre-Boot Interlocks** and enforcing post-rework QC invalidation before final release.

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

---

## 6. Mol's Multiplicity & 8-Jurisdiction End-of-Life Matrix (`flowchart TD`)

Illustrates how `FaultAssessment` perspectives coexist without contradiction (`DisputedSnapshot`) and how non-disjoint `EOLStateType` jurisdictions interact to yield `DonorCandidateComponent` and `RefurbishCandidateSnapshot`.

```mermaid
flowchart TD
    SNAP["VisitSnapshot (v2.0.0 / Policy 2026.11)"] --> FA1["FaultAssessment 1: userLifeworld / affirmed"]
    SNAP --> FA2["FaultAssessment 2: benchClinic / denied (NFFVerdict)"]
    FA1 & FA2 --> DISP["Classified: DisputedSnapshot (Coexists Without Erasing User Report)"]

    SNAP --> EOL1["legalDeath (Carrier / Regulator / OEM)"]
    SNAP --> EOL2["corporateDeath (Manufacturer Obsolete)"]
    SNAP --> EOL3["economicDeath (RepairShop / Insurer: Cost > Value)"]
    SNAP --> EOL4["technicalDeath (Technician / Shop: Protocol Failed)"]
    SNAP --> EOL5["clinicalDeath (DiagnosticTool: Battery < 80%)"]
    SNAP --> EOL6["socialDeath (AppDeveloper: minAPI > maxAPI)"]
    SNAP --> EOL7["ecologicalDeath (Recycler: DisposalAct)"]
    SNAP --> EOL8["hibernation (User: Inactive > N Months)"]

    EOL1 -->|"Has Non-Identity Functional FRUs (donorCleared)"| DONOR["DonorCandidateComponent (e.g. OEM Camera Pull)"]
    EOL3 -->|"Plus Positive Clearance: technicallyViable"| REFURB["RefurbishCandidateSnapshot"]
```

---

## 7. Repair-Shop Operational, Evidentiary & Knowledge-Claim ER Schema (`erDiagram`)

Matches `docs/council-results/repair-shop-schema.sql` across isolated PII (`custody_pii`), multi-issue visit snapshots, 4-valued test runs, calibration/QC gates, part lots, and `sol61` knowledge claims.

```mermaid
erDiagram
    CUSTOMER_DEVICE_PII ||--|| DEVICE_RECORD : "pseudonymized device_token"
    DEVICE_RECORD ||--o{ REPAIR_TICKET : "opens"
    REPAIR_TICKET ||--|| CUSTODY_BASELINE : "records intake state"
    REPAIR_TICKET ||--|| CONSENT_GATE : "enforces waivers"
    REPAIR_TICKET ||--o{ VISIT_SNAPSHOT : "captures versioned state"
    REPAIR_TICKET ||--o{ QUOTE_REVISION : "authorizes scope"
    VISIT_SNAPSHOT ||--o{ MOUNTED_ASSEMBLY : "contains meronymy"
    VISIT_SNAPSHOT ||--o{ SAFETY_HAZARD_OBSERVATION : "gates power tests"
    VISIT_SNAPSHOT ||--o{ EOL_ASSESSMENT : "records jurisdiction"
    VISIT_SNAPSHOT ||--o{ SERVICE_ISSUE : "scopes"
    SERVICE_ISSUE ||--o{ SYMPTOM_REPORT : "preserves verbatim + std"
    SERVICE_ISSUE ||--o{ TEST_RUN : "executes 4-valued checks"
    TEST_RUN ||--o{ RAIL_MEASUREMENT : "logs cascade V/mA"
    TEST_RUN ||--o{ DIODE_MODE_READING : "logs polarity + drop"
    TEST_RUN ||--o{ PANIC_LOG_SUMMARY : "logs scrubbed token"
    SERVICE_ISSUE ||--o{ FAULT_ASSESSMENT : "evaluates candidate fault"
    FAULT_ASSESSMENT ||--o{ DIAGNOSTIC_EVIDENCE_LINK : "supports/challenges"
    SERVICE_ISSUE ||--o{ REPAIR_ACTION : "performs authorized fix"
    PART_LOT ||--o{ REPAIR_ACTION : "supplies graded lot"
    REPAIR_ACTION ||--o{ CALIBRATION_STEP : "verifies pairing"
    SERVICE_ISSUE ||--o{ QUALITY_CHECK : "verifies post-rework"
    REPAIR_TICKET ||--o{ RELEASE_DISPOSITION : "governs release"
    KNOWLEDGE_SOURCE_REVISION ||--o{ TECHNICAL_CLAIM : "cites"
    TECHNICAL_CLAIM ||--o{ APPLICABILITY_SCOPE : "bounds model/OS"
    TECHNICAL_CLAIM ||--o{ CLAIM_REVIEW_DECISION : "governs shop approval"
    KM_FAULT_CATEGORY ||--o{ KM_KNOWLEDGE_ARTICLE : "groups 68 articles"
    KM_KNOWLEDGE_ARTICLE ||--o{ KM_TOPOLOGY_EDGE : "links non-cyclically"
    CASE_REFERENCE }o--o| TECHNICAL_CLAIM : "feeds empirical verdict"
    CASE_REFERENCE }o--o| CLAIM_REVIEW_DECISION : "updates review status"
```

---

## 8. Fourteen-Category Taxonomy (`C01`–`C14`) & Corrected 10-Edge Cross-Fault Network (`flowchart LR`, v2.1.0)

Shows all 14 operational fault domains (`68` `KnowledgeArticle` playbooks) connected via non-transitive `sro:kbTopologyLink` sub-properties (`TOPO-01` to `TOPO-10`), highlighting the Council fix to `TOPO-09` (`CalibrationAct` assembly dependency) and `TOPO-10` (fixed forward thermal-fatigue causality avoiding `S4` loops).

```mermaid
flowchart LR
    subgraph TAX["14 KM Categories (68 Articles)"]
        C01["C01 Display & Touch (6)"]
        C02["C02 Battery & Power (6)"]
        C03["C03 Charging & Port (5)"]
        C04["C04 Mainboard & ICs (6)"]
        C05["C05 Connectivity & IMEI (7)"]
        C06["C06 Camera (5)"]
        C07["C07 Audio (5)"]
        C08["C08 Sensors (4)"]
        C09["C09 Buttons & Chassis (5)"]
        C10["C10 Software & FRP (6)"]
        C11["C11 Liquid & Corrosion (3)"]
        C12["C12 Storage & Memory (4)"]
        C13["C13 Biometrics (3)"]
        C14["C14 Thermal & Throttling (3)"]
    end

    subgraph NET["10 Corrected Cross-Fault Topological Edges (Non-Cyclic sro:kbTopologyLink)"]
        K_C0202["KB-C02-02 Swollen Cell"] -->|"TOPO-01 triggersCondition"| K_C0904["KB-C09-04 Bent Frame"]
        K_C1101["KB-C11-01 Water Active"] -->|"TOPO-02 triggersCondition"| K_C0402["KB-C04-02 Board Short"]
        K_C1102["KB-C11-02 Water Dead"] -->|"TOPO-03 triggersCondition"| K_C0403["KB-C04-03 PMIC Damaged"]
        K_C0401["KB-C04-01 HW Bootloop"] <-->|"TOPO-04 correlatesWithFault"| K_C1201["KB-C12-01 eMMC/UFS Corrupt"]
        K_C0301["KB-C03-01 No Charging"] <-->|"TOPO-05 correlatesWithFault"| K_C0205["KB-C02-05 No Power"]
        K_C0503["KB-C05-03 Wi-Fi Failed"] <-->|"TOPO-06 sharesComponentWith"| K_C0504["KB-C05-04 BT Failed"]
        K_C0506["KB-C05-06 NFC Failed"] <-->|"TOPO-07 sharesComponentWith"| K_C0304["KB-C03-04 Wireless Qi Failed"]
        K_C0103["KB-C01-03 Ghost Touch"] <-->|"TOPO-08 correlatesWithFault"| K_C0301
        K_C1302["KB-C13-02 In-Display FP"] -->|"TOPO-09 dependsOnComponent (CalibrationAct)"| K_C0102["KB-C01-02 DisplayAssembly OLED"]
        K_C1403["KB-C14-03 Thermal Shutdown"] -->|"TOPO-10 triggersCondition (FIXED DIR)"| K_C0401
    end

    style K_C0202 fill:#fee2e2,stroke:#dc2626
    style K_C1101 fill:#ccfbf1,stroke:#0d9488
    style K_C1102 fill:#ccfbf1,stroke:#0d9488
    style K_C1403 fill:#fef3c7,stroke:#d97706
    style K_C1302 fill:#e0e7ff,stroke:#4f46e5
```

---

## 9. Safety-Patched 8-Step CS Intake Triage Flowchart (`flowchart TD`, v2.1.0)

Reorders legacy triage so **Layer 0.5** screens **Liquid Ingress (`T01`)** and **Swollen Li-Ion Batteries (`T02`)** strictly *before* allowing supervised charging tests (`T03`), blocking thermal runaway and heat-gun accidents at intake.

```mermaid
flowchart TD
    IN(["Customer Intake & Verbatim Symptom"]) --> T01{"T01 [Layer 0.5]: Recent liquid/water exposure or red LDI?"}
    T01 -->|YES| H_LIQ["HARD HOLD: Power off NOW, disconnect battery, NO CHARGING -> Route C11 (BOARD_DATA_SPECIALIST)"]
    T01 -->|NO| T02{"T02 [Layer 0.5]: Swollen battery, raised screen/back, extreme heat, odor?"}
    T02 -->|YES| H_SWL["HARD HOLD: Halt use, NO HEAT GUN / NO CHARGE -> IPA + Plastic Spudger -> B3 Hazmat Bin (C02-02 L2)"]
    T02 -->|"NO (Layer 0.5 Cleared)"| T03{"T03 [Gated by T01+T02 Clear]: Completely dead / zero response?"}
    T03 -->|YES| R_DEAD["Supervised 15m OEM charger + amp-meter test (abort if hot); preserve SoC FBE keys -> Route C04/C02-05"]
    T03 -->|NO| T04{"T04: Display / Touch fault (crack, lines, blank, ghost touch)?"}
    T04 -->|YES| R_DSP["Separate glass-only OCA (L3 Display Refurb) vs Full Assembly (L2) vs Backlight (L3) -> Route C01"]
    T04 -->|NO| T05{"T05: No / slow charging or loose USB-C port?"}
    T05 -->|YES| R_CHG["Test OEM PD cable & clean lint -> Route C03 / C02-06"]
    T05 -->|NO| T06{"T06: Signal, Wi-Fi/BT, GPS, NFC, or Null IMEI?"}
    T06 -->|YES| R_RF["Check SIM/Airplane -> Route C05 (KB-C05-02b strictly Orig IMEI only)"]
    T06 -->|NO| T07{"T07: Slow OS, app crash, update loop, FRP / PIN lock?"}
    T07 -->|YES| R_SW["Clear >20% space / OTA flash; FRP KB-C10-02 gated on ownership_verified + stolen_check_passed -> C10/C12"]
    T07 -->|NO| T08{"T08: Camera, audio, sensors, buttons, chassis, or biometrics?"}
    T08 -->|YES| R_MOD["Check OEM calibration locks (FP/FaceID/TrueTone) -> Route C06/C07/C08/C09/C13/C14"]
    T08 -->|NO| ESC["Escalate to L2/L3 Diagnostic Bench Assessment"]

    style H_LIQ fill:#fee2e2,stroke:#b91c1c
    style H_SWL fill:#fee2e2,stroke:#b91c1c
```

---

## 10. L1–L4 KM Routing, Bilingual SKOS Synonym Resolution & Closed-Loop Governance Pipeline (`flowchart LR`, v2.1.0)

Illustrates how colloquial customer phrasing (`@id` / `@en`) resolves via SKOS synonyms into `KnowledgeArticle` playbooks, enforces hard Section 10 gates, dispatches `L1`–`L4` channels, and feeds closed `case_reference` verdicts back into `claim_review_decision` and Bayesian priors.

```mermaid
flowchart LR
    subgraph INTAKE["Bilingual Frontline Intake (@id / @en)"]
        SR["Customer Verbatim Text ('sentuh hantu', 'kembung', 'no service')"]
        SKOS["35 SKOS Glossary Terms (skos:prefLabel / skos:altLabel / rdfs:seeAlso)"]
        SR --> SKOS
    end

    subgraph PLAYBOOK["SRO v2.1.0 Two-Plane KM Catalog"]
        KA["68 KnowledgeArticles (KB-C01-01..KB-C14-03)"]
        MOD["1:N SRO Bindings (FaultClass, Modality, Function, OS Scope)"]
        SKOS --> KA
        KA --> MOD
    end

    subgraph GATES["Hard Safety & Legal Interlocks"]
        G1["KB-C02-02: NO Heat Gun + B3 Hazmat Logged"]
        G2["KB-C04-02: Voltage-Capped PSU Injection"]
        G3["KB-C05-02b: Orig Factory IMEI Only (0..N)"]
        G4["KB-C10-02: Ownership Proof + Clean IMEI Check"]
        G5["KB-C12-03: SoC FBE / Quartet Key Prerequisite"]
    end

    subgraph DISPATCH["Operational Routing (L1-L4 & Service Channels)"]
        L1["L1 Basic -> SELF_SERVICE / CS_HELPDESK_GUIDED"]
        L2["L2 Hardware Swap -> WALKIN_HARDWARE"]
        L3["L3 Microsoldering / OCA -> SPECIALIZED_DISPLAY_REFURB / ADVANCED_MICROSOLDERING"]
        L4["L4 Master Board & Data -> BOARD_DATA_SPECIALIST"]
    end

    subgraph FEEDBACK["Closed-Loop Governance (6-Month SLA)"]
        CR["case_reference (Verified Attribution)"]
        CRD["claim_review_decision (approved / conflicting)"]
        BPP["bayesian_probe_prior (Updated Probe Weights)"]
        CR --> CRD
        CR --> BPP
        CRD --> KA
    end

    KA --> GATES --> DISPATCH --> CR
```

