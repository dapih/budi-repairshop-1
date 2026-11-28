sol61

prompt:
the ontology of mobile/smartphone troubles diagnosing and repairment

---

answer:

# Smartphone Diagnosis and Repair Ontology

For your repair-service software, the central concept is the **Issue**: a specific problem investigated during a device visit. One repair ticket can contain several issues, and each issue can have several reported symptoms, competing diagnoses, and repair attempts. That lets a technician resolve a charging problem while recording a separate camera problem as pending. This extends the ticket-based workflow in your [Smartphone Repair Service Software Research](https://chatgpt.com/library?file_id=libfile_fde3_f-2847fbc6e9148191a79e51c95a006547_aa6f231dff50819188addf4ef0bebd42).

I’ve scoped this as a **conceptual ontology for an independent repair shop**, covering hardware, software, and external causes. The same model can represent board-level work at greater detail by adding assemblies, circuits, components, and test points.

## 1. Core concepts and relationships

```mermaid
flowchart TD
    T["Repair ticket"] -->|contains| I["Issue"]
    I -->|presents as| S["Symptom"]
    I -->|has candidate| D["Diagnosis"]
    E["Diagnostic evidence"] -->|supports or challenges| D
    R["Repair action"] -->|addresses| D
    Q["Quality check"] -->|verifies outcome of| R
    Q -->|retests| I
```

| Concept | What the software records | Example |
|---|---|---|
| **Device and model variant** | The individual handset, exact model or regional variant, and OS/build at the time of service. | One iPhone 16 with a recorded model identifier and iOS build. |
| **Issue** | A case-specific problem with its own investigation and outcome. | Wired charging interruption on this handset. |
| **Symptom** | A reported or observed behavior, with its source, frequency, onset, and trigger. Preserve the customer’s original wording alongside a standardized label. | “It only charges sometimes,” classified as *intermittent wired charging*. |
| **Device function** | The capability being tested or affected. A function can depend on several components and external conditions. | Wired charging, USB data transfer, or wireless charging. |
| **Fault and cause** | The fault is the condition impairing a function. The cause explains how that condition arose, when evidence supports it. | A damaged connector contact is a fault. The event that damaged it may remain unknown. |
| **Test definition and test run** | The definition specifies a method, prerequisites, and acceptance criteria. The run records who performed it, the setup, result, and evidence. | A wired charging test performed using a known-good cable and adapter. |
| **Diagnostic assessment** | A technician’s interpretation of the evidence for a candidate explanation, including confidence, rationale, and any unresolved alternatives. | Connector fault supported. A cable-only explanation weakened by a second cable reproducing the symptom. |
| **Repair procedure and repair action** | The procedure is a versioned instruction. The action records what was actually done, by whom, under which authorization, and with which part or tool. | An approved connector replacement using the procedure for that model. |
| **Part and compatibility** | The part specification, the inventory item or lot actually used, and the evidence that the part fits the exact variant and meets any software or calibration prerequisites. | A compatible USB-C connector assembly reserved and then installed. |
| **Quality check and disposition** | The acceptance criteria, final test results, limitations, and release decision. | Charging passes, USB data transfer fails, and the handset goes back to the bench. |

The relationships are **many-to-many where the evidence calls for it**. A single test can support one diagnosis and weaken another. One fault can explain several symptoms. A single repair can address multiple issues, and one issue can require several actions. Store the technician’s interpretation on the link between evidence and diagnosis so the software can show *why* the conclusion was reached.

## 2. Starter taxonomy of smartphone troubles

Use these categories to classify the **affected function**. Record the suspected fault and the circumstances as additional fields. That lets you find all charging cases while distinguishing accessory problems, connector faults, and software-controlled charging behavior.

| Function family | Example symptoms | Candidate explanations to investigate |
|---|---|---|
| **Power and startup** | No signs of power, boot loop, unexpected shutdown | Battery, power path, OS startup, or a blank display on an otherwise running phone |
| **Charging, battery, and thermal** | Intermittent charging, rapid drain, excessive heat | Accessory, connector, charging limit, battery degradation, or software workload |
| **Display and touch** | Blank screen, lines, dead touch zones, ghost touch | Display assembly, connector, software, or physical damage |
| **Audio, cameras, and sensors** | Calls sound muffled, camera fails to focus, fingerprint reader stops working | Obstruction, permissions, component fault, or required calibration |
| **Connectivity** | No cellular service, Wi-Fi disconnects, USB data unavailable | Carrier or SIM provisioning, network conditions, accessory, antenna, or software |
| **Mechanical and enclosure** | Cracked glass, loose button, bent frame, lifted rear cover | Impact, wear, assembly condition, or internal pressure |
| **Software, storage, and data** | App crashes, update fails, storage warnings | App or OS issue, insufficient storage, corrupted data, or storage hardware fault |

A phrase like **“phone is dead”** should initially map to an ambiguous intake report. A device that rings while its display stays blank follows a different diagnostic path from a device with no observable signs of power. Safety observations should also have their own field because they can block routine testing regardless of the customer’s complaint. For example, Samsung directs users with a swollen phone battery to authorized service. [Samsung UK](https://www.samsung.com/uk/support/self-repair/?utm_source=chatgpt.com)

## 3. Worked example — intermittent USB-C charging

This is a hypothetical iPhone 16 case. Apple publishes distinct troubleshooting sections for wired and wireless charging, plus a model-specific USB-C connector procedure. [Apple Support (IE)](https://support.apple.com/en-ie/120652?utm_source=chatgpt.com)

| Stage | What the technician records | What the system can conclude |
|---|---|---|
| **Intake** | Customer reports that wired charging drops intermittently. Record when it happens and which accessories were in use. | Open a wired-charging issue with the customer’s description intact. |
| **Diagnosis** | The symptom reproduces with known-good accessories. Wireless charging works during the test. Inspection finds visible connector damage. | The evidence supports a connector fault. Wireless charging narrows the investigation, and the cause of the damage remains unknown. |
| **Approval and repair** | The customer approves the quote version covering connector replacement. The technician records the compatible part actually installed and the procedure version used. | The repair action is traceable to the issue, diagnosis, approved scope, and installed part. |
| **Quality control** | Repeat the original charging test after final assembly. Check USB data transfer and other functions affected by the procedure. | If charging passes but USB data fails, record both results and route the device back for investigation. |
| **Warranty return** | The customer later reports the same symptom. Create a new visit linked to the prior issue, part, and QC results. | The previous repair informs the investigation. The new evidence determines whether the same fault recurred. |

**Treat calibration as a recorded step wherever the procedure requires it.** A part can be physically installed while a related function still needs setup and verification. Apple documents calibration through Repair Assistant for supported repairs, and Google documents pre- and post-repair Pixel diagnostics and a separate tool for adjusting supported under-display fingerprint sensors. [Apple Support (ID)](https://support.apple.com/id-id/120579?utm_source=chatgpt.com)

## 4. How the ontology supports knowledge management

The most useful unit to index is a **specific technical claim with a source and applicability**. For example, “This display replacement requires fingerprint calibration” should carry the applicable model, part, OS range if specified, source section or video timestamp, and review status. The technician can then retrieve the relevant instruction from the issue or repair screen.

| Knowledge object | What to capture |
|---|---|
| **Source revision** | Publisher, source type, URL, revision or publication date, language, and access or reuse terms. This works for OEM manuals, support articles, tutorials, forums, and videos. |
| **Technical claim** | A specific assertion about a symptom, fault, test, part, procedure, or acceptance criterion, linked to its exact location in the source. |
| **Applicability** | Model variant, hardware revision, OS range, part type, prerequisites, and known exclusions. Record unknown applicability explicitly. |
| **Review decision** | Reviewer, date, and status such as *unreviewed*, *approved for shop use*, *conflicting*, or *superseded*. A forum observation can suggest a hypothesis, and an applicable OEM procedure can define an approved action. |
| **Case reference** | A de-identified shop case that records the evidence, action, and outcome. Several cases can inform a reviewed troubleshooting note. |

This supports searches such as **“Show tests for intermittent charging on this model that can run while the handset is locked”** or **“Show the approved post-repair checks for this display and OS version.”** Track reuse permissions before automating ingestion. For example, iFixit distinguishes noncommercial API use from production use in repair-shop software. [ifixit.com](https://www.ifixit.com/api-docs?utm_source=chatgpt.com)

## 5. Rules the software should enforce

- **Keep diagnosis and outcome independent.** An issue can remain diagnostically unresolved even after the symptom disappears. When several actions were performed together, record what the final test verified and retain uncertainty about which action fixed it.
- **Preserve the meaning of each test result.** Use distinct outcomes for *pass*, *fail*, *unable to test*, and *not applicable*. Record why a test was blocked. A symptom that did not reproduce during a short bench test should retain the test conditions and duration.
- **Tie work to authorization and the actual part used.** Keep proposed, reserved, installed, and returned parts traceable. A material change in approved price or scope goes through a revised quote before the changed work starts.
- **Derive release readiness from the final device state.** Repeat affected checks after rework. A required failed check blocks normal repaired release. Record eligible test limitations with a reason, approval, and customer disclosure. Track a return without repair as its own disposition.

For the first release, the existing PostgreSQL design can represent this with controlled vocabularies, versioned procedures, and explicit relationships between issues, evidence, actions, and checks. If the knowledge base later needs to exchange data with other systems, **SKOS** can represent the terminology, **PROV-O** can represent provenance, and **SHACL** can validate the resulting RDF records. [w3.org](https://www.w3.org/TR/skos-reference/?utm_source=chatgpt.com)

