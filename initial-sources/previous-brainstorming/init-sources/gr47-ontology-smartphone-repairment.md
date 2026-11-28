gr47

prompt:
the ontology of mobile/smartphone troubles diagnosing and repairment

---

answer:

**Ontology of Smartphone/Mobile Troubles: Diagnosis & Repair**

This is a structured knowledge model (ontology) for classifying, diagnosing, and repairing smartphone problems. It organizes concepts into hierarchies, relationships, diagnostic flows, and repair actions. It distinguishes **Hardware**, **Software**, and **Hybrid** domains, maps symptoms → causes → tests → fixes, and supports both DIY and professional workflows.

### 1. Top-Level Classes (Core Hierarchy)

```
Smartphone_Trouble
├── Hardware_Issue
│   ├── Power_&_Battery
│   ├── Display_&_Touch
│   ├── Audio
│   ├── Camera_&_Sensors
│   ├── Connectivity (Cellular / Wi-Fi / Bluetooth / NFC / GPS)
│   ├── Charging_Port_&_Connectors
│   ├── Buttons_&_Physical_Controls
│   ├── Chassis_&_Structural (frame, back glass, water damage)
│   └── Board-Level (PMIC, charging IC, baseband, CPU, storage)
├── Software_Issue
│   ├── OS_&_Firmware
│   ├── Application_Layer
│   ├── Performance_&_Stability
│   ├── Storage_&_Memory
│   └── Configuration_&_Settings
└── Hybrid / Environmental
    ├── Thermal (overheating)
    ├── Liquid / Corrosion
    ├── Physical Trauma (drop, bend)
    └── Peripheral / Accessory related
```

### 2. Key Relationships (Object Properties)

| Property                  | Domain → Range                          | Meaning |
|---------------------------|-----------------------------------------|---------|
| hasSymptom                | Trouble → Symptom                       | Observable manifestation |
| causedBy                  | Trouble → Cause                         | Root or contributing factor |
| diagnosedBy               | Trouble → Diagnostic_Method             | How to confirm |
| repairedBy                | Trouble → Repair_Action                 | Solution path |
| affectsComponent          | Trouble → Hardware_Component            | Physical part involved |
| requiresTool              | Repair_Action → Tool                    | Multimeter, hot air, etc. |
| isSoftwareVsHardware      | Trouble → Classification                | Primary domain |
| severity                  | Trouble → {Low, Medium, High, Critical} | Urgency & risk |
| dataRisk                  | Trouble → {None, Low, High}             | Chance of data loss |

### 3. Symptom → Likely Domain Mapping (Quick Triage)

| Symptom                              | Most Probable Domain          | First Actions |
|--------------------------------------|-------------------------------|---------------|
| Won’t power on / dead                | Power/Battery or Board        | Known-good charger + cable, force restart, current draw test |
| Rapid battery drain / sudden shutdowns | Battery or Software           | Battery health %, usage stats, Safe Mode |
| Screen black / lines / flicker / ghost touch | Display / Digitizer        | Visual inspection + touch test grid |
| No charging / intermittent charge    | Charging Port / IC / Cable    | Clean port, known-good accessories |
| No sound / muffled / one-sided       | Audio (speaker/mic/flex)      | Speaker test, clean grilles |
| No signal / No service / dropped calls | Antenna / Baseband / SIM     | Test another SIM, airplane mode toggle, *#*#4636#*#* |
| Overheating                          | Thermal / Battery / Software  | Check battery health + background apps |
| Slow / lag / freezes / app crashes   | Software / Storage / RAM      | Clear cache, Safe Mode, free storage |
| Camera blurry / focus fail / crash   | Camera module / Software      | Clean lens, test in Safe Mode |
| Boot loop / stuck on logo            | Software or Board             | Recovery mode wipe cache → factory reset |

### 4. Diagnostic Process Ontology (Ordered Flow)

1. **Intake & History**  
   - When did it start?  
   - Drop / liquid / update / new app / charge cycle history?  
   - Intermittent or constant?

2. **Non-invasive Software Layer**  
   - Restart / Force restart  
   - Safe Mode (isolates third-party apps)  
   - Clear cache / storage check  
   - Battery usage & health  
   - Built-in diagnostics (*#0#* Samsung, *#*#4636#*#*, manufacturer test menus)  
   - Software updates

3. **Isolation Layer**  
   - Known-good cable / charger / SIM / accessories  
   - Different network / Wi-Fi  
   - Boot into recovery / download mode

4. **Hardware Layer**  
   - Visual (cracks, swelling, corrosion, bent frame)  
   - Multimeter (voltage, resistance, continuity, current draw)  
   - Component-level tests (speakers, sensors, cameras via diagnostic codes)  
   - Thermal imaging or current monitoring for shorts

5. **Decision Point**  
   - Software-only → user/DIY fix  
   - Hardware module → part replacement  
   - Board-level → microsoldering / professional

### 5. Major Sub-Ontologies with Common Instances

**Power & Battery**  
- Symptoms: won’t charge, rapid drain, swelling, random shutdowns, inaccurate %  
- Causes: aged Li-ion cell, dirty/damaged port, charging IC (Tristar/U2), PMIC, cable  
- Tests: battery health, voltage at connector, current draw on power-up  
- Repairs: clean port → battery replacement → charging IC reball/replace

**Display & Touch**  
- Symptoms: cracks, black spots, lines, dead zones, ghost touches, no image but phone vibrates  
- Causes: glass only, LCD/OLED panel, digitizer, flex cable, backlight  
- Repairs: glass-only repair (if available) → full screen assembly

**Connectivity**  
- Cellular: antenna, RF switch, baseband IC, SIM tray  
- Wi-Fi/BT: antenna, Wi-Fi module  
- GPS: antenna / software location services

**Audio**  
- Earpiece, loudspeaker, microphone(s), vibration motor, flex cables

**Board-Level (Advanced)**  
- Power Management IC (PMIC), Charging IC, Baseband/RF IC, CPU, NAND storage, short circuits, water damage corrosion

### 6. Repair Action Hierarchy

```
Repair_Action
├── Software_Repair
│   ├── Restart / Force Restart
│   ├── Clear Cache / Data
│   ├── Safe Mode Testing
│   ├── Factory Reset (after backup)
│   ├── Firmware Flash / Reinstall OS
│   └── App Uninstall / Update
├── Module_Replacement
│   ├── Battery
│   ├── Screen Assembly
│   ├── Charging Port
│   ├── Camera Module
│   ├── Speaker / Microphone
│   └── Antenna / Flex Cable
└── Board-Level_Repair
    ├── Cleaning (ultrasonic / IPA)
    ├── Component Replacement (hot air / reball)
    ├── Trace Repair
    └── Underfill / Reflow
```

### 7. Tools & Resources Ontology

- **Basic**: Known-good cable/charger, SIM tool, soft brush, isopropyl alcohol, plastic picks  
- **Diagnostic**: Multimeter, DC power supply (for current draw), manufacturer diagnostic codes, third-party apps (Phone Doctor Plus, CPU-Z, AccuBattery)  
- **Professional**: Hot air station, microscope, soldering station, ultrasonic cleaner, board testers, schematic & boardview files

### 8. Practical Use of This Ontology

- **Technicians**: Follow the diagnostic flow; map symptoms to the hierarchy; decide software vs hardware early to avoid unnecessary part swaps.  
- **DIY users**: Stay in the Software + basic Module layers; escalate when current draw tests or board-level signs appear.  
- **Knowledge systems / expert systems**: This structure can be encoded in OWL/RDF or used as a decision tree for chatbots or repair shop software.  
- **Training**: Teach by walking the hierarchy top-down (broad categories) then bottom-up (specific component failures).

Would you like me to expand any specific branch (e.g., full Power & Battery decision tree, board-level short diagnosis, iOS vs Android differences, or a visual mind-map style version)?

---

prompt:
expand Major Sub-Ontologies with Common Instances, Repair Action Hierarchy, and Practical Use of This Ontology

---

answer:

**Expanded Sections**

### 5. Major Sub-Ontologies with Common Instances

#### 5.1 Power & Battery Sub-Ontology

**Core Classes**  
- Battery_Cell (Li-ion / Li-Po)  
- Charging_Circuit (port, flex, charging IC, PMIC)  
- Power_Management (PMIC, power keys, voltage rails)

**Common Instances & Mapping**

| Symptom | Likely Instances | Diagnostic Steps | Typical Repair |
|---------|------------------|------------------|---------------|
| Phone dead / no power | Battery completely depleted, PMIC failure, short on main power rail, broken power button flex | Known-good charger + cable; measure current draw on DC supply; check voltage at battery connector | Charge with known-good source → replace battery → diagnose PMIC / short |
| Won’t charge / slow charge | Dirty or damaged USB-C/Lightning port, worn charging IC (Tristar/U2 on iPhone, equivalent on Android), bad cable | Clean port thoroughly; test multiple cables/chargers; check if charging works wirelessly | Port cleaning → port replacement → charging IC reball/replace |
| Rapid drain / sudden shutdowns at 20–40% | Aged battery (capacity <80%), background software drain, high temperature, swollen cell | Battery health reading (iOS Settings or AccuBattery/Android); check battery usage stats; inspect for swelling | Software optimization first → battery replacement |
| Overheating while charging or idle | Swollen battery, short in charging circuit, rogue app, thermal paste degradation | Thermal check + battery health; Safe Mode test | Battery replacement (urgent if swollen) |
| Inaccurate battery percentage | Calibration drift, aging cell, software bug | Full charge → full discharge cycle; health percentage | Recalibrate or replace battery |

**Key Relationships**  
- Battery_Cell *hasProperty* Capacity, Cycle_Count, Health_%  
- Charging_Circuit *dependsOn* Clean_Port, Good_Cable, Functional_IC  
- Swollen_Battery *implies* Fire_Risk → immediate power-off and replacement

#### 5.2 Display & Touch Sub-Ontology

**Core Classes**  
- Glass / Cover  
- Digitizer (touch layer)  
- Display_Panel (LCD / OLED / AMOLED)  
- Backlight / Brightness_Control  
- Display_Flex / Connector

**Common Instances**

| Symptom | Likely Instances | Notes |
|---------|------------------|-------|
| Visible cracks only | Cover glass | Touch and image may still work |
| Black spots, lines, color distortion | Display panel damage | Usually requires full assembly |
| Dead zones or ghost touches | Digitizer failure or flex damage | Common after drops |
| Screen black but phone vibrates/rings | Panel or backlight failure; sometimes connector | Test with external display if possible |
| Flickering / auto-brightness wrong | Ambient light sensor or panel | Rule out software first |
| Touch works only with pressure | Digitizer delamination or flex | Full screen replacement usual |

**Repair Path Hierarchy**  
Glass-only repair (limited models) → Full screen assembly (most common) → Flex/connector reseat or replace → Board-level display IC (rare).

#### 5.3 Audio Sub-Ontology

**Instances**  
- Earpiece (receiver)  
- Loudspeaker (bottom / stereo)  
- Primary & secondary microphones  
- Vibration motor  
- Audio_Codec / Amplifier IC  
- Related flex cables

**Common Failures**  
- Muffled or no earpiece sound → earpiece or mesh clogged / flex  
- No loudspeaker / crackling → speaker diaphragm damage or debris  
- Caller can’t hear you → primary mic failure or software permission  
- No vibration → motor or driver circuit  

**Diagnostic**  
Built-in speaker/mic tests + third-party apps + physical cleaning of meshes.

#### 5.4 Camera & Sensors Sub-Ontology

**Instances**  
- Rear / Front camera modules  
- OIS / AF mechanisms  
- Flash / LED  
- Proximity, Ambient light, Accelerometer, Gyroscope, Magnetometer, Fingerprint, Face ID / TrueDepth  
- Related flexes and connectors

**Common Patterns**  
- Blurry photos → dirty lens, failed AF/OIS, or software  
- Camera app crash → software or module failure  
- Proximity sensor fails (screen stays off during calls) → dirt or sensor fault  
- Auto-rotate fails → accelerometer/gyroscope  
- Face ID / Fingerprint fails after drop or screen replacement → calibration or hardware

#### 5.5 Connectivity Sub-Ontology

**Cellular**  
Antenna, RF switch / FEM, Baseband IC, SIM reader, IMEI/baseband software  

**Wireless**  
Wi-Fi/BT antenna & module, NFC coil, GPS antenna  

**Typical Issues**  
- No service / “No SIM” → SIM tray, reader, or baseband  
- Weak signal only → antenna or RF path damage (common after drop)  
- Wi-Fi drops → antenna, software stack, or router side  

#### 5.6 Board-Level / Chassis Sub-Ontology

**Critical Components**  
- PMIC (Power Management IC)  
- Charging IC  
- Baseband / RF IC  
- CPU / SoC  
- NAND / eMMC / UFS storage  
- Audio Codec  
- Various filters, capacitors, inductors  

**Common Failure Modes**  
Short circuits (high current draw), open traces, corrosion from liquid, cracked solder joints from drops, overheating damage.

---

### 6. Repair Action Hierarchy (Expanded)

```
Repair_Action
│
├── 1. Software_Repair (Lowest risk, try first)
│   ├── Soft_Restart / Force_Restart
│   ├── Safe_Mode_Test
│   ├── Clear_App_Cache_and_Data
│   ├── Uninstall_Suspect_Apps
│   ├── Free_Storage_Space
│   ├── Software_Update / Carrier_Settings
│   ├── Reset_Network_Settings
│   ├── Factory_Reset (after full backup)
│   └── Firmware_Reflash / Official_Recovery (iTunes, Odin, Fastboot, etc.)
│
├── 2. Non-Invasive_Hardware (Cleaning & Testing)
│   ├── Port_Cleaning (lint, corrosion)
│   ├── Speaker_Mesh_and_Microphone_Cleaning
│   ├── Camera_Lens_Cleaning
│   ├── SIM_Tray_and_Contacts_Cleaning
│   └── Known-Good_Accessory_Swap
│
├── 3. Module_Replacement (Most common professional repairs)
│   ├── Battery_Replacement
│   ├── Screen_Assembly_Replacement (glass + digitizer + panel)
│   ├── Charging_Port_Replacement
│   ├── Camera_Module_Replacement
│   ├── Loudspeaker / Earpiece / Microphone Replacement
│   ├── Antenna / Flex_Cable Replacement
│   ├── Back_Glass / Frame Repair
│   └── Button / Side_Key Replacement
│
└── 4. Board-Level_Repair (Highest skill & risk)
    ├── Ultrasonic_Cleaning (liquid damage)
    ├── Component-Level_Replacement (hot air, reballing)
    │   ├── Charging_IC
    │   ├── PMIC
    │   ├── Baseband_IC
    │   ├── Audio_Codec
    │   └── Filters / Capacitors
    ├── Trace_Repair / Jump_Wire
    ├── Connector_Reseat_or_Replacement
    ├── Underfill_Removal_and_Reflow
    └── Data_Recovery (chip-off or ISP if needed)
```

**Decision Rules**  
- Always exhaust Software + Non-Invasive before opening the device.  
- Module replacement is preferred over board work when cost/time is similar.  
- Board-level only when the device has high value or data recovery is critical.  
- Swollen battery or liquid damage → prioritize safety and data recovery.

---

### 8. Practical Use of This Ontology

#### For Repair Technicians / Shops
- Use the hierarchy as a **standard operating procedure**. Start every job at the top (Software layer) and only descend when evidence justifies it.  
- Map customer language (“my phone is slow”, “it dies at 30%”) directly to the Symptom tables.  
- Train new staff on the Sub-Ontologies so they learn component relationships instead of memorizing random fixes.  
- Integrate into workshop software: each job ticket can be tagged with primary class (e.g., Power_&_Battery → Battery_Cell) for inventory, pricing, and analytics.  
- Create checklists derived from the Diagnostic Flow for consistency and reduced comebacks.

#### For DIY Users / End Customers
- Follow the layered approach strictly. Most problems that feel “hardware” are actually software or dirty ports.  
- Use the Symptom tables as a self-diagnosis guide before booking a repair.  
- Understand risk: opening a modern phone for battery or screen is feasible with care; board-level work is not recommended at home.  
- Know when to stop: swollen battery, liquid corrosion, or no power with high current draw → professional help.

#### For Knowledge Systems, Expert Systems & AI Assistants
- Encode the classes, properties, and instances in OWL, RDF, or a graph database.  
- Build decision trees or Bayesian networks on top of the symptom → cause mappings.  
- Power chatbots or diagnostic apps that ask the intake questions and walk the user down the hierarchy.  
- Support case-based reasoning: store past repairs as instances and retrieve similar cases.

#### For Training & Education
- Teach top-down (broad categories first) then bottom-up (specific component failures).  
- Use the Repair Action Hierarchy as a competency ladder: Level 1 = Software, Level 2 = Module replacement, Level 3 = Board-level.  
- Create practical exercises: given a symptom set, students must correctly classify domain and propose the ordered repair path.

#### For Business / Process Improvement
- Track frequency of each Sub-Ontology class to optimize parts inventory (batteries and screens dominate).  
- Identify high-comeback repairs and strengthen the corresponding diagnostic steps.  
- Price jobs according to the deepest level reached in the Repair Action Hierarchy.

---

This expanded structure gives you a usable reference for diagnosis trees, training material, or even formal knowledge-base construction.  

Would you like me to go deeper on any single sub-ontology (for example a full decision tree for “Phone won’t turn on” or “No cellular signal”), or produce a visual hierarchy / mind-map style version next?

---

prompt:
expand "Symptom → Likely Domain Mapping (Quick Triage)", "Diagnostic Process Ontology (Ordered Flow)", and "Tools & Resources Ontology"

---

answer:

**Expanded Sections**

### 3. Symptom → Likely Domain Mapping (Quick Triage) — Expanded

This table is designed for rapid classification. It maps the most common user-reported symptoms to the most probable domain, secondary possibilities, and the **first three actions** that should be taken before deeper diagnosis.

| # | Symptom (Customer Language) | Primary Domain | Secondary Possibilities | First 3 Actions (Ordered) | Escalation Trigger |
|---|-----------------------------|----------------|--------------------------|---------------------------|--------------------|
| 1 | Phone completely dead / no signs of life | Power & Battery | Board-level short, PMIC failure | 1. Known-good charger + cable<br>2. Force restart (model-specific)<br>3. Measure current draw on DC supply | No current draw or >1A continuous short |
| 2 | Charges only at certain angles / intermittent charging | Charging Port & Connectors | Charging IC, flex cable | 1. Clean port thoroughly<br>2. Test multiple known-good cables/chargers<br>3. Check wireless charging (if available) | Still intermittent after cleaning + known-good accessories |
| 3 | Battery drains very fast / dies at 20–40% | Battery / Software | Thermal, background processes | 1. Check Battery Health %<br>2. Review battery usage stats<br>3. Test in Safe Mode | Health <80% or drain continues in Safe Mode |
| 4 | Screen black but phone vibrates / rings / notifications work | Display Panel | Backlight, connector, software crash | 1. Force restart<br>2. Check for image with flashlight at angle<br>3. Boot into recovery/Safe Mode | No image after force restart |
| 5 | Visible cracks + touch problems or lines/spots | Display & Touch | Digitizer, flex | 1. Visual inspection<br>2. Touch grid test<br>3. Note if only glass or full panel affected | Dead zones or image damage present |
| 6 | Ghost touches / phantom inputs | Digitizer / Software | Screen protector, moisture | 1. Remove screen protector<br>2. Restart + Safe Mode<br>3. Touch diagnostic test | Persists in Safe Mode |
| 7 | No sound from earpiece during calls | Audio (Earpiece) | Software, network | 1. Test with another call / speakerphone<br>2. Clean earpiece mesh<br>3. Audio diagnostic test | Fails hardware test |
| 8 | Loudspeaker quiet, crackling, or dead | Audio (Loudspeaker) | Debris, amplifier | 1. Clean speaker grille<br>2. Play media at max volume<br>3. Hardware speaker test | Distortion or no sound remains |
| 9 | Other people can’t hear you (mic issues) | Audio (Microphone) | Software permissions, dirt | 1. Test voice recorder app<br>2. Clean mic holes<br>3. Check app permissions | Hardware mic test fails |
| 10 | No cellular signal / “No Service” / emergency calls only | Connectivity (Cellular) | SIM, antenna, baseband | 1. Reseat SIM / try another SIM<br>2. Airplane mode toggle<br>3. Check *#*#4636#*#* or field test | No signal with known-good SIM |
| 11 | Wi-Fi keeps dropping or won’t connect | Connectivity (Wi-Fi) | Router, software stack, antenna | 1. Forget network + reconnect<br>2. Test other devices on same Wi-Fi<br>3. Reset network settings | Affects all networks |
| 12 | Bluetooth won’t pair or drops | Connectivity (Bluetooth) | Software, antenna | 1. Toggle Bluetooth + restart<br>2. Forget device + re-pair<br>3. Test with multiple accessories | Fails with all devices |
| 13 | Camera app crashes or black screen | Camera & Sensors | Software, module | 1. Clear camera app cache<br>2. Test in Safe Mode<br>3. Try third-party camera app | Hardware test fails |
| 14 | Blurry photos / won’t focus | Camera Module | Dirty lens, OIS/AF failure | 1. Clean lens thoroughly<br>2. Test all cameras + flash<br>3. Check for physical damage | Focus still fails after cleaning |
| 15 | Auto-rotate doesn’t work | Sensors (Accelerometer/Gyro) | Software setting | 1. Confirm rotation lock is off<br>2. Sensor diagnostic test<br>3. Restart | Sensor test fails |
| 16 | Proximity sensor fails (screen stays on during calls) | Sensors (Proximity) | Dirt, software | 1. Clean top area of screen<br>2. Proximity test in diagnostics<br>3. Safe Mode | Hardware test fails |
| 17 | Phone overheats during normal use | Thermal / Battery / Software | Background apps, charging circuit | 1. Check battery health + usage<br>2. Safe Mode test<br>3. Inspect for swelling | Swelling or heat continues in Safe Mode |
| 18 | Boot loop / stuck on logo / restarts repeatedly | Software / Board | Corrupted firmware, power IC | 1. Force restart<br>2. Boot to recovery → wipe cache<br>3. Factory reset (after backup attempt) | Continues after cache wipe + reset |
| 19 | Very slow / laggy / apps freeze | Software / Storage | RAM pressure, storage full | 1. Free storage space<br>2. Clear cache of heavy apps<br>3. Safe Mode + restart | Still slow after free space + Safe Mode |
| 20 | Fingerprint / Face ID suddenly stops working | Sensors / Software | Calibration, damage after drop/screen repair | 1. Re-enroll biometric<br>2. Restart<br>3. Check for recent physical damage | Hardware failure after re-enrollment |

**How to use this table**  
- Match the customer’s description as closely as possible.  
- Execute the three actions in order.  
- If the problem survives the three actions, move to the full Diagnostic Process Ontology.

---

### 4. Diagnostic Process Ontology (Ordered Flow) — Expanded

This is a strict, layered decision process. Each layer must be completed (or reasonably ruled out) before descending to the next.

#### Layer 0 — Intake & Context (Always First)
- When did the problem start?
- What changed immediately before? (drop, liquid, update, new app, charger change, temperature extreme)
- Is it constant or intermittent?
- Any previous repairs?
- Priority: data recovery vs full functionality?
- Visual inspection for swelling, cracks, liquid indicators, bent frame.

#### Layer 1 — Non-Invasive Software Triage
1. Soft restart / Force restart (model-specific key combinations).
2. Check basic status: battery percentage, charging indicator, signal icons.
3. Safe Mode test (critical isolation step).
4. Review Battery usage and Battery Health.
5. Free storage space if <15–20% remaining.
6. Clear cache of the most suspicious apps.
7. Check for system and app updates.
8. Toggle Airplane mode / restart radios.

**Exit condition**: Problem disappears → software cause confirmed.  
**Continue if**: Problem persists in Safe Mode or after basic software steps.

#### Layer 2 — Isolation & Known-Good Testing
1. Known-good cable + wall charger (not computer USB).
2. Different SIM card (for cellular issues).
3. Different Wi-Fi network or mobile hotspot.
4. Remove case and screen protector.
5. Test wireless charging if available.
6. Boot into Recovery Mode → wipe cache partition only.
7. Check manufacturer diagnostic codes (*#0#*, *#*#4636#*#*, CIT menu, etc.).

**Exit condition**: Problem solved by accessory or cache wipe.  
**Continue if**: Hardware diagnostic tests fail or physical symptoms present.

#### Layer 3 — Hardware Confirmation
1. Detailed visual inspection under good light (port, meshes, camera lenses, seams).
2. Current draw measurement with DC power supply (normal boot current vs short).
3. Multimeter checks on battery connector voltage and key rails (if comfortable opening).
4. Component-level functional tests via built-in or third-party diagnostics (touch grid, sensors, speakers, cameras, vibration).
5. Thermal observation (where heat concentrates).

**Decision Gate**:
- Software only → stay at Layer 1–2 solutions.
- Module-level failure → Module Replacement path.
- Board-level signs (abnormal current, no power rails, corrosion) → Board-Level path.

#### Layer 4 — Deep Diagnosis & Repair Planning
- Consult schematic / boardview if available.
- Decide repair depth according to Repair Action Hierarchy.
- Assess data recovery needs and risk.
- Provide customer options with cost/time/risk trade-offs.

#### Layer 5 — Verification & Closure
- Full functional test after repair (all major subsystems).
- Battery calibration cycle if battery was replaced.
- Stress test (charge, heat, radios, cameras).
- Document root cause against the ontology classes for knowledge base improvement.

---

### 7. Tools & Resources Ontology — Expanded

#### 7.1 Tool Classes by Skill Level

**Level 1 — Basic / DIY / Front Counter**
- Known-good USB-C / Lightning cables and chargers (multiple)
- SIM ejector tool
- Soft anti-static brush + wooden/plastic toothpicks
- Isopropyl alcohol ≥90% + microfiber cloths
- Plastic opening picks and suction cup
- Flashlight or headlamp
- Multimeter (basic voltage/continuity)
- Screen protector removal tools

**Level 2 — Intermediate Technician**
- Quality DC power supply with current limiting and display (essential for dead devices)
- Digital multimeter with good probes
- Heat gun or iOpener for adhesive
- Precision screwdriver set (including pentalobe, tri-point, etc.)
- ESD-safe tweezers and spudgers
- Magnifying lamp or basic microscope
- Ultrasonic cleaner (for liquid damage boards)
- Battery adhesive strips and proper adhesive
- Manufacturer-specific diagnostic access (secret codes, service menus)

**Level 3 — Advanced / Board-Level**
- Hot air rework station with fine nozzles
- Soldering iron with fine tips + flux
- Stereo microscope (preferably with camera)
- Board holders / PCB fixtures
- Reballing kits and stencils
- Thermal camera (optional but very useful)
- Programmers / ISP tools for data recovery
- Schematic and boardview software/files
- BGA rework skills and underfill removal tools

#### 7.2 Diagnostic Software & Codes Resources

| Platform | Useful Codes / Tools | Purpose |
|----------|----------------------|---------|
| Samsung | *#0#* | Full hardware test menu |
| Most Android | *#*#4636#*#* | Battery, Wi-Fi, phone information |
| Xiaomi / Redmi / POCO | CIT menu or *#*#6484#*#* | Hardware tests |
| iPhone | Analytics logs, Console app, 3uTools / 3uTools alternatives | Panic logs, battery health, diagnostics |
| Cross-platform | AccuBattery, CPU-Z, Device Info HW, Phone Doctor Plus, TestM | Battery, sensors, hardware checks |
| Professional | Official service tools (Samsung Smart Switch, Apple Configurator, manufacturer support assistants) | Firmware, diagnostics, logs |

#### 7.3 Knowledge & Reference Resources
- Official service manuals and schematics (when legally obtainable)
- Boardview files (ZXW, Drawings, etc.)
- iFixit / YouTube model-specific tear-downs (for mechanical reference only)
- Repair forums and communities (with caution regarding accuracy)
- Internal shop knowledge base built from this ontology (symptom → successful repair mappings)

#### 7.4 Safety & Consumables
- ESD protection (wrist strap, mat)
- Fire-safe battery disposal containers
- Kapton tape, UV solder mask, quality flux
- Replacement adhesives rated for the device
- Isopropyl alcohol, contact cleaner, thermal paste (where applicable)

---

**Practical Recommendation**  
A well-equipped mid-level repair station should prioritize:  
1. Excellent known-good power sources and cables  
2. DC power supply with current display  
3. Good microscope  
4. Hot air station  
5. Systematic use of the Diagnostic Process Ontology above  

This combination solves the large majority of real-world cases efficiently and safely.

Would you like me to expand any remaining original sections, create full decision trees for the highest-frequency symptoms (dead phone, battery drain, no signal, boot loop), or format the entire ontology as a structured document/mind-map next?



